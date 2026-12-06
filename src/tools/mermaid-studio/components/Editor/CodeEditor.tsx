import { useEffect, useRef } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { AlertCircle } from 'lucide-react';
import { useEditorStore } from '../../store/useEditorStore';
import { mermaidDarkHighlight, mermaidLanguage, mermaidLightHighlight } from './mermaidLang';

export interface CodeEditorHandle {
  applyFullCode: (nextCode: string, preserveUndo?: boolean) => void;
}

interface Props {
  widthPercent: number;
  editorRef: React.MutableRefObject<CodeEditorHandle | null>;
}

export function CodeEditor({ widthPercent, editorRef }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartment = useRef(new Compartment());
  const isExternalUpdate = useRef(false);

  const code = useEditorStore((s) => s.code);
  const darkMode = useEditorStore((s) => s.darkMode);
  const error = useEditorStore((s) => s.error);
  const setCode = useEditorStore((s) => s.setCode);

  useEffect(() => {
    if (!hostRef.current) return;

    const view = new EditorView({
      state: EditorState.create({
        doc: useEditorStore.getState().code,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          history(),
          mermaidLanguage,
          themeCompartment.current.of(
            useEditorStore.getState().darkMode ? mermaidDarkHighlight : mermaidLightHighlight
          ),
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !isExternalUpdate.current) {
              setCode(update.state.doc.toString());
            }
          })
        ]
      }),
      parent: hostRef.current
    });

    viewRef.current = view;
    editorRef.current = {
      applyFullCode(nextCode: string, preserveUndo = true) {
        const cur = view.state.doc.toString();
        if (cur === nextCode) return;
        // Dispatch through CodeMirror transaction so Ctrl+Z cleanly reverts visual canvas edits
        view.dispatch({
          changes: { from: 0, to: cur.length, insert: nextCode },
          annotations: preserveUndo ? undefined : []
        });
      }
    };

    return () => {
      editorRef.current = null;
      view.destroy();
      viewRef.current = null;
    };
  }, [editorRef, setCode]);

  // Keep CodeMirror synced when store code changes externally (e.g., New/Open/Load)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (cur !== code) {
      isExternalUpdate.current = true;
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: code }
      });
      isExternalUpdate.current = false;
    }
  }, [code]);

  // Swap syntax highlight palette on dark mode toggle
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartment.current.reconfigure(
        darkMode ? mermaidDarkHighlight : mermaidLightHighlight
      )
    });
  }, [darkMode]);

  return (
    <section
      id="editor-panel"
      style={{ width: `${widthPercent}%` }}
      className="flex min-w-[260px] max-w-[75vw] shrink-0 flex-col border-r border-[var(--glass-border)] bg-[var(--glass-bg-subtle)]"
    >
      {/* CodeMirror fills the panel; all editor actions live in the top bar. */}
      <div ref={hostRef} className="flex-1 min-h-0 w-full overflow-hidden select-text" />

      {/* Syntax Error Banner */}
      {error && (
        <div className="flex shrink-0 items-start gap-2 border-t border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold">语法错误</div>
            <div className="font-mono text-[11px] break-words mt-0.5">{error}</div>
          </div>
        </div>
      )}
    </section>
  );
}
