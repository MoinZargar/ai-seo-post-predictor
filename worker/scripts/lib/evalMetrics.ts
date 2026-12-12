// Eval scoring math, shared by eval-score.ts (report + eval_scores row) and eval-export.ts (website data).
import { hostOf, matchSite, normalizeName, type Recommended } from '../../src/core/mentions';

export type EvalRow = {
  question_id: number;
  source: string;
  answer: string | null;
  recommended: (Recommended | string)[] | null;
  cost_usd: string;
  web_searches: number | null;
};
export type EvalQ = { id: number; question: string; company: string; aliases: string[] };

export type Side = {
  runs: number;
  ranked: string[]; // company keys, best first
  freq: Map<string, number>;
  display: Map<string, string>;
  targetRuns: number;
  targetOn: boolean;
};

const nameOf = (r: Recommended | string) => (typeof r === 'string' ? r : r.name);
const asRec = (r: Recommended | string): Recommended => (typeof r === 'string' ? { name: r, website: null } : r);

/** One company key per question: its website when any run (either side) gave one, else its normalized name.
 *  So "Ahrefs" and "Ahrefs Brand Radar" (both ahrefs.com) count as the same company. */
function keyMaker(rows: EvalRow[]): (item: Recommended | string) => string {
  const site = new Map<string, string>();
  for (const r of rows)
    for (const it of r.recommended ?? []) {
      const rec = asRec(it);
      const h = hostOf(rec.website);
      const k = normalizeName(rec.name);
      if (h && k && !site.has(k)) site.set(k, h);
    }
  return (item) => {
    const k = normalizeName(nameOf(item));
    return k === '' ? '' : site.get(k) ?? k;
  };
}

function side(rows: EvalRow[], hosts: string[], brand: string, keyOf: (item: Recommended | string) => string): Side {
  const freq = new Map<string, number>();
  const display = new Map<string, string>();
  const posSum = new Map<string, number>();
  let targetRuns = 0;
  for (const r of rows) {
    const seen = new Set<string>();
    for (const [idx, item] of (r.recommended ?? []).entries()) {
      const key = keyOf(item);
      if (key === '' || seen.has(key)) continue;
      seen.add(key);
      posSum.set(key, (posSum.get(key) ?? 0) + idx + 1);
      freq.set(key, (freq.get(key) ?? 0) + 1);
      if (!display.has(key)) display.set(key, nameOf(item).trim());
    }
    if (matchSite(hosts, brand, (r.recommended ?? []).map(asRec), r.answer ?? '').mentioned) targetRuns++;
  }
  const avgPos = new Map([...freq.entries()].map(([k, n]) => [k, posSum.get(k)! / n]));
  // Most answers first; ties → named earlier in the answers (avg position); then alphabetical.
  const ranked = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || avgPos.get(a[0])! - avgPos.get(b[0])! || a[0].localeCompare(b[0]))
    .map(([k]) => k);
  return { runs: rows.length, ranked, freq, display, targetRuns, targetOn: targetRuns * 2 > rows.length };
}

/** Top-k overlap: |topA ∩ topB| / max(1, min(k, |topB|)); both empty → 1; B empty, A not → 0. */
export function overlapK(a: string[], b: string[], k: number): number {
  const A = a.slice(0, k);
  const B = b.slice(0, k);
  if (A.length === 0 && B.length === 0) return 1;
  if (B.length === 0) return 0;
  return A.filter((x) => B.includes(x)).length / Math.max(1, Math.min(k, B.length));
}

export type PerQuestion = { q: EvalQ; A: Side; B: Side; ov3: number; ov5: number; top1: boolean; agree: boolean };
export type Score = { per: PerQuestion[]; top3: number; top5: number; top1: number; agree: number };

/** Score tool rows (A) against real-Claude rows (B), question by question. */
export function scoreRows(questions: EvalQ[], rows: EvalRow[]): Score {
  const per: PerQuestion[] = [];
  for (const q of questions) {
    const a = rows.filter((r) => r.question_id === q.id && r.source === 'tool');
    const b = rows.filter((r) => r.question_id === q.id && r.source === 'claude_api');
    if (a.length === 0 || b.length === 0) continue;
    const hosts = q.aliases.map(hostOf).filter((h): h is string => h !== null);
    const keyOf = keyMaker([...a, ...b]);
    const A = side(a, hosts, q.company, keyOf);
    const B = side(b, hosts, q.company, keyOf);
    per.push({
      q, A, B,
      ov3: overlapK(A.ranked, B.ranked, 3),
      ov5: overlapK(A.ranked, B.ranked, 5),
      top1: A.ranked[0] !== undefined && A.ranked[0] === B.ranked[0],
      agree: A.targetOn === B.targetOn,
    });
  }
  const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
  return {
    per,
    top3: avg(per.map((p) => p.ov3)),
    top5: avg(per.map((p) => p.ov5)),
    top1: avg(per.map((p) => (p.top1 ? 1 : 0))),
    agree: avg(per.map((p) => (p.agree ? 1 : 0))),
  };
}

/** Top-k companies of one side, for display. */
export function topList(s: Side, k: number): { key: string; name: string; count: number }[] {
  return s.ranked.slice(0, k).map((key) => ({ key, name: s.display.get(key)!, count: s.freq.get(key)! }));
}
