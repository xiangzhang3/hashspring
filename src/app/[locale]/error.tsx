'use client';

import { useEffect, useState } from 'react';
import { useParams, usePathname, useSearchParams } from 'next/navigation';

const i18n = {
  en: {
    title: 'Something went wrong',
    desc: 'An unexpected error occurred. Please try again or return to the homepage.',
    retry: 'Try Again',
    home: 'Go Home',
    loading: 'Loading article…',
    full: 'Open full page',
    reader: 'Open text version',
    original: 'Read the original in Chinese',
    source: 'Read the original article',
  },
  zh: {
    title: '出了一些问题',
    desc: '发生了意外错误，请重试或返回首页。',
    retry: '重试',
    home: '返回首页',
    loading: '正在載入文章…',
    full: '開啟完整頁面',
    reader: '開啟純文字版',
    original: '閱讀中文原文',
    source: '閱讀原文',
  },
  fil: {
    title: 'May nangyaring mali',
    desc: 'May nangyaring hindi inaasahang error. Subukan muli o bumalik sa homepage.',
    retry: 'Subukan Muli',
    home: 'Uwi',
    loading: 'Kinukuha ang artikulo…',
    full: 'Buksan ang buong pahina',
    reader: 'Buksan ang bersyong teksto',
    original: 'Basahin ang orihinal sa Chinese',
    source: 'Basahin ang orihinal na artikulo',
  },
};

type Reading = { title: string; author: string; body: string; pending: boolean; sourceUrl?: string };

// Send a bounded category on the existing recovery request. Error messages,
// DOM content, referrers and stack traces must not be included.
function failureKind(error: Error & { digest?: string }) {
  if (error.digest) return 'server';
  if (/removeChild|insertBefore|not a child/i.test(error.message)) return 'dom';
  if (/ChunkLoadError|Loading chunk|dynamically imported module/i.test(error.name + ' ' + error.message)) return 'chunk';
  if (/network|failed to fetch|load failed/i.test(error.message)) return 'network';
  return 'render';
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const t = i18n[locale as keyof typeof i18n] || i18n.en;

  const path = usePathname();
  const search = useSearchParams();
  const isAnalysisList = /^\/(?:en|zh|fil)\/analysis\/?$/.test(path);
  const detail = path?.match(/^\/(?:en|zh|fil)\/(analysis|flash)\/([^/]+)\/?$/);
  const id = detail?.[2];
  const isFlash = detail?.[1] === 'flash';
  const reader = new URLSearchParams({ locale });
  if (isFlash) reader.set('kind', 'flash');
  if (id) reader.set('id', id);
  if (isAnalysisList) reader.set('page', search.get('page') || '1');
  const [result, setResult] = useState<{ path: string; article: Reading | null }>();

  useEffect(() => {
    console.error('Page error:', path, error);
    if (!id) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 8000);
    const query = new URLSearchParams({ locale, id, format: 'json', recovery: failureKind(error) });
    if (/^\d{1,16}$/.test(error.digest || '')) query.set('digest', error.digest!);
    if (document.documentElement.matches('.translated-ltr, .translated-rtl')) query.set('translated', '1');
    if (isFlash) query.set('kind', 'flash');
    // A single independent read. Do not reload the broken route in a loop.
    fetch('/api/analysis-reader?' + query, { cache: 'no-store', signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(article => {
        if (active) setResult({ path, article });
      })
      .catch(() => { if (active) setResult({ path, article: null }); })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [error, path, locale, id, isFlash]);

  if (id && result?.path !== path) {
    return <p translate="no" role="status" className="mx-auto max-w-3xl px-5 py-10">{t.loading}</p>;
  }

  const article = result?.path === path && result.article;
  if (id && article) {
    return (
      <article className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-3xl font-bold">{article.title}</h1>
        <p className="my-4">{article.author}</p>
        {article.pending ? <a href={`/zh/analysis/${id}`}>{t.original}</a> : (
          <div className="article-body whitespace-pre-wrap text-lg leading-8">{article.body}</div>
        )}
        {article.sourceUrl && (
          <p className="mt-4"><a className="text-blue-600 underline" href={article.sourceUrl} rel="noopener noreferrer">{t.source}</a></p>
        )}
        <button className="mt-8 text-blue-600 underline" onClick={() => window.location.reload()}>{t.full}</button>
      </article>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-16 text-center">
      <h2 className="text-2xl font-bold mb-3">{t.title}</h2>
      <p className="text-gray-500 mb-6 max-w-md mx-auto">
        {t.desc}
      </p>
      {error.digest && <p className="mb-4 text-xs text-gray-500" translate="no">ID {error.digest}</p>}
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={() => (id || isAnalysisList || error.digest) ? window.location.reload() : reset()}
          className="px-6 py-2.5 rounded-lg bg-[#0066FF] text-white text-sm font-bold hover:bg-[#0055DD] transition-colors"
        >
          {t.retry}
        </button>
        {(isAnalysisList || id) && (
          <a href={'/api/analysis-reader?' + reader} className="text-sm font-medium text-blue-600 underline">
            {t.reader}
          </a>
        )}
        <a
          href={`/${locale}`}
          className="px-6 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          {t.home}
        </a>
      </div>
    </div>
  );
}
