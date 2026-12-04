export type GetraenkeVorliebe = "bier" | "cocktail" | "schnaps" | "alkoholfrei";

export type Profile = {
  id: string;
  display_name: string | null;
  payout_email: string | null;
  avatar_url: string | null;
  getraenke_vorliebe: GetraenkeVorliebe | null;
  profil_oeffentlich: boolean;
  created_at: string;
  // Geschmacksprofil (migration_geschmack.sql), je 1-5, null = nicht eingerichtet
  geschmack_getraenk: number | null;
  geschmack_budget: number | null;
  geschmack_stimmung: number | null;
  geschmack_beschaeftigung: number | null;
  geschmack_szene: number | null;
  geschmack_muss: GeschmackMuss[] | null;
  // Stammkneipe (migration_vorschlaege.sql)
  stammkneipe_id: string | null;
  // Zeitpunkt der Bestätigung "Ich bin 18+" (migration_ab18.sql)
  ab18_bestaetigt_am?: string | null;
};

// Die 5 Regler des Geschmacksprofils, jeweils 1 (links) bis 5 (rechts):
// getraenk: Bier ... Cocktail & Wein, budget: günstig ... gehoben,
// stimmung: gemütlich ... Party, beschaeftigung: quatschen ... was erleben,
// szene: Tradition ... Szene
export type GeschmackRegler =
  | "getraenk"
  | "budget"
  | "stimmung"
  | "beschaeftigung"
  | "szene";

// Muss-Kriterien: Kneipen ohne diese Eigenschaft passen nicht
export type GeschmackMuss =
  | "rauchfrei"
  | "draussen"
  | "barrierearm"
  | "essen"
  | "kartenzahlung"
  // ersetzt die frühere Getränke-Vorliebe "alkoholfrei"
  | "alkoholfrei";

// Einordnung einer Kneipe auf den Achsen des Geschmacksprofils (1-5).
// null = aus den vorhandenen Daten nicht ableitbar.
export type KneipenAchsen = Record<GeschmackRegler, number | null>;

// Warum ein Vorschlag nicht gepasst hat: eine Geschmacks-Achse oder
// schlicht die Entfernung (dann lernt der Geschmack nichts daraus)
export type AblehnGrund = GeschmackRegler | "entfernung";

// Daumen hoch/runter zu einem Vorschlag (migration_vorschlaege.sql)
export type VorschlagFeedback = {
  id: string;
  user_id: string;
  kneipe_id: string | null;
  osm_id: string | null;
  gefallen: boolean;
  achsen: Partial<KneipenAchsen>;
  // migration_vorschlag_gruende.sql - fehlt bei älteren Einträgen
  gruende?: AblehnGrund[] | null;
  created_at: string;
};

export type Geschmack = {
  regler: Record<GeschmackRegler, number>;
  muss: GeschmackMuss[];
};

export type Preisklasse = "$" | "$$" | "$$$";

export type Waehrung = "EUR" | "USD" | "GBP" | "CHF";

export type Kneipentyp =
  | "pub"
  | "bar"
  | "cocktailbar"
  | "sportsbar"
  | "biergarten"
  | "club"
  | "brauereigaststaette"
  | "weinbar"
  | "rooftop_bar"
  | "shisha_lounge"
  | "alkoholfreie_bar"
  | "anderer_trinkspot";

export type Getraenkeart =
  | "flaschenbier"
  | "gezapftes_bier"
  | "wein"
  | "cocktails"
  | "mocktails"
  | "tagesangebote"
  | "alkoholfrei";

export type Zahlungsoption =
  | "bargeld"
  | "kreditkarte"
  | "debitkarte"
  | "mobile_payment";

export type Annehmlichkeit = "sitzplaetze_draussen" | "barrierearm" | "wlan";

export type Rauchpolitik =
  | "erlaubt"
  | "nur_draussen"
  | "raucherraum"
  | "nicht_erlaubt"
  | "unbekannt";

