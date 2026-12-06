const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

function loadRegistry() {
  const sourcePath = path.join(__dirname, '../src/registry/tools.ts');
  const source = fs.readFileSync(sourcePath, 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true
    },
    fileName: sourcePath
  });
  const tempPath = path.join(os.tmpdir(), `toolbox-registry-${process.pid}-${Date.now()}.cjs`);
  fs.writeFileSync(tempPath, result.outputText);

  const fakeIcons = {
    Braces: () => null,
    FileText: () => null,
    ShieldCheck: () => null,
    Workflow: () => null
  };
  const fakeReact = { lazy: (loader) => ({ loader }) };
  const localRequire = (id) => {
    if (id === 'react') return fakeReact;
    if (id === 'lucide-react') return fakeIcons;
    return require(id);
  };

  try {
    const loaded = { exports: {} };
    const compiled = fs.readFileSync(tempPath, 'utf8');
    new Function('require', 'module', 'exports', compiled)(localRequire, loaded, loaded.exports);
    return loaded.exports;
  } finally {
    fs.rmSync(tempPath, { force: true });
  }
}

test('registry contains unique tools and exposes the previous TOOLS alias', () => {
  const { TOOL_REGISTRY, TOOLS, ENABLED_TOOLS } = loadRegistry();
  assert.equal(TOOL_REGISTRY, TOOLS);
  assert.equal(TOOL_REGISTRY.length, 4);
  assert.equal(ENABLED_TOOLS.length, 4);
  assert.equal(new Set(TOOL_REGISTRY.map((tool) => tool.id)).size, TOOL_REGISTRY.length);
  assert.equal(new Set(TOOL_REGISTRY.map((tool) => tool.path)).size, TOOL_REGISTRY.length);
});

test('registry route matching respects path segment boundaries', () => {
  const { findToolByPath } = loadRegistry();
  assert.equal(findToolByPath('/ip').id, 'ip');
  assert.equal(findToolByPath('/ip/details').id, 'ip');
  assert.equal(findToolByPath('/ip-extra'), undefined);
  assert.equal(findToolByPath('/not-a-tool'), undefined);
});
