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

export function englishExcerptFromBody(contentEn: string, fallback = ''): string {
  const text = (contentEn || fallback).replace(/\s+/g, ' ').trim();
  return text.slice(0, 250);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
