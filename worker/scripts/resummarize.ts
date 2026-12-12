// Recompute tests.result from saved ai_runs (no API calls). Use after a change to summary or
// matching code. Runs saved with websites (ext-v2) are re-matched first; older runs keep their counts.
// Usage (from repo root): npx tsx worker/scripts/resummarize.ts <testId> [...]
import { hostOf, matchSite } from '../src/core/mentions';
import { summarize, type RunRow } from '../src/core/summary';
import { connectScriptDb, loadRootEnv, safeError } from './lib/scriptDb';

loadRootEnv();
const ids = process.argv.slice(2);
if (ids.length === 0) throw new Error('give one or more test ids');
const db = await connectScriptDb();
try {
  for (const id of ids) {
    const t = (await db.query('SELECT pages_total, status, company, company_url, aliases FROM tests WHERE id=$1', [id])).rows[0];
    if (!t || (t.status !== 'done' && t.status !== 'partial')) {
      console.log(`${id}: skipped (not finished)`);
      continue;
    }
    const hosts = [t.company_url, ...(t.aliases ?? [])].map(hostOf).filter((h: string | null): h is string => h !== null);
    const saved = (await db.query('SELECT id, recommended, answer FROM ai_runs WHERE test_id=$1 AND status=\x27done\x27', [id])).rows;
    let changed = 0;
    for (const r of saved) {
      const rec = r.recommended ?? [];
      if (rec.length > 0 && typeof rec[0] === 'string') continue; // ext-v1 run: no websites saved
      const m = matchSite(hosts, t.company, rec, r.answer ?? '');
      const u = await db.query(
        'UPDATE ai_runs SET target_mentioned=$2, target_position=$3 WHERE id=$1 AND (target_mentioned IS DISTINCT FROM $2 OR target_position IS DISTINCT FROM $3)',
        [r.id, m.mentioned, m.position],
      );
      changed += u.rowCount ?? 0;
    }
    console.log(`${id}: re-matched, ${changed} runs changed`);
    const runs: RunRow[] = (await db.query(
      `SELECT variant, draft_position, run_no, status, recommended, target_mentioned, target_position, answer
       FROM ai_runs WHERE test_id=$1 ORDER BY variant, run_no`,
      [id],
    )).rows.map((r) => ({
      variant: r.variant, draftPosition: r.draft_position, runNo: r.run_no, status: r.status,
      recommended: r.recommended, targetMentioned: r.target_mentioned, targetPosition: r.target_position, answer: r.answer,
    }));
    const s = summarize({ pagesUsed: t.pages_total }, runs);
    await db.query('UPDATE tests SET result=$2 WHERE id=$1', [id, JSON.stringify(s)]);
    console.log(`${id}: ${s.verdict} | top: ${s.topCompaniesToday.map((c) => `${c.name} ${c.count}`).join(', ')}`);
  }
} catch (e) {
  console.error(safeError(e));
  process.exitCode = 1;
} finally {
  await db.end();
}
