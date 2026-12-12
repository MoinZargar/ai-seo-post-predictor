// Eval side A — our pipeline, no draft: Brave top 10 → pages → simulate → extract.
// Usage (repo root): npx tsx worker/scripts/eval-tool.ts [--q 1,2] [--prompt sim-v2]
// Safe to stop and restart: existing (question, source, run_no) rows are skipped.
import { costUsd, totalInputTokens, totalOutputTokens, type Usage } from '../src/core/cost';
import { PROMPT_VERSION, SIM_PROMPTS } from '../src/core/prompts';
import { braveSearch } from '../src/services/brave';
import { extract, makeClaude, simulate } from '../src/services/claude';
import { doneRuns, fetchPageNode, loadQuestions, MAX_PARALLEL, pool, RUNS_PER_QUESTION, withClaudeRetry } from './lib/evalCommon';
import { connectScriptDb, loadRootEnv, requireEnv, safeError } from './lib/scriptDb';

loadRootEnv();
const db = await connectScriptDb();
const claude = makeClaude(requireEnv('ANTHROPIC_API_KEY'));
let spent = 0;
const pi = process.argv.indexOf('--prompt');
const version = pi >= 0 ? process.argv[pi + 1]! : PROMPT_VERSION;
const system = SIM_PROMPTS[version];
if (!system) throw new Error(`unknown prompt version ${version}`);
try {
  for (const q of await loadQuestions(db, process.argv)) {
    const done = await doneRuns(db, q.id, 'tool', version);
    const todo = Array.from({ length: RUNS_PER_QUESTION }, (_, i) => i + 1).filter((n) => !done.has(n));
    if (todo.length === 0) continue;
    const results = await braveSearch(q.question, requireEnv('BRAVE_API_KEY'));
    const pages = await Promise.all(results.map(fetchPageNode));
    const full = pages.filter((p, i) => p.text !== results[i]!.snippet).length;
    let failed = 0;
    await pool(todo, MAX_PARALLEL, async (runNo) => {
      try {
      const usages: Usage[] = [];
      const sim = await withClaudeRetry(() => simulate(claude, q.question, pages, system));
      usages.push(sim.usage);
      const ext = await withClaudeRetry(() => extract(claude, sim.answer, pages));
      usages.push(ext.usage);
      const cost = costUsd(usages);
      spent += cost;
      await db.query(
        `INSERT INTO eval_answers (question_id, source, run_no, answer, recommended, input_tokens, output_tokens, web_searches, cost_usd, prompt_version)
         VALUES ($1,'tool',$2,$3,$4,$5,$6,0,$7,$8) ON CONFLICT (question_id, source, run_no, prompt_version) DO NOTHING`,
        [q.id, runNo, sim.answer, JSON.stringify(ext.recommended), totalInputTokens(usages), totalOutputTokens(usages), cost, version],
      );
      } catch (e) {
        failed++;
        console.log(`  q${q.id} run ${runNo} failed (will retry on next start): ${safeError(e)}`);
      }
    });
    console.log(`q${q.id} tool ${version}: ${todo.length - failed}/${todo.length} runs, ${full}/${pages.length} pages read in full, total spent $${spent.toFixed(4)}`);
  }
} catch (e) {
  console.error(safeError(e));
  process.exitCode = 1;
} finally {
  await db.end();
}
