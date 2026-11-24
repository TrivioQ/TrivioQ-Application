import { getRedis } from '../lib/redis';

/**
 * Read-through Redis cache for hot, public, rarely-changing responses.
 * Fails open: if Redis is unavailable the loader runs every time.
 * Values must be JSON-serialisable.
 */
export async function cached<T>(key: string, ttlSec: number, loader: () => Promise<T>): Promise<T> {
  const redis = getRedis();
  const fullKey = `cache:${key}`;
  try {
    const hit = await redis.get(fullKey);
    if (hit !== null) return JSON.parse(hit) as T;
  } catch {
    /* fall through to loader */
  }

  const value = await loader();
  try {
    await redis.set(fullKey, JSON.stringify(value), 'EX', ttlSec);
  } catch {
    /* cache write is best-effort */
  }
  return value;
}

/** Drop a cached entry (e.g. after an admin edit). Best-effort. */
export async function invalidateCache(key: string): Promise<void> {
  try {
    await getRedis().del(`cache:${key}`);
  } catch {
    /* ignore */
  }
}
