/* Freguesia service worker: offline fallback, static asset cache and Web Push. */
const VERSION = "v2";
const STATIC_CACHE = `freguesia-static-${VERSION}`;
const PAGES_CACHE = `freguesia-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png"];
const MAX_STATIC_ENTRIES = 120;

// Old builds leave hashed chunks behind: keep only the newest entries.
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

// "/offline" may redirect to the user's language ("/en/offline"); a redirected response can't answer a
// navigation, so store the final page as a plain response under the original URL.
async function precache() {
  const cache = await caches.open(PAGES_CACHE);
  await Promise.all(
    PRECACHE.map(async (url) => {
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`precache ${url}: ${res.status}`);
      const body = res.redirected ? new Response(await res.blob(), { status: 200, headers: res.headers }) : res;
      await cache.put(url, body);
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("freguesia-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Hashed build assets never change: cache first.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              event.waitUntil(caches.open(STATIC_CACHE).then((c) => c.put(req, copy)).then(() => trim(STATIC_CACHE, MAX_STATIC_ENTRIES)));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Pages hold private data (fiado, invoices): always from the network, offline page when it fails.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Freguesia";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag,
      // a newer notice with the same tag replaces the old one and still alerts
      renotify: Boolean(data.tag),
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  // only open pages of this app
  const href = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin && "focus" in c);
      if (!open) return self.clients.openWindow(href);
      // navigate() only works on pages this worker controls (not after a hard reload)
      return open
        .focus()
        .then((w) => w.navigate(href))
        .catch(() => self.clients.openWindow(href));
    }),
  );
});
