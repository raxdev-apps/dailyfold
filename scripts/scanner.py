#!/usr/bin/env python3
"""DailyFold scanner: dvostopenjski lijak -> data/today.json + dan s singli v data/history.json.

Od v2.0.0 ni več tiketov: vsak kvalificiran par (Score >= prag, brez veta) je SINGLE po 1R.
Single se IGRA, če najvišja kvota doseže zahtevano (poštena kvota modela) in je vsaj 1.25 (min_play_odds); sicer se samo SPREMLJA.

Korak 1 (grobo sito): kvote (PropLine) -> de-vig -> kvota >= 1.20 (brez zgornje meje, odds_max = null), verjetnost >= 70 %, 1 par na tekmo, top 12.
Dnevno se igra največ max_play_per_day (10) singlov, razvrščenih po verjetnosti.
Korak 2 (globoka analiza): forma doma/gosti, goli, počitek (football-data.org, brez dodatnih klicev) -> Confidence Score 0-100.
Brez FOOTBALL_DATA_KEY deluje v načinu MARKET_ONLY (samo tržna verjetnost).

Pravilo nepristranskosti: objavljeni singli dneva se NIKOLI ne spremenijo (razen --force pred prvo začeto tekmo, kar se zapiše).
"""
from __future__ import annotations

import argparse
import math
import os
import sys
import time
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rt_common import (append_update, scan_update_entry, CODE_BY_SPORT, DATA, LEAGUE_NAME, PICKS, SPORT, VERSION, compute_stats, count_usage, http_get, iso, load_config,  # noqa: E402
                       local_date, log, market_from_event, market_points, now_utc, parse_iso, pick_prob, read_json, sim, stage2,
                       ticket_id, total_score, unwrap_events, usage_today, write_json)

RESCAN_GAP_H = 5  # drugi samodejni pregled NO_PLAY dneva najprej 5 h po prvem

PICK_LABEL = {"1": "Zmaga {h}", "2": "Zmaga {a}", "1X": "{h} ne izgubi (1X)", "X2": "{a} ne izgubi (X2)"}


# ------------------------------------------------------------------ čisti del (brez omrežja, testiran)
def in_horizon(ko, now, cfg) -> bool:
    """Tekma se začne vsaj 20 min po skenu in (same_day_only) ISTI koledarski dan po slovenskem času.
    Tako singel vedno pripada dnevu, ko se igra (jutrišnje tekme pridejo v jutrišnji sken)."""
    ok = now + timedelta(minutes=cfg.get("min_kickoff_lead_min", 20)) < ko < now + timedelta(hours=cfg.get("horizon_hours", 28))
    return ok and (not cfg.get("same_day_only") or local_date(ko) == local_date(now))


def find_event(events: list, fx: dict):
    """Poveže football-data tekmo s PropLine dogodkom: čas znotraj 2 h in podobnost imen (kot Edge1X2)."""
    best, best_n = None, 0
    ko = parse_iso(fx["utcDate"])
    for ev in events:
        try:
            if abs((parse_iso(ev["commence_time"]) - ko).total_seconds()) >= 7200:
                continue
        except (KeyError, ValueError):
            continue
        n = min(sim(ev.get("home_team", ""), fx["homeTeam"]["name"]), sim(ev.get("away_team", ""), fx["awayTeam"]["name"]))
        if n > best_n:
            best, best_n = ev, n
    return best


