// Pathway Admin CRM Service Worker
// Bump SW_VERSION whenever caching or push behavior changes so clients drop stale workers
const SW_VERSION = 'v2026-12-30-push-v4';

const CACHE_NAME = `pathway-admin-${SW_VERSION}`;

// DO NOT cache HTML, RSC payloads, auth routes, or APIs.
const STATIC_ASSETS = [
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/images/logo.png',
  '/manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  if (url.origin !== self.location.origin) return;

  if (
    event.request.mode === 'navigate' ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/login' ||
    url.pathname === '/forgot-password' ||
    url.pathname === '/reset-password' ||
    url.pathname.startsWith('/auth/') ||
    url.searchParams.has('_rsc') ||
    event.request.headers.get('RSC') === '1'
  ) {
    return;
  }

  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        return cachedResponse || fetch(event.request);
      })
    );
  }
});

// ── Native Laptop & Mobile Push Notifications (with OS sound + vibration) ──

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Pathway CRM Alert',
    body: 'New activity arrived in Pathway CRM.',
    url: '/leads',
    tag: `pathway-${Date.now()}`
  };

  if (event.data) {
    try {
      payload = Object.assign(payload, event.data.json());
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const notificationOptions = {
    body: payload.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    silent: false,
    vibrate: [250, 100, 250, 100, 250],
    tag: payload.tag || `pathway-${Date.now()}`,
    renotify: true,
    requireInteraction: false,
    data: {
      url: payload.url || '/leads',
      timestamp: Date.now()
    }
  };

  const notifyClients = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) {
        try {
          client.postMessage({
            type: 'PUSH_RECEIVED',
            payload
          });
        } catch {}
      }
    });

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, notificationOptions),
      notifyClients
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl =
    (event.notification.data && event.notification.data.url) || '/leads';
  const targetUrl = rawUrl.startsWith('http')
    ? rawUrl
    : new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.focus();
          if ('navigate' in client && client.url !== targetUrl) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'SHOW_NATIVE_NOTIFICATION') {
    const { title, body, url, tag } = event.data;
    self.registration.showNotification(title || 'Pathway CRM Alert', {
      body: body || 'New student activity detected.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      silent: false,
      vibrate: [250, 100, 250, 100, 250],
      tag: tag || `pathway-${Date.now()}`,
      renotify: true,
      data: { url: url || '/leads' }
    });
  }
});
