// Typed client for the Worker API. Same origin in prod; Vite proxies /api in dev.

export type ChangeLabel = 'likely_real' | 'maybe' | 'no_clear_change';

export type VariantSummary = {
  variant: string;
  draftPosition: number | null;
  runs: number;
  failed: number;
  mentioned: number;
  rate: number | null;
  avgPosition: number | null;
  diff?: number | null;
  change: ChangeLabel | null;
};

export type Summary = {
  promptVersion: string;
  pagesUsed: number;
  variants: VariantSummary[];
  topCompaniesToday: { name: string; count: number }[];
  verdict: string;
  sampleAnswers: { variant: string; answer: string; mentioned?: boolean | null }[];
};

export type TestStatus = 'queued' | 'fetching_pages' | 'running' | 'done' | 'partial' | 'failed';

export type TestView = {
  id: string;
  question: string;
  company: string;
  companyUrl: string | null;
  aliases: string[];
  status: TestStatus;
  progress: { pagesDone: number; pagesTotal: number; runsDone: number; runsFailed: number; runsTotal: number };
  result: Summary | null;
  error: string | null;
};

export type Example = {
  id: string;
  question: string;
  company: string;
  companyUrl: string | null;
  aliases: string[];
  exampleNote: string | null;
  result: Summary;
  finishedAt: string;
};

export type NewTestInput = {
  question: string;
  companyUrl: string;
  draftText: string;
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, public details: string[] = []) {
    super(code);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error ?? 'server_error', body.details ?? []);
  return body as T;
}

export const api = {
  examples: () => call<Example[]>('/api/examples'),
  latest: () => call<{ id: string }>('/api/tests/latest'),
  test: (id: string) => call<TestView>(`/api/tests/${encodeURIComponent(id)}`),
  start: (input: NewTestInput) =>
    call<{ testId: string }>('/api/tests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }),
};

export const POLL_INTERVAL_MS = 3000;

/** Human words for an error from the API. */
export function errorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Could not reach the server. Check your connection and try again.';
  switch (e.code) {
    case 'daily_limit': return 'The daily test limit is reached. Please try again tomorrow.';
    case 'invalid_input': return `Please fix: ${e.details.join('; ')}.`;
    case 'not_found': return 'This test was not found.';
    default: return 'Something went wrong on the server. Please try again.';
  }
}
