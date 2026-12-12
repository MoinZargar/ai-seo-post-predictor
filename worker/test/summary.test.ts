import { describe, expect, it } from 'vitest';
import { PROMPT_VERSION } from '../src/core/prompts';
import { changeLabel, finalStatus, summarize, VERDICTS, type RunRow } from '../src/core/summary';

/** Build runs for one variant: `hits` mentioned out of `ok` successes, plus `failed` failures. */
function runs(variant: string, pos: number | null, ok: number, hits: number, failed = 0, rec: string[] = []): RunRow[] {
  const out: RunRow[] = [];
  for (let i = 1; i <= ok; i++)
    out.push({ variant, draftPosition: pos, runNo: i, status: 'done', recommended: rec, targetMentioned: i <= hits, targetPosition: i <= hits ? 2 : null, answer: `${variant} answer ${i}` });
  for (let j = 1; j <= failed; j++)
    out.push({ variant, draftPosition: pos, runNo: ok + j, status: 'failed', recommended: null, targetMentioned: null, targetPosition: null, answer: null });
  return out;
}

describe('changeLabel', () => {
  it.each([
    [0, 'no_clear_change'], [2, 'no_clear_change'], [-2, 'no_clear_change'],
    [3, 'maybe'], [4, 'maybe'], [-4, 'maybe'],
    [5, 'likely_real'], [-5, 'likely_real'], [10, 'likely_real'],
  ])('diff %i → %s', (d, label) => expect(changeLabel(d)).toBe(label));
});

