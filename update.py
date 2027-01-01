#!/usr/bin/env python3
"""Pull Riftbound prices from TCGCSV (a daily mirror of TCGplayer data), keep a
daily price history, and build the three files the website reads:
  data/latest.json  one entry per card and sealed product, plus sets on the way
  data/text.json    rules text by product number
  data/series.json  every card's daily price, as far back as TCGCSV has one
Raw history lives in data/history/YYYY-MM.json. Days missing from it are filled
once from TCGCSV's archive and never downloaded again, as TCGCSV asks.
Standard library only, plus the 7z program for the archive."""
import glob, html, json, os, re, shutil, subprocess, sys, tempfile, time
import datetime as dt
import urllib.request, urllib.error

BASE = "https://tcgcsv.com/tcgplayer"
HEADERS = {"User-Agent": "riftbound-price-tracker/2.0"}
CATEGORY_MATCH = "riftbound"            # matched against TCGCSV category names
START = "2024-02-08"                    # first day in TCGCSV's archive
EMPTY_RUN = 14       # this many days in a row without prices means Riftbound wasn't listed yet
ARCHIVE = "https://tcgcsv.com/archive/tcgplayer/prices-{}.ppmd.7z"
PACE = 50           # seconds between archive downloads; TCGCSV throttles anything much faster
MINUTES = 330       # longest time one run spends filling in past days
DATA = "data"
HIST = f"{DATA}/history"


def get(url, tries=3):
    err = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:  # TCGCSV returns 404 for empty groups
                return None
            err = e
        except Exception as e:
            err = e
        time.sleep(2 * (i + 1))
    print(f"WARN: gave up on {url}: {err}", file=sys.stderr)
    return None


def save(path, obj):
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(path + ".tmp", path)


# ---------- raw history: one file per month, prices in cents ----------
def load_history():
    """{date: {card id: cents}}; {} marks a day TCGCSV has no data for."""
    days = {}
    for path in sorted(glob.glob(f"{HIST}/*.json")):
        with open(path, encoding="utf-8") as f:
            m = json.load(f)
        for d in m["dates"]:
            days[d] = {}
        for cid, row in m["prices"].items():
            for d, v in zip(m["dates"], row):
                if v is not None:
                    days[d][cid] = v
    return days


def save_month(days, month):
    dates = sorted(d for d in days if d.startswith(month))
    ids = sorted({c for d in dates for c in days[d]})
    save(f"{HIST}/{month}.json", {"dates": dates, "prices": {c: [days[d].get(c) for d in dates] for c in ids}})


def to_cents(results):
    return {f'{r["productId"]}:{r.get("subTypeName") or "Normal"}': round(r["marketPrice"] * 100)
            for r in results if r.get("marketPrice")}


