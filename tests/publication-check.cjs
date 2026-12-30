const assert = require('node:assert/strict');
require('tsx/cjs');
const {balanceArchiveFragment} = require('../src/lib/server/archive-fragment');
const clipped = '<div class="news_detail"><p>Archived text.</p><p><img src="/badge"></p><p style="margin-top:4px">';
const fixed = balanceArchiveFragment(clipped);
assert.match(fixed,/Archived text\./);
assert.match(fixed,/<\/div>$/);
assert.equal(balanceArchiveFragment(fixed),fixed);
const intact='<div><p>Text</p><table><tbody><tr><td>1</td></tr></tbody></table></div>';
assert.equal(balanceArchiveFragment(intact),intact);
const {storyPath,inspectDocument,runPublicationChecks} = require('../src/lib/server/publication-check');
const {GET} = require('../src/app/api/cron/check-publications/route');
const job = {kind:'flash',locale:'en',content_hash:'whale-4f1e19ad',source_title:'China Merchants Bank',live_at:'2026-12-30T05:00:00Z',attempt:1,details:[]};
const path = storyPath(job);
assert.equal(path,'/en/flash/china-merchants-bank-4f1e19ad');
assert.throws(()=>storyPath({...job,locale:'//example.org'}));
assert.throws(()=>storyPath({...job,kind:'analysis',slug:'..'}));
const doc = (content,slug=path.slice(10))=>'<html><head><link rel="canonical" href="https://www.hashspring.com'+path+'"></head><body><main><article data-hs-story="'+slug+'"><h1>Title</h1>'+content+'</article></main></body></html>';
const body = '<div class="article-body"><p>Published.</p></div>';
assert.equal(inspectDocument(doc(body),path,false).outcome,'ok');
assert.equal(inspectDocument(doc(body),path,true).outcome,'fallback');
assert.equal(inspectDocument(doc(body,'wrong'),path,false).outcome,'failed');
assert.equal(inspectDocument(doc('<div data-hs-summary="true">Summary</div>'),path,false).outcome,'summary');
assert.equal(inspectDocument(doc('<div hidden>'+body+'</div>'),path,false).outcome,'failed');
assert.equal(inspectDocument(doc('<script>'+body+'</script>'),path,false).outcome,'failed');
assert.equal(inspectDocument(doc(body).replace('Title','Something went wrong'),path,false).outcome,'failed');
assert.equal(inspectDocument(doc(body).replace('data-hs-story','data-hs-pending="true" data-hs-story'),path,false).outcome,'pending');
async function test(){
  const old = global.fetch;
  const env = process.env;
  try {
    process.env={CRON_SECRET:'fixture',SUPABASE_URL:'http://localhost',SUPABASE_SERVICE_KEY:'fake'};
    assert.equal((await GET(new Request('http://localhost'))).status,401);
    let ready=0;
    const saved=[];
    global.fetch=async(url,config)=>{
      if(url.includes('rpc/hs_claim'))return Response.json(Array.from({length:6},(_,i)=>({...job,check_id:i+1})));
      if(config.method==='PATCH'){saved.push(JSON.parse(config.body));return Response.json([{id:1}]);}
      assert.equal(url,'https://www.hashspring.com'+path);
      assert.equal(config.headers.Authorization,undefined);
      assert.equal(config.redirect,'manual');
      ready++;
      return new Response(ready===2?'unavailable':doc(body),{status:ready===2?503:200});
    };
    const result=await runPublicationChecks();
    assert.deepEqual(result,{totals:{ok:5,failed:1},unfinished:0});
    assert.equal(saved.length,6);
    assert(saved.find(x=>x.details[0].reason==='http-503'));
    assert(!JSON.stringify(saved).includes('Published.'));
    console.log('PASS authenticated publication queue, URL isolation, visible text, summary, pending, fallback, 503 and stored metadata');
  } finally {global.fetch=old;process.env=env;}
}
test().catch(e=>{console.error(e);process.exitCode=1});
