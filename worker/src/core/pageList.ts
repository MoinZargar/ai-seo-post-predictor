import { CONFIG } from '../config';

export type PageDoc = { url: string; title: string; text: string; isDraft?: boolean };

export const DEFAULT_DRAFT_URL = 'https://example.com/blog/new-post';

/** The draft as a search-result page. Text is cut to DRAFT_MAX_CHARS. */
export function makeDraftDoc(input: {
  draftText: string;
  draftTitle?: string | null;
  draftUrl?: string | null;
}): PageDoc {
  const text = input.draftText.trim();
  const firstLine = (text.split(/\r?\n/).find((l) => l.trim() !== '') ?? '').trim().slice(0, 200);
  return {
    url: input.draftUrl?.trim() || DEFAULT_DRAFT_URL,
    title: input.draftTitle?.trim() || firstLine,
    text: text.slice(0, CONFIG.DRAFT_MAX_CHARS),
    isDraft: true,
  };
}

/**
 * Insert the draft at position P (1-based). The list size never changes:
 * the draft pushes the others down and the old last page drops. P = null → pages unchanged.
 */
export function buildPageList(pages: PageDoc[], draft: PageDoc, p: number | null): PageDoc[] {
  if (p === null) return pages;
  const n = pages.length;
  if (!Number.isInteger(p) || p < 1 || p > n) throw new Error(`buildPageList: bad position ${p} for ${n} pages`);
  return [...pages.slice(0, p - 1), draft, ...pages.slice(p - 1)].slice(0, n);
}
