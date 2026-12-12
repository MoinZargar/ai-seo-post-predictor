import { Hono } from 'hono';
import { CONFIG } from '../config';
import { labelCore } from '../core/brand';
import { validateTestInput } from '../core/validate';
import { withDb } from '../db';
import type { Env } from '../env';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const testsRoutes = new Hono<{ Bindings: Env }>();

// No access code (user decision 2026-12-11). Spend is capped by MAX_TESTS_PER_DAY and
// MAX_SPEND_PER_DAY_USD.
testsRoutes.post('/', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'invalid_input', details: ['body must be JSON'] }, 400);
  }
  const v = validateTestInput(body);
  if (!v.ok) return c.json({ error: 'invalid_input', details: v.details }, 400);
  const { question, site, draftText } = v.value;
  const core = labelCore(site.label);

  const testId = await withDb(c.env, async (db) => {
    const { rows } = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM tests WHERE created_at > now() - interval '1 day' AND is_example = false`,
    );
    if (rows[0]!.n >= CONFIG.MAX_TESTS_PER_DAY) return null;
    // company/aliases start from the domain; the search job refines them from the homepage.
    const ins = await db.query<{ id: string }>(
      `INSERT INTO tests (question, company, aliases, company_url, draft_title, draft_url, draft_text)
       VALUES ($1,$2,$3,$4,NULL,$5,$6) RETURNING id`,
      [question, core.charAt(0).toUpperCase() + core.slice(1), [site.host, core], site.url, `${site.origin}/blog/new-post`, draftText],
    );
    return ins.rows[0]!.id;
  });
  if (testId === null) return c.json({ error: 'daily_limit' }, 429);
  await c.env.SEARCH_Q.send({ testId });
  return c.json({ testId }, 202);
});

/** Most recent test (any status but failed), for the "Last test" page. Must stay above '/:id'. */
testsRoutes.get('/latest', async (c) => {
  const row = await withDb(c.env, async (db) => {
    const { rows } = await db.query(`SELECT id FROM tests WHERE status <> 'failed' ORDER BY created_at DESC LIMIT 1`);
    return rows[0];
  });
  if (!row) return c.json({ error: 'not_found' }, 404);
  return c.json({ id: row.id });
});

testsRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  if (!UUID_RE.test(id)) return c.json({ error: 'invalid_id' }, 400);
  const row = await withDb(c.env, async (db) => {
    const { rows } = await db.query(
      `SELECT id, question, company, aliases, company_url, status, pages_done, pages_total, runs_done, runs_failed,
              runs_total, result, error, created_at, finished_at
       FROM tests WHERE id=$1`,
      [id],
    );
    return rows[0];
  });
  if (!row) return c.json({ error: 'not_found' }, 404);
  const finished = row.status === 'done' || row.status === 'partial';
  return c.json({
    id: row.id,
    question: row.question,
    company: row.company,
    companyUrl: row.company_url,
    aliases: row.aliases ?? [],
    status: row.status,
    progress: {
      pagesDone: row.pages_done,
      pagesTotal: row.pages_total,
      runsDone: row.runs_done,
      runsFailed: row.runs_failed,
      runsTotal: row.runs_total,
    },
    result: finished ? row.result : null,
    error: row.error,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  });
});
