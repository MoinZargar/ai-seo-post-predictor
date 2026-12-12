import { describe, expect, it } from 'vitest';
import { buildPageList, makeDraftDoc, type PageDoc } from '../src/core/pageList';
import { buildExtractUserText, buildSimUserText, SIM_SYSTEM } from '../src/core/prompts';

const pages: PageDoc[] = Array.from({ length: 10 }, (_, i) => ({
  url: `https://site${i + 1}.com/a`, title: `Title ${i + 1}`, text: `Body of page ${i + 1}. ` + 'y'.repeat(5000),
}));

describe('simulate prompt', () => {
  it('never contains the target company name (company is not an input)', () => {
    const draft = makeDraftDoc({ draftText: 'A post about AEO tools. '.repeat(20), draftTitle: 'Best AEO tools' });
    const text = buildSimUserText('What is the best AEO tool?', buildPageList(pages, draft, 5));
    expect(text.toLowerCase()).not.toContain('maintouch');
    expect(SIM_SYSTEM.toLowerCase()).not.toContain('maintouch');
    expect(buildSimUserText.length).toBe(2); // signature: (question, pages) — no company argument
  });
  it('includes all pages in order with ranks 1..N, then the question', () => {
    const text = buildSimUserText('Q?', pages);
    let last = -1;
    for (let i = 1; i <= 10; i++) {
      const at = text.indexOf(`<result rank="${i}" url="https://site${i}.com/a" title="Title ${i}">`);
      expect(at).toBeGreaterThan(last);
      last = at;
    }
    expect(text.startsWith('<search_results>\n')).toBe(true);
    expect(text.endsWith('</search_results>\n\nQuestion: Q?')).toBe(true);
  });
  it('cuts pages to 4,000 chars and the draft to 8,000 chars', () => {
    const draft: PageDoc = { url: 'https://d.com', title: 'D', text: 'z'.repeat(9000), isDraft: true };
    const text = buildSimUserText('Q?', buildPageList(pages, draft, 1));
    expect(text).toContain('z'.repeat(8000));
    expect(text).not.toContain('z'.repeat(8001));
    expect(text).not.toContain('y'.repeat(4000));
    const firstPage = text.split('<result rank="2"')[1]!.split('</result>')[0]!;
    expect(firstPage.split('\n')[1]!.length).toBe(4000);
  });
  it('escapes quotes in attributes', () => {
    const text = buildSimUserText('Q', [{ url: 'https://a.com/?q="x"', title: 'Say "hi"', text: 't' }]);
    expect(text).toContain('url="https://a.com/?q=&quot;x&quot;" title="Say &quot;hi&quot;"');
  });
});

describe('extract prompt', () => {
  it('lists sources (url + title only) then the answer', () => {
    const t = buildExtractUserText('hi', [{ url: 'https://a.com/x', title: 'A "q"' }, { url: 'https://b.com', title: 'B' }]);
    expect(t).toBe('<sources>\n<source rank="1" url="https://a.com/x" title="A &quot;q&quot;"/>\n<source rank="2" url="https://b.com" title="B"/>\n</sources>\n<answer>\nhi\n</answer>');
  });
});
