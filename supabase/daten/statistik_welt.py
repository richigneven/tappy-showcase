"""Berechnet die internationale Statistik (Seite /statistik) aus allen
Import-Dateien supabase/daten/osm_kneipen*.csv und schreibt sie nach
lib/statistik/welt.json.

Aufruf (aus dem Projektordner):
    python3 supabase/daten/statistik_welt.py

Für jeden Bereich - Welt, jeder Kontinent, jedes Land - eine schlanke
Statistik: Anzahl, Typ-Mix, Anteil mit Öffnungszeiten/Webseite,
Top-Städte, dichteste Quadratkilometer, häufigste Namen, Extrempunkte.
Für Welt und Kontinente zusätzlich das Länder-Ranking (absolut und je
100.000 Einwohner). Deutschland hat zusätzlich seine ausführliche Seite
(statistik_berechnen.py -> deutschland.json).

Nach jedem neuen OSM-Import erneut ausführen und das JSON mitcommitten.
"""
import collections
import csv
import glob
import json
import math
import os
import re
from datetime import date

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, "..", "..", "lib", "statistik", "welt.json")

TYPEN = ["pub", "bar", "biergarten", "club"]

# Kontinent je Ländercode. Neue Länder hier ergänzen (sonst bricht das
# Skript ab, damit nichts unbemerkt fehlt).
KONTINENT = {
    **{c: "europa" for c in (
        "DE AT GB IE ES IT PT MT AD SM VA FR BE NL CH LU MC LI GR CY DK SE NO "
        "FI IS CZ HU PL SK HR SI BA RS ME MK AL XK BG RO MD UA BY LT LV EE"
    ).split()},
    **{c: "suedamerika" for c in "BR AR CO EC CL PE BO VE UY PY GY SR FK".split()},
    **{c: "nordamerika" for c in (
        "US CA MX GT BZ SV HN NI CR PA CU JM HT DO BS BB TT AG DM GD KN LC VC"
    ).split()},
    **{c: "asien" for c in "LK ID TH SG VN KH LA PH MY JP KR".split()},
    **{c: "afrika" for c in "MA ZA KE TZ EG TN".split()},
    **{c: "ozeanien" for c in "AU NZ".split()},
}

# Einwohner in Millionen, gerundet (Stand etwa 2023) - nur für "Kneipen je
# 100.000 Einwohner". Unter EINWOHNER_MIN_MIO kein Wert im Ranking
# (Kleinststaaten mit Mini-Nenner verzerren sonst die Liste).
EINWOHNER_MIO = {
    "DE": 84.5, "AT": 9.1, "GB": 68.3, "IE": 5.3, "ES": 48.6, "IT": 59.0,
    "PT": 10.5, "MT": 0.54, "AD": 0.08, "SM": 0.034, "VA": 0.001, "FR": 68.2,
    "BE": 11.8, "NL": 17.9, "CH": 8.9, "LU": 0.67, "MC": 0.039, "LI": 0.04,
    "GR": 10.4, "CY": 1.3, "DK": 5.9, "SE": 10.5, "NO": 5.5, "FI": 5.6,
    "IS": 0.39, "CZ": 10.9, "HU": 9.6, "PL": 36.7, "SK": 5.4, "HR": 3.9,
    "SI": 2.1, "BA": 3.2, "RS": 6.6, "ME": 0.62, "MK": 1.8, "AL": 2.8,
    "XK": 1.6, "BG": 6.4, "RO": 19.0, "MD": 2.5, "UA": 37.0, "BY": 9.2,
    "LT": 2.9, "LV": 1.9, "EE": 1.4,
    "BR": 216.0, "AR": 46.0, "CO": 52.0, "EC": 18.0, "CL": 19.6, "PE": 34.0,
    "BO": 12.4, "VE": 28.0, "UY": 3.4, "PY": 6.9, "GY": 0.81, "SR": 0.62,
    "FK": 0.004,
    "US": 335.0, "CA": 40.0, "MX": 129.0, "GT": 18.0, "BZ": 0.41, "SV": 6.3,
    "HN": 10.4, "NI": 6.9, "CR": 5.2, "PA": 4.5, "CU": 11.0, "JM": 2.8,
    "HT": 11.7, "DO": 11.3, "BS": 0.41, "BB": 0.28, "TT": 1.5, "AG": 0.094,
    "DM": 0.073, "GD": 0.13, "KN": 0.048, "LC": 0.18, "VC": 0.1,
    "LK": 22.0, "ID": 278.0, "TH": 71.8, "MA": 37.8, "AU": 26.6, "NZ": 5.2,
    "SG": 5.9, "VN": 99.0, "KH": 16.9, "LA": 7.6, "PH": 117.0, "MY": 34.3,
    "JP": 124.5, "KR": 51.7, "ZA": 60.4, "KE": 55.1, "TZ": 67.4, "EG": 112.7,
    "TN": 12.4,
}

