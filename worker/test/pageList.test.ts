import { describe, expect, it } from 'vitest';
import { buildPageList, makeDraftDoc, DEFAULT_DRAFT_URL, type PageDoc } from '../src/core/pageList';

const pages: PageDoc[] = Array.from({ length: 10 }, (_, i) => ({ url: `https://s${i + 1}.com`, title: `P${i + 1}`, text: `t${i + 1}` }));
const draft: PageDoc = { url: 'https://d.com', title: 'D', text: 'draft', isDraft: true };
const titles = (l: PageDoc[]) => l.map((p) => p.title);

describe('buildPageList', () => {
  it('null position returns pages unchanged', () => expect(buildPageList(pages, draft, null)).toBe(pages));
  it('draft at 1', () => expect(titles(buildPageList(pages, draft, 1))).toEqual(['D', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9']));
  it('draft at 5', () => expect(titles(buildPageList(pages, draft, 5))).toEqual(['P1', 'P2', 'P3', 'P4', 'D', 'P5', 'P6', 'P7', 'P8', 'P9']));
  it('draft last', () => expect(titles(buildPageList(pages, draft, 10))).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'D']));
  it('size stays N for small lists', () => {
    const three = pages.slice(0, 3);
    expect(titles(buildPageList(three, draft, 3))).toEqual(['P1', 'P2', 'D']);
    expect(buildPageList(three, draft, 1)).toHaveLength(3);
  });
  it('rejects positions outside 1..N', () => {
    expect(() => buildPageList(pages.slice(0, 3), draft, 5)).toThrow();
    expect(() => buildPageList(pages, draft, 0)).toThrow();
  });
});

describe('makeDraftDoc', () => {
  it('uses defaults: example URL and first non-empty line as title', () => {
    const d = makeDraftDoc({ draftText: '\n  My Post Title  \nBody text' });
    expect(d).toMatchObject({ url: DEFAULT_DRAFT_URL, title: 'My Post Title', isDraft: true });
  });
  it('uses given title/url and cuts text to 8,000 chars', () => {
    const d = makeDraftDoc({ draftText: 'x'.repeat(9000), draftTitle: 'T', draftUrl: 'https://m.com/p' });
    expect(d.title).toBe('T');
    expect(d.url).toBe('https://m.com/p');
    expect(d.text).toHaveLength(8000);
  });
});