def collect_candidates(cfg: dict, now, mode: str, fd: dict, events_by_league: dict):
    """Korak 1. Vrne (kandidati, zavrnjeni): kandidat = tekma z najboljšo veljavno izbiro."""
    cands, rejected = [], []
    omax = cfg.get("odds_max") or float("inf")  # null = brez zgornje meje kvote

    def consider(base: dict, mk: dict):
        valid, best_rej = [], None
        for code in PICKS:
            o, p = mk["odds"][code]["odds"], pick_prob(mk["probs"], code)
            if cfg["odds_min"] <= o <= omax and p >= cfg["min_prob"]:
                valid.append((p, code, o))
            elif p >= 0.62:  # zanimivi skoraj-zadetki v filter log
                why = (f"Kvota {o:.2f} je pod {cfg['odds_min']:.2f}" if o < cfg["odds_min"] else f"Kvota {o:.2f} je nad {omax:.2f}" if o > omax
                       else f"Verjetnost {p*100:.0f} % je pod {cfg['min_prob']*100:.0f} %")
                if best_rej is None or p > best_rej[0]:
                    best_rej = (p, code, o, why)
        if valid:
            p, code, o = max(valid)
            cands.append({**base, "mk": mk, "code": code, "odds": o, "p": p})
        elif best_rej:
            p, code, o, why = best_rej
            rejected.append({"match": f"{base['home_team']} – {base['away_team']}", "pick": f"{code} @ {o:.2f}", "score": None, "reason": why, "_p": p})

    for lc, events in events_by_league.items():
        if mode == "HYBRID":
            for fx in fd.get(lc, []):
                if fx.get("status") not in ("SCHEDULED", "TIMED"):
                    continue
                ko = parse_iso(fx["utcDate"])
                if not in_horizon(ko, now, cfg):
                    continue
                ev = find_event(events, fx)
                if not ev:
                    continue
                h, a = fx["homeTeam"], fx["awayTeam"]
                mk = market_from_event(ev, [h.get("name", ""), h.get("shortName", "")], [a.get("name", ""), a.get("shortName", "")])
                if mk:
                    consider({"event_id": str(ev.get("id") or f"{lc}-{fx['id']}"), "lc": lc, "league": LEAGUE_NAME.get(lc, lc), "kickoff": iso(ko), "fd_id": fx["id"],
                              "home_team": h.get("shortName") or h["name"], "away_team": a.get("shortName") or a["name"], "home_id": h["id"], "away_id": a["id"]}, mk)
        else:
            for ev in events:
                try:
                    ko = parse_iso(ev["commence_time"])
                except (KeyError, ValueError):
                    continue
                if not in_horizon(ko, now, cfg):
                    continue
                mk = market_from_event(ev)
                if mk:
                    consider({"event_id": str(ev.get("id") or f"{lc}-{ev.get('home_team')}-{ev['commence_time']}"), "lc": lc, "league": LEAGUE_NAME.get(lc, lc), "kickoff": iso(ko),
                              "fd_id": None, "home_team": ev.get("home_team", ""), "away_team": ev.get("away_team", ""), "home_id": None, "away_id": None}, mk)
    cands.sort(key=lambda c: -c["p"])
    return cands, rejected


def score_candidates(cfg: dict, mode: str, cands: list, fd: dict) -> list:
    """Korak 2: Confidence Score (trg 35 + forma 25 + goli 25 + kontekst 15)."""
    out = []
    for c in cands[: cfg.get("stage2_candidates", 12)]:
        mp = market_points(c["p"])
        pct = round(c["p"] * 100)
        if mode == "HYBRID":
            side = PICKS[c["code"]][0]
            fav, opp = (c["home_id"], c["away_id"]) if side == "H" else (c["away_id"], c["home_id"])
            s2 = stage2(c["code"], parse_iso(c["kickoff"]), fav, opp, fd.get(c["lc"], []), cfg)
            bd = {"market": mp, **{k: s2["breakdown"].get(k) for k in ("form", "goals", "context")}} if s2["breakdown"] else {"market": mp, "form": None, "goals": None, "context": None}
            score = total_score(bd) if s2["breakdown"] else 0
            badges = list(s2["badges"])
            badges.insert(2 if len(badges) >= 2 else len(badges), f"📊 {pct}% De-vig")
            veto = s2["veto"]
            ctx = s2.get("ctx")
        else:
            bd = {"market": mp, "form": None, "goals": None, "context": None}
            score = int(round(100 * mp / 35))
            badges = [f"📊 {pct}% De-vig", f"🏦 {c['mk']['n_books']} stavnic"]
            veto = None
            ctx = None
        out.append({**c, "breakdown": bd, "score": score, "badges": badges, "veto": veto, "ctx": ctx})
    return out


def odds_decision(best, fair: float, margin: float = 0.0, min_odds: float = 0.0):
    """Zahtevana kvota = poštena kvota (1/p) × (1 + margin); margin -0.02 = toleranca 2 % pod pošteno.
    Najvišja kvota >= zahtevana IN >= min_odds (1.25, nikoli nižje) -> PLAY (odigra se po najvišji kvoti),
    sicer TRACK (samo spremljanje po pošteni kvoti za statistiko)."""
    req = round(fair * (1 + margin), 2)
    if best is not None and best >= req and best >= min_odds:
        return "PLAY", round(best, 2), req
    return "TRACK", round(fair, 2), req


