import type { DirectionKey } from '../constants';

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function stripRenderPrefix(raw: string | null): string {
  return (raw || '').replace(/^mermaid-svg-\d+[-_]/, '');
}

export function extractNodeId(nodeEl: Element, code: string): string {
  const candidates = [nodeEl.getAttribute('data-id'), nodeEl.getAttribute('id')].filter(
    (v): v is string => Boolean(v)
  );
  for (const raw of candidates) {
    const cleaned = stripRenderPrefix(raw);
    const m = cleaned.match(/^flowchart-(.+)-\d+$/);
    if (m) return m[1];
    if (!/^mermaid-svg-\d+/.test(cleaned) && new RegExp(`\\b${escapeRegExp(cleaned)}\\b`).test(code)) {
      return cleaned;
    }
  }
  const labelText = (nodeEl.querySelector('.nodeLabel, text')?.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (labelText) {
    const defRe =
      /\b([A-Za-z0-9_-]+)\s*(?:\[\(([^)]*)\)\]|\[\[([^\]]*)\]\]|\(\[([^\]]*)\]\)|\(\(([^)]*)\)\)|\{\{([^}]*)\}\}|\[([^\]]*)\]|\(([^)]*)\)|\{([^}]*)\})/g;
    let match: RegExpExecArray | null;
    while ((match = defRe.exec(code)) !== null) {
      const inner = (match.slice(2).find((v) => v !== undefined) || '')
        .replace(/^["']|["']$/g, '')
        .replace(/<br\s*\/?>/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (inner && inner === labelText) return match[1];
    }
  }
  const fallback = stripRenderPrefix(candidates[0] || '');
  return fallback.replace(/^flowchart-/, '').replace(/-\d+$/, '');
}

export function extractClusterId(clusterEl: Element, code: string): string {
  const subMatches = [...code.matchAll(/^\s*subgraph\s+([A-Za-z0-9_-]+)/gm)].map((m) => m[1]);
  const candidates = [clusterEl.getAttribute('data-id'), clusterEl.getAttribute('id')]
    .filter((v): v is string => Boolean(v))
    .map(stripRenderPrefix);
  for (const c of candidates) {
    if (subMatches.includes(c)) return c;
    const stripped = c.replace(/^flowchart-/, '').replace(/-\d+$/, '');
    if (subMatches.includes(stripped)) return stripped;
  }
  const labelText = (clusterEl.querySelector('.cluster-label')?.textContent || clusterEl.textContent || '')
    .replace(/\s+/g, ' ')
    .trim();
  for (const id of subMatches) {
    const lm = code.match(new RegExp(`subgraph\\s+${escapeRegExp(id)}\\s*\\["?([^"\\]\\n]+)`));
    if (lm && labelText.includes(lm[1].trim())) return id;
  }
  return candidates[0] || '';
}

export function parseEdgeEndpoints(pathEl: Element, code: string): { src: string | null; tgt: string | null } {
  const rawId = stripRenderPrefix(pathEl.getAttribute('data-id') || pathEl.getAttribute('id') || '');
  const bodyMatch = rawId.match(/^L[_-](.+)[_-]\d+$/);
  if (!bodyMatch) return { src: null, tgt: null };
  const body = bodyMatch[1];
  for (let i = 1; i < body.length - 1; i++) {
    if (body[i] === '_' || body[i] === '-') {
      const left = body.slice(0, i);
      const right = body.slice(i + 1);
      if (
        new RegExp(`\\b${escapeRegExp(left)}\\b`).test(code) &&
        new RegExp(`\\b${escapeRegExp(right)}\\b`).test(code)
      ) {
        return { src: left, tgt: right };
      }
    }
  }
  const m = rawId.match(/^L_(.+?)_(.+?)_\d+$/) || rawId.match(/^L-(.+?)-(.+?)-\d+$/);
  return m ? { src: m[1], tgt: m[2] } : { src: null, tgt: null };
}

export interface ParsedEdgeLine {
  indent: string;
  left: string;
  label: string;
  op: string;
  right: string;
}

export function parseEdgeLine(line: string): ParsedEdgeLine | null {
  const indentMatch = line.match(/^(\s*)/);
  const indent = indentMatch ? indentMatch[1] : '';
  const trimmed = line.trim();
  if (!trimmed || /^(%%|subgraph|end|style|linkStyle|classDef|class|flowchart|graph)\b/.test(trimmed)) {
    return null;
  }

  const inlinePatterns: { re: RegExp; fixedOp?: string }[] = [
    { re: /^(.+?)\s+--\s+(.+?)\s+(<-->|-->|---|--o|--x)\s+(.+)$/ },
    { re: /^(.+?)\s+-\.\s+(.+?)\s+\.->\s+(.+)$/, fixedOp: '-.->' },
    { re: /^(.+?)\s+-\.\s+(.+?)\s+\.-\s+(.+)$/, fixedOp: '-.-' },
    { re: /^(.+?)\s+==\s+(.+?)\s+==>\s+(.+)$/, fixedOp: '==>' },
    { re: /^(.+?)\s+==\s+(.+?)\s+===\s+(.+)$/, fixedOp: '===' }
  ];

  for (const pat of inlinePatterns) {
    const m = trimmed.match(pat.re);
    if (m) {
      const left = m[1].trim();
      const rawLabel = m[2].trim().replace(/^["']|["']$/g, '');
      const op = pat.fixedOp || m[3];
      const right = (pat.fixedOp ? m[3] : m[4]).trim();
      return { indent, left, label: rawLabel, op, right };
    }
  }

  const stdRe = /^(.+?)\s*(<-->|-\.->|-->|==>|===|---|-\.-|--o|--x)\s*(?:\|\s*"?([^|\n]*?)"?\s*\|)?\s*(.+)$/;
  const m = trimmed.match(stdRe);
  if (!m) return null;
  const left = m[1].trim();
  const op = m[2];
  const rawLabel = (m[3] || '').trim().replace(/^["']|["']$/g, '');
  const right = m[4].trim();
  if (!left || !right) return null;
  return { indent, left, label: rawLabel, op, right };
}

export function formatEdgeLine({ indent, left, label, op, right }: ParsedEdgeLine): string {
  const cleanLabel = (label || '').replace(/"/g, '&quot;').replace(/\|/g, '/').trim();
  if (cleanLabel) {
    return `${indent}${left} ${op}|"${cleanLabel}"| ${right}`;
  }
  return `${indent}${left} ${op} ${right}`;
}

export function findEdgeLineIndex(
  code: string,
  src: string | null,
  tgt: string | null,
  fallbackIndex: number
): number {
  const lines = code.split('\n');
  const edgeLines: { lineIdx: number; parsed: ParsedEdgeLine }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const parsed = parseEdgeLine(lines[i]);
    if (parsed) edgeLines.push({ lineIdx: i, parsed });
  }

  if (src && tgt) {
    const srcRe = new RegExp(`\\b${escapeRegExp(src)}\\b`);
    const tgtRe = new RegExp(`\\b${escapeRegExp(tgt)}\\b`);
    const exact = edgeLines.find(({ parsed }) => srcRe.test(parsed.left) && tgtRe.test(parsed.right));
    if (exact) return exact.lineIdx;
  }

  let edgeCounter = 0;
  for (const { lineIdx, parsed } of edgeLines) {
    const span = parsed.left.split('&').length * parsed.right.split('&').length;
    if (fallbackIndex >= edgeCounter && fallbackIndex < edgeCounter + span) {
      return lineIdx;
    }
    edgeCounter += span;
  }
  return -1;
}

export function getStyleProps(code: string, targetId: string): Record<string, string> {
  const props: Record<string, string> = {};
  if (!targetId) return props;
  const re = new RegExp(`^\\s*style\\s+${escapeRegExp(targetId)}\\s+(.+)$`, 'm');
  const m = code.match(re);
  if (m) {
    m[1].split(',').forEach((part) => {
      const [k, ...v] = part.split(':');
      if (k && v.length) props[k.trim()] = v.join(':').trim();
    });
  }
  return props;
}

export function mutateStyleDirectives(
  code: string,
  targetId: string,
  updates: Record<string, string | null | undefined>
): string {
  const lines = code.split('\n');
  const re = new RegExp(`^\\s*style\\s+${escapeRegExp(targetId)}\\s+(.+)$`);
  let found = false;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re);
    if (m) {
      const props: Record<string, string> = {};
      m[1].split(',').forEach((part) => {
        const [k, ...v] = part.split(':');
        if (k && v.length) props[k.trim()] = v.join(':').trim();
      });
      Object.entries(updates).forEach(([k, v]) => {
        if (v === null || v === undefined || v === '') delete props[k];
        else props[k] = v;
      });
      const entries = Object.entries(props);
      if (entries.length) {
        lines[i] = `  style ${targetId} ${entries.map(([k, v]) => `${k}:${v}`).join(',')}`;
      } else {
        lines.splice(i, 1);
      }
      found = true;
      break;
    }
  }

  if (!found) {
    const entries = Object.entries(updates).filter(([, v]) => v !== null && v !== undefined && v !== '');
    if (entries.length) {
      lines.push(`  style ${targetId} ${entries.map(([k, v]) => `${k}:${v}`).join(',')}`);
    }
  }

  return lines.join('\n');
}

export function getLinkStyleProps(code: string, edgeIdx: number): Record<string, string> {
  const props: Record<string, string> = {};
  const re = new RegExp(`^\\s*linkStyle\\s+${edgeIdx}\\s+(.+)$`, 'm');
  const m = code.match(re);
  if (m) {
    m[1].split(',').forEach((part) => {
      const [k, ...v] = part.split(':');
      if (k && v.length) props[k.trim()] = v.join(':').trim();
    });
  }
  return props;
}

export function mutateLinkStyleDirectives(
  code: string,
  edgeIdx: number,
  updates: Record<string, string | null | undefined>
): string {
  const lines = code.split('\n');
  const re = new RegExp(`^\\s*linkStyle\\s+${edgeIdx}\\s+(.+)$`);
  let found = false;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re);
    if (m) {
      const props: Record<string, string> = {};
      m[1].split(',').forEach((part) => {
        const [k, ...v] = part.split(':');
        if (k && v.length) props[k.trim()] = v.join(':').trim();
      });
      Object.entries(updates).forEach(([k, v]) => {
        if (v === null || v === undefined || v === '') delete props[k];
        else props[k] = v;
      });
      const entries = Object.entries(props);
      if (entries.length) {
        lines[i] = `  linkStyle ${edgeIdx} ${entries.map(([k, v]) => `${k}:${v}`).join(',')}`;
      } else {
        lines.splice(i, 1);
      }
      found = true;
      break;
    }
  }

  if (!found) {
    const entries = Object.entries(updates).filter(([, v]) => v !== null && v !== undefined && v !== '');
    if (entries.length) {
      lines.push(`  linkStyle ${edgeIdx} ${entries.map(([k, v]) => `${k}:${v}`).join(',')}`);
    }
  }
  return lines.join('\n');
}

export function mutateLinkStyle(
  code: string,
  edgeIdx: number,
  propName: string,
  propValue: string
): string {
  return mutateLinkStyleDirectives(code, edgeIdx, { [propName]: propValue });
}

export function findNodeDefRegex(nodeId: string): RegExp {
  const id = escapeRegExp(nodeId);
  return new RegExp(
    `(\\b${id})\\s*(\\[\\([^\\)]*\\)\\]|\\[\\[[^\\]]*\\]\\]|\\(\\[[^\\]]*\\]\\)|\\(\\([^\\)]*\\)\\)|\\{\\{[^\\}]*\\}\\}|\\[[^\\]]*\\]|\\([^\\)]*\\)|\\{[^\\}]*\\})`
  );
}

export function extractInnerLabel(token: string): string {
  let inner = token
    .replace(/^\[\(|\)\]$|^\(\[|\]\)$|^\(\(|\)\)$|^\{\{|\}\}$|^\[|\]$|^\(|\)$|^\{|\}$/g, '')
    .trim();
  if ((inner.startsWith('"') && inner.endsWith('"')) || (inner.startsWith("'") && inner.endsWith("'"))) {
    inner = inner.slice(1, -1);
  }
  return inner;
}

export function getNodeText(code: string, nodeId: string): string {
  const m = code.match(findNodeDefRegex(nodeId));
  return m ? extractInnerLabel(m[2]) : nodeId;
}

export function mutateNodeText(code: string, nodeId: string, rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed || !nodeId || /^mermaid-svg-\d+/.test(nodeId)) return null;
  const newText = trimmed.replace(/"/g, '&quot;');
  const re = findNodeDefRegex(nodeId);
  if (re.test(code)) {
    return code.replace(re, (_full, id: string, bracket: string) => {
      const open = bracket.match(/^(\[\(|\[\[|\(\[|\(\(|\{\{|\[|\(|\{)/)?.[0] || '[';
      const close = bracket.match(/(\)\]|\]\]|\]\)|\)\)|\}\}|\]|\)|\})$/)?.[0] || ']';
      return `${id}${open}"${newText}"${close}`;
    });
  }
  const bareRe = new RegExp(`\\b${escapeRegExp(nodeId)}\\b`);
  if (bareRe.test(code)) {
    return code.replace(bareRe, `${nodeId}["${newText}"]`);
  }
  return null;
}

export function getClusterTitle(code: string, clusterId: string): string {
  const re = new RegExp(`subgraph\\s+${escapeRegExp(clusterId)}\\s*(?:\\["?([^"\\]\\n]*)"?\\]|([^\\n]*))`);
  const m = code.match(re);
  return (m ? m[1] || m[2] || clusterId : clusterId).trim();
}

export function mutateClusterTitle(code: string, clusterId: string, rawTitle: string): string | null {
  const trimmed = rawTitle.trim();
  if (!trimmed) return null;
  const newTitle = trimmed.replace(/"/g, '&quot;');
  const re = new RegExp(`(^\\s*subgraph\\s+${escapeRegExp(clusterId)})(?:\\s*\\[^\\]]*\\]|\\s+[^\\n]*)?`, 'm');
  if (re.test(code)) {
    return code.replace(re, `$1["${newTitle}"]`);
  }
  return null;
}

export function getEdgeLabel(code: string, src: string | null, tgt: string | null, edgeIndex: number): string {
  const idx = findEdgeLineIndex(code, src, tgt, edgeIndex);
  if (idx < 0) return '';
  const parsed = parseEdgeLine(code.split('\n')[idx]);
  return parsed ? parsed.label : '';
}

export function mutateEdgeLabel(
  code: string,
  src: string | null,
  tgt: string | null,
  edgeIndex: number,
  newLabel: string
): string | null {
  const idx = findEdgeLineIndex(code, src, tgt, edgeIndex);
  if (idx < 0) return null;
  const lines = code.split('\n');
  const parsed = parseEdgeLine(lines[idx]);
  if (!parsed) return null;
  parsed.label = newLabel.trim();
  lines[idx] = formatEdgeLine(parsed);
  return lines.join('\n');
}

export function mutateEdgeOperator(
  code: string,
  src: string | null,
  tgt: string | null,
  edgeIndex: number,
  op: string
): string | null {
  const idx = findEdgeLineIndex(code, src, tgt, edgeIndex);
  if (idx < 0) return null;
  const lines = code.split('\n');
  const parsed = parseEdgeLine(lines[idx]);
  if (!parsed) return null;
  parsed.op = op;
  lines[idx] = formatEdgeLine(parsed);
  return lines.join('\n');
}

export function detectDirection(code: string): DirectionKey | null {
  const m = code.match(/^\s*(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\b/m);
  if (!m) return null;
  return (m[1] === 'TB' ? 'TD' : m[1]) as DirectionKey;
}

export function mutateDirection(code: string, dir: DirectionKey): string | null {
  const re = /^(\s*(?:flowchart|graph)\s+)(TD|TB|LR|RL|BT)\b/m;
  if (!re.test(code)) return null;
  return code.replace(re, `$1${dir}`);
}

export type StyleSelectionRef =
  | { type: 'node' | 'cluster'; id: string }
  | { type: 'edge'; edgeIndex: number };

/** Apply one style change to a mixed selection while preserving Mermaid's directive indexes. */
export function mutateSelectionStyles(
  code: string,
  selection: StyleSelectionRef[],
  updates: Record<string, string | null | undefined>
): string {
  let next = code;
  const seen = new Set<string>();
  const edgeUpdates: Record<string, string | null | undefined> = {};
  const nodeUpdates: Record<string, string | null | undefined> = {};

  Object.entries(updates).forEach(([key, value]) => {
    if (key !== 'fill') edgeUpdates[key] = value;
    nodeUpdates[key] = value;
  });

  selection.forEach((item) => {
    const key = item.type === 'edge' ? `edge:${item.edgeIndex}` : `${item.type}:${item.id}`;
    if (seen.has(key)) return;
    seen.add(key);

    if (item.type === 'edge') {
      if (Object.keys(edgeUpdates).length) {
        next = mutateLinkStyleDirectives(next, item.edgeIndex, edgeUpdates);
      }
    } else if (item.id) {
      next = mutateStyleDirectives(next, item.id, nodeUpdates);
    }
  });

  return next;
}
