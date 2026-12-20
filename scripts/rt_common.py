"""DailyFold: skupne funkcije (konfiguracija, HTTP, de-vig, točkovanje, statistika).

Viri podatkov so isti kot pri Edge1X2 (brezplačno, 0 €):
  - PropLine (kvote, ključ PROPLINE_API_KEY, 1 klic = 1 liga)
  - football-data.org (forma, razpored, rezultati, ključ FOOTBALL_DATA_KEY)
The Odds API se NE uporablja (krediti so rezervirani za GoalCompound).
"""
from __future__ import annotations

import json
import math
import os
import re
import statistics
import time
import unicodedata
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    import requests
except ImportError:  # testi brez omrežja ne potrebujejo requests
    requests = None

from bookmakers import ALLOWED, BLOCKED

VERSION = "2.0.0"
ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
TZ = ZoneInfo("Europe/Ljubljana")
FACTOR_MAX = {"market": 35.0, "form": 25.0, "goals": 25.0, "context": 15.0}

SPORT = {  # football-data koda -> PropLine sport key (enako kot Edge1X2)
    "PL": "soccer_epl", "ELC": "soccer_efl_champ", "PD": "soccer_spain_la_liga", "SA": "soccer_italy_serie_a",
    "BL1": "soccer_germany_bundesliga", "FL1": "soccer_france_ligue_one", "DED": "soccer_netherlands_eredivisie",
    "PPL": "soccer_portugal_primeira_liga",
}
LEAGUE_NAME = {
    "PL": "Premier League", "ELC": "Championship", "PD": "La Liga", "SA": "Serie A", "BL1": "Bundesliga",
    "FL1": "Ligue 1", "DED": "Eredivisie", "PPL": "Primeira Liga",
}
CODE_BY_SPORT = {v: k for k, v in SPORT.items()}
# koda izbire -> (stran favorita, sestavni izidi)
PICKS = {"1": ("H", ("1",)), "2": ("A", ("2",)), "1X": ("H", ("1", "X")), "X2": ("A", ("2", "X"))}


def log(*a):
    print(*a, flush=True)


# ------------------------------------------------------------------ konfiguracija + datoteke
def load_config() -> dict:
    cfg = json.loads((ROOT / "config.json").read_text(encoding="utf-8"))
    return cfg


