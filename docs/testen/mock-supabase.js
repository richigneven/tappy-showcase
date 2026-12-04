// Nachgebautes Supabase für Browser-Tests in der Cloud-Session (siehe docs/testen/README.md).
// Liefert einen angemeldeten Test-Nutzer (u1), vier Tappy-Kneipen, zwei OSM-Kneipen und
// Vorschlags-Rückmeldungen. Schreibzugriffe (POST/PATCH) werden auf der Konsole ausgegeben.
const http = require("http");
const basis = { adresse: "Teststraße", beschreibung: null, erstellt_von: "x", created_at: "2026-01-01", land: "DE", preis_0_5l_gezapft_waehrung: "EUR", rauchpolitik: "unbekannt", zahlungsoptionen: [], annehmlichkeiten: [], snack_optionen: [], entertainment_sonstiges: null, oeffnungszeiten: null, webseite: null, instagram: null };
const kneipen = [
  { ...basis, id: "k1", name: "Stammpub Zur Linde", lat: 52.531, lng: 13.389, kneipentyp: "pub", preisklasse: "$", preis_0_5l_gezapft_betrag: 3.2, getraenkearten: ["gezapftes_bier"], snacks_vorhanden: false, entertainment_vorhanden: true, entertainment_optionen: ["dart"], bewertungen: [{ rating: 5 }] },
  { ...basis, id: "k2", name: "Edle Cocktailbar", lat: 52.530, lng: 13.392, kneipentyp: "cocktailbar", preisklasse: "$$$", preis_0_5l_gezapft_betrag: 6.9, getraenkearten: ["cocktails", "wein"], snacks_vorhanden: true, entertainment_vorhanden: false, entertainment_optionen: [], bewertungen: [{ rating: 2 }, { rating: 3 }] },
  { ...basis, id: "k3", name: "Eckkneipe Spielhölle", lat: 52.533, lng: 13.395, kneipentyp: "pub", preisklasse: "$", preis_0_5l_gezapft_betrag: 3.0, getraenkearten: ["gezapftes_bier", "flaschenbier"], snacks_vorhanden: true, entertainment_vorhanden: true, entertainment_optionen: ["dart", "kicker"], rauchpolitik: "nicht_erlaubt", bewertungen: [{ rating: 3 }],
    oeffnungszeiten: { montag: { geschlossen: false, von: "18:00", bis: "03:00" } } },
];
kneipen.push({ ...basis, id: "k4", name: "Beliebter Pub", adresse: "Kastanienallee 12, 10435 Berlin", lat: 52.5325, lng: 13.3915, kneipentyp: "pub", weitere_kneipentypen: ["sportsbar", "biergarten"], preisklasse: "$$", preis_0_5l_gezapft_betrag: 4.2, getraenkearten: ["gezapftes_bier"], snacks_vorhanden: true, entertainment_vorhanden: true, entertainment_optionen: ["dart", "quiz_public_viewing"], rauchpolitik: "nur_draussen", bewertungen: [{ rating: 5 }, { rating: 5 }, { rating: 5 }, { rating: 5 }] });
const checkins = [];
const tageZurueck = (t) => new Date(Date.now() - t * 864e5).toISOString();
const feedback = [
  { id: "f1", user_id: "u1", kneipe_id: "k2", osm_id: null, gefallen: false, achsen: { getraenk: 5, budget: 4.7 }, gruende: [], created_at: tageZurueck(200) },
  { id: "f2", user_id: "u1", kneipe_id: null, osm_id: "osm-900", gefallen: false, achsen: { getraenk: 1 }, gruende: ["entfernung"], created_at: tageZurueck(20) },
  { id: "f3", user_id: "u1", kneipe_id: null, osm_id: "osm-901", gefallen: false, achsen: { getraenk: 4, stimmung: 5 }, gruende: ["stimmung"], created_at: tageZurueck(3) },
];
const osm = [
  { osm_id: "osm-900", name: "OSM Biergarten", kneipentyp: "biergarten", adresse: "Parkweg 1", lat: 52.528, lng: 13.40 },
  { osm_id: "osm-902", name: "Zur Linde Biergarten", kneipentyp: "biergarten", adresse: "Am Weinberg 3, 10119 Berlin", lat: 52.5305, lng: 13.402 },
  { osm_id: "osm-901", name: "OSM Club", kneipentyp: "club", adresse: null, lat: 52.529, lng: 13.385 },
  // Ausland mit Details (Export über overpass-turbo, migration_osm_kneipen_details.sql)
  { osm_id: "osm-244496574", name: "Café Anno", kneipentyp: "pub", adresse: "Lerchenfelder Straße 132, 1080 Wien", lat: 48.2080161, lng: 16.3417966, land: "AT", oeffnungszeiten: "Mo-Th 18:00-02:00; Fr-Sa 18:00-04:00", webseite: "https://www.cafe-anno.at", instagram: "", name_de: "", name_en: "" },
  // zwei gleichnamige Kneipen für die Namens-Hervorhebung (mit/ohne "The")
  { osm_id: "osm-5001", name: "The Red Lion", kneipentyp: "pub", adresse: "", gebiet: "London", lat: 51.51, lng: -0.12, land: "GB" },
  { osm_id: "osm-5002", name: "Red Lion", kneipentyp: "pub", adresse: "", gebiet: "York", lat: 53.96, lng: -1.08, land: "GB" },
  // nördlichste Kneipe laut Statistik - zum Testen der Sprünge von /statistik
  { osm_id: "osm-way-207556362", name: "Lister Ecke", kneipentyp: "pub", adresse: "Hafenstraße 1, 25992 List auf Sylt", lat: 55.015352, lng: 8.429135 },
];

