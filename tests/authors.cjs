const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const ts = require('typescript');
const fs = require('fs');

function loadAuthors() {
  const exports = {};
  const js = ts.transpileModule(fs.readFileSync('src/lib/authors.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function('exports', 'require', js)(exports, require);
  return exports;
}

const {
  authorAliasTarget,
  authorSlug,
  displayAuthorName,
  stripContributorPrefixFromLine,
  stripContributorPrefixFromText,
  stripContributorPrefixFromHtml,
  rewriteFirstPublishedFooterLine,
} = loadAuthors();

for (const [alias, name] of Object.entries({Atlas:'Ethan Tan', Nova:'Chloe Chan', Ryan:'Narin Chai', Iris:'Layla Noor', Leo:'Min-jun Kim'})) {
  assert.equal(displayAuthorName('hashspring特约作者' + alias), name);
  assert.equal(authorSlug(name), alias.toLowerCase());
  const path = name.toLowerCase().replaceAll(' ', '-');
  assert.equal(authorAliasTarget(path), alias.toLowerCase());
  assert.equal(authorAliasTarget(alias), undefined);
  assert.equal(displayAuthorName(name), name);
}
assert.equal(stripContributorPrefixFromText('Atlas launches a new fund'), 'Atlas launches a new fund');
assert.equal(displayAuthorName('Ryan Smith'), 'Ryan Smith');
assert.equal(authorSlug('hashspring特约作者Atlas'), 'atlas');
assert.equal(authorSlug('Atlas'), 'atlas');
assert.equal(authorAliasTarget('micah-zimmerman'), undefined);
assert.equal(authorAliasTarget('hashspring-research'), undefined);
assert.equal(authorAliasTarget('min-jun-kim-extra'), undefined);
assert.equal(authorAliasTarget('ethan%2Dtan'), 'atlas');
assert.equal(authorAliasTarget('bad%2'), undefined);
assert.equal(authorSlug('Micah Zimmerman'), 'micah-zimmerman');
assert.equal(authorSlug('HashSpring Research'), 'hashspring-research');
assert.equal(authorSlug('鸵鸟区块链').startsWith('author-'), true);
assert.equal(displayAuthorName('hashspring特约作者Atlas'), 'Ethan Tan');
assert.equal(displayAuthorName('Atlas'), 'Ethan Tan');
assert.equal(displayAuthorName('Micah Zimmerman'), 'Micah Zimmerman');
assert.equal(displayAuthorName('特约作者Samir'), 'Samir');
assert.equal(displayAuthorName('特约作者 Samir'), 'Samir');
assert.equal(displayAuthorName('特約作者Samir'), 'Samir');
assert.equal(authorSlug('特约作者Samir'), 'samir');
assert.equal(stripContributorPrefixFromLine('特约作者Samir 的判断是：上市数量最多的发行方'), 'Samir 的判断是：上市数量最多的发行方');
assert.equal(stripContributorPrefixFromLine('hashspring特约作者Atlas｜新加坡｜当地时间 2026-12-24 19:00'), 'Ethan Tan｜新加坡｜当地时间 2026-12-24 19:00');
assert.equal(stripContributorPrefixFromLine('Hashspring Special Contributor Atlas｜Singapore｜Local Time 2026-12-24 19:00'), 'Ethan Tan｜Singapore｜Local Time 2026-12-24 19:00');
assert.equal(stripContributorPrefixFromLine('hashspring Special Contributor Leo | Seoul | Local Time 2026-12-24 20:00'), 'Min-jun Kim | Seoul | Local Time 2026-12-24 20:00');
assert.equal(stripContributorPrefixFromLine('Special Contributor Atlas for Hashspring | Singapore | Local Time 2026-12-24 19:00'), 'Ethan Tan | Singapore | Local Time 2026-12-24 19:00');
assert.equal(stripContributorPrefixFromLine('Special Contributor Iris for hashspring｜Dubai｜Local Time 2026-12-24 15:00'), 'Layla Noor｜Dubai｜Local Time 2026-12-24 15:00');
assert.equal(stripContributorPrefixFromLine('Special Contributor to hashspring Iris｜Dubai｜Local Time 2026-12-24 15:00'), 'Layla Noor｜Dubai｜Local Time 2026-12-24 15:00');
assert.equal(stripContributorPrefixFromLine('Special Contributor Leo from Hashspring | Seoul | Local Time 2026-12-24 20:00'), 'Min-jun Kim | Seoul | Local Time 2026-12-24 20:00');
assert.equal(stripContributorPrefixFromLine('hashspring Contributor Nova'), 'Chloe Chan');
assert.equal(
  stripContributorPrefixFromLine('Gasoline was the largest contributor to the overall index decline.'),
  'Gasoline was the largest contributor to the overall index decline.',
);
assert.equal(stripContributorPrefixFromText('hashspring特约作者Atlas\n\n观点正文。\nHashSpring 于新加坡首发'), 'Ethan Tan\n\n观点正文。\n于新加坡首发');
assert.equal(
  stripContributorPrefixFromHtml('<p>Hashspring Special Contributor Atlas</p><p>HashSpring first published in Singapore</p>'),
  '<p>Ethan Tan</p><p>first published in Singapore</p>',
);
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于新加坡首发'), '于新加坡首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于首尔首发'), '于首尔首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于迪拜首发'), '于迪拜首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于曼谷首发'), '于曼谷首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于香港首发'), '于香港首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于东京首发'), '于东京首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Singapore'), 'first published in Singapore');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Seoul'), 'first published in Seoul');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Dubai'), 'first published in Dubai');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Bangkok'), 'first published in Bangkok');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Hong Kong'), 'first published in Hong Kong');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Tokyo'), 'first published in Tokyo');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first published in Bangkok.'), 'first published in Bangkok.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring originally published in Tokyo'), 'first published in Tokyo');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring premiered in Tokyo'), 'first published in Tokyo');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring launched first in Seoul.'), 'first published in Seoul.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring was first launched in Dubai.'), 'first published in Dubai.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring debut in Hong Kong'), 'first published in Hong Kong');
assert.equal(rewriteFirstPublishedFooterLine('First published by HashSpring in Dubai.'), 'first published in Dubai.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring exclusive first published in Bangkok.'), 'first published in Bangkok.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first launched in Dubai.'), 'first published in Dubai.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring exclusively published in Dubai'), 'first published in Dubai');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 于迪拜首发'), '于迪拜首发');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring first released in Tokyo.'), 'first published in Tokyo.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring debuting in Singapore'), 'first published in Singapore');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring launched in Dubai.'), 'first published in Dubai.');
assert.equal(rewriteFirstPublishedFooterLine('Originally published by HashSpring in Bangkok.'), 'first published in Bangkok.');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring released this report from Bangkok.'), 'first published in Bangkok.');
assert.equal(
  stripContributorPrefixFromHtml('<p>HashSpring 于迪拜首发</p>'),
  '<p>于迪拜首发</p>',
);
assert.equal(rewriteFirstPublishedFooterLine('于新加坡首发'), '于新加坡首发');
assert.equal(rewriteFirstPublishedFooterLine('first published in Singapore'), 'first published in Singapore');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring Research'), 'HashSpring Research');
assert.equal(rewriteFirstPublishedFooterLine('HashSpring 行情'), 'HashSpring 行情');
assert.equal(displayAuthorName('HashSpring Research'), 'HashSpring Research');
console.log('PASS author slug helpers and public byline stripping');

