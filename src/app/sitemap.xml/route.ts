import { NextResponse } from 'next/server';
import { buildMainSitemapPages } from '@/lib/server/main-sitemap';
import { unavailableResponse } from '@/lib/server/unavailable';
import { escapeXml } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const built = await buildMainSitemapPages();
  if (built.unavailable) {
    // Publishing a sitemap that silently drops every analysis URL can cause
    // crawlers to treat those pages as gone. Ask them to retry instead.
    return unavailableResponse('sitemap');
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${built.pages.map((p) => `  <url>
    <loc>${escapeXml(p.url)}</loc>
    ${p.lastmod ? '<lastmod>'+p.lastmod+'</lastmod>' : ''}
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`).join('\n')}
</urlset>`;

  const hasAnalysis = built.pages.some((page) => page.url.includes('/analysis/'));
  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': hasAnalysis
        ? 'public, max-age=600, s-maxage=600'
        : 'no-store',
    },
  });
}
