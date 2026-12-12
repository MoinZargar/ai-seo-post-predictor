// Eval side B — real Claude via the API with its web search tool. User message = the question only.
// Usage (repo root): npx tsx worker/scripts/eval-claude.ts [--q 1,2]
// Safe to stop and restart: existing (question, source, run_no) rows are skipped.
import type Anthropic from '@anthropic-ai/sdk';
import { CONFIG } from '../src/config';
import { costUsd, totalInputTokens, totalOutputTokens, type Usage } from '../src/core/cost';
import { extract, makeClaude } from '../src/services/claude';
import { doneRuns, loadQuestions, MAX_PARALLEL, pool, RUNS_PER_QUESTION, WEB_SEARCH_PRICE_USD, withClaudeRetry } from './lib/evalCommon';
import { connectScriptDb, loadRootEnv, requireEnv, safeError } from './lib/scriptDb';

const SYSTEM = 'You are a helpful AI assistant.';
const TOOLS = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 3 }] as unknown as Anthropic.ToolUnion[];
const MAX_RESUMES = 5;

type Source = { url: string; title: string };

/** One real-Claude answer: resumes pause_turn, returns final text, sources seen, usage, search count. */
async function askClaude(client: Anthropic, question: string) {
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: question }];
  const usages: Usage[] = [];
  const sources: Source[] = [];
  let searches = 0;
  let container: string | undefined;
  let last: Anthropic.Message | null = null;
  for (let i = 0; i <= MAX_RESUMES; i++) {
    const res: Anthropic.Message = await withClaudeRetry(() =>
      client.messages.create({
        model: CONFIG.MODEL,
        max_tokens: 2048, // 1024 cut off 2 of 5 pilot answers; a real user gets the full answer
        output_config: { effort: CONFIG.EFFORT },
        system: SYSTEM,
        tools: TOOLS,
        messages,
        ...(container ? { container } : {}),
      } as Anthropic.MessageCreateParamsNonStreaming),
    );
    usages.push(res.usage);
    searches += (res.usage as { server_tool_use?: { web_search_requests?: number } }).server_tool_use?.web_search_requests ?? 0;
    container = (res as { container?: { id?: string } }).container?.id ?? container;
    for (const b of res.content as { type: string; content?: unknown }[]) {
      if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
        for (const r of b.content as { type: string; url?: string; title?: string }[]) {
          if (r.type === 'web_search_result' && r.url && !sources.some((s) => s.url === r.url)) sources.push({ url: r.url, title: r.title ?? '' });
        }
      }
    }
    last = res;
    if (res.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: res.content });
  }
  if (!last || last.stop_reason === 'pause_turn') throw new Error('turn still paused after resumes');
  if (last.stop_reason === 'refusal') throw new Error('refusal');
  // Answer = text blocks after the last search result (the final answer), else all text.
  const blocks = last.content as { type: string; text?: string }[];
  const lastTool = blocks.map((b) => b.type).lastIndexOf('web_search_tool_result');
  const pick = (from: number) => blocks.slice(from).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('').trim();
  const answer = pick(lastTool + 1) || pick(0);
  return { answer, sources, usages, searches, stop: last.stop_reason };
}

loadRootEnv();
const db = await connectScriptDb();
const client = makeClaude(requireEnv('ANTHROPIC_API_KEY'));
let spent = 0;
try {
  for (const q of await loadQuestions(db, process.argv)) {
    const done = await doneRuns(db, q.id, 'claude_api');
    const todo = Array.from({ length: RUNS_PER_QUESTION }, (_, i) => i + 1).filter((n) => !done.has(n));
    if (todo.length === 0) continue;
    let searchesQ = 0;
    let failed = 0;
    await pool(todo, MAX_PARALLEL, async (runNo) => {
      try {
      const a = await askClaude(client, q.question);
      const ext = await withClaudeRetry(() => extract(client, a.answer, a.sources));
      const usages = [...a.usages, ext.usage];
      const cost = costUsd(usages) + a.searches * WEB_SEARCH_PRICE_USD;
      spent += cost;
      searchesQ += a.searches;
      if (a.stop === 'max_tokens') console.log(`  q${q.id} run ${runNo}: answer hit max_tokens`);
      await db.query(
        `INSERT INTO eval_answers (question_id, source, run_no, answer, recommended, input_tokens, output_tokens, web_searches, cost_usd)
         VALUES ($1,'claude_api',$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (question_id, source, run_no, prompt_version) DO NOTHING`,
        [q.id, runNo, a.answer, JSON.stringify(ext.recommended), totalInputTokens(usages), totalOutputTokens(usages), a.searches, cost],
      );
      } catch (e) {
        failed++;
        console.log(`  q${q.id} run ${runNo} failed (will retry on next start): ${safeError(e)}`);
      }
    });
    console.log(`q${q.id} claude_api: ${todo.length - failed}/${todo.length} runs, ${searchesQ} web searches, total spent $${spent.toFixed(4)}`);
  }
} catch (e) {
  console.error(safeError(e));
  process.exitCode = 1;
} finally {
  await db.end();
}
