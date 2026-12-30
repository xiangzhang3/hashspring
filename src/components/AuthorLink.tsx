import Link from 'next/link';

import { authorPath, displayAuthorName, normalizeAuthorName } from '@/lib/authors';

export function AuthorLink({
  author,
  locale,
  fallback,
  className,
}: {
  author?: string | null;
  locale: string;
  fallback: string;
  className?: string;
}) {
  const stored = normalizeAuthorName(author);
  const name = displayAuthorName(stored);
  const label = name || fallback;
  // Derive the byline locally. Opening an article must not scan the author directory.
  const href = name ? authorPath(locale, name) : '';

  if (!href) {
    return <span className={className}>{label}</span>;
  }

  return (
    <Link prefetch={false} href={href} className={className ? `${className} hover:text-blue-500 hover:underline` : 'hover:text-blue-500 hover:underline'}>
      {label}
    </Link>
  );
}
