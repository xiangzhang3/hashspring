const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');

function slugifyAscii(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function shortHash(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function authorSlug(name) {
  const normalized = (name || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  const contributing = normalized.replace(/^hashspring特约作者\s*/i, '');
  const source = contributing !== normalized && contributing ? contributing : normalized;
  return slugifyAscii(source) || `author-${shortHash(normalized)}`;
}

assert.equal(authorSlug('hashspring特约作者Atlas'), 'atlas');
assert.equal(authorSlug('Micah Zimmerman'), 'micah-zimmerman');
assert.equal(authorSlug('HashSpring Research'), 'hashspring-research');
assert.equal(authorSlug('鸵鸟区块链').startsWith('author-'), true);
console.log('PASS author slug helpers');

const articles = [
  {
    id: 93067,
    slug: 'bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas',
    title: '比特币跌回 47,000 美元，市场重新定价的是降温预期',
    title_en: 'Bitcoin falls back to 47,000 as the market reprices cooling expectations',
    excerpt: '观点：市场重新计价的是降温预期。',
    excerpt_en: 'The market is repricing cooling expectations.',
    content: 'hashspring特约作者Atlas\n\n观点正文。',
    content_html: '<p>hashspring特约作者Atlas</p><p>观点正文。</p>',
    cover_image: '',
    category: 'analysis',
    author: 'hashspring特约作者Atlas',
    tags: ['分析'],
    locale: 'zh',
    source: 'HashSpring',
    source_url: '',
    published_at: '2026-12-24T10:32:11.962Z',
    editorial_updated_at: null,
    read_time: 2,
    views: 12,
    char_count: 697,
    is_published: true,
  },
  {
    id: 93001,
    slug: 'atlas-earlier-market-note',
    title: 'Atlas earlier note',
    title_en: 'Atlas earlier note',
    excerpt: 'Earlier Atlas article.',
    excerpt_en: 'Earlier Atlas article.',
    content: 'Earlier Atlas article.',
    content_html: '<p>Earlier Atlas article.</p>',
    cover_image: '',
    category: 'analysis',
    author: 'hashspring特约作者Atlas',
    tags: ['分析'],
    locale: 'en',
    source: 'HashSpring',
    source_url: '',
    published_at: '2026-12-20T10:00:00.000Z',
    editorial_updated_at: null,
    read_time: 3,
    views: 5,
    char_count: 400,
    is_published: true,
  },
  {
    id: 93002,
    slug: 'atlas-draft-should-hide',
    title: 'Draft Atlas article',
    excerpt: 'Draft',
    content: 'Draft',
    content_html: '<p>Draft</p>',
    cover_image: '',
    category: 'analysis',
    author: 'hashspring特约作者Atlas',
    tags: [],
    locale: 'zh',
    source: 'HashSpring',
    published_at: '2026-12-25T10:00:00.000Z',
    read_time: 1,
    views: 99,
    char_count: 10,
    is_published: false,
  },
  {
    id: 88001,
    slug: 'micah-sample-article',
    title: 'Micah sample article',
    title_en: 'Micah sample article',
    excerpt: 'Sample',
    content: 'Sample',
    content_html: '<p>Sample</p>',
    cover_image: '',
    category: 'analysis',
    author: 'Micah Zimmerman',
    tags: ['btc'],
    locale: 'en',
    source: 'bitcoinmagazine',
    published_at: '2026-04-27T23:50:55.000Z',
    read_time: 3,
    views: 0,
    char_count: 3216,
    is_published: true,
  },
];

function parseEq(value) {
  if (!value) return '';
  const decoded = decodeURIComponent(String(value).replace(/\+/g, ' '));
  return decoded.startsWith('eq.') ? decoded.slice(3).replace(/^"|"$/g, '') : decoded;
}

function matchesAuthor(row, params) {
  const authorEq = params.get('author');
  if (authorEq) return row.author === parseEq(authorEq);
  const orValue = params.get('or');
  if (orValue) {
    const decoded = decodeURIComponent(orValue);
    const names = [...decoded.matchAll(/author\.eq\."([^"]+)"/g)].map((match) => match[1]);
    return names.includes(row.author);
  }
  return true;
}

const db = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'POST') {
    res.end('true');
    return;
  }

  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/rest/v1/articles')) {
    res.end('[]');
    return;
  }

  const params = url.searchParams;
  let rows = articles.filter((row) => {
    if (params.get('is_published') === 'eq.true' && !row.is_published) return false;
    if (params.get('category') === 'eq.analysis' && row.category !== 'analysis') return false;
    if (params.get('slug') && row.slug !== parseEq(params.get('slug'))) return false;
    if (params.get('id') && String(row.id) !== parseEq(params.get('id'))) return false;
    return matchesAuthor(row, params);
  });

  const order = params.get('order') || '';
  if (order.startsWith('published_at.desc')) {
    rows = rows.slice().sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));
  }

  const offset = parseInt(params.get('offset') || '0', 10) || 0;
  const limit = parseInt(params.get('limit') || String(rows.length), 10) || rows.length;
  res.end(JSON.stringify(rows.slice(offset, offset + limit)));
});

