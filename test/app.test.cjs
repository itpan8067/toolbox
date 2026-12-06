const test = require('node:test');
const assert = require('node:assert/strict');
const { buildApp } = require('../server/app.cjs');

test('GET /healthz returns ok status', async () => {
  const app = buildApp();
  const res = await app.inject({ method: 'GET', url: '/healthz' });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'toolbox');
  await app.close();
});

test('GET /api/check rejects private and invalid IP addresses', async () => {
  const app = buildApp();
  for (const ip of ['', '127.0.0.1', '192.168.1.1', '10.0.0.1', 'not-an-ip']) {
    const res = await app.inject({ method: 'GET', url: `/api/check?ip=${encodeURIComponent(ip)}` });
    assert.equal(res.statusCode, 400);
  }
  await app.close();
});

test('Unknown /api/* returns JSON 404', async () => {
  const app = buildApp();
  const res = await app.inject({ method: 'GET', url: '/api/nonexistent' });
  assert.equal(res.statusCode, 404);
  assert.match(res.headers['content-type'], /^application\/json/);
  await app.close();
});
