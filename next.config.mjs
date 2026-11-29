/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Sicherheits-Kopfzeilen für alle Seiten (Sicherheits-Check 10.11.2026, Punkt 6)
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Tappy darf nicht in fremde Seiten eingebettet werden (Klick-Fallen)
          { key: "X-Frame-Options", value: "DENY" },
          // Browser soll Dateitypen nicht raten
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Fremde Seiten sehen nur die Domain, nicht den ganzen Pfad
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Nur Standort erlauben (für die Karte), Kamera/Mikrofon nicht
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
