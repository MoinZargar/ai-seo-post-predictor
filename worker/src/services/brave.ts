import { CONFIG } from '../config';
import { decodeEntities } from '../core/htmlText';
import { parseRetryAfter } from '../errors';

export type SearchResult = { rank: number; url: string; title: string; snippet: string };

export class BraveRateLimitError extends Error {
  constructor(public readonly retryAfter: number | null) {
    super('brave rate limited');
  }
}

const stripTags = (s: string): string => decodeEntities(s.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();

/** Brave Web Search, top 10, http(s) only, Brave's order. Results are not stored (Brave terms). */
export async function braveSearch(question: string, apiKey: string): Promise<SearchResult[]> {
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(question)}&count=${CONFIG.MAX_PAGES}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'X-Subscription-Token': apiKey },
    signal: AbortSignal.timeout(15000),
  });
  if (res.status === 429) {
    throw new BraveRateLimitError(parseRetryAfter(res.headers.get('retry-after')) ?? parseRetryAfter(res.headers.get('x-ratelimit-reset')));
  }
  if (!res.ok) throw new Error(`brave http ${res.status}`);
  const data = (await res.json()) as { web?: { results?: { url?: string; title?: string; description?: string }[] } };
  const out: SearchResult[] = [];
  for (const r of data.web?.results ?? []) {
    if (!r.url || !/^https?:\/\//i.test(r.url)) continue;
    out.push({ rank: out.length + 1, url: r.url, title: stripTags(r.title ?? ''), snippet: stripTags(r.description ?? '') });
    if (out.length >= CONFIG.MAX_PAGES) break;
  }
  return out;
}