def archive_day(day, cat):
    """Riftbound prices for one past day, {} if TCGCSV has none, None if the download failed."""
    tmp = tempfile.mkdtemp()
    try:
        path = f"{tmp}/a.7z"
        for i in range(3):
            try:
                req = urllib.request.Request(ARCHIVE.format(day), headers=HEADERS)
                with urllib.request.urlopen(req, timeout=120) as r, open(path, "wb") as f:
                    shutil.copyfileobj(r, f)
                break
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    return {}
                if e.code == 429:
                    raise
                err = e
            except Exception as e:
                err = e
            time.sleep(5 * (i + 1))
        else:
            print(f"WARN: archive {day}: {err}", file=sys.stderr)
            return None
        p = subprocess.run(["7z", "x", "-y", f"-o{tmp}/x", path, f"{day}/{cat}/*"], capture_output=True, text=True)
        if p.returncode:
            print(f"WARN: archive {day}: {p.stderr[-300:]}", file=sys.stderr)
            return None
        out = {}
        for fn in glob.glob(f"{tmp}/x/{day}/{cat}/*/prices"):
            with open(fn, encoding="utf-8") as f:
                out.update(to_cents(json.load(f).get("results", [])))
        return out
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def backfill(days, today, cat):
    """Fetch missing past days, newest first, for at most MINUTES. Later runs carry on."""
    first, d, want = dt.date.fromisoformat(START), today - dt.timedelta(days=1), []
    empty = 0
    while d >= first and empty < EMPTY_RUN:
        if d.isoformat() not in days:
            want.append(d.isoformat())
        empty = empty + 1 if days.get(d.isoformat()) == {} else 0
        d -= dt.timedelta(days=1)
    if not want:
        return
    if not shutil.which("7z"):
        print("WARN: 7z is not installed, skipping past prices", file=sys.stderr)
        return
    print(f"Up to {len(want)} past days to check", flush=True)
    stop, pace, failed, throttled, got_days = time.time() + MINUTES * 60, PACE, 0, 0, 0
    queue, dirty, empty = list(want), set(), 0
    while queue and empty < EMPTY_RUN and time.time() < stop and failed < 5:
        day = queue[0]
        try:
            got = archive_day(day, cat)
        except urllib.error.HTTPError as e:  # throttled: wait it out, then go slower
            throttled += 1
            wait = max(660, int(e.headers.get("Retry-After") or 0) if (e.headers.get("Retry-After") or "0").isdigit() else 0)
            print(f"  throttled at {day}", flush=True)
            if throttled > 3 or time.time() + wait > stop:
                break
            time.sleep(wait)
            pace *= 1.5
            continue
        queue.pop(0)
        if got is None:
            failed += 1
        elif got or day < (today - dt.timedelta(days=3)).isoformat():
            days[day] = got  # an empty recent day may still appear later
            dirty.add(day[:7])
            got_days += 1
            empty = 0 if got else empty + 1
        if not queue or queue[0][:7] != day[:7]:
            for m in dirty:
                save_month(days, m)
            dirty = set()
        time.sleep(pace)
    for m in dirty:
        save_month(days, m)
    print(f"  added {got_days} days; " + ("reached the first listings" if empty >= EMPTY_RUN else f"{len(queue)} left to check"), flush=True)


# ---------- today's cards ----------
def riftbound_category():
    data = get(f"{BASE}/categories") or {}
    for c in data.get("results", []):
        label = f'{c.get("name") or ""} {c.get("displayName") or ""}'.lower()
        if CATEGORY_MATCH in label:
            return c["categoryId"]
    sys.exit("Riftbound category not found on TCGCSV")


def ext(product):
    return {(e.get("name") or "").lower(): e.get("value") for e in product.get("extendedData", [])}


def plain(text):
    """Rules text without TCGplayer's HTML. Line breaks stay."""
    text = re.sub(r"<br\s*/?>|</p>", "\n", text or "", flags=re.I)
    text = html.unescape(re.sub(r"<[^>]+>", "", text)).replace("\r", "")
    return re.sub(r"\n{2,}", "\n", re.sub(r"[ \t]+", " ", text)).strip()


def number(v):
    return int(v) if re.fullmatch(r"\d{1,2}", v or "") else None


def facts(x):
    """What players filter by. Empty values are left out to keep the file small."""
    out = {"no": x.get("number"), "d": [d for d in (x.get("domain") or "").split(";") if d and d != "None"],
           "t": x.get("card type"), "e": number(x.get("energy cost")), "w": number(x.get("power cost")),
           "m": number(x.get("might")), "g": [t.strip() for t in (x.get("tag") or "").split(";") if t.strip()]}
    if out["t"] and "unit" not in out["t"].lower():
        out["m"] = None  # spells list a Might of 0
    return {k: v for k, v in out.items() if v not in (None, "", [])}


