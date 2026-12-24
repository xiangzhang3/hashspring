import { SITE_LOCALES, SITE_URL, escapeXml } from '@/lib/seo';
import { sections } from '@/lib/sections';

// No database calls or request-time lastmod. This must be available even
// when the full archive returns Retry-After.
export function GET() {
  const entries = SITE_LOCALES.flatMap(locale => Object.keys(sections).map(path =>
    `  <url><loc>${escapeXml(SITE_URL + '/' + locale + path)}</loc></url>`
  ));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
