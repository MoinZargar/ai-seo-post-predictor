const TRAILING_WORDS = new Set(['inc', 'labs', 'ai']);

/** Lowercase, NFKC, strip URL parts and suffixes, punctuation → space. */
export function normalizeName(input: string): string {
  let s = input.normalize('NFKC').toLowerCase().trim();
  s = s.replace(/^https?:\/\//, '').replace(/^www\./, '');
  if (!/\s/.test(s) && s.includes('.')) s = s.split('/')[0] ?? s; // a bare domain/URL: drop path
  s = s.replace(/\/+$/, '').replace(/\.(com|ai|io|co)$/, '');
  const noParens = s.replace(/\([^)]*\)/g, ' ').trim(); // "Otterly (OtterlyAI)" → "otterly"
  if (noParens !== '') s = noParens;
  s = s.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const words = s.split(' ');
  while (words.length > 1 && TRAILING_WORDS.has(words[words.length - 1]!)) words.pop();
  // A glued "ai" suffix ("OtterlyAI", "PeecAI") → drop it if 4+ letters remain.
  const lastWord = words[words.length - 1]!;
  if (/^\p{L}{4,}ai$/u.test(lastWord)) words[words.length - 1] = lastWord.slice(0, -2);
  return words.join(' ');
}

export type Recommended = { name: string; website: string | null };

/** "https://www.Acme.com/x" or "acme.com" → "acme.com"; junk → null. */
export function hostOf(input: string | null | undefined): string | null {
  let v = (input ?? "").trim().toLowerCase();
  if (v === "") return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(v)) v = `https://${v}`;
  try {
    const h = new URL(v).hostname.replace(/^www\./, "").replace(/\.$/, "");
    return h.includes(".") ? h : null;
  } catch {
    return null;
  }
}

/** Same site: equal hosts, or one is a subdomain of the other (blog.acme.com ~ acme.com). */
export function sameSite(a: string, b: string): boolean {
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

export type Match = { mentioned: boolean; position: number | null };

/** "Notes AI", "notes-ai", "NotesAI" → "notesai". */
export function squashName(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

/** Exact brand match ignoring case, spaces and punctuation. "(...)" parts are tried with and without. */
function nameIsBrand(name: string, brand: string): boolean {
  if (brand.length < 3) return false;
  return squashName(name) === brand || squashName(name.replace(/\([^)]*\)/g, " ")) === brand;
}

/**
 * Counting (user decision 2026-12-11), per recommended company:
 * 1. website known: counts only if it is the target site (a different domain = another company).
 * 2. website unknown: counts only if the name exactly equals the brand name read from the target's
 *    homepage, ignoring case/spaces/punctuation ("Notes AI" = "NotesAI"; "Notes" does not).
 * Also mentioned if the answer text contains the target domain. The brand name alone in the text
 * does NOT count: "Notes AI" sits inside "Polar Notes AI", a different company (bug found 2026-12-11).
 * position = 1-based index of the first recommended company that counts.
 */
export function matchSite(targetHosts: string[], brandName: string, recommended: Recommended[], answer: string): Match {
  const targets = [...new Set(targetHosts.map(hostOf).filter((h): h is string => h !== null))];
  const brand = squashName(brandName);
  let position: number | null = null;
  for (let i = 0; i < recommended.length; i++) {
    const r = recommended[i]!;
    const h = hostOf(r.website);
    const hit = h ? targets.some((t) => sameSite(h, t)) : nameIsBrand(r.name, brand);
    if (hit) {
      position = i + 1;
      break;
    }
  }
  const lower = answer.toLowerCase();
  const domainInText = targets.some((t) => new RegExp(`(?<![a-z0-9.-])(?:[a-z0-9-]+\\.)*${t.replace(/[.]/g, "\\.")}(?!\\.?[a-z0-9-])`).test(lower));
  return { mentioned: position !== null || domainInText, position };
}
