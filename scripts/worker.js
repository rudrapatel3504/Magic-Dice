const prefix = 'dice:' + self.registration.scope + ':'
const cacheName = prefix + version
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          files.map(
            (file) => new Request(new URL(file, self.registration.scope), { cache: 'reload' }),
          ),
        ),
      ),
  )
})
// Wait for the previous window to close before changing builds during a show.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((n) => n.startsWith(prefix) && n !== cacheName).map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (event) => {
  const r = event.request
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return
  event.respondWith(
    caches
      .open(cacheName)
      .then(
        async (c) =>
          (await c.match(r.mode === 'navigate' ? 'index.html' : r, {
            ignoreSearch: true,
            ignoreVary: true,
          })) || fetch(r),
      ),
  )
})
