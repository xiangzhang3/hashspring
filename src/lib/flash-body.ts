import {hasChinese} from '@/lib/brief-size';

export type FlashLocaleFields = {
  title?: string | null;
  title_en?: string | null;
  title_zh?: string | null;
  title_fil?: string | null;
  body_en?: string | null;
  body_zh?: string | null;
  body_fil?: string | null;
  description?: string | null;
  description_en?: string | null;
  description_zh?: string | null;
  description_fil?: string | null;
};

function usableForLocale(text: string | null | undefined, locale: string): string {
  const value = (text || '').trim();
  if (!value) return '';
  if (locale !== 'zh' && hasChinese(value)) return '';
  return value;
}

function firstUsable(locale: string, ...values: Array<string | null | undefined>): string {
  for (const value of values) {
    const usable = usableForLocale(value, locale);
    if (usable) return usable;
  }
  return '';
}

export function pickLocalizedTitle(row: FlashLocaleFields, locale: string): string {
  if (locale === 'zh') return (row.title_zh || row.title || row.title_en || '').trim();
  if (locale === 'fil') return firstUsable(locale, row.title_fil, row.title_en, row.title);
  return firstUsable(locale, row.title_en, row.title);
}

export function pickLocalizedBody(row: FlashLocaleFields, locale: string) {
  if (locale === 'zh') {
    for (const value of [row.body_zh, row.description_zh]) {
      if (value && hasChinese(value)) return value;
    }
    return row.body_zh || row.description_zh || row.body_en || row.description_en || row.description || '';
  }
  if (locale === 'fil') {
    return firstUsable(locale, row.body_fil, row.description_fil, row.body_en, row.description_en);
  }
  // English is the base language. Never fall back to Chinese source fields.
  return firstUsable(locale, row.body_en, row.description_en);
}

export function pickLocalizedExcerpt(row: FlashLocaleFields, locale: string, body?: string | null): string {
  const localizedBody = (body || pickLocalizedBody(row, locale) || '').split('\n\n📰')[0].trim();
  if (locale === 'zh') {
    return (row.description_zh || row.description || localizedBody || '').split('\n\n📰')[0].trim();
  }
  const localizedDescription = locale === 'fil' ? row.description_fil : row.description_en;
  // Prefer a stored localized excerpt, otherwise clip the localized body.
  // Empty description_en must not fall back to the Chinese `description` column.
  return firstUsable(locale, localizedDescription, localizedBody);
}

export function chineseBodyNeedsTranslation(locale: string, body: string) {
  return locale === 'zh' && Boolean(body) && !hasChinese(body);
}
