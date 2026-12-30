import { articleEditions, chineseBody, readableBody } from '@/lib/article-editions';
import {
  ENGLISH_PENDING_TITLE,
  englishExcerptFromBody,
  hasChinese,
  stripHtml,
  localizeTags,
  publicExcerptForLocale,
  publicTitleForLocale,
  usablePublicText,
  type EnglishArticleFields,
} from '@/lib/article-english';
import { withPublicArticleDisplay } from '@/lib/authors';
import type { Locale } from '@/lib/i18n';

export interface LocalizableArticle extends EnglishArticleFields {
  title: string;
  excerpt: string;
  title_fil?: string;
  excerpt_fil?: string;
  content_fil?: string;
  content_html_fil?: string;
  source?: string;
  tags?: string[] | null;
}

export type LocalizedArticleDetail<T extends LocalizableArticle> = T & {
  translatedContent?: string;
  isAiTranslated?: boolean;
  englishPending?: boolean;
  contentLocale?: Locale;
  editions: Locale[];
};

function withLocalizedTags<T extends LocalizableArticle>(article: T, locale: Locale): T {
  if (!article.tags) return article;
  return { ...article, tags: localizeTags(article.tags, locale) };
}

function localizeListArticle<T extends LocalizableArticle>(article: T, locale: Locale): T {
  if (locale === 'zh') {
    if (article.title && !hasChinese(article.title) && !hasChinese(article.excerpt)) {
      return withPublicArticleDisplay({ ...article, title: '【英文原文】' + article.title });
    }
    return withPublicArticleDisplay(article);
  }
  return withPublicArticleDisplay(
    withLocalizedTags(
      {
        ...article,
        title: publicTitleForLocale(article, locale),
        excerpt: publicExcerptForLocale(article, locale),
      },
      locale,
    ),
  );
}

export async function localizeArticleList<T extends LocalizableArticle>(
  articles: T[],
  locale: Locale,
): Promise<T[]> {
  if (articles.length === 0) return [];
  return articles.map((article) => localizeListArticle(article, locale));
}

export async function localizeArticleDetail<T extends LocalizableArticle>(
  article: T,
  locale: Locale,
): Promise<LocalizedArticleDetail<T>> {
  const editions = articleEditions(article);
  const contentLocale = editions.includes(locale) ? locale : editions.includes('en') ? 'en' : undefined;
  const tagged = withLocalizedTags(article, locale);

  if (contentLocale === 'zh') {
    return withPublicArticleDisplay({ ...article, editions, contentLocale });
  }
  if (contentLocale === 'fil') {
    const content = readableBody(article.content_fil, article.content_html_fil);
    return withPublicArticleDisplay({
      ...tagged, editions, contentLocale,
      title: article.title_fil!.trim(),
      excerpt: usablePublicText(article.excerpt_fil, 'fil') || englishExcerptFromBody(content),
      content,
      // Never let an English HTML fallback override valid plain-text Filipino copy.
      content_html: stripHtml(article.content_html_fil || '') ? article.content_html_fil : '',
    });
  }
  if (contentLocale === 'en') {
    const source = readableBody(article.content, article.content_html);
    const original = !!usablePublicText(article.title, 'en') && !!source && !chineseBody(source);
    const html = original ? article.content_html : article.content_html_en;
    const content = original ? source : readableBody(article.content_en, html);
    return withPublicArticleDisplay({
      ...tagged, editions, contentLocale,
      title: (original ? article.title : article.title_en)!.trim(),
      excerpt: usablePublicText(original ? article.excerpt : article.excerpt_en, 'en') ||
        englishExcerptFromBody(content),
      content,
      content_html: stripHtml(html || '') ? html : '',
    });
  }
  // Keep excerpt-only archive entries readable in both the page and recovery reader.
  // They are not full translations and are not included in the list of editions.
  if (!readableBody(article.content, article.content_html) &&
      usablePublicText(article.title, 'en') && usablePublicText(article.excerpt, 'en')) {
    return withPublicArticleDisplay({ ...tagged, editions, contentLocale: 'en' as const });
  }
  // Preserve the source on a partial import, without presenting it as a ready edition.
  if (locale === 'zh') return withPublicArticleDisplay({ ...article, editions });
  return withPublicArticleDisplay({
    ...tagged, editions,
    title: locale === 'fil' ? usablePublicText(article.title_fil, 'fil') || 'Inihahanda ang salin'
      : usablePublicText(article.title_en, 'en') || ENGLISH_PENDING_TITLE,
    excerpt: locale === 'fil' ? usablePublicText(article.excerpt_fil, 'fil') : usablePublicText(article.excerpt_en, 'en'),
    content: '', content_html: '', englishPending: true,
  });
}

export const archiveLabels = {
  en: ['Archived summary', 'Read the original article'],
  zh: ['存檔摘要', '閱讀原文'],
  fil: ['Buod mula sa archive', 'Basahin ang orihinal na artikulo'],
};

export function publicSource(value: string) {
  try {
    const url = new URL(value);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) {
      return url.href;
    }
  } catch { /* A malformed source must not prevent reading the summary. */ }
  return undefined;
}
