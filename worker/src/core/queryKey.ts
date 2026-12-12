/** Normalize a question so the same question always gives the same key. */
export function queryKey(q: string): string {
  return q.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
