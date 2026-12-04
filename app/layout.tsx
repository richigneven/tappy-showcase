import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { LocaleProvider } from "@/lib/i18n/LocaleProvider";
import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import ServiceWorkerAnmelden from "@/components/ServiceWorkerAnmelden";
import StartBildschirm from "@/components/StartBildschirm";
import { SEITEN_URL } from "@/lib/seo";
import { Analytics } from "@vercel/analytics/next";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "900"],
  variable: "--font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export function generateMetadata(): Metadata {
  const dict = getServerDictionary();
  return {
    metadataBase: new URL(SEITEN_URL),
    // Unterseiten setzen nur ihren eigenen Titel, " | Tappy" kommt dazu
    title: { default: `Tappy – ${dict.meta.title}`, template: "%s | Tappy" },
    description: dict.meta.description,
    applicationName: "Tappy",
    // Vorschau beim Teilen (WhatsApp & Co.); das Bild selbst kommt aus
    // app/opengraph-image.tsx bzw. app/kneipen/[id]/opengraph-image.tsx
    openGraph: {
      siteName: "Tappy",
      type: "website",
      locale: getServerLocale() === "en" ? "en_GB" : "de_DE",
    },
    twitter: { card: "summary_large_image" },
    // PWA: Icons aus Entwurf B+ (public/icons, erzeugt mit
    // docs/icon-entwuerfe/pwa-icons.js), Manifest in app/manifest.ts
    icons: {
      icon: [
        { url: "/icons/icon.svg", type: "image/svg+xml" },
        { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    appleWebApp: {
      capable: true,
      title: "Tappy",
      statusBarStyle: "black",
    },
  };
}

// Farbe der Statusleiste bzw. Browserleiste auf dem Handy
export const viewport: Viewport = {
  themeColor: "#14100D",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = getServerLocale();

  return (
    <html
      lang={locale}
      className={`${fraunces.variable} ${inter.variable}`}
      // StartBildschirm setzt vor dem Laden die Klasse "startbild-gesehen"
      suppressHydrationWarning
    >
      <body className="bg-bar-950 text-cream font-body min-h-screen flex flex-col">
        <StartBildschirm />
        <LocaleProvider initialLocale={locale}>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <ServiceWorkerAnmelden />
          {/* Besucherzählung von Vercel: ohne Cookies, nur Summen */}
          <Analytics />
        </LocaleProvider>
      </body>
    </html>
  );
}
