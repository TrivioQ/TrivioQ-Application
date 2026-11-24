import { createHash } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { getRedis } from '../lib/redis';

/**
 * Fixed-window rate limiter backed by Redis.
 *
 * - Keyed by a hash of the caller's credentials when present (the web app
 *   proxies every request from one container IP, so IP alone would put all web
 *   users in one bucket) and by client IP otherwise.
 * - Fails OPEN: if Redis is unreachable the request is allowed through, so a
 *   Redis outage never takes the API down.
 */
function callerKey(req: Request): string {
  const credential = req.headers.authorization ?? req.headers.cookie ?? '';
  if (credential) {
    return 'u:' + createHash('sha256').update(credential).digest('hex').slice(0, 24);
  }
  return 'ip:' + (req.ip ?? 'unknown');
}

interface RateLimitOptions {
  /** Bucket name — limiters with different names have independent counters. */
  name: string;
  /** Max requests per window per caller. */
  max: number;
  /** Window length in seconds. */
  windowSec: number;
}

export function rateLimit({ name, max, windowSec }: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const redis = getRedis();
      const window = Math.floor(Date.now() / 1000 / windowSec);
      const key = `rl:${name}:${callerKey(req)}:${window}`;
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, windowSec + 1);

      const remaining = Math.max(0, max - count);
      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(remaining));
      if (count > max) {
        const retryAfter = windowSec - (Math.floor(Date.now() / 1000) % windowSec);
        res.setHeader('Retry-After', String(retryAfter));
        return res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many requests. Please slow down.', retryAfterSec: retryAfter });
      }
    } catch {
      // Redis unavailable — fail open.
    }
    next();
  };
}
