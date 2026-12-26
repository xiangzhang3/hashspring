export interface EnglishArticleFields {
  title?: string | null;
  excerpt?: string | null;
  content?: string | null;
  content_html?: string | null;
  title_en?: string | null;
  excerpt_en?: string | null;
  content_en?: string | null;
  content_html_en?: string | null;
  locale?: string | null;
}

export const PRIORITY_ENGLISH_BACKFILL_SLUGS = [
  'christmas-bitcoin-breaks-50000-ethan-tan',
  'binance-monitoring-tag-eight-tokens-90-days-narin-chai',
  'anthropic-ant-large-short-closes-207m-samir',
  'bitcoin-ethereum-seven-day-lead-daily-ethan-tan',
  'bitcoin-two-moves-two-days-one-reason-not-enough-research',
  'tokenized-equities-nine-issuers-most-listings-not-largest-samir',
  'how-much-can-one-pce-rewrite-2027-research',
  'two-bitcoin-moves-december-22-23-one-cause-research',
  'futures-open-interest-and-exchange-balances-leo',
  'exchange-bitcoin-balances-drop-mostly-one-exchange-leo',
  'november-cpi-fell-but-prices-outside-gasoline-iris',
  'december-9-fed-statement-what-it-said-and-did-not-iris',
  'trading-volume-surge-more-people-or-more-trades-ryan',
  'illinois-bitcoin-tax-two-rates-in-one-article-ryan',
  'five-questions-bitcoin-quantum-backup-size-nova',
  'quantum-backup-wallet-four-checks-nova',
  'ethereum-leads-bitcoin-seven-day-gain-atlas',
  'bitcoin-three-hour-rally-to-49588-before-inflation-data-atlas',
] as const;

export function hasChinese(text: string | null | undefined): boolean {
  return !!text && /[\u4e00-\u9fff]/.test(text);
}

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export function englishHtmlFromText(content: string): string {
  return content
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

export function storedEnglishBody(article: EnglishArticleFields): string {
  const plain = (article.content_en || '').trim();
  if (plain) return plain;
  return stripHtml(article.content_html_en || '');
}

export function storedEnglishHtml(article: EnglishArticleFields): string {
  const html = (article.content_html_en || '').trim();
  if (html) return html;
  const plain = (article.content_en || '').trim();
  return plain ? englishHtmlFromText(plain) : '';
}

export function hasStoredEnglishBody(article: EnglishArticleFields): boolean {
  return storedEnglishBody(article).length > 0;
}

export function isEnglishSourceArticle(article: EnglishArticleFields): boolean {
  if (article.locale === 'en') return true;
  return !(
    hasChinese(article.title) ||
    hasChinese(article.excerpt) ||
    hasChinese(article.content) ||
    hasChinese(article.content_html)
  );
}

export function needsStoredEnglish(article: EnglishArticleFields): boolean {
  return !isEnglishSourceArticle(article) && !hasStoredEnglishBody(article);
}

export const ENGLISH_PENDING_TITLE = 'English translation pending';

const TAG_LABELS: Record<string, { en: string; zh: string; fil: string }> = {
  分析: { en: 'Analysis', zh: '分析', fil: 'Pagsusuri' },
  深度分析: { en: 'Analysis', zh: '深度分析', fil: 'Pagsusuri' },
  新闻: { en: 'News', zh: '新闻', fil: 'Balita' },
  新聞: { en: 'News', zh: '新聞', fil: 'Balita' },
  快讯: { en: 'Flash', zh: '快讯', fil: 'Flash' },
  快訊: { en: 'Flash', zh: '快訊', fil: 'Flash' },
  比特币: { en: 'Bitcoin', zh: '比特币', fil: 'Bitcoin' },
  比特幣: { en: 'Bitcoin', zh: '比特幣', fil: 'Bitcoin' },
  以太坊: { en: 'Ethereum', zh: '以太坊', fil: 'Ethereum' },
  宏观: { en: 'Macro', zh: '宏观', fil: 'Macro' },
  宏觀: { en: 'Macro', zh: '宏觀', fil: 'Macro' },
  市场: { en: 'Markets', zh: '市场', fil: 'Markets' },
  市場: { en: 'Markets', zh: '市場', fil: 'Markets' },
};

export function usablePublicText(text: string | null | undefined, locale: string): string {
  const value = (text || '').trim();
  if (!value) return '';
  if (locale !== 'zh' && hasChinese(value)) return '';
  return value;
}

export function localizeTag(tag: string | null | undefined, locale: string): string {
  const value = (tag || '').trim();
  if (!value) return '';
  const mapped = TAG_LABELS[value];
  if (mapped) {
    if (locale === 'zh') return mapped.zh;
    if (locale === 'fil') return mapped.fil;
    return mapped.en;
  }
  if (locale !== 'zh' && hasChinese(value)) return '';
  return value;
}

export function localizeTags(tags: string[] | null | undefined, locale: string): string[] {
  if (!Array.isArray(tags) || tags.length === 0) return [];
  const seen = new Set<string>();
  const localized: string[] = [];
  for (const tag of tags) {
    const next = localizeTag(tag, locale);
    if (!next || seen.has(next)) continue;
    seen.add(next);
    localized.push(next);
  }
  return localized;
}

export function publicTitleForLocale(
  article: { title?: string | null; title_en?: string | null; title_fil?: string | null },
  locale: string,
): string {
  if (locale === 'zh') return (article.title || '').trim();
  if (locale === 'fil') {
    return (
      usablePublicText(article.title_fil, locale) ||
      usablePublicText(article.title_en, locale) ||
      usablePublicText(article.title, locale) ||
      ENGLISH_PENDING_TITLE
    );
  }
  return usablePublicText(article.title_en, locale) || usablePublicText(article.title, locale) || ENGLISH_PENDING_TITLE;
}

export function publicExcerptForLocale(
  article: { excerpt?: string | null; excerpt_en?: string | null; excerpt_fil?: string | null },
  locale: string,
): string {
  if (locale === 'zh') return article.excerpt || '';
  if (locale === 'fil') {
    return (
      usablePublicText(article.excerpt_fil, locale) ||
      usablePublicText(article.excerpt_en, locale) ||
      usablePublicText(article.excerpt, locale)
    );
  }
  return usablePublicText(article.excerpt_en, locale) || usablePublicText(article.excerpt, locale);
}

export function englishExcerptFromBody(contentEn: string, fallback = ''): string {
  const source = (contentEn || '').trim() || usablePublicText(fallback, 'en');
  const text = source.replace(/\s+/g, ' ').trim();
  return text.slice(0, 250);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