const host = 'http://127.0.0.1:34741';

db.listen(34742, '127.0.0.1', async () => {
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '34741', '-H', '127.0.0.1'], {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      SUPABASE_URL: 'http://127.0.0.1:34742',
      SUPABASE_SERVICE_KEY: 'local-fixture',
    },
    stdio: 'inherit',
  });

  try {
    for (let i = 0; i < 80; i += 1) {
      try {
        await fetch(host + '/robots.txt');
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    for (const locale of ['en', 'zh', 'fil']) {
      const page = await fetch(host + `/${locale}/author/atlas`);
      assert.equal(page.status, 200, locale + ' atlas status');
      const html = await page.text();
      assert(html.includes('hashspring特约作者Atlas'), locale + ' author name');
      assert(html.includes('bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas'), locale + ' newest article');
      assert(html.includes('atlas-earlier-market-note'), locale + ' older article');
      if (locale === 'en') {
        assert(html.includes('Bitcoin falls back to 47,000 as the market reprices cooling expectations'), 'en uses stored English title');
      }
      assert(!html.includes('atlas-draft-should-hide'), locale + ' hides drafts');
      assert(!html.includes('micah-sample-article'), locale + ' excludes other authors');
      if (locale === 'zh') {
        assert(html.includes('12') && html.includes('阅读'), locale + ' article views');
        assert(html.includes('总阅读') && html.includes('17'), locale + ' total reads');
      } else if (locale === 'fil') {
        assert(html.includes('12') && html.includes('basa'), locale + ' article views');
        assert(html.includes('Kabuuang basa') && html.includes('17'), locale + ' total reads');
      } else {
        assert(html.includes('12') && html.includes('views'), locale + ' article views');
        assert(html.includes('Total reads') && html.includes('17'), locale + ' total reads');
      }
      const newestIndex = html.indexOf('bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas');
      const olderIndex = html.indexOf('atlas-earlier-market-note');
      assert(newestIndex >= 0 && olderIndex > newestIndex, locale + ' newest first');
    }

    const article = await fetch(host + '/zh/analysis/bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas');
    assert.equal(article.status, 200);
    const articleHtml = await article.text();
    assert(articleHtml.includes('href="/zh/author/atlas"'), 'article byline links to author page');
    assert(articleHtml.includes('hashspring特约作者Atlas'), 'byline text unchanged');

    const missing = await fetch(host + '/zh/author/not-a-real-author', { redirect: 'manual' });
    assert.equal(missing.status, 404);

    const alias = await fetch(host + '/zh/author/' + encodeURIComponent('hashspring特约作者Atlas'), { redirect: 'manual' });
    assert([200, 301, 302, 307, 308].includes(alias.status), 'alias author URL resolves');
    if (alias.status === 200) {
      const aliasHtml = await alias.text();
      assert(aliasHtml.includes('hashspring特约作者Atlas'), 'alias page shows author');
      assert(aliasHtml.includes('/zh/author/atlas'), 'alias page canonicalizes to atlas');
    }

    console.log('PASS author pages, stats, locale coverage, and byline links');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    app.kill();
    db.close();
  }
});
