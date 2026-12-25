import { translateBatch } from '@/lib/api/translate';
import {
  englishExcerptFromBody,
  hasChinese,
  hasStoredEnglishBody,
  isEnglishSourceArticle,
  storedEnglishBody,
  storedEnglishHtml,
  stripHtml,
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
}

export type LocalizedArticleDetail<T extends LocalizableArticle> = T & {
  translatedContent?: string;
  isAiTranslated?: boolean;
  englishPending?: boolean;
};

function applyStoredEnglishList<T extends LocalizableArticle>(article: T): T {
  if (isEnglishSourceArticle(article)) return article;
  if (!article.title_en && !article.excerpt_en) return article;
  return {
    ...article,
    title: article.title_en || article.title,
    excerpt: article.excerpt_en || article.excerpt,
  };
}

function needsEnglishListTranslation(article: LocalizableArticle, locale: Locale): boolean {
  if (locale !== 'en') return false;
  if (isEnglishSourceArticle(article)) return false;
  if (article.title_en) return false;
  return hasChinese(article.title) || hasChinese(article.excerpt) || hasChinese(article.content) || hasChinese(article.content_html);
}

export async function localizeArticleList<T extends LocalizableArticle>(
  articles: T[],
  locale: Locale,
): Promise<T[]> {
  if (locale === 'zh' || articles.length === 0) return articles.map((article) => withPublicArticleDisplay(article));

  if (locale === 'fil') {
    return articles.map((article) => withPublicArticleDisplay({
      ...article,
      title: article.title_fil || article.title_en || article.title,
      excerpt: article.excerpt_fil || article.excerpt_en || article.excerpt,
    }));
  }

  const prepared = articles.map((article) => applyStoredEnglishList(article));
  const indexesToTranslate = prepared
    .map((article, index) => ({ article, index }))
    .filter(({ article }) => needsEnglishListTranslation(article, locale));

  if (indexesToTranslate.length === 0) return prepared.map((article) => withPublicArticleDisplay(article));

  try {
    const results = await translateBatch(
      indexesToTranslate.map(({ article }) => ({
        title: article.title || '',
        content: article.excerpt || article.content || stripHtml(article.content_html || ''),
      })),
      'en',
    );

    const localized = [...prepared];
    indexesToTranslate.forEach(({ index }, batchIndex) => {
      const translated = results.translations[batchIndex];
      if (!translated) return;
      localized[index] = {
        ...localized[index],
        title: localized[index].title_en || translated.translatedTitle || localized[index].title,
        excerpt: localized[index].excerpt_en || translated.translatedContent || localized[index].excerpt,
      };
    });

    return localized.map((article) => withPublicArticleDisplay(article));
  } catch {
    return prepared.map((article) => withPublicArticleDisplay(article));
  }
}

function localizeEnglishDetail<T extends LocalizableArticle>(article: T): LocalizedArticleDetail<T> {
  if (isEnglishSourceArticle(article)) {
    return withPublicArticleDisplay(article);
  }

  if (hasStoredEnglishBody(article)) {
    const content = storedEnglishBody(article);
    return withPublicArticleDisplay({
      ...article,
      title: article.title_en || article.title,
      excerpt: article.excerpt_en || englishExcerptFromBody(content, article.excerpt),
      content,
      content_html: storedEnglishHtml(article),
    });
  }

  return withPublicArticleDisplay({
    ...article,
    title: article.title_en && !hasChinese(article.title_en) ? article.title_en : 'English translation pending',
    excerpt: article.excerpt_en && !hasChinese(article.excerpt_en) ? article.excerpt_en : '',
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

  if (
    locale === 'fil' &&
    (article.title_fil || article.excerpt_fil || article.content_fil || article.content_html_fil)
  ) {
    return withPublicArticleDisplay({
      ...article,
      title: article.title_fil || article.title_en || article.title,
      excerpt: article.excerpt_fil || article.excerpt_en || article.excerpt,
      content: article.content_fil || article.content_en || article.content,
      content_html: article.content_html_fil || article.content_html_en || article.content_html,
    });
  }

  return withPublicArticleDisplay(article);
}
