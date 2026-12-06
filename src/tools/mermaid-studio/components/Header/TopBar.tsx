import { copyTextToClipboard } from '../../../../shared/utils/clipboard';
import { useEffect, useState } from 'react';
import {
  ClipboardCopy,
  Clock,
  Code2,
  Copy,
  Download,
  EyeOff,
  FileDown,
  FolderOpen,
  Keyboard,
  Menu,
  Moon,
  Play,
  Plus,
  Save,
  Sun,
  Undo2,
  Redo2,
  Workflow
} from 'lucide-react';
import { copyPngToClipboard, downloadPNG, downloadSVG } from '../../core/exporter/exporter';
import { openLocalMmdFile, saveLocalMmdFile } from '../../core/storage/localFile';
import { selectIsDirty, useEditorStore } from '../../store/useEditorStore';

interface Props {
  getSvgElement: () => SVGSVGElement | null;
}

export function TopBar({ getSvgElement }: Props) {
  const title = useEditorStore((s) => s.title);
  const code = useEditorStore((s) => s.code);
  const theme = useEditorStore((s) => s.theme);
  const darkMode = useEditorStore((s) => s.darkMode);
  const isDirty = useEditorStore(selectIsDirty);
  const autoUpdate = useEditorStore((s) => s.autoUpdate);
  const editorVisible = useEditorStore((s) => s.editorVisible);
  const canUndo = useEditorStore((s) => s.codeHistoryPast.length > 0);
  const canRedo = useEditorStore((s) => s.codeHistoryFuture.length > 0);

  const setTitle = useEditorStore((s) => s.setTitle);
  const toggleAutoUpdate = useEditorStore((s) => s.toggleAutoUpdate);
  const triggerManualRender = useEditorStore((s) => s.triggerManualRender);
  const toggleEditorVisible = useEditorStore((s) => s.toggleEditorVisible);
  const toggleDarkMode = useEditorStore((s) => s.toggleDarkMode);
  const newDiagram = useEditorStore((s) => s.newDiagram);
  const duplicateDiagram = useEditorStore((s) => s.duplicateDiagram);
  const saveCurrentDiagram = useEditorStore((s) => s.saveCurrentDiagram);
  const undoCodeChange = useEditorStore((s) => s.undoCodeChange);
  const redoCodeChange = useEditorStore((s) => s.redoCodeChange);
  const loadExternalDiagram = useEditorStore((s) => s.loadExternalDiagram);
  const setModal = useEditorStore((s) => s.setModal);
  const showToast = useEditorStore((s) => s.showToast);

  const [menu, setMenu] = useState<'main' | 'export' | null>(null);

  useEffect(() => {
    const close = () => setMenu(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const handleOpenLocal = async () => {
    setMenu(null);
    const file = await openLocalMmdFile();
    if (file) loadExternalDiagram(file.name, file.content);
  };

  const handleExportLocalMmd = async () => {
    setMenu(null);
    const ok = await saveLocalMmdFile(code, title);
    if (ok) showToast('已导出本地 .mmd 文件');
  };

  const handleSvg = () => {
    setMenu(null);
    const ok = downloadSVG(getSvgElement(), title, theme, darkMode);
    showToast(ok ? 'SVG 已开始下载' : '当前没有可导出的图表');
  };

  const handlePng = async (scale: number, transparent = false) => {
    setMenu(null);
    const ok = await downloadPNG(getSvgElement(), title, theme, darkMode, scale, transparent);
    showToast(ok ? `PNG (${scale}x) 已开始下载` : 'PNG 导出失败，请尝试导出 SVG');
  };

  const handleCopyPng = async () => {
    setMenu(null);
    const ok = await copyPngToClipboard(getSvgElement(), theme, darkMode, 2);
    showToast(ok ? '已复制高清 PNG 到剪贴板' : '当前浏览器不支持复制图片，请使用下载 PNG');
  };

  const handleCopyCode = async () => {
    try {
      const copiedSuccessfully = await copyTextToClipboard(code);
      showToast(copiedSuccessfully ? '已复制 Mermaid 代码' : '复制失败，请手动复制');
    } catch {
      showToast('复制失败，请手动复制');
    }
  };

  return (
    <header className="glass-toolbar tool-header mermaid-topbar z-30 flex shrink-0 flex-wrap items-center">
      {/* Main menu is first, followed by the tool identity and diagram name. */}
      <div className="tool-title-group" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setMenu(menu === 'main' ? null : 'main')}
          title="主菜单"
          aria-label="主菜单"
          aria-expanded={menu === 'main'}
          aria-haspopup="true"
          className={`glass-button tool-icon-button shrink-0 ${menu === 'main' ? 'is-active' : ''}`}
        >
          <Menu aria-hidden="true" />
        </button>

        <span className="tool-title hidden md:inline-flex">
          <Workflow aria-hidden="true" />
          Mermaid
        </span>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="图表标题"
          title="图表名称"
          className="tool-title-input mermaid-title-input"
        />

        {menu === 'main' && (
          <div className="glass-popover absolute left-0 top-12 z-50 w-64 overflow-hidden p-1.5 text-sm">
            <button
              type="button"
              onClick={() => {
                setMenu(null);
                newDiagram();
              }}
              className="glass-menu-item"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="font-medium">新建图表</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenu(null);
                void duplicateDiagram();
              }}
              className="glass-menu-item"
            >
              <Copy className="w-4 h-4 shrink-0" />
              <span className="font-medium">创建副本</span>
            </button>

            <button
              type="button"
              onClick={handleOpenLocal}
              className="glass-menu-item"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span className="font-medium">打开本地 .mmd 文件</span>
            </button>

            <button
              type="button"
              onClick={handleExportLocalMmd}
              className="glass-menu-item"
            >
              <FileDown className="w-4 h-4 shrink-0" />
              <span className="font-medium">另存为 .mmd 文件</span>
            </button>

            <div
              onClick={toggleDarkMode}
              className="glass-menu-item cursor-pointer justify-between"
            >
              <div className="flex items-center gap-3">
                {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                <span className="font-medium">深色模式</span>
              </div>
              <span
                className={`w-11 h-6 rounded-full relative transition-colors inline-flex items-center px-1 ${
                  darkMode ? 'bg-teal-500/70' : 'bg-teal-500/25'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    darkMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </div>
          </div>
        )}

      </div>

      <span className="tool-divider hidden sm:block" aria-hidden="true" />

      {/* All diagram actions flow after the title and wrap when space is tight. */}
      <div className="mermaid-topbar-actions contents">
        <button
          type="button"
          onClick={() => void saveCurrentDiagram()}
          title="保存当前图表 (Ctrl/⌘ + S)"
          className="glass-button relative"
        >
          <Save className="w-4 h-4" />
          <span>保存</span>
          {isDirty && (
            <span className="w-2 h-2 rounded-full bg-amber-300 absolute -top-0.5 -right-0.5 ring-2 ring-white dark:ring-slate-800" />
          )}
        </button>

        <button
          type="button"
          onClick={undoCodeChange}
          disabled={!canUndo}
          title="撤销代码修改 (Ctrl/⌘ + Z)"
          aria-label="撤销代码修改"
          className="glass-button disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="w-4 h-4" />
          <span>撤销</span>
        </button>
        <button
          type="button"
          onClick={redoCodeChange}
          disabled={!canRedo}
          title="重做代码修改 (Ctrl/⌘ + Shift + Z)"
          aria-label="重做代码修改"
          className="glass-button disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Redo2 className="w-4 h-4" />
          <span>重做</span>
        </button>

        <button
          type="button"
          onClick={() => setModal('history')}
          title="历史图表列表"
          className="glass-button"
        >
          <Clock className="w-4 h-4" />
          <span>历史</span>
        </button>

        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setMenu(menu === 'export' ? null : 'export')}
            title="导出 SVG / PNG"
            className="glass-button"
          >
            <Download className="w-4 h-4" />
            <span>导出</span>
          </button>

          {menu === 'export' && (
            <div className="glass-popover absolute right-0 z-50 mt-1.5 w-52 p-1.5 text-xs font-medium">
              <button
                type="button"
                onClick={handleSvg}
                className="glass-menu-item"
              >
                <Download className="w-4 h-4 text-emerald-500" />
                下载 SVG 矢量图
              </button>
              <button
                type="button"
                onClick={() => void handlePng(2, false)}
                className="glass-menu-item"
              >
                <Download className="w-4 h-4 text-blue-500" />
                下载 PNG (2x)
              </button>
              <button
                type="button"
                onClick={() => void handlePng(3, false)}
                className="glass-menu-item"
              >
                <Download className="w-4 h-4 text-indigo-500" />
                下载 PNG (3x HD)
              </button>
              <button
                type="button"
                onClick={() => void handlePng(2, true)}
                className="glass-menu-item"
              >
                <Download className="w-4 h-4 text-amber-500" />
                下载透明背景 PNG
              </button>
              <div className="my-1 border-t border-[var(--glass-border)]" />
              <button
                type="button"
                onClick={() => void handleCopyPng()}
                className="glass-menu-item"
              >
                <ClipboardCopy className="w-4 h-4 text-purple-500" />
                复制图片到剪贴板
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setModal('shortcuts')}
          title="快捷键列表"
          className="glass-button"
        >
          <Keyboard className="w-4 h-4" />
          <span>快捷键</span>
        </button>

        <span className="tool-divider hidden xl:block" aria-hidden="true" />

        <button
          type="button"
          role="switch"
          aria-checked={autoUpdate}
          onClick={toggleAutoUpdate}
          title="切换自动渲染"
          className={`glass-button ${autoUpdate ? 'is-active' : ''}`}
        >
          <span
            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
              autoUpdate ? 'bg-teal-600' : 'bg-slate-400/40'
            }`}
          >
            <span
              className={`absolute h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
                autoUpdate ? 'translate-x-3.5' : 'translate-x-0.5'
              }`}
            />
          </span>
          <span>自动渲染</span>
        </button>

        {!autoUpdate && (
          <button
            type="button"
            onClick={() => triggerManualRender(false)}
            className="glass-button is-active"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>渲染</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleCopyCode()}
          title="复制 Mermaid 代码"
          className="glass-button"
        >
          <Copy className="w-4 h-4" />
          <span>复制代码</span>
        </button>

        <button
          type="button"
          onClick={toggleEditorVisible}
          title={editorVisible ? '隐藏代码面板 (Ctrl+B)' : '显示代码面板 (Ctrl+B)'}
          aria-pressed={editorVisible}
          className={`glass-button ${editorVisible ? '' : 'is-active'}`}
        >
          {editorVisible ? <EyeOff className="w-4 h-4" /> : <Code2 className="w-4 h-4" />}
          <span>{editorVisible ? '隐藏代码' : '显示代码'}</span>
        </button>
      </div>
    </header>
  );
}
