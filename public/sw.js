// Kindred's service worker (T56). It keeps nothing: no cache and no fetch handler, so no private page is ever stored on the phone
// and every screen comes from the server. T57 adds the push handlers.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
