const ts=require('typescript'),fs=require('node:fs'),assert=require('node:assert/strict');
const env={CRON_SECRET:'fixture',SUPABASE_URL:'https://fixture.invalid',SUPABASE_SERVICE_KEY:'fixture'};
const writes=[],submitted=[];
const feed=Array.from({length:101},(_,i)=>'<item><title>Test headline '+i+'</title><pubDate>'+new Date().toUTCString()+'</pubDate><link>https://feed.invalid/'+i+'</link><description>Short feed description '+i+' with enough words to publish.</description></item>').join('');
let failBatch=false,allow=true,failOne=false;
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
 if(n==='next/cache')return {revalidatePath(){}};
 if(n.endsWith('translation-provider'))return {};
 if(n.endsWith('news-brief'))return {prepareFlash:async(item)=>{
   if(failOne && item.title.endsWith(' 0')) throw Error('fixture item failure');
   return allow?{body_en:item.description,body_zh:'短訊正文'+item.title,usedFallback:true}:{body_en:'',body_zh:'',reason:'fixture rejected',usedFallback:true};
 }};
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
   failBatch=reject;writes.length=submitted.length=0;allow=true;failOne=false;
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
 allow=true;failOne=true;failBatch=false;writes.length=submitted.length=0;
 const isolated=await gated({headers:new Headers({authorization:'Bearer fixture'})});
 const isolatedBody=await isolated.json();
 assert.equal(isolatedBody.published,100);
 assert.equal(isolatedBody.failures.length,1);
 assert.deepEqual(writes,[50,50]);
 console.log('PASS 101 unique, 101 duplicates, failed second batch excluded, one item failure isolated');
}
run().catch(e=>{console.error(e);process.exitCode=1})
