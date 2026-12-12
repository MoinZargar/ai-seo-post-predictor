import { CONFIG } from '../config';

/** Token usage fields as returned by the Messages API (`response.usage`). */
export type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
};

/** USD cost of Haiku 5.5 calls (prompts ≤100K tokens). Owner only; never shown in the UI. */
export function costUsd(usages: Usage[]): number {
  let usd = 0;
  for (const u of usages) {
    usd +=
      (u.input_tokens * CONFIG.PRICE_INPUT_PER_MTOK +
        u.output_tokens * CONFIG.PRICE_OUTPUT_PER_MTOK +
        (u.cache_creation_input_tokens ?? 0) * CONFIG.PRICE_CACHE_WRITE_PER_MTOK +
        (u.cache_read_input_tokens ?? 0) * CONFIG.PRICE_CACHE_READ_PER_MTOK) /
      1e6;
  }
  return Math.round(usd * 1e6) / 1e6; // NUMERIC(10,6)
}

/** All input tokens (uncached + cache write + cache read), for the ai_runs.input_tokens column. */
export function totalInputTokens(usages: Usage[]): number {
  return usages.reduce(
    (s, u) => s + u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    0,
  );
}

export function totalOutputTokens(usages: Usage[]): number {
  return usages.reduce((s, u) => s + u.output_tokens, 0);
}
