const CONTRIBUTING_PREFIX = /^hashspring特约作者\s*/i;

export function normalizeAuthorName(name: string | null | undefined): string {
  return (name || '').replace(/\s+/g, ' ').trim();
}

function shortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function slugifyAscii(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Stable public slug for an author byline. */
export function authorSlug(name: string | null | undefined): string {
  const normalized = normalizeAuthorName(name);
  if (!normalized) return '';

  const contributing = normalized.replace(CONTRIBUTING_PREFIX, '');
  const source = contributing !== normalized && contributing ? contributing : normalized;
  const ascii = slugifyAscii(source);
  if (ascii) return ascii;
  return `author-${shortHash(normalized)}`;
}

export function authorPath(locale: string, name: string): string {
  const slug = authorSlug(name);
  return slug ? `/${locale}/author/${encodeURIComponent(slug)}` : '';
}

export function authorUrl(locale: string, name: string): string {
  const path = authorPath(locale, name);
  return path ? `https://www.hashspring.com${path}` : '';
}

export function decodeAuthorParam(raw: string): string {
  try {
    return decodeURIComponent(raw || '').trim();
  } catch {
    return (raw || '').trim();
  }
}
