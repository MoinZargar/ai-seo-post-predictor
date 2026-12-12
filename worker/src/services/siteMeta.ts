import type { SiteMeta } from '../core/brand';
import { decodeEntities } from '../core/htmlText';

/** Read og:site_name, application-name and <title> from a homepage's <head>. Never throws. */
export async function fetchSiteMeta(origin: string): Promise<SiteMeta> {
  try {
    const res = await fetch(origin, {
      signal: AbortSignal.timeout(6000),
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AISEOPostPredictor/1.0)', Accept: 'text/html' },
    });
    if (!res.ok || !res.body || !(res.headers.get('content-type') ?? '').includes('text/html')) {
      await res.body?.cancel().catch(() => {});
      return {};
    }
    const meta: SiteMeta = {};
    let title = '';
    let inTitle = false;
    let headDone = false;
    const rw = new HTMLRewriter()
      .on('meta[property="og:site_name"]', { element: (el) => void (meta.siteName ??= el.getAttribute('content')) })
      .on('meta[name="application-name"]', { element: (el) => void (meta.appName ??= el.getAttribute('content')) })
      .on('head > title', {
        element(el) {
          inTitle = true;
          el.onEndTag(() => void (inTitle = false));
        },
        text: (t) => void (inTitle && title.length < 300 && (title += t.text)),
      })
      .on('body', { element: () => void (headDone = true) });
    const reader = rw.transform(res).body!.getReader();
    for (;;) {
      const { done } = await reader.read();
      if (done) break;
      if (headDone) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
    meta.title = decodeEntities(title).trim() || null;
    if (meta.siteName) meta.siteName = decodeEntities(meta.siteName);
    return meta;
  } catch {
    return {};
  }
}
