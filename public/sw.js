// Kindred's service worker (T56, T57). It keeps nothing: no cache and no fetch handler, so no private page is ever stored on the phone
// and every screen comes from the server. It only shows the notifications the server sends and opens their page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Browsers want every push to show something, so one that can't be read still shows Kindred's name.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json() || {};
  } catch {}
  const { title, body, url } = message;
  event.waitUntil(
    self.registration.showNotification(title || "Kindred", { body: body || "", icon: "/icons/icon-192.png", data: { url: url || "/" } }),
  );
});

// A tap opens the page, in the open Kindred window when there is one. Only Kindred's own pages, whatever the push said.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let url = new URL("/", self.location.origin);
  try {
    const wanted = new URL(event.notification.data.url, self.location.origin);
    if (wanted.origin === self.location.origin) url = wanted;
  } catch {}
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window" });
      if (!open) return self.clients.openWindow(url.href);
      await open.focus();
      return open.navigate(url.href);
    })(),
  );
});
