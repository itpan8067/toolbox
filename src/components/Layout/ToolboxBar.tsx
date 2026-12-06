import { Link, useLocation } from 'react-router-dom';
import { Boxes, Moon, Sun } from 'lucide-react';
import { ENABLED_TOOLS } from '../../registry/tools';
import { useThemeStore } from '../../store/useThemeStore';

export function ToolboxBar() {
  const { pathname } = useLocation();
  const darkMode = useThemeStore((s) => s.darkMode);
  const toggleDarkMode = useThemeStore((s) => s.toggleDarkMode);

  return (
    <div className="sticky top-0 z-40 shrink-0 px-2.5 pb-1 pt-2.5 sm:px-4 sm:pb-1.5 sm:pt-3">
      <nav
        aria-label="工具箱导航"
        className="glass-panel mx-auto flex min-h-12 max-w-[1600px] flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl px-3 py-2 sm:px-4"
      >
        <Link
          to="/"
          aria-label="工具箱首页"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl px-1 py-0.5 text-sm font-bold tracking-tight text-[var(--text-primary)] transition-opacity hover:opacity-80 focus-visible:outline-none"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-cyan-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_-6px_rgba(13,148,136,0.7)]">
            <Boxes className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <span className="hidden text-[15px] sm:inline">工具箱</span>
        </Link>

        <span className="hidden h-5 w-px bg-[var(--glass-border)] md:block" aria-hidden="true" />

        <div className="order-3 flex w-full min-w-0 flex-wrap items-center gap-1 md:order-none md:w-auto">
          {ENABLED_TOOLS.map((tool) => {
            const active = pathname === tool.path || pathname.startsWith(tool.path + '/');
            const Icon = tool.icon;
            return (
              <Link
                key={tool.id}
                to={tool.path}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all duration-200 focus-visible:outline-none ${
                  active
                    ? 'bg-gradient-to-br from-teal-600 to-cyan-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_16px_-8px_rgba(13,148,136,0.9)] dark:from-teal-500/90 dark:to-cyan-700/90'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--glass-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>{tool.name}</span>
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={toggleDarkMode}
          title={darkMode ? '切换至浅色模式' : '切换至深色模式'}
          aria-label={darkMode ? '切换至浅色模式' : '切换至深色模式'}
          className="glass-button ml-auto h-8 w-8 shrink-0 rounded-xl p-0"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </nav>
    </div>
  );
}
