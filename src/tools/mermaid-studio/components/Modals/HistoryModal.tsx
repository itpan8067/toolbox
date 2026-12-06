import { Clock, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function HistoryModal() {
  const modal = useEditorStore((s) => s.modal);
  const diagrams = useEditorStore((s) => s.diagrams);
  const currentId = useEditorStore((s) => s.currentId);
  const code = useEditorStore((s) => s.code);
  const title = useEditorStore((s) => s.title);
  const setModal = useEditorStore((s) => s.setModal);
  const saveCurrentDiagram = useEditorStore((s) => s.saveCurrentDiagram);
  const openSavedDiagram = useEditorStore((s) => s.openSavedDiagram);
  const deleteSavedDiagram = useEditorStore((s) => s.deleteSavedDiagram);
  const clearSavedDiagrams = useEditorStore((s) => s.clearSavedDiagrams);

  if (modal !== 'history') return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-md"
      onClick={() => setModal(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-title"
        className="glass-panel-strong flex max-h-[80vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--glass-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--accent)]" />
            <h3 id="history-title" className="text-sm font-semibold">历史图表</h3>
            <span className="glass-chip px-1.5 py-0.5 font-mono text-[11px]">
              {diagrams.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void saveCurrentDiagram()}
              className="glass-button glass-button-primary h-8 px-2.5"
            >
              保存当前
            </button>
            <button
              type="button"
              onClick={() => setModal(null)}
              aria-label="关闭历史图表"
              className="glass-button h-8 w-8 !p-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3 text-xs text-[var(--text-primary)]">
          {diagrams.length === 0 ? (
            <div className="py-10 text-center text-[var(--text-muted)]">
              暂无已保存的图表，点击顶部「保存」按钮即可存档
            </div>
          ) : (
            diagrams.map((item) => {
              const lineCount = item.code.split('\n').length;
              const preview = item.code.split('\n').slice(0, 2).join('  ').slice(0, 90);
              const isCurrent = item.id === currentId;
              const isDirty = isCurrent && (item.code !== code || item.title !== title);
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border transition ${
                    isCurrent
                      ? 'border-teal-500/30 bg-teal-500/[0.08]'
                      : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] hover:border-teal-400/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold truncate">{item.title || 'Untitled'}</span>
                      {isCurrent && (
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] shrink-0 ${
                            isDirty
                              ? 'bg-amber-50 text-amber-600 border-amber-200'
                              : 'bg-emerald-50 text-emerald-600 border-emerald-200'
                          }`}
                        >
                          {isDirty ? '当前 · 未保存修改' : '当前打开'}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                      {formatTime(item.updatedAt)}
                    </span>
                  </div>
                  <div className="mb-2 truncate rounded bg-[var(--glass-input)] px-2 py-1 font-mono text-[11px] text-[var(--text-secondary)]">
                    {preview}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-muted)]">{lineCount} 行代码</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openSavedDiagram(item.id)}
                        className="glass-button glass-button-primary h-7 rounded-md px-2.5 text-[11px]"
                      >
                        {isCurrent ? '重新加载' : '打开'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSavedDiagram(item.id)}
                        className="rounded-md px-2 py-1 text-[11px] text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-4 py-3 text-[11px] text-[var(--text-secondary)]">
          <span>数据存储于本地 IndexedDB，无 5MB 限制</span>
          <button
            type="button"
            onClick={() => void clearSavedDiagrams()}
            className="text-rose-500 hover:text-rose-600 font-medium"
          >
            清空列表
          </button>
        </div>
      </div>
    </div>
  );
}
