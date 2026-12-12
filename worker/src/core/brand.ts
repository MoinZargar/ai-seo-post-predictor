// Company identity from its website: the user gives a URL, we derive the names to match.
import { normalizeName } from './mentions';

export type CompanySite = { url: string; origin: string; host: string; label: string };

/** "maintouch.com", "https://www.maintouch.com/blog" → origin https://maintouch.com, label "maintouch". */
export function parseCompanyUrl(input: string): CompanySite | null {
  let s = input.trim();
  if (s === '') return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const parts = host.split('.');
  if (parts.length < 2 || parts.some((p) => p === '') || /^\d+$/.test(parts[parts.length - 1]!)) return null;
  // "acme.co.uk" → "acme"; "app.acme.com" → "acme"
  const secondLast = parts[parts.length - 2]!;
  const label = parts.length >= 3 && secondLast.length <= 3 ? parts[parts.length - 3]! : secondLast;
  return { url: `${u.protocol}//${u.host}${u.pathname === '/' ? '' : u.pathname}`, origin: `${u.protocol}//${u.host}`, host, label };
}

const PREFIXES = /^(try|get|use|go|join|hey|meet)(?=[a-z]{4,})/;
const SUFFIXES = /(hq|app)$/;
const GENERIC = new Set(['home', 'homepage', 'welcome', 'index', 'official site', 'website', 'blog']);

/** "tryprofound" → "profound", "athenahq" → "athena". */
export function labelCore(label: string): string {
  const l = label.toLowerCase().replace(/[^a-z0-9]/g, '');
  const noPrefix = l.replace(PREFIXES, '');
  const noSuffix = noPrefix.replace(SUFFIXES, '');
  const core = noSuffix.length >= 4 ? noSuffix : noPrefix;
  return core.length >= 3 ? core : l;
}

const squash = (s: string) => normalizeName(s).replace(/\s+/g, '');
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type SiteMeta = { siteName?: string | null; appName?: string | null; title?: string | null };

/** Pick the display name and match aliases for a company from its site's meta tags. */
export function brandFromSite(site: Pick<CompanySite, 'host' | 'label'>, meta: SiteMeta): { company: string; aliases: string[] } {
  const core = labelCore(site.label);
  const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const titleParts = clean(meta.title).split(/\s+[|–—:·\-]\s+/).map((p) => p.trim());
  const candidates = [clean(meta.siteName), clean(meta.appName), ...titleParts].filter(
    (c) => c.length >= 2 && !GENERIC.has(c.toLowerCase()),
  );
  const fitsDomain = (c: string) => {
    const q = squash(c);
    return q.length >= 3 && (q === core || q === site.label || core.includes(q) || q.includes(core));
  };
  const company = candidates.find(fitsDomain) ?? titleCase(core);
  const aliases = [...new Set([site.host, core, site.label])].filter((a) => squash(a) !== squash(company) || a === site.host);
  return { company, aliases: aliases.slice(0, 5) };
}
