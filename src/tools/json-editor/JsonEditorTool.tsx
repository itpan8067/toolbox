import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { copyTextToClipboard } from '../../shared/utils/clipboard';
import '../../styles/shared/code-editor.css';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { json as jsonLang } from '@codemirror/lang-json';
import { defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language';
import {
  AlignLeft,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  FileText,
  ListTree,
  Minimize2,
  Sparkles,
  Trash2
} from 'lucide-react';

type ViewMode = 'tree' | 'code' | 'text';

const SAMPLE_DATA = {
  name: '工具箱 JSON 示例',
  version: 2,
  enabled: true,
  tags: ['json', 'editor', 'toolbox'],
  meta: { author: 'itpan', stack: 'Vite + React + TS' },
  items: [
    { id: 1, label: '格式化' },
    { id: 2, label: '压缩' },
    { id: 3, label: '树视图' }
  ]
};

interface TreeNodeProps {
  label?: string;
  value: unknown;
  depth?: number;
}

function JsonTreeNode({ label, value, depth = 0 }: TreeNodeProps) {
  const [expanded, setExpanded] = useState(depth < 2);
  const isArray = Array.isArray(value);
  const isObject = value !== null && typeof value === 'object' && !isArray;

  if (isArray || isObject) {
    const entries = isArray
      ? (value as unknown[]).map((v, i) => [String(i), v] as const)
      : Object.entries(value as Record<string, unknown>);
    const openBrace = isArray ? '[' : '{';
    const closeBrace = isArray ? ']' : '}';

    return (
      <div className="font-mono text-xs leading-6">
        <div
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--glass-hover)] rounded px-1 select-none"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          )}
          {label !== undefined && (
            <span className="text-sky-700 dark:text-sky-400 font-medium">
              {label}
              <span className="text-[var(--text-muted)]">: </span>
            </span>
          )}
          <span className="text-[var(--text-secondary)]">
            {openBrace}
            {!expanded && (
              <span className="mx-1 text-[var(--text-muted)]">
                {entries.length} {isArray ? 'items' : 'keys'}
              </span>
            )}
            {!expanded && closeBrace}
          </span>
        </div>
        {expanded && (
          <div className="pl-5 border-l border-slate-200 dark:border-slate-700 ml-2">
            {entries.map(([k, v]) => (
              <JsonTreeNode key={k} label={k} value={v} depth={depth + 1} />
            ))}
            <div className="text-[var(--text-secondary)]">{closeBrace}</div>
          </div>
        )}
      </div>
    );
  }

  let valueEl: ReactNode;
  if (typeof value === 'string') {
    valueEl = <span className="text-emerald-700 dark:text-emerald-400">"{value}"</span>;
  } else if (typeof value === 'number') {
    valueEl = <span className="text-amber-700 dark:text-amber-400">{String(value)}</span>;
  } else if (typeof value === 'boolean') {
    valueEl = <span className="text-purple-700 dark:text-purple-400">{String(value)}</span>;
  } else {
    valueEl = <span className="text-rose-600 dark:text-rose-400">null</span>;
  }

  return (
    <div className="font-mono text-xs leading-6 pl-5">
      {label !== undefined && (
        <span className="text-sky-700 dark:text-sky-400 font-medium">
          {label}
          <span className="text-[var(--text-muted)]">: </span>
        </span>
      )}
      {valueEl}
    </div>
  );
}

