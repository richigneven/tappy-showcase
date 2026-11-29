"""Wandelt OSM-Exporte in die Import-Datei für die Supabase-Tabelle
osm_kneipen um (siehe migration_osm_kneipen.sql und
migration_osm_kneipen_details.sql).

Aufruf:
    python3 osm_csv_umwandeln.py ziel.csv export1.csv [export2.csv ...]
    python3 osm_csv_umwandeln.py --land AT ziel.csv OSM_at.csv

Zwei Eingabeformate werden erkannt:

1. Deutschland-Exporte (Okt. 2026), Semikolon-CSV mit den Spalten
   Gebiet;Name;Kategorie;Straße;Hausnummer;PLZ;Ort;Latitude;Longitude;OSM-Link
   (ohne Öffnungszeiten/Webseite).

2. CSV aus overpass-turbo (ab Nov. 2026), Abfrage siehe IDEEN.md:
   @type;@id;@lat;@lon;name;amenity;addr:street;addr:housenumber;
   addr:postcode;addr:city;opening_hours;website;contact:instagram;
   name:de;name:en
   Optional mit zusätzlicher letzter Spalte ISO3166-1 (Mehr-Länder-Export,
   Abfrage mit "foreach" in IDEEN.md): Vor den Kneipen jedes Landes steht
   dann eine Zeile vom Typ "area" mit dem Ländercode - alle folgenden
   Kneipen gehören zu diesem Land.
   Achtung: overpass-turbo setzt Öffnungszeiten mit ";" nicht immer in
   Anführungszeichen - zu lange Zeilen werden deshalb repariert, indem die
   überzähligen Felder wieder zu den Öffnungszeiten zusammengefügt werden.

- Einträge ohne Namen werden weggelassen.
- Doppelte OSM-IDs werden nur einmal übernommen.
- --land setzt den Ländercode (Standard DE); bei Format 1 steht das
  Bundesland in "gebiet", bei Format 2 der Ort.
- --gebiet-aus alt.csv übernimmt "gebiet" aus einer früheren Import-Datei
  (gleiche osm_id), für neue Kneipen von der nächstgelegenen bekannten
  Kneipe. Für Deutschland nötig, weil die Statistik das Bundesland aus
  "gebiet" liest:
      python3 osm_csv_umwandeln.py --gebiet-aus osm_kneipen.csv neu.csv export.txt
"""
import csv
import sys

KATEGORIE_ZU_TYP = {
    "Kneipe/Pub": "pub",
    "Bar": "bar",
    "Biergarten": "biergarten",
    "Club/Diskothek": "club",
}
AMENITY_ZU_TYP = {
    "pub": "pub",
    "bar": "bar",
    "biergarten": "biergarten",
    "nightclub": "club",
}

SPALTEN = [
    "osm_id",
    "name",
    "kneipentyp",
    "adresse",
    "gebiet",
    "lat",
    "lng",
    "land",
    "oeffnungszeiten",
    "webseite",
    "instagram",
    "name_de",
    "name_en",
]

TURBO_KOPF = [
    "@type", "@id", "@lat", "@lon", "name", "amenity", "addr:street",
    "addr:housenumber", "addr:postcode", "addr:city", "opening_hours",
    "website", "contact:instagram", "name:de", "name:en",
]
OEFFNUNGSZEITEN_INDEX = TURBO_KOPF.index("opening_hours")


def osm_id_aus(typ: str, nummer: str) -> str:
    if typ not in ("node", "way", "relation") or not nummer.isdigit():
        raise ValueError(f"Unbekannte OSM-ID: {typ}/{nummer}")
    return f"osm-{nummer}" if typ == "node" else f"osm-{typ}-{nummer}"


def adresse(strasse: str, nummer: str, plz: str, ort: str) -> str:
    # gleiches Format wie buildAdresse in lib/osm.ts
    teile = [
        " ".join(t for t in (strasse, nummer) if t),
        " ".join(t for t in (plz, ort) if t),
    ]
    return ", ".join(t for t in teile if t)


def instagram_link(wert: str) -> str:
    # gleiches Format wie buildInstagram in lib/osm.ts
    if not wert:
        return ""
    if wert.startswith("http://") or wert.startswith("https://"):
        return wert
    return f"https://instagram.com/{wert.lstrip('@')}"


def webseite_link(wert: str) -> str:
    # "www.beispiel.at" -> "https://www.beispiel.at", sonst klickt der Link
    # relativ auf Tappy. Bei mehreren Angaben (mit ";" oder Leerzeichen
    # getrennt) zählt die erste vollständige Adresse.
    kandidaten = [t for t in wert.replace(";", " ").split() if t not in ("http://", "https://")]
    if not kandidaten:
        return ""
    erste = kandidaten[0]
    if erste.startswith(("http://", "https://")):
        return erste
    return f"https://{erste}"


def leer_zeile(**werte) -> dict:
    zeile = {s: "" for s in SPALTEN}
    zeile.update(werte)
    return zeile


def lies_deutschland(datei, land: str):
    for z in csv.DictReader(datei, delimiter=";"):
        typ, nummer = z["OSM-Link"].rstrip("/").split("/")[-2:]
        yield leer_zeile(
            osm_id=osm_id_aus(typ, nummer),
            name=z["Name"].strip(),
            kneipentyp=KATEGORIE_ZU_TYP[z["Kategorie"]],
            adresse=adresse(z["Straße"], z["Hausnummer"], z["PLZ"], z["Ort"]),
            gebiet=z["Gebiet"],
            lat=float(z["Latitude"]),
            lng=float(z["Longitude"]),
            land=land,
        )


