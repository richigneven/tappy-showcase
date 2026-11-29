// Service Worker von Tappy (PWA).
// Bewusst schlicht: Seiten und Daten kommen IMMER frisch aus dem Netz, damit
// nach jedem Live-Schalten sofort die neue Version da ist. Nur wenn kein Netz
// da ist, zeigt er eine Offline-Seite statt der Fehlermeldung des Browsers.
// Bei Änderungen an dieser Datei VERSION hochzählen.
const VERSION = "tappy-v1";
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
