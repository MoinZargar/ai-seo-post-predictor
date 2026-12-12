import { CONFIG } from '../config';
import { parseCompanyUrl, type CompanySite } from './brand';

export type TestInput = {
  question: string;
  site: CompanySite;
  draftText: string;
};

export type ValidationResult = { ok: true; value: TestInput } | { ok: false; details: string[] };

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Validate the POST /api/tests body: { question, companyUrl, draftText }. Strings are trimmed. */
export function validateTestInput(body: unknown): ValidationResult {
  const d: string[] = [];
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;

  const question = str(b.question);
  if (question.length < 5 || question.length > CONFIG.QUESTION_MAX_CHARS)
    d.push(`question must be 5-${CONFIG.QUESTION_MAX_CHARS} characters`);

  const rawUrl = str(b.companyUrl);
  const site = rawUrl.length <= 300 ? parseCompanyUrl(rawUrl) : null;
  if (!site) d.push('company website must be a valid web address, like maintouch.com');

  const draftText = str(b.draftText);
  if (draftText.length < 200 || draftText.length > CONFIG.INPUT_DRAFT_MAX_CHARS)
    d.push(`draft must be 200-${CONFIG.INPUT_DRAFT_MAX_CHARS} characters`);

  if (d.length > 0 || !site) return { ok: false, details: d };
  return { ok: true, value: { question, site, draftText } };
}