export type EntertainmentOption =
  | "live_musik"
  | "kicker"
  | "dart"
  | "billard"
  | "quiz_public_viewing";

export type Snackart =
  | "knabberkram"
  | "fingerfood"
  | "warme_kueche"
  | "dessert"
  | "specials";

export type Oeffnungstag = {
  geschlossen: boolean;
  von?: string;
  bis?: string;
};

export type Oeffnungszeiten = {
  montag?: Oeffnungstag;
  dienstag?: Oeffnungstag;
  mittwoch?: Oeffnungstag;
  donnerstag?: Oeffnungstag;
  freitag?: Oeffnungstag;
  samstag?: Oeffnungstag;
  sonntag?: Oeffnungstag;
};

// Benachrichtigungen (migration_benachrichtigungen.sql)
export type BenachrichtigungThema =
  | "nach_besuch"
  | "neue_kneipen"
  | "eigene_eintraege"
  | "feierabend"
  | "neues_bei_tappy";

export type BenachrichtigungEinstellungen = {
  hauptschalter: boolean;
  nach_besuch: boolean;
  neue_kneipen: boolean;
  neue_kneipen_ebene: "stadt" | "bundesland" | "land";
  gebiet_stadt: string | null;
  gebiet_bundesland: string | null;
  gebiet_land: string | null;
  eigene_eintraege: boolean;
  feierabend: boolean;
  neues_bei_tappy: boolean;
};

export type Kneipe = {
  id: string;
  name: string;
  adresse: string | null;
  // Automatisch per Reverse-Geocoding erfasst (nicht vom Nutzer editierbar) -
  // Grundlage für die Länderpunkte-Statistik im Profil.
  land: string | null;
  lat: number;
  lng: number;
  beschreibung: string | null;
  erstellt_von: string | null;
  created_at: string;
  preisklasse: Preisklasse;
  preis_0_5l_gezapft_betrag: number | null;
  preis_0_5l_gezapft_waehrung: Waehrung;
  // Haupttyp; weitere Typen in weitere_kneipentypen (siehe lib/kneipentypen.ts).
  // Optional, damit Daten von vor migration_weitere_kneipentypen.sql passen.
  kneipentyp: Kneipentyp;
  weitere_kneipentypen?: Kneipentyp[];
  rauchpolitik: Rauchpolitik;
  getraenkearten: Getraenkeart[];
  zahlungsoptionen: Zahlungsoption[];
  annehmlichkeiten: Annehmlichkeit[];
  snacks_vorhanden: boolean;
  snack_optionen: Snackart[];
  entertainment_vorhanden: boolean;
  entertainment_optionen: EntertainmentOption[];
  entertainment_sonstiges: string | null;
  oeffnungszeiten: Oeffnungszeiten | null;
  webseite: string | null;
  instagram: string | null;
  // OSM-ID des leeren Glases, aus dem die Kneipe angelegt wurde, z. B.
  // "osm-123" (migration_kneipen_osm_id.sql); null bei manuell angelegten
  osm_id?: string | null;
  // Wird beim Laden berechnet, nicht in der DB gespeichert
  durchschnitts_rating?: number;
  anzahl_bewertungen?: number;
  titelfoto_url?: string;
};

export type Bewertung = {
  id: string;
  kneipe_id: string;
  user_id: string;
  rating: number;
  kommentar: string | null;
  positive_aspekte: string[];
  negative_aspekte: string[];
  created_at: string;
};

// Stimmung, die man nach einem Check-in optional angeben kann
export type CheckinStimmung = "ruhig" | "gemuetlich" | "voll";

// "Bin hier" in einer Kneipe (migration_checkins.sql)
export type Checkin = {
  id: string;
  user_id: string;
  kneipe_id: string | null;
  osm_id: string | null;
  stimmung: CheckinStimmung | null;
  created_at: string;
};
