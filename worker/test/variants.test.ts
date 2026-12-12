import { describe, expect, it } from 'vitest';
import { buildVariants } from '../src/core/variants';

const names = (n: number) => buildVariants(n).map((v) => v.variant);

describe('buildVariants', () => {
  it('N=10', () => expect(names(10)).toEqual(['no-draft', 'draft@1', 'draft@5', 'draft@10']));
  it('N=6', () => expect(names(6)).toEqual(['no-draft', 'draft@1', 'draft@5', 'draft@6']));
  it('N=5', () => expect(names(5)).toEqual(['no-draft', 'draft@1', 'draft@5']));
  it('N=3', () => expect(names(3)).toEqual(['no-draft', 'draft@1', 'draft@3']));
  it('N=1', () => expect(names(1)).toEqual(['no-draft', 'draft@1']));
  it('positions match names', () => {
    expect(buildVariants(10)).toEqual([
      { variant: 'no-draft', draftPosition: null },
      { variant: 'draft@1', draftPosition: 1 },
      { variant: 'draft@5', draftPosition: 5 },
      { variant: 'draft@10', draftPosition: 10 },
    ]);
  });
  it('rejects bad N', () => {
    expect(() => buildVariants(0)).toThrow();
    expect(() => buildVariants(2.5)).toThrow();
  });
});
