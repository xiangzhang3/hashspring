import type { Locale } from '@/lib/i18n';
import {
  ATLAS_BITCOIN_SLUG,
  generatedCoverPath,
} from '@/lib/generated-covers';
import {
  displayAuthorName,
  stripContributorPrefixFromHtml,
  stripContributorPrefixFromText,
} from '@/lib/authors';

const BODY_FIGURES: Record<
  string,
  { src: string; alt: Record<Locale, string>; caption: Record<Locale, string> }
> = {
  [ATLAS_BITCOIN_SLUG]: {
    src: '/figures/atlas-bitcoin-price-levels.svg',
    alt: {
      zh: '文中给出的比特币价位：46,800、47,000 与 48,188',
      en: 'Bitcoin levels named in this article: 46,800, 47,000 and 48,188',
      fil: 'Mga antas ng Bitcoin sa artikulong ito: 46,800, 47,000 at 48,188',
    },
    caption: {
      zh: '图中只标注本文写出的三个比特币价位：12 月 23 日盘中触及 46,800 美元、标题中的 47,000 美元，以及 12 月 24 日 18:24（北京时间）HashSpring 行情中的 48,188 美元。这不是完整走势。',
      en: 'The chart marks only the three Bitcoin levels named in this article: the December 23 intraday touch of $46,800, the $47,000 headline level, and the $48,188 HashSpring quote at 18:24 Beijing time on December 24. It is not a full price series.',
      fil: 'Tatlong antas lamang ng Bitcoin ang minarkahan: $46,800 noong December 23, ang headline na $47,000, at ang $48,188 na quote ng HashSpring noong December 24, 18:24 Beijing time. Hindi ito kumpletong price series.',
    },
  },
};

export function resolveCoverImage(slug: string, coverImage?: string | null, locale?: string): string {
  const stored = (coverImage || '').trim();
  if (stored && !isRejectedBlueCover(stored)) return stored;
  return generatedCoverPath(slug, { locale });
}

function isRejectedBlueCover(src: string): boolean {
  return /atlas-bitcoin-47000|default-cover|og-image|homepage-.*mockup/i.test(src);
}

