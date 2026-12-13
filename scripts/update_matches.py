#!/usr/bin/env python3
"""Refresh the MATCHES data for the ONERS FC website.

Sources
  * 1-SPORTS League (LeagueRepublic)  -> every game involving ONERS FC, tagged with its league
  * Friendly Google Sheet             -> rows with ONERS FC, tagged with the sheet's GAME CATEGORY

Writes data/leaguerepublic.json, data/friendlies.json, data/matches.json and js/matches-data.js.
If a source cannot be read (or returns nothing), the previous copy of that source is kept.
"""
import csv, io, json, os, re, sys, datetime as dt
import requests
from bs4 import BeautifulSoup

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LR = "https://1sportsleague.leaguerepublic.com"
ONERS_TEAM_ID = "296735752"
SHEET_ID = "1w8-NooyYqcJvqdLS83dIRY0si3wT_PY7nfL1B1fu9rU"
SHEET_GIDS = ["0"]          # add more tab ids here if friendlies live on other tabs
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; ONERS-FC-site-updater)"}
MONTHS = {m: i for i, m in enumerate(["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"], 1)}


def path(*p):
    return os.path.join(ROOT, *p)


def load(name):
    try:
        with open(path("data", name), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def save(name, obj):
    with open(path("data", name), "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def is_oners(s):
    """True only for the first team, exactly 'ONERS FC' (not ONERS Academy etc.)."""
    return re.sub(r"\s+", " ", (s or "")).strip().lower() == "oners fc"


# ---------------------------------------------------------------- LeagueRepublic
def parse_matchhub(text):
    """Turn the text of a Match Hub page into match dicts."""
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    try:
        start = max(i for i, l in enumerate(lines) if l == "Away Team")
    except ValueError:
        return []
    L = lines[start + 1:]
    out, j = [], 0
    while j < len(L):
        if not re.fullmatch(r"\d\d/\d\d/\d\d|TBC", L[j]):
            j += 1
            continue
        date = L[j]; k = j + 1
        time = ""
        if k < len(L) and re.fullmatch(r"\d\d:\d\d", L[k]):
            time = L[k]; k += 1
        home = L[k]; k += 1
        score = ""; away = ""; note = ""
        if k < len(L) and re.fullmatch(r"\d+ - \d+", L[k]):
            score = L[k]; k += 1
            if k < len(L) and re.match(r"\(.*\)", L[k]):      # e.g. (Pens 4-3)
                note = L[k].strip("()"); k += 1
            away = L[k]; k += 1
        elif k < len(L) and L[k] == "VS":
            k += 1; away = L[k]; k += 1
        else:
            away = L[k]; k += 1
        comp = L[k] if k < len(L) else ""; k += 1
        stage = venue = ""
        while k < len(L) and (L[k].startswith("@") or L[k].startswith("- ")):
            if L[k].startswith("@"):
                venue = L[k][1:].strip(" -")
            else:
                stage = re.sub(r"^-\s*(CUP:\s*)?", "", L[k])
            k += 1
        hs = as_ = None
        if score:
            hs, as_ = [int(x) for x in score.split(" - ")]
        iso = None
        if date != "TBC":
            d, m, y = date.split("/")
            iso = f"20{y}-{m}-{d}"
        out.append(dict(source="league", competition=comp, stage=stage, date=iso,
                        time=("" if time in ("", "00:00") else time),
                        home=home, away=away, hs=hs, as_=as_, note=note, venue=venue))
        j = k
    return out


# Default competition label for each LeagueRepublic season (used only for NEW matches;
# matches we already know keep their own competition/stage label).
SEASON_COMP = {
    "177772501": "1-SPORTS Sunday League S1 Div 1",
    "200968306": "1-SPORTS Sunday League S2 Div 1",
    "982892040": "1-SPORTS Sunday League S3 Div 1",
    "892533189": "1-SPORTS Sunday League S4 Div 1",
    "499456051": "1-SPORTS Sunday League S5 Div 1",
    "178401855": "1-SPORTS Social 7s League S1 Div 1",
}
DATE_RE = re.compile(r"\d\d/\d\d/\d\d|TBC")


def parse_team_page(text, comp):
    """Parse the 'Results' and 'Upcoming' blocks of a LeagueRepublic team page."""
    lines = [l.strip() for l in text.split("\n") if l.strip()]
    try:
        start = lines.index("Results")
    except ValueError:
        return []
    L = lines[start:]
    for i, l in enumerate(L):
        if l.startswith("Never miss"):
            L = L[:i]; break
    out, j = [], 0
    while j < len(L):
        if not DATE_RE.fullmatch(L[j]):
            j += 1; continue
        date = L[j]; k = j + 1
        time = ""
        if k < len(L) and re.fullmatch(r"\d\d:\d\d", L[k]):
            time = L[k]; k += 1
        if k >= len(L):
            break
        home = L[k]; k += 1
        hs = as_ = None; venue = ""
        if k < len(L) and re.fullmatch(r"\d+ - \d+", L[k]):
            hs, as_ = [int(x) for x in L[k].split(" - ")]; k += 1
            if k < len(L) and L[k].startswith("("):          # e.g. (Pens 4-3)
                k += 1
            away = L[k]; k += 1
        elif k < len(L) and L[k] == "VS":
            away = L[k + 1]; k += 2
            if k < len(L) and not DATE_RE.fullmatch(L[k]) and L[k] not in ("Matches", "Upcoming"):
                venue = "" if L[k] == "-" else L[k]; k += 1
        else:
            j = k; continue
        iso = None
        if date != "TBC":
            d, m, y = date.split("/"); iso = f"20{y}-{m}-{d}"
        out.append(dict(source="league", competition=comp, stage="", date=iso,
                        time=("" if time in ("", "00:00") else time),
                        home=home, away=away, hs=hs, as_=as_, note="", venue=venue))
        j = k
    return out


def merge_league(existing, scraped):
    """Update/insert scraped matches into the existing list (never deletes history)."""
    merged = [dict(m) for m in existing]
    for s_ in scraped:
        hit = None
        for e in merged:                                   # same game, same day
            if e["home"] == s_["home"] and e["away"] == s_["away"] and e["date"] == s_["date"]:
                hit = e; break
        if hit is None:                                    # an unplayed fixture that now has a date/score
            for e in merged:
                if (e["home"] == s_["home"] and e["away"] == s_["away"] and e["competition"] == s_["competition"]
                        and e.get("hs") is None):
                    hit = e; break
        if hit is None:
            merged.append(dict(s_))
        else:
            for key in ("date", "time", "hs", "as_"):
                hit[key] = s_[key]
            if s_["venue"]:
                hit["venue"] = s_["venue"]
    return merged


def fetch_leaguerepublic():
    s = requests.Session(); s.headers.update(HEADERS)
    r = s.get(LR + "/selectCompetition.html", timeout=40); r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    sel = soup.find("select", id="fixtureGroupsPageContent.filterOuterSeasonID")
    seasons = [(o["value"], o.get_text(strip=True)) for o in sel.find_all("option")]
    scraped = []
    for sid, name in seasons:
        resp = s.get(f"{LR}/team/{sid}/{ONERS_TEAM_ID}.html", timeout=40)
        if resp.status_code != 200:
            print(f"  ! season {name}: HTTP {resp.status_code}", file=sys.stderr); continue
        main = BeautifulSoup(resp.text, "html.parser").find("main")
        if not main:
            continue
        got = [m for m in parse_team_page(main.get_text("\n"), SEASON_COMP.get(sid, name))
               if is_oners(m["home"]) or is_oners(m["away"])]
        print(f"  season {name}: {len(got)} matches on team page")
        scraped += got
    if not scraped:
        raise RuntimeError("no ONERS FC matches found on any LeagueRepublic team page")
    return merge_league(load("leaguerepublic.json"), scraped)


# ---------------------------------------------------------------- Google Sheet
def parse_sheet_date(raw, category):
    raw = raw.strip()
    m = re.match(r"(\d{1,2})[-/ ]([A-Za-z]+)\.?(?:[-/ ](\d{2,4}))?$", raw)
    if not m:
        return None
    day, mon = int(m.group(1)), MONTHS.get(m.group(2)[:3].lower())
    year = m.group(3)
    if year:
        year = int(year) + (2000 if int(year) < 100 else 0)
    else:
        y = re.search(r"(20\d\d)", category or "")
        year = int(y.group(1)) if y else None
    if not (mon and year):
        return None
    return f"{year:04d}-{mon:02d}-{day:02d}"


def fetch_friendlies():
    out = []
    for gid in SHEET_GIDS:
        url = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={gid}"
        r = requests.get(url, headers=HEADERS, timeout=40); r.raise_for_status()
        rows = list(csv.reader(io.StringIO(r.content.decode("utf-8"))))
        if not rows:
            continue
        head = [h.strip().lower() for h in rows[0]]
        ix = {n: head.index(n) for n in ["game category", "date", "team a", "score", "team b"]}
        for row in rows[1:]:
            if len(row) <= max(ix.values()):
                continue
            cat, date, a, score, b = (row[ix[n]].strip() for n in ["game category", "date", "team a", "score", "team b"])
            if not (is_oners(a) or is_oners(b)):
                continue
            iso = parse_sheet_date(date, cat)
            if not iso:
                print("  ! skipped friendly (unreadable date):", row[:5], file=sys.stderr)
                continue
            hs = as_ = None
            sm = re.match(r"(\d+)\s*[-–]\s*(\d+)$", score)
            if sm:
                hs, as_ = int(sm.group(1)), int(sm.group(2))
            out.append(dict(source="friendly", competition=cat or "FRIENDLY", stage="", date=iso, time="",
                            home=a, away=b, hs=hs, as_=as_, note="", venue=""))
    return out


# ---------------------------------------------------------------- merge + write
def finish(ms):
    for m in ms:
        m["as"] = m.pop("as_")
    ms.sort(key=lambda m: (m["date"] or "9999-99-99", m["time"], m["home"]))
    for i, m in enumerate(ms, 1):
        m["id"] = i
    return ms


def main():
    updated = {}
    failed = []
    for name, fn in (("leaguerepublic.json", fetch_leaguerepublic), ("friendlies.json", fetch_friendlies)):
        try:
            fresh = fn()
            if not fresh:
                raise RuntimeError("source returned no ONERS FC matches")
            prev = load(name)
            for m in fresh:
                m.pop("id", None)
            save(name, [dict(m, as_=m.get("as_")) for m in fresh])
            updated[name] = len(fresh)
            print(f"{name}: {len(fresh)} matches (was {len(prev)})")
        except Exception as e:
            print(f"{name}: FAILED ({e}); keeping previous data ({len(load(name))} matches)", file=sys.stderr)
            failed.append(name)
    build()
    if failed:
        sys.exit("FAILED sources: " + ", ".join(failed))


def build():
    allm = []
    for name in ("leaguerepublic.json", "friendlies.json"):
        for m in load(name):
            m = dict(m); m["as_"] = m.pop("as_", m.pop("as", None)); allm.append(m)
    ms = finish(allm)
    try:  # keep the old "updated" stamp when nothing changed, so no needless commits/deploys
        prev = json.load(open(path("data", "matches.json"), encoding="utf-8"))
        same = prev.get("matches") == ms
    except Exception:
        prev, same = {}, False
    payload = {"updated": (prev.get("updated") if same else dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).strftime("%Y-%m-%d %H:%M SGT")), "matches": ms}
    with open(path("data", "matches.json"), "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)
    with open(path("js", "matches-data.js"), "w", encoding="utf-8") as f:
        f.write("window.ONERS_MATCHES=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print("built", len(ms), "matches")


if __name__ == "__main__":
    build() if "--build-only" in sys.argv else main()
