import { describe, expect, it } from 'vitest';
import { brandFromSite, labelCore, parseCompanyUrl } from '../src/core/brand';

describe('parseCompanyUrl', () => {
  it('accepts bare domains and full URLs', () => {
    expect(parseCompanyUrl('maintouch.com')).toMatchObject({ origin: 'https://maintouch.com', host: 'maintouch.com', label: 'maintouch' });
    expect(parseCompanyUrl('https://www.Maintouch.com/blogs/x')).toMatchObject({ host: 'maintouch.com', label: 'maintouch', url: 'https://www.maintouch.com/blogs/x' });
    expect(parseCompanyUrl('app.acme.io')?.label).toBe('acme');
    expect(parseCompanyUrl('shop.acme.co.uk')?.label).toBe('acme');
  });
  it('rejects junk', () => {
    for (const s of ['', 'not a url', 'ftp://x.com', 'localhost', '127.0.0.1']) expect(parseCompanyUrl(s)).toBeNull();
  });
});

describe('labelCore', () => {
  it('strips marketing prefixes/suffixes', () => {
    expect(labelCore('tryprofound')).toBe('profound');
    expect(labelCore('athenahq')).toBe('athena');
    expect(labelCore('getapp')).toBe('getapp');
    expect(labelCore('maintouch')).toBe('maintouch');
  });
});

describe('brandFromSite', () => {
  const site = (u: string) => parseCompanyUrl(u)!;
  it('uses og:site_name when it fits the domain', () => {
    expect(brandFromSite(site('maintouch.com'), { siteName: 'Maintouch', title: 'Maintouch | AI SEO agents' }).company).toBe('Maintouch');
  });
  it('picks the title part that fits the domain', () => {
    expect(brandFromSite(site('tryprofound.com'), { title: 'AI visibility for brands | Profound' }).company).toBe('Profound');
    expect(brandFromSite(site('peec.ai'), { title: 'Peec AI – AI Search Analytics' }).company).toBe('Peec AI');
  });
  it('falls back to the domain when meta is missing or generic', () => {
    expect(brandFromSite(site('maintouch.com'), {}).company).toBe('Maintouch');
    expect(brandFromSite(site('maintouch.com'), { title: 'Home' }).company).toBe('Maintouch');
    expect(brandFromSite(site('acme.com'), { siteName: 'Totally Different Inc', title: 'Welcome' }).company).toBe('Acme');
  });
  it('aliases include the domain', () => {
    expect(brandFromSite(site('tryprofound.com'), { title: 'Profound' }).aliases).toContain('tryprofound.com');
  });
});
