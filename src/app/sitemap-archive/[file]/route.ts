import {ARTICLE_MAP_FIELDS,mapArticleEditions,type ArticleMapRow} from '@/lib/server/article-sitemap';
import {SITE_URL,SITE_LOCALES,generateSeoSlug,escapeXml,flashDetailUrl,analysisDetailUrl} from '@/lib/seo';
import {loadMainSitemapUrlSet} from '@/lib/server/main-sitemap';
import {supabaseSelect,getSupabaseUrl,getSupabaseReadKeys} from '@/lib/server/supabase';
import {unavailableResponse} from '@/lib/server/unavailable';
export const dynamic='force-dynamic';
const size=500;
const ns='http://www.sitemaps.org/schemas/sitemap/0.9';
function xml(tag:string,body:string){
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><${tag} xmlns="${ns}">${body}</${tag}>`,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, s-maxage=600'}});
}
const where='category=eq.analysis&is_published=eq.true&';
function translationFilter(kind:string,lang?:string){
  if(!lang)return '';
  if(kind==='analysis' && lang==='zh')return 'locale=eq.zh&';
  const body=kind==='flash'?'body_':'content_';
  if(lang==='zh')return 'title_zh=not.is.null&or=(body_zh.not.is.null,description_zh.not.is.null,lang.eq.zh)&';
  if(lang==='en'&&kind==='flash')return 'title_en=not.is.null&or=(body_en.not.is.null,description_en.not.is.null,lang.eq.en)&';
  if(lang==='en')return 'title_en=not.is.null&or=(content_en.not.is.null,locale.eq.en)&';
  return 'title_fil=not.is.null&'+body+'fil=not.is.null&';
}
async function count(kind:string,lang?:string){
  const key=getSupabaseReadKeys()[0]?.key;
  if(!key)throw Error('Missing access');
  const path=kind==='flash'?'flash_news?':'articles?'+where;
  const result=await fetch(getSupabaseUrl()+'/rest/v1/'+path+translationFilter(kind,lang)+'select=id&limit=1',{method:'HEAD',headers:{apikey:key,Authorization:'Bearer '+key,Prefer:'count=exact'},cache:'no-store',signal:AbortSignal.timeout(8000)});
  const n=result.headers.get('content-range')?.split('/').pop();
  if(!result.ok||!n||!/^\d+$/.test(n))throw Error('Missing count');
  return Number(n);
}
type Row=ArticleMapRow & {title:string;title_en:string;content_hash:string;pub_date:string;published_at:string;editorial_updated_at:string};
export async function GET(_:Request,{params:{file}}:{params:{file:string}}){
  try{
    const localized=file.match(/^(en|zh|fil)-(.+)$/);
    const prefix=localized?localized[1]+'-':'';
    const name=localized?localized[2]:file;
    const languages=SITE_LOCALES.filter(l=>!localized||l===localized[1]);
    if(name==='index.xml'){
      const groups=await Promise.all(['flash','analysis'].map(async kind=>{
        const pages=Math.ceil(await count(kind,localized?.[1])/size);
        return Array.from({length:pages},(_,i)=>`<sitemap><loc>${SITE_URL}/sitemap-archive/${prefix}${kind}-${i}.xml</loc></sitemap>`).join('');
      }));
      return xml('sitemapindex',groups.join(''));
    }
    const match=name.match(/^(flash|analysis)-(\d{1,5})\.xml$/);
    if(!match)return new Response(null,{status:404});
    const flash=match[1]==='flash';
    const path=flash?'flash_news?select=title,title_en,content_hash,pub_date':'articles?'+where+'select='+ARTICLE_MAP_FIELDS;
    const result=await supabaseSelect<Row[]>(path+'&'+translationFilter(match[1],localized?.[1])+'order=id.asc&limit=500&offset='+Number(match[2])*size,{revalidate:600});
    if(!result.ok)return unavailableResponse('sitemap');
    if(!result.data.length)return new Response(null,{status:404});
    // Keep recent URLs in sitemap.xml and omit those same locs here so a URL
    // is not listed in both the main sitemap and the archive.
    const [mainSitemap, mapped]=await Promise.all([
      loadMainSitemapUrlSet(), flash ? [] : mapArticleEditions(result.data),
    ]);
    if(mainSitemap.unavailable || !mapped)return unavailableResponse('sitemap');
    const editions = new Map(mapped.map(row => [row.slug, row.editions]));
    const entries=result.data.flatMap(row=>{
      const slug=flash?generateSeoSlug(row.title_en||row.title,row.content_hash):row.slug;
      const date=flash?row.pub_date:row.editorial_updated_at||row.published_at;
      if(!slug)return [];
      return languages.flatMap(locale=>{
        if(!flash && !editions.get(slug)?.includes(locale))return [];
        const url=(flash?flashDetailUrl:analysisDetailUrl)(locale,slug);
        if(mainSitemap.urls.has(url))return [];
        return ['<url><loc>'+escapeXml(url)+'</loc>'+(date?'<lastmod>'+new Date(date).toISOString()+'</lastmod>':'')+'</url>'];
      });
    });
    return xml('urlset',entries.join(''));
  }catch{return unavailableResponse('sitemap')}
}
