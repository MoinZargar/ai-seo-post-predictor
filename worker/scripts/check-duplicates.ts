// Reliability check (testing.md §3): deliver every queue message TWICE and confirm that
// counters do not double, no duplicate rows appear, and next-stage messages are sent once.
// Runs the real consumer code in Node against the real DB, with fake queues.
// Uses cached pages from an earlier run of the same question (HTMLRewriter is Workers-only).
// Cost: RUNS_PER_VARIANT=1 → ~4 runs ≈ $0.005. Usage: npx tsx worker/scripts/check-duplicates.ts
import fs from 'node:fs';
import { handlePage } from '../src/consumers/pages';
import { handleRun } from '../src/consumers/runs';
import { handleSearch } from '../src/consumers/search';
import type { Env, PageMsg, RunMsg, SearchMsg } from '../src/env';
import { connectScriptDb, loadRootEnv, requireEnv } from './lib/scriptDb';

loadRootEnv();
const sent = { pages: [] as PageMsg[], runs: [] as RunMsg[] };
const fakeQueue = <T>(sink: T[]) => ({ send: async (b: T) => void sink.push(b), sendBatch: async (bs: Iterable<{ body: T }>) => { for (const b of bs) sink.push(b.body); } });
const dbUrl = requireEnv('DATABASE_URL').replace(/sslmode=[^&]*/, 'sslmode=no-verify');
const env = {
  HYPERDRIVE: { connectionString: dbUrl },
  SEARCH_Q: fakeQueue([]), PAGES_Q: fakeQueue(sent.pages), RUNS_Q: fakeQueue(sent.runs),
  BRAVE_API_KEY: requireEnv('BRAVE_API_KEY'), ANTHROPIC_API_KEY: requireEnv('ANTHROPIC_API_KEY'),
  RUNS_PER_VARIANT: '1',
} as unknown as Env;
const msg = <T>(body: T) => ({ body, attempts: 1, id: 'x', timestamp: new Date(), ack() {}, retry() {} }) as unknown as Message<T>;

const fixture = JSON.parse(fs.readFileSync('worker/test/fixtures/sample-test.json', 'utf8'));
const db = await connectScriptDb();
const ok = (cond: boolean, what: string) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}`); if (!cond) process.exitCode = 1; };
try {
  const id = (await db.query(
    `INSERT INTO tests (question, company, aliases, draft_title, draft_url, draft_text) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [fixture.question, fixture.company, fixture.aliases, fixture.draftTitle, fixture.draftUrl, fixture.draftText],
  )).rows[0].id as string;
  const t = async () => (await db.query('SELECT * FROM tests WHERE id=$1', [id])).rows[0];

  await handleSearch(msg<SearchMsg>({ testId: id }), env);
  await handleSearch(msg<SearchMsg>({ testId: id }), env);
  const n = (await t()).pages_total;
  ok(sent.pages.length === n, `search twice → ${sent.pages.length} page messages sent (expected ${n})`);
  ok(Number((await db.query('SELECT count(*) FROM test_pages WHERE test_id=$1', [id])).rows[0].count) === n, 'test_pages rows = N');

  for (const p of [...sent.pages]) { await handlePage(msg(p), env); await handlePage(msg(p), env); }
  const afterPages = await t();
  ok(afterPages.pages_done === n && afterPages.status === 'running', `pages twice → pages_done ${afterPages.pages_done}/${n}, status ${afterPages.status}`);
  ok(sent.runs.length === afterPages.runs_total, `run messages sent once: ${sent.runs.length} (expected ${afterPages.runs_total})`);

  await Promise.all(sent.runs.map(async (r) => { await handleRun(msg(r), env); await handleRun(msg(r), env); }));
  const end = await t();
  const rows = Number((await db.query('SELECT count(*) FROM ai_runs WHERE test_id=$1', [id])).rows[0].count);
  ok(rows === end.runs_total, `runs twice → ai_runs rows ${rows} (expected ${end.runs_total})`);
  ok(end.runs_done + end.runs_failed === end.runs_total, `runs_done+failed = ${end.runs_done + end.runs_failed}/${end.runs_total}`);
  ok(end.status === 'done' && end.result !== null, `final status ${end.status}, result filled`);
  console.log('test id:', id);
} finally {
  await db.end();
}
