import { describe, expect, it } from 'vitest';
import { queryKey } from '../src/core/queryKey';

describe('queryKey', () => {
  it('normalizes case, punctuation and extra spaces', () => {
    expect(queryKey('Best AEO Tool  for Startups?')).toBe('best aeo tool for startups');
    expect(queryKey('  best aeo tool, for startups!!  ')).toBe('best aeo tool for startups');
  });
  it('handles unicode (NFKC + letters in any script)', () => {
    expect(queryKey('ＢＥＳＴ AEO tool')).toBe('best aeo tool');
    expect(queryKey('Café — München?')).toBe('café münchen');
  });
});
