import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Boxes,
  HardDrive,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun
} from 'lucide-react';
import { ENABLED_TOOLS } from '../registry/tools';
import { useThemeStore } from '../store/useThemeStore';

export function HomePage() {
  const darkMode = useThemeStore((s) => s.darkMode);
  const toggleDarkMode = useThemeStore((s) => s.toggleDarkMode);

  return (
    <div className="relative isolate min-h-screen text-[var(--text-primary)]">
      <div className="app-aurora" aria-hidden="true" />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 pb-4 pt-6 sm:px-8">
        <Link to="/" aria-label="工具箱首页" className="flex items-center gap-3 rounded-2xl">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_24px_-10px_rgba(13,148,136,0.8)]">
            <Boxes className="h-5 w-5" strokeWidth={2.1} />
          </span>
          <span>
            <span className="block text-base font-bold tracking-tight">工具箱</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--text-muted)]">
              Toolbox Studio
            </span>
          </span>
        </Link>

        <button
          type="button"
          onClick={toggleDarkMode}
          title={darkMode ? '切换至浅色模式' : '切换至深色模式'}
          aria-label={darkMode ? '切换至浅色模式' : '切换至深色模式'}
          className="glass-button h-10 w-10 rounded-2xl p-0"
        >
          {darkMode ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8 sm:pt-14">
        <section className="relative mb-10 max-w-3xl sm:mb-14">
          <div className="glass-chip px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            为日常工作流而生的效率集合
          </div>

          <h1 className="mt-6 text-[2.65rem] font-bold leading-[1.08] tracking-[-0.055em] sm:text-6xl">
            让常用工具，
            <br />
            <span className="text-gradient">触手可及。</span>
          </h1>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-[var(--text-secondary)] sm:text-base sm:leading-8">
            写作、数据校验、网络检测与图表创作，汇聚在一个安静、纯粹的空间。
            无需繁琐配置，打开即可专注于真正重要的事情。
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2.5 text-[11px] font-medium text-[var(--text-muted)]">
            <span className="glass-chip px-2.5 py-1.5">
              <Boxes className="h-3.5 w-3.5 text-[var(--accent)]" />
              {ENABLED_TOOLS.length} 款精选工具
            </span>
            <span className="glass-chip px-2.5 py-1.5">
              <HardDrive className="h-3.5 w-3.5 text-[var(--accent)]" />
              本地存储，安心使用
            </span>
            <span className="glass-chip px-2.5 py-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
              无需登录
            </span>
          </div>
        </section>

        <section aria-label="可用工具" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5">
          {ENABLED_TOOLS.map((tool, index) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.id}
                to={tool.path}
                className="tool-card-enter glass-card group flex min-h-[204px] flex-col rounded-[1.65rem] p-5 no-underline sm:p-6"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full opacity-30 blur-3xl transition-opacity duration-300 group-hover:opacity-60"
                  style={{ background: tool.glowColor }}
                />

                <span className="relative z-10 flex items-start justify-between">
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${tool.iconGradient} text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_12px_24px_-12px_rgba(15,23,42,0.45)] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3`}
                  >
                    <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-[var(--text-muted)] transition-all duration-200 group-hover:border-teal-400/40 group-hover:bg-teal-500/10 group-hover:text-[var(--accent)]">
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </span>

                <span className="relative z-10 mt-5 block text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  {tool.name}
                </span>
                <span className="relative z-10 mt-2 block text-[13px] leading-6 text-[var(--text-secondary)]">
                  {tool.desc}
                </span>

                <span className="relative z-10 mt-auto flex items-center gap-1.5 pt-5 text-xs font-semibold text-[var(--accent)] opacity-75 transition-opacity duration-200 group-hover:opacity-100">
                  打开工具
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            );
          })}
        </section>

        <footer className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[var(--glass-border)] pt-6 text-[11px] text-[var(--text-muted)] sm:flex-row">
          <span>Toolbox Unified · 简洁、高效、触手可及</span>
          <span className="font-mono tracking-wide">React · TypeScript · Vite</span>
        </footer>
      </main>
    </div>
  );
}
