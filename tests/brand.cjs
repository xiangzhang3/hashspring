const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

const host = 'http://127.0.0.1:34771';
const brand = {
  en: 'HashSpring is a global crypto intelligence platform for real-time news, market data, and analysis.',
  zh: 'HashSpring 是全球加密貨幣情報平台，提供即時新聞、市場數據與分析。',
  fil: 'Ang HashSpring ay isang pandaigdigang crypto intelligence platform para sa real-time na balita, market data, at pagsusuri.',
};
const homeTitles = {
  en: 'HashSpring | Crypto News, Bitcoin Markets and Analysis',
  zh: 'HashSpring | 加密貨幣快訊、比特幣行情與市場分析',
  fil: 'HashSpring | Balita at Pagsusuri sa Crypto at Bitcoin',
};
const aboutTitles = {
  en: 'About HashSpring',
  zh: '關於 HashSpring',
  fil: 'Tungkol sa HashSpring',
};

function titleOf(html) {
  const match = html.match(/<title>([^<]*)<\/title>/i);
  return match ? match[1].replace(/&amp;/g, '&') : '';
}

function meta(html, name) {
  const pattern = new RegExp(`<meta[^>]+(?:name|property)="${name}"[^>]+content="([^"]*)"`, 'i');
  const match = html.match(pattern) || html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="${name}"`, 'i'));
  return match ? match[1].replace(/&amp;/g, '&') : '';
}

async function waitForServer() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(host + '/robots.txt');
      if (res.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('server did not start');
}

const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '34771', '-H', '127.0.0.1'], {
  env: {
    PATH: process.env.PATH,
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    SUPABASE_URL: 'http://127.0.0.1:9',
    SUPABASE_SERVICE_KEY: 'local-fixture',
  },
  stdio: 'inherit',
});

(async () => {
  try {
    await waitForServer();

    for (const locale of ['en', 'zh', 'fil']) {
      const home = await fetch(`${host}/${locale}`);
      assert.equal(home.status, 200, locale + ' home');
      const homeHtml = await home.text();
      assert.equal(titleOf(homeHtml), homeTitles[locale], locale + ' home title');
      assert.equal(meta(homeHtml, 'description'), brand[locale], locale + ' home description');
      assert(!titleOf(homeHtml).includes('HashSpring | HashSpring'));
      assert(homeHtml.includes(brand[locale]), locale + ' home brand sentence in HTML');
      assert(homeHtml.includes('"@type":"WebSite"') || homeHtml.includes('"@type": "WebSite"'));

      const about = await fetch(`${host}/${locale}/about`);
      assert.equal(about.status, 200, locale + ' about');
      const aboutHtml = await about.text();
      assert.equal(titleOf(aboutHtml), aboutTitles[locale], locale + ' about title');
      assert.equal(meta(aboutHtml, 'description'), brand[locale], locale + ' about description');
      assert(!/Market \| HashSpring|行情 \| HashSpring|Merkado \| HashSpring/.test(titleOf(aboutHtml)));
      assert(aboutHtml.includes('index, follow') || aboutHtml.includes('index,follow'));
      assert(aboutHtml.includes(`https://www.hashspring.com/${locale}/about`));
      assert(aboutHtml.includes('hrefLang="fil"') || aboutHtml.includes('hreflang="fil"'));
      assert(!aboutHtml.includes('noindex'));
    }

    const llms = await fetch(host + '/llms.txt');
    assert.equal(llms.status, 200);
    const llmsBody = await llms.text();
    assert(llmsBody.includes(brand.en));
    assert(!llmsBody.includes('crypto news and analysis site covering flash news'));

    const sitemap = await fetch(host + '/sitemap/0.xml');
    assert.equal(sitemap.status, 200);
    const sitemapXml = await sitemap.text();
    for (const locale of ['en', 'zh', 'fil']) {
      assert(sitemapXml.includes(`https://www.hashspring.com/${locale}/about`), locale + ' about in sitemap');
    }

    console.log('PASS brand titles, descriptions, about indexing signals, and llms.txt');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    app.kill();
  }
})();
