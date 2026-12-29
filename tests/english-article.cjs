const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');

const chinese = {
  id: 91,
  slug: 'tokenized-equities-nine-issuers-most-listings-not-largest-samir',
  title: '链上美股有九家发行方，上市最多的为何不是规模最大的',
  excerpt: '特约作者Samir 的判断是：上市数量最多的发行方，不是市值最大的发行方。',
  content: '特约作者Samir 的判断是：上市数量最多的发行方，不是市值最大的发行方。链上美股也不能用一个成交额概括。',
  content_html: '<p>特约作者Samir 的判断是：上市数量最多的发行方，不是市值最大的发行方。链上美股也不能用一个成交额概括。</p>',
  title_en: 'There Are Nine Issuers of On-Chain US Stocks',
  excerpt_en: 'The issuer with the most listings is not the largest.',
  content_en: '',
  content_html_en: '',
  cover_image: '',
  category: 'analysis',
  author: '特约作者Samir',
  tags: ['分析'],
  locale: 'zh',
  source: 'HashSpring',
  source_url: '',
  published_at: '2026-12-24T00:00:00.000Z',
  editorial_updated_at: null,
  read_time: 4,
  views: 1,
  char_count: 1303,
  is_published: true,
};

const stored = {
  ...chinese,
  id: 92,
  slug: 'stored-english-samir-fixture',
  content_en: 'Guest author Samir argues that the issuer with the most listings is not the largest by scale.',
  content_html_en: '<p>Guest author Samir argues that the issuer with the most listings is not the largest by scale.</p>',
};

const englishSource = {
  ...chinese,
  id: 93,
  slug: 'bitcoin-traders-cling-to-hedges-fixture',
  title: 'Bitcoin traders cling to hedges',
  excerpt: 'Traders kept hedges in place.',
  content: 'Bitcoin traders clung to hedges as expiry approached.',
  content_html: '<p>Bitcoin traders clung to hedges as expiry approached.</p>',
  title_en: '',
  excerpt_en: '',
  locale: 'zh',
  source: 'coindesk',
};

const extraFeed = [94, 95].map((id) => ({
  ...stored,
  id,
  slug: 'samir-feed-fixture-' + id,
  title_en: 'Samir feed fixture ' + id,
  published_at: '2026-12-23T00:00:00.000Z',
}));

const translated = {
  ...stored, id: 96, slug: 'translated-analysis', author: 'Ethan Tan',
  title_fil: 'Siyam na tagapag-isyu', content_fil: 'Magkaiba ang dami ng produkto at halaga sa merkado.',
};
const partial = { ...stored, id: 97, slug: 'title-only', title_fil: 'Pamagat lamang' };
const rows = [chinese, stored, englishSource, ...extraFeed, translated, partial];

function matchArticle(url) {
  const parsed = new URL(url, 'http://localhost');
  const slugEq = parsed.searchParams.get('slug');
  if (slugEq && slugEq.startsWith('eq.')) {
    const slug = decodeURIComponent(slugEq.slice(3));
    return rows.filter((row) => row.slug === slug);
  }
  return rows;
}

const db = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'POST') {
    res.end('[]');
    return;
  }
  if (req.url.startsWith('/rest/v1/flash_news')) {
    res.end(JSON.stringify([{
      content_hash: 'source-only-aaaabbbb', title_en: 'Source only', title: 'Source only',
      source: 'Example', link: 'https://example.org/report', pub_date: chinese.published_at,
    }]));
    return;
  }
  if ((req.url || '').includes('/articles')) {
    res.end(JSON.stringify(matchArticle(req.url || '')));
    return;
  }
  res.end('[]');
});

const host = 'http://127.0.0.1:34731';

function startApp() {
  return spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '34731', '-H', '127.0.0.1'], {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      NEXT_TELEMETRY_DISABLED: '1',
      SUPABASE_URL: 'http://127.0.0.1:34732',
      SUPABASE_SERVICE_KEY: 'local-fixture',
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:34732',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-fixture',
    },
    stdio: 'inherit',
  });
}

