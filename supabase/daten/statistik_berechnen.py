"""Berechnet die Deutschland-Statistik (Seite /statistik) aus der
Import-Datei der OSM-Kneipen und schreibt sie als JSON nach
lib/statistik/deutschland.json.

Aufruf (aus dem Projektordner):
    python3 supabase/daten/statistik_berechnen.py

Die Zahlen ändern sich nur, wenn neue OSM-Exporte importiert werden - dann
das Skript erneut ausführen und das JSON mit committen. Auf der Seite wird
nichts davon live aus Supabase gerechnet (lädt sofort, keine Datenbanklast).
"""
import collections
import csv
import json
import math
import os
import re
from datetime import date

HIER = os.path.dirname(os.path.abspath(__file__))
QUELLE = os.path.join(HIER, "osm_kneipen.csv")
ZIEL = os.path.join(HIER, "..", "..", "lib", "statistik", "deutschland.json")

# Einwohner je Bundesland in Millionen, gerundet (Destatis, Stand 31.12.2023).
# Für "Kneipen pro 100.000 Einwohner".
EINWOHNER_MIO = {
    "Baden-Württemberg": 11.28,
    "Bayern": 13.37,
    "Berlin": 3.76,
    "Brandenburg": 2.57,
    "Bremen": 0.68,
    "Hamburg": 1.89,
    "Hessen": 6.39,
    "Mecklenburg-Vorpommern": 1.63,
    "Niedersachsen": 8.14,
    "Nordrhein-Westfalen": 18.14,
    "Rheinland-Pfalz": 4.16,
    "Saarland": 0.99,
    "Sachsen": 4.09,
    "Sachsen-Anhalt": 2.17,
    "Schleswig-Holstein": 2.95,
    "Thüringen": 2.11,
}

TYPEN = ["pub", "bar", "biergarten", "club"]

# Raster für "dichtester Quadratkilometer": 0,009° Breite ≈ 1 km,
# 0,0135° Länge ≈ 0,9 km in Mitteleuropa
RASTER_LAT = 0.009
RASTER_LNG = 0.0135
# Ort für Einträge ohne Adresse: vom nächsten Nachbarn mit Adresse in
# höchstens diesem Abstand übernehmen
ORT_NACHBAR_MAX_M = 1500
# "Dichtester Quadratkilometer": Kreis mit 1 km² Fläche um jede Kneipe
HOTSPOT_RADIUS_M = math.sqrt(1_000_000 / math.pi)  # ca. 564 m
# Reine Typ-Wörter sind keine echten Namen - nicht in die Namens-Hitliste
KEINE_NAMEN = {"biergarten", "sportsbar", "bar", "kneipe", "pub", "club", "disco", "cocktailbar"}
# Kneipen derselben Straße zählen nur zusammen, wenn sie so nah beieinander
# liegen (gleichnamige Straßen in verschiedenen Stadtteilen trennen)
MEILE_MAX_M = 800


def distanz_m(lat1, lng1, lat2, lng2):
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def zerlege_adresse(adresse):
    """'Straße 12, 12345 Ort' -> (Straße, Ort); fehlende Teile = None"""
    strasse = ort = None
    for teil in [t.strip() for t in adresse.split(",")]:
        m = re.match(r"^(\d{5}) (.+)$", teil)
        if m:
            ort = m.group(2)
            continue
        m = re.match(r"^(.+?) \d", teil)
        if m:
            strasse = m.group(1)
    return strasse, ort