# Nur teilweise exportierte Länder: kein Wert "pro Einwohner" (wäre viel zu
# niedrig), die Statistikseite zeigt einen Hinweis (dict.statistik.unvollstaendig).
# USA: bisher nur Kalifornien, Washington, Florida, New York (+ Rechteck
# drumherum) und Boston (04.11.2026).
UNVOLLSTAENDIG = {"US"}

# Regionen innerhalb eines Landes mit eigener Statistik (bereich "US-CA").
# USA: Bundesstaat per Punkt-in-Fläche aus us_bundesstaaten.json (Grenzen aus
# dem npm-Paket us-atlas 3.0.1, ISC, Daten US Census; auf 0,001° gerundet).
# Regionen mit weniger Kneipen bekommen keine eigene Seite.
REGION_MIN_KNEIPEN = 20
# Nur ganz exportierte Bundesstaaten bekommen eine eigene Seite - die
# Nachbarn (NJ, PA, CT, VT, MA, NH) sind nur über das Rechteck um New York
# bzw. Boston angeschnitten. Neue Bundesstaaten nach dem Export hier ergänzen.
US_STAATEN_VOLLSTAENDIG = {"CA", "FL", "NY", "WA"}


def lade_us_bundesstaaten():
    with open(os.path.join(HIER, "us_bundesstaaten.json"), encoding="utf-8") as f:
        staaten = json.load(f)
    for s in staaten:
        s["kasten"] = [
            (min(x for x, _ in r), max(x for x, _ in r), min(y for _, y in r), max(y for _, y in r))
            for r in s["ringe"]
        ]
    return staaten


def im_ring(lng, lat, ring):
    """Punkt-in-Polygon (Strahl-Verfahren)."""
    drin = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if (yi > lat) != (yj > lat) and lng < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            drin = not drin
        j = i
    return drin


def us_bundesstaat(k, staaten):
    for s in staaten:
        for ring, (x0, x1, y0, y1) in zip(s["ringe"], s["kasten"]):
            if x0 <= k["lng"] <= x1 and y0 <= k["lat"] <= y1 and im_ring(k["lng"], k["lat"], ring):
                return s["code"]
    return None
EINWOHNER_MIN_MIO = 0.3

# Grober Umriss je Kontinent (lat_min, lat_max, lng_min, lng_max). Für die
# Kontinent-Statistik zählen nur Kneipen, die auch geografisch dort liegen -
# sonst landen z. B. Frankreichs Überseegebiete (Neukaledonien, Réunion)
# als "östlichste Kneipe Europas" im Pazifik. Für Land und Welt zählen sie.
KONTINENT_UMRISS = {
    "europa": (27, 82, -32, 70),
    "suedamerika": (-57, 14, -110, -30),
    "nordamerika": (5, 84, -180, -50),
    "asien": (-11, 82, 25, 180),
    "afrika": (-35, 38, -26, 60),
    "ozeanien": (-53, 0, 110, 180),
}

RASTER_LAT = 0.009
RASTER_LNG = 0.0135
HOTSPOT_RADIUS_M = math.sqrt(1_000_000 / math.pi)  # Kreis mit 1 km²
ORT_NACHBAR_MAX_M = 1500
KEINE_NAMEN = {"biergarten", "sportsbar", "bar", "kneipe", "pub", "club", "disco",
               "cocktailbar", "nightclub", "boteco", "cantina", "bar e restaurante"}

TOP_STAEDTE = 10
TOP_HOTSPOTS = 5
TOP_NAMEN = 10


