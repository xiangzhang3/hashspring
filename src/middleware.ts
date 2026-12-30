import { preferred, isPreview } from '@/lib/regions';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { analysisExists, probeAnalysisStore } from '@/lib/server/articles';
import { authorAliasTarget } from '@/lib/authors';
import { fetchAuthorBySlug } from '@/lib/server/authors';
import { probeFlashBySlug } from '@/lib/server/flash-content';
import { unavailableResponse } from '@/lib/server/unavailable';

const VALID_LOCALES = ['en', 'zh', 'fil'];
const DEFAULT_LOCALE = 'en';
const NOT_FOUND_SEGMENT = '__hashspring_not_found__';
const CANONICAL_HOST = 'www.hashspring.com';
const KNOWN_ROOT_FILES = new Set([
  'robots.txt',
  'llms.txt',
  'hashspring2026indexnow.txt',
  'sitemap.xml',
  'news-sitemap.xml',
  'manifest.json',
  'favicon.ico',
]);
const ROOT_FILE_PATH = /^\/[^/]+\.(?:txt|xml|json|js|css|map|woff2?)$/i;

// The edge probe cannot see the server's cached article. On transport failure
// let the reader try it before returning a 503. Flight must never receive HTML.
function recoverAnalysis(request: NextRequest, locale: string, id?: string) {
  const url = request.nextUrl.clone();
  url.pathname = '/api/analysis-reader';
  url.search = '';
  url.searchParams.set('locale', locale);
  if (id) url.searchParams.set('id', id);
  else url.searchParams.set('page', request.nextUrl.searchParams.get('page') || '1');
  const headers = new Headers(request.headers);
  headers.set('x-hs-reader-probe', '1');
  return NextResponse.rewrite(url, { request: { headers } });
}

function requestHost(request: NextRequest): string {
  return (request.headers.get('host') || request.nextUrl.host || '').split(':')[0].toLowerCase();
}

