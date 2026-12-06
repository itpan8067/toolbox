export function roundOrthogonalPath(d: string, radius = 8): string {
  if (!d || /[CcQqSsTtAa]/.test(d)) return d;
  const tokens = d.match(/[MLHVmlhv]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  if (!tokens) return d;

  const pts: { x: number; y: number }[] = [];
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let i = 0;

  while (i < tokens.length) {
    if (/^[MLHVmlhv]$/.test(tokens[i])) {
      cmd = tokens[i++];
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      cx = parseFloat(tokens[i++]);
      cy = parseFloat(tokens[i++]);
      pts.push({ x: cx, y: cy });
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'm' || cmd === 'l') {
      cx += parseFloat(tokens[i++]);
      cy += parseFloat(tokens[i++]);
      pts.push({ x: cx, y: cy });
      if (cmd === 'm') cmd = 'l';
    } else if (cmd === 'H') {
      cx = parseFloat(tokens[i++]);
      pts.push({ x: cx, y: cy });
    } else if (cmd === 'h') {
      cx += parseFloat(tokens[i++]);
      pts.push({ x: cx, y: cy });
    } else if (cmd === 'V') {
      cy = parseFloat(tokens[i++]);
      pts.push({ x: cx, y: cy });
    } else if (cmd === 'v') {
      cy += parseFloat(tokens[i++]);
      pts.push({ x: cx, y: cy });
    } else {
      i++;
    }
  }
  if (pts.length < 3) return d;

  const clean = [pts[0]];
  for (let k = 1; k < pts.length; k++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[k].x - prev.x, pts[k].y - prev.y) > 0.5) {
      clean.push(pts[k]);
    }
  }
  if (clean.length < 3) return d;

  let out = `M ${clean[0].x.toFixed(2)} ${clean[0].y.toFixed(2)}`;
  for (let k = 1; k < clean.length - 1; k++) {
    const p0 = clean[k - 1];
    const p1 = clean[k];
    const p2 = clean[k + 1];
    const v1x = p0.x - p1.x;
    const v1y = p0.y - p1.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);
    if (len1 < 1 || len2 < 1 || Math.abs((v1x * v2y - v1y * v2x) / (len1 * len2)) < 0.05) {
      out += ` L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
      continue;
    }
    const r = Math.min(radius, len1 * 0.4, len2 * 0.4);
    out += ` L ${(p1.x + (v1x / len1) * r).toFixed(2)} ${(p1.y + (v1y / len1) * r).toFixed(2)} Q ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} ${(p1.x + (v2x / len2) * r).toFixed(2)} ${(p1.y + (v2y / len2) * r).toFixed(2)}`;
  }
  const last = clean[clean.length - 1];
  return `${out} L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
}

/**
 * Post-processes Mermaid SVG with read/write separation (reads getBBox before DOM mutations)
 * and stamps data attributes for O(1) single-handler event delegation.
 */
export function postProcessSvg(svg: SVGSVGElement, code: string): void {
  svg.style.maxWidth = 'none';

  // --- READ PHASE: compute cluster spatial order before writing any DOM ---
  const clusters = Array.from(svg.querySelectorAll<SVGGElement>('g.cluster'));
  const clusterMeta = clusters
    .map((cl) => {
      let x = 0;
      let y = 0;
      try {
        const b = cl.getBBox();
        x = b.x;
        y = b.y;
      } catch {
        // ignore detached bbox
      }
      return { cl, x, y };
    })
    .sort((a, b) => (Math.abs(a.y - b.y) > 40 ? a.y - b.y : a.x - b.x));

  // Parse linkStyle directives as fallback for ELK layout
  const linkStyleMap = new Map<number, Record<string, string>>();
  code.split('\n').forEach((line) => {
    const m = line.match(/^\s*linkStyle\s+(\d+)\s+(.+)$/);
    if (m) {
      const idx = parseInt(m[1], 10);
      const props: Record<string, string> = {};
      m[2].split(',').forEach((part) => {
        const [k, ...v] = part.split(':');
        if (k && v.length) props[k.trim()] = v.join(':').trim();
      });
      linkStyleMap.set(idx, props);
    }
  });

  let edgePaths = Array.from(svg.querySelectorAll<SVGPathElement>('path.flowchart-link'));
  if (!edgePaths.length) {
    edgePaths = Array.from(
      svg.querySelectorAll<SVGPathElement>(
        '.edgePaths path:not(.edge-hit-target), .edgePath path:not(.edge-hit-target)'
      )
    );
  }

  // --- WRITE PHASE ---
  clusterMeta.forEach((item, idx) => {
    item.cl.setAttribute('data-cluster-idx', String(idx % 5));
  });

  edgePaths.forEach((p, idx) => {
    const d = p.getAttribute('d');
    const rounded = d ? roundOrthogonalPath(d, 8) : '';
    if (rounded) p.setAttribute('d', rounded);
    p.setAttribute('data-edge-idx', String(idx));

    const ls = linkStyleMap.get(idx);
    if (ls) {
      if (ls.stroke) p.style.stroke = ls.stroke;
      if (ls['stroke-width']) p.style.strokeWidth = ls['stroke-width'];
      if (ls['stroke-dasharray']) {
        p.style.setProperty('stroke-dasharray', ls['stroke-dasharray'], 'important');
      }
    }

    // Add wide invisible hit target for easy edge clicking in Select mode
    const hit = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    hit.setAttribute('d', rounded);
    hit.setAttribute('fill', 'none');
    hit.setAttribute('stroke', 'transparent');
    hit.setAttribute('stroke-width', '14');
    hit.setAttribute('class', 'edge-hit-target');
    hit.setAttribute('data-edge-idx', String(idx));
    if (p.parentNode) p.parentNode.appendChild(hit);
  });

  // Stamp edge index on edge labels for delegated click selection & apply linkStyle font styles
  const edgeLabels = Array.from(svg.querySelectorAll<SVGGElement>('.edgeLabel'));
  edgeLabels.forEach((lbl, idx) => {
    lbl.setAttribute('data-edge-idx', String(idx));
    const ls = linkStyleMap.get(idx);
    if (ls && (ls.color || ls['font-size'] || ls['font-weight'] || ls['font-style'])) {
      const targets = [
        lbl,
        ...Array.from(lbl.querySelectorAll<HTMLElement | SVGElement>('.labelBkg, span, p, div, text'))
      ];
      targets.forEach((el) => {
        if (ls.color) el.style.setProperty('color', ls.color, 'important');
        if (ls['font-size']) el.style.setProperty('font-size', ls['font-size'], 'important');
        if (ls['font-weight']) el.style.setProperty('font-weight', ls['font-weight'], 'important');
        if (ls['font-style']) el.style.setProperty('font-style', ls['font-style'], 'important');
      });
    }
  });
}
