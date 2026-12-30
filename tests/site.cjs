const assert=require('node:assert/strict'), http=require('node:http'),{spawn}=require('node:child_process');
require('tsx/cjs');
const {inspectDocument}=require('../src/lib/server/publication-check');
const row={title:'Coldcard exploit sparks Bitcoin flight, ‘bullish’ crypto consolidation: Hodler’s Digest, August 2',content_hash:'coldcard-exploit-sparks-bitcoin-flight-bullish-cry-5de13ed8',pub_date:new Date().toISOString(),title_en:'Coldcard exploit sparks Bitcoin flight, ‘bullish’ crypto consolidation: Hodler’s Digest, August 2',lang:'en',body_en:'Historical report on bitcoin markets and the Coldcard incident. '.repeat(24),description:'Historical description.',source:'Test',category:'BTC'};
let posts=0,lastWrite;
const db=http.createServer((req,res)=>{
 res.setHeader('Content-Type','application/json');
 if(req.method==='POST'){
   posts++;
   let body='';
   req.on('data',part=>body+=part);
   req.on('end',()=>{lastWrite=JSON.parse(body);
   res.end(req.url.includes('rpc/revise_analysis')?'true':'[{}]');});
   return;
 }
 const flash=req.url.startsWith('/rest/v1/flash_news');
 if(req.method==='HEAD')res.setHeader('content-range','0-0/'+(flash?12064:4784));
 const q=new URL(req.url,'http://localhost').searchParams;
 const matches=q.has('or') || q.get('content_hash')==='eq.'+row.content_hash || !q.has('content_hash');
 res.end(JSON.stringify(flash&&matches?[row]:[]));
});
const host='http://127.0.0.1:34721';
const slugs=['coldcard-exploit-sparks-bitcoin-flight-bullish-crypto-consol-coldcard',row.content_hash,'anthropic-has-a-new-top-ranked-claude-so-why-did-i-7023ffbc','chainflip-users-face-frozen-withdrawals-after-486--5c48d6f5','crypto-fear-and-greed-index-16-days-of-panic-but-i-6c14e364'];
db.listen(34822,'127.0.0.1',async()=>{
 const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','34721','-H','127.0.0.1'],{env:{PATH:process.env.PATH,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',SUPABASE_URL:'http://127.0.0.1:34822',SUPABASE_SERVICE_KEY:'local-fixture',ADMIN_PASSWORD:'local-fixture',CRON_SECRET:'fixture'},stdio:'inherit'});
 try{
 for(let i=0;i<80;i++){try{await fetch(host+'/robots.txt');break}catch{await new Promise(r=>setTimeout(r,100))}}
 for(const slug of slugs)for(const lang of ['en','zh','fil']){
   const api=await fetch(host+'/api/flash-news?locale='+lang+'&slug='+slug);
   assert.equal(api.status,200,slug);
   const item=await api.json();
   assert(item.title && item.body, JSON.stringify({lang,slug,item}).slice(0,500));
   const page=await fetch(host+'/'+lang+'/flash/'+slug);
   assert.equal(page.status,200,slug);
   const html=await page.text();
   if (slug===row.content_hash && lang==='en') {
     const canonical='/en/flash/'+item.id;
     assert.equal(inspectDocument(html,canonical,false).outcome,'ok');
   }
   assert(html.includes(item.title.slice(0,7)),slug);
   assert(!html.includes('Article Not Found'));
 }
 for(const suffix of ['.', '%E3%80%82']){
   const original='/en/flash/'+row.content_hash;
   const copied=await fetch(host+original+suffix+'?src=x',{redirect:'manual'});
   assert.equal(copied.status,308);
   const canonical=new URL(copied.headers.get('location'));
   assert.equal(canonical.pathname,original);
   assert.equal(canonical.search,'?src=x');
 }
 const reader=host+'/api/analysis-reader?kind=flash&locale=en&id='+row.content_hash;
 const readable=await fetch(reader);
 assert.equal(readable.status,200);
 const text=await readable.text();
 assert.match(text,/Historical report on bitcoin markets/);
 assert.match(text,/href="\/en\/flashnews"/);
 assert.doesNotMatch(text,/<script/);
 const json=await (await fetch(reader+'&format=json&recovery=dom&translated=1')).json();
 assert.equal(json.title,row.title_en);
 assert.match(json.body,/Historical report on bitcoin markets/);
 assert.equal((await fetch(reader+'%2Finvalid')).status,404);
 const daily=await (await fetch(host+'/en/daily')).text();
 assert(daily.includes('Coldcard exploit')&&daily.includes('/en/feed.xml'));
 const news=await (await fetch(host+'/news-sitemap.xml')).text();
 assert(news.includes('<news:language>en')&&!news.includes('<news:language>zh'));
 assert.equal((await fetch(host+'/api/newsletter',{method:'POST'})).status,410);
 assert((await (await fetch(host+'/sitemap-archive/en-index.xml')).text()).includes('/en-flash-0.xml'));
 const detail=await (await fetch(host+'/en/flash/'+slugs[0])).text();
 assert(!detail.includes('| HashSpring | HashSpring'));
 const index=await (await fetch(host+'/sitemap-archive/index.xml')).text();
 assert.equal(index.split('<sitemap>').length-1,35);
 const chunk=await (await fetch(host+'/sitemap-archive/flash-0.xml')).text();
 const main=await (await fetch(host+'/sitemap.xml')).text();
 assert(main.includes('consol-5de13ed8') && !chunk.includes('consol-5de13ed8'), 'recent URLs belong only in the main sitemap');
 assert.equal((await fetch(host+'/api/admin/editor',{method:'POST'})).status,401);
 assert.equal((await fetch(host+'/api/cron/fetch-news?manual=1')).status,401);
 const copy={title:'本地審核',title_en:'Local review',content:'本地測試內容'.repeat(100),content_en:'Local review only. '.repeat(80)};
 const editor=(text,extra={})=>fetch(host+'/api/admin/editor',{method:'POST',headers:{Origin:host,Cookie:'hs_admin=local-fixture','Content-Type':'application/json'},body:JSON.stringify({action:'publish',reviewed:true,copy,text:text+' '+copy.content,...extra})});
 assert.equal((await editor('草稿')).status,400);
 assert.equal((await editor('新闻',{reviewed:false})).status,400);
 assert.equal((await fetch(host+'/api/admin/editor',{method:'POST',headers:{Origin:'https://untrusted.invalid',Cookie:'hs_admin=local-fixture','Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await editor('分析',{author:'Unknown'})).status,400);
 assert.equal(posts,0);
 for(const kind of ['快讯','新闻','分析']){
   const result=await editor(kind,kind==='分析'?{author:'Layla Noor'}:{});
   assert.equal(result.status,200,await result.text());
   assert.equal(lastWrite.author,kind==='分析'?'Layla Noor':kind==='新闻'?'HashSpring':undefined);
 }
 assert.equal((await editor('分析',{original:{slug:'test'}})).status,200);
 assert.equal(posts,4);
 console.log('PASS editorial review gates and mocked writes');
 console.log('PASS 15 pages + 15 APIs + archive maps + access checks');
 }catch(e){console.error(e);process.exitCode=1}finally{app.kill();db.close()}
});
