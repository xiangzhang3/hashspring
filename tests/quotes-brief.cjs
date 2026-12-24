const assert=require('node:assert/strict'), fs=require('node:fs'), ts=require('typescript');
let now=Date.now(),calls=0,offline=false;
function load(path){
 const exports={};
 const code=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{module:1,target:9}}).outputText;
 new Function('exports','require','Date','fetch',code)(exports,n=>n==='next/server'?require(n):load(n.slice(2)),
 class extends Date{static now(){return now}},async()=>{
  calls++;
  if(offline)throw Error();
  return Response.json([row(10000),{...row(600000),id:'ethereum'}]);
 });
 return exports;
}
function row(age){return {id:'bitcoin',current_price:123.45,price_change_percentage_24h:1,last_updated:new Date(now-age).toISOString()}}
async function run(){
 const {GET}=load('app/api/prices/route');
 const get=type=>GET({nextUrl:new URL('https://example.org/?type='+type)});
 const [a,b]=await Promise.all([get('simple'),get('markets')]);
 assert.equal(calls,1);
 assert.equal(a.headers.get('X-Price-Fresh'),'true');
 const simple=await a.json();
 assert.equal(simple.bitcoin.usd,(await b.json())[0].current_price);
 assert.equal(simple.ethereum,undefined);
 offline=true;now+=40000;
 assert.equal((await get('markets')).headers.get('X-Price-Fresh'),'stale');
 now+=300000;
 assert.equal((await get('simple')).status,503);
 const {briefSize}=load('lib/brief-size');
 assert.deepEqual([400,900,1900,4000].map(n=>briefSize('新'.repeat(n)).min),[200,300,500,800]);
 const {checkedBrief,paragraphs}=load('lib/server/news-brief');
 assert.equal(paragraphs('<script type="application/ld+json">{"@type":"NewsArticle","articleBody":"example"}</script>'),'example');
 const output={en:['alpha','beta','gamma'].map(w=>(w+' ').repeat(70)),fil:['ulat','balita','ayon'].map(w=>(w+' ').repeat(35)),zh:['文'.repeat(70),'報'.repeat(70),'新'.repeat(59)]};
 assert(!checkedBrief(output,'evidence'));
 output.zh[2]+='聞';
 assert(checkedBrief(output,'evidence'));
 output.en[2]='gamma '.repeat(59);
 assert(!checkedBrief(output,'evidence'));
 output.en[2]+='gamma';
 assert(checkedBrief(output,'evidence'));
 output.zh[2]+='999';
 assert(!checkedBrief(output,'evidence'));
 console.log('PASS shared prices, expiry, four lengths, article extraction, 199/200, unsupported numbers');
}
run().catch(e=>{console.error(e);process.exitCode=1});
const {reviewedPatch}=require('../scripts/review-briefs.cjs');
const previous={body_zh:'短訊',body_en:'edited '.repeat(210),body_fil:'iniulat '.repeat(120)};
const patch=reviewedPatch(previous,{body_zh:'經'.repeat(200),body_en:'replace',body_fil:'replace'});
assert.deepEqual(Object.keys(patch),['body_zh']);
assert.throws(()=>reviewedPatch(previous,{body_zh:'文'.repeat(199)}));
