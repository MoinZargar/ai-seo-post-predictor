import { describe, expect, it } from 'vitest';
import { costUsd, totalInputTokens, totalOutputTokens } from '../src/core/cost';

describe('cost', () => {
  it('prices input and output tokens', () => {
    // 12,000 in × $0.10/M + 300 out × $0.50/M = 0.0012 + 0.00015
    expect(costUsd([{ input_tokens: 12000, output_tokens: 300 }])).toBeCloseTo(0.00135, 6);
  });
  it('prices cache write and read tokens and sums calls', () => {
    const u = [
      { input_tokens: 100, output_tokens: 300, cache_creation_input_tokens: 12000, cache_read_input_tokens: 0 },
      { input_tokens: 800, output_tokens: 50, cache_read_input_tokens: null },
    ];
    // (100*0.10 + 300*0.50 + 12000*0.125) + (800*0.10 + 50*0.50) = 1660 + 105 = 1765 → /1e6
    expect(costUsd(u)).toBeCloseTo(0.001765, 6);
    expect(totalInputTokens(u)).toBe(12900);
    expect(totalOutputTokens(u)).toBe(350);
  });
  it('cache read is 10x cheaper than input', () => {
    expect(costUsd([{ input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 1_000_000 }])).toBeCloseTo(0.01, 6);
  });
});
