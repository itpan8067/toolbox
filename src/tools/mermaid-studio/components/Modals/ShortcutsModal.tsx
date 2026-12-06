import { Keyboard, X } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';

const SHORTCUTS = [
  ['切换手型拖拽 / 箭头选择模式', 'H'],
  ['保存当前图表', 'Ctrl / ⌘ + S'],
  ['撤销 / 重做（含画布可视化编辑）', 'Ctrl / ⌘ + Z / Shift + Z · Ctrl + Y'],
  ['显示 / 隐藏代码编辑面板', 'Ctrl / ⌘ + B'],
  ['放大画布', 'Ctrl / ⌘ + +'],
  ['缩小画布', 'Ctrl / ⌘ + -'],
  ['重置为 1:1 比例', 'Ctrl / ⌘ + 0'],
  ['适应画布居中', 'Shift + 1'],
  ['取消选中 / 关闭弹窗', 'Esc']
];

export function ShortcutsModal() {
  const modal = useEditorStore((s) => s.modal);
  const setModal = useEditorStore((s) => s.setModal);

  if (modal !== 'shortcuts') return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-md"
      onClick={() => setModal(null)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="glass-panel-strong w-full max-w-md overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--glass-border)] px-5 py-4">
          <h3 id="shortcuts-title" className="flex items-center gap-2 text-sm font-semibold">
            <Keyboard className="h-4 w-4 text-[var(--accent)]" />
            快捷键列表
          </h3>
          <button
            type="button"
            onClick={() => setModal(null)}
            aria-label="关闭快捷键列表"
            className="glass-button h-8 w-8 !p-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-1 p-4 text-xs text-[var(--text-secondary)]">
          {SHORTCUTS.map(([desc, keys]) => (
            <div
              key={desc}
              className="flex items-center justify-between gap-4 rounded-lg px-2 py-2 transition-colors hover:bg-[var(--glass-hover)]"
            >
              <span>{desc}</span>
              <kbd className="glass-chip shrink-0 px-2 py-1 font-mono text-[10px] text-[var(--text-primary)]">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