def distanz_m(lat1, lng1, lat2, lng2):
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def ort_aus(k):
    """Stadt einer Kneipe. In Deutschland steht in "gebiet" das
    Bundesland, die Stadt dann in der Adresse ("…, 12345 Ort"); sonst steht
    die Stadt (addr:city) in "gebiet"."""
    if k["land"] == "DE":
        m = re.search(r"\d{5} (.+)$", k["adresse"])
        return m.group(1) if m else None
    return k["gebiet"] or None


def raster_von(k):
    return (round(k["lat"] / RASTER_LAT), round(k["lng"] / RASTER_LNG))


def nachbarn(raster, k, ring=1):
    zl, zg = raster_von(k)
    for dl in range(-ring, ring + 1):
        for dg in range(-ring, ring + 1):
            yield from raster.get((zl + dl, zg + dg), [])


def main():
    kneipen = []
    for datei in sorted(glob.glob(os.path.join(HIER, "osm_kneipen*.csv"))):
        with open(datei, encoding="utf-8") as f:
            for k in csv.DictReader(f):
                k["lat"], k["lng"] = float(k["lat"]), float(k["lng"])
                k["land"] = k.get("land") or "DE"
                kneipen.append(k)
    # doppelte IDs (falls eine Datei zweimal vorkommt) nur einmal zählen
    kneipen = list({k["osm_id"]: k for k in kneipen}.values())
    unbekannt = {k["land"] for k in kneipen} - KONTINENT.keys()
    if unbekannt:
        raise SystemExit(f"Kontinent fehlt für: {sorted(unbekannt)} - in KONTINENT ergänzen")

    raster = collections.defaultdict(list)
    for k in kneipen:
        raster[raster_von(k)].append(k)

    # Ort bestimmen, fehlende vom nächsten Nachbarn mit Ort übernehmen
    for k in kneipen:
        k["ort"] = ort_aus(k)
    for k in kneipen:
        if k["ort"]:
            continue
        beste, beste_d = None, ORT_NACHBAR_MAX_M
        for n in nachbarn(raster, k, ring=2):
            if n["ort"] and n["land"] == k["land"]:
                d = distanz_m(k["lat"], k["lng"], n["lat"], n["lng"])
                if d < beste_d:
                    beste, beste_d = n, d
        if beste:
            k["ort_geschaetzt"] = beste["ort"]
    for k in kneipen:
        k["ort"] = k["ort"] or k.pop("ort_geschaetzt", None)

    # Dichte: Kneipen im Kreis von 1 km² um jede Kneipe
    for k in kneipen:
        k["dichte"] = sum(
            1 for n in nachbarn(raster, k)
            if distanz_m(k["lat"], k["lng"], n["lat"], n["lng"]) <= HOTSPOT_RADIUS_M
        )

    def bereich_statistik(liste, mit_land_ranking):
        gesamt = len(liste)
        typen = collections.Counter(k["kneipentyp"] for k in liste)
        orte = collections.Counter((k["ort"], k["land"]) for k in liste if k["ort"])
        staedte = []
        for (ort, land), anzahl in orte.most_common(TOP_STAEDTE):
            dichtester = max(
                (k for k in liste if k["ort"] == ort and k["land"] == land),
                key=lambda k: k["dichte"],
            )
            staedte.append({"name": ort, "land": land, "anzahl": anzahl,
                            "lat": round(dichtester["lat"], 5), "lng": round(dichtester["lng"], 5)})
        hotspots, belegt = [], set()
        for k in sorted(liste, key=lambda k: -k["dichte"]):
            if (k["ort"], k["land"]) in belegt:
                continue
            belegt.add((k["ort"], k["land"]))
            hotspots.append({"ort": k["ort"], "land": k["land"], "anzahl": k["dichte"],
                             "lat": round(k["lat"], 5), "lng": round(k["lng"], 5)})
            if len(hotspots) == TOP_HOTSPOTS:
                break
        # "The Red Lion" und "Red Lion" zusammenzählen; angezeigt wird die
        # häufigste Schreibweise
        namen = collections.Counter()
        schreibweisen = collections.defaultdict(collections.Counter)
        for k in liste:
            if k["name"].lower() in KEINE_NAMEN:
                continue
            schluessel = re.sub(r"^the\s+", "", k["name"].lower())
            namen[schluessel] += 1
            schreibweisen[schluessel][k["name"]] += 1

        def punkt(k):
            return {"name": k["name"], "ort": k["ort"], "land": k["land"],
                    "lat": k["lat"], "lng": k["lng"], "osmId": k["osm_id"]}

        ergebnis = {
            "gesamt": gesamt,
            "typen": {t: typen.get(t, 0) for t in TYPEN},
            "anteilOeffnungszeiten": round(sum(1 for k in liste if k.get("oeffnungszeiten")) / gesamt, 3),
            "anteilWebseite": round(sum(1 for k in liste if k.get("webseite")) / gesamt, 3),
            "staedte": staedte,
            "hotspots": hotspots,
            "namen": [
                {"name": schreibweisen[n].most_common(1)[0][0], "anzahl": c}
                for n, c in namen.most_common(TOP_NAMEN)
            ],
            "extreme": {
                "nord": punkt(max(liste, key=lambda k: k["lat"])),
                "sued": punkt(min(liste, key=lambda k: k["lat"])),
                "ost": punkt(max(liste, key=lambda k: k["lng"])),
                "west": punkt(min(liste, key=lambda k: k["lng"])),
            },
        }
        if mit_land_ranking:
            je_land = collections.defaultdict(list)
            for k in liste:
                je_land[k["land"]].append(k)
            laender = []
            for land, kn in je_land.items():
                mio = EINWOHNER_MIO.get(land)
                t = collections.Counter(k["kneipentyp"] for k in kn)
                laender.append({
                    "code": land,
                    "anzahl": len(kn),
                    "proHunderttausend": round(len(kn) / (mio * 10), 1)
                    if mio and mio >= EINWOHNER_MIN_MIO and land not in UNVOLLSTAENDIG
                    else None,
                    "typen": {x: t.get(x, 0) for x in TYPEN},
                })
            laender.sort(key=lambda l: -l["anzahl"])
            ergebnis["laender"] = laender
        return ergebnis

    bereiche = {"welt": bereich_statistik(kneipen, True)}
    def im_umriss(k, kontinent):
        lat_min, lat_max, lng_min, lng_max = KONTINENT_UMRISS[kontinent]
        return lat_min <= k["lat"] <= lat_max and lng_min <= k["lng"] <= lng_max

    for kontinent in sorted(set(KONTINENT[k["land"]] for k in kneipen)):
        bereiche[kontinent] = bereich_statistik(
            [k for k in kneipen if KONTINENT[k["land"]] == kontinent and im_umriss(k, kontinent)],
            True,
        )
    for land in sorted({k["land"] for k in kneipen}):
        bereiche[land] = bereich_statistik([k for k in kneipen if k["land"] == land], False)

    # Regionen: US-Bundesstaaten
    regionen = {}
    us = [k for k in kneipen if k["land"] == "US"]
    if us:
        staaten = lade_us_bundesstaaten()
        namen = {s["code"]: s["name"] for s in staaten}
        je_staat = collections.defaultdict(list)
        ohne = 0
        for k in us:
            code = us_bundesstaat(k, staaten)
            if code:
                je_staat[code].append(k)
            else:
                ohne += 1
        print(f"  USA: {len(us) - ohne} Kneipen einem Bundesstaat zugeordnet, {ohne} ohne (Küste/Wasser)")
        for code, kn in sorted(je_staat.items()):
            if len(kn) < REGION_MIN_KNEIPEN or code not in US_STAATEN_VOLLSTAENDIG:
                continue
            schluessel = f"US-{code}"
            regionen[schluessel] = {"land": "US", "name": namen[code]}
            bereiche[schluessel] = bereich_statistik(kn, False)

    ergebnis = {
        "stand": date.today().isoformat(),
        "kontinente": sorted(set(KONTINENT[k["land"]] for k in kneipen)),
        "laender": {land: KONTINENT[land] for land in sorted({k["land"] for k in kneipen})},
        "unvollstaendig": sorted(UNVOLLSTAENDIG & {k["land"] for k in kneipen}),
        "regionen": regionen,
        "bereiche": bereiche,
    }
    os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
    with open(ZIEL, "w", encoding="utf-8") as f:
        json.dump(ergebnis, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"Welt-Statistik: {len(kneipen)} Kneipen, {len(bereiche)} Bereiche "
          f"-> {os.path.normpath(ZIEL)} ({os.path.getsize(ZIEL) // 1024} KB)")
    schreibe_tresengefluester(kneipen)


