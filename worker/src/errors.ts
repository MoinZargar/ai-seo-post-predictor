/** Thrown by a consumer to ask the queue to retry this message after `seconds` (e.g. on a 429). */
export class RetryLater extends Error {
  constructor(public readonly seconds: number, reason: string) {
    super(`retry in ${seconds}s: ${reason}`);
  }
}

/** Seconds to wait before a normal retry: 5, 20, 60, 120, 300. */
export function backoffSeconds(attempts: number): number {
  const steps = [5, 20, 60, 120, 300];
  return steps[Math.min(Math.max(attempts, 1), steps.length) - 1]!;
}

/** Parse a retry-after header value (seconds) into a positive integer, or null. */
export function parseRetryAfter(v: string | null | undefined): number | null {
  if (!v) return null;
  const n = Math.ceil(Number(v.split(',')[0]));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 3600) : null;
}

export function errText(e: unknown): string {
  return (e instanceof Error ? e.message : String(e)).slice(0, 300);
}