function requestProto(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0].trim().toLowerCase();
  return request.nextUrl.protocol.replace(':', '').toLowerCase();
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = requestHost(request);
  const proto = requestProto(request);

  // Canonical host: send apex and HTTP to https://www.hashspring.com in one hop.
  // 308 keeps the method and is a permanent signal for crawlers.
  if (hostname === 'hashspring.com' || hostname === CANONICAL_HOST) {
    if (hostname !== CANONICAL_HOST || proto === 'http') {
      const url = request.nextUrl.clone();
      url.protocol = 'https:';
      url.host = CANONICAL_HOST;
      url.port = '';
      return NextResponse.redirect(url, 308);
    }
  }

  // Legacy feed aliases without a locale → English feed (these used to fall through to a 500).
  if (pathname === '/rss.xml' || pathname === '/feed.xml') {
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}/feed.xml`, request.url), 301);
  }

  // Only enable on test deployments until editorial translations are ready.
  if (process.env.HS_LANGUAGE_PREVIEW === '1') {
    if (pathname.startsWith('/language-preview/')) {
      const response = NextResponse.next();
      response.headers.set('X-Robots-Tag', 'noindex');
      return response;
    }
    if (pathname === '/') {
      const code = preferred(request.headers.get('x-vercel-ip-country') || '',
        request.headers.get('accept-language') || '', request.cookies.get('hs-lang')?.value || '');
      const url = request.nextUrl.clone();
      url.pathname = '/' + code;
      const response = NextResponse.redirect(url, 307);
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    }
    const code = pathname.split('/')[1];
    if (isPreview(code) && pathname === '/' + code) {
      const url = request.nextUrl.clone();
      url.pathname = '/language-preview/' + code;
      const response = NextResponse.rewrite(url);
      response.headers.set('X-Robots-Tag', 'noindex');
      return response;
    }
  }

  // Root path → default locale
  if (pathname === '/') {
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}`, request.url), 301);
  }

  const firstSegment = pathname.split('/')[1];
  const skipPrefixes = ['_next', 'api', 'admin', 's', 'sitemap', 'robots.txt', 'llms.txt', 'favicon.ico', 'hashspring2026indexnow.txt'];
  const isStaticFile = /\.(svg|png|jpg|jpeg|gif|webp|ico|xml|txt|json|js|css|woff2?)$/.test(pathname);

  // Unknown root files used to fall through to /[locale] and crash with 500.
  if (ROOT_FILE_PATH.test(pathname) && !KNOWN_ROOT_FILES.has(firstSegment)) {
    return new NextResponse('Not Found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
  }

  if (
    !VALID_LOCALES.includes(firstSegment) &&
    !skipPrefixes.includes(firstSegment) &&
    !isStaticFile
  ) {
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}${pathname}`, request.url), 301);
  }

  const authorMatch = pathname.match(/^\/(en|zh|fil)\/author\/([^/]+)$/);
  if (authorMatch && authorMatch[2] !== NOT_FOUND_SEGMENT) {
    const locale = authorMatch[1];
    const lookup = await fetchAuthorBySlug(authorMatch[2]);
    if (lookup.status === 'missing') {
      return NextResponse.rewrite(new URL(`/${locale}/${NOT_FOUND_SEGMENT}`, request.url));
    }
    if (lookup.status === 'unavailable') {
      return unavailableResponse('analysis');
    }
    const target = authorAliasTarget(authorMatch[2]);
    if (target && target === lookup.author.slug) {
      const canonical = request.nextUrl.clone();
      canonical.pathname = '/' + locale + '/author/' + encodeURIComponent(target);
      return NextResponse.redirect(canonical, 308);
    }
  }

  const analysisListMatch = pathname.match(/^\/(en|zh|fil)\/analysis\/?$/);
  if (analysisListMatch) {
    const store = await probeAnalysisStore();
    if (store === 'unavailable') {
      return recoverAnalysis(request, analysisListMatch[1]);
    }
  }

  const detailMatch = pathname.match(/^\/(en|zh|fil)\/(flash|analysis)\/([^/]+)$/);
  if (detailMatch && detailMatch[3] !== NOT_FOUND_SEGMENT) {
    const locale = detailMatch[1];
    const kind = detailMatch[2];
    const id = detailMatch[3];
    // Flash lookup resolves archived aliases and source summaries before a 404.
    // Rewrite missing IDs here so loading.tsx cannot stream a 200 soft 404.
    if (kind === 'flash') {
      // A trailing sentence mark copied with a story URL is not part of a slug.
      const clean = id.replace(/(?:\.|%2e|%e3%80%82|。)+$/i, '');
      if (id !== clean && /^[a-z0-9_-]+-[a-z0-9]{4,10}$/i.test(clean)) {
        const canonical = request.nextUrl.clone();
        canonical.pathname = '/' + locale + '/flash/' + clean;
        return NextResponse.redirect(canonical, 308);
      }
      const status = await probeFlashBySlug(id, locale);
      if (status === 'missing') {
        return NextResponse.rewrite(new URL(`/${locale}/${NOT_FOUND_SEGMENT}`, request.url));
      }
      return NextResponse.next();
    }
    const exists = await analysisExists(id);
    if (exists === 'no') {
      return NextResponse.rewrite(new URL(`/${locale}/${NOT_FOUND_SEGMENT}`, request.url));
    }
    if (exists === 'unknown') {
      return recoverAnalysis(request, locale, id);
    }
    // Pass the successful check to the server component, not to the browser.
    const headers = new Headers(request.headers);
    headers.set('x-hs-analysis-checked', '1');
    return NextResponse.next({ request: { headers } });
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|(?:en|zh|fil)/analysis(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    // Next 14 strips Flight headers before middleware runs. Match them here,
    // so in-app requests and prefetches go straight to the published page.
    {
      source: '/(en|zh|fil)/analysis/:path*',
      missing: [{ type: 'header', key: 'rsc', value: '1' }],
    },
    // A client-supplied internal flag must also go through the check.
    {
      source: '/(en|zh|fil)/analysis/:path*',
      has: [{ type: 'header', key: 'x-hs-analysis-checked' }],
    },
  ],
};
