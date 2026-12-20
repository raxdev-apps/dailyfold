#!/usr/bin/env python3
"""DailyFold settler: obračun rezultatov (WIN/LOSS), preračun data/stats.json.

Varčevanje s klici (football-data.org je brezplačen, PropLine se tu sploh ne kliče):
  1. Če v history.json ni nobenega para v statusu PENDING -> noben klic, noben zapis.
  2. API se pokliče šele, ko je od začetka vsaj ene tekme minilo 2 uri (config: settle_after_hours).
  3. En klic na ligo, z ožjim časovnim oknom (dateFrom/dateTo).
"""
from __future__ import annotations

import argparse
import os
import sys
import time
from datetime import timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rt_common import (append_update, DATA, VERSION, compute_stats, count_usage, http_get, iso, load_config, log, now_utc, parse_iso, read_json,  # noqa: E402
                       recompute_ticket, result_of, sim, write_json)

VOID_STATUS = {"POSTPONED", "CANCELLED", "AWARDED"}


def pending_legs(hist: dict):
    """Singli dni (prej pari na tiketih) + zabeleženi kandidati (hist['_cands'] = seznam zapisov, obravnavani enako kot pari)."""
    out = [(t, g) for t in hist.get("tickets", []) for g in t.get("legs", []) if g.get("leg_status") == "PENDING"]
    out += [(None, e) for e in hist.get("_cands", []) if e.get("leg_status") == "PENDING"]
    return out


def due_legs(hist: dict, now, hours: float):
    return [(t, g) for t, g in pending_legs(hist) if parse_iso(g["kickoff"]) + timedelta(hours=hours) <= now]


def match_leg(g: dict, matches: list):
    """Najprej po football-data ID, sicer po imenih ekip in času (MARKET_ONLY tiketi nimajo ID)."""
    if g.get("fd_id"):
        for m in matches:
            if m["id"] == g["fd_id"]:
                return m
    ko = parse_iso(g["kickoff"])
    best, best_n = None, 0
    for m in matches:
        if abs((parse_iso(m["utcDate"]) - ko).total_seconds()) >= 7200:
            continue
        n = min(sim(g["home_team"], m["homeTeam"]["name"]), sim(g["away_team"], m["awayTeam"]["name"]))
        if n > best_n:
            best, best_n = m, n
    return best


def apply_result(g: dict, m: dict | None, now, stale_days: int) -> bool:
    """Posodobi par. Vrne True, če se je status spremenil."""
    if m is not None:
        if m.get("status") in VOID_STATUS:
            g["leg_status"], g["final_score"] = "VOID", None
            return True
        if m.get("status") == "FINISHED":
            ft = (m.get("score") or {}).get("fullTime") or {}
            if ft.get("home") is not None and ft.get("away") is not None:
                h, a = int(ft["home"]), int(ft["away"])
                g["leg_status"] = "WIN" if result_of(g["pick_code"], h, a) else "LOSS"
                g["final_score"] = f"{h}-{a}"
                return True
    if now - parse_iso(g["kickoff"]) > timedelta(days=stale_days):  # tekma se ni odigrala/ni najdena: razveljavi
        g["leg_status"], g["final_score"] = "VOID", None
        return True
    return False


def settle(hist: dict, now, matches_by_league: dict, stale_days: int = 4) -> int:
    changed = 0
    for t, g in pending_legs(hist):
        ms = matches_by_league.get(g.get("lc"), [])
        if apply_result(g, match_leg(g, ms) if ms else None, now, stale_days):
            changed += 1
    for t in hist["tickets"]:
        recompute_ticket(t, now)
    return changed


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args(argv)
    cfg = load_config()
    now = now_utc()
    hist = read_json(DATA / "history.json", {"tickets": []})
    clog = read_json(DATA / "candidates.json", {"entries": []})
    hist["_cands"] = clog.get("entries", [])
    if not pending_legs(hist):
        log("Ni odprtih singlov (PENDING) – 0 API klicev.")
        return 0
    due = due_legs(hist, now, cfg.get("settle_after_hours", 2))
    if not due:
        nxt = min(parse_iso(g["kickoff"]) for _, g in pending_legs(hist)) + timedelta(hours=cfg.get("settle_after_hours", 2))
        log(f"Odprte tekme še niso 2 h po začetku (najprej {iso(nxt)}) – 0 API klicev.")
        return 0
    fk = os.environ.get("FOOTBALL_DATA_KEY", "").strip()
    if not fk:
        log("FOOTBALL_DATA_KEY ni nastavljen – obračun ni mogoč.")
        return 0
    meta = read_json(DATA / "meta.json", {})
    leagues = sorted({g["lc"] for _, g in due if g.get("lc")})
    matches: dict = {}
    for i, lc in enumerate(leagues):
        ks = [parse_iso(g["kickoff"]) for _, g in due if g.get("lc") == lc]
        d1, d2 = (min(ks) - timedelta(days=1)).strftime("%Y-%m-%d"), (max(ks) + timedelta(days=1)).strftime("%Y-%m-%d")
        try:
            matches[lc] = http_get(f"https://api.football-data.org/v4/competitions/{lc}/matches?dateFrom={d1}&dateTo={d2}", {"X-Auth-Token": fk}, timeout=40).get("matches", [])
            count_usage(meta, "football_data")
        except Exception as e:  # noqa: BLE001
            log(f"football-data napaka {lc}: {e}")
        if i < len(leagues) - 1:
            time.sleep(6.5)
    before = [(t, g) for t, g in pending_legs(hist)]
    changed = settle(hist, now, matches)
    log(f"Obračunanih parov: {changed}")
    if a.dry_run or not changed:
        return 0
    wl = [t for t in hist["tickets"] if t["status"] in ("WIN", "LOSS")]
    meta.update({"last_run": iso(now), "mode": "settle", "version": VERSION})
    hist.pop("_cands", None)
    write_json(DATA / "history.json", hist)
    write_json(DATA / "candidates.json", clog)
    write_json(DATA / "stats.json", compute_stats(hist["tickets"], clog["entries"]))
    write_json(DATA / "meta.json", meta)
    # današnji dan (singli) naj bo skladen z zgodovino
    today = read_json(DATA / "today.json", {})
    cur = next((t for t in hist["tickets"] if t["id"] == today.get("id")), None)
    if cur:
        write_json(DATA / "today.json", {**today, **{k: cur[k] for k in ("status", "profit_r", "track_r", "legs") if k in cur}, **({"settled_at": cur["settled_at"]} if cur.get("settled_at") else {})})
    log(f"Obračunanih dni skupaj: {len(wl)}")
    res = [{"ticket_id": t["id"], "home": g["home_team"], "away": g["away_team"], "k": g["pick_code"], "odds": g.get("odds"), "result": g["leg_status"], "score": g.get("final_score")}
           for t, g in before if t is not None and g.get("leg_status") in ("WIN", "LOSS", "VOID")]
    ncand = sum(1 for t, g in before if t is None and g.get("leg_status") in ("WIN", "LOSS", "VOID"))
    append_update({"at": iso(now), "mode": "settle", "version": VERSION, "settled": changed, "settled_candidates": ncand, "results": res, "cands": [],
                   "usage": {k: v.get(now.strftime("%Y-%m-%d"), 0) for k, v in meta.get("usage", {}).items()}})
    return 0


if __name__ == "__main__":
    sys.exit(main())
