import { describe, expect, it } from 'vitest';
import { validateTestInput } from '../src/core/validate';

const good = { question: '  What is the best AEO tool for startups? ', companyUrl: 'maintouch.com', draftText: 'x'.repeat(600) };

describe('validateTestInput', () => {
  it('accepts a valid body, trims, parses the site', () => {
    const r = validateTestInput(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.question).toBe('What is the best AEO tool for startups?');
      expect(r.value.site.host).toBe('maintouch.com');
    }
  });
  it.each([
    ['question too short', { question: 'abc' }],
    ['question too long', { question: 'q'.repeat(301) }],
    ['url missing', { companyUrl: '' }],
    ['url garbage', { companyUrl: 'not a url' }],
    ['url wrong scheme', { companyUrl: 'ftp://x.com' }],
    ['url too long', { companyUrl: `${'a'.repeat(300)}.com` }],
    ['draft too short', { draftText: 'x'.repeat(199) }],
    ['draft too big', { draftText: 'x'.repeat(20001) }],
  ])('rejects: %s', (_, patch) => {
    const r = validateTestInput({ ...good, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.details.length).toBeGreaterThan(0);
  });
  it('rejects a non-object body', () => expect(validateTestInput(null).ok).toBe(false));
});