def read_json(path: Path, default):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def write_json(path: Path, obj) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    tmp = Path(str(path) + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def parse_iso(s: str) -> datetime:
    return datetime.fromisoformat(str(s).replace("Z", "+00:00"))


def iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def local_date(dt: datetime) -> date:
    return dt.astimezone(TZ).date()


def ticket_id(d: date) -> str:
    return "DF-" + d.strftime("%Y%m%d")


# ------------------------------------------------------------------ HTTP (z mejo porabe)
def http_get(url: str, headers: dict | None = None, timeout: int = 20, retries: int = 2):
    if requests is None:
        raise RuntimeError("Modul requests ni nameščen (pip install -r requirements.txt)")
    last = None
    for i in range(retries + 1):
        try:
            r = requests.get(url, headers=headers or {}, timeout=timeout)
            if r.status_code == 429:  # omejitev: počakaj in poskusi enkrat znova
                time.sleep(min(65, 12 * (i + 1)))
                last = RuntimeError(f"429 {url.split('?')[0]}")
                continue
            if r.status_code >= 400:
                raise RuntimeError(f"{r.status_code} {url.split('?')[0]}")
            return r.json()
        except (requests.RequestException, ValueError) as e:
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(str(last))


def count_usage(meta: dict, api: str, n: int = 1, today: str | None = None) -> int:
    """Poveča dnevni števec klicev (shranjen v data/meta.json -> usage) in vrne novo vrednost za danes."""
    today = today or now_utc().strftime("%Y-%m-%d")
    u = meta.setdefault("usage", {}).setdefault(api, {})
    u[today] = u.get(today, 0) + n
    for d in sorted(u)[:-8]:  # ohrani zadnjih 8 dni
        u.pop(d, None)
    return u[today]


def usage_today(meta: dict, api: str) -> int:
    return meta.get("usage", {}).get(api, {}).get(now_utc().strftime("%Y-%m-%d"), 0)


# ------------------------------------------------------------------ imena ekip (enako kot Edge1X2 `sim`)
def words(s: str) -> list[str]:
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode().lower()
    skip = {"afc", "sfc", "cfc", "club", "the", "real", "sporting"}
    return [w for w in re.split(r"[^a-z]+", s) if len(w) > 2 and w not in skip]


def sim(a: str, b: str) -> int:
    wb = words(b)
    return sum(1 for x in words(a) if any(x.startswith(y) or y.startswith(x) for y in wb))


# ------------------------------------------------------------------ kvote
def to_decimal(raw) -> float:
    try:
        v = float(str(raw).replace(",", "."))
    except (TypeError, ValueError):
        return 0.0
    if v < -10:
        return round(1 + 100 / abs(v), 2)
    if v >= 100:
        return round(1 + v / 100, 2)
    return round(v, 2) if v > 1 else 0.0


def allowed_book(bk: dict) -> bool:
    key = str(bk.get("key", "")).lower().strip()
    title = str(bk.get("title", "")).lower().strip()
    nk, nt = re.sub(r"[^a-z0-9]", "", key), re.sub(r"[^a-z0-9]", "", title)
    region = str(bk.get("region") or bk.get("country") or "").lower().strip()
    if region and region not in ("eu", "uk", "gb", "europe"):
        return False
    if key.endswith(("_us", "_au")) or "(us)" in title or "(au)" in title:
        return False
    for bad in BLOCKED:
        nb = re.sub(r"[^a-z0-9]", "", bad)
        if key == bad or nk == nb or nb in nk or nb in nt:
            return False
    if region:
        return True
    return any(key == ok or nk.startswith(re.sub(r"[^a-z0-9]", "", ok)) or re.sub(r"[^a-z0-9]", "", ok) in nt for ok in ALLOWED)


def unwrap_events(res) -> list:
    if isinstance(res, list):
        return res
    if isinstance(res, dict):
        for k in ("data", "events"):
            if isinstance(res.get(k), list):
                return res[k]
    return []


def market_from_event(ev: dict, home_names=(), away_names=()) -> dict | None:
    """Iz PropLine dogodka (h2h) izračuna: de-vig verjetnosti, kvote 1/2/1X/X2 (mediana stavnic), najboljšo kvoto.

    De-vig: prednostno ostra stavnica (Pinnacle), sicer povprečje de-vig verjetnosti vseh dovoljenih stavnic.
    Dvojna znaka sta sintetizirana: kvota = 1 / (1/o1 + 1/oX) za vsako stavnico posebej.
    """
    home = ev.get("home_team", "")
    away = ev.get("away_team", "")
    rows = []  # {book, key, o1, ox, o2}
    seen = set()
    for bk in ev.get("bookmakers") or []:
        if not allowed_book(bk):
            continue
        outs = next((m.get("outcomes") for m in bk.get("markets") or [] if m.get("key") == "h2h"), None)
        if not outs or len(outs) < 3:
            continue

        def price(names, ref):
            for o in outs:
                if o.get("name") in names:
                    return to_decimal(o.get("decimal", o.get("price")))
            if ref:
                for o in outs:
                    if sim(o.get("name", ""), ref) > 0:
                        return to_decimal(o.get("decimal", o.get("price")))
            return 0.0

        o1 = price([home, *home_names], home)
        ox = price(["Draw", "Tie", "X", "Remi"], None)
        o2 = price([away, *away_names], away)
        name = (bk.get("title") or bk.get("key") or "Bookmaker").strip()
        if not (o1 > 1 and ox > 1 and o2 > 1) or name in seen:
            continue
        seen.add(name)
        rows.append({"book": name, "key": str(bk.get("key", "")).lower(), "o1": o1, "ox": ox, "o2": o2})
    if not rows:
        return None

    def devig(r):
        inv = [1 / r["o1"], 1 / r["ox"], 1 / r["o2"]]
        t = sum(inv)
        return [x / t for x in inv]

    sharp = next((r for r in rows if "pinnacle" in r["key"] or "pinnacle" in r["book"].lower()), None)
    if sharp:
        p1, px, p2 = devig(sharp)
        src = "pinnacle"
    else:
        ds = [devig(r) for r in rows]
        p1, px, p2 = (sum(d[i] for d in ds) / len(ds) for i in range(3))
        src = "market_avg"
    probs = {"1": p1, "X": px, "2": p2}
    odds = {}
    for code, (_, parts) in PICKS.items():
        vals = []
        for r in rows:
            o = {"1": r["o1"], "X": r["ox"], "2": r["o2"]}
            vals.append((round(1 / sum(1 / o[p] for p in parts), 2), r["book"]))
        prices = sorted(v[0] for v in vals)
        med = statistics.median(prices)
        clean = [v for v in vals if not (len(vals) >= 3 and v[0] > med * 1.25)]  # sumljivo visoke cene ne štejejo
        best = max(clean or vals)
        odds[code] = {"odds": round(med, 2), "best": best[0], "best_book": best[1], "n": len(vals)}
    return {"probs": probs, "odds": odds, "n_books": len(rows), "devig_source": src}


def pick_prob(probs: dict, code: str) -> float:
    return sum(probs[p] for p in PICKS[code][1])


def market_points(p: float) -> float:
    """Tržna verjetnost (de-vig) -> 0..35 točk (55 % = 0, 82 % in več = 35)."""
    return round(FACTOR_MAX["market"] * min(1.0, max(0.0, (p - 0.55) / 0.27)), 1)


# ------------------------------------------------------------------ football-data: forma (stopnja 2)
def _fin(ms: list) -> list:
    out = [m for m in ms if m.get("status") == "FINISHED" and (m.get("score") or {}).get("fullTime", {}).get("home") is not None
           and m["score"]["fullTime"].get("away") is not None]
    return sorted(out, key=lambda m: m["utcDate"], reverse=True)


def team_games(ms: list, tid: int, venue: str | None = None, n: int = 10) -> list[dict]:
    """Zadnjih n končanih tekem ekipe (venue: 'H' doma, 'A' v gosteh, None vse): {gf, ga, res, date, home}."""
    games = []
    for m in _fin(ms):
        is_home = m["homeTeam"]["id"] == tid
        if not (is_home or m["awayTeam"]["id"] == tid):
            continue
        if venue == "H" and not is_home or venue == "A" and is_home:
            continue
        h, a = m["score"]["fullTime"]["home"], m["score"]["fullTime"]["away"]
        gf, ga = (h, a) if is_home else (a, h)
        games.append({"gf": gf, "ga": ga, "res": "W" if gf > ga else "L" if gf < ga else "D", "date": m["utcDate"], "home": is_home})
        if len(games) >= n:
            break
    return games


def league_ranks(ms: list) -> dict[int, int]:
    t: dict[int, list] = {}
    for m in _fin(ms):
        h, a = m["homeTeam"]["id"], m["awayTeam"]["id"]
        hg, ag = m["score"]["fullTime"]["home"], m["score"]["fullTime"]["away"]
        for tid, gf, ga in ((h, hg, ag), (a, ag, hg)):
            r = t.setdefault(tid, [0, 0])
            r[0] += 3 if gf > ga else 1 if gf == ga else 0
            r[1] += gf - ga
    order = sorted(t, key=lambda k: (-t[k][0], -t[k][1]))
    return {tid: i + 1 for i, tid in enumerate(order)}


def _share(games, pred) -> float:
    return sum(1 for g in games if pred(g)) / len(games) if games else 0.0


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def stage2(code: str, kickoff: datetime, fav_id: int, opp_id: int, fd_matches: list, cfg: dict) -> dict:
    """Globoka analiza forme. Vrne {'ok': bool, 'veto': str|None, 'breakdown': {...}, 'badges': [...]}."""
    side = PICKS[code][0]
    dc = len(code) == 2
    v_fav, v_opp = ("H", "A") if side == "H" else ("A", "H")
    fav10, opp10 = team_games(fd_matches, fav_id, None, 10), team_games(fd_matches, opp_id, None, 10)
    fav5v, opp5v = team_games(fd_matches, fav_id, v_fav, 5), team_games(fd_matches, opp_id, v_opp, 5)
    if len(fav10) < 5 or len(opp10) < 5 or len(fav5v) < 3 or len(opp5v) < 3:
        return {"ok": False, "veto": "VETO: premalo podatkov o formi (sezona se je šele začela)", "breakdown": {}, "badges": []}
    rest_h = (kickoff - parse_iso(fav10[0]["date"])).total_seconds() / 3600
    rest_d = rest_h / 24
    veto = None
    if "".join(g["res"] for g in fav10[: cfg.get("veto_lost_streak", 2)]) == "L" * cfg.get("veto_lost_streak", 2):
        veto = f"VETO: favorit je izgubil zadnji {cfg.get('veto_lost_streak', 2)} tekmi zapored"
    elif rest_d < cfg.get("veto_min_rest_days", 3):
        veto = f"VETO: favorit ima samo {rest_d:.1f}d počitka (< {cfg.get('veto_min_rest_days', 3)}d)"

    # --- forma doma/gosti (25): lastna forma na svojem igrišču 15 + slabost nasprotnika na njegovem 10
    if dc:
        own = _share(fav5v, lambda g: g["res"] != "L")
        opp = _share(opp5v, lambda g: g["res"] != "W")
    else:
        own = _share(fav5v, lambda g: g["res"] == "W")
        opp = _share(opp5v, lambda g: g["res"] == "L")
    form = 15 * own + 10 * opp
    # --- goli in obramba (25): zadnjih 10 tekem obeh ekip
    gf, ga = sum(g["gf"] for g in fav10) / len(fav10), sum(g["ga"] for g in fav10) / len(fav10)
    ogf, oga = sum(g["gf"] for g in opp10) / len(opp10), sum(g["ga"] for g in opp10) / len(opp10)
    scores_f = _share(fav10, lambda g: g["gf"] > 0)
    scores_o = _share(opp10, lambda g: g["gf"] > 0)
    cs_f = _share(fav10, lambda g: g["ga"] == 0)
    goals = (8 * clamp01(gf / 2.0) + 5 * scores_f + 6 * clamp01(1 - ga / 1.8) + 3 * (1 - scores_o) + 3 * clamp01(oga / 2.0))
    # --- kontekst in počitek (15): počitek 6 + niz brez poraza (zadnje 3) 5 + razlika v lestvici 4
    ranks = league_ranks(fd_matches)
    n_teams = max(len(ranks), 2)
    gap = clamp01(((ranks.get(opp_id, n_teams) - ranks.get(fav_id, n_teams)) / (n_teams - 1)))
    last3 = fav10[:3]
    c_rest, c_streak, c_table = 6 * clamp01((rest_d - 2) / 3), 5 * (1 - _share(last3, lambda g: g["res"] == "L")), 4 * gap
    context = c_rest + c_streak + c_table
    bd = {"market": 0.0, "form": round(form, 1), "goals": round(goals, 1), "context": round(context, 1)}
    wdl = lambda gs: f"{sum(g['res']=='W' for g in gs)}W-{sum(g['res']=='D' for g in gs)}D-{sum(g['res']=='L' for g in gs)}L"
    badges = [f"{'🏠' if side == 'H' else '✈️'} {wdl(fav5v)}", f"⚽ {gf:.1f} / {ga:.1f}", f"🛡 {rest_d:.0f}d počitka"]
    if cs_f >= 0.4:
        badges.append(f"🧤 {cs_f*100:.0f}% clean sheet")
    ctx = {"rest": round(c_rest, 1), "streak": round(c_streak, 1), "table": round(c_table, 1), "rest_days": round(rest_d, 1),
           "last3_losses": sum(g["res"] == "L" for g in last3), "rank_fav": ranks.get(fav_id), "rank_opp": ranks.get(opp_id), "n_teams": n_teams}
    return {"ok": veto is None, "veto": veto, "breakdown": bd, "badges": badges, "rest_days": round(rest_d, 1), "ctx": ctx}


def total_score(bd: dict) -> int:
    return int(round(sum(v for v in bd.values() if v is not None)))


# ------------------------------------------------------------------ tiketi, obračun, statistika
def result_of(code: str, h: int, a: int) -> bool:
    return {"1": h > a, "2": a > h, "1X": h >= a, "X2": a >= h}[code]


def leg_r(g: dict) -> float:
    """Profit enega singla v R (vložek 1R): zmaga = kvota - 1, poraz = -1, sicer 0."""
    st = g.get("leg_status")
    return round(g["odds"] - 1, 4) if st == "WIN" else -1.0 if st == "LOSS" else 0.0


def recompute_ticket(t: dict, now: datetime | None = None) -> dict:
    """Dan s singli: profit_r = vsota igranih singlov (1R vsak), track_r = vsota spremljanih (po pošteni kvoti).
    Status: PENDING dokler je kak single odprt; potem WIN (plus), LOSS (minus) ali VOID (0).
    Stari tiketi (pred v2.0.0, brez kind=singles) se obračunajo kot prej (akumulator)."""
    legs = t.get("legs", [])
    if not legs:
        return t
    st = [g.get("leg_status", "PENDING") for g in legs]
    prev = t.get("status")
    if t.get("kind") == "singles":
        play = [g for g in legs if g.get("odds_mode") == "PLAY"]
        trk = [g for g in legs if g.get("odds_mode") != "PLAY"]
        t["profit_r"] = round(sum(leg_r(g) for g in play), 2)
        t["track_r"] = round(sum(leg_r(g) for g in trk), 2)
        if "PENDING" in st:
            t["status"] = "PENDING"
        else:
            net = t["profit_r"] if play else t["track_r"]
            t["status"] = "VOID" if all(x == "VOID" for x in st) else "WIN" if net > 0 else "LOSS" if net < 0 else "VOID"
    else:
        stake = float(t.get("stake_r", 1.0))
        if "LOSS" in st:
            t["status"], t["profit_r"] = "LOSS", round(-stake, 2)
        elif "PENDING" in st:
            t["status"], t["profit_r"] = "PENDING", 0.0
        else:
            wins = [g for g in legs if g["leg_status"] == "WIN"]
            if not wins:
                t["status"], t["profit_r"] = "VOID", 0.0
            else:
                eff = round(math.prod(g["odds"] for g in wins), 2)
                t["status"], t["profit_r"] = "WIN", round((eff - 1) * stake, 2)
                t["settled_odds"] = eff
    if t["status"] != "PENDING" and prev == "PENDING" and not t.get("settled_at"):
        t["settled_at"] = iso(now or now_utc())
    return t


def _curve(done: list):
    cum = peak = dd = 0.0
    curve = [{"date": "start", "cum": 0.0}]
    for t in done:
        cum += t["profit_r"]
        peak = max(peak, cum)
        dd = max(dd, peak - cum)
        curve.append({"date": t["date"], "cum": round(cum, 2), "id": t["id"]})
    return cum, dd, curve


def is_play(e: dict) -> bool:
    """Single je »igran« samo, če je bil KVALIFICIRAN (stage SELECTED) in je najvišja kvota dosegla zahtevano.
    odds_mode sam pove le, ali je kvota dosežena – izločen kandidat (npr. pod pragom Score) nikoli ni igran."""
    return e.get("stage", "SELECTED") == "SELECTED" and e.get("odds_mode") == "PLAY"


def cand_stats(entries: list) -> dict:
    """Analiza vseh zabeleženih kandidatov (posamezni tipi, ravni vložek 1R po uporabljeni kvoti)."""
    done = [e for e in entries if e.get("leg_status") in ("WIN", "LOSS")]
    avg = lambda a: sum(a) / len(a) if a else 0.0
    w = [e for e in done if e["leg_status"] == "WIN"]
    n = len(done)
    pr = lambda key: sum((e[key] - 1) if e["leg_status"] == "WIN" else -1.0 for e in done)
    play = [e for e in done if is_play(e)]
    by_stage = {}
    for e in entries:
        by_stage[e.get("stage", "?")] = by_stage.get(e.get("stage", "?"), 0) + 1
    withbest = [e for e in done if e.get("best_odds")]
    return {
        "logged": len(entries), "settled": n, "wins": len(w), "pending": sum(e.get("leg_status") == "PENDING" for e in entries),
        "hit_rate_pct": round(len(w) / n * 100, 1) if n else 0.0, "avg_prob_pct": round(avg([e["true_prob"] for e in done]) * 100, 1),
        "avg_best_odds": round(avg([e["best_odds"] for e in withbest]), 2), "avg_fair_odds": round(avg([e["fair_odds"] for e in done]), 2),
        "roi_best_pct": round(sum((e["best_odds"] - 1) if e["leg_status"] == "WIN" else -1.0 for e in withbest) / len(withbest) * 100, 1) if withbest else 0.0,
        "roi_fair_pct": round(pr("fair_odds") / n * 100, 1) if n else 0.0,
        "odds_ok_share_pct": round(sum(e.get("odds_mode") == "PLAY" for e in entries) / len(entries) * 100, 1) if entries else 0.0,
        "play_settled": len(play), "play_hit_rate_pct": round(sum(e["leg_status"] == "WIN" for e in play) / len(play) * 100, 1) if play else 0.0,
        "by_stage": by_stage,
    }


def _singles(tickets: list[dict]) -> list[dict]:
    """Vsi singli iz dni (kind=singles), urejeni po začetku tekme. Stari tiketi (akumulatorji) niso singli."""
    out = [dict(g, _date=t["date"]) for t in tickets if t.get("kind") == "singles" for g in t.get("legs", [])]
    return sorted(out, key=lambda g: (g.get("kickoff") or "", g["_date"]))


def _sstats(done: list[dict]) -> dict:
    cum = peak = dd = 0.0
    curve = [{"date": "start", "cum": 0.0}]
    bw = bl = cw = cl = 0
    for g in done:
        cum += leg_r(g)
        peak, dd = max(peak, cum), max(dd, peak - cum)
        curve.append({"date": g["_date"], "cum": round(cum, 2)})
        if g["leg_status"] == "WIN":
            cw, cl = cw + 1, 0
        else:
            cl, cw = cl + 1, 0
        bw, bl = max(bw, cw), max(bl, cl)
    n, w = len(done), sum(g["leg_status"] == "WIN" for g in done)
    avg = lambda a: sum(a) / len(a) if a else 0.0
    return {"settled": n, "wins": w, "losses": n - w, "profit_r": round(cum, 2), "roi_pct": round(cum / n * 100, 1) if n else 0.0,
            "hit_rate_pct": round(w / n * 100, 1) if n else 0.0, "max_drawdown_r": round(dd, 2), "avg_odds": round(avg([g["odds"] for g in done]), 2),
            "best_win_streak": bw, "worst_loss_streak": bl, "equity_curve": curve}


def compute_stats(tickets: list[dict], candidates: list | None = None) -> dict:
    """Statistika SINGLOV (1R na single). »play« = igrani singli (kvota dosežena), ostalo skupaj z spremljanimi."""
    sg = _singles(tickets)
    done = [g for g in sg if g.get("leg_status") in ("WIN", "LOSS")]
    w = [g for g in done if g["leg_status"] == "WIN"]
    l = [g for g in done if g["leg_status"] == "LOSS"]
    avg = lambda a: sum(a) / len(a) if a else 0.0
    factors = {k: {"win": round(avg([g["breakdown"][k] for g in w if (g.get("breakdown") or {}).get(k) is not None]), 1),
                   "loss": round(avg([g["breakdown"][k] for g in l if (g.get("breakdown") or {}).get(k) is not None]), 1)} for k in FACTOR_MAX}
    pdone = [g for g in done if g.get("odds_mode") == "PLAY"]
    tdone = [g for g in done if g.get("odds_mode") != "PLAY"]
    out = {
        "updated_at": iso(now_utc()), "unit": "single", **_sstats(done),
        "pending": sum(g.get("leg_status") == "PENDING" for g in sg), "no_play_days": sum(t["status"] == "NO_PLAY" for t in tickets),
        "days": sum(1 for t in tickets if t.get("kind") == "singles"),
        "avg_score_win": round(avg([g["score"] for g in w if g.get("score") is not None]), 1),
        "avg_score_loss": round(avg([g["score"] for g in l if g.get("score") is not None]), 1),
        "factors": factors,
        "play": {**_sstats(pdone), "pending": sum(g.get("leg_status") == "PENDING" and g.get("odds_mode") == "PLAY" for g in sg)},
        "track": _sstats(tdone),
    }
    if candidates is not None:
        out["candidates"] = cand_stats(candidates)
    return out


def append_update(entry: dict, cap: int = 40) -> None:
    """Dnevnik zadnjih posodobitev (data/updates.json) – prikaže ga okno »Zadnja posodobitev« v aplikaciji."""
    log_ = read_json(DATA / "updates.json", {"entries": []})
    ents = [e for e in log_.get("entries", []) if e.get("at") != entry.get("at")]
    ents.insert(0, entry)
    write_json(DATA / "updates.json", {"entries": ents[:cap]})


def scan_update_entry(now, mode: str, t: dict, recs: list, fixtures: int, leagues: int, usage: dict | None = None) -> dict:
    cands = sorted(recs, key=lambda r: (-(r.get("score") or 0), -r.get("true_prob", 0)))[:12]
    return {"at": iso(now), "mode": "scan", "scan_mode": mode, "version": VERSION, "leagues": leagues, "fixtures": fixtures,
            "candidates": len(recs), "ticket_id": t.get("id"), "status": t.get("status"), "play": bool(t.get("play")), "kind": t.get("kind"),
            "n_play": t.get("n_play", 0), "n_track": t.get("n_track", 0), "legs": len(t.get("legs", [])), "avg_score": t.get("avg_score"), "reason": t.get("no_play_reason"),
            "usage": usage or {},
            "cands": [{"id": r["id"], "home": r["home_team"], "away": r["away_team"], "league": r["league"], "kickoff": r["kickoff"], "k": r["pick_code"],
                       "odds": r["odds"], "mode": r["odds_mode"], "score": r.get("score"), "stage": r.get("stage")} for r in cands],
            "results": []}
