import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { cardTitle } from '@/lib/share-card';

export const runtime = 'edge';

const labels = {
  zh: ['深度分析', '即時快訊'],
  en: ['ANALYSIS', 'FLASH NEWS'],
  fil: ['PAGSUSURI', 'BALITA'],
};

function draw(title: string, section: string, flash: boolean) {
  const accent = flash ? '#63f3d1' : '#80baff';
  const long = title.length > 72 || (/[\u3400-\u9fff]/.test(title) && title.length > 32);
  return new ImageResponse(
    <div style={{display:'flex', width:'100%', height:'100%', background:'linear-gradient(120deg,#070e21,#102968)', color:'white', padding:'56px 68px', flexDirection:'column', justifyContent:'space-between'}}>
      <div style={{display:'flex', position:'absolute', top:-20, right:-420, width:690, height:690, borderRadius:350, background:flash?'#007f8e':'#1751df'}}>
        {[0,1,2,3,4,5,6,7,8].map(n=><div key={n} style={{position:'absolute', left:n*29, top:n*14, width:640-n*28, height:640-n*28, borderRadius:340, border:'3px solid rgba(185,225,255,.4)'}}/>)}
      </div>
      <div style={{display:'flex',alignItems:'center',fontSize:41,fontWeight:700,letterSpacing:-1.8}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'center',background:'#306bff',borderRadius:36,width:68,height:68,marginRight:16}}>H</div>
        HashSpring
      </div>
      <div style={{display:'flex',width:815,flexDirection:'column'}}>
        <div style={{display:'flex',fontSize:24,color:accent,letterSpacing:4,marginBottom:18}}>{section}</div>
        <div style={{display:'flex',fontSize:long?48:60,fontWeight:700,lineHeight:1.19,letterSpacing:-1.1,wordBreak:'break-word',maxHeight:300,overflow:'hidden'}}>{title}</div>
      </div>
      <div style={{display:'flex',color:'#bbc9e7',fontSize:24,letterSpacing:1}}>www.hashspring.com</div>
    </div>,
    {width:1200, height:630},
  ).arrayBuffer();
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const lang = q.get('locale');
  const locale = lang === 'zh' || lang === 'fil' ? lang : 'en';
  const flash = q.get('type') === 'flash';
  const title = cardTitle(q.get('title') || '');
  const section = labels[locale][flash ? 1 : 0];
  const headers = {'Content-Type':'image/png', 'Cache-Control':'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800'};
  // Force rendering before committing headers so a font error never returns an empty PNG.
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const bytes = await Promise.race([draw(title, section, flash), new Promise<never>((_, reject)=>{
      timeout = setTimeout(()=>reject(new Error('Card rendering timed out')), 3500);
    })]);
    if (bytes.byteLength < 1024) throw new Error('Empty image');
    return new Response(bytes,{headers});
  } catch {
    return Response.redirect('https://www.hashspring.com/og-image.png', 302);
  } finally { clearTimeout(timeout); }
}
