import Link from 'next/link';
import {fetchFlashList} from '@/lib/server/flash-content';
import {SITE_URL, SITE_LOCALES,flashDetailPath} from '@/lib/seo';
import {cache} from 'react';
export const dynamic='force-dynamic';
type Props={params:{locale:string}};
const labels=(l:string)=>l==='zh'?['每日簡報','過去 24 小時','訂閱方式：將以下網址加入 RSS 閱讀器。','暫無近期快訊','資料暫時無法載入','全部快訊']:l==='fil'?['Balita ng araw','Huling 24 oras','Idagdag ang link na ito sa iyong RSS reader.','Wala pang bagong balita','Hindi makuha ang balita','Lahat ng balita']:['Daily crypto briefing','Last 24 hours','Add this link to your RSS reader to subscribe.','No recent updates','News temporarily unavailable','All updates'];
const recent=cache(async (locale:string)=>{
  const {items,unavailable}=await fetchFlashList(locale,500);
  const seen=new Set<string>();
  const now=Date.now();
  const stories=items.filter(item=>{
    const t=Date.parse(item.publishedAt||'');
    const key=item.link||item.id;
    if(!Number.isFinite(t)||t>now||now-t>86400000||seen.has(key))return false;
    if(locale==='en' && /[一-鿿]/.test(item.title))return false;
    seen.add(key);return true;
  }).sort((a,b)=>Number(b.level==='red')-Number(a.level==='red')).slice(0,15);
  return {stories,unavailable};
});
export async function generateMetadata({params:{locale}}:Props){
  const {stories}=await recent(locale);
  return {title:labels(locale)[0]+' | HashSpring',description:stories.slice(0,3).map(s=>s.title).join(' · ').slice(0,160),
    robots:{index:stories.length>0,follow:true},alternates:{canonical:SITE_URL+'/'+locale+'/daily',
    languages:{...Object.fromEntries(SITE_LOCALES.map(l=>[l,'/'+l+'/daily'])),'x-default':'/en/daily'},
    types:{'application/rss+xml':'/'+locale+'/feed.xml'}}};
}
export default async function Daily({params:{locale}}:Props){
  const {stories,unavailable}=await recent(locale);
  const [title,period,rss,empty,error,all]=labels(locale);
  const feed=SITE_URL+'/'+locale+'/feed.xml';
  return <main className="mx-auto max-w-4xl px-5 py-10">
    <p className="font-bold uppercase tracking-widest text-blue-600">{period} · UTC</p>
    <h1 className="mb-6 mt-2 text-4xl font-black">{title}</h1>
    <section className="rounded-xl border border-blue-300 p-4 text-sm"><p>{rss}</p><a className="break-all font-mono text-blue-600 underline" href={feed}>{feed}</a></section>
    {!stories.length&&<p className="my-6">{unavailable?error:empty}</p>}
    {stories.map(s=><article className="border-b py-6" key={s.id}>
      <small>{s.source} · {s.category} · <time dateTime={s.publishedAt}>{new Date(s.publishedAt!).toISOString().slice(0,16).replace('T',' ')}</time></small>
      <h2 className="my-2 text-2xl font-bold"><Link href={flashDetailPath(locale,s.id)}>{s.title}</Link></h2>
      {s.description&&!(locale==='en' && /[一-鿿]/.test(s.description))&&!(locale==='zh'&&!/[一-鿿]/.test(s.description))&&<p className="leading-7">{s.description}</p>}
      {s.link?.startsWith('https://')&&<a href={s.link} rel="noopener noreferrer" className="text-sm text-blue-600">{s.source} ↗</a>}
    </article>)}
    <Link className="mt-6 block font-bold text-blue-600" href={'/'+locale+'/flashnews'}>{all} →</Link>
  </main>
}
