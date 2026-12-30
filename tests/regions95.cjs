const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {setTimeout:wait} = require('node:timers/promises');
const base = 'http://127.0.0.1:3195';
const server = spawn(process.execPath, [require.resolve('next/dist/bin/next'),'start','-H','127.0.0.1','-p','3195'], {
  env: {...process.env, HS_LANGUAGE_PREVIEW:'1', SUPABASE_URL:'http://127.0.0.1:1', SUPABASE_SERVICE_KEY:'mock'},
  stdio:'inherit'
});
async function check() {
  for (let i=0;i<40;i++) {
    if (server.exitCode!==null) throw Error('Server stopped');
    try { await fetch(base,{redirect:'manual'});break; } catch { await wait(150); }
  }
  for (const [country,lang] of Object.entries({TW:'zh',CN:'zh',KR:'ko',JP:'ja',KZ:'ru',MX:'es',BR:'pt',AE:'ar',US:'en',PH:'fil'})) {
    const res=await fetch(base+'/?from=test',{redirect:'manual',headers:{'x-vercel-ip-country':country}});
    assert.equal(res.status,307);
    assert.equal(new URL(res.headers.get('location')).pathname,'/'+lang);
    assert.match(res.headers.get('location'),/from=test/);
  }
  const override=await fetch(base,{redirect:'manual',headers:{cookie:'hs-lang=en','x-vercel-ip-country':'JP'}});
  assert.equal(new URL(override.headers.get('location')).pathname,'/en');
  for(const code of ['ko','ja','ru','es','pt','ar']){
    const res=await fetch(base+'/'+code,{redirect:'manual'});
    assert.equal(res.status,200,code+' '+res.headers.get('location'));
    assert.equal(res.headers.get('x-robots-tag'),'noindex');
    const html=await res.text();
    assert.ok(html.includes('lang="'+code+'" dir="'+(code==='ar'?'rtl':'ltr')+'"'));
  }
  console.log('PASS 10 regions, saved language, query, 6 localized previews offline, RTL, noindex');
}
check().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());
