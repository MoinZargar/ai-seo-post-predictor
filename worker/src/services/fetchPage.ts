import { CONFIG } from '../config';
import { BLOCK_TAGS, HtmlTextCollector, MAIN_TAGS, MIN_PAGE_CHARS, SKIP_TAGS, type CleanResult } from '../core/htmlText';

/** permanent = retrying will not help (404, not HTML, too little text, site rate limit). */
export class PageFetchError extends Error {
  constructor(message: string, public readonly permanent: boolean) {
    super(message);
  }
}

const PERMANENT_STATUS = new Set([401, 403, 404, 410, 451, 429]); // 429: do not hammer websites
const SELECTOR = [...SKIP_TAGS, ...BLOCK_TAGS, ...MAIN_TAGS, 'title'].join(',');

/** Pass at most `max` bytes through, then end the stream. */
function limitBytes(body: ReadableStream<Uint8Array>, max: number): ReadableStream<Uint8Array> {
  let seen = 0;
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      const { done, value } = await reader.read();
      if (done) return ctrl.close();
      seen += value.byteLength;
      if (seen > max) {
        ctrl.enqueue(value.subarray(0, Math.max(0, value.byteLength - (seen - max))));
        await reader.cancel().catch(() => {});
        return ctrl.close();
      }
      ctrl.enqueue(value);
    },
    async cancel() {
      await reader.cancel().catch(() => {});
    },
  });
}

/** Clean an HTML response body with HTMLRewriter + the shared rules in core/htmlText.ts. */
export async function cleanWithRewriter(body: ReadableStream<Uint8Array>): Promise<CleanResult> {
  const c = new HtmlTextCollector();
  const rw = new HTMLRewriter()
    .on(SELECTOR, {
      element(el) {
        const tag = el.tagName;
        c.open(tag);
        try {
          el.onEndTag(() => c.close(tag));
        } catch {
          c.close(tag); // element cannot have an end tag (e.g. self-closing svg)
        }
      },
    })
    .onDocument({ text: (t) => c.text(t.text) });
  const out = rw.transform(new Response(body, { headers: { 'content-type': 'text/html' } }));
  const reader = out.body!.getReader();
  for (;;) {
    const { done } = await reader.read();
    if (done) break;
    if (c.full) {
      await reader.cancel().catch(() => {});
      break;
    }
  }
  return c.result();
}

export async function fetchAndClean(url: string): Promise<CleanResult> {
  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(CONFIG.PAGE_FETCH_TIMEOUT_MS),
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AISEOPostPredictor/1.0)', Accept: 'text/html' },
    });
  } catch (e) {
    throw new PageFetchError(`fetch failed: ${e instanceof Error ? e.message : String(e)}`, false);
  }
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new PageFetchError(`http ${res.status}`, PERMANENT_STATUS.has(res.status));
  }
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('text/html') || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new PageFetchError(`not html: ${type.slice(0, 50)}`, true);
  }
  const r = await cleanWithRewriter(limitBytes(res.body, CONFIG.PAGE_MAX_BYTES));
  if (r.text.length < MIN_PAGE_CHARS) throw new PageFetchError('too little text', true);
  return r;
}
