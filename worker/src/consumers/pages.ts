import type { Client } from 'pg';
import { CONFIG } from '../config';
import { buildVariants } from '../core/variants';
import { tx, withDb } from '../db';
import type { Env, PageMsg, RunMsg } from '../env';
import { errText } from '../errors';
import { fetchAndClean, PageFetchError } from '../services/fetchPage';

/** Consumer 2: download + clean one page (or reuse the cached copy), count it, start runs when all pages are in. */
export async function handlePage(msg: Message<PageMsg>, env: Env): Promise<void> {
  const { testId, rank, url } = msg.body;
  const last = msg.attempts >= CONFIG.MAX_ATTEMPTS.pages;
  await withDb(env, async (db) => {
    const t = (await db.query<{ status: string }>('SELECT status FROM tests WHERE id=$1', [testId])).rows[0];
    if (!t) return;
    // Retry after a crash between "status=running" and sendBatch: resend missing runs (idempotent).
    if (t.status === 'running' && msg.attempts > 1) return sendMissingRuns(db, env, testId);
    if (t.status !== 'fetching_pages') return;

    const pageId = await getPageId(db, url, last);

    const flipped = await tx(db, async () => {
      const marked = await db.query(
        'UPDATE test_pages SET done=true, page_id=$3 WHERE test_id=$1 AND rank=$2 AND done=false RETURNING rank',
        [testId, rank, pageId],
      );
      if (marked.rowCount === 0) return false; // already counted
      const c = (await db.query<{ pages_done: number; pages_total: number }>(
        'UPDATE tests SET pages_done = pages_done + 1 WHERE id=$1 RETURNING pages_done, pages_total',
        [testId],
      )).rows[0]!;
      if (c.pages_done < c.pages_total) return false;
      const up = await db.query(`UPDATE tests SET status='running' WHERE id=$1 AND status='fetching_pages' RETURNING id`, [testId]);
      return (up.rowCount ?? 0) > 0;
    });
    if (flipped) await sendMissingRuns(db, env, testId);
  });
}

/** Cached clean page, or download + clean + save. Throws to retry; saves `failed` when retrying will not help. */
async function getPageId(db: Client, url: string, last: boolean): Promise<number> {
  const cached = (await db.query<{ id: string; status: string; fresh: boolean }>(
    `SELECT id, status, fetched_at > now() - interval '1 day' AS fresh FROM pages WHERE url=$1`,
    [url],
  )).rows[0];
  if (cached && (cached.status === 'ok' || cached.fresh)) return Number(cached.id);

  let save: [string | null, string | null, 'ok' | 'failed', string | null];
  try {
    const page = await fetchAndClean(url);
    save = [page.title, page.text, 'ok', null];
  } catch (e) {
    const permanent = e instanceof PageFetchError && e.permanent;
    if (!permanent && !last) throw e;
    save = [null, null, 'failed', errText(e)];
  }
  const r = await db.query<{ id: string }>(
    `INSERT INTO pages (url, title, clean_text, status, error) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (url) DO UPDATE SET title=EXCLUDED.title, clean_text=EXCLUDED.clean_text,
       status=EXCLUDED.status, error=EXCLUDED.error, fetched_at=now()
     RETURNING id`,
    [url, ...save],
  );
  return Number(r.rows[0]!.id);
}

/** Send run messages for every (variant, runNo) that has no ai_runs row yet. Duplicates are harmless. */
export async function sendMissingRuns(db: Client, env: Env, testId: string): Promise<void> {
  const t = (await db.query<{ pages_total: number; runs_total: number }>('SELECT pages_total, runs_total FROM tests WHERE id=$1', [testId])).rows[0];
  if (!t || t.pages_total < 1) return;
  const variants = buildVariants(t.pages_total);
  const r = t.runs_total / variants.length; // runs per variant, fixed when the search finished
  const have = new Set(
    (await db.query<{ k: string }>(`SELECT variant || '#' || run_no AS k FROM ai_runs WHERE test_id=$1`, [testId])).rows.map((x) => x.k),
  );
  const msgs: { body: RunMsg }[] = [];
  for (let runNo = 1; runNo <= r; runNo++)
    for (const v of variants)
      if (!have.has(`${v.variant}#${runNo}`)) msgs.push({ body: { testId, variant: v.variant, draftPosition: v.draftPosition, runNo } });
  for (let i = 0; i < msgs.length; i += 100) await env.RUNS_Q.sendBatch(msgs.slice(i, i + 100));
}
