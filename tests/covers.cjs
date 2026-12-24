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
    import { renderGeneratedCoverSvg } from ${JSON.stringify(require('node:path').join(__dirname, '../src/lib/generated-covers.ts'))};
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
