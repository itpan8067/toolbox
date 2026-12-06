import '../../styles/shared/code-editor.css';
import '../../styles/tools/mermaid-studio.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DiagramCanvas, type CanvasHandle } from './components/Canvas/DiagramCanvas';
import { CodeEditor, type CodeEditorHandle } from './components/Editor/CodeEditor';
import { TopBar } from './components/Header/TopBar';
import { HistoryModal } from './components/Modals/HistoryModal';
import { ShortcutsModal } from './components/Modals/ShortcutsModal';
import { selectIsDirty, useEditorStore } from './store/useEditorStore';
import { useThemeStore } from '../../store/useThemeStore';

export function MermaidStudioTool() {
  const hydrated = useEditorStore((s) => s.hydrated);
  const editorVisible = useEditorStore((s) => s.editorVisible);
  const toast = useEditorStore((s) => s.toast);
  const hydrate = useEditorStore((s) => s.hydrate);
  const saveCurrentDiagram = useEditorStore((s) => s.saveCurrentDiagram);
  const undoCodeChange = useEditorStore((s) => s.undoCodeChange);
  const redoCodeChange = useEditorStore((s) => s.redoCodeChange);
  const toggleEditorVisible = useEditorStore((s) => s.toggleEditorVisible);
  const togglePanMode = useEditorStore((s) => s.togglePanMode);
  const setSelectedItem = useEditorStore((s) => s.setSelectedItem);
  const setModal = useEditorStore((s) => s.setModal);
  const showToast = useEditorStore((s) => s.showToast);

  const editorRef = useRef<CodeEditorHandle | null>(null);
  const canvasRef = useRef<CanvasHandle | null>(null);

  const [editorWidth, setEditorWidth] = useState(36);
  const [draggingSplit, setDraggingSplit] = useState(false);

  const globalDark = useThemeStore((s) => s.darkMode);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (useEditorStore.getState().darkMode !== globalDark) {
      useEditorStore.setState({ darkMode: globalDark });
    }
  }, [globalDark]);

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (selectIsDirty(useEditorStore.getState())) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Splitter drag
  useEffect(() => {
    if (!draggingSplit) return;
    const onMove = (e: MouseEvent) => {
      const pct = Math.min(72, Math.max(20, (e.clientX / window.innerWidth) * 100));
      setEditorWidth(pct);
    };
    const onUp = () => {
      setDraggingSplit(false);
      document.body.style.cursor = '';
    };
    document.body.style.cursor = 'col-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
    };
  }, [draggingSplit]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      const inEditor = Boolean(document.activeElement?.closest('.cm-editor'));
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || inEditor;
      const isHistoryShortcutTarget = inEditor || !isTyping;

      if ((e.ctrlKey || e.metaKey) && isHistoryShortcutTarget) {
        const key = e.key.toLowerCase();
        if (key === 'z') {
          e.preventDefault();
          e.stopPropagation();
          if (e.shiftKey) redoCodeChange();
          else undoCodeChange();
          return;
        }
        if (key === 'y' && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
          redoCodeChange();
          return;
        }
      }

      if (e.key === 'Escape') {
        setSelectedItem(null);
        setModal(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveCurrentDiagram();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleEditorVisible();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        canvasRef.current?.zoomBy(1.18);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        canvasRef.current?.zoomBy(0.84);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        canvasRef.current?.resetZoom();
        return;
      }
      if (!isTyping && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        togglePanMode();
      } else if (!isTyping && e.shiftKey && e.key === '!') {
        e.preventDefault();
        canvasRef.current?.fitToView();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [redoCodeChange, saveCurrentDiagram, setModal, setSelectedItem, toggleEditorVisible, togglePanMode, undoCodeChange]);

  // Apply visual edits through CodeMirror so the editor and Store stay in sync;
  // the Store owns the shared undo/redo history for text and visual edits.
  const handleApplyVisualCode = useCallback(
    (nextCode: string, toastMsg?: string) => {
      if (editorRef.current) {
        editorRef.current.applyFullCode(nextCode, true);
      } else {
        useEditorStore.getState().setCode(nextCode);
      }
      setSelectedItem(null);
      if (toastMsg) showToast(toastMsg);
    },
    [setSelectedItem, showToast]
  );

  if (!hydrated) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6 text-xs text-[var(--text-secondary)]">
        <div className="glass-panel rounded-2xl px-5 py-3">正在加载 Mermaid...</div>
      </div>
    );
  }

  return (
    <div className="h-full w-full select-none p-2 sm:p-3">
      <div className="glass-panel flex h-full flex-col overflow-hidden rounded-[1.5rem]">
      <TopBar getSvgElement={() => canvasRef.current?.getSvgElement() || null} />

      <div className="flex flex-1 min-h-0 w-full relative overflow-hidden">
        {editorVisible && (
          <>
            <CodeEditor widthPercent={editorWidth} editorRef={editorRef} />
            <div
              onMouseDown={() => setDraggingSplit(true)}
              title="拖动调整宽度"
              className={`splitter ${draggingSplit ? 'dragging' : ''}`}
            />
          </>
        )}

        <DiagramCanvas canvasRef={canvasRef} onApplyCode={handleApplyVisualCode} />
      </div>

      <HistoryModal />
      <ShortcutsModal />

      {/* Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`glass-panel-strong pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2.5 text-xs font-medium text-[var(--text-primary)] transition-opacity duration-200 ${
          toast ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {toast || ''}
      </div>
      </div>
    </div>
  );
}

export default MermaidStudioTool;
