import { authorPath } from '@/lib/authors';

export const SITE_URL = 'https://www.hashspring.com';
export const SITE_LOCALES = ['en', 'zh', 'fil'] as const;
export type SiteLocale = (typeof SITE_LOCALES)[number];

/** SEO slug: english title + short hash, matching SOP-004. */
export function generateSeoSlug(title: string, hashId: string): string {
  const slug = (title || '')
    .toLowerCase()
    .replace(/\$([a-z0-9]+)/g, '$1')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const shortHash = hashId?.match(/-([0-9a-f]{8})$/i)?.[1] || (hashId || '').replace(/^h/, '').slice(0, 8);
  return slug ? `${slug}-${shortHash}` : hashId;
}

export function extractShortHash(id: string): string {
  const decoded = decodeURIComponent(id || '').trim();
  const match = decoded.match(/-([a-z0-9]{4,10})$/i);
  if (match && decoded.replace(/-[a-z0-9]{4,10}$/i, '').length !== decoded.length) {
    return match[1];
  }
  return decoded.replace(/^h/, '');
}

export function flashDetailPath(locale: string, slug: string): string {
  return `/${locale}/flash/${encodeURIComponent(slug)}`;
}

export function analysisDetailPath(locale: string, slug: string): string {
  return `/${locale}/analysis/${encodeURIComponent(slug)}`;
}

export function flashDetailUrl(locale: string, slug: string): string {
  return `${SITE_URL}${flashDetailPath(locale, slug)}`;
}

export function analysisDetailUrl(locale: string, slug: string): string {
  return `${SITE_URL}${analysisDetailPath(locale, slug)}`;
}

export function authorPagePath(locale: string, slug: string): string {
  return `/${locale}/author/${encodeURIComponent(slug)}`;
}

export function authorUrl(locale: string, name: string): string {
  const path = authorPath(locale, name);
  return path ? `${SITE_URL}${path}` : '';
}

export function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
