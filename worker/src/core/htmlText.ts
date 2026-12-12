// Pure HTML → clean text rules (claude-and-brave.md §3).
// A parser feeds events in (HTMLRewriter in the Worker, htmlparser2 in Node scripts/tests);
// this class decides what text to keep. Text chunks must be passed RAW (entities not decoded).
import { CONFIG } from '../config';

export const SKIP_TAGS = ['script', 'style', 'noscript', 'svg', 'nav', 'header', 'footer', 'aside', 'form', 'iframe'];
export const BLOCK_TAGS = ['h1', 'h2', 'h3', 'h4', 'p', 'li', 'td', 'th', 'blockquote', 'pre'];
export const MAIN_TAGS = ['article', 'main'];
export const MIN_MAIN_CHARS = 500;
export const MIN_PAGE_CHARS = 200;

const SKIP = new Set(SKIP_TAGS);
const BLOCK = new Set(BLOCK_TAGS);
const MAIN = new Set(MAIN_TAGS);

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–',
  hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', copy: '©', reg: '®',
  trade: '™', middot: '·', bull: '•', laquo: '«', raquo: '»', times: '×', euro: '€',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

const clean = (s: string): string => decodeEntities(s).replace(/\s+/g, ' ').trim();

export type CleanResult = { title: string; text: string };

export class HtmlTextCollector {
  private skipDepth = 0;
  private blockDepth = 0;
  private mainDepth = 0;
  private titleDepth = 0;
  private titleBuf = '';
  private buf = '';
  private bufInMain = false;
  private all: string[] = [];
  private main: string[] = [];
  private allLen = 0;
  private mainLen = 0;
  private readonly max = CONFIG.PAGE_MAX_CHARS;

  /** True once both outputs are full; the parser may stop early. */
  get full(): boolean {
    return this.allLen >= this.max && this.mainLen >= this.max;
  }

  open(tag: string): void {
    const t = tag.toLowerCase();
    if (t === 'title') this.titleDepth++;
    if (SKIP.has(t)) this.skipDepth++;
    if (MAIN.has(t)) this.mainDepth++;
    if (BLOCK.has(t)) {
      this.flush();
      this.blockDepth++;
      this.bufInMain = this.mainDepth > 0;
    }
  }

  close(tag: string): void {
    const t = tag.toLowerCase();
    if (t === 'title' && this.titleDepth > 0) this.titleDepth--;
    if (SKIP.has(t) && this.skipDepth > 0) this.skipDepth--;
    if (BLOCK.has(t) && this.blockDepth > 0) {
      this.flush();
      this.blockDepth--;
    }
    if (MAIN.has(t) && this.mainDepth > 0) this.mainDepth--;
  }

  text(chunk: string): void {
    if (this.titleDepth > 0 && this.skipDepth === 0 && this.titleBuf.length < 500) this.titleBuf += chunk;
    if (this.skipDepth > 0 || this.blockDepth === 0 || this.full) return;
    this.buf += chunk;
  }

  private flush(): void {
    const block = clean(this.buf);
    this.buf = '';
    if (block === '') return;
    if (this.allLen < this.max) {
      this.all.push(block);
      this.allLen += block.length + 1;
    }
    if (this.bufInMain && this.mainLen < this.max) {
      this.main.push(block);
      this.mainLen += block.length + 1;
    }
  }

  result(): CleanResult {
    this.flush();
    const mainText = this.main.join('\n');
    const text = (mainText.length >= MIN_MAIN_CHARS ? mainText : this.all.join('\n')).slice(0, this.max);
    return { title: clean(this.titleBuf).slice(0, 300), text };
  }
}
