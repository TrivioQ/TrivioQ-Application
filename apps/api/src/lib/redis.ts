import Redis from 'ioredis';

/**
 * Shared Redis client for request-path helpers (rate limiting, response cache,
 * idempotency keys). Configured to FAIL FAST — commands reject immediately when
 * Redis is down instead of queueing — so callers can fail open and a Redis outage
 * never takes the API down.
 *
 * BullMQ workers keep their own connections (they need `maxRetriesPerRequest: null`).
 */
let client: Redis | null = null;

export function getRedis(): Redis {
  if (!client) {
    client = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    client.on('error', () => {
      /* swallow — callers fail open */
    });
  }
  return client;
}
