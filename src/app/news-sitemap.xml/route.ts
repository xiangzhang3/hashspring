import { NextResponse } from 'next/server';
import { supabaseSelect } from '@/lib/server/supabase';
import { unavailableResponse } from '@/lib/server/unavailable';
import { SITE_LOCALES, escapeXml, flashDetailUrl, generateSeoSlug } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

type NewsRow = {
  content_hash:string; pub_date:string; title:string; category:string;
  lang:string; body_en?:string; body_zh?:string; body_fil?:string; description_en?:string; description_zh?:string; description_fil?:string;
  title_en:string; title_fil:string; title_zh:string;
};
export async function GET() {
  const now=Date.now();
  const cutoff=new Date(now-TWO_DAYS_MS).toISOString();
  const result=await supabaseSelect<NewsRow[]>(
    `flash_news?select=content_hash,title,title_en,title_zh,title_fil,lang,body_en,body_zh,body_fil,description_en,description_zh,description_fil,category,pub_date&order=pub_date.desc&limit=500&pub_date=gte.${encodeURIComponent(cutoff)}`,
    {revalidate:300});
  if(!result.ok || !Array.isArray(result.data)) return unavailableResponse('news-sitemap');
  const entries=result.data.flatMap(row=>{
    const time=Date.parse(row.pub_date);
    if(!Number.isFinite(time)||time>now||time<now-TWO_DAYS_MS)return [];
    const slug=generateSeoSlug(row.title_en||row.title,row.content_hash);
    const langs=SITE_LOCALES.filter(lang=>{
      const title=row[`title_${lang}` as const]?.trim();
      if(!title || (row.lang!==lang && !row[`body_${lang}` as const] && !row[`description_${lang}` as const]))return false;
      if(lang==='zh')return /[一-鿿]/.test(title);
      if(/[一-鿿]/.test(title))return false;
      return lang!=='fil'||title!==row.title_en;
    });
    return langs.map(lang=>({
      loc:flashDetailUrl(lang,slug), lang, title:row[`title_${lang}` as const],
      pubDate:new Date(time).toISOString(),
      keywords:(row.category||'Crypto')+', blockchain',
    }));
  }).slice(0,1000);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
>
${entries.map((e) => `  <url>
    <loc>${escapeXml(e.loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>HashSpring</news:name>
        <news:language>${e.lang==='zh'?'zh-tw':e.lang}</news:language>
      </news:publication>
      <news:publication_date>${e.pubDate}</news:publication_date>
      <news:title>${escapeXml(e.title)}</news:title>
      <news:keywords>${escapeXml(e.keywords)}</news:keywords>
    </news:news>
  </url>`).join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
