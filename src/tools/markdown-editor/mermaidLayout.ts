/**
 * Normalize Mermaid flowchart/graph diagrams rendered in the Markdown editor
 * to use a top-to-bottom (TD) layout so nodes stack vertically and align cleanly.
 */
export function normalizeMarkdownMermaidLayout(code: string): string {
  const lines = code.split(/\r?\n/);
  let foundHeader = false;
  let isFlowchart = false;

  const normalized = lines.map((line) => {
    const trimmed = line.trim();
    if (!foundHeader) {
      if (!trimmed || trimmed.startsWith('%%')) {
        return line;
      }
      foundHeader = true;
      const headerMatch = /^(\s*)(flowchart|graph)(?:\s+(?:TB|TD|BT|RL|LR))?(\s*;?\s*)$/i.exec(line);
      if (headerMatch) {
        isFlowchart = true;
        return `${headerMatch[1]}${headerMatch[2]} TD${headerMatch[3]}`;
      }
      return line;
    }

    if (isFlowchart) {
      const dirMatch = /^(\s*)direction\s+(?:TB|TD|BT|RL|LR)(\s*;?\s*)$/i.exec(line);
      if (dirMatch) {
        return `${dirMatch[1]}direction TD${dirMatch[2]}`;
      }
    }

    return line;
  });

  return normalized.join('\n');
}
