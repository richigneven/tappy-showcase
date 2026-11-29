"use client";

import { useEffect } from "react";

// Meldet den Service Worker (public/sw.js) an - nur in der gebauten App,
// nicht im Entwicklungsmodus (dort würde er beim Testen stören).
export default function ServiceWorkerAnmelden() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ohne Service Worker läuft Tappy ganz normal weiter
    });
  }, []);
  return null;
}
