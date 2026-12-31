import { socialImage, X_ACCOUNT } from '@/lib/share-card';
import { NextRequest, NextResponse } from 'next/server';
import { stripHtml } from '@/lib/article-english';
import { displayAuthorName } from '@/lib/authors';
import { analysisDetailPath, escapeXml, SITE_URL, SITE_LOCALES, type SiteLocale } from '@/lib/seo';
import { archiveLabels, publicSource, localizeArticleDetail, localizeArticleList } from '@/lib/server/article-localization';
import { fetchAnalysisList, readVerifiedArticle } from '@/lib/server/articles';
import { fetchFlashBySlug } from '@/lib/server/flash-content';
import { unavailableResponse } from '@/lib/server/unavailable';

// Reuse the page's published-only fetches (including their Next data cache).
// Never cache the recovery response, or depend on app layouts, widgets or JS.
// Run the article read near the Supabase primary (ap-southeast-2).
export const preferredRegion = 'syd1';
export const dynamic = 'force-dynamic';

const labels = {
  en: { analysis: 'Analysis', full: 'Open full page', original: 'Read the original in Chinese' },
  zh: { analysis: '分析', full: '開啟完整頁面', original: '閱讀中文原文' },
  fil: { analysis: 'Pagsusuri', full: 'Buksan ang buong pahina', original: 'Basahin ang orihinal sa Chinese' },
};

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

function missing() {
  return new NextResponse('Not Found', { status: 404, headers: { ...headers, 'X-Robots-Tag': 'noindex' } });
}

function readerPage(locale: SiteLocale, path: string, title: string, html: string, pending = false) {
  const t = labels[locale];
  const flash = path.startsWith('/' + locale + '/flash/');
  const section = flash ? (locale === 'zh' ? '快訊' : 'Flash News') : t.analysis;
  const image = escapeXml(socialImage(flash ? 'flash' : 'analysis', locale, title));
  return new NextResponse(`<!doctype html><html lang="${locale}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeXml(title)} | HashSpring</title><link rel="canonical" href="${escapeXml(SITE_URL + path)}">
${pending ? '<meta name="robots" content="noindex, follow">' : ''}
<meta property="og:site_name" content="HashSpring"><meta property="og:title" content="${escapeXml(title)}">
<meta property="og:url" content="${escapeXml(SITE_URL + path)}"><meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="${X_ACCOUNT}">
<meta name="twitter:title" content="${escapeXml(title)}"><meta name="twitter:image" content="${image}">
<style>body{max-width:43rem;margin:auto;padding:1.5rem;color:#182137;font:18px/1.8 system-ui;overflow-wrap:anywhere}
a{color:#1355b9}h1{font-size:1.8rem;line-height:1.3}.article-body{white-space:pre-wrap}li{margin-bottom:1rem}</style></head>
<body><nav><a href="/${locale}">HashSpring</a> / <a href="/${locale}/${flash ? 'flashnews' : 'analysis'}">${section}</a></nav>
<main><h1>${escapeXml(title)}</h1>${html}</main><p><a href="${escapeXml(path)}">${t.full}</a></p></body></html>`, {
    headers: {
      ...headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      'X-HashSpring-Reader': '1',
    },
  });
}