def fetch_cards(cat):
    groups = (get(f"{BASE}/{cat}/groups") or {}).get("results", [])
    cards, sets, raw, sealed, text, soon = {}, [], {}, {}, {}, []
    today = dt.datetime.now(dt.timezone.utc).date().isoformat()
    for g in groups:
        gid, gname = g["groupId"], g["name"]
        prods = (get(f"{BASE}/{cat}/{gid}/products") or {}).get("results", [])
        prices = (get(f"{BASE}/{cat}/{gid}/prices") or {}).get("results", [])
        time.sleep(0.3)  # be polite to the free mirror
        raw.update(to_cents(prices))
        pmap = {}
        for pr in prices:
            pmap.setdefault(pr["productId"], []).append(pr)
        promo_set = "promo" in gname.lower()
        for p in prods:
            x = ext(p)
            rarity = (x.get("rarity") or "").strip()
            if not rarity and "number" not in x:
                for pr in pmap.get(p["productId"], []):  # sealed product or accessory, not a card
                    if pr.get("marketPrice"):
                        cid = f'{p["productId"]}:{pr.get("subTypeName") or "Normal"}'
                        sealed[cid] = {"id": cid, "n": p["name"], "s": gname, "p": round(pr["marketPrice"], 2),
                                       "img": p.get("imageUrl") or "", "u": p.get("url") or ""}
                continue
            if rarity.lower() == "none":
                if not promo_set:
                    continue  # double-sided token
                rarity = ""
            words = plain(x.get("description"))
            if words:
                text[str(p["productId"])] = words
            for pr in pmap.get(p["productId"], []):
                price = pr.get("marketPrice")
                if not price:
                    continue
                sub = pr.get("subTypeName") or "Normal"
                cid = f'{p["productId"]}:{sub}'
                cards[cid] = {
                    "id": cid,
                    "n": p["name"] + ("" if sub == "Normal" else f" ({sub})"),
                    "s": gname,
                    "r": rarity or "Promo",
                    "p": round(price, 2),
                    "img": p.get("imageUrl") or "",
                    "u": p.get("url") or f'https://www.tcgplayer.com/product/{p["productId"]}',
                    **facts(x),
                }
        when = (g.get("publishedOn") or "")[:10]
        if when > today:
            soon.append({"name": gname, "date": when})
        if any(c["s"] == gname for c in cards.values()):
            sets.append({"name": gname, "published": when, "code": g.get("abbreviation") or ""})
    return cards, sets, raw, sealed, text, soon


def build_series(cards, days):
    """Per card: [index of first day, first price, then day-to-day differences], in cents.
    A day without a price keeps the last known one."""
    dates = [d for d in sorted(days) if days[d]]
    for i in range(len(dates) - 1, 0, -1):  # never draw across a hole in the history
        if (dt.date.fromisoformat(dates[i]) - dt.date.fromisoformat(dates[i - 1])).days > 7:
            dates = dates[i:]
            break
    out = {}
    for cid in cards:
        row, last = [], None
        for i, d in enumerate(dates):
            v = days[d].get(cid, last)
            if v is None:
                continue
            row += [i, v] if last is None else [v - last]
            last = v
        if row:
            out[cid] = row
    return {"dates": dates, "s": out}


def main():
    os.makedirs(HIST, exist_ok=True)
    now = dt.datetime.now(dt.timezone.utc)
    cat = riftbound_category()
    cards, sets, raw, sealed, text, soon = fetch_cards(cat)
    if len(cards) < 20:
        sys.exit(f"Only {len(cards)} cards fetched; keeping previous data")
    days = load_history()
    backfill(days, now.date(), cat)
    today = now.date().isoformat()
    days[today] = raw
    save_month(days, today[:7])
    if os.path.exists(f"{DATA}/history.json"):
        os.remove(f"{DATA}/history.json")  # replaced by data/history/

    save(f"{DATA}/latest.json", {
        "updated": now.isoformat(timespec="minutes"), "date": today, "sets": sets, "soon": sorted(soon, key=lambda x: x["date"]),
        "cards": sorted(cards.values(), key=lambda c: -c["p"]),
        "sealed": sorted(sealed.values(), key=lambda c: -c["p"]),
    })
    save(f"{DATA}/text.json", text)
    save(f"{DATA}/series.json", build_series({**cards, **sealed}, days))

    counts = {}
    for c in cards.values():
        counts[c["r"]] = counts.get(c["r"], 0) + 1
    print(f"{len(cards)} cards and {len(sealed)} sealed products in {len(sets)} sets, {len(days)} days. Rarities kept: {counts}")


if __name__ == "__main__":
    main()
