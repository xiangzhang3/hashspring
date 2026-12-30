import { notFound } from 'next/navigation';
import { isPreview, previews } from '@/lib/regions';
import { fetchAnalysisList } from '@/lib/server/articles';

export const metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function PreviewHome({params:{code}}:{params:{code:string}}) {
  if (process.env.HS_LANGUAGE_PREVIEW !== '1' || !isPreview(code)) notFound();
  const [,heading,notice,home,news,market,empty] = previews[code];
  const {articles} = await fetchAnalysisList(15);
  const rows = articles.filter(row => row.title_en && !/[\u3400-\u9fff]/.test(row.title_en)).slice(0,8);
  return <main lang={code} dir={code === 'ar' ? 'rtl' : 'ltr'} className="max-w-3xl mx-auto p-6">
    <header className="flex flex-wrap gap-6 bg-slate-900 text-white p-5">
      <strong>HashSpring</strong><a href={`/${code}`}>{home}</a>
      <a href="/en/flashnews">{news} · EN</a><a href="/en/market">{market} · EN</a>
    </header>
    <nav className="flex flex-wrap gap-4 py-4">
      {Object.entries(previews).map(([id,[name]])=><a key={id} lang={id} href={`/${id}`}>{name}</a>)}
      <a href="/zh">繁體中文</a><a href="/en">English</a><a href="/fil">Filipino</a>
    </nav>
    <h1 className="mt-6 text-3xl font-bold">{heading}</h1>
    <p className="my-4">{rows.length ? notice : empty}</p>
    {rows.map(row=><a key={row.id} className="block py-5 border-t text-xl font-semibold" lang="en" dir="ltr"
      href={`/en/analysis/${encodeURIComponent(row.slug)}`}>{row.title_en}</a>)}
  </main>;
}
