/**
 * LendAutomate — Service Worker
 * Strategy:
 *   - HTML navigation: NETWORK-ONLY (never cache index.html so stale chunk graphs
 *     can never cause a blank-page on re-deploy).
 *   - Static assets (JS/CSS/fonts/images with content-hash in filename): cache-first
 *     with a network fallback.  Hashed filenames guarantee freshness.
 *   - API calls: network-first, offline error response as fallback.
 *
 * IMPORTANT: bump CACHE_VERSION on every deploy that changes the asset graph so
 * the activate handler evicts the old cache and clients get fresh chunks.
 */

const CACHE_VERSION = "la-v4";          // ← bumped from ip-v2 to force eviction
const STATIC_CACHE  = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

// ── Install: skip waiting immediately so the new SW takes over right away ─────
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

// ── Activate: evict ALL old caches, then claim all clients ───────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== RUNTIME_CACHE)
            .map((k) => {
              console.log("[SW] Deleting old cache:", k);
              return caches.delete(k);
            })
        )
      )
      .then(() => self.clients.claim())
  );
});

// ── Fetch: routing strategy ───────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and cross-origin requests
  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  // ── 1. API calls: network-first, no caching ──────────────────────────────
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(
          JSON.stringify({
            error: {
              json: {
                message: "You are offline. Please reconnect to continue.",
                code: -32000,
              },
            },
          }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
      )
    );
    return;
  }

  // ── 2. HTML navigation: NETWORK-ONLY ─────────────────────────────────────
  //    Never serve a cached index.html — always fetch the latest from the
  //    server so the script tags always point to the current chunk graph.
  if (request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(fetch(request));
    return;
  }

  // ── 3. Hashed static assets (JS/CSS/fonts/images): cache-first ───────────
  //    Vite content-hashes every asset filename so a cache hit is always
  //    correct; a miss fetches from network and stores for next time.
  if (url.pathname.match(/\.(js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|ico|webp)$/)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }
});

// ── Push: receive and show notifications ─────────────────────────────────────
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "LendAutomate", body: event.data.text() };
  }

  const {
    title  = "LendAutomate",
    body   = "",
    icon   = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/mnnNfkhxIptTWnWp.png",
    badge  = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/mnnNfkhxIptTWnWp.png",
    url    = "/dashboard",
    tag    = "lendautomate",
    data   = {},
  } = payload;

  const options = {
    body,
    icon,
    badge,
    tag,
    data: { url, ...data },
    requireInteraction: false,
    silent: false,
    vibrate: [200, 100, 200],
    actions: [
      { action: "open",    title: "Open App" },
      { action: "dismiss", title: "Dismiss"  },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// ── Notification click ────────────────────────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  const targetUrl = event.notification.data?.url || "/dashboard";

  let tabParam = null;
  try {
    const u = new URL(targetUrl, self.location.origin);
    tabParam = u.searchParams.get("tab");
  } catch (_) {}

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            if (tabParam) {
              client.postMessage({ type: "PUSH_DEEP_LINK", tab: tabParam, url: targetUrl });
            } else {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});
