import { hasChinese, stripHtml, usablePublicText, type EnglishArticleFields } from '@/lib/article-english';
import type { Locale } from '@/lib/i18n';
import { analysisDetailPath } from '@/lib/seo';

export type EditionFields = EnglishArticleFields & {
  title_fil?: string | null;
  content_fil?: string | null;
  content_html_fil?: string | null;
};

export function readableBody(plain?: string | null, html?: string | null): string {
  return stripHtml(html || '').trim() || (plain || '').trim();
}

// A few Chinese names in a Latin-script article should not suppress that edition.
export function chineseBody(text: string) {
  const han = text.match(/[\u4e00-\u9fff]/g)?.length || 0;
  return han > 0 && han * 10 >= (text.match(/[a-z]/gi)?.length || 0);
}

// Prefer a real plain-text translation over copied English HTML. Compare both
// stored representations since captions and formatting can differ.
export function filipinoBody(row: EditionFields) {
  const normalize = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const other = [row.content, row.content_en, stripHtml(row.content_html || ''), stripHtml(row.content_html_en || '')]
    .map(value => normalize(value || '')).filter(Boolean);
  const html = row.content_html_fil || '';
  const fromHtml = stripHtml(html);
  for (const value of [fromHtml, (row.content_fil || '').trim()]) {
    if (!value || chineseBody(value) || other.includes(normalize(value))) continue;
    return { content: value, html: value === fromHtml ? html : '' };
  }
  return { content: '', html: '' };
}

// Historical imports can have locale=zh even when the entire source is English.
// A translated headline or excerpt alone does not make a translated article.
export function articleEditions(row: EditionFields): Locale[] {
  const source = readableBody(row.content, row.content_html);
  const en = readableBody(row.content_en, row.content_html_en);
  const fil = filipinoBody(row);
  const editions: Locale[] = [];
  if ((usablePublicText(row.title, 'en') && source && !chineseBody(source)) ||
      (usablePublicText(row.title_en, 'en') && en && !chineseBody(en))) editions.push('en');
  if (hasChinese(row.title) && chineseBody(source)) editions.push('zh');
  if (usablePublicText(row.title_fil, 'fil') && fil.content) editions.push('fil');
  return editions;
}

export function editionLinks(slug: string, editions: Locale[]) {
  if (!editions.length) return undefined;
  const paths: Record<string, string> = {};
  for (const lang of editions) paths[lang] = analysisDetailPath(lang, slug);
  paths['x-default'] = paths.en || paths.zh || paths.fil;
  return paths;
}