export async function GET(request: NextRequest) {
  const response = await readContent(request);
  // Separate client-reported failures from the middleware's database fallback.
  const q = request.nextUrl.searchParams;
  const reason = q.get('recovery');
  const fromProbe = request.headers.get('x-hs-reader-probe') === '1';
  if (fromProbe || (reason && ['server', 'dom', 'chunk', 'network', 'render'].includes(reason))) {
    console.warn('[reader-recovery]', JSON.stringify({
      reason: fromProbe ? 'database-probe' : reason,
      kind: q.get('kind') === 'flash' ? 'flash' : 'analysis',
      locale: SITE_LOCALES.includes(q.get('locale') as SiteLocale) ? q.get('locale') : 'unknown',
      slug: (q.get('id') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(-100),
      translated: q.get('translated') === '1',
      digest: /^\d{1,16}$/.test(q.get('digest') || '') ? q.get('digest') : undefined,
      status: response.status,
    }));
  }
  return response;
}

async function readContent(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const locale = query.get('locale') as SiteLocale;
  if (!SITE_LOCALES.includes(locale)) return missing();
  const id = query.get('id');
  try {
    if (query.get('kind') === 'flash') {
      if (!id || !/^[a-zA-Z0-9_-]{1,200}$/.test(id)) return missing();
      const result = await fetchFlashBySlug(id, locale);
      if (result.status === 'missing') return missing();
      if (result.status !== 'ok') return unavailableResponse('flash');
      const item = result.item;
      const body = [item.body || item.description, item.analysis, item.comment]
        .filter(part => typeof part === 'string' && part.trim()).join('\n\n');
      if (!body || !item.title) return unavailableResponse('flash');
      const author = item.source || 'HashSpring';
      if (query.get('format') === 'json') {
        return NextResponse.json({ title: item.title, author, body, pending: false }, {
          headers: { ...headers, 'X-Robots-Tag': 'noindex' },
        });
      }
      return readerPage(locale, '/' + locale + '/flash/' + encodeURIComponent(item.id), item.title,
        `<article><p>${escapeXml(author)}</p><div class="article-body">${escapeXml(body)}</div></article>`);
    }
    if (id === null) {
      const page = Math.max(1, parseInt(query.get('page') || '1', 10) || 1);
      if (!Number.isSafeInteger(page)) return missing();
      const result = await fetchAnalysisList(30, (page - 1) * 30);
      if (result.unavailable || !result.articles.length) return unavailableResponse('analysis');
      const rows = await localizeArticleList(result.articles, locale);
      const list = rows.map(row =>
        `<li><a href="${escapeXml(analysisDetailPath(locale, row.slug))}">${escapeXml(row.title)}</a></li>`
      ).join('');
      const path = `/${locale}/analysis` + (page > 1 ? '?page=' + page : '');
      return readerPage(locale, path, labels[locale].analysis, `<ul>${list}</ul>`);
    }

    if (!id || id.length > 1024 || id.includes('/')) return missing();
    const result = await readVerifiedArticle(id);
    if (result.status === 'missing') return missing();
    if (result.status !== 'ok') return unavailableResponse('analysis');
    const article = await localizeArticleDetail(result.article, locale);
    const fullText = (article.content || '').trim() || stripHtml(article.content_html || '').trim();
    const author = displayAuthorName(article.author);
    const pending = !!article.englishPending;
    // Some older syndicated entries were published as excerpts only. Use the
    // localized excerpt, never a draft, an untranslated body or a new summary.
    const summary = !fullText && !pending ? stripHtml(article.excerpt || '').trim() : '';
    const sourceUrl = summary ? publicSource(article.source_url) : undefined;
    const [label, sourceLabel] = archiveLabels[locale];
    const body = summary ? label + '\n\n' + summary : fullText;
    if (!article.title || (!body && !pending)) return unavailableResponse('analysis');

    if (query.get('format') === 'json') {
      return NextResponse.json({ title: article.title, author, body, pending, sourceUrl }, {
        headers: { ...headers, 'X-Robots-Tag': 'noindex' },
      });
    }
    const text = pending
      ? `<a href="${escapeXml(analysisDetailPath('zh', article.slug))}">${labels[locale].original}</a>`
      : `<div class="article-body">${escapeXml(body)}</div>`;
    const source = sourceUrl ? `<p><a rel="noopener noreferrer" href="${escapeXml(sourceUrl)}">${sourceLabel}</a></p>` : '';
    return readerPage(locale, analysisDetailPath(locale, article.slug), article.title,
      `<article lang="${article.contentLocale || locale}"><p>${escapeXml(author)}</p>${text}${source}</article>`, pending);
  } catch {
    console.error('[analysis-reader] Failed to load published analysis', locale);
    return unavailableResponse('analysis');
  }
}
