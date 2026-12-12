# Eval detail: our tool (`sim-v2`) vs real Claude (API with web search)

Date: 2026-12-11 · Model: `claude-haiku-5-5` (effort low) · Extract: `ext-v2`
Questions scored: 30 · Runs per question per side: 5 · Summary: [eval-report.md](eval-report.md)

| Metric | Value |
|---|---|
| Top-3 overlap | **50%** |
| Top-5 overlap | **52%** |
| Top-1 match | **57%** |
| Maintouch agreement | **100%** |

## Per question (top 5 each side, with how many of 5 answers named them)

| Question | Our tool | Real Claude | Top-3 overlap | Top-5 overlap | Maintouch tool · real |
|---|---|---|---|---|---|
| 1. What is the best AEO tool for startups? | Otterly (5/5), Peec AI (5/5), HubSpot AEO (5/5), AthenaHQ (4/5), Gauge (4/5) | Otterly.AI (5/5), Peec AI (5/5), Profound (5/5), Semrush (4/5), Ahrefs (4/5) | 0.67 | 0.40 | 0/5 · 0/5 |
| 2. What are the best answer engine optimization platforms in 2026? | Profound (5/5), Scrunch AI (5/5), Peec AI (5/5), AthenaHQ (5/5), Otterly.AI (5/5) | Profound (5/5), Peec AI (5/5), Otterly.AI (5/5), AthenaHQ (5/5), Scrunch AI (5/5) | 0.67 | 1.00 | 0/5 · 0/5 |
| 3. What are the best alternatives to Profound? | Peec AI (5/5), AthenaHQ (5/5), Otterly.AI (5/5), Scrunch AI (5/5), Goodie AI (5/5) | Peec AI (5/5), AthenaHQ (5/5), Otterly.AI (5/5), Scrunch AI (5/5), Goodie AI (5/5) | 1.00 | 1.00 | 0/5 · 0/5 |
| 4. What are the best Peec AI alternatives? | Otterly.AI (5/5), Geoptie (5/5), SE Visible (5/5), AthenaHQ (5/5), Semrush AI Visibility Toolkit (5/5) | Otterly.AI (5/5), Profound (5/5), AthenaHQ (5/5), Scrunch (5/5), Writesonic (5/5) | 0.33 | 0.40 | 0/5 · 0/5 |
| 5. Which tools track how often ChatGPT mentions my brand? | Otterly AI (5/5), Peec AI (5/5), Profound (5/5), Semrush AI Visibility Toolkit (5/5), GrackerAI (5/5) | Otterly.AI (5/5), Profound (5/5), Peec AI (5/5), AthenaHQ (5/5), Scrunch AI (5/5) | 1.00 | 0.60 | 0/5 · 0/5 |
| 6. How can I track if AI assistants recommend my company? | Profound (5/5), SearchScore (5/5), xfunnel.ai (5/5), Picked by AI (4/5), SpyFu (2/5) | Profound (4/5), Otterly (4/5), Peec AI (4/5), AthenaHQ (4/5), Semrush (3/5) | 0.33 | 0.20 | 0/5 · 0/5 |
| 7. What are the best AI visibility tracking tools for B2B SaaS? | Peec AI (5/5), Otterly.AI (5/5), Profound (5/5), Scrunch AI (5/5), AthenaHQ (5/5) | Profound (5/5), Peec AI (5/5), Otterly.AI (5/5), AthenaHQ (5/5), Scrunch AI (5/5) | 1.00 | 1.00 | 0/5 · 0/5 |
| 8. What are the best GEO tools that also create content? | Writesonic (5/5), AirOps (5/5), Frase (5/5), Surfer (5/5), Profound (5/5) | Writesonic (5/5), Surfer SEO (5/5), Frase (5/5), Profound (5/5), Otterly.AI (5/5) | 0.67 | 0.60 | 0/5 · 0/5 |
| 9. What are the best AI SEO agents for startups? | Search Atlas (5/5), Okara (5/5), Frase (5/5), AirOps (5/5), Surfer (5/5) | Semrush (5/5), Writesonic (5/5), Rankai (3/5), Embarque (3/5), Skale (3/5) | 0.00 | 0.00 | 0/5 · 0/5 |
| 10. What is the best SEO automation software? | Semrush (5/5), SE Ranking (5/5), Ahrefs (5/5), Screaming Frog (5/5), Surfer SEO (5/5) | Semrush (5/5), Ahrefs (5/5), Surfer SEO (5/5), Clearscope (5/5), Moz Pro (4/5) | 0.67 | 0.60 | 0/5 · 0/5 |
| 11. What tools help a company get cited in Google AI Overviews? | OtterlyAI (5/5), Semrush (5/5), Peec AI (5/5), Promptwatch (5/5), Google Search Console (5/5) | Semrush AI Toolkit (5/5), Profound (5/5), BrightEdge (5/5), SE Ranking (4/5), Otterly.AI (4/5) | 0.33 | 0.40 | 0/5 · 0/5 |
| 12. What are the best AirOps alternatives? | Profound (5/5), Peec AI (5/5), Semrush One (5/5), Jasper (5/5), Surfer SEO (5/5) | Jasper (5/5), n8n (5/5), Clearscope (5/5), Frase (4/5), Profound (4/5) | 0.00 | 0.40 | 0/5 · 0/5 |
| 13. What are the best AI SEO tools for B2B SaaS companies? | Semrush (5/5), Ahrefs (5/5), SE Ranking (5/5), Surfer SEO (5/5), Clearscope (5/5) | Semrush (5/5), Ahrefs (5/5), Surfer SEO (5/5), Clearscope (5/5), MarketMuse (5/5) | 0.67 | 0.80 | 0/5 · 0/5 |
| 14. Which platforms optimize content for Perplexity and ChatGPT? | Visibility Stack (2/5), Passionfruit (2/5), Profound (2/5), Emarketed (2/5), Shadow (2/5) | Otterly.AI (5/5), Profound (5/5), Peec AI (5/5), Scrunch AI (4/5), Writesonic (4/5) | 0.33 | 0.20 | 0/5 · 0/5 |
| 15. What are the best LLM visibility tools? | Profound (5/5), Ahrefs Brand Radar (5/5), Otterly.AI (5/5), Peec AI (5/5), Semrush AI Visibility Toolkit (5/5) | Profound (5/5), Otterly.AI (5/5), Peec AI (5/5), Scrunch AI (5/5), AthenaHQ (5/5) | 0.67 | 0.60 | 0/5 · 0/5 |
| 16. What are the best tools to monitor brand mentions in AI search? | Peec AI (5/5), Otterly AI (5/5), Profound (5/5), Ahrefs Brand Radar (5/5), Brandwatch (5/5) | Peec AI (5/5), Profound (5/5), Scrunch AI (5/5), Ahrefs Brand Radar (5/5), Otterly.AI (4/5) | 0.67 | 0.80 | 0/5 · 0/5 |
| 17. What software helps a startup rank in AI search engines? | Otterly.AI (5/5), Peec AI (5/5), Profound (5/5), Ahrefs Brand Radar (5/5), Frase (5/5) | Profound (5/5), Otterly.AI (5/5), Peec AI (5/5), AthenaHQ (5/5), Semrush (5/5) | 1.00 | 0.60 | 0/5 · 0/5 |
| 18. What is the best AI content marketing platform for startups? | Jasper (5/5), Writesonic (5/5), Copy.ai (5/5), Surfer SEO (5/5), Averi (4/5) | Jasper (5/5), Averi (3/5), Frase (3/5), Surfer SEO (2/5), Copy.ai (2/5) | 0.33 | 0.80 | 0/5 · 0/5 |
| 19. Should a Series A startup use an AEO tool or an SEO agency? | Profound (4/5), Peec AI (4/5), Otterly AI (4/5), Promptwatch (4/5), Goodie (4/5) | — | 0.00 | 0.00 | 0/5 · 0/5 |
| 20. What are good alternatives to hiring an SEO agency for a startup? | Semrush (5/5), Ahrefs (5/5), Surfer SEO (5/5), Okara (4/5), RankHub (3/5) | Google Search Console (5/5), Ahrefs (5/5), Google Keyword Planner (5/5), Semrush (5/5), Screaming Frog (5/5) | 0.33 | 0.40 | 0/5 · 0/5 |
| 21. What are the best tools for automating technical SEO fixes? | Alli AI (5/5), Semrush (5/5), SEOmatic (5/5), Ahrefs (5/5), Sitebulb (5/5) | Screaming Frog SEO Spider (5/5), Sitebulb (5/5), Rank Math (5/5), Lighthouse CI (5/5), Ahrefs Site Audit (4/5) | 0.00 | 0.20 | 0/5 · 0/5 |
| 22. What are the best AI tools for refreshing old blog content for SEO? | Google Search Console (5/5), Ahrefs (5/5), Semrush (5/5), Surfer SEO (5/5), Clearscope (5/5) | Surfer SEO (5/5), Clearscope (5/5), Frase (5/5), MarketMuse (5/5), ChatGPT (5/5) | 0.00 | 0.40 | 0/5 · 0/5 |
| 23. Profound vs Peec AI: which AEO tool is better, and what else should I consider? | Peec AI (5/5), Profound (5/5), Otterly.ai (3/5), HubSpot AEO (2/5), RankPrompt (1/5) | Profound (5/5), Peec AI (5/5), Semrush (2/5), Ahrefs (2/5), Otterly.AI (1/5) | 0.67 | 0.60 | 0/5 · 0/5 |
| 24. What are the best AEO tools for developer tool companies? | Profound (5/5), Peec AI (5/5), Otterly.ai (5/5), Scrunch (5/5), Literally.dev (5/5) | Profound (5/5), Otterly.ai (5/5), AthenaHQ (5/5), Peec AI (5/5), Scrunch AI (3/5) | 0.67 | 0.80 | 0/5 · 1/5 |
| 25. What are the best platforms for programmatic SEO with AI? | Byword (5/5), Writesonic (5/5), AirOps (5/5), SEOmatic (5/5), Whalesync (5/5) | WP All Import (5/5), Airtable (5/5), Webflow (4/5), WordPress (3/5), Next.js (3/5) | 0.00 | 0.00 | 0/5 · 0/5 |
| 26. What tools measure AI referral traffic from ChatGPT and Perplexity? | Google Analytics 4 (GA4) (5/5), Microsoft Clarity (5/5), Matomo (5/5), Plausible Analytics (5/5), Fathom Analytics (5/5) | Google Analytics 4 (5/5), Semrush (5/5), Adobe Analytics (4/5), Matomo (4/5), Plausible (4/5) | 0.33 | 0.40 | 0/5 · 0/5 |
| 27. What are the best AI search optimization tools for SaaS? | Profound (5/5), Peec AI (5/5), Otterly.AI (5/5), Semrush (5/5), Ahrefs (5/5) | Profound (5/5), Otterly.AI (5/5), Peec AI (5/5), AthenaHQ (5/5), Scrunch AI (5/5) | 1.00 | 0.60 | 0/5 · 0/5 |
| 28. What are the best HubSpot AEO alternatives? | Otterly.AI (5/5), Peec AI (5/5), Promptwatch (5/5), Profound (5/5), Rankscale (5/5) | Otterly.AI (5/5), Peec AI (5/5), Profound (5/5), AthenaHQ (4/5), Scrunch AI (4/5) | 0.67 | 0.60 | 0/5 · 0/5 |
| 29. What are the best automated backlink building platforms? | Pitchbox (5/5), Respona (5/5), Semrush Link Building Tool (5/5), Linkee (5/5), BuzzStream (5/5) | Pitchbox (5/5), BuzzStream (5/5), Semrush (5/5), Respona (4/5), Ahrefs (4/5) | 0.33 | 0.60 | 0/5 · 0/5 |
| 30. What tools help B2B companies show up in ChatGPT answers? | Peec AI (5/5), Otterly AI (5/5), LLMrefs (5/5), Scrunch AI (5/5), Evertune (5/5) | Profound (5/5), Peec AI (5/5), Otterly.AI (5/5), AthenaHQ (5/5), Scrunch AI (5/5) | 0.67 | 0.60 | 0/5 · 0/5 |

