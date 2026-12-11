const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

function loadTypeScriptModule(relativePath) {
  const sourcePath = path.join(__dirname, '..', relativePath);
  const source = fs.readFileSync(sourcePath, 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    },
    fileName: sourcePath
  });
  const tempPath = path.join(os.tmpdir(), `toolbox-md-mermaid-${process.pid}-${Date.now()}.cjs`);
  fs.writeFileSync(tempPath, result.outputText);
  try {
    return require(tempPath);
  } finally {
    fs.rmSync(tempPath, { force: true });
  }
}

test('normalizeMarkdownMermaidLayout converts flowchart and graph directions to TD', () => {
  const { normalizeMarkdownMermaidLayout } = loadTypeScriptModule(
    'src/tools/markdown-editor/mermaidLayout.ts'
  );

  assert.equal(
    normalizeMarkdownMermaidLayout('graph LR\n  A --> B'),
    'graph TD\n  A --> B'
  );

  assert.equal(
    normalizeMarkdownMermaidLayout('flowchart RL\n  subgraph s1\n    direction LR\n    A --> B\n  end'),
    'flowchart TD\n  subgraph s1\n    direction TD\n    A --> B\n  end'
  );

  assert.equal(
    normalizeMarkdownMermaidLayout('%% comment\ngraph\n  A --> B'),
    '%% comment\ngraph TD\n  A --> B'
  );
});

test('normalizeMarkdownMermaidLayout leaves non-flowchart diagrams unchanged', () => {
  const { normalizeMarkdownMermaidLayout } = loadTypeScriptModule(
    'src/tools/markdown-editor/mermaidLayout.ts'
  );

  const seq = 'sequenceDiagram\n  Alice->>Bob: Hello';
  assert.equal(normalizeMarkdownMermaidLayout(seq), seq);
});
