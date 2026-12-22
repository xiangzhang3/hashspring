import Link from 'next/link';

export default function LocaleNotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="text-center max-w-lg">
        <h1 className="text-6xl font-extrabold text-blue-500 mb-4 tracking-tight">404</h1>
        <h2 className="text-2xl font-bold mb-3">Page Not Found / 页面未找到</h2>
        <p className="text-gray-500 mb-8 leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="flex gap-4 justify-center flex-wrap">
          <Link href="/en" className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium no-underline">English Home</Link>
          <Link href="/zh" className="px-6 py-3 bg-gray-700 text-white rounded-lg font-medium no-underline">中文首页</Link>
          <Link href="/fil" className="px-6 py-3 bg-gray-700 text-white rounded-lg font-medium no-underline">Filipino Home</Link>
        </div>
      </div>
    </div>
  );
}
