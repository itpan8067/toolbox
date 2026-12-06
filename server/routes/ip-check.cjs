const { isIP } = require('node:net');
const { publicIP, normalizeIP, checkIP } = require('../lib/check.cjs');

const cache = new Map();
const limits = new Map();
const inflight = new Map();

const CACHE_MAX_ENTRIES = 250;
const CACHE_TTL_SUCCESS_MS = 10 * 60 * 1000;
const CACHE_TTL_UNKNOWN_MS = 30 * 1000;

module.exports = async function ipCheckRoutes(app, options = {}) {
  const lookupIP = typeof options.checkIP === 'function' ? options.checkIP : checkIP;
  app.get('/', async (request, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    reply.header('X-Content-Type-Options', 'nosniff');

    const ip = typeof request.query.ip === 'string' ? request.query.ip.trim() : '';
    if (!publicIP(ip)) {
      return reply.code(400).send({ error: '请输入有效的公网 IPv4 或 IPv6 地址，不支持内网或保留地址' });
    }
    const normalized = normalizeIP(ip);
    const now = Date.now();
    const cf = request.headers['cf-connecting-ip'];
    const client = process.env.TRUST_CLOUDFLARE_TUNNEL === 'true' && typeof cf === 'string' && isIP(cf)
      ? cf
      : request.ip;

    const limit = limits.get(client);
    if (limit && limit.until > now && limit.count >= 20) {
      reply.header('Retry-After', String(Math.ceil((limit.until - now) / 1000)));
      return reply.code(429).send({ error: '查询太频繁，请一分钟后重试' });
    }
    limits.set(client, limit && limit.until > now ? { ...limit, count: limit.count + 1 } : { count: 1, until: now + 60000 });
    if (limits.size > 1000) for (const [key, value] of limits) if (value.until <= now || limits.size > 1000) limits.delete(key);

    const hit = cache.get(normalized);
    if (hit && hit.until > now) return reply.send({ ...hit.data, cached: true });
    if (hit) cache.delete(normalized);

    // Coalesce concurrent requests for the same normalized IP. The first
    // request performs the upstream lookup; the rest await the same Promise.
    const pending = inflight.get(normalized);
    if (pending) {
      const data = await pending;
      return reply.send({ ...data, cached: true });
    }

    const lookup = Promise.resolve().then(() => lookupIP(normalized));
    inflight.set(normalized, lookup);
    try {
      const data = await lookup;
      if (cache.size >= CACHE_MAX_ENTRIES) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey !== undefined) cache.delete(oldestKey);
      }
      const ttl = data.score === null ? CACHE_TTL_UNKNOWN_MS : CACHE_TTL_SUCCESS_MS;
      cache.set(normalized, { until: Date.now() + ttl, data });
      return reply.send({ ...data, cached: false });
    } finally {
      if (inflight.get(normalized) === lookup) inflight.delete(normalized);
    }
  });
};