def make_leg(c: dict, margin: float = 0.0, min_odds: float = 0.0) -> dict:
    o = c["mk"]["odds"][c["code"]]
    fair = round(1 / c["p"], 2)
    mode, used, req = odds_decision(o["best"], fair, margin, min_odds)
    if c.get("capped"):  # nad dnevno omejitvijo singlov za igro -> samo spremljanje
        mode, used = "TRACK", fair
    return {
        "event_id": c["event_id"], "sport_key": SPORT.get(c["lc"]), "lc": c["lc"], "league": c["league"], "kickoff": c["kickoff"], "fd_id": c["fd_id"],
        "home_team": c["home_team"], "away_team": c["away_team"], "pick_code": c["code"],
        "pick_label": PICK_LABEL[c["code"]].format(h=c["home_team"], a=c["away_team"]), "odds": used, "odds_mode": mode, "odds_median": c["odds"],
        "best_odds": o["best"], "best_book": o["best_book"], "fair_odds": fair, "req_odds": req, "min_odds": min_odds,
        "n_books": c["mk"]["n_books"], "devig_source": c["mk"]["devig_source"], "true_prob": round(c["p"], 3), "score": c["score"],
        "breakdown": c["breakdown"], "ctx": c.get("ctx"), "badges": c["badges"], "leg_status": "PENDING", "final_score": None,
    }


def cand_record(c: dict, now, margin: float = 0.0, min_odds: float = 0.0) -> dict:
    """Zapis VSAKEGA kandidata (tudi zavrnjenega) za poznejše analize; rezultat obračuna settler."""
    o = c["mk"]["odds"][c["code"]]
    fair = round(1 / c["p"], 2)
    mode, used, req = odds_decision(o["best"], fair, margin, min_odds)
    if c.get("capped"):
        mode, used = "TRACK", fair
    d = local_date(now).isoformat()
    return {"id": f"{d}|{c['event_id']}|{c['code']}", "scan_date": d, "scanned_at": iso(now), "event_id": c["event_id"], "fd_id": c.get("fd_id"), "lc": c["lc"], "league": c["league"],
            "kickoff": c["kickoff"], "home_team": c["home_team"], "away_team": c["away_team"], "pick_code": c["code"],
            "pick_label": PICK_LABEL[c["code"]].format(h=c["home_team"], a=c["away_team"]), "odds_median": c["odds"], "best_odds": o["best"], "best_book": o["best_book"],
            "fair_odds": fair, "req_odds": req, "min_odds": min_odds, "odds": used, "odds_mode": mode, "true_prob": round(c["p"], 3), "score": c.get("score"),
            "breakdown": c.get("breakdown"), "ctx": c.get("ctx"), "badges": c.get("badges", []), "stage": c.get("stage", "NOT_SCORED"), "reason": c.get("reason"), "ticket_id": c.get("ticket_id"),
            "leg_status": "PENDING", "final_score": None}


