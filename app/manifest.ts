import type { MetadataRoute } from "next";

// PWA-Manifest (/manifest.webmanifest): damit lässt sich Tappy auf dem
// Handy "zum Startbildschirm hinzufügen" und öffnet dann im Vollbild ohne
// Browserleiste. Icons erzeugt docs/icon-entwuerfe/pwa-icons.js (Entwurf B+).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tappy",
    short_name: "Tappy",
    description: "Kneipen finden, eintragen und bewerten.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#14100D",
    theme_color: "#14100D",
    lang: "de",
    categories: ["food", "lifestyle", "travel"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