export function absoluteCoverUrl(coverImage: string, fallback: string): string {
  if (!coverImage) return fallback;
  if (/^https?:\/\//i.test(coverImage)) return coverImage;
  return `https://www.hashspring.com${coverImage.startsWith('/') ? coverImage : `/${coverImage}`}`;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function stripTags(html: string): string {
  return decodeBasicEntities(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

function normalizeText(text: string): string {
  return decodeBasicEntities(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function peelLeadingParagraph(html: string, match: (text: string) => boolean): string {
  const found = html.match(/^<p\b[^>]*>([\s\S]*?)<\/p>\s*/i);
  if (!found) return html;
  return match(stripTags(found[1])) ? html.slice(found[0].length) : html;
}

export function stripDuplicateArticleLead(
  html: string,
  options: { author?: string; excerpt?: string },
): string {
  let next = (html || '').trim();
  const author = normalizeText(displayAuthorName(options.author || '') || options.author || '');
  const excerpt = normalizeText(options.excerpt || '');

  if (author) {
    next = peelLeadingParagraph(next, (text) => text === author || displayAuthorName(text) === author);
  }
  if (excerpt) {
    next = peelLeadingParagraph(next, (text) => text === excerpt);
  }

  return next.trim();
}

function figureHtml(slug: string, locale: Locale): string {
  const figure = BODY_FIGURES[slug];
  if (!figure) return '';
  const lang = locale === 'en' || locale === 'fil' ? locale : 'zh';
  return (
    `<figure class="article-figure">` +
    `<img src="${figure.src}" alt="${escapeHtml(figure.alt[lang])}" width="1200" height="680" />` +
    `<figcaption>${escapeHtml(figure.caption[lang])}</figcaption>` +
    `</figure>`
  );
}

function insertFigure(html: string, figure: string): string {
  if (!figure || html.includes('article-figure') || html.includes('/figures/atlas-bitcoin-price-levels.svg')) {
    return html;
  }

  const paragraphs = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
  const firstNumbers = paragraphs.find((paragraph) => stripTags(paragraph).includes('46,800'));
  if (firstNumbers) {
    return html.replace(firstNumbers, `${firstNumbers}${figure}`);
  }

  const quoteParagraph = paragraphs.find((paragraph) => stripTags(paragraph).includes('48,188'));
  if (quoteParagraph) {
    return html.replace(quoteParagraph, `${quoteParagraph}${figure}`);
  }

  return html;
}

function paragraphsFromPlainText(text: string): string {
  return (text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

export function linkMarketMentions(html: string, locale: Locale): string {
  const href = `/${locale}/market`;
  if (!html) return html;
  return html
    .replace(/HashSpring\s*<a\b[^>]*>\s*行情\s*<\/a>/g, `HashSpring <a href="${href}">行情</a>`)
    .replace(/HashSpring\s+行情/g, `HashSpring <a href="${href}">行情</a>`);
}

// Markdown tables stored as "<p>| a | b |<br>| --- | ---: |<br>| 1 | 2 |</p>" were shown
// as raw pipe and dash text. Convert only those paragraphs into real HTML tables.
function splitMarkdownRow(line: string): string[] {
  let row = line.trim();
  if (row.startsWith('|')) row = row.slice(1);
  if (row.endsWith('|')) row = row.slice(0, -1);
  return row.split('|').map((cell) => cell.trim());
}

function isMarkdownSeparatorRow(line: string): boolean {
  const cells = splitMarkdownRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function markdownTableFromParagraph(inner: string): string | null {
  if (!/<br\s*\/?>/i.test(inner)) return null;
  const lines = inner
    .split(/<br\s*\/?>/i)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;
  if (!lines[0].startsWith('|') || !isMarkdownSeparatorRow(lines[1])) return null;
  if (!lines.slice(2).every((line) => line.startsWith('|'))) return null;

  const header = splitMarkdownRow(lines[0]);
  const aligns = splitMarkdownRow(lines[1]).map((cell) =>
    cell.startsWith(':') && cell.endsWith(':') ? 'center' : cell.endsWith(':') ? 'right' : '',
  );
  const style = (index: number) => (aligns[index] ? ` style="text-align:${aligns[index]}"` : '');

  const head = `<thead><tr>${header.map((cell, i) => `<th${style(i)}>${cell}</th>`).join('')}</tr></thead>`;
  const body = lines
    .slice(2)
    .map((line) => {
      const cells = splitMarkdownRow(line);
      return `<tr>${cells.map((cell, i) => `<td${style(i)}>${cell}</td>`).join('')}</tr>`;
    })
    .join('');
  return `<table class="article-table">${head}<tbody>${body}</tbody></table>`;
}

export function renderMarkdownTables(html: string): string {
  if (!html || !html.includes('|')) return html;
  return html.replace(/<p\b[^>]*>([\s\S]*?)<\/p>/gi, (full, inner: string) => markdownTableFromParagraph(inner) ?? full);
}

export function prepareArticleBodyHtml(options: {
  slug: string;
  locale: Locale;
  author?: string;
  excerpt?: string;
  contentHtml?: string;
  content?: string;
  translatedContent?: string;
  isAiTranslated?: boolean;
}): string {
  const sourceHtml = options.isAiTranslated
    ? paragraphsFromPlainText(stripContributorPrefixFromText(options.translatedContent || options.content || ''))
    : options.contentHtml
      ? stripContributorPrefixFromHtml(options.contentHtml)
      : paragraphsFromPlainText(stripContributorPrefixFromText(options.content || ''));

  const cleaned = stripDuplicateArticleLead(sourceHtml, {
    author: displayAuthorName(options.author || '') || options.author,
    excerpt: options.excerpt,
  });

  const linked = linkMarketMentions(cleaned, options.locale);
  const tabled = renderMarkdownTables(linked);
  return insertFigure(tabled, figureHtml(options.slug, options.locale));
}

export function articleTopicLabel(title: string, locale: Locale): string {
  const text = title || '';
  if (/比特币|Bitcoin|BTC/i.test(text)) return locale === 'zh' ? '比特币' : 'Bitcoin';
  if (/以太坊|Ethereum|ETH/i.test(text)) return locale === 'zh' ? '以太坊' : 'Ethereum';
  if (/PCE|CPI|通胀|inflation/i.test(text)) return locale === 'zh' ? '宏观' : 'Macro';
  return locale === 'zh' ? '市场' : 'Markets';
}
