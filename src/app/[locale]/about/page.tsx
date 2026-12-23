import { notFound } from 'next/navigation';
import { sectionMetadata, sections } from '@/lib/sections';
import type { Locale } from '@/lib/i18n';

export function generateMetadata({ params }: { params: { locale: string } }) {
  return sectionMetadata(params.locale as Locale, '/about');
}

const copy = {
  en: {
    intro: 'HashSpring publishes cryptocurrency news, market data and analysis in English, Chinese and Filipino. Coverage includes Bitcoin, Ethereum, exchange notices and regulation.',
    check: 'How can I check a headline?',
    answer: 'Open the update and look for the named publisher. Check the original report or issuer announcement for exact wording and publication time. A relative time on a feed is approximate. When quoting a third-party report, credit the original publisher.',
    feed: 'Browse flash news', rss: 'Subscribe by RSS', contact: 'Corrections and contact',
    instructions: 'For corrections, include the HashSpring page URL, the passage in question and a link to the original source. Contact us at',
  },
  zh: {
    intro: 'HashSpring 以英文、中文和菲律賓文提供加密貨幣快訊、市場行情和分析，涵蓋比特幣、以太坊、交易所公告和監管動態。',
    check: '如何查核快訊？',
    answer: '開啟快訊，查看標示的發布者。請以原始報導或發行方公告核對原文與發布時間。動態中的相對時間僅供參考，引用第三方報導時請註明原始發布者。',
    feed: '瀏覽快訊', rss: '訂閱 RSS', contact: '更正與聯繫',
    instructions: '如需更正，請附上 HashSpring 頁面網址、相關段落和原始出處連結，來信至',
  },
  fil: {
    intro: 'Naglalathala ang HashSpring ng balita, datos sa merkado at pagsusuri sa Ingles, Tsino at Filipino. Saklaw nito ang Bitcoin, Ethereum, mga anunsiyo ng mga palitan at regulasyon.',
    check: 'Paano ko masusuri ang isang balita?',
    answer: 'Buksan ang balita at tingnan ang pinagmulan. Basahin ang orihinal na ulat o anunsiyo para sa eksaktong pahayag at oras ng paglalathala. Tantiya lamang ang lumipas na oras sa feed. Kilalanin ang orihinal na tagapaglathala kapag sumisipi.',
    feed: 'Basahin ang mga balita', rss: 'Mag-subscribe sa RSS', contact: 'Pagwawasto at pakikipag-ugnayan',
    instructions: 'Para sa pagwawasto, isama ang URL ng pahina sa HashSpring, ang bahaging tinutukoy at ang link sa orihinal na ulat. Sumulat sa',
  },
};

export default function AboutPage({ params }: { params: { locale: string } }) {
  const locale = params.locale as Locale;
  if (!Object.hasOwn(copy, locale)) notFound();
  const text = copy[locale];
  return (
    <article className="max-w-4xl mx-auto px-4 py-12 space-y-6 text-[var(--text-secondary)] leading-relaxed">
      <h1 className="text-3xl font-bold text-[var(--text-primary)]">{sections['/about'][locale][0]}</h1>
      <p>{text.intro}</p>
      <h2 className="text-xl font-bold text-[var(--text-primary)]">{text.check}</h2>
      <p>{text.answer}</p>
      <nav className="flex flex-wrap gap-5 text-blue-500">
        <a href={`/${locale}/flashnews`}>{text.feed}</a>
        <a href={`/${locale}/feed.xml`}>{text.rss}</a>
      </nav>
      <h2 className="text-xl font-bold text-[var(--text-primary)]">{text.contact}</h2>
      <p>{text.instructions} <a className="text-blue-500" href="mailto:contact@hashspring.com">contact@hashspring.com</a></p>
    </article>
  );
}
