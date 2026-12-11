import '../../styles/tools/markdown-editor.css';
import { downloadTextFile } from '../../shared/utils/downloadFile';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent
} from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js';
import 'highlight.js/styles/github.min.css';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { mermaidRenderManager, type MermaidConfig } from '../../shared/mermaid/mermaidRenderManager';
import { normalizeMarkdownMermaidLayout } from './mermaidLayout';
import {
  Bold,
  Code,
  Download,
  Eye,
  FileCode,
  FileText,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  SplitSquareHorizontal,
  Strikethrough,
  Table,
  Trash2,
  Upload
} from 'lucide-react';
import { useThemeStore } from '../../store/useThemeStore';

const STORAGE_KEY = 'toolbox_md_editor_content';
const SPLIT_STORAGE_KEY = 'toolbox_md_editor_split';
const MIN_EDITOR_PERCENT = 25;
const MAX_EDITOR_PERCENT = 75;
const DEFAULT_EDITOR_PERCENT = 50;

function clampEditorPercent(value: number) {
  return Math.min(MAX_EDITOR_PERCENT, Math.max(MIN_EDITOR_PERCENT, value));
}

function readSavedSplit() {
  try {
    const saved = Number(localStorage.getItem(SPLIT_STORAGE_KEY));
    return Number.isFinite(saved) && saved >= MIN_EDITOR_PERCENT && saved <= MAX_EDITOR_PERCENT
      ? saved
      : DEFAULT_EDITOR_PERCENT;
  } catch {
    return DEFAULT_EDITOR_PERCENT;
  }
}
let mermaidRenderToken = 0;

const DEFAULT_MD = `# Markdown 编辑器

欢迎使用统一版 **Markdown 编辑器**，支持实时预览、代码高亮、数学公式与 Mermaid 图表。

## 1. 代码高亮

\`\`\`ts
function greet(name: string): string {
  return \`Hello, \${name}!\`;
}
console.log(greet('Toolbox'));
\`\`\`

## 2. 数学公式 (KaTeX)

行内公式：$E = mc^2$

块级公式：

$$
\\int_{-\\infty}^{\\infty} e^{-x^2} \\, dx = \\sqrt{\\pi}
$$

## 3. 表格与任务列表

| 模块 | 技术栈 | 状态 |
| :--- | :--- | :--- |
| Markdown 编辑器 | React + Marked + KaTeX | 已整合 |
| IP 纯净度检测 | React + Fastify API | 已整合 |
| JSON 编辑器 | React + CodeMirror 6 | 已整合 |
| Mermaid | React + Mermaid 12 | 已整合 |

- [x] 支持实时双栏预览
- [x] 支持导出 Markdown 与 HTML
- [x] 支持 Mermaid 流程图渲染

## 4. Mermaid 图表

\`\`\`mermaid
graph TD
  A[Markdown 原文] --> B[Marked + KaTeX]
  B --> C[DOMPurify 安全过滤]
  C --> D[实时预览]
\`\`\`
`;

function renderMathInMarkdown(src: string): string {
  // Protect fenced code blocks first
  const codeBlocks: string[] = [];
  let text = src.replace(/```[\s\S]*?```/g, (match) => {
    const idx = codeBlocks.length;
    codeBlocks.push(match);
    return `@@CODE_BLOCK_${idx}@@`;
  });

  // Block math $$...$$
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr: string) => {
    try {
      return `<div class="my-3 overflow-x-auto text-center">${katex.renderToString(expr.trim(), {
        displayMode: true,
        throwOnError: false
      })}</div>`;
    } catch {
      return `$$${expr}$$`;
    }
  });

  // Inline math $...$
  text = text.replace(/(?<!\$)\$(?!\$)([^\n$]+?)(?<!\$)\$(?!\$)/g, (_, expr: string) => {
    try {
      return katex.renderToString(expr.trim(), {
        displayMode: false,
        throwOnError: false
      });
    } catch {
      return `$${expr}$`;
    }
  });

  // Restore code blocks
  text = text.replace(/@@CODE_BLOCK_(\d+)@@/g, (_, idxStr: string) => codeBlocks[Number(idxStr)] ?? '');
  return text;
}

