import { NextResponse } from 'next/server';

export async function GET() {
  const body = `User-agent: *
Allow: /

# Sitemaps (canonical www domain only)
Sitemap: https://www.hashspring.com/sitemap.xml
Sitemap: https://www.hashspring.com/news-sitemap.xml
Sitemap: https://www.hashspring.com/sitemap-archive/index.xml
Sitemap: https://www.hashspring.com/sections-sitemap.xml

# Non-www is redirected to www via middleware — no separate sitemap needed
# Host directive for clarity
Host: https://www.hashspring.com

# Disallow API routes, admin, and short-link redirects.
# Do not block /_next/ — crawlers need JS/CSS to render pages.
Disallow: /api/
Disallow: /admin/
Disallow: /s/

# Crawl-delay for polite crawling
Crawl-delay: 1
`;

  return new NextResponse(body, {
    headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=86400' },
  });
}
