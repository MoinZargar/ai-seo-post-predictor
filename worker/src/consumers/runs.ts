import type { Client } from 'pg';
import { CONFIG } from '../config';
import { costUsd, totalInputTokens, totalOutputTokens, type Usage } from '../core/cost';
import { hostOf, matchSite, type Recommended } from '../core/mentions';
import { buildPageList, makeDraftDoc, type PageDoc } from '../core/pageList';
import { finalStatus, summarize, type RunRow } from '../core/summary';
import { tx, withDb } from '../db';
import type { Env, RunMsg } from '../env';
import { errText, RetryLater } from '../errors';
import { claudeRetryAfter, extract, makeClaude, RefusalError, simulate } from '../services/claude';

type RunSave = {
  status: 'done' | 'failed';
  answer?: string | null;
  recommended?: Recommended[] | null;
  mentioned?: boolean | null;
  position?: number | null;
  usages?: Usage[];
  latencyMs?: number | null;
  error?: string | null;
};

/** The company's site(s): company_url, plus domain aliases (older tests had no company_url). */
function targetHosts(companyUrl: string | null, aliases: string[] | null): string[] {
  return [companyUrl, ...(aliases ?? [])].map(hostOf).filter((h): h is string => h !== null);
}

/** Consumer 3: one AI run = simulate + extract + match, saved and counted exactly once. */
export async function handleRun(msg: Message<RunMsg>, env: Env): Promise<void> {
  const { testId, variant, draftPosition, runNo } = msg.body;
  const last = msg.attempts >= CONFIG.MAX_ATTEMPTS.runs;
  await withDb(env, async (db) => {
    const t = (await db.query(
      `SELECT status, question, company, aliases, company_url, draft_title, draft_url, draft_text, pages_total FROM tests WHERE id=$1`,
      [testId],
    )).rows[0];
    if (!t || t.status !== 'running') return;
    const exists = await db.query('SELECT 1 FROM ai_runs WHERE test_id=$1 AND variant=$2 AND run_no=$3', [testId, variant, runNo]);
    if ((exists.rowCount ?? 0) > 0) return;

    const spent = (await db.query<{ usd: number }>(
      `SELECT coalesce(sum(cost_usd),0)::float AS usd FROM ai_runs WHERE created_at > now() - interval '1 day'`,
    )).rows[0]!.usd;
    if (spent >= CONFIG.MAX_SPEND_PER_DAY_USD) {
      return saveAndCount(db, msg.body, { status: 'failed', error: 'daily_budget' });
    }

    const basePages: PageDoc[] = (await db.query<{ url: string; title: string | null; text: string | null }>(
      `SELECT tp.rank, tp.url, coalesce(p.title, tp.title) AS title,
              CASE WHEN p.status='ok' THEN p.clean_text ELSE tp.fallback_text END AS text
       FROM test_pages tp LEFT JOIN pages p ON p.id = tp.page_id
       WHERE tp.test_id=$1 ORDER BY tp.rank`,
      [testId],
    )).rows.map((r) => ({ url: r.url, title: r.title ?? '', text: r.text ?? '' }));
    const draft = makeDraftDoc({ draftText: t.draft_text, draftTitle: t.draft_title, draftUrl: t.draft_url });
    const pages = buildPageList(basePages, draft, draftPosition);

    const claude = makeClaude(env.ANTHROPIC_API_KEY);
    const started = Date.now();
    const usages: Usage[] = [];
    try {
      const sim = await simulate(claude, t.question, pages);
      usages.push(sim.usage);
      const ext = await extract(claude, sim.answer, pages);
      usages.push(ext.usage);
      const m = matchSite(targetHosts(t.company_url, t.aliases), t.company, ext.recommended, sim.answer);
      console.log(JSON.stringify({ ev: 'run', testId, variant, runNo, stop: sim.stopReason, cacheRead: sim.usage.cache_read_input_tokens ?? 0, cacheWrite: sim.usage.cache_creation_input_tokens ?? 0 }));
      await saveAndCount(db, msg.body, {
        status: 'done', answer: sim.answer, recommended: ext.recommended, mentioned: m.mentioned, position: m.position,
        usages, latencyMs: Date.now() - started,
      });
    } catch (e) {
      if (e instanceof RefusalError) {
        return saveAndCount(db, msg.body, { status: 'failed', error: 'refusal', usages, latencyMs: Date.now() - started });
      }
      const wait = claudeRetryAfter(e);
      if (!last && wait !== null) throw new RetryLater(wait, 'claude rate limited');
      if (!last) throw e;
      await saveAndCount(db, msg.body, { status: 'failed', error: errText(e), usages, latencyMs: Date.now() - started });
    }
  });
}

/** Save the run once, count it, and finish the test if it was the last one — all in one transaction. */
async function saveAndCount(db: Client, m: RunMsg, s: RunSave): Promise<void> {
  const usages = s.usages ?? [];
  await tx(db, async () => {
    const ins = await db.query(
      `INSERT INTO ai_runs (test_id, variant, draft_position, run_no, status, answer, recommended,
         target_mentioned, target_position, model, input_tokens, output_tokens, cost_usd, latency_ms, error)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (test_id, variant, run_no) DO NOTHING
       RETURNING id`,
      [
        m.testId, m.variant, m.draftPosition, m.runNo, s.status, s.answer ?? null,
        s.recommended ? JSON.stringify(s.recommended) : null, s.mentioned ?? null, s.position ?? null,
        CONFIG.MODEL, totalInputTokens(usages), totalOutputTokens(usages), costUsd(usages), s.latencyMs ?? null, s.error ?? null,
      ],
    );
    if (ins.rowCount === 0) return; // already saved and counted
    const c = (await db.query<{ runs_done: number; runs_failed: number; runs_total: number }>(
      `UPDATE tests SET
         runs_done   = runs_done   + CASE WHEN $2 = 'done'   THEN 1 ELSE 0 END,
         runs_failed = runs_failed + CASE WHEN $2 = 'failed' THEN 1 ELSE 0 END
       WHERE id=$1 RETURNING runs_done, runs_failed, runs_total`,
      [m.testId, s.status],
    )).rows[0]!;
    if (c.runs_done + c.runs_failed < c.runs_total) return;

    const t = (await db.query<{ pages_total: number }>('SELECT pages_total FROM tests WHERE id=$1', [m.testId])).rows[0]!;
    const runs: RunRow[] = (await db.query(
      `SELECT variant, draft_position, run_no, status, recommended, target_mentioned, target_position, answer
       FROM ai_runs WHERE test_id=$1 ORDER BY variant, run_no`,
      [m.testId],
    )).rows.map((r) => ({
      variant: r.variant, draftPosition: r.draft_position, runNo: r.run_no, status: r.status,
      recommended: r.recommended, targetMentioned: r.target_mentioned, targetPosition: r.target_position, answer: r.answer,
    }));
    const status = finalStatus(runs);
    const summary = summarize({ pagesUsed: t.pages_total }, runs);
    await db.query(
      `UPDATE tests SET status=$2, result=$3, error=$4, finished_at=now() WHERE id=$1 AND status='running'`,
      [m.testId, status, JSON.stringify(summary), status === 'failed' ? 'all runs failed' : null],
    );
  });
}
