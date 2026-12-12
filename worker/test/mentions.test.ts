import { describe, expect, it } from 'vitest';
import { hostOf, matchSite, normalizeName, sameSite } from '../src/core/mentions';

describe('normalizeName', () => {
  it('maps company spellings to the same key', () => {
    for (const s of ['Maintouch', 'maintouch.com', 'https://www.maintouch.com/', 'Maintouch AI', 'MAINTOUCH, Inc.', 'www.maintouch.ai/blog/x'])
      expect(normalizeName(s)).toBe('maintouch');
  });
  it('treats "Peec AI" consistently', () => {
    expect(normalizeName('Peec AI')).toBe('peec');
    expect(normalizeName('peec.ai')).toBe('peec');
  });
  it('keeps a trailing word if nothing else remains', () => {
    expect(normalizeName('AI')).toBe('ai');
    expect(normalizeName('Labs')).toBe('labs');
  });
  it('merges glued "AI" and bracketed variants', () => {
    for (const s of ['Otterly', 'OtterlyAI', 'Otterly.ai', 'Otterly (OtterlyAI)', 'Otterly AI']) expect(normalizeName(s)).toBe('otterly');
    expect(normalizeName('PeecAI')).toBe('peec');
    expect(normalizeName('Gauge')).toBe('gauge');
    expect(normalizeName('Thai')).toBe('thai'); // too short to strip
  });
  it('removes punctuation and collapses spaces',() => expect(normalizeName('  Surfer   SEO!! ')).toBe('surfer seo'));
});

describe('hostOf / sameSite', () => {
  it('normalizes hosts', () => {
    expect(hostOf('https://www.AiForNotes.com/blog/x')).toBe('aifornotes.com');
    expect(hostOf('aifornotes.com')).toBe('aifornotes.com');
    for (const v of [null, '', 'NotesAI', 'not a url']) expect(hostOf(v)).toBeNull();
  });
  it('treats subdomains as the same site', () => {
    expect(sameSite('blog.acme.com', 'acme.com')).toBe(true);
    expect(sameSite('acme.com', 'app.acme.com')).toBe(true);
    expect(sameSite('notacme.com', 'acme.com')).toBe(false);
    expect(sameSite('acme.com.evil.io', 'acme.com')).toBe(false);
  });
});

describe('matchSite: website first, then exact name', () => {
  const me = ['aifornotes.com'];
  const B = 'NotesAI';
  it('counts our website, with its position', () => {
    const rec = [{ name: 'NoteGPT', website: 'notegpt.io' }, { name: 'Whatever', website: 'www.aifornotes.com' }];
    expect(matchSite(me, B, rec, '')).toEqual({ mentioned: true, position: 2 });
  });
  it('website of another domain never counts, even with our name', () => {
    expect(matchSite(me, B, [{ name: 'NotesAI', website: 'notesai.com' }], '')).toEqual({ mentioned: false, position: null });
  });
  it('unknown website: counts only the exact brand name, ignoring spaces/case/punctuation', () => {
    for (const n of ['NotesAI', 'Notes AI', 'notes-ai', 'Notes.AI', 'NotesAI (YouTube to notes)'])
      expect(matchSite(me, B, [{ name: 'X', website: 'x.com' }, { name: n, website: null }], '').position).toBe(2);
    for (const n of ['Notes', 'Apple Notes', 'NotesAI Pro', 'Notion AI'])
      expect(matchSite(me, B, [{ name: n, website: null }], '').position).toBeNull();
  });
  it('answer text: our domain counts, the name alone does not', () => {
    expect(matchSite(me, B, [], 'Go to aifornotes.com to start.').mentioned).toBe(true);
    expect(matchSite(me, B, [], 'Try NotesAI.').mentioned).toBe(false);
    expect(matchSite(me, B, [{ name: 'Polar Notes AI', website: 'polarnotes.ai' }], 'Polar Notes AI: a student app.').mentioned).toBe(false);
    expect(matchSite(me, B, [], 'Take notes with Apple Notes. Try notaifornotes.com or aifornotes.com.evil.io').mentioned).toBe(false);
  });
  it('short or empty brand never matches by name', () => {
    expect(matchSite([], 'X', [{ name: 'X', website: null }], 'X is great')).toEqual({ mentioned: false, position: null });
  });
});
