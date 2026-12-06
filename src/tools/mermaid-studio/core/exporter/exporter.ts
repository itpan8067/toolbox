import { downloadBlob } from '../../../../shared/utils/downloadFile';
import type { ThemeKey } from '../constants';

function getExportStyles(theme: ThemeKey, darkMode: boolean): string {
  const effectiveTheme = darkMode && theme === 'redux' ? 'dark' : theme;
  if (effectiveTheme !== 'redux') return '';
  return `
    svg { font-family: Inter, "PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif; }
    .node rect, .node circle, .node ellipse, .node polygon, .node path { stroke-width: 1.5px; rx: 0px; ry: 0px; }
    .edgeLabel foreignObject { overflow: visible !important; }
    .edgeLabel rect { fill: transparent !important; stroke: none !important; opacity: 0 !important; }
    .edgeLabel .labelBkg { background-color: #cfd5df !important; color: #111827 !important; border-radius: 2px !important; padding: 2px 6px !important; opacity: 1 !important; }
    .edgeLabel span, .edgeLabel p { background-color: transparent !important; color: #111827 !important; font-size: 12px !important; font-weight: 500 !important; white-space: nowrap !important; margin: 0 !important; padding: 0 !important; }
    .flowchart-link:not([style*="stroke"]), .edgePath path:not([style*="stroke"]), .edgePaths path:not([style*="stroke"]) { stroke: #18181b; }
    .flowchart-link, .edgePath path, .edgePaths path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .marker, marker path { fill: #18181b; stroke: #18181b; }
    .cluster rect { stroke-width: 1.25px; rx: 0px !important; ry: 0px !important; }
    .cluster[data-cluster-idx="0"] rect { fill: #fdf2ff; stroke: #d98bff; }
    .cluster[data-cluster-idx="1"] rect { fill: #eefcf9; stroke: #4fd1c5; }
    .cluster[data-cluster-idx="2"] rect { fill: #f0f9ff; stroke: #38bdf8; }
    .cluster[data-cluster-idx="3"] rect { fill: #fffbeb; stroke: #f59e0b; }
    .cluster[data-cluster-idx="4"] rect { fill: #fff1f2; stroke: #fb7185; }
    .cluster-label foreignObject { overflow: visible !important; }
  `;
}

/**
 * Converts HTML foreignObjects into multi-line SVG <tspan> elements
 * so PNG export remains sharp and preserves line breaks even when
 * browsers block foreignObject canvas rendering.
 */
function convertForeignObjectsToSvgText(clone: SVGSVGElement, darkMode: boolean): void {
  clone.querySelectorAll('foreignObject').forEach((fo) => {
    const rawHtml = fo.innerHTML || '';
    const lines = rawHtml
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>|<\/div>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const x = parseFloat(fo.getAttribute('x') || '0');
    const y = parseFloat(fo.getAttribute('y') || '0');
    const w = parseFloat(fo.getAttribute('width') || '0');
    const h = parseFloat(fo.getAttribute('height') || '0');
    const cx = x + w / 2;
    const cy = y + h / 2;

    const isEdgeLabel = Boolean(fo.closest('.edgeLabel'));
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');

    if (isEdgeLabel && lines.length > 0) {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', String(x - 4));
      rect.setAttribute('y', String(y - 2));
      rect.setAttribute('width', String(Math.max(w + 8, 24)));
      rect.setAttribute('height', String(Math.max(h + 4, 20)));
      rect.setAttribute('rx', '3');
      rect.setAttribute('fill', '#cfd5df');
      g.appendChild(rect);
    }

    const txtEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txtEl.setAttribute('x', String(cx));
    txtEl.setAttribute('text-anchor', 'middle');
    txtEl.setAttribute('font-size', isEdgeLabel ? '12' : '13');
    txtEl.setAttribute('fill', isEdgeLabel ? '#111827' : darkMode ? '#f1f5f9' : '#1e293b');
    txtEl.setAttribute('font-family', 'Inter, PingFang SC, Microsoft YaHei, sans-serif');

    const lineHeight = 18;
    const startY = cy - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, idx) => {
      const tspan = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      tspan.setAttribute('x', String(cx));
      tspan.setAttribute('y', String(startY + idx * lineHeight));
      tspan.setAttribute('dominant-baseline', 'central');
      tspan.textContent = line;
      txtEl.appendChild(tspan);
    });

    g.appendChild(txtEl);
    fo.parentNode?.replaceChild(g, fo);
  });
}

