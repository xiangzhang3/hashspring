import Link from 'next/link';
import type {Locale} from '@/lib/i18n';

export function DailyLinks({locale}:{locale:Locale}) {
  const [title,description,read,subscribe]=locale==='zh'
    ? ['每日簡報','回顧過去 24 小時的市場動態。無需提供電郵地址。','閱讀今日簡報','訂閱 RSS']
    :locale==='fil'
    ? ['Balita ng araw','Mga balita sa nakaraang 24 oras. Walang kailangang email.','Basahin ang buod','Mag-subscribe sa RSS']
    : ['Daily briefing','Catch up on the last 24 hours. No email required.','Read the briefing','Subscribe via RSS'];
  return <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
    <h3 className="text-lg font-bold">{title}</h3>
    <p className="my-3 text-sm leading-relaxed text-slate-500">{description}</p>
    <Link href={'/'+locale+'/daily'} className="block rounded-lg bg-blue-600 p-3 text-center text-sm font-bold text-white">{read} →</Link>
    <a className="mt-3 block text-center text-sm font-medium text-blue-600" href={'/'+locale+'/feed.xml'}>{subscribe}</a>
  </section>;
}
