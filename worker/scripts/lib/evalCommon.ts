// Shared helpers for the eval scripts (Phase 6). Node only.
import type pg from 'pg';
import { CONFIG } from '../../src/config';
import { MIN_PAGE_CHARS } from '../../src/core/htmlText';
import type { PageDoc } from '../../src/core/pageList';
import { claudeRetryAfter } from '../../src/services/claude';
import type { SearchResult } from '../../src/services/brave';
import { cleanHtmlNode } from './cleanHtmlNode';

export const RUNS_PER_QUESTION = 5;
export const MAX_PARALLEL = 3;
export const WEB_SEARCH_PRICE_USD = 0.01; // $10 per 1,000 searches (claude-api skill, Dec 2026)

export type EvalQuestion = { id: number; question: string; company: string; aliases: string[] };

/** --q 1,2  → those ids; default all. Questions ordered by id. */
export async function loadQuestions(db: pg.Client, argv: string[]): Promise<EvalQuestion[]> {
  const i = argv.indexOf('--q');
  const ids = i >= 0 ? (argv[i + 1] ?? '').split(',').map(Number).filter((n) => n > 0) : null;
  const { rows } = await db.query<EvalQuestion>('SELECT id, question, company, aliases FROM eval_questions ORDER BY id');
  return ids ? rows.filter((r) => ids.includes(r.id)) : rows;
}

export async function doneRuns(db: pg.Client, qid: number, source: string, version = 'sim-v1'): Promise<Set<number>> {
  const { rows } = await db.query<{ run_no: number }>(
    'SELECT run_no FROM eval_answers WHERE question_id=$1 AND source=$2 AND prompt_version=$3',
    [qid, source, version],
  );
  return new Set(rows.map((r) => r.run_no));
}

/** Run tasks with at most `limit` in flight. */
export async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]!);
  });
  await Promise.all(workers);
}

/** Retry a Claude call on 429/529, honoring retry-after (max 5 tries). */
export async function withClaudeRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const wait = claudeRetryAfter(e);
      if (wait === null || attempt >= 5) throw e;
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
  }
}

/** Fetch + clean one page in Node (same rules as the Worker). Falls back to the Brave snippet. */
export async function fetchPageNode(r: SearchResult): Promise<PageDoc> {
  const fallback: PageDoc = { url: r.url, title: r.title, text: r.snippet };
  try {
    const res = await fetch(r.url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AISEOPostPredictor/1.0)', Accept: 'text/html' },
    });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) return fallback;
    const buf = Buffer.from(await res.arrayBuffer()).subarray(0, CONFIG.PAGE_MAX_BYTES);
    const c = cleanHtmlNode(buf.toString('utf8'));
    if (c.text.length < MIN_PAGE_CHARS) return fallback;
    return { url: r.url, title: c.title || r.title, text: c.text };
  } catch {
    return fallback;
  }
}
