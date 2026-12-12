# AI SEO Post Predictor

Test whether a blog post will make Claude recommend your company, **before you publish it**.

Live: https://ai.seo-post-predictor.workers.dev

## Why this exists

More buyers now ask an AI assistant ("What are the best AI search visibility tools for B2B SaaS?")
instead of searching Google. When Claude answers through its API with web search, it reads the
top search results and names the companies it finds there. So a company that wants to be
recommended needs pages that Claude reads and trusts.

Content teams (and content agents) write many posts for this. But today you only learn if a
post worked weeks after it is published and indexed. This engine gives an estimate up front:
it simulates the answer Claude would give **with** and **without** your draft in the search
results, many times, and counts how often your company is named.

## How it works

You enter a **question**, your **company website** and your **draft post**.

1. **Search.** The engine searches the question on Brave Search (the search source Claude's
   API web search uses) and takes the top 10 results.
2. **Read.** It downloads each result page and cleans it to plain text.
3. **Add your post.** It builds 4 versions of the search results:
   - today, without your post (`no-draft`)
   - your post as the top result (`draft@1`)
   - your post as the 5th result (`draft@5`)
   - your post as the last result (`draft@10`)
4. **Ask Claude.** For each version it asks Claude Haiku 5.5 the question 10 times
   (40 answers in total). The prompt never contains your company name.
5. **Count.** A second Claude call lists the companies each answer recommends, with their
   websites. Your company counts only when its website matches yours (so "Notes AI" is not
   confused with "Polar Notes AI").
6. **Result.** You see "named in n of 10 answers" for each version, where in the answer your
   company usually appears, and a plain-English verdict such as
   "Helps when your post is in the top 5 search results".

A full test takes about 2 minutes and costs about $0.04 in Claude usage.

## Architecture

Everything runs in **one Cloudflare Worker**: the API, the three queue consumers and the
static Svelte frontend. Data lives in **Postgres (Aiven)**, reached through **Cloudflare Hyperdrive**.

```mermaid
flowchart LR
  FE["Frontend (Svelte)<br/>question, website, post"] -->|POST /api/tests| API["API (Hono)<br/>validate, create test row"]
  FE -.->|"GET /api/tests/:id<br/>poll every 3 s"| API
  API -->|"{ testId }"| SQ[[search-q]]
  SQ --> C1["Search consumer<br/>Brave top 10, save URLs"]
  C1 -->|"{ testId, rank, url } x10"| PQ[[pages-q]]
  PQ --> C2["Pages consumer<br/>download + clean page,<br/>count pages_done"]
  C2 -->|"last page: { testId, variant, runNo } x40"| RQ[[runs-q]]
  RQ --> C3["Runs consumer<br/>Claude answer + extract,<br/>match website, save run"]
  C3 -->|"last run"| SUM["Summary + verdict<br/>test = done"]
  API & C1 & C2 & C3 & SUM --- DB[(Postgres via Hyperdrive)]
```

My first sketch of the design (the table below has the exact messages and keys):

![Architecture sketch](docs/architecture-sketch.png)

### Each step

| Step | Message | Idempotency key | What it does |
|---|---|---|---|
| API | — | new `tests` row (UUID) | Validates input, checks the daily caps, saves the test, sends `{ testId }` to `search-q`. |
| Search consumer | `{ testId }` | test status `queued` | Calls Brave, saves the top 10 URLs in `test_pages`, reads the company name from its homepage, sends one message per URL. |
| Pages consumer | `{ testId, rank, url }` | `test_pages (test_id, rank)` | Downloads and cleans the page (reuses a saved copy of the same URL). If it still fails after retries, the Brave snippet is used instead. Counts `pages_done`; the consumer that finishes the last page sends the 40 run messages. |
| Runs consumer | `{ testId, variant, draftPosition, runNo }` | `ai_runs (test_id, variant, run_no)` UNIQUE | Asks Claude (simulate), then asks Claude to list the recommended companies (extract), matches by website, saves the run. The run that finishes the test writes the summary. |

### Reliability

- **Exactly-once counting.** Queues deliver at least once. Every write that counts progress is
  guarded by a unique key (`ON CONFLICT DO NOTHING` + a check of the row count), so a repeated
  message never counts twice.
- **Retries.** Each queue retries failed messages (3 times for search and pages, 5 for runs).
  Brave and Claude rate limits use the `retry-after` delay. The Anthropic client has
  `maxRetries: 0`, so the queue owns all retries.
