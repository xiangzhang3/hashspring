// Run from the project root. Read-only by default. Each draft is reviewed separately.
// node scripts/review-briefs.cjs scan [offset]
// node scripts/review-briefs.cjs draft <content_hash> > /private/tmp/review.json
// node scripts/review-briefs.cjs apply /private/tmp/review.json <approved_hash>
const fs=require('node:fs'),ts=require('typescript');
function load(path){
  const exports={};
  const code=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{module:1,target:9}}).outputText;
  new Function('exports','require',code)(exports,n=>{
    if(!n.startsWith('@/'))throw Error('Unexpected dependency');
    return load(n.slice(2));
  });
  return exports;
}
const {chineseLength,englishWords,bodyMeetsLengthRule}=load('lib/brief-size');
const {makeBrief}=load('lib/server/news-brief');
const {SUPABASE_URL:url,SUPABASE_SERVICE_KEY:key}=process.env;
async function query(params,patch){
  if(!url || !key)throw Error('Missing Supabase configuration');
  const q=new URLSearchParams({...params,source_type:'eq.rss',select:'content_hash,title,description,link,body_zh,body_en,body_fil,pub_date'});
  const res=await fetch(url+'/rest/v1/flash_news?'+q,{
    method:patch?'PATCH':'GET',redirect:'error',signal:AbortSignal.timeout(20000),
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},
    body:patch?JSON.stringify(patch):undefined
  });
  if(!res.ok)throw Error('Archive request failed '+res.status);
  return res.json();
}
const fields=['body_zh','body_en','body_fil'];
function reviewedPatch(previous,draft){
  const patch={};
  for(const field of fields){
    const old=previous[field]||'',next=draft[field];
    if(field==='body_fil')continue;
    if(field==='body_zh'?chineseLength(old)>=200:englishWords(old)>=200)continue;
    if(typeof next!=='string'||/[<>]/.test(next)||(field==='body_zh'?!bodyMeetsLengthRule(previous.body_zh||previous.body_en||'', next, 'zh'):!bodyMeetsLengthRule(previous.body_en||previous.body_zh||'', next, 'en')))throw Error('Invalid draft');
    patch[field]=next;
  }
  if(!Object.keys(patch).length)throw Error('Already complete');
  return patch;
}
async function run([action,arg,approved]){
  if(action==='scan'){
    const offset=Number(arg||0);
    if(!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid offset');
    const rows=await query({offset,limit:100,order:'pub_date.asc,content_hash.asc'});
    console.log(JSON.stringify({next:rows.length===100?offset+100:null,short:rows.filter(r=>chineseLength(r.body_zh||'')<200||englishWords(r.body_en||'')<200).map(r=>r.content_hash)}));
    return;
  }
  const id=action==='apply'?approved:arg;
  if(!id||!/^[a-z0-9_-]+$/i.test(id))throw Error('Single content hash required');
  const filter={content_hash:'eq.'+id};
  const [row]=await query(filter);
  if(!row)throw Error('RSS entry missing');
  if(action==='draft'){
    const draft=await makeBrief(row,'');
    if(!draft)throw Error('Insufficient source or invalid output. Leave pending.');
    console.log(JSON.stringify({previous:row,draft:reviewedPatch(row,draft)},null,2));
    return;
  }
  if(action!=='apply')throw Error('Choose scan, draft or apply');
  const {previous,draft}=JSON.parse(fs.readFileSync(arg,'utf8'));
  if(JSON.stringify(previous)!==JSON.stringify(row))throw Error('Record changed. Review again.');
  const patch=reviewedPatch(row,draft);
  for(const k of Object.keys(patch))filter[k]=row[k]===null?'is.null':'eq.'+row[k];
  if((await query(filter,patch)).length!==1)throw Error('Conflict. Review again.');
  console.log('Updated',id);
}
module.exports={load,reviewedPatch};
if(require.main===module)run(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
