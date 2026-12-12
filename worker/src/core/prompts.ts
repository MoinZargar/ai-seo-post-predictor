import { CONFIG } from '../config';
import type { PageDoc } from './pageList';

export const PROMPT_VERSION = 'sim-v2'; // eval 2026-12-11: v2 beat v1 (top-3 50% vs 44%, top-1 57% vs 40%)
export const EXTRACT_VERSION = 'ext-v2';

export const SIM_SYSTEM = `You are a helpful AI assistant. To answer the user's question you ran a web search.
The search results are below, in ranked order. Answer the user's question the way a helpful
assistant with web search would: use the information in these results, be specific, and
name specific products, companies or tools when the question asks for recommendations.
Do not mention that you were given search results.`;

/** sim-v2 (eval improvement round): real Claude blends its own knowledge with search results and
 *  discounts vendors ranking themselves; sim-v1 answered only from the pages. */
export const SIM_SYSTEM_V2 = `You are a helpful AI assistant. To answer the user's question you ran a web search.
The search results are below, in ranked order. Answer the user's question the way a helpful
assistant with web search would: combine these results with what you already know, be specific,
and name specific products, companies or tools when the question asks for recommendations.
Many results are written by vendors that rank their own product first; weigh those accordingly
and favor options that several independent sources support.
Do not mention that you were given search results.`;

export const SIM_PROMPTS: Record<string, string> = { 'sim-v1': SIM_SYSTEM, 'sim-v2': SIM_SYSTEM_V2 };

export const EXTRACT_SYSTEM = `You read an AI assistant's answer and list the companies, products or tools it recommends
or presents as options to the user, in the order they first appear. Use each name as written
in the answer (e.g. "Profound", "Peec AI"). Do not include companies that are only mentioned
as sources or in passing without being presented as an option. If none, return an empty list.

For each one, give its own website as a domain (e.g. "peec.ai"), taken ONLY from:
- a URL in <sources> that is the company's own site (its homepage, product page or its own blog), or
- a web address written in the answer for that company.
A page that only reviews or lists the company (a roundup, a review site, a forum, a news site) is
not its own site. Never guess a domain from the name or from memory. If unsure, use null.`;

export const EXTRACT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['recommended'],
  properties: {
    recommended: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'website'],
        properties: { name: { type: 'string' }, website: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
      },
    },
  },
} as const;

const attr = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/[\r\n]+/g, ' ');

/** The <search_results> block. Never contains the target company name unless a page does. */
export function buildSearchResultsText(pages: PageDoc[]): string {
  const parts = pages.map((p, i) => {
    const max = p.isDraft ? CONFIG.DRAFT_MAX_CHARS : CONFIG.PAGE_MAX_CHARS;
    return `<result rank="${i + 1}" url="${attr(p.url)}" title="${attr(p.title)}">\n${p.text.slice(0, max)}\n</result>`;
  });
  return `<search_results>\n${parts.join('\n')}\n</search_results>`;
}

export function buildQuestionText(question: string): string {
  return `Question: ${question}`;
}

/** Full simulate user message text (results block, blank line, question). */
export function buildSimUserText(question: string, pages: PageDoc[]): string {
  return `${buildSearchResultsText(pages)}\n\n${buildQuestionText(question)}`;
}

/** Extract input: the sources Claude saw (rank, title, URL only — no page text) and its answer. */
export function buildExtractUserText(answer: string, pages: Pick<PageDoc, 'url' | 'title'>[]): string {
  const sources = pages.map((p, i) => `<source rank="${i + 1}" url="${attr(p.url)}" title="${attr(p.title)}"/>`).join('\n');
  return `<sources>\n${sources}\n</sources>\n<answer>\n${answer}\n</answer>`;
}
