// Export eval results for the website's Accuracy page: web/public/accuracy.json (a static file,
// so the page needs no database call). Re-run after any eval run, then deploy.
// Usage (repo root): npx tsx worker/scripts/eval-export.ts
import fs from 'node:fs';
import path from 'node:path';
import { CONFIG } from '../src/config';
import { PROMPT_VERSION } from '../src/core/prompts';
import { scoreRows, topList, type EvalQ, type EvalRow } from './lib/evalMetrics';
import { connectScriptDb, loadRootEnv, safeError } from './lib/scriptDb';

const r3 = (x: number) => Math.round(x * 1000) / 1000;

loadRootEnv();
const db = await connectScriptDb();
try {
  const questions = (await db.query<EvalQ>('SELECT id, question, company, aliases FROM eval_questions ORDER BY id')).rows;
  const all = (await db.query<EvalRow & { prompt_version: string }>(
    'SELECT question_id, source, answer, recommended, cost_usd, web_searches, prompt_version FROM eval_answers',
  )).rows;
  const real = all.filter((r) => r.source === 'claude_api');
  const versions = [...new Set(all.filter((r) => r.source === 'tool').map((r) => r.prompt_version))].sort();

  const scores = versions.map((v) => ({ v, s: scoreRows(questions, [...real, ...all.filter((r) => r.source === 'tool' && r.prompt_version === v)]) }));
  const live = scores.find((x) => x.v === PROMPT_VERSION);
  if (!live || live.s.per.length === 0) throw new Error(`no eval answers for the live prompt ${PROMPT_VERSION}`);

  const out = {
    generatedAt: new Date().toISOString().slice(0, 10),
    model: CONFIG.MODEL,
    liveVersion: PROMPT_VERSION,
    runsPerSide: 5,
    questionCount: live.s.per.length,
    webSearches: real.reduce((t, r) => t + (r.web_searches ?? 0), 0),
    versions: scores.map(({ v, s }) => ({ version: v, top3: r3(s.top3), top5: r3(s.top5), top1: r3(s.top1), targetAgree: r3(s.agree) })),
    questions: live.s.per.map((p) => ({
      id: p.q.id,
      question: p.q.question,
      top3: r3(p.ov3),
      top5: r3(p.ov5),
      sameTop1: p.top1,
      tool: topList(p.A, 5),
      real: topList(p.B, 5),
      runs: p.A.runs,
    })),
  };
  const file = path.resolve(process.cwd(), 'web', 'public', 'accuracy.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`wrote ${file}`);
  for (const v of out.versions) console.log(v);
} catch (e) {
  console.error(safeError(e));
  process.exitCode = 1;
} finally {
  await db.end();
}
