export interface Env {
  HYPERDRIVE: Hyperdrive;
  SEARCH_Q: Queue<SearchMsg>;
  PAGES_Q: Queue<PageMsg>;
  RUNS_Q: Queue<RunMsg>;
  ASSETS: Fetcher;               // static frontend
  BRAVE_API_KEY: string;         // secret
  ANTHROPIC_API_KEY: string;     // secret
  RUNS_PER_VARIANT?: string;     // optional var
}
export type SearchMsg = { testId: string };
export type PageMsg   = { testId: string; rank: number; url: string };
export type RunMsg    = { testId: string; variant: string; draftPosition: number | null; runNo: number };