def main():
    with open(QUELLE, encoding="utf-8") as f:
        # Nur Deutschland - die Datei kann künftig auch andere Länder enthalten
        kneipen = [k for k in csv.DictReader(f) if k.get("land", "DE") in ("", "DE")]
    for k in kneipen:
        k["lat"], k["lng"] = float(k["lat"]), float(k["lng"])
        k["land"] = k["gebiet"].split(" / ")[0]
        k["strasse"], k["ort"] = zerlege_adresse(k["adresse"])
        k["ort_geschaetzt"] = False

    # --- Ort für Einträge ohne Adresse vom nächsten Nachbarn übernehmen ---
    raster = collections.defaultdict(list)
    for k in kneipen:
        if k["ort"]:
            raster[(round(k["lat"] / RASTER_LAT), round(k["lng"] / RASTER_LNG))].append(k)
    for k in kneipen:
        if k["ort"]:
            continue
        zl, zg = round(k["lat"] / RASTER_LAT), round(k["lng"] / RASTER_LNG)
        bester, beste_d = None, ORT_NACHBAR_MAX_M
        for dl in (-2, -1, 0, 1, 2):
            for dg in (-2, -1, 0, 1, 2):
                for n in raster.get((zl + dl, zg + dg), []):
                    d = distanz_m(k["lat"], k["lng"], n["lat"], n["lng"])
                    if d < beste_d:
                        bester, beste_d = n, d
        if bester:
            k["ort"] = bester["ort"]
            k["ort_geschaetzt"] = True

    gesamt = len(kneipen)
    typen = collections.Counter(k["kneipentyp"] for k in kneipen)

    # --- Bundesländer ---
    laender = []
    for land, mio in EINWOHNER_MIO.items():
        im_land = [k for k in kneipen if k["land"] == land]
        t = collections.Counter(k["kneipentyp"] for k in im_land)
        laender.append({
            "name": land,
            "anzahl": len(im_land),
            "einwohnerMio": mio,
            "proHunderttausend": round(len(im_land) / (mio * 10), 1),
            "typen": {typ: t.get(typ, 0) for typ in TYPEN},
        })
    unbekannte = {k["land"] for k in kneipen} - set(EINWOHNER_MIO)
    if unbekannte:
        raise SystemExit(f"Unbekannte Bundesländer in der CSV: {unbekannte}")

    # --- Städte (inkl. geschätztem Ort) ---
    orte = collections.Counter(k["ort"] for k in kneipen if k["ort"])
    staedte = [{"name": o, "anzahl": n} for o, n in orte.most_common(15)]
    mit_ort = sum(1 for k in kneipen if k["ort"])

    # --- Kneipenmeilen: Straße + Ort, räumlich zusammenhängend ---
    gruppen = collections.defaultdict(list)
    for k in kneipen:
        if k["strasse"] and k["ort"] and not k["ort_geschaetzt"]:
            gruppen[(k["strasse"], k["ort"])].append(k)
    meilen = []
    for (strasse, ort), liste in gruppen.items():
        if len(liste) < 5:
            continue
        # größte Gruppe, in der alle nah an einem Mittelpunkt-Kandidaten liegen
        gruppe = max(
            (
                [b for b in liste if distanz_m(a["lat"], a["lng"], b["lat"], b["lng"]) <= MEILE_MAX_M]
                for a in liste
            ),
            key=len,
        )
        meilen.append({
            "strasse": strasse,
            "ort": ort,
            "anzahl": len(gruppe),
            # Mitte der Meile - dorthin springt die Karte beim Antippen
            "lat": round(sum(b["lat"] for b in gruppe) / len(gruppe), 5),
            "lng": round(sum(b["lng"] for b in gruppe) / len(gruppe), 5),
        })
    meilen.sort(key=lambda m: (-m["anzahl"], m["strasse"]))
    meilen = meilen[:10]

    # --- Hotspots: dichteste Quadratkilometer ---
    # Für jede Kneipe zählen, wie viele im Kreis von 1 km² um sie liegen
    # (unabhängig von Rastergrenzen); pro Stadt nur der dichteste Fleck.
    zellen = collections.defaultdict(list)
    for k in kneipen:
        zellen[(round(k["lat"] / RASTER_LAT), round(k["lng"] / RASTER_LNG))].append(k)
    kandidaten = []
    for k in kneipen:
        zl, zg = round(k["lat"] / RASTER_LAT), round(k["lng"] / RASTER_LNG)
        umkreis = [
            n
            for dl in (-1, 0, 1)
            for dg in (-1, 0, 1)
            for n in zellen.get((zl + dl, zg + dg), [])
            if distanz_m(k["lat"], k["lng"], n["lat"], n["lng"]) <= HOTSPOT_RADIUS_M
        ]
        kandidaten.append((len(umkreis), k, umkreis))
    kandidaten.sort(key=lambda e: -e[0])
    hotspots = []
    belegte_orte = set()
    for anzahl, k, umkreis in kandidaten:
        ort = collections.Counter(n["ort"] for n in umkreis if n["ort"]).most_common(1)
        ort_name = ort[0][0] if ort else None
        if ort_name in belegte_orte:
            continue
        belegte_orte.add(ort_name)
        strasse = collections.Counter(n["strasse"] for n in umkreis if n["strasse"]).most_common(1)
        hotspots.append({
            "ort": ort_name,
            "strasse": strasse[0][0] if strasse else None,
            "anzahl": anzahl,
            "lat": round(k["lat"], 4),
            "lng": round(k["lng"], 4),
        })
        if len(hotspots) == 5:
            break

    # Für jede Top-Stadt ihr dichtester Fleck - dorthin springt die Karte
    dichte = {id(k): anzahl for anzahl, k, _ in kandidaten}
    for stadt in staedte:
        in_stadt = [k for k in kneipen if k["ort"] == stadt["name"]]
        bester = max(in_stadt, key=lambda k: dichte[id(k)])
        stadt["lat"], stadt["lng"] = round(bester["lat"], 5), round(bester["lng"], 5)

    # --- Namen ---
    namen = collections.Counter(
        " ".join(k["name"].split())
        for k in kneipen
        if " ".join(k["name"].split()).lower() not in KEINE_NAMEN
    )
    zum_zur = sum(1 for k in kneipen if re.match(r"(zum|zur|zu den|zu der) ", k["name"], re.I))
    irisch = sum(
        1
        for k in kneipen
        if re.search(r"\birish\b", k["name"], re.I) or re.search(r"\bO'[A-Z]|\bMc[A-Z]", k["name"])
    )
    laengster = max(kneipen, key=lambda k: len(k["name"]))

    # --- Extrempunkte ---
    def punkt(k):
        return {
            "name": k["name"],
            "ort": k["ort"],
            "lat": k["lat"],
            "lng": k["lng"],
            "osmId": k["osm_id"],
        }

    extreme = {
        "nord": punkt(max(kneipen, key=lambda k: k["lat"])),
        "sued": punkt(min(kneipen, key=lambda k: k["lat"])),
        "ost": punkt(max(kneipen, key=lambda k: k["lng"])),
        "west": punkt(min(kneipen, key=lambda k: k["lng"])),
    }

    ergebnis = {
        "stand": date.today().isoformat(),
        "gesamt": gesamt,
        "typen": {typ: typen.get(typ, 0) for typ in TYPEN},
        "laender": laender,
        "staedte": staedte,
        "anteilMitOrt": round(mit_ort / gesamt, 3),
        "kneipenmeilen": meilen,
        "hotspots": hotspots,
        "namen": {
            "haeufigste": [{"name": n, "anzahl": c} for n, c in namen.most_common(10)],
            "zumZur": zum_zur,
            "irisch": irisch,
            "laengster": laengster["name"],
            "laengsterOrt": laengster["ort"],
        },
        "extreme": extreme,
    }
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    with open(ZIEL, "w", encoding="utf-8") as f:
        json.dump(ergebnis, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"Statistik für {gesamt} Kneipen nach {os.path.normpath(ZIEL)} geschrieben.")


if __name__ == "__main__":
    main()
