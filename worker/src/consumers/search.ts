import type { Client } from 'pg';
import { CONFIG } from '../config';
import { brandFromSite, parseCompanyUrl } from '../core/brand';
import { buildVariants } from '../core/variants';
import { withDb } from '../db';
import type { Env, PageMsg, SearchMsg } from '../env';
import { RetryLater } from '../errors';
import { runsPerVariant } from '../runsConfig';
import { braveSearch, BraveRateLimitError, type SearchResult } from '../services/brave';
import { fetchSiteMeta } from '../services/siteMeta';

/** Consumer 1: Brave search → test_pages rows → one pages-q message per result. */
export async function handleSearch(msg: Message<SearchMsg>, env: Env): Promise<void> {
  const { testId } = msg.body;
  const last = msg.attempts >= CONFIG.MAX_ATTEMPTS.search;
  await withDb(env, async (db) => {
    const { rows } = await db.query<{ question: string; status: string; company_url: string | null }>(
      'SELECT question, status, company_url FROM tests WHERE id=$1',
      [testId],
    );
    const test = rows[0];
    if (!test) return;
    // Retry after a crash between the status update and sendBatch: resend unfinished pages (idempotent).
    if (test.status === 'fetching_pages' && msg.attempts > 1) return sendPendingPages(db, env, testId);
    if (test.status !== 'queued') return;

    // SEARCH_CACHE_DAYS = 0: Brave terms forbid storing results, so always search fresh.
    // Company name from its homepage (free: no Claude/Brave call), in parallel with the search.
    const site = test.company_url ? parseCompanyUrl(test.company_url) : null;
    const metaP = site ? fetchSiteMeta(site.origin) : Promise.resolve(null);

    let results: SearchResult[];
    try {
      results = await braveSearch(test.question, env.BRAVE_API_KEY);
    } catch (e) {
      if (!last && e instanceof BraveRateLimitError) throw new RetryLater(e.retryAfter ?? 30, 'brave 429');
      if (!last) throw e;
      await db.query(`UPDATE tests SET status='failed', error='search failed', finished_at=now() WHERE id=$1 AND status='queued'`, [testId]);
      return;
    }

    if (results.length === 0) {
      await db.query(`UPDATE tests SET status='failed', error='no search results', finished_at=now() WHERE id=$1 AND status='queued'`, [testId]);
      return;
    }

    const meta = await metaP;
    if (site && meta) {
      const b = brandFromSite(site, meta);
      await db.query(`UPDATE tests SET company=$2, aliases=$3 WHERE id=$1 AND status='queued'`, [testId, b.company, b.aliases]);
    }

    for (const r of results) {
      await db.query(
        `INSERT INTO test_pages (test_id, rank, url, title, fallback_text) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (test_id, rank) DO NOTHING`,
        [testId, r.rank, r.url, r.title, r.snippet],
      );
    }
    const n = results.length;
    const runsTotal = buildVariants(n).length * runsPerVariant(env);
    const up = await db.query(
      `UPDATE tests SET status='fetching_pages', search_id=$2, pages_total=$3, runs_total=$4
       WHERE id=$1 AND status='queued' RETURNING id`,
      [testId, null, n, runsTotal],
    );
    if (up.rowCount === 0) return; // someone else advanced it
    await env.PAGES_Q.sendBatch(results.map((r) => ({ body: { testId, rank: r.rank, url: r.url } satisfies PageMsg })));
  });
}

async function sendPendingPages(db: Client, env: Env, testId: string): Promise<void> {
  const { rows } = await db.query<{ rank: number; url: string }>('SELECT rank, url FROM test_pages WHERE test_id=$1 AND done=false ORDER BY rank', [testId]);
  if (rows.length > 0) await env.PAGES_Q.sendBatch(rows.map((r) => ({ body: { testId, rank: r.rank, url: r.url } })));
}
