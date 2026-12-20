"""Testi DailyFold (brez omrežja). Zagon: python -m unittest discover tests"""
import itertools
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import rt_common as rc  # noqa: E402
import scanner  # noqa: E402
import settler  # noqa: E402

CFG = rc.load_config()
NOW = datetime(2026, 12, 17, 7, 23, tzinfo=timezone.utc)


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def event(eid, home, away, ko, o1, ox, o2, books=("pinnacle", "bet365", "williamhill")):
    return {"id": eid, "home_team": home, "away_team": away, "commence_time": iso(ko), "bookmakers": [
        {"key": b, "title": b.title(), "markets": [{"key": "h2h", "outcomes": [{"name": home, "price": round(o1 * (1 + i * .01), 2)},
                                                                             {"name": "Draw", "price": ox}, {"name": away, "price": o2}]}]}
        for i, b in enumerate(books)]}


STRENGTH = {1: 5, 2: 1, 3: 4, 4: 2, 5: 3, 6: 0}
NAMES = {1: "Arsenal FC", 2: "Brentford FC", 3: "Bayern", 4: "Freiburg", 5: "Mainz", 6: "Bochum"}


def team(i):
    return {"id": i, "name": NAMES[i], "shortName": NAMES[i].replace(" FC", "")}


def league(last_gap_days=5, fav_losses_last=False):
    """6 ekip, dvojni krog, zadnja tekma `last_gap_days` pred NOW. Močnejši dobiva."""
    ms, pairs = [], list(itertools.permutations(range(1, 7), 2))
    for n, (h, a) in enumerate(pairs):
        d = NOW - timedelta(days=last_gap_days + (len(pairs) - n) * 2)
        hg = max(0, (STRENGTH[h] - STRENGTH[a]) // 2 + 1) if STRENGTH[h] >= STRENGTH[a] else 0
        ag = max(0, (STRENGTH[a] - STRENGTH[h]) // 2) if STRENGTH[a] > STRENGTH[h] else 0
        if STRENGTH[h] >= STRENGTH[a] and hg == 0:
            hg = 1
        ms.append({"id": 1000 + n, "utcDate": iso(d), "status": "FINISHED", "homeTeam": team(h), "awayTeam": team(a), "score": {"fullTime": {"home": hg, "away": ag}}})
    if fav_losses_last:  # Arsenal izgubi zadnji dve
        for k in (1, 2):
            ms.append({"id": 2000 + k, "utcDate": iso(NOW - timedelta(days=last_gap_days + 3 - k)), "status": "FINISHED", "homeTeam": team(1 if k == 1 else 3),
                       "awayTeam": team(3 if k == 1 else 1), "score": {"fullTime": {"home": 0 if k == 1 else 3, "away": 2 if k == 1 else 0}}})
    return ms


def fixture(fid, h, a, ko):
    return {"id": fid, "utcDate": iso(ko), "status": "TIMED", "homeTeam": team(h), "awayTeam": team(a), "score": {"fullTime": {"home": None, "away": None}}}


class TestMarket(unittest.TestCase):
    def test_devig_sums_to_one_and_dc_synth(self):
        mk = rc.market_from_event(event("e", "Arsenal FC", "Brentford FC", NOW + timedelta(hours=5), 1.28, 5.5, 9.5))
        self.assertAlmostEqual(sum(mk["probs"].values()), 1.0, places=6)
        self.assertEqual(mk["devig_source"], "pinnacle")
        self.assertEqual(mk["n_books"], 3)
        o1 = mk["odds"]["1"]["odds"]
        self.assertAlmostEqual(mk["odds"]["1X"]["odds"], round(1 / (1 / o1 + 1 / 5.5), 2), delta=0.02)
        self.assertGreater(rc.pick_prob(mk["probs"], "1X"), rc.pick_prob(mk["probs"], "1"))

    def test_us_books_ignored(self):
        ev = event("e", "A", "B", NOW, 1.3, 5, 9, books=("draftkings", "fanduel"))
        self.assertIsNone(rc.market_from_event(ev))

    def test_market_points_scale(self):
        self.assertEqual(rc.market_points(0.5), 0)
        self.assertEqual(rc.market_points(0.9), 35)
        self.assertTrue(0 < rc.market_points(0.76) < 35)

    def test_american_odds(self):
        self.assertEqual(rc.to_decimal(-200), 1.5)
        self.assertEqual(rc.to_decimal(150), 2.5)
        self.assertEqual(rc.to_decimal("1,85"), 1.85)


class TestScan(unittest.TestCase):
    def hybrid(self, **kw):
        ko = NOW + timedelta(hours=6)
        fd = {"PL": league(**kw) + [fixture(1, 1, 2, ko), fixture(2, 3, 4, ko + timedelta(hours=1)), fixture(3, 5, 6, ko)]}
        evs = {"PL": [event("e1", "Arsenal FC", "Brentford FC", ko, 1.28, 5.5, 9.5), event("e2", "Bayern", "Freiburg", ko + timedelta(hours=1), 1.25, 6.0, 10.0),
                      event("e3", "Mainz", "Bochum", ko, 2.0, 3.4, 3.6)]}
        return fd, evs

    def test_hybrid_singles(self):
        fd, evs = self.hybrid()
        t = scanner.run_scan(CFG, NOW, "HYBRID", 76, fd, evs)
        self.assertEqual(t["status"], "PENDING", t.get("no_play_reason"))
        self.assertEqual(t["kind"], "singles")
        self.assertGreaterEqual(len(t["legs"]), 1)
        for g in t["legs"]:
            self.assertGreaterEqual(g["odds_median"], 1.20)  # brez zgornje meje
            self.assertGreaterEqual(g["score"], 76)
            self.assertAlmostEqual(sum(g["breakdown"].values()), g["score"], delta=1.5)
            self.assertEqual(g["leg_status"], "PENDING")
            if g["odds_mode"] == "PLAY":
                self.assertGreaterEqual(g["best_odds"], max(g["req_odds"], 1.25))
        self.assertEqual(t["n_play"] + t["n_track"], len(t["legs"]))
        self.assertEqual(t["stake_r"], float(t["n_play"]))  # 1R na igran single
        self.assertEqual(t["play"], t["n_play"] > 0)
        self.assertEqual(len({g["event_id"] for g in t["legs"]}), len(t["legs"]))  # največ 1 single na tekmo
        self.assertEqual(t["id"], "DF-20261217")

    def test_single_qualified_pick_is_enough(self):
        """Prej je bil potreben 2. par za tiket (NO PLAY). Zdaj je en kvalificiran par že single."""
        fd, evs = self.hybrid()
        evs["PL"] = evs["PL"][:1]
        t = scanner.run_scan(CFG, NOW, "HYBRID", 76, fd, evs)
        if any(c["score"] >= 76 for c in scanner.score_candidates(CFG, "HYBRID", scanner.collect_candidates(CFG, NOW, "HYBRID", fd, evs)[0], fd) if not c["veto"]):
            self.assertEqual(t["status"], "PENDING")
            self.assertEqual(len(t["legs"]), 1)

    def test_veto_lost_two(self):
        fd, evs = self.hybrid(fav_losses_last=True)
        t = scanner.run_scan(CFG, NOW, "HYBRID", 76, fd, evs)
        self.assertTrue(any("izgubil zadnji 2" in f["reason"] for f in t["filter_log"]), t["filter_log"])
        self.assertNotIn("Arsenal", " ".join(g["home_team"] for g in t["legs"]))

    def test_veto_rest(self):
        fd, evs = self.hybrid(last_gap_days=0)
        fd["PL"] = [m for m in fd["PL"]]
        t = scanner.run_scan(CFG, NOW, "HYBRID", 76, fd, evs)
        self.assertTrue(any("počitka" in f["reason"] for f in t["filter_log"]), t["filter_log"])
        vetoed = {f["match"].split(" – ")[0] for f in t["filter_log"] if "počitka" in f["reason"]}
        self.assertFalse(vetoed & {g["home_team"] for g in t["legs"]})  # vetiran par nikoli ni single

    def test_threshold_and_no_play(self):
        fd, evs = self.hybrid()
        t = scanner.run_scan(CFG, NOW, "HYBRID", 99, fd, evs)
        self.assertEqual(t["status"], "NO_PLAY")
        self.assertEqual(t["stake_r"], 0.0)
        self.assertEqual(t["legs"], [])
        self.assertIn("Score", t["no_play_reason"])

    def test_market_only(self):
        ko = NOW + timedelta(hours=6)
        evs = {"PL": [event("e1", "Arsenal FC", "Brentford FC", ko, 1.28, 5.5, 9.5), event("e2", "Bayern", "Freiburg", ko, 1.20, 6.5, 11.0)]}
        t = scanner.run_scan(CFG, NOW, "MARKET_ONLY", 76, {}, evs)
        self.assertEqual(t["mode"], "MARKET_ONLY")
        if t["status"] == "PENDING":
            self.assertTrue(all(g["breakdown"]["form"] is None for g in t["legs"]))

    def test_filter_log_has_near_miss(self):
        fd, evs = self.hybrid()
        evs["PL"].append(event("e4", "Mainz", "Bochum", NOW + timedelta(hours=6), 1.14, 8.0, 15.0))
        fd["PL"].append(fixture(4, 5, 6, NOW + timedelta(hours=6)))
        t = scanner.run_scan(CFG, NOW, "HYBRID", 76, fd, evs)
        self.assertLessEqual(len(t["filter_log"]), 5)

    def test_horizon(self):
        ko = NOW + timedelta(hours=40)
        evs = {"PL": [event("e1", "Arsenal FC", "Brentford FC", ko, 1.28, 5.5, 9.5)]}
        cands, _ = scanner.collect_candidates(CFG, NOW, "MARKET_ONLY", {}, evs)
        self.assertEqual(cands, [])

    def test_same_day_only(self):
        """Tekma jutri zvečer (v 28 h) ne sodi v današnji dan – pride v jutrišnji sken."""
        late = datetime(2026, 12, 17, 16, 0, tzinfo=timezone.utc)
        ko = datetime(2026, 12, 18, 20, 0, tzinfo=timezone.utc)
        self.assertFalse(scanner.in_horizon(ko, late, CFG))
        self.assertTrue(scanner.in_horizon(datetime(2026, 12, 17, 20, 0, tzinfo=timezone.utc), late, CFG))


class TestSettle(unittest.TestCase):
    def ticket(self):
        mk = lambda i, code, o, ko: {"event_id": f"e{i}", "lc": "PL", "fd_id": 500 + i, "kickoff": iso(ko), "home_team": f"H{i}", "away_team": f"A{i}", "pick_code": code, "odds": o,
                                      "score": 80, "breakdown": {"market": 25, "form": 20, "goals": 20, "context": 12}, "leg_status": "PENDING", "final_score": None}
        return {"id": "DF-20261217", "date": "2026-12-17", "status": "PENDING", "stake_r": 1.0, "total_odds": 1.8, "avg_score": 80,
                "legs": [mk(1, "1X", 1.2, NOW), mk(2, "1", 1.5, NOW)]}

    def test_results(self):
        self.assertTrue(rc.result_of("1X", 1, 1))
        self.assertFalse(rc.result_of("1", 1, 1))
        self.assertTrue(rc.result_of("X2", 0, 0))
        self.assertTrue(rc.result_of("2", 0, 1))

    def test_win_loss_void(self):
        t = self.ticket()
        t["legs"][0]["leg_status"] = t["legs"][1]["leg_status"] = "WIN"
        rc.recompute_ticket(t, NOW)
        self.assertEqual((t["status"], t["profit_r"]), ("WIN", 0.8))
        t = self.ticket(); t["legs"][0]["leg_status"] = "LOSS"
        rc.recompute_ticket(t, NOW)
        self.assertEqual((t["status"], t["profit_r"]), ("LOSS", -1.0))  # poraz takoj, tudi če je drugi par odprt
        t = self.ticket(); t["legs"][0]["leg_status"] = "WIN"; t["legs"][1]["leg_status"] = "VOID"
        rc.recompute_ticket(t, NOW)
        self.assertEqual((t["status"], t["profit_r"]), ("WIN", 0.2))

    def test_settle_from_football_data(self):
        t = self.ticket()
        hist = {"tickets": [t]}
        ms = [{"id": 501, "utcDate": iso(NOW), "status": "FINISHED", "homeTeam": {"name": "H1"}, "awayTeam": {"name": "A1"}, "score": {"fullTime": {"home": 2, "away": 2}}},
              {"id": 502, "utcDate": iso(NOW), "status": "FINISHED", "homeTeam": {"name": "H2"}, "awayTeam": {"name": "A2"}, "score": {"fullTime": {"home": 1, "away": 0}}}]
        n = settler.settle(hist, NOW + timedelta(hours=3), {"PL": ms})
        self.assertEqual(n, 2)
        self.assertEqual(t["status"], "WIN")
        self.assertEqual(t["legs"][0]["final_score"], "2-2")

    def test_two_hour_rule(self):
        hist = {"tickets": [self.ticket()]}
        self.assertEqual(settler.due_legs(hist, NOW + timedelta(hours=1), 2), [])
        self.assertEqual(len(settler.due_legs(hist, NOW + timedelta(hours=2, minutes=1), 2)), 2)

    def test_no_pending_no_api(self):
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "history.json").write_text('{"tickets":[{"id":"DF-1","date":"2026-12-01","status":"WIN","legs":[{"leg_status":"WIN","kickoff":"2026-12-01T20:00:00Z"}]}]}')
            with mock.patch.object(settler, "DATA", Path(d)), mock.patch.object(settler, "http_get", side_effect=AssertionError("API ne sme biti poklican")):
                self.assertEqual(settler.main([]), 0)

    @staticmethod
    def day(i, legs, kind="singles"):
        t = {"id": f"DF-{i}", "date": f"2026-12-{i:02d}", "kind": kind, "status": "PENDING", "legs": legs, "profit_r": 0.0}
        return rc.recompute_ticket(t)

    @staticmethod
    def leg(st, odds, mode="PLAY", score=80, h=0):
        return {"leg_status": st, "odds": odds, "odds_mode": mode, "score": score, "kickoff": f"2026-12-01T{12 + h:02d}:00:00Z",
                "breakdown": {"market": 30, "form": 20, "goals": 20, "context": 10}}

    def test_day_of_singles(self):
        t = self.day(1, [self.leg("WIN", 1.30), self.leg("WIN", 1.40), self.leg("LOSS", 1.35), self.leg("WIN", 1.50, "TRACK")])
        self.assertEqual(t["profit_r"], -0.3)  # 0.30 + 0.40 - 1 (spremljani se ne štejejo)
        self.assertEqual(t["track_r"], 0.5)
        self.assertEqual(t["status"], "LOSS")
        self.assertEqual(self.day(2, [self.leg("WIN", 1.30), self.leg("PENDING", 1.3)])["status"], "PENDING")
        self.assertEqual(self.day(3, [self.leg("WIN", 1.30, "TRACK")])["status"], "WIN")  # samo spremljano: status po spremljanih
        self.assertEqual(self.day(3, [self.leg("WIN", 1.30, "TRACK")])["profit_r"], 0.0)
        self.assertEqual(self.day(4, [self.leg("VOID", 1.30)])["status"], "VOID")

    def test_old_ticket_still_accumulator(self):
        t = self.day(5, [self.leg("WIN", 1.30), self.leg("WIN", 1.40)], kind=None)
        self.assertEqual((t["status"], t["profit_r"]), ("WIN", 0.82))

    def test_stats(self):
        days = [self.day(1, [self.leg("WIN", 1.30, h=0), self.leg("LOSS", 1.40, h=1)]), self.day(2, [self.leg("LOSS", 1.30, score=70, h=2)]),
                {"id": "DF-3", "date": "2026-12-03", "kind": "singles", "status": "NO_PLAY", "legs": []},
                self.day(4, [self.leg("WIN", 1.50, h=3), self.leg("WIN", 1.25, "TRACK", h=4)])]
        st = rc.compute_stats(days)
        self.assertEqual(st["unit"], "single")
        self.assertEqual((st["wins"], st["losses"], st["no_play_days"]), (3, 2, 1))
        self.assertEqual(st["profit_r"], -0.95)  # 0.3 - 1 - 1 + 0.5 + 0.25
        self.assertEqual(st["roi_pct"], -19.0)
        self.assertEqual(st["max_drawdown_r"], 2.0)
        self.assertEqual((st["best_win_streak"], st["worst_loss_streak"]), (2, 2))
        self.assertEqual(st["equity_curve"][-1]["cum"], -0.95)
        self.assertEqual((st["play"]["settled"], st["play"]["profit_r"]), (4, -1.2))
        self.assertEqual((st["track"]["settled"], st["track"]["profit_r"]), (1, 0.25))
        self.assertEqual(st["avg_score_loss"], 75.0)


class TestImmutable(unittest.TestCase):
    def test_existing_ticket_not_rescanned(self):
        with tempfile.TemporaryDirectory() as d:
            tid = rc.ticket_id(rc.local_date(rc.now_utc()))
            (Path(d) / "history.json").write_text('{"tickets":[{"id":"%s","date":"x","status":"PENDING","legs":[]}]}' % tid)
            env = {"PROPLINE_API_KEY": "x", "FOOTBALL_DATA_KEY": "y"}
            with mock.patch.dict("os.environ", env), mock.patch.object(scanner, "DATA", Path(d)), mock.patch.object(scanner, "http_get", side_effect=AssertionError("brez klicev")):
                self.assertEqual(scanner.main([]), 0)

    def _noplay(self, d, hours_ago, attempts):
        tid = rc.ticket_id(rc.local_date(rc.now_utc()))
        gen = rc.iso(rc.now_utc() - __import__("datetime").timedelta(hours=hours_ago))
        (Path(d) / "history.json").write_text('{"tickets":[{"id":"%s","date":"x","status":"NO_PLAY","generated_at":"%s","attempts":%d,"legs":[]}]}' % (tid, gen, attempts))

    def test_hourly_cron_does_not_waste_calls_on_no_play(self):
        """Samodejni zagon vsako uro: NO_PLAY dan se ne pregleduje znova pred 5 h in ne več kot 2×."""
        env = {"PROPLINE_API_KEY": "x", "FOOTBALL_DATA_KEY": "y"}
        for hours_ago, attempts in ((1, 1), (4.9, 1), (8, 2), (8, 3)):
            with tempfile.TemporaryDirectory() as d:
                self._noplay(d, hours_ago, attempts)
                with mock.patch.dict("os.environ", env), mock.patch.object(scanner, "DATA", Path(d)), mock.patch.object(scanner, "http_get", side_effect=AssertionError("brez klicev")):
                    self.assertEqual(scanner.main([]), 0)

    def test_second_scan_allowed_after_gap_or_manual(self):
        env = {"PROPLINE_API_KEY": "x", "FOOTBALL_DATA_KEY": "y"}
        for hours_ago, args in ((6, []), (0.5, ["--manual"])):
            with tempfile.TemporaryDirectory() as d:
                self._noplay(d, hours_ago, 1)
                with mock.patch.dict("os.environ", env), mock.patch.object(scanner, "DATA", Path(d)), mock.patch.object(scanner, "http_get", side_effect=OSError("brez omrežja")) as hg, \
                        mock.patch.object(scanner.time, "sleep"):
                    scanner.main(args)
                    self.assertTrue(hg.called, f"pregled bi se moral izvesti ({hours_ago} h, {args})")



class TestDailyCap(unittest.TestCase):
    def test_max_play_per_day_by_probability(self):
        ko = NOW + timedelta(hours=6)
        evs = {"PL": [event(f"e{i}", f"Home{i}", f"Away{i}", ko, 1.30 + i * 0.01, 5.0, 9.0) for i in range(6)]}
        cfg = dict(CFG, max_play_per_day=2, req_margin=-0.5)
        t, recs = scanner.run_scan_full(cfg, NOW, "MARKET_ONLY", 0, {}, evs)
        play = [g for g in t["legs"] if g["odds_mode"] == "PLAY"]
        self.assertEqual(len(play), 2)
        self.assertEqual(t["n_play"], 2)
        top = sorted(t["legs"], key=lambda g: -g["true_prob"])[:2]
        self.assertEqual({g["event_id"] for g in play}, {g["event_id"] for g in top})
        capped = [r for r in recs if r["stage"] == "SELECTED" and r["odds_mode"] == "TRACK"]
        self.assertTrue(all("Dnevna omejitev" in (r["reason"] or "") for r in capped))


class TestNoUpperOddsLimit(unittest.TestCase):
    def test_high_odds_pick_not_rejected_for_price(self):
        ko = NOW + timedelta(hours=6)
        cfg = dict(CFG, min_prob=0.5, odds_min=1.5)  # 1X (1.23) izpade, ostane zmaga @1.82
        evs = {"PL": [event("e9", "Arsenal FC", "Brentford FC", ko, 1.80, 3.8, 4.5)]}
        cands, rej = scanner.collect_candidates(cfg, NOW, "MARKET_ONLY", {}, evs)
        self.assertTrue(any(c["odds"] >= 1.56 for c in cands), (cands, rej))
        self.assertFalse(any("nad" in r["reason"] for r in rej))


class TestOddsAndCandidates(unittest.TestCase):
    def test_odds_decision(self):
        self.assertEqual(scanner.odds_decision(1.35, 1.30), ("PLAY", 1.35, 1.30))      # najvišja >= zahtevana: igra po najvišji
        self.assertEqual(scanner.odds_decision(1.25, 1.30), ("TRACK", 1.30, 1.30))     # pod zahtevano: samo spremljanje po pošteni
        self.assertEqual(scanner.odds_decision(1.30, 1.30)[0], "PLAY")                 # enako = ok
        self.assertEqual(scanner.odds_decision(1.32, 1.30, 0.05)[0], "TRACK")          # z rezervo 5 % zahtevana 1.37
        self.assertEqual(scanner.odds_decision(None, 1.30)[0], "TRACK")
        self.assertEqual(scanner.odds_decision(1.24, 1.20, 0.0, 1.25)[0], "TRACK")     # pod minimalno kvoto 1.25: ne igra
        self.assertEqual(scanner.odds_decision(1.25, 1.20, 0.0, 1.25)[0], "PLAY")
        self.assertEqual(scanner.odds_decision(1.30, 1.32, -0.02, 1.25)[:1], ("PLAY",))   # toleranca 2 %: zahtevana 1.29
        self.assertEqual(scanner.odds_decision(1.28, 1.32, -0.02, 1.25)[0], "TRACK")
        self.assertEqual(scanner.odds_decision(1.24, 1.26, -0.02, 1.25)[0], "TRACK")      # pod 1.25 nikoli

    def run_full(self):
        ko = NOW + timedelta(hours=6)
        fd = {"PL": league() + [fixture(1, 1, 2, ko), fixture(2, 3, 4, ko + timedelta(hours=1)), fixture(3, 5, 6, ko)]}
        evs = {"PL": [event("e1", "Arsenal FC", "Brentford FC", ko, 1.28, 5.5, 9.5), event("e2", "Bayern", "Freiburg", ko + timedelta(hours=1), 1.25, 6.0, 10.0),
                      event("e3", "Mainz", "Bochum", ko, 1.27, 5.0, 8.0)]}
        return scanner.run_scan_full(CFG, NOW, "HYBRID", 70, fd, evs)

    def test_every_candidate_logged(self):
        t, recs = self.run_full()
        self.assertGreaterEqual(len(recs), len(t["legs"]))
        for r in recs:
            for k in ("best_odds", "fair_odds", "req_odds", "odds", "odds_mode", "stage", "true_prob", "leg_status"):
                self.assertIn(k, r)
            self.assertEqual(r["leg_status"], "PENDING")
            self.assertEqual(r["odds"], r["best_odds"] if r["odds_mode"] == "PLAY" else r["fair_odds"])
        sel = [r for r in recs if r["stage"] == "SELECTED"]
        self.assertEqual(len(sel), len(t["legs"]))
        self.assertTrue(all(r["ticket_id"] == t["id"] for r in sel))
        for g in t["legs"]:
            self.assertIn(g["odds_mode"], ("PLAY", "TRACK"))
            self.assertEqual(g["odds"], g["best_odds"] if g["odds_mode"] == "PLAY" else g["fair_odds"])
        self.assertEqual(t["play"], any(g["odds_mode"] == "PLAY" for g in t["legs"]))

    def test_merge_candidates_keeps_started(self):
        _, recs = self.run_full()
        old = dict(recs[0], id="2026-12-16|x|1", scan_date="2026-12-16", event_id="old-match")  # druga (starejša) tekma ostane
        log = scanner.merge_candidates({"entries": [old]}, recs, NOW, "2026-12-17")
        self.assertIn(old, log["entries"])
        again = scanner.merge_candidates(log, recs, NOW, "2026-12-17")
        self.assertEqual(len(again["entries"]), len(log["entries"]))  # ni podvajanja

    def test_settle_candidates_and_stats(self):
        _, recs = self.run_full()
        for r in recs:
            r["fd_id"] = None
        hist = {"tickets": [], "_cands": recs}
        ms = [{"id": 1, "utcDate": r["kickoff"], "status": "FINISHED", "homeTeam": {"name": r["home_team"]}, "awayTeam": {"name": r["away_team"]},
               "score": {"fullTime": {"home": 2, "away": 0}}} for r in recs]
        n = settler.settle(hist, NOW + timedelta(hours=12), {"PL": ms})
        self.assertGreaterEqual(n, len(recs))
        st = rc.compute_stats([], recs)
        self.assertEqual(st["candidates"]["settled"], len(recs))
        self.assertEqual(st["candidates"]["wins"], len(recs))
        self.assertGreater(st["candidates"]["roi_best_pct"], 0)

    def test_play_stats_subset(self):
        lg = lambda st, o, m, h: {"leg_status": st, "odds": o, "odds_mode": m, "score": 80, "kickoff": f"2026-12-01T1{h}:00:00Z"}
        d = rc.recompute_ticket({"id": "DF-1", "date": "2026-12-01", "kind": "singles", "status": "PENDING", "legs": [lg("WIN", 1.8, "PLAY", 1), lg("LOSS", 1.3, "TRACK", 2), lg("LOSS", 1.3, "PLAY", 3)]})
        st = rc.compute_stats([d])
        self.assertEqual(st["settled"], 3)
        self.assertEqual(st["play"]["settled"], 2)
        self.assertEqual(st["play"]["profit_r"], -0.2)

    def test_update_log(self):
        import tempfile
        t, recs = self.run_full()
        e = rc.scan_update_entry(NOW, "HYBRID", t, recs, 9, 3, {"propline": 4})
        self.assertEqual(e["mode"], "scan")
        self.assertEqual(e["candidates"], len(recs))
        self.assertEqual(e["fixtures"], 9)
        self.assertLessEqual(len(e["cands"]), 12)
        with tempfile.TemporaryDirectory() as d:
            old = rc.DATA
            rc.DATA = Path(d)
            try:
                for i in range(45):
                    rc.append_update(dict(e, at=f"2026-12-{(i % 28) + 1:02d}T10:{i:02d}:00Z"))
                self.assertLessEqual(len(rc.read_json(Path(d) / "updates.json", {})["entries"]), 40)
            finally:
                rc.DATA = old



class TestPlayLabel(unittest.TestCase):
    """Izločen kandidat (pod pragom Score) ni nikoli »igra«, tudi če je kvota dosežena (primer Frosinone – Lazio)."""

    def test_below_score_with_good_odds_is_not_play(self):
        e = {"stage": "BELOW_SCORE", "odds_mode": "PLAY", "leg_status": "WIN", "true_prob": .7, "best_odds": 1.43, "fair_odds": 1.42, "odds": 1.43}
        self.assertFalse(rc.is_play(e))
        self.assertEqual(rc.cand_stats([e])["play_settled"], 0)

    def test_selected_with_good_odds_is_play(self):
        self.assertTrue(rc.is_play({"stage": "SELECTED", "odds_mode": "PLAY"}))
        self.assertFalse(rc.is_play({"stage": "SELECTED", "odds_mode": "TRACK"}))
        self.assertTrue(rc.is_play({"odds_mode": "PLAY"}))  # par s tiketa nima polja stage


class TestMinScoreArg(unittest.TestCase):
    """Workflow lahko poda prazen prag – takrat velja config.json (70)."""

    def run_main(self, args):
        with mock.patch.dict("os.environ", {"PROPLINE_API_KEY": "", "FOOTBALL_DATA_KEY": ""}):
            return scanner.main(args)

    def test_empty_and_bad_values_do_not_crash(self):
        for args in (["--min-score", ""], ["--min-score", "abc"], ["--min-score", "80"], []):
            self.assertEqual(self.run_main(args), 0)



class TestDedupe(unittest.TestCase):
    """Ista tekma iz dveh zaporednih pregledov (28 h horizont) ostane samo enkrat – zadnji pregled."""

    def e(self, day, stage="BELOW_SCORE", eid="997391", pick="X2"):
        return {"id": f"{day}-{eid}-{pick}", "event_id": eid, "pick_code": pick, "scan_date": day, "scanned_at": day + "T07:23:00Z",
                "stage": stage, "leg_status": "PENDING", "kickoff": "2026-12-20T15:15:00Z"}

    def test_latest_scan_wins(self):
        out = scanner.dedupe_entries([self.e("2026-12-19"), self.e("2026-12-20")])
        self.assertEqual([x["scan_date"] for x in out], ["2026-12-20"])

    def test_ticket_entry_is_kept(self):
        out = scanner.dedupe_entries([self.e("2026-12-19", "SELECTED"), self.e("2026-12-20", "DUP")])
        self.assertEqual([(x["scan_date"], x["stage"]) for x in out], [("2026-12-19", "SELECTED")])

    def test_different_matches_untouched(self):
        self.assertEqual(len(scanner.dedupe_entries([self.e("2026-12-19"), self.e("2026-12-20", eid="1")])), 2)


if __name__ == "__main__":
    unittest.main()
