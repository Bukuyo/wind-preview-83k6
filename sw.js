const digest = 'e12f1b9715b4a0c37e7b8ee15f0ed0633d69197a82e1dbae0e3756bb69231c16'
const cacheName = 'wind-split-' + digest
const url = (path) => new URL(path, self.registration.scope).href
const entry = url('./')
const assets = [
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'manifest.webmanifest',
  'logo.svg',
].map(url)
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const response = await fetch(url('index.html?build=' + digest), {
        cache: 'no-store',
      })
      if (!response.ok) throw Error('无法获取程序')
      const bytes = await response.clone().arrayBuffer()
      const actual = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
        (b) => b.toString(16).padStart(2, '0'),
      ).join('')
      if (actual !== digest) throw Error('程序尚未同步，保留上一版本')
      const cache = await caches.open(cacheName)
      await cache.addAll(assets)
      await cache.put(entry, response)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      await self.clients.claim()
      for (const key of await caches.keys())
        if (
          (key.startsWith('wind-shell-v2-') || key.startsWith('wind-split-')) &&
          key !== cacheName
        )
          await caches.delete(key)
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const u = new URL(event.request.url)
  u.hash = ''
  u.search = ''
  const target = u.href === url('index.html') ? entry : u.href
  if (target === entry || assets.includes(target))
    event.respondWith(
      caches
        .open(cacheName)
        .then((c) => c.match(target))
        .then((r) => r || fetch(event.request)),
    )
})
