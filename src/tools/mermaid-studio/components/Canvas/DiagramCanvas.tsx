import { useCallback, useEffect, useRef, useState } from 'react';
import { Hand, Maximize2, MousePointer2, ZoomIn, ZoomOut } from 'lucide-react';
import { DIRECTION_OPTIONS, LAYOUT_OPTIONS, THEME_OPTIONS, type DirectionKey } from '../../core/constants';
import { detectDirection, mutateDirection } from '../../core/mutator/codeMutator';
import { mermaidEngine } from '../../core/renderer/mermaidEngine';
import { postProcessSvg } from '../../core/renderer/svgPostProcessor';
import { useEditorStore } from '../../store/useEditorStore';
import { SelectionToolbar } from './SelectionToolbar';
import { useDiagramSelection } from '../../hooks/useDiagramSelection';

export interface CanvasHandle {
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  fitToView: () => void;
  getSvgElement: () => SVGSVGElement | null;
}

interface Props {
  canvasRef: React.MutableRefObject<CanvasHandle | null>;
  onApplyCode: (nextCode: string, toastMsg?: string) => void;
}

export function DiagramCanvas({ canvasRef, onApplyCode }: Props) {
  const code = useEditorStore((s) => s.code);
  const autoUpdate = useEditorStore((s) => s.autoUpdate);
  const theme = useEditorStore((s) => s.theme);
  const darkMode = useEditorStore((s) => s.darkMode);
  const layout = useEditorStore((s) => s.layout);
  const panMode = useEditorStore((s) => s.panMode);
  const renderRequestSeq = useEditorStore((s) => s.renderRequestSeq);
  const fitRequestSeq = useEditorStore((s) => s.fitRequestSeq);
  const setTheme = useEditorStore((s) => s.setTheme);
  const setLayout = useEditorStore((s) => s.setLayout);
  const togglePanMode = useEditorStore((s) => s.togglePanMode);
  const selectedItems = useEditorStore((s) => s.selectedItems);
  const setSelectedItems = useEditorStore((s) => s.setSelectedItems);
  const setError = useEditorStore((s) => s.setError);
  const showToast = useEditorStore((s) => s.showToast);

  const panelRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  const transformRef = useRef({ x: 0, y: 0, zoom: 1 });
  const rafRef = useRef<number | null>(null);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const zoomLabelRef = useRef<HTMLDivElement>(null);

  const [openMenu, setOpenMenu] = useState<'theme' | 'dir' | 'layout' | null>(null);
  const [tbPosSeq, setTbPosSeq] = useState(0);
  const { marqueeRect, handleViewportMouseDown, handleCanvasClick } = useDiagramSelection({
    code,
    panMode,
    viewportRef,
    outputRef,
    selectedItems,
    setSelectedItems
  });

  const currentDirection = detectDirection(code) || 'TD';
  const dirInfo = DIRECTION_OPTIONS.find((d) => d.key === currentDirection) || DIRECTION_OPTIONS[0];
  const themeInfo = THEME_OPTIONS.find((t) => t.key === theme) || THEME_OPTIONS[0];
  const layoutInfo = LAYOUT_OPTIONS.find((l) => l.key === layout) || LAYOUT_OPTIONS[0];

  const scheduleApplyTransform = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const stage = stageRef.current;
      if (!stage) return;
      const { x, y, zoom } = transformRef.current;
      stage.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoom})`;
      if (zoomLabelRef.current) {
        zoomLabelRef.current.textContent = `${Math.round(zoom * 100)}%`;
      }
    });
  }, []);

  const zoomBy = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const ox = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      const oy = clientY !== undefined ? clientY - rect.top : rect.height / 2;
      const t = transformRef.current;
      const nextZoom = Math.min(4, Math.max(0.15, t.zoom * factor));
      const ratio = nextZoom / t.zoom;
      t.x = ox - (ox - t.x) * ratio;
      t.y = oy - (oy - t.y) * ratio;
      t.zoom = nextZoom;
      scheduleApplyTransform();
      setTbPosSeq((n) => n + 1);
    },
    [scheduleApplyTransform]
  );

  const resetZoom = useCallback(() => {
    const vp = viewportRef.current;
    const out = outputRef.current;
    if (!vp || !out) return;
    const rect = vp.getBoundingClientRect();
    const w = out.offsetWidth || 400;
    const h = out.offsetHeight || 300;
    transformRef.current = {
      zoom: 1,
      x: Math.round((rect.width - w) / 2),
      y: Math.round((rect.height - h) / 2)
    };
    scheduleApplyTransform();
    setTbPosSeq((n) => n + 1);
  }, [scheduleApplyTransform]);

  const fitToView = useCallback(() => {
    const vp = viewportRef.current;
    const out = outputRef.current;
    if (!vp || !out) return;
    const rect = vp.getBoundingClientRect();
    const w = out.offsetWidth;
    const h = out.offsetHeight;
    if (!w || !h || !rect.width || !rect.height) return;
    const pad = 48;
    const scaleX = (rect.width - pad * 2) / w;
    const scaleY = (rect.height - pad * 2) / h;
    const zoom = Math.min(1.25, Math.max(0.2, Math.min(scaleX, scaleY)));
    transformRef.current = {
      zoom,
      x: Math.round((rect.width - w * zoom) / 2),
      y: Math.round((rect.height - h * zoom) / 2)
    };
    scheduleApplyTransform();
    setTbPosSeq((n) => n + 1);
  }, [scheduleApplyTransform]);

  useEffect(() => {
    canvasRef.current = {
      zoomBy: (f) => zoomBy(f),
      resetZoom,
      fitToView,
      getSvgElement: () => outputRef.current?.querySelector('svg') || null
    };
  }, [canvasRef, zoomBy, resetZoom, fitToView]);

  // Render Mermaid diagram (debounced when autoUpdate is active).
  // In manual mode, only a new renderRequestSeq triggers another render.
  const shouldFitNext = useRef(true);
  const lastManualRenderSeq = useRef<number | null>(null);
  useEffect(() => {
    shouldFitNext.current = true;
  }, [fitRequestSeq]);

  useEffect(() => {
    // The output DOM is recreated with the canvas, so the previous successful
    // render cannot be reused even when the diagram source is unchanged.
    mermaidEngine.invalidateCache();
  }, []);

  useEffect(() => {
    if (!autoUpdate && lastManualRenderSeq.current === renderRequestSeq) return;

    const edgeCount = (code.match(/(?:-->|---|-.->|==>|--x|--o|<-->|<--|x--|o--)/g) || []).length;
    const complexityScore = code.split('\n').length + edgeCount * 2;
    const delay = complexityScore > 600 ? 520 : complexityScore > 250 ? 360 : 220;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await mermaidEngine.render({ code, theme, darkMode, layout });
        if (cancelled || !res || res.skipped) return;
        const container = outputRef.current;
        if (!container) return;
        container.innerHTML = res.svg;
        setError(null);
        setSelectedItems([]);

        const svgEl = container.querySelector('svg');
        if (svgEl) {
          postProcessSvg(svgEl, code);
        }
        if (shouldFitNext.current) {
          shouldFitNext.current = false;
          requestAnimationFrame(() => fitToView());
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err || 'Invalid Mermaid syntax');
          setError(msg);
        }
      } finally {
        if (!cancelled) lastManualRenderSeq.current = renderRequestSeq;
      }
    }, autoUpdate ? delay : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      // The Mermaid worker cannot always be interrupted mid-layout, but its
      // result is marked stale immediately and will never replace newer code.
      mermaidEngine.cancelPendingRender();
    };
  }, [code, theme, darkMode, layout, autoUpdate, renderRequestSeq, fitToView, setError, setSelectedItems]);

  // Native wheel zoom (passive: false)
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.1 : 0.9, e.clientX, e.clientY);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  // Window mousemove/mouseup for panning. Marquee selection lives in its own hook.
  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      if (!isPanningRef.current) return;
      transformRef.current.x = event.clientX - panStartRef.current.x;
      transformRef.current.y = event.clientY - panStartRef.current.y;
      scheduleApplyTransform();
    };
    const onUp = () => {
      if (!isPanningRef.current) return;
      isPanningRef.current = false;
      setTbPosSeq((n) => n + 1);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [scheduleApplyTransform]);

  // Close top dropdowns on outside click.
  useEffect(() => {
    const onDocClick = () => setOpenMenu(null);
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const handleDirectionChange = (dir: DirectionKey) => {
    setOpenMenu(null);
    const next = mutateDirection(code, dir);
    if (next) {
      shouldFitNext.current = true;
      onApplyCode(next);
    } else {
      showToast('当前图表类型不支持方向切换');
    }
  };

  const isRedux = !(darkMode && theme === 'redux') && theme === 'redux';
  const isDarkCanvas = darkMode || theme === 'dark';

  return (
    <main
      ref={panelRef}
      id="canvas-panel"
      className={`relative flex-1 min-w-0 h-full overflow-hidden canvas-grid ${
        isDarkCanvas ? 'dark-canvas' : ''
      } ${!panMode ? 'select-mode' : ''}`}
    >
      {/* Top-Center: Theme, Direction, Layout Engine (All Centered Dropdowns) */}
      <div className="absolute left-1/2 top-14 z-20 flex -translate-x-1/2 items-center justify-center gap-1.5 sm:top-3 sm:gap-2">
        {/* Theme Selector */}
        <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'theme' ? null : 'theme')}
            className="glass-panel inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-xs font-medium text-[var(--text-primary)] transition hover:border-teal-400/30"
          >
            <span>{themeInfo.label}</span>
            <span className="rainbow-ring">
              <span className="rainbow-ring-inner" />
            </span>
          </button>
          {openMenu === 'theme' && (
            <div className="glass-popover absolute left-1/2 top-full z-50 mt-1.5 w-36 -translate-x-1/2 p-1.5 text-xs font-medium">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTheme(t.key);
                    setOpenMenu(null);
                  }}
                  className={`w-full px-3 py-2 hover:bg-[var(--glass-hover)] flex items-center justify-center gap-2 transition ${
                    t.key === theme
                      ? 'bg-teal-500/10 text-[var(--accent)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${t.dot}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Direction Selector */}
        <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'dir' ? null : 'dir')}
            className="glass-panel inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium text-[var(--text-primary)] transition hover:border-teal-400/30"
          >
            <span>{dirInfo.label}</span>
            <span className="font-bold">{dirInfo.arrow}</span>
          </button>
          {openMenu === 'dir' && (
            <div className="glass-popover absolute left-1/2 top-full z-50 mt-1.5 w-32 -translate-x-1/2 p-1.5 text-xs font-medium">
              {DIRECTION_OPTIONS.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => handleDirectionChange(d.key)}
                  className={`w-full px-3 py-2 hover:bg-[var(--glass-hover)] flex items-center justify-center gap-2 transition ${
                    d.key === currentDirection
                      ? 'bg-teal-500/10 text-[var(--accent)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span>{d.label}</span>
                  <span>{d.arrow}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Layout Engine Dropdown (ELK / Dagre) */}
        <div className="relative flex justify-center" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'layout' ? null : 'layout')}
            title="选择布局引擎"
            className="glass-panel inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-medium text-[var(--text-primary)] transition hover:border-teal-400/30"
          >
            <span>布局:</span>
            <span className="font-mono font-semibold">{layoutInfo.label}</span>
          </button>
          {openMenu === 'layout' && (
            <div className="glass-popover absolute left-1/2 top-full z-50 mt-1.5 w-36 -translate-x-1/2 p-1.5 text-xs font-medium">
              {LAYOUT_OPTIONS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => {
                    setLayout(l.key);
                    setOpenMenu(null);
                  }}
                  className={`w-full px-3 py-2 hover:bg-[var(--glass-hover)] flex items-center justify-center gap-2 transition ${
                    l.key === layout
                      ? 'bg-teal-500/10 text-[var(--accent)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span className="font-mono font-semibold">{l.label}</span>
                  <span className="text-[11px] opacity-75">{l.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right-Edge Mode & Zoom Controls */}
      <div className="glass-panel absolute right-3 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1 rounded-2xl p-1.5">
        <button
          type="button"
          onClick={togglePanMode}
          title={panMode ? "手型：拖动画布 (H)；点击切换选择模式" : "选择：点击选择，Ctrl/Shift+点击多选，空白处拖拽框选 (H)"}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition ${
            panMode
              ? 'bg-[var(--glass-hover)] text-[var(--text-primary)]'
              : 'bg-teal-500/10 text-[var(--accent)] ring-1 ring-teal-400/30'
          }`}
        >
          {panMode ? <Hand className="w-4 h-4" /> : <MousePointer2 className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          title="放大 (Ctrl +)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-hover)] hover:text-[var(--text-primary)]"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomBy(0.84)}
          title="缩小 (Ctrl -)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-hover)] hover:text-[var(--text-primary)]"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={resetZoom}
          title="原始比例 1:1 (Ctrl 0)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-hover)] hover:text-[var(--text-primary)]"
        >
          1:1
        </button>
        <button
          type="button"
          onClick={fitToView}
          title="适应画布 (Shift 1)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-hover)] hover:text-[var(--text-primary)]"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Viewport & GPU-composited Stage */}
      <div
        ref={viewportRef}
        id="canvas-viewport"
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          if (panMode) {
            isPanningRef.current = true;
            panStartRef.current = {
              x: e.clientX - transformRef.current.x,
              y: e.clientY - transformRef.current.y
            };
            return;
          }
          handleViewportMouseDown(e);
        }}
        onClick={handleCanvasClick}
        onDoubleClick={() => {
          if (panMode) fitToView();
        }}
        className={`w-full h-full overflow-hidden relative ${
          panMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
      >
        {marqueeRect && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-20 border border-blue-500 bg-blue-400/10"
            style={{
              left: marqueeRect.left,
              top: marqueeRect.top,
              width: marqueeRect.width,
              height: marqueeRect.height
            }}
          />
        )}
        <div
          ref={stageRef}
          className="origin-top-left inline-block will-change-transform"
          style={{ transform: 'translate3d(0px, 0px, 0) scale(1)' }}
        >
          <div
            ref={outputRef}
            id="mermaid-output"
            className={`${isRedux ? 'theme-redux-color' : ''} p-10 inline-block`}
          />
        </div>
      </div>

      {/* Bottom-Right Zoom Indicator */}
      <div
        ref={zoomLabelRef}
        className="glass-chip absolute bottom-3 right-3 z-20 px-2.5 py-1.5 font-mono text-[11px] shadow-sm"
      >
        100%
      </div>

      {/* Contextual Floating Edit Toolbar */}
      <SelectionToolbar
        canvasPanelRef={panelRef}
        onApplyCode={onApplyCode}
        positionSeq={tbPosSeq}
      />
    </main>
  );
}
