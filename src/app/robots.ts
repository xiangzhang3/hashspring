import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Main crawlers — allow everything except API and admin
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/admin/', '/s/'],
      },
      // Google News bot — full access for news indexing
      {
        userAgent: 'Googlebot-News',
        allow: '/',
      },
      // Google main bot — explicit allow for key sections
      {
        userAgent: 'Googlebot',
        allow: ['/', '/en/', '/zh/', '/fil/', '/en/flash/', '/zh/flash/', '/fil/flash/', '/en/flashnews', '/zh/flashnews', '/fil/flashnews', '/en/market', '/zh/market', '/fil/market', '/en/analysis', '/zh/analysis', '/fil/analysis'],
        disallow: ['/api/', '/admin/'],
      },
      // Bing
      {
        userAgent: 'Bingbot',
        allow: '/',
        disallow: ['/api/', '/admin/'],
      },
      // Baidu — important for Chinese SEO
      {
        userAgent: 'Baiduspider',
        allow: '/',
        disallow: ['/api/', '/admin/'],
      },
      // Block AI training bots (protect original content)
      {
        userAgent: 'GPTBot',
        disallow: '/',
      },
      {
        userAgent: 'CCBot',
        disallow: '/',
      },
    ],
    sitemap: [
      'https://www.hashspring.com/sitemap.xml',
      'https://www.hashspring.com/news-sitemap.xml',
      'https://www.hashspring.com/sitemap-archive/index.xml',
      'https://www.hashspring.com/sections-sitemap.xml',
    ],
  };
}
