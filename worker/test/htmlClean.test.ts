import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { decodeEntities, MIN_PAGE_CHARS } from '../src/core/htmlText';
import { cleanHtmlNode } from '../scripts/lib/cleanHtmlNode';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixture = (n: string) => fs.readFileSync(path.join(here, 'fixtures', n), 'utf8');

describe('HTML cleaner', () => {
  it('article page: keeps article text, drops nav/header/footer/aside/script/style/svg', () => {
    const r = cleanHtmlNode(fixture('article.html'));
    expect(r.title).toBe('Best AEO Tools & Platforms | Example Blog');
    expect(r.text.startsWith('The 5 Best AEO Tools in 2026\nTool 1\n')).toBe(true);
    expect(r.text).toContain('cleaner & its rules.');
    expect(r.text).toContain('Profound — enterprise tracking\nPeec AI — for agencies');
    expect(r.text).toContain('Tool\nPrice\nMaintouch\n$149/mo');
    for (const bad of ['Home', 'Pricing', 'Subscribe', 'Related posts', 'Copyright', 'not text', 'color:red', 'svg text', 'icon'])
      expect(r.text).not.toContain(bad);
    expect(r.text.length).toBeLessThanOrEqual(4000);
  });
  it('page without article/main: uses all collected text, skips nav/form/footer', () => {
    const r = cleanHtmlNode(fixture('nav-footer.html'));
    expect(r.title).toBe('Plain page');
    expect(r.text.startsWith('No article tag here\nAnswer engine optimization')).toBe(true);
    for (const bad of ['Menu paragraph', 'Sign up form', 'Footer text']) expect(r.text).not.toContain(bad);
  });
  it('tiny page gives too little text', () => {
    const r = cleanHtmlNode(fixture('tiny.html'));
    expect(r.text).toBe('Hello world.');
    expect(r.text.length).toBeLessThan(MIN_PAGE_CHARS);
  });
  it('short <main> falls back to all text', () => {
    const html = `<main><p>Short main.</p></main><div><p>${'Outside text. '.repeat(50)}</p></div>`;
    const r = cleanHtmlNode(html);
    expect(r.text.startsWith('Short main.\nOutside text.')).toBe(true);
  });
  it('stops at 4,000 characters', () => {
    const html = `<article>${Array.from({ length: 200 }, (_, i) => `<p>Paragraph ${i} ${'word '.repeat(20)}</p>`).join('')}</article>`;
    const r = cleanHtmlNode(html);
    expect(r.text.length).toBe(4000);
    expect(r.text.startsWith('Paragraph 0 word')).toBe(true);
  });
  it('decodes entities', () => {
    expect(decodeEntities('a &amp; b &lt;c&gt; &#39;d&#x27; &nbsp;&mdash; &unknown;')).toBe("a & b <c> 'd'  — &unknown;");
  });
});
