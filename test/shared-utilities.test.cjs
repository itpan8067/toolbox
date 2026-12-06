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
  const tempPath = path.join(os.tmpdir(), `toolbox-shared-${process.pid}-${Date.now()}.cjs`);
  fs.writeFileSync(tempPath, result.outputText);
  try {
    return require(tempPath);
  } finally {
    fs.rmSync(tempPath, { force: true });
  }
}

test('requestJson returns parsed JSON for successful responses', async () => {
  const { requestJson } = loadTypeScriptModule('src/shared/services/apiClient.ts');
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ ok: true, count: 3 }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
  try {
    assert.deepEqual(await requestJson('/test'), { ok: true, count: 3 });
  } finally {
    global.fetch = originalFetch;
  }
});

test('requestJson raises ApiError with server message and status', async () => {
  const { requestJson, ApiError } = loadTypeScriptModule('src/shared/services/apiClient.ts');
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ error: 'rate limited' }), {
    status: 429,
    headers: { 'content-type': 'application/json' }
  });
  try {
    await assert.rejects(requestJson('/test'), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 429);
      assert.equal(error.message, 'rate limited');
      return true;
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('requestJson rejects a non-JSON success response', async () => {
  const { requestJson, ApiError } = loadTypeScriptModule('src/shared/services/apiClient.ts');
  const originalFetch = global.fetch;
  global.fetch = async () => new Response('<html>not json</html>', { status: 200 });
  try {
    await assert.rejects(requestJson('/test'), (error) => {
      assert.ok(error instanceof ApiError);
      assert.match(error.message, /非 JSON/);
      return true;
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test('copyTextToClipboard safely returns false when no DOM is available', async () => {
  const { copyTextToClipboard } = loadTypeScriptModule('src/shared/utils/clipboard.ts');
  const originalDocument = global.document;
  const originalNavigator = global.navigator;
  try {
    global.document = undefined;
    Object.defineProperty(global, 'navigator', {
      configurable: true,
      value: undefined
    });
    assert.equal(await copyTextToClipboard('toolbox'), false);
  } finally {
    global.document = originalDocument;
    Object.defineProperty(global, 'navigator', {
      configurable: true,
      value: originalNavigator
    });
  }
});
