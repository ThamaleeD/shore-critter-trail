// Cleanup worker. The old one-page app (now in /classic/) used an offline file here that answered every
// page with a saved copy of the old app. Browsers that still have it pick up this version, which deletes
// those saved copies, switches itself off and reloads open tabs, so they get the new app.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: "window" });
    tabs.forEach((tab) => tab.navigate(tab.url));
  })());
});
