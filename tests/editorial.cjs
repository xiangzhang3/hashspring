const ts=require('typescript'),fs=require('fs'),assert=require('node:assert/strict');
function load(name){
 const exports={};
 const js=ts.transpileModule(fs.readFileSync('src/lib/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('exports','require',js)(exports,n=>load(n.replace('./','')));
 return exports;
}
const {lookupArchive,resolveFlash,lookupFilter}=load('flash-lookup');
const {generateSeoSlug}=load('seo');
const {parseCommand,validateCopy}=load('editor');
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
