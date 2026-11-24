import { NextFunction, Request, Response } from 'express';
import { getRedis } from '../lib/redis';

/**
 * Idempotency for non-idempotent POSTs (answer submit, hints, friend requests...).
 *
 * Clients (mobile, which retries after flaky networks and replays queued offline
 * writes) send an `Idempotency-Key` header. The first request with a given key runs
 * normally and its response is stored for 24 h; a retry with the same key gets the
 * stored response replayed (`Idempotent-Replay: true`) instead of running again.
 * A retry that arrives while the first is still running gets `409 REQUEST_IN_PROGRESS`.
 *
 * - Scoped per user and per route, so keys never collide across users or endpoints.
 * - Only 2xx responses are stored. Errors (4xx/5xx) release the lock so the client can retry, and a
 *   transient rejection (e.g. "too early", rate limit) is never replayed for 24 h.
 * - No header → behaves exactly as before. Redis down → fails open.
 * - Must run AFTER requireSession (needs req.userId).
 */
const TTL_SEC = 24 * 60 * 60;
const LOCK_TTL_SEC = 60;
const KEY_RE = /^[A-Za-z0-9_\-:.]{8,128}$/;

interface Stored {
  status: number;
  body: unknown;
}

export async function idempotency(req: Request, res: Response, next: NextFunction) {
  const key = req.header('Idempotency-Key');
  const userId = (req as any).userId as string | undefined;
  if (!key || !userId) return next();
  if (!KEY_RE.test(key)) return res.status(400).json({ error: 'INVALID_IDEMPOTENCY_KEY', message: 'Idempotency-Key must be 8-128 characters of A-Z a-z 0-9 _ - : .' });

  const redis = getRedis();
  const redisKey = `idem:${userId}:${req.method}:${req.baseUrl}${req.path}:${key}`;

  try {
    const existing = await redis.get(redisKey);
    if (existing !== null) {
      if (existing === 'PENDING') return res.status(409).json({ error: 'REQUEST_IN_PROGRESS', message: 'A request with this Idempotency-Key is still being processed.' });
      const stored = JSON.parse(existing) as Stored;
      res.setHeader('Idempotent-Replay', 'true');
      return res.status(stored.status).json(stored.body);
    }
    // Claim the key. NX makes the claim atomic if two identical requests race.
    const claimed = await redis.set(redisKey, 'PENDING', 'EX', LOCK_TTL_SEC, 'NX');
    if (claimed !== 'OK') return res.status(409).json({ error: 'REQUEST_IN_PROGRESS', message: 'A request with this Idempotency-Key is still being processed.' });
  } catch {
    return next(); // Redis unavailable — fail open
  }

  const originalJson = res.json.bind(res);
  res.json = (body: unknown) => {
    const store = res.statusCode < 300 ? redis.set(redisKey, JSON.stringify({ status: res.statusCode, body } satisfies Stored), 'EX', TTL_SEC) : redis.del(redisKey);
    store.catch(() => undefined);
    return originalJson(body);
  };
  // Handler ended without calling res.json (e.g. 204) or the connection dropped: release the lock.
  res.on('close', () => {
    if (!res.writableEnded || res.statusCode >= 300) redis.del(redisKey).catch(() => undefined);
  });
  next();
}
