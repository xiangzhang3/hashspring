import {SITE_URL,SITE_LOCALES,generateSeoSlug,escapeXml,flashDetailUrl,analysisDetailUrl} from '@/lib/seo';
import {supabaseSelect,getSupabaseUrl,getSupabaseReadKeys} from '@/lib/server/supabase';
import {unavailableResponse} from '@/lib/server/unavailable';
export const dynamic='force-dynamic';
const size=500;
const ns='http://www.sitemaps.org/schemas/sitemap/0.9';
function xml(tag:string,body:string){
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><${tag} xmlns="${ns}">${body}</${tag}>`,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, s-maxage=600'}});
}
const where='category=eq.analysis&is_published=eq.true&';
async function count(kind:string){
  const key=getSupabaseReadKeys()[0]?.key;
  if(!key)throw Error('Missing access');
  const path=kind==='flash'?'flash_news?':'articles?'+where;
  const result=await fetch(getSupabaseUrl()+'/rest/v1/'+path+'select=id&limit=1',{method:'HEAD',headers:{apikey:key,Authorization:'Bearer '+key,Prefer:'count=exact'},cache:'no-store',signal:AbortSignal.timeout(8000)});
  const n=result.headers.get('content-range')?.split('/').pop();
  if(!result.ok||!n||!/^\d+$/.test(n))throw Error('Missing count');
  return Number(n);
}
type Row={slug:string;title:string;title_en:string;content_hash:string;pub_date:string;published_at:string;editorial_updated_at:string};
export async function GET(_:Request,{params:{file}}:{params:{file:string}}){
  try{
    if(file==='index.xml'){
      const groups=await Promise.all(['flash','analysis'].map(async kind=>{
        const pages=Math.ceil(await count(kind)/size);
        return Array.from({length:pages},(_,i)=>`<sitemap><loc>${SITE_URL}/sitemap-archive/${kind}-${i}.xml</loc></sitemap>`).join('');
      }));
      return xml('sitemapindex',groups.join(''));
    }
    const match=file.match(/^(flash|analysis)-(\d{1,5})\.xml$/);
    if(!match)return new Response(null,{status:404});
    const flash=match[1]==='flash';
    const path=flash?'flash_news?select=title,title_en,content_hash,pub_date':'articles?'+where+'select=slug,published_at,editorial_updated_at';
    const result=await supabaseSelect<Row[]>(path+'&order=id.asc&limit=500&offset='+Number(match[2])*size,{revalidate:600});
    if(!result.ok)return unavailableResponse('sitemap');
    if(!result.data.length)return new Response(null,{status:404});
    const entries=result.data.flatMap(row=>{
      const slug=flash?generateSeoSlug(row.title_en||row.title,row.content_hash):row.slug;
      const date=flash?row.pub_date:row.editorial_updated_at||row.published_at;
      if(!slug)return [];
      return SITE_LOCALES.map(locale=>{
        const url=(flash?flashDetailUrl:analysisDetailUrl)(locale,slug);
        return '<url><loc>'+escapeXml(url)+'</loc>'+(date?'<lastmod>'+new Date(date).toISOString()+'</lastmod>':'')+'</url>';
      });
    });
    return xml('urlset',entries.join(''));
  }catch{return unavailableResponse('sitemap')}
}
