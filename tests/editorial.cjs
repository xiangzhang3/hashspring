const assert=require('node:assert/strict');
require('tsx/cjs');
const {findArchiveMatch,lookupArchive,resolveFlash,lookupFilter}=require('../src/lib/flash-lookup');
const {generateSeoSlug}=require('../src/lib/seo');
const {parseCommand,validateCopy}=require('../src/lib/editor');
const {probeFlashBySlug}=require('../src/lib/server/flash-content');
const cold={title:'Coldcard exploit sparks Bitcoin flight, ‘bullish’ crypto consolidation: Hodler’s Digest, August 2',content_hash:'coldcard-exploit-sparks-bitcoin-flight-bullish-cry-5de13ed8'};
const alias='coldcard-exploit-sparks-bitcoin-flight-bullish-crypto-consol-coldcard';
const samples=[cold,{title:'Market overview',content_hash:'market_overview_20260405'},{title:'Report',content_hash:'h0196460d7641'},{title:'中文',content_hash:'hzqlz6'},{title:'A different headline',content_hash:'some-alt-title-12345678'}];
async function test(){
 for(const row of samples){
   const slug=generateSeoSlug(row.title,row.content_hash);
   const legacy=slug.replace(/-[a-f0-9]{8}$/, '-'+row.content_hash.replace(/^h/,'').slice(0,8));
   for(const id of [slug,legacy,row.content_hash]){
     const filter=lookupFilter(id);
     assert(filter.slice(1,-1).split(',').some(term=>{
       const [key,op,value]=term.split('.');
       return op==='eq'?row[key]===value:new RegExp('^'+value.replaceAll('*','.*')+'$').test(row[key]);
     }));
     assert.equal(resolveFlash(samples,id),row);
   }
 }
 assert.equal(resolveFlash(samples,alias),cold);
 assert.equal(resolveFlash([cold,{...cold,content_hash:cold.content_hash.slice(0,-8)+'22222222'}],alias),undefined);
 assert.equal(lookupFilter('bad,query'),null);
 let probes=0;
 assert.equal(await findArchiveMatch(alias,async query=>{
   probes++;
   const params=new URL(query,'http://localhost').searchParams;
   assert.equal(params.get('select'),'content_hash,title,title_en');
   assert(!params.has('content_hash'));
   return [cold];
 }),cold);
 assert.equal(probes,1);
 assert.equal(await findArchiveMatch(alias,async()=>undefined),undefined);
 assert.equal(await findArchiveMatch(alias,async()=>[]),null);
 // An archived hit should cost only one index request, including in zh.
 // Failed checks must yield to the regional reader, without edge retries.
 const originalFetch=global.fetch;
 const originalEnv=process.env;
 try {
   process.env={SUPABASE_URL:'http://localhost',SUPABASE_SERVICE_KEY:'fixture'};
   const requests=[];
   global.fetch=async url=>{
     requests.push(new URL(url).searchParams.get('select'));
     return Response.json([cold]);
   };
   assert.equal(await probeFlashBySlug(alias,'zh'),'ok');
   assert.deepEqual(requests,['content_hash,title,title_en']);
   global.fetch=async()=>{requests.push('timeout');throw new DOMException('timeout','TimeoutError')};
   assert.equal(await probeFlashBySlug(alias,'en'),'unavailable');
   assert.deepEqual(requests,['content_hash,title,title_en','timeout']);
 } finally {
   global.fetch=originalFetch;
   process.env=originalEnv;
 }
 assert.equal(await lookupArchive(alias,'*',async()=>undefined),undefined);
 assert.equal(await lookupArchive(alias,'*',async()=>[]),null);
 let count=0;
 assert.equal(await lookupArchive(alias,'*',async q=>{
 count++;
 if(q.includes('offset=0'))return Array.from({length:500},(_,i)=>({content_hash:'coldcard-'+i,title:'Another'}));
 return [cold];
 }),cold);
 assert.equal(count,3);
 for(const k of ['新闻','快讯','分析','草稿'])assert.equal(parseCommand(k+' '+ '资料'.repeat(350)).kind,k);
 assert.throws(()=>parseCommand('分析 材料不足'));
 assert.throws(()=>validateCopy({title:'<b>'},'新闻'));
 assert.throws(()=>parseCommand('删除 '+ '资料'.repeat(350)));
 console.log('Archive links, ambiguous matches, outage, paging, command and validation checks passed');
}
test().catch(e=>{console.error(e);process.exitCode=1});