def build_day(cfg: dict, now, mode: str, min_score: int, cands: list, rejected: list, scored: list, used: set) -> dict:
    """Singli dneva: VSAK par s Score >= prag (brez veta, ne že odprt) je single po 1R.
    PLAY = najvišja kvota >= zahtevana in >= min_play_odds (1.25); TRACK = samo spremljanje. Brez kvalificiranih parov = NO_PLAY."""
    today = local_date(now)
    flog, elig = [], []
    for c in scored:
        name = f"{c['home_team']} – {c['away_team']}"
        tag = f"{c['code']} @ {c['odds']:.2f}"
        if c["veto"]:
            c["stage"], c["reason"] = "VETO", c["veto"]
            flog.append({"match": name, "pick": tag, "score": None, "reason": c["veto"], "_p": c["p"]})
        elif c["event_id"] in used or (c["fd_id"] and ("fd", c["fd_id"]) in used):
            c["stage"], c["reason"] = "DUP", "Tekma je že med odprtimi singli prejšnjega dne"
            flog.append({"match": name, "pick": tag, "score": c["score"], "reason": c["reason"], "_p": c["p"]})
        elif c["score"] < min_score:
            c["stage"], c["reason"] = "BELOW_SCORE", f"Score {c['score']} je pod pragom {min_score}"
            flog.append({"match": name, "pick": tag, "score": c["score"], "reason": c["reason"], "_p": c["p"]})
        else:
            c["stage"], c["reason"] = "SELECTED", None
            elig.append(c)
    elig.sort(key=lambda c: (-c["score"], -c["p"]))
    flog = sorted(flog + rejected, key=lambda x: -x["_p"])[:5]
    for x in flog:
        x.pop("_p", None)
    base = {"id": ticket_id(today), "date": today.isoformat(), "kind": "singles", "mode": mode, "generated_at": iso(now), "min_score": min_score,
            "min_odds": cfg.get("min_play_odds", 1.25), "filter_log": flog, "candidates_found": len(cands), "scored": len(scored)}
    if not elig:
        why = (f"Ni tekem s kvoto ≥ {cfg.get('min_play_odds', 1.25):.2f} in verjetnostjo ≥ {cfg['min_prob']*100:.0f} % v naslednjih {cfg['horizon_hours']} urah"
               if not cands else f"Noben par ni dosegel Score {min_score}")
        return {**base, "status": "NO_PLAY", "stake_r": 0.0, "n_play": 0, "n_track": 0, "avg_score": None, "profit_r": 0.0, "track_r": 0.0,
                "no_play_reason": why, "legs": []}
    # Dnevna omejitev: največ max_play_per_day singlov za igro (1R vsak = največ 10 % banke pri 1R = 1 %),
    # razvrščeno po verjetnosti modela. Ostali kvalificirani z dovolj visoko kvoto se samo spremljajo.
    cap, margin, mo = cfg.get("max_play_per_day") or 10**6, cfg.get("req_margin", 0.0), cfg.get("min_play_odds", 1.25)
    playable = [c for c in elig if odds_decision(c["mk"]["odds"][c["code"]]["best"], round(1 / c["p"], 2), margin, mo)[0] == "PLAY"]
    for c in sorted(playable, key=lambda c: (-c["p"], -c["score"]))[cap:]:
        c["capped"], c["reason"] = True, f"Dnevna omejitev: največ {cap} singlov za igro (razvrščeno po verjetnosti)"
    legs = [make_leg(c, margin, mo) for c in elig]
    n_play = sum(g["odds_mode"] == "PLAY" for g in legs)
    return {**base, "status": "PENDING", "stake_r": float(n_play), "n_play": n_play, "n_track": len(legs) - n_play,
            "avg_score": int(round(sum(g["score"] for g in legs) / len(legs))), "profit_r": 0.0, "track_r": 0.0, "play": n_play > 0, "legs": legs}


build_ticket = build_day  # združljivost s starimi klici


def run_scan_full(cfg: dict, now, mode: str, min_score: int, fd: dict, events_by_league: dict, used: set | None = None):
    """Vrne (dan s singli, zapisi_kandidatov)."""
    cands, rejected = collect_candidates(cfg, now, mode, fd, events_by_league)
    scored = score_candidates(cfg, mode, cands, fd)
    t = build_day(cfg, now, mode, min_score, cands, rejected, scored, used or set())
    tid = t["id"]
    scored_keys = {(c["event_id"], c["code"]) for c in scored}
    rest = [c for c in cands if (c["event_id"], c["code"]) not in scored_keys]
    margin, mo = cfg.get("req_margin", 0.0), cfg.get("min_play_odds", 1.25)
    recs = []
    for c in scored:
        if c.get("stage") == "SELECTED":
            c["ticket_id"] = tid
        recs.append(cand_record(c, now, margin, mo))
    recs += [cand_record({**c, "stage": "NOT_SCORED", "reason": f"Ni med najboljšimi {cfg.get('stage2_candidates', 12)} po tržni verjetnosti (brez koraka 2)"}, now, margin, mo) for c in rest]
    return t, recs


def run_scan(cfg: dict, now, mode: str, min_score: int, fd: dict, events_by_league: dict, used: set | None = None) -> dict:
    return run_scan_full(cfg, now, mode, min_score, fd, events_by_league, used)[0]


def dedupe_entries(entries: list) -> list:
    """Ena tekma = en zapis. Skener gleda 28 h naprej, zato isto tekmo zapiše več dni zapored.
    Obdrži se zapis singla (SELECTED), sicer najnovejši pregled; starejši dvojniki izginejo."""
    best: dict = {}
    for e in entries:
        k = e.get("event_id") or ("fd", e.get("fd_id"), e.get("home_team"), e.get("away_team"))
        rank = (e.get("stage") == "SELECTED", e.get("scan_date", ""), e.get("scanned_at", ""))
        if k not in best or rank > best[k][0]:
            best[k] = (rank, e)
    return [e for _, e in best.values()]


