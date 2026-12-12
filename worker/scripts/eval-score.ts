// Eval scoring: tool (side A) vs real Claude API (side B). Writes one eval_scores row and
// docs/eval-report-<version>.md (per-question detail). docs/eval-report.md is the hand-written summary.
// Usage (repo root): npx tsx worker/scripts/eval-score.ts [--prompt sim-v2] [--dry]
// --dry prints the numbers only (for the pilot): no DB row, no report file.
// --prompt picks which simulation prompt's tool answers to score (real-Claude answers are shared).
import fs from 'node:fs';
import path from 'node:path';
import { EXTRACT_VERSION, PROMPT_VERSION } from '../src/core/prompts';
import { CONFIG } from '../src/config';
import { scoreRows, topList, type EvalQ, type EvalRow, type Side } from './lib/evalMetrics';
import { connectScriptDb, loadRootEnv, safeError } from './lib/scriptDb';

const fmt = (s: Side, k: number) => topList(s, k).map((c) => `${c.name} (${c.count}/${s.runs})`).join(', ') || '—';
const pct = (x: number) => `${Math.round(x * 100)}%`;

loadRootEnv();
const dry = process.argv.includes('--dry');
const pi = process.argv.indexOf('--prompt');
const version = pi >= 0 ? process.argv[pi + 1]! : PROMPT_VERSION;
const db = await connectScriptDb();
try {
  const questions = (await db.query<EvalQ>('SELECT id, question, company, aliases FROM eval_questions ORDER BY id')).rows;
  const rows = (await db.query<EvalRow>(
    `SELECT question_id, source, answer, recommended, cost_usd, web_searches FROM eval_answers
     WHERE source = 'claude_api' OR (source = 'tool' AND prompt_version = $1)`,
    [version],
  )).rows;
  const s = scoreRows(questions, rows);
  if (s.per.length === 0) throw new Error('no question has answers from both sides yet');
  const cost = (src: string) => rows.filter((r) => r.source === src).reduce((t, r) => t + Number(r.cost_usd), 0);
  const searches = rows.filter((r) => r.source === 'claude_api').reduce((t, r) => t + (r.web_searches ?? 0), 0);

  console.log(`${version}: questions scored ${s.per.length}`);
  console.log(`top3_overlap ${s.top3.toFixed(3)} | top5_overlap ${s.top5.toFixed(3)} | top1_match ${s.top1.toFixed(3)} | target_agree ${s.agree.toFixed(3)}`);
  console.log(`cost: tool $${cost('tool').toFixed(4)}, claude_api $${cost('claude_api').toFixed(4)} (${searches} web searches)`);
  if (dry) process.exit(0);

  await db.query(
    `INSERT INTO eval_scores (prompt_version, compared, n_questions, top3_overlap, top1_match, target_agree, notes)
     VALUES ($1,'tool_vs_claude_api',$2,$3,$4,$5,$6)`,
    [version, s.per.length, s.top3, s.top1, s.agree, `${CONFIG.MODEL}, extract ${EXTRACT_VERSION}, effort ${CONFIG.EFFORT}, top5_overlap ${s.top5.toFixed(4)}`],
  );

  const date = new Date().toISOString().slice(0, 10);
  const absent = s.per.filter((p) => p.A.targetRuns === 0 && p.B.targetRuns === 0).map((p) => `- ${p.q.question}`);
  const table = s.per.map((p) =>
    `| ${p.q.id}. ${p.q.question.replace(/\|/g, '/')} | ${fmt(p.A, 5)} | ${fmt(p.B, 5)} | ${p.ov3.toFixed(2)} | ${p.ov5.toFixed(2)} | ${p.A.targetRuns}/${p.A.runs} · ${p.B.targetRuns}/${p.B.runs} |`);
  const md = `# Eval detail: our tool (\`${version}\`) vs real Claude (API with web search)

Date: ${date} · Model: \`${CONFIG.MODEL}\` (effort ${CONFIG.EFFORT}) · Extract: \`${EXTRACT_VERSION}\`
Questions scored: ${s.per.length} · Runs per question per side: 5 · Summary: [eval-report.md](eval-report.md)

| Metric | Value |
|---|---|
| Top-3 overlap | **${pct(s.top3)}** |
| Top-5 overlap | **${pct(s.top5)}** |
| Top-1 match | **${pct(s.top1)}** |
| Maintouch agreement | **${pct(s.agree)}** |

## Per question (top 5 each side, with how many of 5 answers named them)

| Question | Our tool | Real Claude | Top-3 overlap | Top-5 overlap | Maintouch tool · real |
|---|---|---|---|---|---|
${table.join('\n')}

## Questions where Maintouch is absent on both sides

${absent.join('\n') || '- none'}

## Cost (owner info)

- Our tool: $${cost('tool').toFixed(4)}
- Real Claude API: $${cost('claude_api').toFixed(4)} including ${searches} web searches at $10 per 1,000
`;
  const out = path.resolve(process.cwd(), 'docs', `eval-report-${version}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, md);
  console.log(`wrote ${out}`);
} catch (e) {
  console.error(safeError(e));
  process.exitCode = 1;
} finally {
  await db.end();
}
