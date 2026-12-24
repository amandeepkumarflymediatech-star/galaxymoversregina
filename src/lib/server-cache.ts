const DEFAULT_TTL_MS = 60_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

declare global {
  var __gmServerCache: Map<string, CacheEntry<unknown>> | undefined;
}

function getCacheStore(): Map<string, CacheEntry<unknown>> {
  if (!globalThis.__gmServerCache) {
    globalThis.__gmServerCache = new Map<string, CacheEntry<unknown>>();
  }
  return globalThis.__gmServerCache;
}

export async function getOrLoadCached<T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs: number = DEFAULT_TTL_MS
): Promise<T> {
  const store = getCacheStore();
  const now = Date.now();
  const hit = store.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const value = await loader();
  store.set(key, {
    value,
    expiresAt: now + ttlMs,
  });
  return value;
}

export function invalidateCacheKey(key: string): void {
  getCacheStore().delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  const store = getCacheStore();
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