export function prepareExportSvg(
  svgEl: SVGSVGElement | null,
  theme: ThemeKey,
  darkMode: boolean,
  stripForeignObjects = false
): { serialized: string; width: number; height: number } | null {
  if (!svgEl) return null;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.querySelector('#node-selection-overlay')?.remove();
  clone.querySelectorAll('.edge-hit-target').forEach((el) => el.remove());

  const bbox = svgEl.getBBox();
  const pad = 20;
  const vbX = Math.floor(bbox.x - pad);
  const vbY = Math.floor(bbox.y - pad);
  const width = Math.ceil(bbox.width + pad * 2);
  const height = Math.ceil(bbox.height + pad * 2);

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('viewBox', `${vbX} ${vbY} ${width} ${height}`);
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  styleEl.textContent = getExportStyles(theme, darkMode);
  clone.insertBefore(styleEl, clone.firstChild);

  if (stripForeignObjects) {
    convertForeignObjectsToSvgText(clone, darkMode);
  }

  const serialized = new XMLSerializer().serializeToString(clone);
  return { serialized, width, height };
}

function getSafeFilename(title: string, ext: string): string {
  const base = (title || 'diagram').replace(/[\\/:*?"<>|]/g, '_').trim() || 'diagram';
  return `${base}.${ext}`;
}

export function downloadSVG(svgEl: SVGSVGElement | null, title: string, theme: ThemeKey, darkMode: boolean): boolean {
  const res = prepareExportSvg(svgEl, theme, darkMode, false);
  if (!res) return false;
  const blob = new Blob([res.serialized], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, getSafeFilename(title, 'svg'));
  return true;
}

function renderSvgToCanvas(
  svgEl: SVGSVGElement | null,
  theme: ThemeKey,
  darkMode: boolean,
  scale: number,
  transparent: boolean,
  stripForeignObjects: boolean
): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const res = prepareExportSvg(svgEl, theme, darkMode, stripForeignObjects);
    if (!res) return reject(new Error('No SVG'));
    const bytes = new TextEncoder().encode(res.serialized);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    const b64 = btoa(bin);

    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(res.width * scale);
        canvas.height = Math.round(res.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No 2D context'));
        if (!transparent) {
          ctx.fillStyle = darkMode || theme === 'dark' ? '#0f172a' : '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, res.width, res.height);
        // Probe taint before returning
        canvas.toDataURL('image/png');
        resolve(canvas);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = (e) => reject(e);
    img.src = `data:image/svg+xml;base64,${b64}`;
  });
}

async function getPngCanvas(
  svgEl: SVGSVGElement | null,
  theme: ThemeKey,
  darkMode: boolean,
  scale: number,
  transparent: boolean
): Promise<HTMLCanvasElement> {
  try {
    return await renderSvgToCanvas(svgEl, theme, darkMode, scale, transparent, false);
  } catch {
    return await renderSvgToCanvas(svgEl, theme, darkMode, scale, transparent, true);
  }
}

export async function downloadPNG(
  svgEl: SVGSVGElement | null,
  title: string,
  theme: ThemeKey,
  darkMode: boolean,
  scale = 2,
  transparent = false
): Promise<boolean> {
  try {
    const canvas = await getPngCanvas(svgEl, theme, darkMode, scale, transparent);
    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Unable to encode PNG'));
      }, 'image/png');
    });
    downloadBlob(pngBlob, getSafeFilename(title, 'png'));
    return true;
  } catch {
    return false;
  }
}

export async function copyPngToClipboard(
  svgEl: SVGSVGElement | null,
  theme: ThemeKey,
  darkMode: boolean,
  scale = 2
): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
  try {
    const canvas = await getPngCanvas(svgEl, theme, darkMode, scale, false);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
