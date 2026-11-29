"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

export default function LogoutButton() {
  const router = useRouter();
  const supabase = createClient();
  const { dict } = useTranslation();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      className="w-full text-left px-3 py-2 rounded-lg text-sm text-cream/80 hover:text-warn hover:bg-bar-700 transition-colors"
    >
      {dict.nav.abmelden}
    </button>
  );
}
