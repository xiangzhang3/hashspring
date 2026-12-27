const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const rows = [236,210,80,240,220].map((n,i)=>({id:i+1,title:'测试',body_zh:'文'.repeat(n),body_en:i===4?'original '.repeat(250):null}));
const translations = [171,152,50,200,220].map((n,i)=>({id:String(i+1),title:'Headline',content:'word '.repeat(n)}));
rows[3].title_en='Existing';
const writes = [];
const deps = {
  '@/lib/server/article-translate': {translateMissingArticleEnglish:async()=>({translated:1,errors:0})},
  'next/server': {NextResponse:Response},
  '@/lib/api/translation-provider': {requestTranslation:async()=>Response.json({content:[{text:JSON.stringify([...translations].reverse())}]})}
};
async function mockFetch(url, options){
  const u=new URL(url);
  if(options.method==='PATCH'){
    writes.push([u.searchParams.get('id'), JSON.parse(options.body)]);
    return new Response(null,{status:204});
  }
  return Response.json(u.pathname.endsWith('/flash_news')&&u.searchParams.get('or')?.includes('body_en.is.null')?rows:[]);
}
function load(path){
  const exports={};
  const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:1,target:9}}).outputText;
  new Function('exports','require','process','fetch',code)(exports,n=>deps[n],{env:{CRON_SECRET:'test',SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_KEY:'mock',OPENAI_API_KEY:'test'}},mockFetch);
  return exports;
}
deps['@/lib/brief-size']=load('src/lib/brief-size.ts');
load('src/app/api/cron/translate/route.ts').GET(new Request('https://mock.invalid',{headers:{authorization:'Bearer test'}})).then(res=>{
  assert.equal(res.status,200);
  assert.deepEqual(writes.map(([id])=>id),['eq.4','eq.5']);
  assert.equal(writes[0][1].title_en,undefined);
  assert.equal(writes[0][1].body_en,translations[3].content);
  assert.deepEqual(writes[1][1],{title_en:'Headline'});
  console.log('PASS: short sources, 200-word boundary, rejected short translations, existing body preserved');
}).catch(err=>{console.error(err);process.exitCode=1});