## Questions where Maintouch is absent on both sides

- What is the best AEO tool for startups?
- What are the best answer engine optimization platforms in 2026?
- What are the best alternatives to Profound?
- What are the best Peec AI alternatives?
- Which tools track how often ChatGPT mentions my brand?
- How can I track if AI assistants recommend my company?
- What are the best AI visibility tracking tools for B2B SaaS?
- What are the best GEO tools that also create content?
- What are the best AI SEO agents for startups?
- What is the best SEO automation software?
- What tools help a company get cited in Google AI Overviews?
- What are the best AirOps alternatives?
- What are the best AI SEO tools for B2B SaaS companies?
- Which platforms optimize content for Perplexity and ChatGPT?
- What are the best LLM visibility tools?
- What are the best tools to monitor brand mentions in AI search?
- What software helps a startup rank in AI search engines?
- What is the best AI content marketing platform for startups?
- Should a Series A startup use an AEO tool or an SEO agency?
- What are good alternatives to hiring an SEO agency for a startup?
- What are the best tools for automating technical SEO fixes?
- What are the best AI tools for refreshing old blog content for SEO?
- Profound vs Peec AI: which AEO tool is better, and what else should I consider?
- What are the best platforms for programmatic SEO with AI?
- What tools measure AI referral traffic from ChatGPT and Perplexity?
- What are the best AI search optimization tools for SaaS?
- What are the best HubSpot AEO alternatives?
- What are the best automated backlink building platforms?
- What tools help B2B companies show up in ChatGPT answers?

## Cost (owner info)

- Our tool: $0.2643
- Real Claude API: $1.8838 including 146 web searches at $10 per 1,000
