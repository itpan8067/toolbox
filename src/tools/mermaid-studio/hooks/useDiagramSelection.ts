import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react';
import {
  extractClusterId,
  extractNodeId,
  parseEdgeEndpoints
} from '../core/mutator/codeMutator';
import { useEditorStore, type SelectedItem } from '../store/useEditorStore';

interface Options {
  code: string;
  panMode: boolean;
  viewportRef: RefObject<HTMLDivElement>;
  outputRef: RefObject<HTMLDivElement>;
  selectedItems: SelectedItem[];
  setSelectedItems: (items: SelectedItem[]) => void;
}

interface MarqueeStart {
  x: number;
  y: number;
  additive: boolean;
}

interface MarqueePoint {
  x: number;
  y: number;
}

function selectionKey(item: SelectedItem): string {
  return item.type === 'edge' ? `edge:${item.edgeIndex}` : `${item.type}:${item.id}`;
}

export function useDiagramSelection({
  code,
  panMode,
  viewportRef,
  outputRef,
  selectedItems,
  setSelectedItems
}: Options) {
  const [marqueeRect, setMarqueeRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const marqueeStartRef = useRef<MarqueeStart | null>(null);
  const marqueePointRef = useRef<MarqueePoint | null>(null);
  const marqueeHasMovedRef = useRef(false);
  const suppressNextClickRef = useRef(false);

  const finishMarqueeSelection = useCallback(() => {
    const start = marqueeStartRef.current;
    const current = marqueePointRef.current;
    const viewport = viewportRef.current;
    const svg = outputRef.current?.querySelector('svg');
    if (!start || !current || !viewport || !svg) return;

    const box = {
      left: Math.min(start.x, current.x),
      top: Math.min(start.y, current.y),
      right: Math.max(start.x, current.x),
      bottom: Math.max(start.y, current.y)
    };
    const viewportBounds = viewport.getBoundingClientRect();
    const intersects = (element: Element, expand = 0) => {
      const rect = element.getBoundingClientRect();
      const left = rect.left - viewportBounds.left - expand;
      const top = rect.top - viewportBounds.top - expand;
      const right = rect.right - viewportBounds.left + expand;
      const bottom = rect.bottom - viewportBounds.top + expand;
      return left <= box.right && right >= box.left && top <= box.bottom && bottom >= box.top;
    };

    const found: SelectedItem[] = [];
    svg.querySelectorAll<SVGGElement>('g.node').forEach((nodeEl) => {
      if (!intersects(nodeEl)) return;
      const id = extractNodeId(nodeEl, code);
      if (id) found.push({ type: 'node', id, el: nodeEl });
    });
    svg.querySelectorAll<SVGPathElement>('path.flowchart-link[data-edge-idx]').forEach((pathEl) => {
      if (!intersects(pathEl, 7)) return;
      const edgeIndex = Number(pathEl.getAttribute('data-edge-idx'));
      if (!Number.isInteger(edgeIndex)) return;
      const { src, tgt } = parseEdgeEndpoints(pathEl, code);
      found.push({ type: 'edge', edgeIndex, src, tgt, el: pathEl });
    });

    const base = start.additive ? useEditorStore.getState().selectedItems : [];
    const unique = new Map<string, SelectedItem>();
    [...base, ...found].forEach((item) => unique.set(selectionKey(item), item));
    setSelectedItems([...unique.values()]);
  }, [code, outputRef, setSelectedItems, viewportRef]);

  useEffect(() => {
    const onMove = (event: MouseEvent) => {
      const start = marqueeStartRef.current;
      const viewport = viewportRef.current;
      if (!start || !viewport) return;
      const bounds = viewport.getBoundingClientRect();
      const point = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top
      };
      marqueePointRef.current = point;
      if (Math.hypot(point.x - start.x, point.y - start.y) > 4) {
        marqueeHasMovedRef.current = true;
      }
      if (marqueeHasMovedRef.current) {
        setMarqueeRect({
          left: Math.min(start.x, point.x),
          top: Math.min(start.y, point.y),
          width: Math.abs(point.x - start.x),
          height: Math.abs(point.y - start.y)
        });
      }
    };

    const onUp = () => {
      if (!marqueeStartRef.current) return;
      if (marqueeHasMovedRef.current) {
        finishMarqueeSelection();
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);
      }
      marqueeStartRef.current = null;
      marqueePointRef.current = null;
      marqueeHasMovedRef.current = false;
      setMarqueeRect(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [finishMarqueeSelection, viewportRef]);

  // Draw independent outlines/glows for selected nodes, clusters and edges.
  useEffect(() => {
    const svg = outputRef.current?.querySelector('svg');
    if (!svg) return;
    svg.querySelectorAll('.selection-overlay').forEach((element) => element.remove());

    selectedItems.forEach((item) => {
      if (!svg.contains(item.el)) return;
      const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      overlay.setAttribute('class', 'selection-overlay');
      overlay.setAttribute('pointer-events', 'none');

      if (item.type === 'edge') {
        const d = item.el.getAttribute('d');
        if (!d) return;
        const glow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        glow.setAttribute('d', d);
        glow.setAttribute('fill', 'none');
        glow.setAttribute('stroke', '#3b82f6');
        glow.setAttribute('stroke-width', '7');
        glow.setAttribute('stroke-opacity', '0.32');
        glow.setAttribute('stroke-linecap', 'round');
        const highlight = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        highlight.setAttribute('d', d);
        highlight.setAttribute('fill', 'none');
        highlight.setAttribute('stroke', '#2563eb');
        highlight.setAttribute('stroke-width', '2.2');
        highlight.setAttribute('stroke-linecap', 'round');
        overlay.append(glow, highlight);
        item.el.parentNode?.appendChild(overlay);
        return;
      }

      const shape = (item.el.querySelector('.label-container, rect, polygon, circle, ellipse, path') ||
        item.el) as SVGGraphicsElement;
      if (typeof shape.getBBox !== 'function') return;
      try {
        const bbox = shape.getBBox();
        const padding = 4;
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', (bbox.x - padding).toFixed(2));
        rect.setAttribute('y', (bbox.y - padding).toFixed(2));
        rect.setAttribute('width', (bbox.width + padding * 2).toFixed(2));
        rect.setAttribute('height', (bbox.height + padding * 2).toFixed(2));
        rect.setAttribute('rx', '3');
        rect.setAttribute('fill', 'rgba(59,130,246,0.05)');
        rect.setAttribute('stroke', '#3b82f6');
        rect.setAttribute('stroke-width', '1.5');
        overlay.appendChild(rect);
        const transform = item.el.getAttribute('transform');
        if (transform) overlay.setAttribute('transform', transform);
        item.el.parentNode?.appendChild(overlay);
      } catch {
        // SVG elements can briefly detach while a Mermaid render is being replaced.
      }
    });

    return () => {
      svg.querySelectorAll('.selection-overlay').forEach((element) => element.remove());
    };
  }, [outputRef, selectedItems]);

  const handleViewportMouseDown = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || panMode) return;
    const target = event.target as Element;
    if (target.closest('g.node, .edge-hit-target, .edgeLabel, path.flowchart-link')) return;
    const bounds = viewportRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const point = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top
    };
    marqueeStartRef.current = {
      ...point,
      additive: event.shiftKey || event.ctrlKey || event.metaKey
    };
    marqueePointRef.current = point;
    marqueeHasMovedRef.current = false;
  }, [panMode, viewportRef]);

  const applySelection = useCallback((item: SelectedItem, additive: boolean) => {
    const current = useEditorStore.getState().selectedItems;
    if (!additive) {
      setSelectedItems([item]);
      return;
    }
    const key = selectionKey(item);
    const exists = current.some((entry) => selectionKey(entry) === key);
    setSelectedItems(exists
      ? current.filter((entry) => selectionKey(entry) !== key)
      : [...current, item]);
  }, [setSelectedItems]);

  const handleCanvasClick = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (panMode) return;
    const svg = outputRef.current?.querySelector('svg');
    if (!svg) return;
    const target = event.target as Element;
    const additive = event.ctrlKey || event.metaKey || event.shiftKey;

    const edgeHit = target.closest('.edge-hit-target, .edgeLabel');
    if (edgeHit) {
      const indexText = edgeHit.getAttribute('data-edge-idx');
      if (indexText !== null) {
        const edgeIndex = Number.parseInt(indexText, 10);
        const path = svg.querySelector<SVGPathElement>(
          `path.flowchart-link[data-edge-idx="${edgeIndex}"], path[data-edge-idx="${edgeIndex}"]:not(.edge-hit-target)`
        );
        if (path) {
          event.stopPropagation();
          const { src, tgt } = parseEdgeEndpoints(path, code);
          applySelection({ type: 'edge', edgeIndex, src, tgt, el: path }, additive);
          return;
        }
      }
    }

    const node = target.closest('g.node');
    if (node) {
      const id = extractNodeId(node, code);
      if (id) {
        event.stopPropagation();
        applySelection({ type: 'node', id, el: node }, additive);
        return;
      }
    }

    const cluster = target.closest('g.cluster');
    if (cluster) {
      const id = extractClusterId(cluster, code);
      if (id) {
        event.stopPropagation();
        applySelection({ type: 'cluster', id, el: cluster }, additive);
        return;
      }
    }

    if (!additive) setSelectedItems([]);
  }, [applySelection, code, outputRef, panMode, setSelectedItems]);

  return {
    marqueeRect,
    handleViewportMouseDown,
    handleCanvasClick
  };
}
