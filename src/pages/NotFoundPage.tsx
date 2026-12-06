import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="relative isolate flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="app-aurora" aria-hidden="true" />
      <div className="glass-panel relative z-10 w-full max-w-md rounded-[2rem] px-8 py-12">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-600 text-white shadow-lg">
          <Compass className="h-6 w-6" />
        </span>
        <p className="text-gradient mt-6 text-6xl font-bold tracking-[-0.06em]">404</p>
        <h1 className="mt-3 text-lg font-semibold">这里还没有工具</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          页面可能已移动或不存在，回到首页继续探索吧。
        </p>
        <Link
          to="/"
          className="glass-button glass-button-primary mt-7 h-10 px-5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          返回首页
        </Link>
      </div>
    </div>
  );
}
