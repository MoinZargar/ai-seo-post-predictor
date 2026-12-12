import Anthropic from '@anthropic-ai/sdk';
import { CONFIG } from '../config';
import type { Usage } from '../core/cost';
import { hostOf, type Recommended } from '../core/mentions';
import type { PageDoc } from '../core/pageList';
import { buildExtractUserText, buildQuestionText, buildSearchResultsText, EXTRACT_SCHEMA, EXTRACT_SYSTEM, PROMPT_VERSION, SIM_PROMPTS } from '../core/prompts';
import { parseRetryAfter } from '../errors';

export class RefusalError extends Error {
  constructor() {
    super('refusal');
  }
}

/** The queue owns all retries, so the SDK must not retry. */
export function makeClaude(apiKey: string): Anthropic {
  return new Anthropic({ apiKey, maxRetries: 0, timeout: 60_000 });
}

/** 429 (rate limit) or 529 (overloaded) → seconds to wait; otherwise null. */
export function claudeRetryAfter(e: unknown): number | null {
  if (e instanceof Anthropic.APIError && (e.status === 429 || e.status === 529)) {
    return parseRetryAfter(e.headers?.get('retry-after')) ?? 30;
  }
  return null;
}

const textOf = (msg: Anthropic.Message): string =>
  msg.content.filter((b): b is Anthropic.TextBlock => b.type === 'text').map((b) => b.text).join('');

/** Call 1: answer the question from the search results, in plain text. No company name anywhere. */
export async function simulate(client: Anthropic, question: string, pages: PageDoc[], system: string = SIM_PROMPTS[PROMPT_VERSION]!): Promise<{ answer: string; usage: Usage; stopReason: string | null }> {
  const msg = await client.messages.create({
    model: CONFIG.MODEL,
    max_tokens: 1024,
    output_config: { effort: CONFIG.EFFORT },
    system,
    messages: [
      {
        role: 'user',
        content: [
          // Identical for every run of a variant → runs 2..R read it from the prompt cache.
          { type: 'text', text: buildSearchResultsText(pages), cache_control: { type: 'ephemeral' } },
          { type: 'text', text: `\n\n${buildQuestionText(question)}` },
        ],
      },
    ],
  });
  if (msg.stop_reason === 'refusal') throw new RefusalError();
  const answer = textOf(msg).trim();
  if (answer === '') throw new Error(`empty answer (stop_reason ${msg.stop_reason})`);
  return { answer, usage: msg.usage, stopReason: msg.stop_reason };
}

/** Call 2: list the companies/products the answer recommends (structured JSON). */
export async function extract(
  client: Anthropic,
  answer: string,
  pages: Pick<PageDoc, 'url' | 'title'>[],
): Promise<{ recommended: Recommended[]; usage: Usage }> {
  const msg = await client.messages.create({
    model: CONFIG.MODEL,
    max_tokens: 2048, // long "alternatives" lists with websites cut off at 1024
    output_config: { effort: CONFIG.EFFORT, format: { type: 'json_schema', schema: EXTRACT_SCHEMA as unknown as Record<string, unknown> } },
    system: EXTRACT_SYSTEM,
    messages: [{ role: 'user', content: buildExtractUserText(answer, pages) }],
  });
  if (msg.stop_reason === 'refusal') throw new RefusalError();
  if (msg.stop_reason === 'max_tokens') throw new Error('extract: output cut off');
  const parsed = JSON.parse(textOf(msg)) as { recommended?: unknown };
  const list = parsed.recommended;
  const ok = (x: unknown): x is Recommended =>
    !!x && typeof x === 'object' && typeof (x as Recommended).name === 'string' &&
    ((x as Recommended).website === null || typeof (x as Recommended).website === 'string');
  if (!Array.isArray(list) || !list.every(ok)) throw new Error('extract: bad JSON shape');
  const recommended = list
    .map((r) => ({ name: r.name.trim(), website: hostOf(r.website) }))
    .filter((r) => r.name !== '')
    .slice(0, 30);
  return { recommended, usage: msg.usage };
}
