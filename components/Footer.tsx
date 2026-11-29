"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { feedbackLink } from "@/lib/feedback";

export default function Footer() {
  const { dict } = useTranslation();
  const pathname = usePathname();

  // Auf der Karte (Startseite) braucht die volle Bildschirmhöhe Platz für die
  // Karte - dort keinen Footer anzeigen, sonst entsteht ein zweiter Scrollbalken.
  if (pathname === "/") return null;

  return (
    <footer className="border-t border-bar-700 mt-8">
      <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center gap-4 text-xs text-cream/60">
        <Link
          href="/statistik"
          className="hover:text-brass-400 transition-colors"
        >
          {dict.nav.statistik}
        </Link>
        <Link
          href="/impressum"
          className="hover:text-brass-400 transition-colors"
        >
          {dict.footer.impressum}
        </Link>
        <Link
          href="/datenschutz"
          className="hover:text-brass-400 transition-colors"
        >
          {dict.footer.datenschutz}
        </Link>
        <Link
          href={feedbackLink(pathname)}
          className="hover:text-brass-400 transition-colors"
        >
          {dict.footer.feedback}
        </Link>
      </div>
    </footer>
  );
}