export function MarkdownEditorTool() {
  const darkMode = useThemeStore((s) => s.darkMode);
  const [content, setContent] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || DEFAULT_MD;
    } catch {
      return DEFAULT_MD;
    }
  });
  const [previewOnly, setPreviewOnly] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [editorPercent, setEditorPercent] = useState(readSavedSplit);
  const [isSplitterDragging, setIsSplitterDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const splitPaneRef = useRef<HTMLDivElement | null>(null);
  const splitterRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{ pointerId: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(SPLIT_STORAGE_KEY, String(editorPercent));
    } catch {
      // Ignore unavailable storage; resizing still works for this session.
    }
  }, [editorPercent]);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const bounds = splitPaneRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0) return;
    setEditorPercent(clampEditorPercent(((clientX - bounds.left) / bounds.width) * 100));
  }, []);

  const finishSplitDrag = useCallback((pointerId?: number) => {
    if (pointerId !== undefined && dragStateRef.current?.pointerId !== pointerId) return;
    const activePointerId = dragStateRef.current?.pointerId;
    dragStateRef.current = null;
    if (activePointerId !== undefined && splitterRef.current?.hasPointerCapture(activePointerId)) {
      splitterRef.current.releasePointerCapture(activePointerId);
    }
    setIsSplitterDragging(false);
    document.body.classList.remove('is-resizing-markdown-split');
  }, []);

  const handleSplitterPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    dragStateRef.current = { pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsSplitterDragging(true);
    document.body.classList.add('is-resizing-markdown-split');
  };

  const handleSplitterPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId !== event.pointerId) return;
    updateSplitFromClientX(event.clientX);
  };

  const handleSplitterKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 5 : 2;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setEditorPercent((value) => clampEditorPercent(value - step));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setEditorPercent((value) => clampEditorPercent(value + step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setEditorPercent(MIN_EDITOR_PERCENT);
    } else if (event.key === 'End') {
      event.preventDefault();
      setEditorPercent(MAX_EDITOR_PERCENT);
    }
  };

  useEffect(() => {
    const cancelDrag = () => finishSplitDrag();
    window.addEventListener('blur', cancelDrag);
    return () => {
      window.removeEventListener('blur', cancelDrag);
      document.body.classList.remove('is-resizing-markdown-split');
    };
  }, [finishSplitDrag]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, content);
      } catch {
        // ignore quota errors
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [content]);

  const renderedHtml = useMemo(() => {
    const withMath = renderMathInMarkdown(content);
    const rawHtml = marked.parse(withMath, { gfm: true, breaks: true }) as string;
    return DOMPurify.sanitize(rawHtml, {
      ADD_TAGS: ['math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'annotation'],
      ADD_ATTR: ['class', 'style', 'aria-hidden', 'xmlns']
    });
  }, [content]);

  // Post-process code highlight & mermaid blocks in preview
  useEffect(() => {
    const root = previewRef.current;
    if (!root) return;

    // Restore Mermaid source before a theme-triggered re-render because the
    // original <pre> was replaced by the generated SVG on the previous pass.
    root.querySelectorAll<HTMLElement>('.md-mermaid-block[data-mermaid-code]').forEach((block) => {
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.className = 'language-mermaid';
      code.textContent = block.dataset.mermaidCode || '';
      pre.appendChild(code);
      block.replaceWith(pre);
    });

    const codeEls = root.querySelectorAll('pre code');
    const mermaidTargets: Array<{ pre: HTMLElement; code: string }> = [];

    codeEls.forEach((el) => {
      const codeEl = el as HTMLElement;
      if (codeEl.classList.contains('language-mermaid')) {
        const pre = codeEl.parentElement;
        if (pre) {
          mermaidTargets.push({ pre, code: codeEl.textContent || '' });
        }
      } else if (!codeEl.dataset.highlighted) {
        hljs.highlightElement(codeEl);
      }
    });

    if (mermaidTargets.length > 0) {
      const renderToken = ++mermaidRenderToken;
      const mermaidConfig: MermaidConfig = {
        theme: darkMode ? 'dark' : 'default',
        flowchart: {
          htmlLabels: true,
          useMaxWidth: true
        },
        themeVariables: darkMode
          ? {
              primaryColor: '#134e4a',
              primaryTextColor: '#ecfdf5',
              primaryBorderColor: '#2dd4bf',
              secondaryColor: '#164e63',
              tertiaryColor: '#1e293b',
              lineColor: '#7dd3fc',
              textColor: '#e6f4f1',
              mainBkg: '#134e4a',
              nodeBorder: '#2dd4bf',
              clusterBkg: 'rgba(15, 118, 110, 0.16)',
              clusterBorder: 'rgba(94, 234, 212, 0.35)',
              edgeLabelBackground: '#0f2528',
              fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif'
            }
          : undefined
      };

      mermaidTargets.forEach(async ({ pre, code }) => {
        try {
          const normalizedCode = normalizeMarkdownMermaidLayout(code);
          const svg = await mermaidRenderManager.render(normalizedCode, mermaidConfig, {
            idPrefix: 'markdown-mermaid',
            shouldRender: () => renderToken === mermaidRenderToken && pre.isConnected
          });
          if (svg === null || renderToken !== mermaidRenderToken || !pre.isConnected) return;

          const wrapper = document.createElement('div');
          wrapper.className = 'md-mermaid-block';
          wrapper.dataset.mermaidCode = code;
          wrapper.innerHTML = svg;
          pre.replaceWith(wrapper);
        } catch {
          // Keep the original code block if Mermaid syntax is invalid.
        }
      });
    }
  }, [renderedHtml, darkMode]);

  const flash = useCallback((msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 2200);
  }, []);

  const insertSnippet = useCallback((before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = el.value.slice(start, end) || placeholder;
    const next = el.value.slice(0, start) + before + selected + after + el.value.slice(end);
    setContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }, []);

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setContent(reader.result);
        flash(`已导入 ${file.name}`);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const downloadFile = downloadTextFile;

  const handleExportMd = () => {
    downloadFile('document.md', content, 'text/markdown;charset=utf-8');
    flash('已导出 Markdown');
  };

  const handleExportHtml = () => {
    const htmlDoc = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Markdown 导出</title>
<style>body{max-width:860px;margin:32px auto;padding:0 20px;font-family:system-ui,-apple-system,sans-serif;line-height:1.75;color:#1e293b}pre{background:#f6f8fa;padding:14px;border-radius:8px;overflow:auto}code{font-family:Consolas,monospace}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cbd5e1;padding:8px 12px}.md-mermaid-block{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:16px;margin:1em 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;overflow-x:auto}.md-mermaid-block svg{display:block;margin:0 auto;max-width:100%;height:auto}.md-mermaid-block foreignObject p{margin:0;line-height:1.35;text-align:center}</style>
</head>
<body>${previewRef.current?.innerHTML || renderedHtml}</body>
</html>`;
    downloadFile('document.html', htmlDoc, 'text/html;charset=utf-8');
    flash('已导出 HTML');
  };

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.length : 0;
  }, [content]);

  const toolbarButtons = [
    { icon: Bold, title: '粗体', action: () => insertSnippet('**', '**', '粗体文本') },
    { icon: Italic, title: '斜体', action: () => insertSnippet('*', '*', '斜体文本') },
    { icon: Strikethrough, title: '删除线', action: () => insertSnippet('~~', '~~', '删除文本') },
    { icon: Heading2, title: '标题', action: () => insertSnippet('\n## ', '\n', '二级标题') },
    { icon: Quote, title: '引用', action: () => insertSnippet('\n> ', '\n', '引用内容') },
    { icon: Code, title: '代码块', action: () => insertSnippet('\n```ts\n', '\n```\n', '// code') },
    { icon: Link2, title: '链接', action: () => insertSnippet('[', '](https://example.com)', '链接描述') },
    { icon: ImageIcon, title: '图片', action: () => insertSnippet('![', '](https://example.com/image.png)', '图片描述') },
    {
      icon: Table,
      title: '表格',
      action: () =>
        insertSnippet('\n| 列 1 | 列 2 |\n| :--- | :--- |\n| 内容 A | 内容 B |\n', '', '')
    },
    { icon: List, title: '无序列表', action: () => insertSnippet('\n- ', '', '列表项') },
    { icon: ListOrdered, title: '有序列表', action: () => insertSnippet('\n1. ', '', '列表项') },
    { icon: ListChecks, title: '任务列表', action: () => insertSnippet('\n- [ ] ', '', '待办事项') },
    { icon: Minus, title: '分割线', action: () => insertSnippet('\n---\n', '', '') }
  ];

  return (
    <div className="h-full w-full p-2 text-[var(--text-primary)] sm:p-3">
      <div className="glass-panel flex h-full flex-col overflow-hidden rounded-[1.5rem]">
      {/* Toolbar */}
      <div
        role="toolbar"
        aria-label="Markdown 工具"
        className="glass-toolbar tool-header flex shrink-0 flex-wrap items-center"
      >
        <div className="tool-title-group">
          <span className="tool-title">
            <FileText aria-hidden="true" />
            Markdown 编辑器
          </span>
        </div>

        <span className="tool-divider hidden sm:block" aria-hidden="true" />

        <div className="tool-group" role="group" aria-label="格式工具">
          {toolbarButtons.map(({ icon: Icon, title, action }) => (
            <button
              key={title}
              type="button"
              title={title}
              aria-label={title}
              onClick={action}
              className="glass-button tool-icon-button"
            >
              <Icon aria-hidden="true" />
            </button>
          ))}
        </div>

        <span className="tool-divider mx-1 hidden sm:block" aria-hidden="true" />

        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.markdown,.txt"
          className="hidden"
          onChange={handleImportFile}
        />
        <button
          type="button"
          title="导入 Markdown"
          onClick={() => fileInputRef.current?.click()}
          className="glass-button"
        >
          <Upload aria-hidden="true" />
          <span className="hidden md:inline">导入</span>
        </button>

        <button
          type="button"
          title="导出 Markdown"
          onClick={handleExportMd}
          className="glass-button"
        >
          <Download aria-hidden="true" />
          <span className="hidden md:inline">.md</span>
        </button>

        <button
          type="button"
          title="导出 HTML"
          onClick={handleExportHtml}
          className="glass-button"
        >
          <FileCode aria-hidden="true" />
          <span className="hidden md:inline">.html</span>
        </button>

        <button
          type="button"
          title={previewOnly ? '双栏编辑' : '仅预览'}
          aria-pressed={previewOnly}
          onClick={() => setPreviewOnly((v) => !v)}
          className={`glass-button ${previewOnly ? 'is-active' : ''}`}
        >
          {previewOnly ? (
            <SplitSquareHorizontal aria-hidden="true" />
          ) : (
            <Eye aria-hidden="true" />
          )}
          <span className="hidden md:inline">{previewOnly ? '双栏' : '仅预览'}</span>
        </button>

        <button
          type="button"
          title="清空内容"
          onClick={() => {
            if (window.confirm('确定清空当前 Markdown 内容吗？')) {
              setContent('');
              flash('已清空');
            }
          }}
          className="glass-button tool-icon-button is-danger"
        >
          <Trash2 aria-hidden="true" />
        </button>

        <div className="tool-status flex items-center gap-3">
          {statusMsg && <span className="font-medium text-[var(--accent)]">{statusMsg}</span>}
          <span className="inline-flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            {wordCount} 字符
          </span>
        </div>
      </div>

      {/* Main Split Pane */}
      <div
        ref={splitPaneRef}
        className={`markdown-split flex min-h-0 w-full flex-1 overflow-hidden ${
          isSplitterDragging ? 'is-resizing' : ''
        }`}
        style={{ '--editor-width': `${editorPercent}%` } as CSSProperties}
      >
        {!previewOnly && (
          <>
            <div className="markdown-editor-pane flex h-full min-w-0 flex-col">
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                spellCheck={false}
                placeholder="在此输入 Markdown 内容..."
                className="h-full w-full flex-1 resize-none bg-transparent p-5 font-mono text-sm leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div
              ref={splitterRef}
              role="separator"
              aria-orientation="vertical"
              aria-label="调整 Markdown 编辑区和预览区宽度"
              aria-valuemin={MIN_EDITOR_PERCENT}
              aria-valuemax={MAX_EDITOR_PERCENT}
              aria-valuenow={Math.round(editorPercent)}
              aria-valuetext={`编辑区 ${Math.round(editorPercent)}%，预览区 ${Math.round(100 - editorPercent)}%`}
              tabIndex={0}
              title="拖动调整宽度，双击重置；聚焦后可用方向键微调"
              className={`splitter markdown-splitter hidden shrink-0 sm:block ${
                isSplitterDragging ? 'dragging' : ''
              }`}
              onPointerDown={handleSplitterPointerDown}
              onPointerMove={handleSplitterPointerMove}
              onPointerUp={(event) => finishSplitDrag(event.pointerId)}
              onPointerCancel={(event) => finishSplitDrag(event.pointerId)}
              onLostPointerCapture={() => finishSplitDrag()}
              onDoubleClick={() => setEditorPercent(DEFAULT_EDITOR_PERCENT)}
              onKeyDown={handleSplitterKeyDown}
            >
              <span className="markdown-splitter-grip" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </div>
          </>
        )}

        <div
          className={`markdown-preview-pane h-full min-w-0 flex-1 overflow-y-auto p-5 sm:p-6 ${
            previewOnly ? 'mx-auto block w-full max-w-4xl' : 'hidden sm:block'
          }`}
        >
          <article
            ref={previewRef}
            className="md-preview"
            dangerouslySetInnerHTML={{ __html: renderedHtml }}
          />
        </div>
      </div>
      </div>
    </div>
  );
}

export default MarkdownEditorTool;
