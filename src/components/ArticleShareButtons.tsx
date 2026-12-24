'use client';

import { useState } from 'react';

export function ArticleShareButtons({
  title,
  url,
  locale,
}: {
  title: string;
  url: string;
  locale: string;
}) {
  const [copied, setCopied] = useState(false);
  const isEn = locale === 'en' || locale === 'fil';

  return (
    <div className="flex items-center gap-2">
      <a
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-gray-200 px-3 py-1.5 text-[12px] font-medium text-gray-500 no-underline hover:bg-gray-50"
        title="Share on X"
      >
        𝕏
      </a>
      <a
        href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-gray-200 px-3 py-1.5 text-[12px] font-medium text-gray-500 no-underline hover:bg-gray-50"
        title="Share on Telegram"
      >
        TG
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-gray-200 px-3 py-1.5 text-[12px] font-medium text-gray-500 no-underline hover:bg-gray-50"
        title="Share on Facebook"
      >
        FB
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-gray-200 px-3 py-1.5 text-[12px] font-medium text-gray-500 no-underline hover:bg-gray-50"
        title="Share on LinkedIn"
      >
        in
      </a>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        className="rounded-md border border-gray-200 px-3 py-1.5 text-[12px] font-medium text-gray-500 hover:bg-gray-50"
        title={isEn ? 'Copy link' : '复制链接'}
      >
        {copied ? '✓' : isEn ? 'Copy' : '复制'}
      </button>
    </div>
  );
}
