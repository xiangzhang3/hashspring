import {chineseLength, englishWords, hasChinese} from '@/lib/brief-size';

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

function present(text: string | null | undefined): string {
  return (text || '').trim();
}

export function isMostlyChinese(text: string | null | undefined): boolean {
  const value = present(text);
  if (!value) return false;
  const zh = chineseLength(value);
  const en = englishWords(value);
  return zh >= 20 && zh >= en;
}

function usableEnglishCopy(text: string | null | undefined): string {
  const value = present(text);
  if (!value || isMostlyChinese(value)) return '';
  return value;
}

function withoutChinese(text: string | null | undefined, locale: string): string {
  const value = present(text);
  if (!value) return '';
  if (locale !== 'zh' && hasChinese(value)) return '';
  return value;
}

function firstPresent(...values: Array<string | null | undefined>): string {
  for (const value of values) {
    const text = present(value);
    if (text) return text;
  }
  return '';
}

export function pickLocalizedTitle(row: FlashLocaleFields, locale: string): string {
  if (locale === 'zh') return firstPresent(row.title_zh, row.title, row.title_en);
  if (locale === 'fil') return firstPresent(row.title_fil, row.title_en) || withoutChinese(row.title, locale);
  return firstPresent(row.title_en) || withoutChinese(row.title, locale);
}

export function pickLocalizedBody(row: FlashLocaleFields, locale: string) {
  if (locale === 'zh') {
    for (const value of [row.body_zh, row.description_zh]) {
      if (value && hasChinese(value)) return value;
    }
    return row.body_zh || row.description_zh || row.body_en || row.description_en || row.description || '';
  }
  if (locale === 'fil') {
    return firstPresent(row.body_fil, row.description_fil) || usableEnglishCopy(row.body_en) || usableEnglishCopy(row.description_en);
  }
  // English is the base language. Keep English copy that mentions a Chinese name,
  // but treat a mostly Chinese body_en as missing and never use Chinese source columns.
  return usableEnglishCopy(row.body_en) || usableEnglishCopy(row.description_en);
}

export function pickLocalizedExcerpt(row: FlashLocaleFields, locale: string, body?: string | null): string {
  const localizedBody = usableEnglishCopy(body || pickLocalizedBody(row, locale) || '').split('\n\n📰')[0].trim();
  if (locale === 'zh') {
    return (row.description_zh || row.description || body || pickLocalizedBody(row, locale) || '').split('\n\n📰')[0].trim();
  }
  const localizedDescription = locale === 'fil' ? row.description_fil : row.description_en;
  // Prefer a stored localized excerpt, otherwise clip the localized body.
  // Empty description_en must not fall back to the Chinese `description` column.
  return firstPresent(usableEnglishCopy(localizedDescription), localizedBody);
}

export function chineseBodyNeedsTranslation(locale: string, body: string) {
  return locale === 'zh' && Boolean(body) && !hasChinese(body);
}
