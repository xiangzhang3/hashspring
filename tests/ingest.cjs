const ts=require('typescript'),fs=require('node:fs'),assert=require('node:assert/strict');
const env={CRON_SECRET:'fixture',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_KEY:'fixture'};
const writes=[],submitted=[];
const feed=Array.from({length:101},(_,i)=>'<item><title>Test headline '+i+'</title><pubDate>'+new Date().toUTCString()+'</pubDate><link>https://feed.invalid/'+i+'</link></item>').join('');
let failBatch=false,allow=true;
async function mock(url,opts={}){
 if(url==='https://feed.invalid')return new Response(feed+feed);
 if(url.includes('api.indexnow.org')){submitted.push(...JSON.parse(opts.body).urlList);return new Response('ok')}
 assert(url.startsWith(env.SUPABASE_URL));
 if(opts.method==='POST'){
   const rows=JSON.parse(opts.body);
   writes.push(rows.length);
   if(failBatch&&writes.length===2)return new Response('fixture',{status:503});
   return Response.json(rows);
 }
 return Response.json([]);
}
function load(path){
 const exports={};
 const code=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{module:1,target:9}}).outputText;
 new Function('exports','require','fetch','process',code)(exports,n=>{
 if(n==='next/server')return require(n);
 if(n.endsWith('translation-provider'))return {};
 if(n.endsWith('news-brief'))return {makeBrief:async()=>allow?{body_en:'word '.repeat(200),body_zh:'新'.repeat(200),body_fil:'ulat '.repeat(200)}:undefined};
 const lib=load(n.slice(2));
 if(n.endsWith('content-sources'))return {...lib,RSS_SOURCES:[{tier:1,name:'Fixture',url:'https://feed.invalid'}],CHINESE_SOURCES:[]};
 return lib;
 },mock,{env});
 return exports;
}
async function run(){
 const {GET}=load('app/api/cron/fetch-news/route');
 env.OPENAI_API_KEY='fixture';
 const gated=load('app/api/cron/fetch-news/route').GET;
 for(const reject of [false,true]){
   failBatch=reject;writes.length=submitted.length=0;
   const r=await gated({headers:new Headers({authorization:'Bearer fixture'})});
   const body=await r.json();
   assert.equal(r.status,reject?503:200);
   assert.deepEqual(writes,[50,50,1]);
   assert.equal(body.published,reject?51:101);
   assert.equal(submitted.length,2*body.published);
   assert.equal(new Set(submitted).size,submitted.length);
 }
 allow=false;writes.length=submitted.length=0;
 const result=await gated({headers:new Headers({authorization:'Bearer fixture'})});
 assert.equal((await result.json()).deferred,101);
 assert.deepEqual(writes,[]);assert.deepEqual(submitted,[]);
 console.log('PASS 101 unique, 101 duplicates, failed second batch excluded');
}
run().catch(e=>{console.error(e);process.exitCode=1})
