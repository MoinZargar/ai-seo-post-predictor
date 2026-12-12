import type { ChangeLabel, VariantSummary } from './api';

const ORD = ['', '1st', '2nd', '3rd'];
const ordinal = (n: number) => ORD[n] ?? `${n}th`;

/** Plain words for where the post sits among the Brave results Claude reads. */
export function variantLabel(v: Pick<VariantSummary, 'draftPosition'>, pagesUsed: number): string {
  if (v.draftPosition === null) return 'Today, without your post';
  if (v.draftPosition === 1) return 'Your post is the top result';
  if (v.draftPosition === pagesUsed && pagesUsed > 1) return `Your post is the last result (${ordinal(pagesUsed)})`;
  return `Your post is the ${ordinal(v.draftPosition)} result`;
}

/** Short form for the tile and sample answers: "top result", "5th result", "last result". */
export function positionShort(pos: number, pagesUsed: number): string {
  if (pos === 1) return 'top result';
  if (pos === pagesUsed && pagesUsed > 1) return 'last result';
  return `${ordinal(pos)} result`;
}

export const CHANGE_TEXT: Record<ChangeLabel, string> = {
  likely_real: 'Clear change',
  maybe: 'Possible change',
  no_clear_change: 'No clear change',
};

/** "+5 of 10" / "−3 of 10" / "±0" */
export function diffText(diff: number | null | undefined): string {
  if (diff === null || diff === undefined) return '';
  if (diff === 0) return '±0';
  return `${diff > 0 ? '↑ +' : '↓ −'}${Math.abs(diff)} per 10 answers`;
}
