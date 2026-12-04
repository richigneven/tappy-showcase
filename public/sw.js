// Service Worker von Tappy (PWA).
// Bewusst schlicht: Seiten und Daten kommen IMMER frisch aus dem Netz, damit
// nach jedem Live-Schalten sofort die neue Version da ist. Nur wenn kein Netz
// da ist, zeigt er eine Offline-Seite statt der Fehlermeldung des Browsers.
// Bei Änderungen an dieser Datei VERSION hochzählen.
const VERSION = "tappy-v3";
const OFFLINE_URL = "/offline.html";
const VORHALTEN = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(VORHALTEN)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((namen) => Promise.all(namen.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Benachrichtigungen (Web-Push): Inhalt kommt als JSON {titel, text, url}
self.addEventListener("push", (event) => {
  let daten = {};
  try {
    daten = event.data ? event.data.json() : {};
  } catch (e) {
    daten = { text: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(daten.titel || "Tappy", {
      body: daten.text || "",
      icon: "/icons/icon-192.png",
      // Kleines Symbol in der Statusleiste (Android): weiße Krug-Silhouette
      badge: "/icons/badge-96.png",
      data: { url: daten.url || "/" },
    })
  );
});

// Antippen öffnet die passende Seite (oder holt ein offenes Tappy nach vorn)
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const ziel = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fenster) => {
      for (const f of fenster) {
        if ("focus" in f) {
          f.navigate(ziel);
          return f.focus();
        }
      }
      return self.clients.openWindow(ziel);
    })
  );
});

self.addEventListener("fetch", (event) => {
  // Die vorgehaltenen Dateien der Offline-Seite (Icon) auch offline liefern
  const pfad = new URL(event.request.url).pathname;
  if (VORHALTEN.includes(pfad) && pfad !== OFFLINE_URL) {
    event.respondWith(caches.match(pfad).then((treffer) => treffer || fetch(event.request)));
    return;
  }
  // Sonst nur Seitenaufrufe abfangen; alles andere (Daten, Karte) normal
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(OFFLINE_URL).then((antwort) => antwort || Response.error())
    )
  );
});
