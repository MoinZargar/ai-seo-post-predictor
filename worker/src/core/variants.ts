export type Variant = { variant: string; draftPosition: number | null };

/**
 * Variants for a test with N search pages (1..10):
 * no-draft, draft@1, draft@5 (only if N >= 5), draft@N ("last"; skipped if already present).
 */
export function buildVariants(n: number): Variant[] {
  if (!Number.isInteger(n) || n < 1) throw new Error(`buildVariants: bad page count ${n}`);
  const out: Variant[] = [{ variant: 'no-draft', draftPosition: null }];
  const positions = [1];
  if (n >= 5) positions.push(5);
  if (!positions.includes(n)) positions.push(n);
  for (const p of positions) out.push({ variant: `draft@${p}`, draftPosition: p });
  return out;
}
