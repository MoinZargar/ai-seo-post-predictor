# Eval: how close is the tool to real Claude?

Date: 2026-12-11 · Model: `claude-haiku-5-5` (effort low) · Extract: `ext-v2`
30 buyer-style questions · 5 answers per question from each side · no draft post

**Side A — the tool:** Brave's top 10 pages → Claude answers from them.
**Side B — real Claude:** the Claude API with its own web search tool, given only the question.
Both sides use the same model and the same step that lists the recommended companies.

## Results

| Metric | sim-v1 | **sim-v2 (live)** | Meaning |
|---|---|---|---|
| Top-3 overlap | 44% | **50%** | Of real Claude's 3 most-recommended companies, how many the tool also has in its top 3 |
| Top-5 overlap | 49% | **52%** | Same, for the top 5 |
| Top-1 match | 40% | **57%** | Questions where both pick the same #1 company |
| Maintouch agreement | 100% | 100% | Questions where both agree on whether Maintouch is mentioned in most answers |

Per-question detail: [sim-v1](eval-report-sim-v1.md) · [sim-v2](eval-report-sim-v2.md)

## Improvement round (sim-v1 → sim-v2)

sim-v1 scored below the planned 50% bar, so I tried ONE change: the simulation prompt now lets
Claude combine the search results with what it already knows, and weigh pages where a vendor ranks
its own product first. Only the tool was re-run; the real-Claude answers stayed the same. sim-v2
scored better on every measure and is now live. Brave was searched again for sim-v2, so a few of the
10 pages may differ from the sim-v1 run.

## Where they still differ

- Questions with no product category: "Should a Series A startup use an AEO tool or an SEO
  agency?" — real Claude named no tools at all.
- Older tool categories (technical SEO, programmatic SEO, refreshing content, backlinks), where real
  Claude's own web search finds different pages than Brave's top 10.

## Honest notes

- Maintouch agreement is 100% only because neither side mentions Maintouch for any of the 30
  questions today. It shows no false alarms; it does not yet test detecting a real mention.
- Companies are ranked by how many of the 5 answers name them; ties by how early they are named.
  Two names count as one company when they share a website (Ahrefs = Ahrefs Brand Radar).
- The Claude app (claude.ai) can answer differently from the API. Maintouch's Nov 24 research found
  such gaps; this eval compares with the API only.
- 5 answers per question is a small sample; a single question's numbers can move between runs.
- Questions: the 30 seeded questions, checked against public research on what B2B buyers ask AI
  (G2 2026: two-thirds start with category or competitor questions).

## Cost (owner info)

The tool: sim-v1 $0.27 + sim-v2 $0.26 · Real Claude API: $1.88 including 146 web searches
($10 per 1,000) · Total ≈ $2.41, plus ≈ $0.13 for a discarded first pilot try.
