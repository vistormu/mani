// Development worker. The production build replaces this file with the app shell worker.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith("mani-shell-")) await caches.delete(key);
  }
  await self.registration.unregister();
})()));
