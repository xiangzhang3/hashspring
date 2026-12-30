const assert = require('node:assert/strict');
const {spawn}=require('node:child_process');
require('tsx/cjs');
const {socialImage,cardTitle}=require('../src/lib/share-card');
const base='https://www.hashspring.com';
const testTitle='Bitcoin’s Worst Day Was in February. Its Worst Two Days Were in December.';
const url=socialImage('analysis','en',testTitle,'/api/covers?slug=old');
assert.equal(new URL(url).pathname,'/share/card.png');
assert.equal(new URL(url).searchParams.get('title'),testTitle);
assert.equal(socialImage('analysis','en',testTitle,'/figures/news.jpg'),base+'/figures/news.jpg');
for(const src of ['/api/covers?slug=1','/figures/foo.svg','javascript:x','//other.com/x.jpg','https://x.invalid/p.jpg','/admin/a.png'])
  assert.equal(socialImage('analysis','en',testTitle,src),url);
assert.equal(cardTitle('   <b>研究</b>   &   ETH '),'研究 & ETH');
assert.equal(Array.from(cardTitle('界'.repeat(70))).length,56);
const host='http://127.0.0.1:36173';
const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','36173','-H','127.0.0.1'],{env:{PATH:process.env.PATH,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1'},stdio:'inherit'});
(async()=>{
  try{
    for(let n=0;n<70;n++){try{await fetch(host+'/robots.txt');break}catch{await new Promise(r=>setTimeout(r,120))}}
    for(const [lang,kind,title] of [['en','analysis',testTitle],['fil','flash','Paano naglipat ng pondo ang limang wallet sa loob ng 96 segundo?'],['zh','analysis','年初买入市值前十的山寨币，7,000 美元还剩 3,629 美元'],['en','flash','x'.repeat(300)]]) {
      const path=socialImage(kind,lang,title).slice(base.length);
      const r=await fetch(host+path,{redirect:'manual',headers:{'User-Agent':'Twitterbot/1.0'}});
      if(r.status===302 && lang==='zh'){assert.equal(r.headers.get('location'),base+'/og-image.png');console.log('CJK fallback');continue}
      assert.equal(r.status,200);
      assert.equal(r.headers.get('content-type'),'image/png');
      const bytes=Buffer.from(await r.arrayBuffer());
      assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1200,630]);
      assert(bytes.length>5000&&bytes.length<5000000);
      if(process.env.CARD_SAMPLE_DIR)require('node:fs').writeFileSync(process.env.CARD_SAMPLE_DIR+'/'+lang+'-'+kind+'.png',bytes);
      console.log(lang,kind,bytes.length);
    }
  }finally{app.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
