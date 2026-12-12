import { Hono } from 'hono';
import { withDb } from '../db';
import type { Env } from '../env';

export const examplesRoutes = new Hono<{ Bindings: Env }>();

/** Public examples: no access code, no Claude calls. */
examplesRoutes.get('/', async (c) => {
  const rows = await withDb(c.env, async (db) => {
    const r = await db.query(
      `SELECT id, question, company, aliases, company_url, result, example_note, finished_at
       FROM tests WHERE is_example AND status IN ('done','partial')
       ORDER BY finished_at DESC LIMIT 50`,
    );
    return r.rows;
  });
  return c.json(
    rows.map((r) => ({ id: r.id, question: r.question, company: r.company, aliases: r.aliases ?? [], companyUrl: r.company_url, exampleNote: r.example_note, result: r.result, finishedAt: r.finished_at })),
  );
});
