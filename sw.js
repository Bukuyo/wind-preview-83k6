const name = 'wind-shell-v2-89180f9d2279c369'
const url = (path) => new URL(path, self.registration.scope).href
const paths = ['./', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest', 'logo.svg'].map(url)
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(name)
      await cache.addAll(paths)
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      await self.clients.claim()
      for (const key of await caches.keys())
        if (key.startsWith('wind-shell-v2-') && key !== name)
          await caches.delete(key)
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  u.hash = ''; u.search = ''; if(u.href===url('index.html')) u.href=url('./')
  const target = u.href === url('./') ? paths[0] : u.href
  if (paths.includes(target))
    e.respondWith(
      caches
        .open(name)
        .then((c) => c.match(target))
        .then((r) => r || fetch(e.request)),
    )
})
