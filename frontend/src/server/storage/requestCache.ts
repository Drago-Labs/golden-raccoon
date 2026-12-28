/**
 * Request-scoped storage cache. Entries live only for the current Next.js
 * request (keyed by the request Headers object). Outside a request the
 * cache is skipped so tests and scripts always hit the adapter.
 *
 * Process-wide caching is unsafe here: another server instance can write
 * to Postgres, and a local TTL cache would hide that write.
 */

const requestCaches = new WeakMap<object, Map<string, unknown>>();

async function getRequestCacheMap(): Promise<Map<string, unknown> | null> {
  try {
    const { headers } = await import("next/headers");
    const headerStore = await headers();
    let cache = requestCaches.get(headerStore);
    if (!cache) {
      cache = new Map();
      requestCaches.set(headerStore, cache);
    }
    return cache;
  } catch {
    return null;
  }
}

export async function readThroughRequestCache<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const cache = await getRequestCacheMap();
  if (cache?.has(key)) {
    return cache.get(key) as T;
  }

  const value = await loader();
  cache?.set(key, value);
  return value;
}

export async function invalidateStorageRequestCache() {
  const cache = await getRequestCacheMap();
  cache?.clear();
}