const articles = [
  {
    id: 93067,
    slug: 'bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas',
    title: '比特币跌回 47,000 美元，市场重新定价的是降温预期',
    title_en: 'Bitcoin falls back to 47,000 as the market reprices cooling expectations',
    excerpt: 'hashspring特约作者Atlas｜新加坡｜当地时间 2026-12-24 19:00\n\n观点：市场重新计价的是降温预期。\nHashSpring 于新加坡首发',
    excerpt_en: 'Hashspring Special Contributor Atlas｜Singapore｜Local Time 2026-12-24 19:00\n\nThe market is repricing cooling expectations.\nHashSpring first published in Singapore',
    content: 'hashspring特约作者Atlas｜新加坡｜当地时间 2026-12-24 19:00\n\n观点正文。汽油是整体指数下降的最大贡献因素。\n\nhashspring特约作者Atlas\nHashSpring 于新加坡首发',
    content_html: '<p>hashspring特约作者Atlas｜新加坡｜当地时间 2026-12-24 19:00</p><p>观点正文。汽油是整体指数下降的最大贡献因素。</p><p>hashspring特约作者Atlas</p><p>HashSpring 于新加坡首发</p>',
    content_en: 'Special Contributor Atlas for Hashspring | Singapore | Local Time 2026-12-24 19:00\n\nOpinion text. Gasoline was the largest contributor to the overall index decline.\n\nHashspring Special Contributor Atlas\nHashSpring first published in Singapore',
    content_html_en: '<p>Special Contributor Atlas for Hashspring | Singapore | Local Time 2026-12-24 19:00</p><p>Opinion text. Gasoline was the largest contributor to the overall index decline.</p><p>Hashspring Special Contributor Atlas</p><p>HashSpring first published in Singapore</p>',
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
    let decoded = orValue;
    try {
      decoded = decodeURIComponent(orValue);
    } catch {
      decoded = orValue;
    }
    const names = [...decoded.matchAll(/author\.eq\."([^"]+)"/g)].map((match) => match[1]);
    if (names.length) return names.includes(row.author);
    return true;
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
      for (const tail of ['', '?page=2&utm_source=test']) {
        const alias = await fetch(host + `/${locale}/author/ethan-tan` + tail, { redirect: 'manual' });
        assert.equal(alias.status, 308);
        const dest = new URL(alias.headers.get('location'), host);
        assert.equal(dest.pathname + dest.search, `/${locale}/author/atlas` + tail);
      }
      const absent = await fetch(host + `/${locale}/author/chloe-chan`, { redirect: 'manual' });
      assert.equal(absent.status, 404, 'no redirect without a published author');
      const page = await fetch(host + `/${locale}/author/atlas`, { redirect: 'manual' });
      assert.equal(page.status, 200, locale + ' atlas status');
      const html = await page.text();
      assert(html.includes('Ethan Tan'), locale + ' author name');
      assert(!html.includes('hashspring特约作者'), locale + ' hides contributor prefix');
      assert(!/special contributor/i.test(html), locale + ' hides English contributor prefix');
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
    assert(articleHtml.includes('Ethan Tan'), 'byline keeps author name');
    assert(!articleHtml.includes('hashspring特约作者'), 'article page hides contributor prefix');
    assert(articleHtml.includes('Ethan Tan｜新加坡｜当地时间 2026-12-24 19:00'), 'article keeps region and time');
    assert(articleHtml.includes('于新加坡首发'), 'article keeps first-published footer');
    assert(!articleHtml.includes('HashSpring 于新加坡首发'), 'article drops leading HashSpring from first-published footer');
    assert(articleHtml.includes('汽油是整体指数下降的最大贡献因素'), 'article argument stays intact');

    const englishArticle = await fetch(host + '/en/analysis/bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas');
    assert.equal(englishArticle.status, 200);
    const englishHtml = await englishArticle.text();
    assert(englishHtml.includes('href="/en/author/atlas"'), 'english byline links to author page');
    assert(!englishHtml.includes('hashspring特约作者'), 'english article hides Chinese prefix');
    assert(!englishHtml.includes('特约作者'), 'english article hides remaining contributor prefix');
    assert(!englishHtml.includes('#分析') && !englishHtml.includes('content="分析"'), 'english article hides Chinese analysis tag');
    assert(!/special contributor/i.test(englishHtml), 'english article hides translated prefix');
    assert(!/hashspring contributor/i.test(englishHtml), 'english article hides contributor label');
    assert(englishHtml.includes('Ethan Tan | Singapore | Local Time 2026-12-24 19:00') || englishHtml.includes('Ethan Tan｜Singapore｜Local Time 2026-12-24 19:00'), 'english byline keeps region and time');
    assert(englishHtml.includes('first published in Singapore'), 'english article keeps first-published footer');
    assert(!englishHtml.includes('HashSpring first published in Singapore'), 'english article drops leading HashSpring from first-published footer');
    assert(englishHtml.includes('Gasoline was the largest contributor to the overall index decline.'), 'english argument keeps unrelated contributor wording');

    const homepageZh = await fetch(host + '/zh');
    assert.equal(homepageZh.status, 200);
    const homepageZhHtml = await homepageZh.text();
    assert(!homepageZhHtml.includes('hashspring特约作者'), 'zh homepage hides contributor prefix');

    const homepageEn = await fetch(host + '/en');
    assert.equal(homepageEn.status, 200);
    const homepageEnHtml = await homepageEn.text();
    assert(!homepageEnHtml.includes('hashspring特约作者'), 'en homepage hides contributor prefix');
    assert(!homepageEnHtml.includes('特约作者'), 'en homepage hides remaining contributor prefix');
    assert(!/special contributor/i.test(homepageEnHtml), 'en homepage hides translated prefix');

    const analysisZh = await fetch(host + '/zh/analysis');
    assert.equal(analysisZh.status, 200);
    assert(!(await analysisZh.text()).includes('hashspring特约作者'), 'zh analysis list hides contributor prefix');

    const feedZh = await fetch(host + '/zh/feed.xml');
    assert.equal(feedZh.status, 200);
    const feedZhXml = await feedZh.text();
    assert(feedZhXml.includes('<dc:creator>Ethan Tan</dc:creator>'), 'rss uses public author name');
    assert(!feedZhXml.includes('hashspring特约作者'), 'rss hides contributor prefix');
    assert(feedZhXml.includes('于新加坡首发'), 'rss keeps first-published footer');
    assert(!feedZhXml.includes('HashSpring 于新加坡首发'), 'rss drops leading HashSpring from footer');

    const feedEn = await fetch(host + '/en/feed.xml');
    assert.equal(feedEn.status, 200);
    const feedEnXml = await feedEn.text();
    assert(feedEnXml.includes('<dc:creator>Ethan Tan</dc:creator>'), 'english rss uses public author name');
    assert(!feedEnXml.includes('hashspring特约作者'), 'english rss hides contributor prefix');
    assert(!/special contributor/i.test(feedEnXml), 'english rss hides translated prefix');
    assert(feedEnXml.includes('first published in Singapore'), 'english rss keeps first-published footer');
    assert(!feedEnXml.includes('HashSpring first published in Singapore'), 'english rss drops leading HashSpring from footer');

    const searchZh = await fetch(host + '/zh/search?q=bitcoin');
    assert.equal(searchZh.status, 200);
    assert(!(await searchZh.text()).includes('hashspring特约作者'), 'zh search hides contributor prefix');

    const apiList = await fetch(host + '/api/articles?category=analysis&locale=zh');
    assert.equal(apiList.status, 200);
    const apiListJson = await apiList.json();
    const apiAuthors = (apiListJson.articles || []).map((article) => article.author).join(' ');
    assert(apiAuthors.includes('Ethan Tan'), 'public articles API uses author name');
    assert(!apiAuthors.includes('hashspring特约作者'), 'public articles API hides contributor prefix');

    const apiArticle = await fetch(host + '/api/articles/bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas');
    assert.equal(apiArticle.status, 200);
    const apiArticleJson = await apiArticle.json();
    assert(String(apiArticleJson.content || '').includes('于新加坡首发'), 'article API keeps first-published footer');
    assert(!String(apiArticleJson.content || '').includes('HashSpring 于新加坡首发'), 'article API drops leading HashSpring from footer');
    assert(String(apiArticleJson.content_html || '').includes('于新加坡首发'), 'article API html keeps first-published footer');
    assert(!String(apiArticleJson.content_html || '').includes('HashSpring 于新加坡首发'), 'article API html drops leading HashSpring from footer');
    assert.equal(apiArticleJson.author, 'Ethan Tan', 'article API keeps author name');

    const filArticle = await fetch(host + '/fil/analysis/bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas');
    assert.equal(filArticle.status, 200);
    const filHtml = await filArticle.text();
    assert(filHtml.includes('first published in Singapore'), 'filipino article uses stored English when Filipino copy is missing');
    assert(!filHtml.includes('HashSpring first published in Singapore'), 'filipino article drops leading HashSpring from English footer');
    assert(!filHtml.includes('汽油是整体指数下降的最大贡献因素'), 'filipino article does not fall back to the Chinese body');
    assert(!filHtml.includes('于新加坡首发'), 'filipino article does not fall back to the Chinese footer');

    const missing = await fetch(host + '/zh/author/not-a-real-author', { redirect: 'manual' });
    assert.equal(missing.status, 404);

    const alias = await fetch(host + '/zh/author/' + encodeURIComponent('hashspring特约作者Atlas'), { redirect: 'manual' });
    assert([200, 301, 302, 307, 308].includes(alias.status), 'alias author URL resolves');
    if (alias.status === 200) {
      const aliasHtml = await alias.text();
      assert(aliasHtml.includes('Ethan Tan'), 'alias page shows author');
      assert(!aliasHtml.includes('hashspring特约作者'), 'alias page hides contributor prefix');
      assert(aliasHtml.includes('/zh/author/atlas'), 'alias page canonicalizes to atlas');
    } else {
      const location = alias.headers.get('location') || '';
      assert(location.includes('/zh/author/atlas'), 'alias author URL redirects to atlas');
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
