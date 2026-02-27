/**
 * LendAutomate Investor Portal — Service Worker
 * Strategy: Cache-first for static assets, network-first for API calls.
 * Provides offline shell so investors see the app even without connectivity.
 * Also handles Web Push notifications.
 */

const CACHE_VERSION = "ip-v2";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

// Assets to pre-cache on install (app shell)
const PRECACHE_URLS = [
  "/investor/login",
  "/investor/dashboard",
  "/manifest.json",
];

// ── Install: pre-cache the app shell ─────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(url).catch(() => {
            console.warn("[SW] Pre-cache miss:", url);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ── Activate: clean up old caches ────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: routing strategy ───────────────────────────────────────────────────
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and cross-origin requests
  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  // API calls: network-first, no caching
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(
          JSON.stringify({ error: { json: { message: "You are offline. Please reconnect to continue.", code: -32000 } } }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        )
      )
    );
    return;
  }

  // Static assets (JS/CSS/images/fonts): cache-first
  if (
    url.pathname.match(/\.(js|css|woff2?|ttf|otf|png|jpg|jpeg|svg|ico|webp)$/)
  ) {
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

  // HTML navigation: network-first, fall back to cached shell
  if (request.headers.get("accept")?.includes("text/html")) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then(
            (cached) =>
              cached ||
              caches.match("/investor/login") ||
              new Response("<h1>You are offline</h1>", {
                headers: { "Content-Type": "text/html" },
              })
          )
        )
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
    payload = { title: "Investor Portal", body: event.data.text() };
  }

  const {
    title = "Investor Portal",
    body = "",
    icon = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/mnnNfkhxIptTWnWp.png",
    badge = "https://files.manuscdn.com/user_upload_by_module/session_file/310519663269621235/mnnNfkhxIptTWnWp.png",
    url = "/investor/dashboard",
    tag = "investor-portal",
    data = {},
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
      { action: "open", title: "View Portal" },
      { action: "dismiss", title: "Dismiss" },
    ],
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// ── Notification click: open the portal with deep-link tab switching ─────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "dismiss") return;

  const targetUrl = event.notification.data?.url || "/investor/dashboard";

  // Extract tab deep-link param if present (e.g. ?tab=distributions)
  let tabParam = null;
  try {
    const u = new URL(targetUrl, self.location.origin);
    tabParam = u.searchParams.get("tab");
  } catch (_) {}

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Focus an existing investor portal window
        for (const client of clientList) {
          if (client.url.includes("/investor") && "focus" in client) {
            if (tabParam) {
              // Post message so the React app can switch tabs without a full navigation
              client.postMessage({ type: "PUSH_DEEP_LINK", tab: tabParam, url: targetUrl });
            } else {
              client.navigate(targetUrl);
            }
            return client.focus();
          }
        }
        // No existing window — open a new one with the full URL
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});
