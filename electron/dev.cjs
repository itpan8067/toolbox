const { spawn } = require('node:child_process');
const path = require('node:path');

const RENDERER_URL = process.env.ELECTRON_RENDERER_URL || 'http://127.0.0.1:5173';
const API_HEALTH_URL = process.env.ELECTRON_API_HEALTH_URL || 'http://127.0.0.1:3000/healthz';
const TIMEOUT_MS = 60_000;
const POLL_INTERVAL_MS = 300;

async function waitForUrl(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return;
    } catch {
      // keep waiting
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  await Promise.all([
    waitForUrl(RENDERER_URL, TIMEOUT_MS),
    waitForUrl(API_HEALTH_URL, TIMEOUT_MS)
  ]);

  const electronBinary = require('electron');
  const rootDir = path.resolve(__dirname, '..');

  const child = spawn(electronBinary, [rootDir], {
    stdio: 'inherit',
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: RENDERER_URL
    }
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error('[electron:dev]', err.message);
  process.exit(1);
});
