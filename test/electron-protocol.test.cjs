const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildApp } = require('../server/app.cjs');
const { createProtocolHandler, isWithinDirectory } = require('../electron/protocol-handler.cjs');

test('electron protocol handler serves healthz and api routes via Fastify inject', async (t) => {
  const app = buildApp({ logger: false });
  await app.ready();
  t.after(() => app.close());

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'toolbox-electron-test-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(tmpDir, 'index.html'), '<!doctype html><html><body>OK</body></html>');
  fs.writeFileSync(path.join(tmpDir, 'app.js'), 'console.log("ok");');

  const handle = createProtocolHandler({ fastifyApp: app, distDir: tmpDir });

  const healthRes = await handle(new Request('toolbox://app/healthz'));
  assert.equal(healthRes.status, 200);
  assert.deepEqual(await healthRes.json(), { status: 'ok', service: 'toolbox' });

  const apiRes = await handle(new Request('toolbox://app/api/check?ip=127.0.0.1'));
  assert.equal(apiRes.status, 400);
  const apiBody = await apiRes.json();
  assert.match(apiBody.error, /有效/);

  const unknownApiRes = await handle(new Request('toolbox://app/api/does-not-exist'));
  assert.equal(unknownApiRes.status, 404);
  assert.deepEqual(await unknownApiRes.json(), { error: 'API route not found' });

  const assetRes = await handle(new Request('toolbox://app/app.js'));
  assert.equal(assetRes.status, 200);
  assert.match(assetRes.headers.get('content-type') || '', /javascript/);
  assert.equal(await assetRes.text(), 'console.log("ok");');

  const spaRes = await handle(new Request('toolbox://app/tools/json-editor'));
  assert.equal(spaRes.status, 200);
  assert.match(spaRes.headers.get('content-type') || '', /text\/html/);
  assert.match(await spaRes.text(), /OK/);
});

test('electron protocol handler blocks directory traversal outside distDir', () => {
  const root = path.resolve('/tmp/dist');
  assert.equal(isWithinDirectory(root, path.join(root, 'index.html')), true);
  assert.equal(isWithinDirectory(root, path.join(root, '..', 'package.json')), false);
});
