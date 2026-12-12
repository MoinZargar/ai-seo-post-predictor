import { CONFIG } from './config';
import type { Env } from './env';

/** Runs per variant: env var RUNS_PER_VARIANT (1..20) or the default 10. */
export function runsPerVariant(env: Env): number {
  const n = Number(env.RUNS_PER_VARIANT);
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : CONFIG.RUNS_PER_VARIANT;
}
