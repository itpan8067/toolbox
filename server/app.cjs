const fastify = require('fastify');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function buildApp(opts = {}) {
  const { trustProxy = process.env.TRUST_PROXY === 'true', ...fastifyOptions } = opts;
  const app = fastify({ ...fastifyOptions, trustProxy });

  app.register(require('./routes/health.cjs'), { prefix: '/healthz' });
  app.register(require('./routes/ip-check.cjs'), { prefix: '/api/check' });

  if (fs.existsSync(DIST)) {
    app.register(require('@fastify/static'), {
      root: DIST,
      prefix: '/',
      index: 'index.html',
      decorateReply: true
    });
  }

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/')) {
      return reply.code(404).send({ error: 'API route not found' });
    }
    const indexHtml = path.join(DIST, 'index.html');
    if (fs.existsSync(indexHtml)) {
      return reply.sendFile('index.html');
    }
    return reply.code(404).type('text/html; charset=utf-8').send(
      '<!doctype html><meta charset="utf-8"><title>404</title><p>前端尚未构建，请先运行 <code>npm run build</code> 或使用 <code>npm run dev</code>。</p>'
    );
  });

  return app;
}

module.exports = { buildApp };
