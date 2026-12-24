const assert=require('node:assert/strict'), fs=require('node:fs'), ts=require('typescript');
function load(path){
  const exports={};
  const code=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{module:1,target:9}}).outputText;
  new Function('exports','require',code)(exports, n=>n.startsWith('@/')?load(n.slice(2)):require(n));
  return exports;
}
const {parseSeenIds, serializeSeenIds, shouldShowToast, isFreshToastItem}=load('lib/flash-toast');
const {pickLocalizedBody, chineseBodyNeedsTranslation}=load('lib/flash-body');
assert.equal(shouldShowToast('flash-1', parseSeenIds('flash-1,flash-2')), false);
assert.equal(shouldShowToast('flash-3', parseSeenIds('flash-1,flash-2')), true);
assert.equal(serializeSeenIds(['a','b','a']), 'a,b');
assert.equal(pickLocalizedBody({body_zh:'中文正文', description:'English description'}, 'zh'), '中文正文');
assert.equal(chineseBodyNeedsTranslation('zh', 'In July, Ondo and SBI Holdings announced a partnership'), true);
assert.equal(chineseBodyNeedsTranslation('zh', '七月，Ondo 與 SBI 宣布合作'), false);
assert.equal(isFreshToastItem('2026-12-23T12:56:21Z', Date.parse('2026-12-24T14:23:00Z')), false);
assert.equal(isFreshToastItem(new Date(Date.parse('2026-12-24T14:40:00Z')).toISOString(), Date.parse('2026-12-24T14:45:00Z')), true);
console.log('PASS toast seen-once helpers and Chinese body preference');
