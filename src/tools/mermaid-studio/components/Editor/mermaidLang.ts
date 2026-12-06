import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

const KEYWORDS = new Set([
  'flowchart',
  'graph',
  'subgraph',
  'end',
  'sequenceDiagram',
  'stateDiagram-v2',
  'classDiagram',
  'erDiagram',
  'gantt',
  'pie',
  'style',
  'linkStyle',
  'classDef',
  'class',
  'TD',
  'TB',
  'LR',
  'RL',
  'BT'
]);

export const mermaidLanguage = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null;

    // Comment
    if (stream.match(/^%%.*/)) {
      return 'comment';
    }

    // Quoted string
    if (stream.match(/^"([^"\\]|\\.)*"/)) {
      return 'string';
    }

    // Arrows & connectors
    if (stream.match(/^(<-->|-\.->|-->|==>|===|---|-\.-|--o|--x|--)/)) {
      return 'operator';
    }

    // Identifiers & Keywords
    if (stream.match(/^[A-Za-z_][A-Za-z0-9_-]*/)) {
      const word = stream.current();
      if (KEYWORDS.has(word)) return 'keyword';
      return 'variableName';
    }

    stream.next();
    return null;
  }
});

export const mermaidLightHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.keyword, color: '#7c3aed', fontWeight: '600' },
    { tag: tags.string, color: '#b45309' },
    { tag: tags.operator, color: '#0284c7', fontWeight: '600' },
    { tag: tags.comment, color: '#94a3b8', fontStyle: 'italic' }
  ])
);

export const mermaidDarkHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.keyword, color: '#c084fc', fontWeight: '600' },
    { tag: tags.string, color: '#fbbf24' },
    { tag: tags.operator, color: '#38bdf8', fontWeight: '600' },
    { tag: tags.comment, color: '#64748b', fontStyle: 'italic' }
  ])
);