export function JsonEditorTool() {
  const [mode, setMode] = useState<ViewMode>('code');
  const [text, setText] = useState<string>(() => JSON.stringify(SAMPLE_DATA, null, 2));
  const [status, setStatus] = useState<{ text: string; kind: '' | 'ok' | 'err' }>({
    text: '已就绪',
    kind: ''
  });
  const [copied, setCopied] = useState(false);

  const cmHostRef = useRef<HTMLDivElement | null>(null);
  const cmViewRef = useRef<EditorView | null>(null);
  const externalSyncRef = useRef(false);

  // Mount CodeMirror when in code mode
  useEffect(() => {
    if (mode !== 'code' || !cmHostRef.current) return;

    const state = EditorState.create({
      doc: text,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        jsonLang(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !externalSyncRef.current) {
            setText(update.state.doc.toString());
          }
        })
      ]
    });

    const view = new EditorView({ state, parent: cmHostRef.current });
    cmViewRef.current = view;

    return () => {
      view.destroy();
      cmViewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const replaceText = useCallback((next: string) => {
    setText(next);
    const view = cmViewRef.current;
    if (view && view.state.doc.toString() !== next) {
      externalSyncRef.current = true;
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: next }
      });
      externalSyncRef.current = false;
    }
  }, []);

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(text);
      replaceText(JSON.stringify(parsed, null, 2));
      setStatus({ text: '✓ 已格式化', kind: 'ok' });
    } catch (e) {
      setStatus({ text: `✗ 无法格式化：${(e as Error).message}`, kind: 'err' });
    }
  };

  const handleCompact = () => {
    try {
      const parsed = JSON.parse(text);
      replaceText(JSON.stringify(parsed));
      setStatus({ text: '✓ 已压缩', kind: 'ok' });
    } catch (e) {
      setStatus({ text: `✗ 无法压缩：${(e as Error).message}`, kind: 'err' });
    }
  };

  const handleValidate = () => {
    try {
      JSON.parse(text);
      setStatus({ text: '✓ JSON 语法有效', kind: 'ok' });
    } catch (e) {
      setStatus({ text: `✗ 语法错误：${(e as Error).message}`, kind: 'err' });
    }
  };

  const handleCopy = async () => {
    try {
      const copiedSuccessfully = await copyTextToClipboard(text);
      if (!copiedSuccessfully) throw new Error('Clipboard unavailable');
      setCopied(true);
      setStatus({ text: '✓ 已复制到剪贴板', kind: 'ok' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus({ text: '✗ 复制失败', kind: 'err' });
    }
  };

  const handleSample = () => {
    replaceText(JSON.stringify(SAMPLE_DATA, null, 2));
    setStatus({ text: '已加载示例', kind: '' });
  };

  const handleClear = () => {
    replaceText('{}');
    setStatus({ text: '已清空', kind: '' });
  };

  let parsedTree: { ok: true; value: unknown } | { ok: false; error: string } = {
    ok: false,
    error: ''
  };
  if (mode === 'tree') {
    try {
      parsedTree = { ok: true, value: JSON.parse(text) };
    } catch (e) {
      parsedTree = { ok: false, error: (e as Error).message };
    }
  }

  return (
    <div className="h-full w-full p-2 text-[var(--text-primary)] sm:p-3">
      <div className="glass-panel flex h-full flex-col overflow-hidden rounded-[1.5rem]">
      {/* Toolbar */}
      <div
        role="toolbar"
        aria-label="JSON 工具"
        className="glass-toolbar tool-header flex flex-wrap items-center"
      >
        <div className="tool-title-group">
          <span className="tool-title">
            <Braces aria-hidden="true" />
            JSON 编辑器
          </span>
        </div>

        <span className="tool-divider hidden sm:block" aria-hidden="true" />

        <div className="tool-group" role="group" aria-label="视图模式">
          {(
            [
              ['tree', '树视图', ListTree],
              ['code', '代码', Code2],
              ['text', '文本', FileText]
            ] as const
          ).map(([m, label, Icon]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`glass-button ${mode === m ? 'is-active' : ''}`}
            >
              <Icon aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        <span className="tool-divider hidden sm:block" aria-hidden="true" />

        <div className="tool-group" role="group" aria-label="操作">
          <button
            type="button"
            onClick={handleFormat}
            className="glass-button"
          >
            <AlignLeft aria-hidden="true" />
            格式化
          </button>
          <button
            type="button"
            onClick={handleCompact}
            className="glass-button"
          >
            <Minimize2 aria-hidden="true" />
            压缩
          </button>
          <button
            type="button"
            onClick={handleValidate}
            className="glass-button"
          >
            <CheckCircle2 aria-hidden="true" />
            校验
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className={`glass-button ${copied ? 'is-active' : ''}`}
          >
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? '已复制' : '复制'}
          </button>
        </div>

        <span className="tool-divider hidden sm:block" aria-hidden="true" />

        <div className="tool-group" role="group" aria-label="其它">
          <button
            type="button"
            onClick={handleSample}
            className="glass-button"
          >
            <Sparkles aria-hidden="true" />
            示例
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="glass-button is-danger"
          >
            <Trash2 aria-hidden="true" />
            清空
          </button>
        </div>

        <span
          role="status"
          aria-live="polite"
          className={`tool-status ${
            status.kind === 'ok'
              ? 'text-[var(--accent)]'
              : status.kind === 'err'
                ? 'text-rose-600 dark:text-rose-300'
                : 'text-[var(--text-secondary)]'
          }`}
        >
          {status.text}
        </span>
      </div>

      {/* Editor Body */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[var(--glass-input)]">
        {mode === 'code' && <div ref={cmHostRef} className="h-full w-full overflow-auto" />}

        {mode === 'text' && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="h-full w-full resize-none bg-transparent p-4 font-mono text-xs leading-6 text-[var(--text-primary)] outline-none"
          />
        )}

        {mode === 'tree' && (
          <div className="h-full w-full overflow-auto p-5">
            {parsedTree.ok ? (
              <JsonTreeNode value={parsedTree.value} />
            ) : (
              <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
                当前文本不是有效的 JSON，无法渲染树视图：{parsedTree.error}
              </div>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

export default JsonEditorTool;
