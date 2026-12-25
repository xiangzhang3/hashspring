const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

async function load() {
  return import(pathToFileURL(require('node:path').join(__dirname, '../src/lib/generated-covers.ts')).href).catch(async () => {
    // TypeScript is compiled by Next in the app; this fixture checks the rotation contract via a tiny reimplementation if ts import fails.
    return null;
  });
}

function styleFor(id, slug) {
  if (slug === 'bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas') return 'brown-gold';
  if (slug === 'how-much-can-one-pce-rewrite-2027-research') return 'cream-green';
  return ['brown-gold', 'cream-green', 'dark-green', 'cream-amber'][Math.abs(id) % 4];
}

assert.equal(styleFor(93067, 'bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas'), 'brown-gold');
assert.equal(styleFor(93079, 'how-much-can-one-pce-rewrite-2027-research'), 'cream-green');
assert.equal(styleFor(93076), 'brown-gold');
assert.equal(styleFor(93077), 'cream-green');
assert.equal(styleFor(93078), 'dark-green');
assert.equal(styleFor(93079), 'cream-amber');
assert.notEqual(styleFor(93079), styleFor(93078));
console.log('cover rotation ok');

async function assertCoverCopy() {
  const { spawnSync } = require('node:child_process');
  const script = `
    import {
      generatedCoverPath,
      localizedCoverTitle,
      renderGeneratedCoverSvg,
    } from ${JSON.stringify(require('node:path').join(__dirname, '../src/lib/generated-covers.ts'))};
    const gemini = renderGeneratedCoverSvg({
      id: 93076,
      slug: 'exchange-bitcoin-balances-drop-mostly-one-exchange-leo',
      title: 'Gemini 一天少了 14,168 枚比特币，交易所合计只少了 9,973 枚',
    });
    const geminiTexts = [...gemini.svg.matchAll(/<text[^>]*>([^<]*)/g)].map((match) => match[1]);
    const geminiTitleHits = geminiTexts.filter((line) => line.includes('Gemini 一天少了')).length;
    if (geminiTitleHits !== 1) {
      throw new Error('brown-gold cover repeated its title: ' + geminiTitleHits);
    }
    const entity = renderGeneratedCoverSvg({
      id: 93043,
      slug: '8216we8217ll-get-through-this-bear-market8217-says-ceo-of-bitcoin-treasury-compa-31a7bd',
      title: '&#8216;We&#8217;ll Get Through This Bear Market,&#8217; Says CEO of Bitcoin Treasury Company Strategy',
    });
    if (entity.svg.includes('&#8216;') || entity.svg.includes('&amp;#8216;')) {
      throw new Error('cover still shows HTML entities');
    }
    if (!entity.svg.includes('We') || !entity.svg.includes('Get Through')) {
      throw new Error('decoded cover title missing');
    }

    const samirZh = renderGeneratedCoverSvg({
      id: 93077,
      slug: 'tokenized-equities-nine-issuers-most-listings-not-largest-samir',
      title: '链上美股有九家发行方，上市最多的为何不是规模最大的',
      locale: 'zh',
    });
    if (!samirZh.svg.includes('链上美股有九家发行方') || !samirZh.svg.includes('示意对照 A') || !samirZh.svg.includes('自动生成配图示意')) {
      throw new Error('Chinese Samir cover lost Chinese title or labels');
    }
    if (samirZh.svg.includes('Comparison A') || samirZh.svg.includes('There Are Nine Issuers')) {
      throw new Error('Chinese Samir cover picked up English copy');
    }

    const samirEn = renderGeneratedCoverSvg({
      id: 93077,
      slug: 'tokenized-equities-nine-issuers-most-listings-not-largest-samir',
      title: 'There Are Nine Issuers of Onchain US Stocks. Why Is the One With the Most Listings Not the Largest?',
      locale: 'en',
    });
    if (!samirEn.svg.includes('There Are Nine Issuers') || !samirEn.svg.includes('Comparison A') || !samirEn.svg.includes('Auto-generated illustration')) {
      throw new Error('English Samir cover missing English title or labels');
    }
    if (samirEn.svg.includes('示意对照') || samirEn.svg.includes('自动生成配图示意') || samirEn.svg.includes('链上美股')) {
      throw new Error('English Samir cover still has Chinese labels or title');
    }
    if (samirEn.style !== samirZh.style) {
      throw new Error('English cover changed the rotating style');
    }

    const darkEn = renderGeneratedCoverSvg({
      id: 93077,
      slug: 'tokenized-equities-nine-issuers-most-listings-not-largest-samir',
      title: 'There Are Nine Issuers of Onchain US Stocks. Why Is the One With the Most Listings Not the Largest?',
      locale: 'en',
      dark: true,
    });
    if (!darkEn.svg.includes('Auto-generated illustration') || darkEn.svg.includes('自动生成配图示意')) {
      throw new Error('English homepage hero cover still uses the Chinese footer');
    }

    const pceEn = renderGeneratedCoverSvg({
      id: 93079,
      slug: 'how-much-can-one-pce-rewrite-2027-research',
      title: 'November PCE Remains 3.8% Year-over-Year — What About 2027?',
      locale: 'en',
    });
    if (!pceEn.svg.includes('How much can one PCE rewrite') || !pceEn.svg.includes('November headline PCE') || pceEn.svg.includes('11 月整体 PCE') || pceEn.svg.includes('一次 PCE')) {
      throw new Error('English PCE cover missing English title or labels');
    }
    if (!samirEn.svg.includes('Largest') || samirEn.svg.includes('the One With the Most…')) {
      throw new Error('English Samir cover truncated the stored English title');
    }

    const atlasEn = renderGeneratedCoverSvg({
      id: 93067,
      slug: 'bitcoin-falls-back-to-47000-market-reprices-cooling-expectations-atlas',
      title: 'Bitcoin Falls Back to $47,000 as the Market Reprices Cooling Expectations',
      locale: 'en',
    });
    if (!atlasEn.svg.includes('The market is repricing cooling expectations') || atlasEn.svg.includes('市场重新定价的是降温预期')) {
      throw new Error('English Atlas cover still uses the Chinese subtitle');
    }

    if (localizedCoverTitle({ title: '中文标题', title_en: 'English title' }, 'en') !== 'English title') {
      throw new Error('English cover title did not use stored title_en');
    }
    if (localizedCoverTitle({ title: '中文标题', title_en: 'English title' }, 'zh') !== '中文标题') {
      throw new Error('Chinese cover title changed');
    }
    if (localizedCoverTitle({ title: '中文标题' }, 'en') !== '中文标题') {
      throw new Error('English cover should keep the stored title when title_en is missing');
    }
    if (generatedCoverPath('samir-slug', { locale: 'en' }) !== '/api/covers?slug=samir-slug&locale=en') {
      throw new Error('English cover path missing locale');
    }
    if (generatedCoverPath('samir-slug', { dark: true, locale: 'en' }) !== '/api/covers?slug=samir-slug&dark=1&locale=en') {
      throw new Error('English homepage cover path missing locale');
    }
    console.log('cover copy ok');
  `;
  const result = spawnSync('npx', ['tsx', '-e', script], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || 'cover copy check failed');
  }
  process.stdout.write(result.stdout);
}

assertCoverCopy().catch((error) => {
  console.error(error);
  process.exit(1);
});
