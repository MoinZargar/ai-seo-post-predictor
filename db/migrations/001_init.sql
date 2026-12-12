-- AI SEO Post Predictor schema. Safe to run twice (IF NOT EXISTS everywhere).
-- Initial schema.

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- for gen_random_uuid()

-- Saved Brave results. NOT USED: Brave's terms forbid storing search results
-- (SEARCH_CACHE_DAYS = 0: Brave terms forbid storing results). Kept for a possible cache later.
CREATE TABLE IF NOT EXISTS searches (
  id          BIGSERIAL PRIMARY KEY,
  query_key   TEXT NOT NULL UNIQUE,     -- normalized question (see core/queryKey.ts)
  results     JSONB NOT NULL,           -- [{rank,url,title,snippet}] in Brave order, max 10
  fetched_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Clean text of web pages, so a page is not downloaded twice.
CREATE TABLE IF NOT EXISTS pages (
  id          BIGSERIAL PRIMARY KEY,
  url         TEXT NOT NULL UNIQUE,
  title       TEXT,
  clean_text  TEXT,                     -- main text only, max 4,000 chars
  status      TEXT NOT NULL CHECK (status IN ('ok','failed')),
  error       TEXT,
  fetched_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per test the user runs.
CREATE TABLE IF NOT EXISTS tests (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question     TEXT NOT NULL,
  company      TEXT NOT NULL,
  aliases      TEXT[] NOT NULL DEFAULT '{}',
  draft_title  TEXT,
  draft_url    TEXT,
  draft_text   TEXT NOT NULL,
  search_id    BIGINT REFERENCES searches(id),
  status       TEXT NOT NULL DEFAULT 'queued'
               CHECK (status IN ('queued','fetching_pages','running','done','partial','failed')),
  pages_total  INT NOT NULL DEFAULT 0,  -- set by search consumer (Brave may return < 10)
  pages_done   INT NOT NULL DEFAULT 0,
  runs_total   INT NOT NULL DEFAULT 0,  -- set by search consumer (= variants x runs)
  runs_done    INT NOT NULL DEFAULT 0,
  runs_failed  INT NOT NULL DEFAULT 0,
  result       JSONB,                   -- final summary (see claude-and-brave.md section 6)
  is_example   BOOLEAN NOT NULL DEFAULT false,  -- shown on the public Examples page
  example_note TEXT,                    -- short caption for the Examples page
  error        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tests_created_at_idx ON tests (created_at);
CREATE INDEX IF NOT EXISTS tests_is_example_idx ON tests (is_example) WHERE is_example;

-- Which pages a test uses, in Brave order. The `done` flag makes counting idempotent.
CREATE TABLE IF NOT EXISTS test_pages (
  test_id       UUID NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  rank          INT  NOT NULL,           -- 1..N
  url           TEXT NOT NULL,
  title         TEXT,
  fallback_text TEXT,                    -- Brave snippet, used if the download failed
  page_id       BIGINT REFERENCES pages(id),
  done          BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (test_id, rank)
);

-- One row per AI run (simulate + extract).
CREATE TABLE IF NOT EXISTS ai_runs (
  id               BIGSERIAL PRIMARY KEY,
  test_id          UUID NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  variant          TEXT NOT NULL,        -- 'no-draft' | 'draft@1' | 'draft@5' | 'draft@<N>'
  draft_position   INT,                  -- null for no-draft
  run_no           INT  NOT NULL,        -- 1..R
  status           TEXT NOT NULL CHECK (status IN ('done','failed')),
  answer           TEXT,
  recommended      JSONB,                -- ["Profound","Peec AI","Maintouch"]
  target_mentioned BOOLEAN,
  target_position  INT,                  -- 1-based position in `recommended`; null if absent
  model            TEXT,
  input_tokens     INT,                  -- simulate + extract combined
  output_tokens    INT,
  cost_usd         NUMERIC(10,6),        -- owner only; never shown in the UI
  latency_ms       INT,
  error            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (test_id, variant, run_no)      -- idempotency: one row per run, ever
);
CREATE INDEX IF NOT EXISTS ai_runs_created_at_idx ON ai_runs (created_at);

-- Eval (accuracy check) tables.
CREATE TABLE IF NOT EXISTS eval_questions (
  id        SERIAL PRIMARY KEY,
  question  TEXT NOT NULL UNIQUE,
  company   TEXT NOT NULL,
  aliases   TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS eval_answers (
  id           BIGSERIAL PRIMARY KEY,
  question_id  INT  NOT NULL REFERENCES eval_questions(id),
  source       TEXT NOT NULL CHECK (source IN ('tool','claude_api','claude_app')),
  run_no       INT  NOT NULL,
  answer       TEXT,
  recommended  JSONB,
  input_tokens INT,
  output_tokens INT,
  web_searches INT,                      -- claude_api only
  cost_usd     NUMERIC(10,6),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (question_id, source, run_no)
);

CREATE TABLE IF NOT EXISTS eval_scores (
  id              SERIAL PRIMARY KEY,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  prompt_version  TEXT NOT NULL,         -- e.g. 'sim-v1'
  compared        TEXT NOT NULL,         -- e.g. 'tool_vs_claude_api'
  n_questions     INT NOT NULL,
  top3_overlap    NUMERIC(5,4) NOT NULL, -- 0..1
  top1_match      NUMERIC(5,4) NOT NULL, -- 0..1
  target_agree    NUMERIC(5,4) NOT NULL, -- 0..1
  notes           TEXT
);
