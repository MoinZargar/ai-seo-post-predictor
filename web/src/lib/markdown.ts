// Tiny, safe Markdown → HTML for Claude's answers. Everything is HTML-escaped FIRST, so the
// only tags in the output are the ones this file adds. Links render as plain text.

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function inline(text: string, highlight: RegExp | null): string {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  if (highlight) s = s.replace(highlight, '<mark>$&</mark>');
  return s;
}

/** Names to highlight (company + aliases), matched as whole words, case-insensitive. */
export function makeHighlighter(names: string[]): RegExp | null {
  const clean = [...new Set(names.map((n) => n.trim()).filter((n) => n.length >= 3))].sort((a, b) => b.length - a.length);
  if (clean.length === 0) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(${clean.map((n) => reEsc(esc(n))).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
}

export function renderMarkdown(md: string, highlight: RegExp | null = null): string {
  const out: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) out.push(`<p>${para.map((l) => inline(l, highlight)).join('<br>')}</p>`);
    para = [];
  };
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const raw of md.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (line.trim() === '') { flushPara(); closeList(); continue; }
    if (h) { flushPara(); closeList(); out.push(`<h4>${inline(h[2]!, highlight)}</h4>`); continue; }
    if (ul || ol) {
      flushPara();
      const kind = ul ? 'ul' : 'ol';
      if (list !== kind) { closeList(); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline((ul ?? ol)![1]!, highlight)}</li>`);
      continue;
    }
    closeList();
    para.push(line);
  }
  flushPara();
  closeList();
  return out.join('');
}
