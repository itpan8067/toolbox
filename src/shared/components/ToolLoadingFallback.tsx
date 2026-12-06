export function ToolLoadingFallback() {
  return (
    <div className="flex flex-1 h-full w-full items-center justify-center p-6" role="status" aria-live="polite">
      <div className="glass-panel rounded-2xl px-5 py-3 text-sm text-[var(--text-secondary)]">
        正在加载工具模块...
      </div>
    </div>
  );
}
