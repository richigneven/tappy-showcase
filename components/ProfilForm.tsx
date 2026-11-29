"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import GeschmackEditor from "@/components/GeschmackEditor";
import StammkneipeAuswahl, {
  type StammkneipeWert,
} from "@/components/StammkneipeAuswahl";
import {
  geschmackAlsSpalten,
  geschmackAusProfil,
  istGeschmackEingerichtet,
} from "@/lib/geschmack";

export default function ProfilForm({
  userId,
  profile,
  email,
  stammkneipe: stammkneipeAnfang,
}: {
  userId: string;
  profile: Profile | null;
  email?: string;
  stammkneipe: StammkneipeWert | null;
}) {
  const router = useRouter();
  const supabase = createClient();
  const { dict } = useTranslation();

  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [stammkneipe, setStammkneipe] = useState(stammkneipeAnfang);
  // Nur mitschicken, wenn geändert - so bricht das Speichern nicht, falls
  // die Spalte (migration_vorschlaege.sql) noch fehlt.
  const stammkneipeGeaendert =
    (stammkneipe?.id ?? null) !== (stammkneipeAnfang?.id ?? null);
  const [oeffentlich, setOeffentlich] = useState(
    profile?.profil_oeffentlich ?? true
  );
  const [geschmack, setGeschmack] = useState(() => geschmackAusProfil(profile));
  // Nur speichern, wenn eingerichtet oder angefasst - sonst würde schon das
  // Ändern des Namens alle Regler auf "Mitte" festschreiben.
  const [geschmackAngefasst, setGeschmackAngefasst] = useState(false);
  const geschmackSpeichern =
    geschmackAngefasst || istGeschmackEingerichtet(profile);
  // "Ich bin 18+" - nur mitschicken, wenn geändert (Spalte aus
  // migration_ab18.sql), Zeitpunkt der ersten Bestätigung bleibt erhalten
  const ab18Anfang = !!profile?.ab18_bestaetigt_am;
  const [ab18, setAb18] = useState(ab18Anfang);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setGespeichert(false);

    let neueAvatarUrl = avatarUrl;

    // Falls ein neues Bild ausgewählt wurde: zuerst hochladen
    if (avatarFile) {
      const endung = avatarFile.name.split(".").pop();
      const pfad = `${userId}/avatar.${endung}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(pfad, avatarFile, { upsert: true });

      if (uploadError) {
        setError(`Bild-Upload fehlgeschlagen: ${uploadError.message}`);
        setLoading(false);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("avatars")
        .getPublicUrl(pfad);

      // Cache-Buster anhängen, damit das neue Bild sofort angezeigt wird
      neueAvatarUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`;
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        display_name: displayName,
        profil_oeffentlich: oeffentlich,
        avatar_url: neueAvatarUrl || null,
        ...(geschmackSpeichern ? geschmackAlsSpalten(geschmack) : {}),
        ...(stammkneipeGeaendert ? { stammkneipe_id: stammkneipe?.id ?? null } : {}),
        ...(ab18 !== ab18Anfang
          ? { ab18_bestaetigt_am: ab18 ? new Date().toISOString() : null }
          : {}),
      })
      .eq("id", userId);

    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setAvatarUrl(neueAvatarUrl);
    setAvatarFile(null);
    setGespeichert(true);
    router.refresh();
  }

  const angezeigtesBild = previewUrl || avatarUrl;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {email && (
        <p className="text-sm opacity-70">
          {dict.profil.angemeldetAls}{" "}
          <span className="text-cream">{email}</span>
        </p>
      )}

      {/* Profilbild */}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-bar-800 border border-bar-700 overflow-hidden flex items-center justify-center shrink-0">
          {angezeigtesBild ? (
            <Image
              src={angezeigtesBild}
              alt="Profilbild"
              width={64}
              height={64}
              className="object-cover w-full h-full"
              unoptimized
            />
          ) : (
            <span className="text-2xl">🍺</span>
          )}
        </div>
        <label className="text-sm">
          <span className="block mb-1 opacity-80">
            {dict.profil.profilbildAendern}
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:bg-brass-500 file:text-bar-950 file:font-semibold file:cursor-pointer"
          />
        </label>
      </div>

      {/* Anzeigename */}
      <label className="flex flex-col gap-1 text-sm">
        {dict.profil.anzeigename}
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
        />
      </label>

      {/* Stammkneipe */}
      <div className="bg-bar-800 border border-bar-700 rounded-lg p-4">
        <h2 className="text-sm font-semibold text-brass-400 mb-1">
          {dict.profil.stammkneipeTitel}
        </h2>
        <p className="text-xs opacity-70 mb-3">{dict.profil.stammkneipeHinweis}</p>
        <StammkneipeAuswahl wert={stammkneipe} onChange={setStammkneipe} />
      </div>

      {/* Geschmacksprofil */}
      <div className="bg-bar-800 border border-bar-700 rounded-lg p-4">
        <h2 className="text-sm font-semibold text-brass-400 mb-1">
          {dict.geschmack.profilTitel}
        </h2>
        {!istGeschmackEingerichtet(profile) && (
          <p className="text-xs opacity-70 mb-3">
            {dict.geschmack.profilNochLeer}
          </p>
        )}
        <div className="mt-3">
          <GeschmackEditor
            wert={geschmack}
            onChange={(neu) => {
              setGeschmack(neu);
              setGeschmackAngefasst(true);
            }}
          />
        </div>
      </div>

      {/* Sichtbarkeit */}
      <label className="flex items-start gap-3 text-sm bg-bar-800 border border-bar-700 rounded-lg p-3">
        <input
          type="checkbox"
          checked={oeffentlich}
          onChange={(e) => setOeffentlich(e.target.checked)}
          className="mt-0.5 accent-brass-500"
        />
        <span>
          <span className="block font-semibold">
            {dict.profil.oeffentlichTitel}
          </span>
          <span className="block opacity-70 text-xs mt-0.5">
            {dict.profil.oeffentlichText}
          </span>
        </span>
      </label>

      {/* Altersfreigabe, bewusst unauffällig */}
      <label className="flex items-center gap-2 text-xs opacity-60 -mt-2">
        <input
          type="checkbox"
          checked={ab18}
          onChange={(e) => setAb18(e.target.checked)}
          className="accent-brass-500"
        />
        {dict.profil.ab18}
      </label>

      {error && <p className="text-warn text-sm">{error}</p>}
      {gespeichert && (
        <p className="text-felt text-sm">{dict.profil.gespeichert}</p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="self-start bg-brass-500 text-bar-950 font-semibold rounded-full px-5 py-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
      >
        {loading ? dict.profil.buttonLoading : dict.profil.button}
      </button>
    </form>
  );
}