async function waitForApp() {
  for (let i = 0; i < 80; i++) {
    try {
      await fetch(host + '/robots.txt');
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error('app did not start');
}

db.listen(34732, '127.0.0.1', async () => {
  const app = startApp();
  try {
    await waitForApp();

    const pendingStarted = Date.now();
    const pendingRes = await fetch(host + '/en/analysis/' + chinese.slug);
    const pendingMs = Date.now() - pendingStarted;
    const pendingHtml = await pendingRes.text();
    assert.equal(pendingRes.status, 200);
    assert.ok(pendingHtml.includes('href="/zh/analysis/' + chinese.slug + '"'));
    assert.match(pendingHtml, /Read the original in Chinese/);
    assert.match(pendingHtml, /name="robots" content="noindex, follow/);
    assert.doesNotMatch(pendingHtml, /"@type":"NewsArticle"/);
    assert.ok(pendingMs < 8000, 'English page waited too long: ' + pendingMs);
    assert.match(pendingHtml, /There Are Nine Issuers of On-Chain US Stocks/);
    assert.match(pendingHtml, /English version of this analysis is being prepared/);
    assert.doesNotMatch(pendingHtml, /链上美股也不能用一个成交额概括/);
    assert.doesNotMatch(pendingHtml, /This English version is AI translated/);

    const storedHtml = await (await fetch(host + '/en/analysis/' + stored.slug)).text();
    assert.match(storedHtml, /Guest author Samir argues/);
    assert.match(storedHtml, /"@type":"NewsArticle"/);
    assert.doesNotMatch(storedHtml, /Read the original in Chinese|noindex, follow/);
    assert.doesNotMatch(storedHtml, /链上美股也不能用一个成交额概括/);
    assert.match(storedHtml, /The issuer with the most listings is not the largest/);
    assert.match(storedHtml, /#(?:<!-- -->)?Analysis/);
    assert.doesNotMatch(storedHtml, /#(?:<!-- -->)?分析/);
    assert.doesNotMatch(storedHtml, /特约作者/);
    assert.match(storedHtml, /Samir/);
    assert.match(storedHtml, /keywords" content="Analysis"/);
    assert.match(storedHtml, /article:tag" content="Analysis"/);

    const sourceHtml = await (await fetch(host + '/en/analysis/' + englishSource.slug)).text();
    assert.match(sourceHtml, /Bitcoin traders clung to hedges/);

    const zhHtml = await (await fetch(host + '/zh/analysis/' + chinese.slug)).text();
    assert.match(zhHtml, /链上美股有九家发行方/);
    assert.match(zhHtml, /链上美股也不能用一个成交额概括/);
    assert.match(zhHtml, /#(?:<!-- -->)?分析/);
    assert.doesNotMatch(zhHtml, /特约作者/);
    assert.match(zhHtml, /Samir/);

    const listEn = await (await fetch(host + '/en/analysis')).text();
    assert.match(listEn, /Samir/);
    assert.doesNotMatch(listEn, /特约作者/);
    assert.doesNotMatch(listEn, />分析</);
    assert.match(listEn, />Analysis</);
    assert.match(listEn, /There Are Nine Issuers of On-Chain US Stocks/);
    assert.doesNotMatch(listEn, /链上美股有九家发行方/);

    const listZh = await (await fetch(host + '/zh/analysis')).text();
    assert.match(listZh, />分析</);
    assert.doesNotMatch(listZh, /特约作者/);

    async function detail(locale, row) {
      const result = await fetch(host + '/' + locale + '/analysis/' + row.slug);
      assert.equal(result.status, 200);
      return (await result.text()).split('<script>self.__next_f')[0];
    }
    const fallback = await detail('fil', partial);
    assert.match(fallback, /Wala pang salin sa Filipino/);
    assert.match(fallback, /<h1 lang="en"/);
    assert.match(fallback, /rel="canonical" href="https:\/\/www.hashspring.com\/en\/analysis\/title-only"/);
    assert.doesNotMatch(fallback, /"@type":"NewsArticle"|Pamagat lamang|noindex/);
    assert.doesNotMatch(await detail('en', partial), /hrefLang="fil"/i);
    const imported = await detail('zh', englishSource);
    assert.match(imported, /中文譯本尚未完成/);
    assert.match(imported, /Bitcoin traders clung/);
    assert.doesNotMatch(imported, /"@type":"NewsArticle"|noindex/);
    assert.match(listZh, /【英文原文】Bitcoin traders/);
    const pendingFil = await detail('fil', chinese);
    assert.match(pendingFil, /Inihahanda pa ang salin/);
    assert.match(pendingFil, /noindex, follow/);
    assert.doesNotMatch(pendingFil, /"@type":"NewsArticle"/);
    const fil = await detail('fil', translated);
    assert.match(fil, /"inLanguage":"fil"/);
    assert.match(fil, /Magkaiba ang dami/);
    assert.match(fil, /Sagisag-panulat/);
    assert.doesNotMatch(fil, /Pamagat lamang|title-only/);
    assert.doesNotMatch(fil, /Guest author Samir|Wala pang salin/);
    for (const lang of ['en', 'zh', 'fil']) {
      assert.match(await detail(lang, translated), /hreflang="fil"/i);
    }
    const blank = await fetch(host + '/en/flash/source-only-aaaabbbb');
    assert.equal(blank.status, 200);
    const blankHtml = await blank.text();
    assert.match(blankHtml, /BreadcrumbList/);
    assert.doesNotMatch(blankHtml, /"@type":"NewsArticle"|"articleBody":""/);
    console.log('Analysis editions and empty flash page checks passed');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    app.kill('SIGTERM');
    db.close();
  }
});
