import { CACHE_VERSION } from "./cacheVersion";

export const APP_SHELL_URLS = [
  "/",
  "/dashboard",
  "/scan",
  "/strategy",
  "/offline",
  "/evidence/import",
  "/manifest.webmanifest",
  "/brand/logo.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

export function isNeverCached(request: Request) {
  const url = new URL(request.url);
  return url.pathname.startsWith("/api/") || request.method !== "GET";
}

export async function cacheFirst(request: Request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

export async function shellNavigation(request: Request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_VERSION);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(CACHE_VERSION);
    const evidence = new URL(request.url).pathname === "/evidence/import"
      ? await cache.match("/evidence/import") : undefined;
    return evidence ?? (await cache.match("/offline")) ?? Response.error();
  }
}
