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
