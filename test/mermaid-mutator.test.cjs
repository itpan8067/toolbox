const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

function loadMutator() {
  const sourcePath = path.join(__dirname, '../src/tools/mermaid-studio/core/mutator/codeMutator.ts');
  const source = fs.readFileSync(sourcePath, 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    },
    fileName: sourcePath
  });
  const tempPath = path.join(os.tmpdir(), `toolbox-mutator-${process.pid}-${Date.now()}.cjs`);
  fs.writeFileSync(tempPath, result.outputText);
  try {
    return require(tempPath);
  } finally {
    fs.rmSync(tempPath, { force: true });
  }
}

const { mutateSelectionStyles } = loadMutator();

test('batch style applies to all selected nodes', () => {
  const code = 'flowchart TD\n  A[Alpha] --> B[Beta]';
  const result = mutateSelectionStyles(code, [
    { type: 'node', id: 'A' },
    { type: 'node', id: 'B' }
  ], { fill: '#fef3c7', stroke: '#2563eb' });

  assert.match(result, /style A fill:#fef3c7,stroke:#2563eb/);
  assert.match(result, /style B fill:#fef3c7,stroke:#2563eb/);
});

test('batch style handles mixed node and edge selections', () => {
  const code = 'flowchart LR\n  A[Alpha] --> B[Beta]';
  const result = mutateSelectionStyles(code, [
    { type: 'node', id: 'A' },
    { type: 'edge', edgeIndex: 0 }
  ], { fill: '#dcfce7', stroke: '#16a34a', 'stroke-width': '2.5px' });

  assert.match(result, /style A fill:#dcfce7,stroke:#16a34a,stroke-width:2.5px/);
  assert.match(result, /linkStyle 0 stroke:#16a34a,stroke-width:2.5px/);
  assert.doesNotMatch(result, /linkStyle 0[^\n]*fill:/);
});

test('batch style deduplicates repeated selections', () => {
  const code = 'flowchart TD\n  A[Alpha]';
  const result = mutateSelectionStyles(code, [
    { type: 'node', id: 'A' },
    { type: 'node', id: 'A' }
  ], { fill: '#fee2e2' });

  assert.equal((result.match(/^\s*style A /gm) || []).length, 1);
});

test('batch style supports cluster style directives', () => {
  const code = 'flowchart TD\n  subgraph G[Group]\n    A[Alpha]\n  end';
  const result = mutateSelectionStyles(code, [
    { type: 'cluster', id: 'G' }
  ], { fill: '#e0f2fe' });

  assert.match(result, /style G fill:#e0f2fe/);
});


test('batch style supports multiple edges without changing their indexes', () => {
  const code = 'flowchart TD\n  A --> B\n  B --> C\n  C --> D';
  const result = mutateSelectionStyles(code, [
    { type: 'edge', edgeIndex: 0 },
    { type: 'edge', edgeIndex: 2 }
  ], { stroke: '#7c3aed', 'stroke-width': '3px' });

  assert.match(result, /linkStyle 0 stroke:#7c3aed,stroke-width:3px/);
  assert.match(result, /linkStyle 2 stroke:#7c3aed,stroke-width:3px/);
  assert.doesNotMatch(result, /linkStyle 1 /);
});

test('batch style leaves source unchanged for an empty selection', () => {
  const code = 'flowchart TD\n  A[Alpha] --> B[Beta]';
  assert.equal(mutateSelectionStyles(code, [], { fill: '#ffffff' }), code);
});
