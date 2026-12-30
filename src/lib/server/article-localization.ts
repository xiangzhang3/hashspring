import {
  ENGLISH_PENDING_TITLE,
  englishExcerptFromBody,
  hasStoredEnglishBody,
  isEnglishSourceArticle,
  localizeTags,
  publicExcerptForLocale,
  publicTitleForLocale,
  storedEnglishBody,
  storedEnglishHtml,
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
};

function withLocalizedTags<T extends LocalizableArticle>(article: T, locale: Locale): T {
  if (!article.tags) return article;
  return { ...article, tags: localizeTags(article.tags, locale) };
}

function localizeListArticle<T extends LocalizableArticle>(article: T, locale: Locale): T {
  if (locale === 'zh') return withPublicArticleDisplay(article);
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

function localizeEnglishDetail<T extends LocalizableArticle>(article: T): LocalizedArticleDetail<T> {
  const tagged = withLocalizedTags(article, 'en');

  if (isEnglishSourceArticle(article)) {
    return withPublicArticleDisplay({
      ...tagged,
      title: publicTitleForLocale(article, 'en'),
      excerpt: publicExcerptForLocale(article, 'en') || usablePublicText(article.excerpt, 'en'),
    });
  }

  if (hasStoredEnglishBody(article)) {
    const content = storedEnglishBody(article);
    return withPublicArticleDisplay({
      ...tagged,
      title: publicTitleForLocale(article, 'en'),
      excerpt:
        usablePublicText(article.excerpt_en, 'en') ||
        englishExcerptFromBody(content, usablePublicText(article.excerpt, 'en')),
      content,
      content_html: storedEnglishHtml(article),
    });
  }

  return withPublicArticleDisplay({
    ...tagged,
    title: usablePublicText(article.title_en, 'en') || ENGLISH_PENDING_TITLE,
    excerpt: usablePublicText(article.excerpt_en, 'en'),
    content: '',
    content_html: '',
    englishPending: true,
  });
}

function localizeFilipinoDetail<T extends LocalizableArticle>(article: T): LocalizedArticleDetail<T> {
  const tagged = withLocalizedTags(article, 'fil');
  const title = publicTitleForLocale(article, 'fil');
  const excerpt = publicExcerptForLocale(article, 'fil');

  if (isEnglishSourceArticle(article)) {
    return withPublicArticleDisplay({
      ...tagged,
      title,
      excerpt: excerpt || usablePublicText(article.excerpt, 'fil'),
      content: article.content_fil || article.content_en || article.content,
      content_html: article.content_html_fil || article.content_html_en || article.content_html,
    });
  }

  const filBody = (article.content_fil || '').trim();
  const filHtml = (article.content_html_fil || '').trim();
  if (filBody || filHtml || hasStoredEnglishBody(article)) {
    const content = filBody || storedEnglishBody(article);
    return withPublicArticleDisplay({
      ...tagged,
      title,
      excerpt: excerpt || englishExcerptFromBody(content),
      content,
      content_html: filHtml || storedEnglishHtml(article),
    });
  }

  return withPublicArticleDisplay({
    ...tagged,
    title: usablePublicText(article.title_fil, 'fil') || usablePublicText(article.title_en, 'fil') || ENGLISH_PENDING_TITLE,
    excerpt: usablePublicText(article.excerpt_fil, 'fil') || usablePublicText(article.excerpt_en, 'fil'),
    content: '',
    content_html: '',
    englishPending: true,
  });
}

export async function localizeArticleDetail<T extends LocalizableArticle>(
  article: T,
  locale: Locale,
): Promise<LocalizedArticleDetail<T>> {
  if (locale === 'en') return localizeEnglishDetail(article);
  if (locale === 'fil') return localizeFilipinoDetail(article);
  return withPublicArticleDisplay(article);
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
