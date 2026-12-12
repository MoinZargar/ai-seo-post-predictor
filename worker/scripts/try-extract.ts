// Re-run only the extract call on saved answers of a finished test (small cost) and show the
// website-based match. Usage: npx tsx worker/scripts/try-extract.ts <testId> [variant] [runNo]
import { hostOf, matchSite } from '../src/core/mentions';
import { buildPageList, makeDraftDoc, type PageDoc } from '../src/core/pageList';
import { extract, makeClaude } from '../src/services/claude';
import { connectScriptDb, loadRootEnv, requireEnv, safeError } from './lib/scriptDb';

loadRootEnv();
const [testId, variant = 'draft@1', runNo = '1'] = process.argv.slice(2);
if (!testId) throw new Error('give a test id');
const db = await connectScriptDb();
try {
  const t = (await db.query('SELECT company, company_url, aliases, draft_text, draft_title, draft_url FROM tests WHERE id=$1', [testId])).rows[0];
  const run = (await db.query('SELECT draft_position, answer FROM ai_runs WHERE test_id=$1 AND variant=$2 AND run_no=$3', [testId, variant, Number(runNo)])).rows[0];
  if (!t || !run?.answer) throw new Error('test or run not found');
  const base: PageDoc[] = (await db.query('SELECT url, coalesce(title, \'\') AS title FROM test_pages WHERE test_id=$1 ORDER BY rank', [testId]))
    .rows.map((r) => ({ url: r.url, title: r.title, text: '' }));
  const draft = makeDraftDoc({ draftText: t.draft_text, draftTitle: t.draft_title, draftUrl: t.draft_url });
  const pages = buildPageList(base, draft, run.draft_position);
  const ext = await extract(makeClaude(requireEnv('ANTHROPIC_API_KEY')), run.answer, pages);
  console.log(JSON.stringify(ext.recommended, null, 1));
  const hosts = [t.company_url, ...(t.aliases ?? [])].map(hostOf).filter((h): h is string => h !== null);
  console.log('target', hosts, 'match', matchSite(hosts, t.company, ext.recommended, run.answer), 'tokens in/out', ext.usage.input_tokens, ext.usage.output_tokens);
} catch (e) {
  console.error(safeError(e));
  process.exitCode = 1;
} finally {
  await db.end();
}