def merge_candidates(log: dict, recs: list, now, scan_date: str) -> dict:
    """Današnji še nezačeti zapisi se zamenjajo z novim skenom; začeti in starejši ostanejo nespremenjeni.
    Na koncu se odstranijo dvojniki iste tekme iz prejšnjih dni (velja zadnji pregled)."""
    keep = [e for e in log.get("entries", []) if not (e.get("scan_date") == scan_date and e.get("leg_status") == "PENDING" and parse_iso(e["kickoff"]) > now)]
    have = {e["id"] for e in keep}
    keep += [r for r in recs if r["id"] not in have]
    keep = dedupe_entries(keep)
    keep.sort(key=lambda e: (e["scan_date"], e["kickoff"]))
    return {"entries": keep}


# ------------------------------------------------------------------ omrežje + datoteke
def fetch_football_data(cfg: dict, key: str, meta: dict, pause: float = 6.5) -> dict:
    fd = {}
    for i, lc in enumerate(cfg["leagues"]):
        try:
            fd[lc] = http_get(f"https://api.football-data.org/v4/competitions/{lc}/matches", {"X-Auth-Token": key}, timeout=40).get("matches", [])
            count_usage(meta, "football_data")
        except Exception as e:  # noqa: BLE001
            log(f"football-data napaka {lc}: {e}")
        if i < len(cfg["leagues"]) - 1:
            time.sleep(pause)  # brezplačna omejitev 10 klicev/min
    return fd