// PostgREST-Filter wie lat=gte.52.5&lat=lte.52.6 auf eine Liste anwenden
function nachKasten(liste, url) {
  const p = new URL(url, "http://x").searchParams;
  const pruefe = (feld, k) =>
    p.getAll(feld).every((f) => {
      const [op, wert] = [f.slice(0, 3), Number(f.slice(4))];
      return op === "gte" ? k[feld] >= wert : op === "lte" ? k[feld] <= wert : true;
    });
  // name=in.("A","B") und land=eq.XX (Namens-Hervorhebung)
  const namen = p.get("name")?.startsWith("in.(") ? p.get("name").slice(4, -1).split(",").map((n) => n.replace(/^"|"$/g, "")) : null;
  const land = p.get("land")?.startsWith("eq.") ? p.get("land").slice(3) : null;
  const osmIds = p.get("osm_id")?.startsWith("in.(") ? p.get("osm_id").slice(4, -1).split(",").map((n) => n.replace(/^"|"$/g, "")) : null;
  if (osmIds) return liste.filter((k) => osmIds.includes(k.osm_id));
  return liste.filter((k) => pruefe("lat", k) && pruefe("lng", k) && (!namen || namen.includes(k.name)) && (!land || (k.land ?? "DE") === land));
}
const blockiert = [];
http.createServer((req, res) => {
  const h = { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  if (req.method === "OPTIONS") { res.writeHead(204, h); return res.end(); }
  let body = ""; req.on("data", c => body += c); req.on("end", () => {
    const u = decodeURIComponent(req.url);
    const send = (x) => { res.writeHead(200, h); res.end(JSON.stringify(x)); };
    if (req.method !== "GET" && req.method !== "HEAD") console.log(req.method, u.split("?")[0], body);
    // Zählabfragen (select … count, head: true) – Zahl über MOCK_ANZAHL einstellbar
    if (req.method === "HEAD") { res.writeHead(200, { ...h, "content-range": `*/${process.env.MOCK_ANZAHL ?? 0}` }); return res.end(); }
    if (u.startsWith("/auth/v1/user")) return send({ id: "u1", email: "test@tappy.de", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} });
    if (u.startsWith("/rest/v1/profiles") || u.startsWith("/rest/v1/rpc/eigenes_profil")) return send({ id: "u1", display_name: "Test", profil_oeffentlich: true, geschmack_getraenk: 1, geschmack_budget: 1, geschmack_stimmung: 2, geschmack_beschaeftigung: 4, geschmack_szene: 2, geschmack_muss: ["rauchfrei"], stammkneipe_id: "k1" });
    if (u.startsWith("/rest/v1/vorschlag_feedback")) return send(feedback);
    // Benachrichtigungen (Schritt 1): Einstellungen eingeschaltet, Gegend gesetzt
    if (u.startsWith("/rest/v1/benachrichtigung_einstellungen") && req.method === "GET") return send({ hauptschalter: true, nach_besuch: true, neue_kneipen: false, neue_kneipen_ebene: "stadt", gebiet_stadt: null, gebiet_bundesland: null, gebiet_land: null, eigene_eintraege: true, feierabend: false, neues_bei_tappy: false });
    if (u.startsWith("/rest/v1/push_abos") && req.method === "GET") return send([]);
    // Check-ins: Gesamtzahl, Einchecken mit 12-Stunden-Sperre, Stimmung
    // Konto löschen (migration_konto_loeschen.sql): Profilbild auflisten/entfernen, RPC, Abmelden
    if (u.startsWith("/storage/v1/object/list/avatars")) return send([{ name: "avatar.png", id: "a1" }]);
    if (u.startsWith("/storage/v1/object/avatars") && req.method === "DELETE") return send([{ name: "u1/avatar.png" }]);
    if (u.startsWith("/rest/v1/rpc/konto_loeschen")) { res.writeHead(204, h); return res.end(); }
    if (u.startsWith("/auth/v1/logout")) { res.writeHead(204, h); return res.end(); }
    if (u.startsWith("/rest/v1/rpc/checkin_anzahl")) return send(7);
    // Namenssuche (migration_kneipen_namenssuche.sql): enthält, nach Nähe sortiert
    if (u.startsWith("/rest/v1/rpc/kneipen_namenssuche")) {
      const { suchtext, lat0, lng0, anzahl } = JSON.parse(body || "{}");
      const sf = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
      const q = sf((suchtext ?? "").trim());
      const d = (k) => (k.lat - lat0) ** 2 + ((k.lng - lng0) * Math.cos((lat0 * Math.PI) / 180)) ** 2;
      return send(q.length < 3 ? [] : osm.filter((k) => sf(k.name).includes(q)).sort((a, b) => d(a) - d(b)).slice(0, anzahl ?? 8)
        .map(({ osm_id, name, adresse, gebiet, land, lat, lng }) => ({ osm_id, name, adresse, gebiet: gebiet ?? null, land: land ?? "DE", lat, lng })));
    }
    if (u.startsWith("/rest/v1/checkins") && req.method === "POST") {
      const neu = JSON.parse(body || "{}");
      const ort = neu.kneipe_id ?? neu.osm_id;
      if (checkins.some((c) => (c.kneipe_id ?? c.osm_id) === ort)) {
        res.writeHead(400, h); return res.end(JSON.stringify({ code: "P0001", message: "checkin_zu_frueh" }));
      }
      const zeile = { id: "c" + (checkins.length + 1), ...neu };
      checkins.push(zeile);
      return send(zeile);
    }
    if (u.startsWith("/rest/v1/checkins") && req.method === "DELETE") { res.writeHead(204, h); return res.end(); }
    if (u.startsWith("/rest/v1/checkins")) return send([
      { id: "c-a", created_at: tageZurueck(1), stimmung: "gemuetlich", kneipe_id: "k3", osm_id: null, kneipen: { id: "k3", name: "Eckkneipe Spielhölle" } },
      { id: "c-b", created_at: tageZurueck(5), stimmung: null, kneipe_id: null, osm_id: "osm-244496574", kneipen: null },
      { id: "c-c", created_at: tageZurueck(9), stimmung: "voll", kneipe_id: "k3", osm_id: null, kneipen: { id: "k3", name: "Eckkneipe Spielhölle" } },
    ]);
    if (u.startsWith("/rest/v1/bewertungen") && u.includes("kneipen(")) return send([{ rating: 5, kneipen: kneipen[0] }]);
    // Detailseite: Bewertungen mit Profil (eine eigene von u1, eine fremde) und Fotos; Melden (migration_meldungen.sql)
    if (u.startsWith("/rest/v1/bewertungen?select=*,profiles(")) return send([
      { id: "11111111-1111-4111-8111-111111111111", user_id: "u2", rating: 1, kommentar: "Fremde Bewertung zum Melden", positive_aspekte: [], negative_aspekte: ["laut"], profiles: { display_name: "Kritiker", profil_oeffentlich: true } },
      { id: "22222222-2222-4222-8222-222222222222", user_id: "u1", rating: 5, kommentar: "Meine eigene Bewertung", positive_aspekte: [], negative_aspekte: [], profiles: { display_name: "Test", profil_oeffentlich: true } },
    ]);
    if (u.startsWith("/rest/v1/kneipen_fotos?select=id,storage_path")) return send([
      { id: "33333333-3333-4333-8333-333333333333", storage_path: "k4/u2/fremd.jpg", hochgeladen_von: "u2" },
      { id: "44444444-4444-4444-8444-444444444444", storage_path: "k4/u1/eigen.jpg", hochgeladen_von: "u1" },
    ]);
    if (u.startsWith("/rest/v1/meldungen") && req.method === "POST") { res.writeHead(201, h); return res.end(); }
    // Verwaltung (migration_verwaltung.sql): Test-Nutzer u1 ist Admin
    if (u.startsWith("/rest/v1/rpc/ist_admin")) return send(true);
    if (u.startsWith("/rest/v1/rpc/meldungen_liste")) return send([
      { art: "bewertung", ziel_id: "11111111-1111-4111-8111-111111111111", anzahl: 3, gruende: ["spam", "spam", "beleidigend"], texte: ["Werbung für einen Lieferdienst"], letzte: new Date().toISOString(), ausgeblendet: true, kneipe_id: "k4", kneipe_name: "Beliebter Pub", bewertung_sterne: 1, bewertung_text: "Bestellt lieber bei XY-Lieferdienst!!!", bewertung_plus: [], bewertung_minus: ["laut"], foto_pfad: null, verfasser: "u2" },
      { art: "kneipe", ziel_id: "f9970417-301d-4962-bf0c-01b83d87634e", anzahl: 1, gruende: ["geschlossen"], texte: ["test zu was anderes"], letzte: new Date().toISOString(), ausgeblendet: false, kneipe_id: "k1", kneipe_name: "Schwarze Pumpe", bewertung_sterne: null, bewertung_text: null, bewertung_plus: null, bewertung_minus: null, foto_pfad: null, verfasser: null },
      { art: "foto", ziel_id: "33333333-3333-4333-8333-333333333333", anzahl: 1, gruende: ["unpassend"], texte: [], letzte: new Date().toISOString(), ausgeblendet: false, kneipe_id: null, kneipe_name: null, bewertung_sterne: null, bewertung_text: null, bewertung_plus: null, bewertung_minus: null, foto_pfad: null, verfasser: null },
    ]);
    if (u.startsWith("/rest/v1/rpc/meldung_bearbeiten")) { res.writeHead(204, h); return res.end(); }
    // Blockieren (migration_blockieren.sql)
    if (u.startsWith("/rest/v1/blockierungen") && req.method === "POST") { blockiert.push({ blockiert: JSON.parse(body).blockiert, created_at: new Date().toISOString(), profiles: { display_name: "Kritiker", profil_oeffentlich: true } }); res.writeHead(201, h); return res.end(); }
    if (u.startsWith("/rest/v1/blockierungen") && req.method === "DELETE") { blockiert.length = 0; res.writeHead(204, h); return res.end(); }
    if (u.startsWith("/rest/v1/blockierungen")) return send(blockiert);
    // Nur die Noten einer Kneipe (Seitentitel/Vorschaubild, lib/kneipeKurz.ts)
    if (u.startsWith("/rest/v1/bewertungen?select=rating&kneipe_id=eq.")) { const id = u.match(/kneipe_id=eq\.([^&]+)/)[1]; return send((kneipen.find(k => k.id === id)?.bewertungen) ?? []); }
    if (u.startsWith("/rest/v1/kneipen?") && u.includes("&id=eq.") || u.startsWith("/rest/v1/kneipen?id=eq.")) { const id = u.match(/id=eq\.([^&]+)/)[1]; return send(kneipen.find(k => k.id === id) ?? null); }
    if (u.startsWith("/rest/v1/kneipen?")) return send(kneipen);
    if (u.startsWith("/rest/v1/osm_kneipen")) return send(nachKasten(osm, req.url));
    send([]);
  });
}).listen(54321);
