import { normalizeName, type Recommended } from './mentions';
import { PROMPT_VERSION } from './prompts';
import { buildVariants } from './variants';

export type RunRow = {
  variant: string;
  draftPosition: number | null;
  runNo: number;
  status: 'done' | 'failed';
  /** ext-v2: {name, website}; older runs (ext-v1) stored plain names. */
  recommended: (Recommended | string)[] | null;
  targetMentioned: boolean | null;
  targetPosition: number | null;
  answer: string | null;
};

export type ChangeLabel = 'likely_real' | 'maybe' | 'no_clear_change';

export type VariantSummary = {
  variant: string;
  draftPosition: number | null;
  runs: number;          // successful runs
  failed: number;
  mentioned: number;
  rate: number | null;   // mentioned / successful runs; null if no successful run
  avgPosition: number | null;
  diff: number | null;   // mention-count change vs no-draft, scaled to 10 runs (sign = direction)
  change: ChangeLabel | null;
};

export type Summary = {
  promptVersion: string;
  pagesUsed: number;
  variants: VariantSummary[];
  topCompaniesToday: { name: string; count: number }[];
  verdict: string;
  /** Today (no post); with the post: one answer that mentions the company and one that does not. */
  sampleAnswers: { variant: string; answer: string; mentioned?: boolean | null }[];
};

export const VERDICTS = {
  noChange: 'This post is unlikely to change AI answers.',
  hurts: 'This post may lower how often AI mentions the company.',
  rank1: 'Helps when your post is the top search result.',
  top5: 'Helps when your post is in the top 5 search results.',
  last: 'Helps even when your post is the last search result.',
  mixed: 'Mixed results: the effect depends on where your post shows up.',
} as const;

/** |diff| >= 5 → likely_real; 3–4 → maybe; 0–2 → no_clear_change. */
export function changeLabel(diff: number): ChangeLabel {
  const a = Math.abs(diff);
  if (a >= 5) return 'likely_real';
  if (a >= 3) return 'maybe';
  return 'no_clear_change';
}

const round2 = (x: number): number => Math.round(x * 100) / 100;

/** Final test status from its runs. */
export function finalStatus(runs: RunRow[]): 'done' | 'partial' | 'failed' {
  const failed = runs.filter((r) => r.status === 'failed').length;
  if (runs.length === 0 || failed === runs.length) return 'failed';
  return failed === 0 ? 'done' : 'partial';
}

export function summarize(test: { pagesUsed: number }, runs: RunRow[]): Summary {
  const variants = buildVariants(test.pagesUsed).map((v) => {
    const mine = runs.filter((r) => r.variant === v.variant);
    const ok = mine.filter((r) => r.status === 'done');
    const hits = ok.filter((r) => r.targetMentioned === true);
    const positions = hits.map((r) => r.targetPosition).filter((p): p is number => p !== null);
    return {
      variant: v.variant,
      draftPosition: v.draftPosition,
      runs: ok.length,
      failed: mine.length - ok.length,
      mentioned: hits.length,
      rate: ok.length > 0 ? round2(hits.length / ok.length) : null,
      avgPosition: positions.length > 0 ? round2(positions.reduce((s, p) => s + p, 0) / positions.length) : null,
      diff: null as number | null,
      change: null as ChangeLabel | null,
    };
  });

  const base = variants[0]!;
  for (const v of variants.slice(1)) {
    if (v.rate === null || base.rate === null) continue;
    const raw = (v.mentioned / v.runs - base.mentioned / base.runs) * 10;
    const diff = Math.sign(raw) * Math.round(Math.abs(raw));
    v.diff = diff === 0 ? 0 : diff; // avoid -0
    v.change = changeLabel(v.diff);
  }

  return {
    promptVersion: PROMPT_VERSION,
    pagesUsed: test.pagesUsed,
    variants,
    topCompaniesToday: topCompanies(runs.filter((r) => r.variant === 'no-draft' && r.status === 'done')),
    verdict: verdict(variants, test.pagesUsed),
    sampleAnswers: sampleAnswers(runs),
  };
}

function verdict(variants: VariantSummary[], n: number): string {
  const drafts = variants.filter((v) => v.draftPosition !== null && v.change !== null);
  const real = drafts.filter((v) => v.change !== 'no_clear_change');
  if (real.length === 0) return VERDICTS.noChange;
  const helps = real.filter((v) => (v.diff ?? 0) > 0);
  if (helps.length === 0) return VERDICTS.hurts;
  const lowest = Math.max(...helps.map((v) => v.draftPosition!));
  // A better spot should help at least as much: if the post helps lower down but not at every
  // higher position tested, the pattern is noise, not a rule (e.g. 4/10 at #1, 2/10 at #5, 8/10 last).
  const tested = drafts.filter((v) => v.draftPosition! <= lowest);
  if (tested.some((v) => !helps.includes(v))) return VERDICTS.mixed;
  if (lowest === 1) return VERDICTS.rank1;
  if (lowest === n) return VERDICTS.last;
  return VERDICTS.top5;
}

function topCompanies(runs: RunRow[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  const spellings = new Map<string, Map<string, number>>();
  for (const r of runs) {
    const seen = new Set<string>();
    for (const item of r.recommended ?? []) {
      const name = typeof item === 'string' ? item : item.name;
      const key = normalizeName(name);
      if (key === '') continue;
      const sp = spellings.get(key) ?? new Map<string, number>();
      sp.set(name.trim(), (sp.get(name.trim()) ?? 0) + 1);
      spellings.set(key, sp);
      if (seen.has(key)) continue;
      seen.add(key);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const display = (key: string): string =>
    [...spellings.get(key)!.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
  return [...counts.entries()]
    .map(([key, count]) => ({ name: display(key), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 8);
}

function sampleAnswers(runs: RunRow[]): Summary['sampleAnswers'] {
  const ok = runs.filter((r) => r.status === 'done' && r.answer).sort((x, y) => x.runNo - y.runNo);
  const pick = (r: RunRow | undefined) => (r ? [{ variant: r.variant, answer: r.answer!, mentioned: r.targetMentioned }] : []);
  // Today + one answer with the post: prefer one that mentions the company, post at #1 first.
  const drafts = [...ok.filter((r) => r.variant === 'draft@1'), ...ok.filter((r) => r.variant !== 'no-draft' && r.variant !== 'draft@1')];
  return [
    ...pick(ok.find((r) => r.variant === 'no-draft')),
    ...pick(drafts.find((r) => r.targetMentioned === true) ?? drafts[0]),
  ];
}
