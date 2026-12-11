const fs = require('node:fs');
const path = require('node:path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8'
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function isApiPath(pathname) {
  return pathname === '/healthz' || pathname.startsWith('/healthz/') || pathname.startsWith('/api/');
}

function isWithinDirectory(rootDir, targetPath) {
  const normalizedRoot = path.resolve(rootDir);
  const normalizedTarget = path.resolve(targetPath);
  return (
    normalizedTarget === normalizedRoot ||
    normalizedTarget.startsWith(normalizedRoot + path.sep)
  );
}

function buildResponseHeaders(rawHeaders) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(rawHeaders || {})) {
    if (value === undefined) continue;
    const lower = key.toLowerCase();
    if (lower === 'transfer-encoding' || lower === 'connection' || lower === 'keep-alive') {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, String(item));
      }
    } else {
      headers.set(key, String(value));
    }
  }
  return headers;
}

function createProtocolHandler({ fastifyApp, distDir }) {
  const resolvedDistDir = path.resolve(distDir);

  return async function handleAppRequest(request) {
    const url = new URL(request.url);
    let pathname = url.pathname;
    try {
      pathname = decodeURIComponent(pathname);
    } catch {
      return new Response('Bad Request', { status: 400 });
    }

    if (isApiPath(pathname)) {
      const method = (request.method || 'GET').toUpperCase();
      const injectOptions = {
        method,
        url: `${url.pathname}${url.search}`,
        headers: Object.fromEntries(request.headers.entries())
      };

      if (method !== 'GET' && method !== 'HEAD') {
        const bodyBuffer = Buffer.from(await request.arrayBuffer());
        if (bodyBuffer.length > 0) {
          injectOptions.payload = bodyBuffer;
        }
      }

      const res = await fastifyApp.inject(injectOptions);
      const headers = buildResponseHeaders(res.headers);
      const isNullBodyStatus = res.statusCode === 204 || res.statusCode === 304;
      return new Response(isNullBodyStatus ? null : res.rawPayload, {
        status: res.statusCode,
        headers
      });
    }

    const relativePath = pathname.replace(/^\/+/, '') || 'index.html';
    const candidatePath = path.resolve(resolvedDistDir, relativePath);

    if (!isWithinDirectory(resolvedDistDir, candidatePath)) {
      return new Response('Forbidden', { status: 403 });
    }

    let filePath = candidatePath;
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(resolvedDistDir, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
      return new Response(
        '<!doctype html><meta charset="utf-8"><title>404</title><p>前端尚未构建，请先运行 <code>npm run build</code>。</p>',
        {
          status: 404,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        }
      );
    }

    const content = await fs.promises.readFile(filePath);
    return new Response(content, {
      status: 200,
      headers: {
        'Content-Type': getMimeType(filePath),
        'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable'
      }
    });
  };
}

module.exports = {
  createProtocolHandler,
  getMimeType,
  isApiPath,
  isWithinDirectory
};
