import { clientsClaim } from "workbox-core";
import { precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

// Sin esto, un service worker nuevo instalado queda "esperando" hasta que se
// cierren TODAS las pestañas de la app — un simple refresh no alcanza, así
// que un deploy (incluido este mismo) puede no llegarle a alguien que ya
// tenía la app abierta.
self.skipWaiting();
clientsClaim();

precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: "google-fonts-cache",
    plugins: [
      new ExpirationPlugin({ maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);

// Solo rutas propias conocidas: un push nunca abre una dirección arbitraria.
const RUTAS_PUSH = ["/chat", "/traslados", "/traslados/dia"];

self.addEventListener("push", (event) => {
  if (!event.data) return;
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon-192x192.png",
      badge: "/icon-192x192.png",
      data: { path: RUTAS_PUSH.includes(data.url) ? data.url : "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          const path = RUTAS_PUSH.includes(event.notification.data?.path) ? event.notification.data.path : "/";
          return client.navigate(path).then(() => client.focus());
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(RUTAS_PUSH.includes(event.notification.data?.path) ? event.notification.data.path : "/");
    })
  );
});