def lies_turbo(datei, land: str):
    leser = csv.reader(datei, delimiter=";")
    kopf = next(leser)
    if kopf not in (TURBO_KOPF, TURBO_KOPF + ["ISO3166-1"]):
        raise SystemExit(f"Unerwartete Spalten: {kopf}")
    repariert = 0
    aktuelles_land = land
    laender = {}
    for felder in leser:
        if not felder:
            continue
        ueberzaehlig = len(felder) - len(kopf)
        if ueberzaehlig > 0:
            ende = OEFFNUNGSZEITEN_INDEX + ueberzaehlig + 1
            felder = (
                felder[:OEFFNUNGSZEITEN_INDEX]
                + [";".join(felder[OEFFNUNGSZEITEN_INDEX:ende])]
                + felder[ende:]
            )
            repariert += 1
        if len(felder) != len(kopf):
            raise SystemExit(f"Zeile nicht lesbar: {felder}")
        # Zeilenumbrüche in Feldern (kommen in OSM vereinzelt vor) glätten
        z = dict(zip(kopf, (" ".join(f.split()) for f in felder)))
        if ueberzaehlig > 0 and "http" in z["opening_hours"]:
            # Das Semikolon stand nicht in den Öffnungszeiten, sondern in der
            # Webseite (OSM erlaubt mehrere, mit ";" getrennt): Links wieder
            # herauslösen, der erste wird die Webseite
            teile = [t.strip() for t in z["opening_hours"].split(";")]
            links = [t for t in teile if t.startswith(("http://", "https://", "www."))]
            z["opening_hours"] = "; ".join(t for t in teile if t and t not in links)
            if not z["website"]:
                z["website"] = links[0]
        if z["@type"] == "area":
            # Länder-Zeile aus dem Mehr-Länder-Export
            aktuelles_land = (z.get("ISO3166-1") or land).upper()
            continue
        if z["amenity"] not in AMENITY_ZU_TYP or not z["@lat"]:
            continue
        laender[aktuelles_land] = laender.get(aktuelles_land, 0) + 1
        yield leer_zeile(
            osm_id=osm_id_aus(z["@type"], z["@id"]),
            name=z["name"],
            kneipentyp=AMENITY_ZU_TYP[z["amenity"]],
            adresse=adresse(
                z["addr:street"], z["addr:housenumber"], z["addr:postcode"], z["addr:city"]
            ),
            gebiet=z["addr:city"],
            lat=float(z["@lat"]),
            lng=float(z["@lon"]),
            land=aktuelles_land,
            oeffnungszeiten=z["opening_hours"],
            webseite=webseite_link(z["website"]),
            instagram=instagram_link(z["contact:instagram"]),
            name_de=z["name:de"],
            name_en=z["name:en"],
        )
    if repariert:
        print(f"  {repariert} Zeilen mit ungeschützten Semikolons repariert")
    print("  Länder:", ", ".join(f"{l} {n}" for l, n in sorted(laender.items())))


# Raster für die Nachbarsuche beim Übernehmen von "gebiet" (ca. 11 km)
GEBIET_RASTER = 0.1


def gebiet_uebernehmen(zeilen: list, alt_datei: str) -> None:
    with open(alt_datei, encoding="utf-8") as f:
        alt = list(csv.DictReader(f))
    nach_id = {z["osm_id"]: z["gebiet"] for z in alt}
    raster: dict = {}
    for z in alt:
        schluessel = (round(float(z["lat"]) / GEBIET_RASTER), round(float(z["lng"]) / GEBIET_RASTER))
        raster.setdefault(schluessel, []).append(z)
    gleich = geschaetzt = ohne = 0
    for z in zeilen:
        if z["osm_id"] in nach_id:
            z["gebiet"] = nach_id[z["osm_id"]]
            gleich += 1
            continue
        lat, lng = float(z["lat"]), float(z["lng"])
        zl, zg = round(lat / GEBIET_RASTER), round(lng / GEBIET_RASTER)
        nachbarn = [
            n
            for dl in (-1, 0, 1)
            for dg in (-1, 0, 1)
            for n in raster.get((zl + dl, zg + dg), [])
        ]
        if not nachbarn:
            # abgelegene Kneipe: im ganzen alten Bestand suchen
            nachbarn = alt
        if nachbarn:
            naechster = min(
                nachbarn, key=lambda n: (float(n["lat"]) - lat) ** 2 + (float(n["lng"]) - lng) ** 2
            )
            # nur das Bundesland, nicht den Landkreis des Nachbarn
            z["gebiet"] = naechster["gebiet"].split(" / ")[0]
            geschaetzt += 1
        else:
            ohne += 1
    print(f"  Gebiet: {gleich} übernommen, {geschaetzt} vom Nachbarn, {ohne} ohne")


def main(argumente: list[str]) -> None:
    land = "DE"
    gebiet_aus = None
    while argumente[:1] in (["--land"], ["--gebiet-aus"]):
        if argumente[0] == "--land":
            land = argumente[1].upper()
        else:
            gebiet_aus = argumente[1]
        argumente = argumente[2:]
    ziel, quellen = argumente[0], argumente[1:]

    gesehen: set[str] = set()
    zeilen = []
    for quelle in quellen:
        with open(quelle, encoding="utf-8-sig", newline="") as f:
            erste = f.readline()
            f.seek(0)
            leser = lies_turbo if erste.startswith("@type") else lies_deutschland
            for z in leser(f, land):
                if not z["name"] or z["osm_id"] in gesehen:
                    continue
                gesehen.add(z["osm_id"])
                zeilen.append(z)
    if gebiet_aus:
        gebiet_uebernehmen(zeilen, gebiet_aus)
    with open(ziel, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=SPALTEN)
        w.writeheader()
        w.writerows(zeilen)
    print(f"{len(zeilen)} Kneipen nach {ziel} geschrieben.")


if __name__ == "__main__":
    main(sys.argv[1:])
