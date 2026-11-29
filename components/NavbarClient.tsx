"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import TappyLogo from "@/components/TappyLogo";
import {
  MapIcon,
  PlusCircleIcon,
  ZapfhahnIcon,
  MenuIcon,
  CloseIcon,
  UserIcon,
  FeedbackIcon,
} from "@/components/icons/NavIcons";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { feedbackLink } from "@/lib/feedback";

const MENU_EINTRAG =
  "flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-cream/80 hover:text-brass-400 hover:bg-bar-700 transition-colors";

function NavIconLink({
  href,
  label,
  active,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={`p-2 rounded-lg transition-colors ${
        active
          ? "text-brass-500 bg-bar-800"
          : "text-cream/70 hover:text-brass-400 hover:bg-bar-800"
      }`}
    >
      {children}
    </Link>
  );
}

export default function NavbarClient({ hasUser }: { hasUser: boolean }) {
  const { dict } = useTranslation();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const feedbackHref = feedbackLink(pathname);

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  return (
    <header className="border-b border-bar-700 bg-bar-900 sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link
          href="/"
          className="text-brass-500 hover:text-brass-400 transition-colors"
        >
          <TappyLogo />
        </Link>

        <div className="flex items-center gap-1">
          <NavIconLink href="/" label={dict.nav.karte} active={pathname === "/"}>
            <MapIcon className="w-5 h-5" />
          </NavIconLink>
          {hasUser ? (
            <>
              <NavIconLink
                href="/kneipen/neu"
                label={dict.nav.kneipeEintragen}
                active={pathname === "/kneipen/neu"}
              >
                <PlusCircleIcon className="w-5 h-5" />
              </NavIconLink>
              <NavIconLink
                href="/suche"
                label={dict.nav.suche}
                active={pathname === "/suche"}
              >
                <ZapfhahnIcon className="w-5 h-5" />
              </NavIconLink>
            </>
          ) : null}
          <NavIconLink
            href={feedbackHref}
            label={dict.nav.feedback}
            active={pathname === "/feedback"}
          >
            <FeedbackIcon className="w-5 h-5" />
          </NavIconLink>
          {!hasUser && (
            <Link
              href="/login"
              className="ml-1 bg-brass-500 text-bar-950 px-3 py-1.5 rounded-full text-sm font-semibold hover:bg-brass-400 transition-colors whitespace-nowrap"
            >
              {dict.nav.anmelden}
            </Link>
          )}

          <div className="relative ml-1" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={dict.nav.menu}
              aria-expanded={menuOpen}
              className={`p-2 rounded-lg transition-colors ${
                menuOpen
                  ? "text-brass-500 bg-bar-800"
                  : "text-cream/70 hover:text-brass-400 hover:bg-bar-800"
              }`}
            >
              {menuOpen ? (
                <CloseIcon className="w-5 h-5" />
              ) : (
                <MenuIcon className="w-5 h-5" />
              )}
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-52 bg-bar-800 border border-bar-700 rounded-lg shadow-lg p-2 flex flex-col gap-0.5">
                {hasUser ? (
                  <Link
                    href="/profil"
                    onClick={() => setMenuOpen(false)}
                    className={MENU_EINTRAG}
                  >
                    <UserIcon className="w-4 h-4" />
                    {dict.nav.profil}
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    onClick={() => setMenuOpen(false)}
                    className={MENU_EINTRAG}
                  >
                    <UserIcon className="w-4 h-4" />
                    {dict.nav.registrieren}
                  </Link>
                )}
                <Link
                  href="/ueber"
                  onClick={() => setMenuOpen(false)}
                  className={MENU_EINTRAG}
                >
                  {dict.nav.ueberTappy}
                </Link>
                <Link
                  href="/statistik"
                  onClick={() => setMenuOpen(false)}
                  className={MENU_EINTRAG}
                >
                  {dict.nav.statistik}
                </Link>
                <Link
                  href="/?einfuehrung=1"
                  onClick={() => setMenuOpen(false)}
                  className={MENU_EINTRAG}
                >
                  {dict.nav.soFunktioniert}
                </Link>

                <div className="px-3 py-2">
                  <LanguageSwitcher />
                </div>

                {hasUser && (
                  <>
                    <div className="border-t border-bar-700 my-1" />
                    <LogoutButton />
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