def fetch_events(lc: str, pk: str, meta: dict, cap: int) -> list:
    if usage_today(meta, "propline") >= cap:
        log(f"PropLine: dnevna zaščitna meja {cap} klicev dosežena, preskakujem {lc}")
        return []
    hdr = {"Authorization": f"Bearer {pk}", "X-API-Key": pk}
    try:
        res = http_get(f"https://api.prop-line.com/v1/sports/{SPORT[lc]}/odds?regions=eu&markets=h2h&oddsFormat=decimal", hdr)
        count_usage(meta, "propline")
        return unwrap_events(res)
    except Exception as e:  # noqa: BLE001
        count_usage(meta, "propline")
        log(f"PropLine napaka {lc}: {e}")
        return []


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--mode", choices=["auto", "HYBRID", "MARKET_ONLY"], default="auto")
    ap.add_argument("--min-score", default="", help="prag Score (prazno ali 0 = iz config.json, privzeto 65)")
    ap.add_argument("--force", action="store_true", help="ponovni sken, če današnji singli še nimajo začete tekme (zapiše se v dan)")
    ap.add_argument("--dry-run", action="store_true", help="samo izpiši, ne zapiši datotek")
    ap.add_argument("--manual", action="store_true", help="ročni zagon: dovoli ponovni sken NO_PLAY dneva kadarkoli")
    a = ap.parse_args(argv)

    cfg = load_config()
    try:
        min_score = int(str(a.min_score).strip() or 0) or cfg["min_score"]
    except ValueError:
        log(f"Neveljaven prag Score '{a.min_score}' – uporabljam {cfg['min_score']} iz config.json.")
        min_score = cfg["min_score"]
    pk, fk = os.environ.get("PROPLINE_API_KEY", "").strip(), os.environ.get("FOOTBALL_DATA_KEY", "").strip()
    if not pk:
        log("PROPLINE_API_KEY ni nastavljen (GitHub Secrets) – sken preskočen.")
        return 0
    mode = a.mode if a.mode != "auto" else ("HYBRID" if fk else "MARKET_ONLY")
    if mode == "HYBRID" and not fk:
        log("Način HYBRID zahteva FOOTBALL_DATA_KEY.")
        return 1

    now = now_utc()
    hist = read_json(DATA / "history.json", {"tickets": []})
    hist.setdefault("tickets", [])
    meta = read_json(DATA / "meta.json", {})
    tid = ticket_id(local_date(now))
    existing = next((t for t in hist["tickets"] if t["id"] == tid), None)
    if existing and existing["status"] != "NO_PLAY":
        started = any(parse_iso(g["kickoff"]) <= now for g in existing.get("legs", []))
        if not (a.force and existing["status"] == "PENDING" and not started):
            log(f"Današnji singli {tid} ({existing['status']}) so že objavljeni in se ne spreminjajo – 0 API klicev.")
            return 0
        log("--force: noben single še nima začete tekme, ponovni sken (zabeleženo).")
    if existing and existing["status"] == "NO_PLAY" and not (a.force or a.manual):
        # Samodejni zagoni tečejo vsako uro (GitHub jih zna zamuditi ali izpustiti). Da to ne porablja klicev:
        # NO_PLAY dan se samodejno pregleda največ še ENKRAT in to šele RESCAN_GAP_H ur po prvem pregledu.
        gap = (now - parse_iso(existing["generated_at"])).total_seconds() / 3600
        if existing.get("attempts", 1) >= 2:
            log(f"Danes že {existing.get('attempts')}× pregledano (NO_PLAY) – 0 API klicev.")
            return 0
        if gap < RESCAN_GAP_H:
            log(f"NO_PLAY pred {gap:.1f} h – drugi pregled šele po {RESCAN_GAP_H} h – 0 API klicev.")
            return 0

    used = {g["event_id"] for t in hist["tickets"] if t["id"] != tid and t["status"] == "PENDING" for g in t.get("legs", [])}
    used |= {("fd", g["fd_id"]) for t in hist["tickets"] if t["id"] != tid and t["status"] == "PENDING" for g in t.get("legs", []) if g.get("fd_id")}

    fd: dict = {}
    if mode == "HYBRID":
        fd = fetch_football_data(cfg, fk, meta)
        if not fd:
            log("football-data ni vrnil nobene lige (ključ/omrežje) – sken prekinjen, obstoječi podatki ostanejo nespremenjeni.")
            write_json(DATA / "meta.json", meta)
            return 1
        leagues = [lc for lc in cfg["leagues"] if any(m.get("status") in ("SCHEDULED", "TIMED") and in_horizon(parse_iso(m["utcDate"]), now, cfg) for m in fd.get(lc, []))]
    else:
        leagues = list(cfg["leagues"])
    log(f"Način {mode}; lige s tekmami v {cfg['horizon_hours']} h: {', '.join(leagues) or '–'}")
    events = {lc: fetch_events(lc, pk, meta, cfg.get("propline_daily_cap", 24)) for lc in leagues}

    t, recs = run_scan_full(cfg, now, mode, min_score, fd, events, used)
    if existing:
        t["attempts"] = existing.get("attempts", 1) + 1
        if existing["status"] == "NO_PLAY" and t["status"] == "PENDING":
            t["upgraded_from_no_play"] = existing.get("generated_at")
    log(f"Dan {t['id']}: {t['status']}" + (f" · {len(t['legs'])} singlov ({t['n_play']} za igro, {t['n_track']} spremljanje) · Ø Score {t['avg_score']}" if t["status"] == "PENDING" else f" · {t['no_play_reason']}"))
    if a.dry_run:
        import json
        print(json.dumps({"ticket": t, "candidates": len(recs)}, ensure_ascii=False, indent=2))
        return 0

    clog = merge_candidates(read_json(DATA / "candidates.json", {"entries": []}), recs, now, local_date(now).isoformat())
    log(f"Zapisanih kandidatov: {len(recs)} (v dnevniku skupaj {len(clog['entries'])})")
    hist["tickets"] = sorted([x for x in hist["tickets"] if x["id"] != tid] + [t], key=lambda x: x["date"])
    meta.update({"last_run": iso(now), "mode": "scan", "scan_mode": mode, "version": VERSION, "candidates": t.get("candidates_found", 0)})
    write_json(DATA / "today.json", t)
    write_json(DATA / "history.json", hist)
    write_json(DATA / "candidates.json", clog)
    write_json(DATA / "stats.json", compute_stats(hist["tickets"], clog["entries"]))
    write_json(DATA / "meta.json", meta)
    fx = sum(1 for lc in leagues for m in fd.get(lc, []) if m.get("status") in ("SCHEDULED", "TIMED") and in_horizon(parse_iso(m["utcDate"]), now, cfg))
    usage = {k: v.get(now.strftime("%Y-%m-%d"), 0) for k, v in meta.get("usage", {}).items()}
    append_update(scan_update_entry(now, mode, t, recs, fx, len(leagues), usage))
    return 0


if __name__ == "__main__":
    sys.exit(main())