describe('summarize', () => {
  it('computes rates, diffs, labels and the top-5 verdict', () => {
    const r = [...runs('no-draft', null, 10, 2), ...runs('draft@1', 1, 10, 7), ...runs('draft@5', 5, 10, 5), ...runs('draft@10', 10, 10, 3)];
    const s = summarize({ pagesUsed: 10 }, r);
    expect(s.variants.map((v) => [v.variant, v.rate, v.diff, v.change])).toEqual([
      ['no-draft', 0.2, null, null],
      ['draft@1', 0.7, 5, 'likely_real'],
      ['draft@5', 0.5, 3, 'maybe'],
      ['draft@10', 0.3, 1, 'no_clear_change'],
    ]);
    expect(s.variants[1]!.avgPosition).toBe(2);
    expect(s.verdict).toBe(VERDICTS.top5);
    expect(s.promptVersion).toBe(PROMPT_VERSION);
  });

  it('rates ignore failed runs and diffs scale to 10 runs', () => {
    const r = [...runs('no-draft', null, 10, 0), ...runs('draft@1', 1, 5, 4, 5)];
    const s = summarize({ pagesUsed: 1 }, r);
    const d1 = s.variants[1]!;
    expect([d1.runs, d1.failed, d1.mentioned, d1.rate]).toEqual([5, 5, 4, 0.8]);
    expect(d1.diff).toBe(8); // 0.8 vs 0.0 → 8 of 10
    expect(s.verdict).toBe(VERDICTS.rank1);
  });

  it('verdicts: no change, last, hurts', () => {
    const base = runs('no-draft', null, 10, 5);
    expect(summarize({ pagesUsed: 10 }, [...base, ...runs('draft@1', 1, 10, 6), ...runs('draft@5', 5, 10, 5), ...runs('draft@10', 10, 10, 4)]).verdict).toBe(VERDICTS.noChange);
    expect(summarize({ pagesUsed: 10 }, [...base, ...runs('draft@1', 1, 10, 10), ...runs('draft@5', 5, 10, 9), ...runs('draft@10', 10, 10, 8)]).verdict).toBe(VERDICTS.last);
    expect(summarize({ pagesUsed: 10 }, [...base, ...runs('draft@1', 1, 10, 0), ...runs('draft@5', 5, 10, 5), ...runs('draft@10', 10, 10, 5)]).verdict).toBe(VERDICTS.hurts);
    expect(summarize({ pagesUsed: 3 }, [...base, ...runs('draft@1', 1, 10, 9), ...runs('draft@3', 3, 10, 9)]).verdict).toBe(VERDICTS.last);
  });

  it('verdict is mixed when the post helps lower down but not at every higher spot', () => {
    const base = runs('no-draft', null, 10, 0);
    // Synthio Labs pattern: 4/10 at #1, 2/10 at #5, 8/10 last
    expect(summarize({ pagesUsed: 10 }, [...base, ...runs('draft@1', 1, 10, 4), ...runs('draft@5', 5, 10, 2), ...runs('draft@10', 10, 10, 8)]).verdict).toBe(VERDICTS.mixed);
    // helps at #1 only: still rank1
    expect(summarize({ pagesUsed: 10 }, [...base, ...runs('draft@1', 1, 10, 7), ...runs('draft@5', 5, 10, 0), ...runs('draft@10', 10, 10, 2)]).verdict).toBe(VERDICTS.rank1);
  });

  it('variant with no successful runs has null rate and change', () => {
    const s = summarize({ pagesUsed: 1 }, [...runs('no-draft', null, 10, 2), ...runs('draft@1', 1, 0, 0, 10)]);
    expect(s.variants[1]).toMatchObject({ runs: 0, failed: 10, rate: null, diff: null, change: null });
    expect(s.verdict).toBe(VERDICTS.noChange);
  });

  it('topCompaniesToday counts once per run, merges spellings, top 8 sorted', () => {
    const r: RunRow[] = [
      ...runs('no-draft', null, 1, 0, 0, ['Profound', 'Peec AI', 'Profound', 'profound.com']),
      ...runs('no-draft', null, 1, 0, 0, ['Peec AI', 'Profound']).map((x) => ({ ...x, runNo: 2 })),
      ...runs('no-draft', null, 1, 0, 0, ['peec.ai', 'AirOps']).map((x) => ({ ...x, runNo: 3 })),
      ...runs('draft@1', 1, 1, 0, 0, ['Ignored Co']),
    ];
    const s = summarize({ pagesUsed: 1 }, r);
    expect(s.topCompaniesToday).toEqual([
      { name: 'Peec AI', count: 3 },
      { name: 'Profound', count: 2 },
      { name: 'AirOps', count: 1 },
    ]);
    const many = runs('no-draft', null, 1, 0, 0, Array.from({ length: 12 }, (_, i) => `Company${i}`));
    expect(summarize({ pagesUsed: 1 }, many).topCompaniesToday).toHaveLength(8);
  });

  it('sampleAnswers: today, then one answer with the post that mentions the company', () => {
    // draft@1: runs 1-2 mention the company, run 3 does not
    const r = [...runs('no-draft', null, 2, 0), ...runs('draft@1', 1, 3, 2, 1)].reverse();
    expect(summarize({ pagesUsed: 1 }, r).sampleAnswers).toEqual([
      { variant: 'no-draft', answer: 'no-draft answer 1', mentioned: false },
      { variant: 'draft@1', answer: 'draft@1 answer 1', mentioned: true },
    ]);
  });

  it('sampleAnswers falls back to another post position for the mentioning answer', () => {
    const r = [...runs('no-draft', null, 1, 0), ...runs('draft@1', 1, 2, 0), ...runs('draft@5', 5, 2, 1)];
    expect(summarize({ pagesUsed: 5 }, r).sampleAnswers.map((s) => [s.variant, s.mentioned])).toEqual([
      ['no-draft', false],
      ['draft@5', true],
    ]);
  });
});

describe('finalStatus', () => {
  it('done / partial / failed', () => {
    expect(finalStatus(runs('no-draft', null, 2, 0))).toBe('done');
    expect(finalStatus(runs('no-draft', null, 1, 0, 1))).toBe('partial');
    expect(finalStatus(runs('no-draft', null, 0, 0, 2))).toBe('failed');
    expect(finalStatus([])).toBe('failed');
  });
});
