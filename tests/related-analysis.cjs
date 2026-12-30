const assert = require('node:assert/strict');
require('tsx/cjs');
const {rankRelated}=require('../src/lib/related-analysis');
function row(id,title,tags=['分析'],date='2026-01-01'){
  return {id,slug:'article-'+id,title,published_at:date,tags};
}
const original=row(1,'特朗普媒体比特币转账');
const related=rankRelated(original,[
  row(9,'Unrelated headline',['分析'],'2026-03-12'), original,
  row(2,'ETH holdings'), row(3,'Trump Media BTC transfer'), row(4,'Trump Media holdings'),
  row(5,'Trump Media Bitcoin transfer follow-up',[],'2026-01-03'),
  row(6,'Bitcoin adoption'), row(7,'Official Trump transfer'),
  {...row(8,'Bitcoin'),slug:original.slug}, row(6,'Bitcoin adoption')
]);
assert.deepEqual(related.map(x=>x.id),[5,3,4,6]);
assert.deepEqual(rankRelated(row(1,'川普签署行政令'),[row(2,'Trump Media holdings'),row(3,'$TRUMP'),row(4,'Donald Trump Jr')]),[]);
assert.deepEqual(rankRelated(row(4,'储备',['Fed']),[row(5,'Rates',['fed']),row(6,'US markets',['分析'])]).map(r=>r.id),[5]);
console.log('PASS matching events, follow-ups, people, assets, precise tags, exclusions and de-duplication');

const {filipinoBody,articleEditions}=require('../src/lib/article-editions');
const copy={title:'Market',content:'The latest report',title_fil:'Ulat',content_html_fil:'<p>The  latest report</p>'};
assert.deepEqual(articleEditions(copy),['en']);
const local={...copy,content_fil:'Ang pinakahuling ulat'};
assert.deepEqual(articleEditions(local),['en','fil']);
assert.deepEqual(filipinoBody(local),{content:local.content_fil,html:''});
assert.deepEqual(articleEditions({...copy,content_html_fil:'<p>&nbsp;</p>'}),['en']);
