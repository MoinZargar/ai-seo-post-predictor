export const CONFIG = {
  MODEL: 'claude-haiku-5-5',
  EFFORT: 'low',
  RUNS_PER_VARIANT: 10,          // overridable via env var RUNS_PER_VARIANT (smoke tests use 2)
  DRAFT_POSITIONS: [1, 5, 'last'] as const,
  MAX_PAGES: 10,
  PAGE_MAX_CHARS: 4000,
  DRAFT_MAX_CHARS: 8000,         // cut draft text sent to Claude
  INPUT_DRAFT_MAX_CHARS: 20000,  // reject bigger input at the API
  QUESTION_MAX_CHARS: 300,
  COMPANY_MAX_CHARS: 100,
  MAX_ALIASES: 5,
  PAGE_FETCH_TIMEOUT_MS: 8000,
  PAGE_MAX_BYTES: 2_000_000,     // stop reading huge pages
  SEARCH_CACHE_DAYS: 0,          // Brave terms forbid storing results
  MAX_TESTS_PER_DAY: 20,
  MAX_SPEND_PER_DAY_USD: 2,
  PRICE_INPUT_PER_MTOK: 0.10,    // Haiku 5.5, prompts ≤100K tokens
  PRICE_OUTPUT_PER_MTOK: 0.50,
  PRICE_CACHE_WRITE_PER_MTOK: 0.125, // 5-minute cache write
  PRICE_CACHE_READ_PER_MTOK: 0.01,
  POLL_INTERVAL_MS: 3000,        // frontend
  // msg.attempts starts at 1, so the last attempt is max_retries + 1 (wrangler.toml).
  MAX_ATTEMPTS: { search: 4, pages: 4, runs: 6 },
} as const;
