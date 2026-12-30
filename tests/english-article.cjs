const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
require('tsx/cjs');
const { inspectDocument } = require('../src/lib/server/publication-check');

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
  is_pinned: id === 95,
  slug: 'samir-feed-fixture-' + id,
  title_en: 'Samir feed fixture ' + id,
  published_at: '2026-12-23T00:00:00.000Z',
}));

let offline = false;
let withdrawn = false;
let authorScans = 0;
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
    if (withdrawn && slug === stored.slug) return [];
    if (slug.startsWith('archive-summary')) return [{ ...englishSource, slug, content: '', content_html: '',
      source_url: slug.endsWith('bad') ? 'javascript:alert(1)' : 'https://example.org/news?a=1&b=2' }];
    if (slug === 'weird-tags') return [{ ...stored, slug, tags: 'not an array',
      content_en: 'English article text with <script>alert(1)</script> and & symbols here.',
      content_html_en: '' }];
    return rows.filter((row) => row.slug === slug);
  }
  const order = parsed.searchParams.get('order');
  if (order === 'is_pinned.desc.nullslast,published_at.desc,id.desc') {
    const sorted = [...rows].sort((a, b) => Number(!!b.is_pinned) - Number(!!a.is_pinned)
      || b.published_at.localeCompare(a.published_at) || b.id - a.id);
    const offset = Number(parsed.searchParams.get('offset'));
    return sorted.slice(offset, offset + Number(parsed.searchParams.get('limit')));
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
    const query = new URL(req.url, 'http://localhost').searchParams;
    if (query.get('select')?.startsWith('author')) authorScans++;
    if (offline) {
      res.statusCode = 503;
      res.end('{}');
      return;
    }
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
      SUPABASE_URL: 'http://127.0.0.1:' + db.address().port,
      SUPABASE_SERVICE_KEY: 'local-fixture',
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:' + db.address().port,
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

db.listen(0, '127.0.0.1', async () => {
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
    assert.match(listEn, />Pinned</);
    assert.ok(listEn.indexOf('href="/en/analysis/samir-feed-fixture-95"') <
      listEn.indexOf('href="/en/analysis/' + englishSource.slug + '"'), 'older pinned article precedes newer reports');
    assert.match(listEn, /There Are Nine Issuers of On-Chain US Stocks/);
    assert.doesNotMatch(listEn, /链上美股有九家发行方/);

    const listZh = await (await fetch(host + '/zh/analysis')).text();
    assert.match(listZh, />分析</);
    assert.match(listZh, />置頂</);
    // The home page can serve the build-time snapshot until the first 30s ISR cycle.
    let home = '';
    for (let n = 0; n < 38; n++) {
      home = await (await fetch(host + '/en')).text();
      if (home.includes('PINNED ANALYSIS')) break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    assert.match(home, /PINNED ANALYSIS/);
    assert.match(home, /href="\/en\/analysis\/samir-feed-fixture-95"/);
    assert.doesNotMatch(listZh, /特约作者/);

    async function detail(locale, row) {
      const result = await fetch(host + '/' + locale + '/analysis/' + row.slug);
      assert.equal(result.status, 200);
      return (await result.text()).split('<script>self.__next_f')[0];
    }
    const fallback = await detail('fil', partial);
    assert.match(fallback, /Wala pang salin sa Filipino/);
    const reader = await (await fetch(host + '/api/analysis-reader?locale=fil&id=' + partial.slug)).text();
    assert.match(reader, /rel="canonical" href="https:\/\/www.hashspring.com\/fil\/analysis\/title-only"/);
    assert.match(fallback, /<h1 lang="en"/);
    assert.match(fallback, /rel="canonical" href="https:\/\/www.hashspring.com\/fil\/analysis\/title-only"/);
    assert.doesNotMatch(fallback, /"@type":"NewsArticle"|Pamagat lamang|noindex/);
    assert.doesNotMatch(await detail('en', partial), /hrefLang="fil"/i);
    const imported = await detail('zh', englishSource);
    assert.ok(imported.includes('rel="canonical" href="https://www.hashspring.com/zh/analysis/' + englishSource.slug + '"'));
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
    assert.equal(authorScans, 0, 'bylines should not scan the directory');
    assert.equal((await fetch(host + '/en/analysis/never-published')).status, 404);
    assert.equal((await fetch(host + '/api/analysis-reader?locale=en&id=never-published')).status, 404);
    assert.equal((await fetch(host + '/api/analysis-reader?locale=xx&id=' + stored.slug)).status, 404);
    const escaped = await fetch(host + '/api/analysis-reader?locale=en&id=weird-tags');
    assert.equal(escaped.status, 200);
    const safeText = await escaped.text();
    assert.doesNotMatch(safeText, /<script>/);
    assert.match(safeText, /&amp; symbols/);
    for (const [locale, label] of [['en','Archived summary'],['zh','存檔摘要'],['fil','Buod mula sa archive']]) {
      const url = host + '/api/analysis-reader?locale=' + locale + '&id=archive-summary';
      const normal = await (await fetch(host + '/' + locale + '/analysis/archive-summary')).text();
      assert.equal(inspectDocument(normal, '/' + locale + '/analysis/archive-summary', false).outcome, 'summary');
      assert.ok(normal.includes(label) && normal.includes('href="https://example.org/news?a=1&amp;b=2"'));
      const archived = await fetch(url);
      assert.equal(archived.status, 200);
      const html = await archived.text();
      assert.ok(html.includes(label) && html.includes(englishSource.excerpt));
      assert.ok(html.includes('href="https://example.org/news?a=1&amp;b=2"'));
      const data = await (await fetch(url + '&format=json')).json();
      assert.equal(data.body, label + '\n\n' + englishSource.excerpt);
      assert.equal(data.sourceUrl, 'https://example.org/news?a=1&b=2');
      assert.doesNotMatch(await (await fetch(url + '-bad')).text(), /javascript:/);
    }
    withdrawn = true;
    assert.equal((await fetch(host + '/en/analysis/' + stored.slug)).status, 404, 'confirmed withdrawal wins');
    assert.equal((await fetch(host + '/api/analysis-reader?format=json&locale=en&id=' + stored.slug)).status, 404);
    const withdrawnFlight = await fetch(host + '/en/analysis/' + stored.slug, { headers: { RSC: '1' } });
    assert.doesNotMatch(await withdrawnFlight.text(), /Guest author Samir argues/);
    const forged = await fetch(host + '/en/analysis/' + stored.slug, {
      headers: { RSC: '1', 'x-hs-analysis-checked': '1' },
    });
    assert.doesNotMatch(await forged.text(), /Guest author Samir argues/);
    withdrawn = false;

    // No reader call for this article before the outage. Its cache must have
    // been seeded by the ordinary production page, not by a separate warm-up.
    offline = true;
    const warm = await fetch(host + '/en/analysis/' + stored.slug);
    assert.equal(warm.status, 200, 'cached article should survive failed probe');
    assert.equal(warm.headers.get('x-hashspring-reader'), '1');
    const readable = await warm.text();
    assert.match(readable, /Guest author Samir argues/);
    assert.doesNotMatch(readable, /<script|链上美股也不能用一个成交额概括/);
    assert.ok(readable.includes('rel="canonical" href="https://www.hashspring.com/en/analysis/' + stored.slug + '"'));
    const json = await fetch(host + '/api/analysis-reader?format=json&locale=en&id=' + stored.slug);
    assert.equal(json.status, 200);
    const view = await json.json();
    assert.deepEqual(Object.keys(view).sort(), ['author', 'body', 'pending', 'title']);
    assert.match(view.body, /Guest author Samir argues/);
    const warmZh = await fetch(host + '/zh/analysis/' + chinese.slug);
    assert.match(await warmZh.text(), /链上美股也不能用一个成交额概括/);
    const pending = await (await fetch(host + '/en/analysis/' + chinese.slug)).text();
    assert.match(pending, /noindex, follow/);
    assert.match(pending, /Read the original in Chinese/);
    assert.doesNotMatch(pending, /链上美股也不能用一个成交额概括/);
    const list = await fetch(host + '/en/analysis');
    assert.equal(list.status, 200);
    const readerList = await list.text();
    assert.ok(readerList.includes('href="/en/analysis/' + stored.slug + '"'));
    assert.match(readerList, /<ul><li><a href="\/en\/analysis\/samir-feed-fixture-95"/);
    const flight = await fetch(host + '/en/analysis/' + stored.slug, { headers: { RSC: '1' } });
    assert.match(flight.headers.get('content-type'), /text\/x-component/);
    assert.match(await flight.text(), /Guest author Samir argues/);
    const cold = await fetch(host + '/en/analysis/not-cached');
    assert.equal(cold.status, 503);
    assert.equal(cold.headers.get('retry-after'), '120');
    assert.match(cold.headers.get('cache-control'), /no-store/);
    assert.match(cold.headers.get('x-robots-tag'), /noindex/);
    offline = false;
    const recovered = await fetch(host + '/en/analysis/' + stored.slug);
    assert.equal(recovered.headers.get('x-hashspring-reader'), null);
    assert.match(await recovered.text(), /"@type":"NewsArticle"/);
    console.log('English article page and refresh recovery checks passed');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    app.kill('SIGTERM');
    db.close();
  }
});
