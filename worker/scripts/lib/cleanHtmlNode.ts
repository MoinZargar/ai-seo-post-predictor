// Node adapter for the shared HTML cleaning rules (used by tests and prefetch-pages.ts).
// The Worker uses the HTMLRewriter adapter in src/services/fetchPage.ts with the same rules.
import { Parser } from 'htmlparser2';
import { HtmlTextCollector, type CleanResult } from '../../src/core/htmlText';

export function cleanHtmlNode(html: string): CleanResult {
  const c = new HtmlTextCollector();
  const parser = new Parser(
    {
      onopentag: (name) => c.open(name),
      onclosetag: (name) => c.close(name),
      ontext: (t) => c.text(t),
    },
    { decodeEntities: false, lowerCaseTags: true },
  );
  parser.write(html);
  parser.end();
  return c.result();
}
