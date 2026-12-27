const assert=require('node:assert/strict'), fs=require('node:fs'), ts=require('typescript');
let now=Date.now(),calls=0,spotCalls=0,offline=false,mode="normal";
function load(path){
 const exports={};
 const code=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{module:1,target:9}}).outputText;
 new Function('exports','require','Date','fetch',code)(exports,n=>n==='next/server'?require(n):load(n.slice(2)),
 class extends Date{static now(){return now }},async(url,opts)=>{
  if(url.includes('openapi.lbank.com')){
    spotCalls++;
    assert.equal(opts.headers['ex-timestamp'].length,19);
    assert.deepEqual(JSON.parse(opts.body),{category:'spot',symbols:['BTCUSDT','ETHUSDT']});
    if(offline||mode==='timeout')throw Error('timeout');
    const ts=String(now-(mode==='old'?300000:1000));
    return Response.json({code:200,data:{list:[
      {symbol:'btc_usdt',lastPrice:mode==='bad'?'123456':'125',openPrice24:'100',ts},
      {symbol:'ETHUSDT',lastPrice:'122',openPrice24:'121',ts}
    ]}});
  }
  calls++;
  if(offline||mode==='onlySpot')throw Error();
  if(mode!=='normal')return Response.json([row(10000),{...row(10000),id:'ethereum'},{...row(10000),id:'solana'},
    {...row(10000),id:'tether',current_price:0.99,price_change_percentage_24h:0}]);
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
 assert.equal(spotCalls,1);
 assert.equal(simple.bitcoin.usd,123.45); // missing USDT rate
 mode='live'; now+=31000;
 const prices=await (await get('simple')).json();
 assert.equal(prices.bitcoin.usd,123.75);
 assert.equal(prices.bitcoin.usd_24h_change,25);
 assert.equal(prices.ethereum.price_source,'lbank');
 assert.equal(prices.solana.usd,123.45);
 assert.equal((await (await get('markets')).json())[0].current_price,prices.bitcoin.usd);
 for(mode of ['bad','old','timeout']){
   now+=31000;
   const fallback=await (await get('simple')).json();
   assert.equal(fallback.bitcoin.usd,123.45);
   assert.equal(fallback.ethereum.price_source,mode==='bad'?'lbank':'coingecko');
 }
 offline=true;now+=40000;
 assert.equal((await get('markets')).headers.get('X-Price-Fresh'),'stale');
 now+=300000;
 assert.equal((await get('simple')).status,503);
 offline=false;mode='onlySpot';now+=31000;
 const native=await (await get('display')).json();
 assert.deepEqual(native.map(row=>[row.id,row.current_price,row.display_currency]),[['bitcoin',125,'USDT'],['ethereum',122,'USDT']]);
 assert.equal(native[0].market_cap,undefined);
 assert.equal((await get('simple')).status,503);
 assert.equal((await get('markets')).status,503);
 const {briefSize,bodyMeetsLengthRule,englishWords,sourceMeasure}=load('lib/brief-size');
 assert.deepEqual([400,900,1900,4000].map(n=>briefSize('新'.repeat(n)).min),[200,300,500,800]);
 assert.equal(sourceMeasure('Bitcoin slips back to $47,000 after inflation data').lang,'en');
 assert.equal(englishWords('one two three'),3);
 assert.equal(bodyMeetsLengthRule('short source text here','short source text here','en'),true);
 assert.equal(bodyMeetsLengthRule(('word ').repeat(220),('word ').repeat(199),'en'),false);
 assert.equal(bodyMeetsLengthRule(('word ').repeat(220),('word ').repeat(200),'en'),true);
 assert.equal(bodyMeetsLengthRule('短'.repeat(180),'短'.repeat(40),'zh'),true);
 assert.equal(bodyMeetsLengthRule('長'.repeat(220),'短'.repeat(199),'zh'),false);
 const {checkedBrief,paragraphs,bodiesMeetLengthRule}=load('lib/server/news-brief');
 const html='<article><p>Recommended card that should not win extraction because it is short.</p></article><article><p>'+('The main report explains the market move with enough detail for readers. ').repeat(4)+'</p></article>';
 assert(paragraphs(html).includes('main report explains'));
 assert.equal(paragraphs('<script type="application/ld+json">{"@type":"NewsArticle","articleBody":"example body from structured data"}</script>'),'example body from structured data');
 const longSource=('evidence ').repeat(220);
 const output={en:['alpha','beta','gamma'].map(w=>(w+' ').repeat(70)),zh:['文'.repeat(70),'報'.repeat(70),'新'.repeat(60)]};
 assert(checkedBrief(output,longSource,longSource));
 output.en[2]='gamma '.repeat(10);
 assert(!checkedBrief(output,longSource,longSource));
 const short={en:['Ondo Finance will explore tokenized Japanese ETFs with a Mizuho affiliate.'],zh:['Ondo Finance 將與瑞穗子公司探索日本 ETF 代幣化。']};
 assert(checkedBrief(short,'Ondo Finance and Mizuho affiliate to explore tokenization','Ondo Finance and Mizuho affiliate to explore tokenization of Japanese ETFs'));
 assert.equal(bodiesMeetLengthRule('長'.repeat(220), {body_en:'short english body', body_zh:'短'.repeat(40)}), false);
 assert.equal(bodiesMeetLengthRule('短'.repeat(59), {body_en:'Bitcoin ETF single day net inflow of $68.85 million.', body_zh:'短'.repeat(59)}), true);
 console.log('PASS shared prices, expiry, length rule, article extraction, bilingual briefs without Filipino');
}
run().catch(e=>{console.error(e);process.exitCode=1});
