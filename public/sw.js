// Sözlə service worker — instant repeat visits & offline play.
//
// Strategy:
//   • /assets/*  → cache-first. Vite gives every asset a content hash in its
//     filename, so a cached copy can never be stale — repeat visits (and the
//     per-length dictionary chunks) load with zero network. After the active
//     game paints, the remaining lengths are fetched quietly so every mode and
//     length remains available offline just like the original all-in-one build.
//   • navigations → network-first, so new deploys show up immediately; the
//     cached shell is the offline fallback.
const CACHE = 'sozle-v6'
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/grain.svg',
  '/privacy.html',
  '/terms.html',
  '/legal.css',
  '/legal.js',
]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return // never touch Supabase/analytics

  if (url.pathname.startsWith('/assets/') || url.pathname.endsWith('.svg') || url.pathname.endsWith('.css')) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok) cache.put(req, res.clone())
        return res
      }),
    )
  } else if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((cache) => cache.put(req, copy))
          return res
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match('/index.html')).then((hit) => hit || Response.error()),
        ),
    )
  } else {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) caches.open(CACHE).then((cache) => cache.put(req, res.clone()))
        return res
      })),
    )
  }
})