- **No stuck tests.** On the last attempt a step saves a `failed` row instead of throwing, so the
  counters always reach their totals and the test always finishes (`done`, `partial` or `failed`).
- **Crash between steps.** If a consumer crashes after changing the status but before sending its
  messages, the retry resends only the missing messages.
- **Dead-letter queues.** `search-dlq`, `pages-dlq` and `runs-dlq` have no consumer and should
  stay empty. Check them in the Cloudflare dashboard: *Workers & Pages → Queues → (queue) → Messages*.
- **Cost limits.** At most 20 tests and $2 of Claude usage per day (`worker/src/config.ts`).
  Prompt caching keeps each test cheap.

## How accurate is it?

I asked the engine and real Claude (Claude API with web search) the same 30 questions,
5 times each, and compared the companies they recommend. Details: [docs/eval-report.md](docs/eval-report.md)
and the live [Accuracy page](https://ai.seo-post-predictor.workers.dev/accuracy).

| Prompt version | Same top pick | Top-3 overlap | Top-5 overlap |
|---|---|---|---|
| v1 | 40% (12 of 30) | 44% | 49% |
| **v2 (live)** | **57% (17 of 30)** | **50%** | **52%** |

## Limits

- It is an estimate, not a guarantee. It assumes your post ranks in the search results and that
  Claude reads it; it does not predict whether the post will rank.
- It simulates Claude through the API with Brave results. The Claude apps (claude.ai) and other
  assistants can behave differently.
- 10 answers per version is a small sample. Differences of 1 or 2 out of 10 are noise; the
  result page only calls a change real at 5 or more.

## Tech stack

Cloudflare Workers, Queues and Hyperdrive · Hono · Postgres (Aiven) · Svelte 5 + Vite ·
Claude Haiku 5.5 (`@anthropic-ai/sdk`) · Brave Search API · Vitest.

## Run it locally (Docker)

You need Node 22+, Docker, a [Brave Search API](https://brave.com/search/api/) key and an
[Anthropic API](https://console.anthropic.com/) key. The Worker runs locally with `wrangler dev`
(it simulates Queues and Hyperdrive); Docker runs the Postgres database.

```bash
# 1. Install
git clone <this repo> && cd ai-seo-post-predictor
npm install

# 2. Start Postgres (port 5433 on your machine)
docker compose up -d --wait

# 3. Point the scripts and the Worker at it
cp .env.example .env                       # set DATABASE_URL (local value below)
cp worker/.env.example worker/.env         # set the Hyperdrive local connection string (below)
cp worker/.dev.vars.example worker/.dev.vars   # add BRAVE_API_KEY and ANTHROPIC_API_KEY

# 4. Create the tables (and load the eval questions)
npm run db:seed

# 5. Start the Worker (port 8787) and the frontend (port 5173)
npm run dev
```

Local connection string for both `.env` files:

```
postgres://app:app@localhost:5433/predictor?sslmode=disable
```

- `.env` → `DATABASE_URL=...`
- `worker/.env` → `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE=...`

Open http://localhost:5173. `RUNS_PER_VARIANT=2` in `worker/.dev.vars` keeps local tests cheap
(8 Claude answers instead of 40). Stop the database with `docker compose down`
(add `-v` to delete its data).

Checks:

```bash
npm test            # unit tests (Vitest)
npm run typecheck   # Worker (tsc) + frontend (svelte-check)
```

## Deploy

1. Create a Postgres database (I use Aiven) and run `npm run db:migrate` against it.
2. Create a Hyperdrive config for it (caching off) and put its id in `worker/wrangler.toml`.
3. Create the queues: `search-q`, `pages-q`, `runs-q` and their `-dlq` queues
   (`npx wrangler queues create <name>`).
4. Add the secrets: `npx wrangler secret put BRAVE_API_KEY` and `ANTHROPIC_API_KEY`.
5. `npm run deploy` (builds the frontend, then deploys the Worker with it).

## Project layout

```
worker/src/
  index.ts          Hono app + queue dispatcher
  routes/           API: tests, examples
  consumers/        search.ts, pages.ts, runs.ts
  core/             pure logic: variants, prompts, page list, mention matching, summary
  services/         Brave, Claude, page download, site name
worker/scripts/     migrate, eval (tool vs real Claude), scoring, re-summarize
worker/test/        unit tests
web/src/            Svelte frontend: views/, components/, lib/
db/migrations/      SQL schema
docs/               eval reports, architecture sketch
docker-compose.yml  local Postgres
```