# ---------------------------------------------------------------------------
# Tresengeflüster: Kuriositäten und Fun Facts (versteckte Seite
# /statistik/tresengefluester). Jeder Fakt: id (Text in
# dict.tresengefluester.fakten.<id>, Platzhalter {…} = Schlüssel aus
# "werte") und optional "karte" (Namens-Hervorhebung auf der Karte).
ZIEL_KURIOS = os.path.join(HIER, "..", "..", "lib", "statistik", "tresengefluester.json")
# Namen, die nur eine Gattung sind - für "häufigster Name" überspringen
GATTUNGEN = {"bar", "pub", "the pub", "the bar", "biergarten", "sportsbar", "sports bar",
             "kneipe", "beach bar", "pool bar", "tiki bar", "sky bar", "irish pub",
             "cocktail bar", "lounge bar", "karaoke", "hospoda", "pivnice", "boteco",
             "bar restaurante", "bar-restaurant", "café", "cafe", "club", "disco"}


def tresengefluester(kneipen):
    fakten = []
    name = lambda k: k["name"].strip()
    klein = lambda k: name(k).lower()
    je_land = collections.defaultdict(list)
    for k in kneipen:
        je_land[k["land"]].append(k)

    def top_namen(land, n=3, ohne_gattung=True):
        c = collections.Counter(name(k) for k in je_land.get(land, []))
        return [(x, m) for x, m in c.most_common(50)
                if not (ohne_gattung and x.lower() in GATTUNGEN)][:n]

    def fakt(id, werte, karte=None):
        fakten.append({"id": id, "werte": werte, "karte": karte})

    # Unser Motto
    hahn = [k for k in kneipen if klein(k) == "goldener hahn"]
    if hahn:
        fakt("goldenerHahn", {"n": len(hahn)}, {"name": name(hahn[0])})

    # Lieblingsnamen
    gb = top_namen("GB")
    if len(gb) == 3:
        fakt("grossbritannien", {"name1": gb[0][0], "n1": gb[0][1], "name2": gb[1][0],
                                 "n2": gb[1][1], "name3": gb[2][0], "n3": gb[2][1]},
             {"name": gb[0][0], "land": "GB"})
    de = top_namen("DE", 1)
    if de:
        fakt("deutschland", {"name": de[0][0], "n": de[0][1]}, {"name": de[0][0], "land": "DE"})
    it, fr = top_namen("IT", 2), top_namen("FR", 1)
    if len(it) == 2 and fr:
        fakt("italienFrankreich", {"it1": it[0][0], "nIt1": it[0][1], "it2": it[1][0],
                                   "nIt2": it[1][1], "fr": fr[0][0], "nFr": fr[0][1]},
             {"name": it[0][0], "land": "IT"})
    au = top_namen("AU", 3)
    if len(au) == 3:
        fakt("australien", {"name1": au[0][0], "name2": au[1][0], "name3": au[2][0]},
             {"name": au[0][0], "land": "AU"})
    jp = top_namen("JP", 1)
    if jp:
        fakt("japan", {"name": jp[0][0], "n": jp[0][1]}, {"name": jp[0][0], "land": "JP"})

    # Weltenbummler-Name: in den meisten Ländern
    laender_je_name = collections.defaultdict(set)
    schreibung = {}
    for k in kneipen:
        laender_je_name[klein(k)].add(k["land"])
        schreibung.setdefault(klein(k), name(k))
    weit = sorted(((len(v), x) for x, v in laender_je_name.items() if x not in GATTUNGEN),
                  reverse=True)[:3]
    if len(weit) == 3:
        fakt("weltenbummler", {"name1": schreibung[weit[0][1]], "n1": weit[0][0],
                               "name2": schreibung[weit[1][1]], "n2": weit[1][0],
                               "name3": schreibung[weit[2][1]], "n3": weit[2][0]},
             {"name": schreibung[weit[0][1]]})

    # Namenlose und Einsilbige
    fakt("einfachBar", {"n": sum(1 for k in kneipen if klein(k) == "bar"),
                        "noName": sum(1 for k in kneipen if "no name" in klein(k))})
    ein = [k for k in kneipen if len(name(k)) == 1]
    frage = next((k for k in ein if name(k) == "?"), None)
    if frage:
        fakt("einZeichen", {"n": len(ein), "land": frage["land"]},
             {"name": "?", "land": frage["land"]})

    # Längster Name im deutschsprachigen Raum
    dach = [k for k in kneipen if k["land"] in ("DE", "AT", "CH")]
    if dach:
        lang = max(dach, key=lambda k: len(name(k)))
        fakt("laengster", {"name": name(lang), "zeichen": len(name(lang))},
             {"name": name(lang), "land": lang["land"]})

    # Himmel, Hölle und Durst - echte Namen
    muster = re.compile(r"zum durstigen|letzte runde|himmel ?& ?hölle|bierhölle|lusthölle|"
                        r"toilet bar|zur letzten minute|hangover pub", re.I)
    lustig = sorted({name(k) for k in kneipen if muster.search(name(k))})[:7]
    if lustig:
        fakt("lustigeNamen", {"namen": " · ".join(lustig)})

    # Irish Pubs
    irish = [k for k in kneipen if "irish" in klein(k)]
    c = collections.Counter(k["land"] for k in irish)
    if irish:
        top = [l for l, _ in c.most_common(2)]
        fakt("irish", {"n": len(irish), "laender": len(c), "land1": top[0],
                       "n1": c[top[0]], "nIE": c.get("IE", 0)})

    # Typ-Rekorde (Länder mit mindestens 300 Kneipen)
    def anteil_rekord(typ):
        werte = []
        for land, kn in je_land.items():
            if len(kn) >= 300:
                werte.append((sum(1 for k in kn if k["kneipentyp"] == typ) / len(kn), land))
        werte.sort(reverse=True)
        return werte
    pub = anteil_rekord("pub")
    if len(pub) >= 3:
        fakt("pubAnteil", {"land1": pub[0][1], "p1": round(pub[0][0] * 100),
                           "land2": pub[1][1], "p2": round(pub[1][0] * 100),
                           "land3": pub[2][1], "p3": round(pub[2][0] * 100)})
    club = anteil_rekord("club")
    if club:
        fakt("clubAnteil", {"land": club[0][1], "p": round(club[0][0] * 100)})

    bg = [k for k in kneipen if k["kneipentyp"] == "biergarten" and k["land"] not in ("DE", "AT", "CH")]
    if bg:
        c = collections.Counter(k["land"] for k in bg)
        fakt("biergartenWelt", {"n": len(bg), "laender": len(c), "land1": c.most_common(1)[0][0],
                                "n1": c.most_common(1)[0][1]})

    # Öffnungszeiten
    rund = [k for k in kneipen if (k.get("oeffnungszeiten") or "").strip() == "24/7"]
    if rund:
        c = collections.Counter(k["land"] for k in rund)
        fakt("rundUmDieUhr", {"n": len(rund), "land1": c.most_common(1)[0][0]})
    frueh = [k for k in kneipen
             if re.search(r"\b0[0-5]:\d\d-", k.get("oeffnungszeiten") or "")
             and "00:00-" not in (k.get("oeffnungszeiten") or "")]
    if frueh:
        fakt("fruehaufsteher", {"n": len(frueh)})

    # Ganz oben, ganz unten
    nord = max(kneipen, key=lambda k: k["lat"])
    sued = min(kneipen, key=lambda k: k["lat"])
    fakt("nordSued", {"nord": name(nord), "nordLand": nord["land"],
                      "sued": name(sued), "suedLand": sued["land"]})

    return {"stand": date.today().isoformat(), "gesamt": len(kneipen), "fakten": fakten}


def land_ort(k):
    teile = [t.strip() for t in (k.get("adresse") or "").split(",") if t.strip()]
    return teile[-1] if teile else ""


def schreibe_tresengefluester(kneipen):
    daten = tresengefluester(kneipen)
    with open(ZIEL_KURIOS, "w", encoding="utf-8") as f:
        json.dump(daten, f, ensure_ascii=False, indent=1)
    print(f"Tresengeflüster: {len(daten['fakten'])} Fakten -> {os.path.normpath(ZIEL_KURIOS)}")


if __name__ == "__main__":
    main()
