const test = require('node:test');
const assert = require('node:assert/strict');
const fastify = require('fastify');
const ipCheckRoutes = require('../server/routes/ip-check.cjs');

test('concurrent requests for the same IP share one upstream lookup', async () => {
  const ip = '9.9.9.9';
  let calls = 0;
  const app = fastify();
  app.register(ipCheckRoutes, {
    prefix: '/api/check',
    checkIP: async requestedIP => {
      calls++;
      assert.equal(requestedIP, ip);
      await new Promise(resolve => setTimeout(resolve, 35));
      return { ip, score: 91, risk: 9, sources: [] };
    }
  });

  try {
    const responses = await Promise.all([
      app.inject({ method: 'GET', url: `/api/check?ip=${ip}` }),
      app.inject({ method: 'GET', url: `/api/check?ip=${ip}` }),
      app.inject({ method: 'GET', url: `/api/check?ip=${ip}` })
    ]);
    assert.equal(calls, 1);
    assert.ok(responses.every(response => response.statusCode === 200));
    const payloads = responses.map(response => JSON.parse(response.body));
    assert.equal(payloads.filter(payload => payload.cached === false).length, 1);
    assert.equal(payloads.filter(payload => payload.cached === true).length, 2);
  } finally {
    await app.close();
  }
});
