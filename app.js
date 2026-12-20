/* DailyFold by RAXDEV – PWA brez ogrodij, brez strežnika.
   Podatki: data/today.json, data/history.json, data/stats.json, data/meta.json (jih piše GitHub Actions bot).
   Design: povzet po GoalCompound (tema Mat), v mat temno rdeči. Brez API ključev v tej kodi. */
"use strict";

const LS_UI = "rt.ui1";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fx = (x, d = 2) => (x == null || isNaN(x) ? "—" : Number(x).toFixed(d));
const sgn = (x, d = 2) => (x > 0 ? "+" : "") + fx(x, d);
const cls = x => (x > 0 ? "pos" : x < 0 ? "neg" : "");
const localDate = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
let LOC = "sl-SI";
const dShort = d => new Date(d + "T12:00:00").toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "numeric" });
const dLong = d => { const s = new Date(d + "T12:00:00").toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); };
const hm = iso => { const d = new Date(iso); return isNaN(d) ? "—" : d.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" }); };
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Izmišljeni grbi klubov (povzeto po GoalCompound) */
const initials = n => { const w = String(n).replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)).toUpperCase(); };
const hue = n => [...String(n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 17);
/* Izmišljeni grbi: ščit z monogramom v barvah kluba (znani klubi iz tabele, ostali iz imena) */
const CLUB_COLORS = [
  [/manchester u|man u/, "#DA291C", "#FBE122"], [/manchester c|man c/, "#6CABDD", "#FFFFFF"], [/liverpool/, "#C8102E", "#FFFFFF"], [/arsenal/, "#EF0107", "#FFFFFF"],
  [/chelsea/, "#034694", "#FFFFFF"], [/tottenham|spurs/, "#132257", "#FFFFFF"], [/newcastle/, "#241F20", "#FFFFFF"], [/aston villa/, "#670E36", "#95BFE5"],
  [/west ham/, "#7A263A", "#1BB1E7"], [/everton/, "#003399", "#FFFFFF"], [/leeds/, "#FFCD00", "#1D428A"], [/leicester/, "#003090", "#FDBE11"],
  [/sunderland/, "#EB172B", "#FFFFFF"], [/sheffield w/, "#1C4E9D", "#FFFFFF"], [/sheffield u/, "#EE2737", "#FFFFFF"], [/brighton/, "#0057B8", "#FFFFFF"],
  [/wolves|wolverhampton/, "#FDB913", "#231F20"], [/forest/, "#DD0000", "#FFFFFF"], [/fulham/, "#FFFFFF", "#111111"], [/palace/, "#1B458F", "#C4122E"],
  [/brentford/, "#E30613", "#FFFFFF"], [/bournemouth/, "#DA291C", "#111111"], [/inter(?! ?(?:miami|lasa))|internazionale/, "#0068A8", "#111111"], [/milan/, "#FB090B", "#111111"],
  [/juventus/, "#111111", "#FFFFFF"], [/napoli/, "#12A0D7", "#FFFFFF"], [/roma/, "#8E1F2F", "#F0BC42"], [/lazio/, "#87D8F7", "#FFFFFF"],
  [/atalanta/, "#1E71B8", "#111111"], [/fiorentina/, "#4B2E83", "#FFFFFF"], [/barcelona/, "#A50044", "#004D98"], [/real madrid/, "#FFFFFF", "#FEBE10"],
  [/atletico/, "#CB3524", "#272E61"], [/sevilla/, "#FFFFFF", "#D4021D"], [/valencia/, "#FFFFFF", "#EE8707"], [/villarreal/, "#FBE10F", "#005187"],
  [/betis/, "#0BB363", "#FFFFFF"], [/sociedad/, "#0067B1", "#FFFFFF"], [/athletic|bilbao/, "#EE2523", "#FFFFFF"], [/almeria/, "#EE1119", "#FFFFFF"],
  [/albacete/, "#FFFFFF", "#C8102E"], [/bayern/, "#DC052D", "#0066B2"], [/dortmund/, "#FDE100", "#111111"], [/leverkusen/, "#E32221", "#111111"],
  [/leipzig/, "#DD0741", "#FFFFFF"], [/frankfurt/, "#E1000F", "#111111"], [/stuttgart/, "#FFFFFF", "#E32219"], [/freiburg/, "#E2001A", "#111111"],
  [/union berlin/, "#EB1923", "#FFD700"], [/psg|paris/, "#004170", "#DA291C"], [/marseille/, "#2FAEE0", "#FFFFFF"], [/lyon/, "#1D3C8F", "#DA291C"],
  [/monaco/, "#E71D2B", "#FFFFFF"], [/lille/, "#E01E13", "#1B2C5B"], [/ajax/, "#D2122E", "#FFFFFF"], [/psv/, "#E2001A", "#FFFFFF"],
  [/feyenoord/, "#EE1C25", "#FFFFFF"], [/benfica/, "#E30613", "#FFFFFF"], [/porto/, "#003B8E", "#FFFFFF"], [/sporting/, "#00855F", "#FFFFFF"],
  [/braga/, "#E2001A", "#FFFFFF"], [/celtic/, "#16A34A", "#FFFFFF"], [/rangers/, "#1B458F", "#C4122E"], [/galatasaray/, "#F47920", "#A90432"],
  [/fenerbahce/, "#FFED00", "#00205B"], [/besiktas/, "#111111", "#FFFFFF"], [/olympiacos/, "#E30613", "#FFFFFF"], [/panathinaikos/, "#0A7D3E", "#FFFFFF"],
  [/brann/, "#E2001A", "#FFFFFF"], [/gilloise/, "#FFD500", "#1A3C8C"], [/anderlecht/, "#5B2C83", "#FFFFFF"], [/brugge/, "#0A3C8C", "#111111"], [/genk/, "#0A5CB8", "#FFFFFF"],
];
const clubColors = n => {
  const k = String(n).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const [re, a, b] of CLUB_COLORS) if (re.test(k)) return [a, b];
  const h = hue(n); return [`hsl(${h} 58% 40%)`, `hsl(${(h + 150) % 360} 20% 92%)`];
};
let crestN = 0;
const av = (name, cls = "") => {
  const [c1, c2] = clubColors(name), id = "cr" + (++crestN), pat = hue(name) % 4;
  const L = "M16 1 2 5v14c0 9 7 15 14 18z", R = "M16 1l14 4v14c0 9-7 15-14 18z", S = "M16 1 30 5v14c0 9-7 15-14 18C9 34 2 28 2 19V5z";
  const art = pat === 0 ? `<path d="${L}" fill="${c1}"/><path d="${R}" fill="${c2}"/>`
    : pat === 1 ? `<path d="${S}" fill="${c1}"/><rect x="0" y="14" width="32" height="9" fill="${c2}" clip-path="url(#${id})"/>`
    : pat === 2 ? `<path d="${S}" fill="${c1}"/><path d="M0 12l16 9 16-9v8L16 29 0 20z" fill="${c2}" clip-path="url(#${id})"/>`
    : `<path d="${S}" fill="${c1}"/><rect x="10" y="0" width="6" height="38" fill="${c2}" clip-path="url(#${id})"/><rect x="22" y="0" width="6" height="38" fill="${c2}" clip-path="url(#${id})"/>`;
  return `<span class="av crest ${cls}"><svg viewBox="0 0 32 38" aria-hidden="true"><defs><clipPath id="${id}"><path d="${S}"/></clipPath></defs>${art}
    <path d="${S}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6"/><text x="16" y="25" text-anchor="middle" class="ct">${esc(initials(name))}</text></svg></span>`;
};
const team = (name, me) => `<div class="tm${me ? " me" : ""}">${av(name)}<b>${esc(name)}</b></div>`;

const ICON = {
  ticket: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M13 7v10" stroke-dasharray="2 2.2"/></svg>`,
  copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="3"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>`,
  filter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20 9 13l4 3 8-10"/><path d="M15 6h6v6"/></svg>`,
  log: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
  calm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/></svg>`,
  scale: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
};
const ch = (ic, title, extra = "") => `<div class="ch"><span class="ic">${ICON[ic]}</span><b>${title}</b>${extra}</div>`;
const emptyCard = (ic, ti, s) => `<div class="card empty"><div class="big">${ICON[ic]}</div><b>${ti}</b><p class="muted small">${s}</p></div>`;

/* ================================================================== STANJE */
let UI = Object.assign({ src: "live", tab: "today", filt: "Vsi" }, (() => { try { return JSON.parse(localStorage.getItem(LS_UI)) || {}; } catch { return {}; } })());
const saveUI = () => { try { localStorage.setItem(LS_UI, JSON.stringify(UI)); } catch {} };
let LIVE = null;                        // LIVE = {today, history, stats, meta} ali null, če podatkov ni
const EMPTY = { today: { status: "EMPTY" }, history: { tickets: [] }, stats: null, meta: {}, cands: [] };
const isDemo = () => false;
const S = () => LIVE || EMPTY;

/* ================================================================== STATISTIKA (ista logika kot scripts/rt_common.py: 1R na single) */
const FMAX = { market: 35, form: 25, goals: 25, context: 15 };
const isSD = t => t?.kind === "singles";                              // dan s singli (od v2.0.0); stari dnevi so tiketi
const gPlay = g => (g.odds_mode ?? g.mode) === "PLAY";
const dayLegs = tickets => tickets.filter(isSD).flatMap(t => (t.legs || []).map(g => ({ ...g, _date: t.date })));
const inSk = (g, mode) => mode === "all" || (mode === "play") === gPlay(g);
function computeStats(tickets, mode = "all") {
  const sg = dayLegs(tickets).filter(g => inSk(g, mode)).sort((a, b) => (a.kickoff || "").localeCompare(b.kickoff || ""));
  const done = sg.filter(g => g.leg_status === "WIN" || g.leg_status === "LOSS");
  const w = done.filter(g => g.leg_status === "WIN"), l = done.filter(g => g.leg_status === "LOSS");
  let cum = 0, peak = 0, dd = 0; const curve = [{ date: "start", cum: 0 }];
  done.forEach(g => { cum += g.leg_status === "WIN" ? g.odds - 1 : -1; peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); curve.push({ date: g._date, cum: +cum.toFixed(2) }); });
  let bw = 0, bl = 0, cw = 0, cl = 0; done.forEach(g => { if (g.leg_status === "WIN") { cw++; cl = 0; } else { cl++; cw = 0; } bw = Math.max(bw, cw); bl = Math.max(bl, cl); });
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const fac = (arr, k) => avg(arr.map(g => g.breakdown?.[k]).filter(v => v != null));
  const factors = {}; Object.keys(FMAX).forEach(k => { factors[k] = { win: +fac(w, k).toFixed(1), loss: +fac(l, k).toFixed(1) }; });
  return {
    settled: done.length, wins: w.length, losses: l.length, pending: sg.filter(g => g.leg_status === "PENDING").length, no_play_days: tickets.filter(t => t.status === "NO_PLAY").length,
    profit_r: +cum.toFixed(2), roi_pct: done.length ? +(cum / done.length * 100).toFixed(1) : 0, hit_rate_pct: done.length ? +(w.length / done.length * 100).toFixed(1) : 0,
    max_drawdown_r: +dd.toFixed(2), avg_odds: +avg(done.map(g => g.odds)).toFixed(2), best_win_streak: bw, worst_loss_streak: bl,
    avg_score_win: +avg(w.map(g => g.score).filter(v => v != null)).toFixed(1), avg_score_loss: +avg(l.map(g => g.score).filter(v => v != null)).toFixed(1), factors, equity_curve: curve,
  };
}

/* ================================================================== UI: komponente */
const statusChip = s => `<span class="chip ${s === "WIN" ? "ok" : s === "LOSS" ? "bad" : s === "PENDING" ? "pend" : "none"}">${s === "NO_PLAY" ? "NO PLAY" : s}</span>`;
const demoStrip = () => "";
const fmtDT = iso => { const d = new Date(iso); return isNaN(d) ? "—" : d.toLocaleString(LOC, { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }); };
function newsEntries() {
  const s = S(), e = (s.updates || []).slice();
  if (e.length) return e;
  const m = s.meta || {}, t = s.today;                                   // stari podatki brez updates.json: sestavi vnos iz meta + današnjega tiketa
  if (!m.last_run) return [];
  const c = (s.cands || []).filter(x => t && x.scan_date === t.date).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).slice(0, 12)
    .map(r => ({ id: r.id, home: r.home_team, away: r.away_team, league: r.league, kickoff: r.kickoff, k: r.pick_code, odds: r.odds, mode: r.odds_mode, score: r.score, stage: r.stage }));
  return [{ at: m.last_run, mode: m.mode || "scan", scan_mode: m.scan_mode, candidates: m.candidates ?? c.length, status: t?.status, play: t?.play, kind: t?.kind, n_play: t?.n_play, n_track: t?.n_track, legs: t?.legs?.length || 0, avg_score: t?.avg_score, reason: t?.no_play_reason, cands: c, results: [] }];
}
const GO_ARROW = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
/* ---- urnik (isti kot v .github/workflows/daily_scan.yml): poskus vsako uro ob :23 od 06:23 do 16:23 UTC,
   dokler singli dneva niso objavljeni; NO_PLAY dan še enkrat najprej 5 h po prvem pregledu. Obračun vsako uro ob :45. ---- */
const APP_VERSION = "2.0.8";
const SCAN_H = [6, 16], SCAN_M = 23, RESCAN_GAP_H = 5;
const slot = (base, dd, h) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + dd, h, SCAN_M));
/* naslednji pregled tekem: danes ni singlov -> naslednja ura; singli (ali oba poskusa) že so -> jutri zjutraj */
function nextScan(now = new Date()) {
  const t = S().today, today = t && t.date === localDate() ? t : null;
  let from = now;
  if (today && today.status !== "NO_PLAY") from = null;
  else if (today) {
    if ((today.attempts || 1) >= 2) from = null;
    else from = new Date(Math.max(now, new Date(today.generated_at).getTime() + RESCAN_GAP_H * 3600e3));
  }
  if (from) for (let h = SCAN_H[0]; h <= SCAN_H[1]; h++) { const x = slot(from, 0, h); if (x > from && localDate(x) === localDate(now)) return x; }
  for (let d = 1; d < 3; d++) { const x = slot(now, d, SCAN_H[0]); if (localDate(x) !== localDate(now)) return x; }
}
const hhmm = d => d.toLocaleTimeString(LOC, { hour: "2-digit", minute: "2-digit" });
const dayHm = iso => { const d = new Date(iso); if (isNaN(d)) return "—"; const t = localDate(), dd = localDate(d), tm = localDate(new Date(Date.now() + 864e5));
  return (dd === t ? "danes" : dd === tm ? "jutri" : d.toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "numeric" })) + " " + hhmm(d); };
const nextScanTxt = () => { const n = nextScan(); return (localDate(n) === localDate() ? "danes ob " : "jutri ob ") + hhmm(n); };
function updBanner() {
  const s = S(), m = s.meta || {}, at = m.last_run || s.today?.generated_at;
  if (!at) return `<div class="upd" data-news role="button" tabindex="0"><span class="liveDot"></span><div><b>Čaka na prvi pregled tekem</b><div class="small muted">Naslednji samodejni pregled: ${esc(nextScanTxt())}</div></div><span class="upd-go">${GO_ARROW}</span></div>`;
  const dt = new Date(at), old = Date.now() - dt.getTime() > 30 * 3600e3;
  const when = dt.toLocaleString(LOC, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const open = dayLegs(s.history.tickets).filter(g => g.leg_status === "PENDING").length;
  const sub = [`naslednji pregled ${nextScanTxt()}`, open ? `${open} ${plural(open, "odprt single", "odprta singla", "odprti singli", "odprtih singlov")} · rezultati se preverijo vsako uro` : null].filter(Boolean).join(" · ");
  return `<div class="upd${old ? " old" : ""}" data-news role="button" tabindex="0"><span class="liveDot ${old ? "" : "live"}"></span><div><b>Zadnja posodobitev: ${esc(when)}</b>${isNewScan() && !old ? ` <span class="newb">NOVO</span>` : ""}${old ? ` <span class="chip warn">starejše od 30 h – preveri Actions</span>` : ""}
    <div class="small muted">${esc(sub)}</div></div><span class="upd-go">${GO_ARROW}</span></div>`;
}
/* NOVO: nov sken (novi singli ali kandidati), ki ga uporabnik še ni odprl */
const LS_SEEN = "rt.seen1";
const scanAt = () => S().today?.generated_at || "";
const isNewScan = () => { try { return !!scanAt() && localStorage.getItem(LS_SEEN) !== scanAt(); } catch { return false; } };
function newsToday() {
  const t = S().today;
  if (!t || !t.id || t.status === "EMPTY") return "";
  const stale = t.date !== localDate(), my = mine(t.id), cands = todayCands(t);
  const legs = t.status === "PENDING" ? t.legs || [] : [], pl = legs.filter(gPlay);
  const nTrack = cands.length - pl.length;
  const head = stale ? "Današnji singli še niso objavljeni"
    : my ? `Današnje single si že ${my.kind === "play" ? "odigral" : "spremljal"} ✓`
    : pl.length ? `Igraj ${pl.length} ${plural(pl.length, "single", "singla", "single", "singlov")} · 1R vsak`
    : legs.length ? "Singli samo za spremljanje (kvote prenizke)"
    : t.status === "NO_PLAY" ? "Danes ne igraj – ni kvalificiranih singlov" : `Singli dneva · ${t.status}`;
  return `<button class="nw-today${pl.length && !my && !stale ? " play" : ""}" data-gocands="${pl.length ? "play" : "track"}">
    <span class="nw-today-h"><span><small>${stale ? "Zadnji singli" : "Danes"}</small><b>${esc(head)}</b></span><span class="btn sm">Odpri kandidate ${GO_ARROW}</span></span>
    ${!stale && !my ? pl.map(g => `<span class="nw-today-l"><span>${esc(g.home_team)} – ${esc(g.away_team)}</span><b class="mono">${esc(g.pick_code)} @ ${fx(g.best_odds ?? g.odds)}</b></span>`).join("") : ""}
    ${!stale ? `<span class="small muted">${pl.length ? `${pl.length} za igro · ` : ""}${Math.max(0, nTrack)} samo za spremljanje</span>` : ""}
  </button><div class="nw-h" style="margin:4px 0 2px">Zgodovina posodobitev</div>`;
}
function renderNews() {
  const es = newsEntries(), m = S().meta || {};
  const body = es.length ? es.map((e, i) => {
    const scan = e.mode !== "settle";
    const meta = [scan ? "Sken tekem" : "Obračun rezultatov", scan && e.scan_mode ? `način ${e.scan_mode}` : null, scan && e.leagues != null ? `pregledanih ${e.leagues} lig${e.fixtures != null ? ` (${e.fixtures} tekem)` : ""}` : null,
      scan && e.candidates != null ? `${e.candidates} kandidatov` : null, !scan ? `obračunanih ${e.settled || 0} parov${e.settled_candidates ? ` · ${e.settled_candidates} kandidatov` : ""}` : null].filter(Boolean).join(" · ");
    const st = scan ? `<div class="nw-st">${statusChip(e.status || "NO_PLAY")}${e.status === "PENDING" ? ` <span class="chip ${e.play ? "ok" : "pend"}">${e.play ? "IGRA" : "SPREMLJANJE"}</span> ${e.kind === "singles" ? `<span class="small muted">${e.n_play || 0} ${plural(e.n_play || 0, "single", "singla", "singli", "singlov")} za igro · ${e.n_track || 0} spremljanje · Ø Score ${esc(e.avg_score)}</span>` : `<b class="mono">${fx(e.total_odds)}</b> <span class="small muted">· ${e.legs} pari (tiket) · Ø Score ${esc(e.avg_score)}</span>`}` : ` <span class="small muted">${esc(e.reason || "Danes ni dovolj kakovostnih tekem.")}</span>`}</div>` : "";
    const cands = (e.cands || []).length ? `<div class="nw-h">Najdeni kandidati (klikni za dnevnik)</div>${e.cands.map(c => { const q = c.stage !== "VETO" && c.score != null && c.score >= MS() && ["SELECTED", "POOL", "NOT_TOP", "DUP"].includes(c.stage), ok = (c.mode ?? c.odds_mode) === "PLAY";
      const st = isPlay(c) ? pill("st play", "● " + LL("ZA SINGLE", "SINGLE")) : q && ok ? pill("st single", LL("KVALIFICIRAN", "QUALIFIED")) : q ? pill("st chk", LL("KVOTA PRENIZKA", "ODDS TOO LOW")) : c.stage === "BELOW_SCORE" && c.score >= 70 ? pill("st near", LL("BLIZU PRAGA", "NEAR MISS")) : pill("st out", LL("IZLOČEN", "OUT"));
      return `<button class="nw-c${isPlay(c) ? " p" : ""}" data-ncand="${esc(c.id)}"><span class="mono k">${esc(c.k)}</span><span class="m"><b>${esc(c.home)} – ${esc(c.away)}</b><small>${esc(c.league)} · ${esc(hm(c.kickoff))}</small><span class="pills">${st}${scPill(c.score)}</span></span>${pill("odd", "@ " + fx(c.odds))}</button>`; }).join("")}` : "";
    const res = (e.results || []).length ? `<div class="nw-h">Obračunano</div>${e.results.map(r => `<div class="nw-r ${esc(r.result)}"><span class="mono ic">${r.result === "WIN" ? "✓" : r.result === "LOSS" ? "✗" : "–"}</span><span class="m"><b>${esc(r.home)} – ${esc(r.away)}</b><small>${esc(r.ticket_id)} · ${esc(r.k)}${r.odds ? " @ " + fx(r.odds) : ""}</small></span>${pill("fs " + (r.result === "WIN" ? "won" : r.result === "LOSS" ? "lost" : ""), esc(r.score || "–"))}${r.odds && (r.result === "WIN" || r.result === "LOSS") ? pill("res " + (r.result === "WIN" ? "won" : "lost"), (r.result === "WIN" ? sgn(r.odds - 1) : "−1.00") + " R") : ""}</div>`).join("")}` : "";
    return `<div class="nw-e"><div class="row"><b>${esc(fmtDT(e.at))}</b>${i === 0 && scan && e.status ? `<button class="nw-link" data-gotab="today">Odpri single →</button>` : ""}</div><div class="small muted">${esc(meta)}</div>${st}${cands}${res}</div>`;
  }).join("") : `<div class="empty"><p class="muted small">Še ni zabeleženih posodobitev. Prvi sken se izvede z Actions → daily_scan → Run workflow.</p></div>`;
  $("#newsIn").innerHTML = `<div class="nw-top"><div><h2 style="margin:0">Novosti</h2><p class="sub" style="margin:4px 0 0">Zadnje posodobitve, pregledane tekme in obračunani rezultati.${m.version ? ` <span class="mono">v${esc(m.version)}</span>` : ""}</p></div><button class="btn ghost sm" data-close>Zapri</button></div>${newsToday()}<div class="nw-list">${body}</div>`;
}
function openNews() {
  renderNews(); const g = $("#news"); g.hidden = false; g.scrollTop = 0;
  if (isNewScan()) { try { localStorage.setItem(LS_SEEN, scanAt()); } catch {} renderToday(); }
}
function goCands(sec, candId) {
  $("#news").hidden = true; go("today");
  setTimeout(() => {
    const row = candId ? $("#c-" + String(candId).replace(/[^\w-]/g, "_")) : null;
    if (row) { row.open = true; row.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const el = $("#sec-" + sec) || $("#sec-track"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 60);
}

/* preprosto ime izbire: 1 = zmaga domačih, 2 = zmaga gostov, 1X / X2 = ekipa ne izgubi */
const pickPlain = (code, h, a) => ({ "1": `Zmaga ${h}`, "2": `Zmaga ${a}`, "1X": `${h} ne izgubi`, "X2": `${a} ne izgubi` }[code] || code);
/* okvir igranega dogodka po izidu: zadel = zelen, zgrešil = rdeč, storniran = rumen */
const rsCls = (played, st) => played && ["WIN", "LOSS", "VOID"].includes(st) ? " rs-" + st : "";
const minOdds = g => { const r = g.req_odds ?? g.fair_odds ?? (g.true_prob ? 1 / g.true_prob : null); return r == null ? null : Math.max(r, g.min_odds || 0); };
const LEG_TXT = { WIN: "zadel", LOSS: "ni zadel", VOID: "razveljavljen", PENDING: "čaka" };
function legCard(g, i) {
  const bd = g.breakdown || {}, side = g.pick_code === "1" || g.pick_code === "1X" ? "H" : "A", p = Math.round(g.true_prob * 100);
  const names = { market: "TRG", form: "FORMA", goals: "GOLI", context: "POČITEK" };
  const bars = Object.keys(FMAX).map(k => bd[k] == null ? `<div class="na">${names[k]} –<i></i></div>` : `<div>${names[k]} <b>${fx(bd[k], 1)}</b><i><s style="width:${Math.min(100, bd[k] / FMAX[k] * 100)}%"></s></i></div>`).join("");
  const st = g.leg_status || "PENDING", ok = g.odds_mode === "PLAY";
  return `<article class="card act leg lg-${esc(st)}${rsCls(ok, st)}" style="--i:${i}">
    <div class="pk-top"><span>${esc(g.league)} · <span class="mono">${esc(dayHm(g.kickoff))}</span></span>${st !== "PENDING" ? `<span class="chip ${st === "WIN" ? "ok" : st === "LOSS" ? "bad" : "none"}">${LEG_TXT[st]}${g.final_score ? " · " + esc(g.final_score) : ""}</span>` : `<span class="scoreTag">OCENA ${esc(g.score)}/100</span>`}</div>
    <div class="teams">${team(g.home_team, side === "H")}<span class="vs">VS</span>${team(g.away_team, side === "A")}</div>
    <div class="pk-main">
      <div class="ring sm" style="--p:${p}"><div><b>${p}%</b><span>verj.</span></div></div>
      <div class="pk-sel" style="flex:1"><span class="small muted">Stava</span><b>${esc(pickPlain(g.pick_code, g.home_team, g.away_team))}</b></div>
      <span class="pcode">${esc(g.pick_code)}</span>
    </div>
    <div class="minodds ${ok ? "ok" : "lo"}"><div><span>Zahtevana kvota (igraj, če jo dosežeš)</span><b class="mono">${fx(minOdds(g))}</b></div>
      <div><span>Najvišja najdena kvota</span><b class="mono">${g.best_odds != null ? fx(g.best_odds) : "—"}</b>${g.best_book ? `<small>${esc(g.best_book)}</small>` : ""}</div>
      <p>${ok ? "✓ Kvota je dovolj visoka – single za igro, vložek 1R." : "✕ Najvišja kvota je prenizka – ta single se samo spremlja."}</p></div>
    <details class="why"><summary>Zakaj ta par? (ocena ${esc(g.score)}/100)</summary><div><div class="bars">${bars}</div>
    ${(g.badges || []).length ? `<div class="badges">${g.badges.map(b => `<span>${esc(b)}</span>`).join("")}</div>` : ""}
    <p class="small muted" style="margin:8px 0 0">Ocena = trg (do 35) + forma (do 25) + goli (do 25) + počitek in lestvica (do 15). Single je samo par z oceno vsaj ${esc(MS())}.</p></div></details>
  </article>`;
}
function filterLog(t) {
  const f = t?.filter_log || [];
  if (!f.length) return "";
  return `<div class="card list flog">${ch("filter", "Najbližje izločene tekme", `<span class="chip">${f.length}</span>`)}
    ${f.map(x => `<div class="item"><span class="x">✕</span><div><b>${esc(x.match)}</b> <span class="mono small muted">${esc(x.pick || "")}</span><div class="why2">${esc(x.reason)}</div></div>${x.score != null ? `<span class="sc">${esc(x.score)}</span>` : ""}</div>`).join("")}</div>`;
}

const STAGE = { SELECTED: "Kvalificiran single", VETO: "Veto", BELOW_SCORE: "Pod pragom", NOT_TOP: "Ni med najboljšimi (stari tiket)", DUP: "Že med odprtimi singli", NOT_SCORED: "Brez koraka 2", POOL: "NO PLAY (stari tiket)" };
// "Igra" samo, ko je par KVALIFICIRAN (SELECTED) in je kvota dosežena. odds_mode sam pove le, ali je najvišja kvota >= zahtevane.
const isPlay = c => (c.stage === "SELECTED" || c.stage == null) && (c.odds_mode ?? c.mode) === "PLAY";
const oddsNote = c => (c.odds_mode ?? c.mode) === "PLAY" ? "kvota bi bila dovolj visoka" : "kvota prenizka";
function candLog(t) {
  const c = (S().cands || []).filter(e => e.scan_date === (t?.date || localDate()));
  if (!c.length) return "";
  const sorted = c.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.true_prob - a.true_prob);
  return `<div class="card list flog cand">${ch("log", "Vse pregledane tekme", `<span class="chip">${c.length}</span>`)}
    ${sorted.map(e => `<div class="item"><span class="x ${isPlay(e) ? "p" : ""}">${isPlay(e) ? "✓" : e.stage === "SELECTED" ? "·" : "✕"}</span><div><b>${esc(e.home_team)} – ${esc(e.away_team)}</b> <span class="mono small muted">${esc(e.pick_code)} · najv. ${fx(e.best_odds)} · najmanj ${fx(minOdds(e))}</span>
      <div class="why2">${esc(STAGE[e.stage] || e.stage)}${e.reason ? " · " + esc(e.reason) : ""} · ${e.stage === "SELECTED" ? (isPlay(e) ? "single za igro" : "spremljanje") : "izločen (" + oddsNote(e) + ")"}${e.leg_status !== "PENDING" ? " · " + esc(LEG_TXT[e.leg_status] || e.leg_status) + " " + esc(e.final_score || "") : ""}</div></div>${e.score != null ? `<span class="sc">${esc(e.score)}</span>` : ""}</div>`).join("")}</div>`;
}
const details = t => { const a = filterLog(t); return a ? `<details class="help adv"><summary>Tekme, ki so izpadle že pri tržnem filtru (kvota ali verjetnost)</summary><div>${a}</div></details>` : ""; };

/* glavna kartica »Kaj naredim danes?« */
function noPlayPlain(t) {
  const n = +(/Samo (\d+)/.exec(t.no_play_reason || "")?.[1] ?? -1), ms = t.min_score || MS();
  if (!t.candidates_found) return `Danes ni tekem s kvoto vsaj 1.20 in verjetnostjo vsaj 70 %. Model raje ne stavi kot da bi stavil slabo.`;
  if (isSD(t)) return `Pregledanih je bilo ${t.candidates_found} ${plural(t.candidates_found, "tekma", "tekmi", "tekme", "tekem")}, a nobena ni dosegla ocene ${ms} ali več. Brez kvalificiranega para ni singla.`;
  if (n >= 0) return `Pregledanih je bilo ${t.candidates_found} ${t.candidates_found === 1 ? "tekma" : "tekem"}, a ${n === 0 ? "nobena ni dosegla" : n === 1 ? "le ena je dosegla" : `le ${n} so dosegle`} oceno ${ms} ali več. (Stari sistem: za tiket sta bila potrebna vsaj 2 para.)`;
  return t.no_play_reason || "Danes ni dovolj zanesljivih tekem.";
}
function verdict(t, stale) {
  const V = (cls, ic, h, p, extra = "") => `<div class="card verdict ${cls}"><div class="vi">${ic}</div><div class="vt"><small>${stale ? "Današnji singli" : "Kaj naredim danes?"}</small><h2>${h}</h2><p>${p}</p>${extra}</div></div>`;
  if (stale) return V("v-wait", "⏳", "Še niso objavljeni", `Model bo tekme pregledal ${esc(nextScanTxt())}. Spodaj so zadnji objavljeni singli.`);
  if (t.status === "NO_PLAY") return V("v-no", "⛔", "Danes ne igraj", esc(noPlayPlain(t)), (() => { const n = nextScan();
      return t.date === localDate() && localDate(n) === localDate() ? `<p class="small muted" style="margin-top:8px">Model bo ob ${esc(hhmm(n))} pogledal še enkrat – morda se pojavi single.</p>` : ""; })());
  if (!isSD(t)) {                                                     // stari tiket (pred v2.0.0)
    if (t.status === "WIN") return V("v-win", "✓", "Tiket je zadel", `Dobiček ${sgn(t.profit_r)}R pri vložku 1R.`);
    if (t.status === "LOSS") return V("v-loss", "✕", "Tiket ni zadel", "Izguba 1R.");
    return V("v-no", "–", "Stari tiket", "Od 21. 12. 2026 DailyFold igra samo single.");
  }
  const legs = t.legs || [], pl = legs.filter(gPlay), tr = legs.length - pl.length;
  const pd = pl.filter(g => g.leg_status === "WIN" || g.leg_status === "LOSS"), pw = pd.filter(g => g.leg_status === "WIN").length;
  if (t.status !== "PENDING") {
    if (!pl.length) return V("v-no", "👀", `Samo spremljanje · ${sgn(t.track_r || 0)}R`, `Ta dan ni bilo singla za igro – ${legs.length} ${plural(legs.length, "kvalificiran par je bil", "kvalificirana para sta bila", "kvalificirani pari so bili", "kvalificiranih parov je bilo")} samo spremljan${legs.length === 1 ? "" : "ih"} (kvote prenizke).`);
    return V(t.profit_r >= 0 ? "v-win" : "v-loss", t.profit_r >= 0 ? "✓" : "✕", `Singli dneva · ${sgn(t.profit_r)}R`, `${pw} od ${pd.length} igranih singlov je zadelo. Vsak single je 1R, zato en poraz ne spremeni načrta.`);
  }
  const first = (pl.length ? pl : legs).map(g => g.kickoff).sort()[0];
  if (pl.length) return V("v-play", "✓", `Igraj ${pl.length} ${plural(pl.length, "single", "singla", "single", "singlov")}`, `Vsak single posebej po <b>1R</b> · prva tekma ${esc(dayHm(first))}${tr ? ` · ${tr} samo za spremljanje` : ""}`,
    `<ol class="steps"><li>Pritisni <b>Kopiraj single</b>.</li><li>Pri stavnici vsak par vnesi <b>posebej</b> (single, ne kombinacija). Kvota mora biti <b>vsaj</b> toliko, kot piše pri »Zahtevana kvota« (nikoli pod ${fx(t.min_odds || 1.25)}).</li><li>Vložek <b>1R na single</b> (znesek nastaviš v zavihku Račun). Če kvota pri tvoji stavnici ni dosežena, tega singla ne igraj.</li></ol>`);
  return V("v-track", "👀", "Samo spremljanje", `Model je našel ${legs.length} ${plural(legs.length, "kvalificiran par", "kvalificirana para", "kvalificirane pare", "kvalificiranih parov")}, a stavnice ne ponujajo dovolj visokih kvot. Ne igraj – rezultat se zabeleži za statistiko. Če pri svoji stavnici najdeš kvoto vsaj »Zahtevana kvota«, single lahko igraš.`);
}

/* ================================================================== MOJI DNEVI S SINGLI (osebno, samo s prijavo z Google) */
const LS_MY = "rt.my1";
let MY = (() => { try { return Object.assign({ t: {} }, JSON.parse(localStorage.getItem(LS_MY)) || {}); } catch { return { t: {} }; } })();
const saveMy = () => { try { localStorage.setItem(LS_MY, JSON.stringify(MY)); } catch {} };
const rxUser = () => { try { return window.RXCloud?.user?.() || null; } catch { return null; } };
const mine = id => MY.t?.[id] || null;
function markTicket(t, kind) {
  if (window.RXCloud && !rxUser()) { openLoginSheet(); return; }
  if (mine(t.id)) return;
  MY.t[t.id] = { kind, at: new Date().toISOString(), legs: (t.legs || []).filter(gPlay).length || (t.legs || []).length, date: t.date, singles: isSD(t) };
  saveMy();
  toast(kind === "play" ? "Odigrano ✓" : "Spremljano ✓", "Zapisano v Račun in Statistiko.");
  renderAll();
}
function openLoginSheet() {
  let g = $("#loginSheet");
  if (!g) { g = document.createElement("div"); g.className = "sheet"; g.id = "loginSheet"; g.setAttribute("role", "dialog"); document.body.appendChild(g); }
  g.innerHTML = `<div class="in" style="max-width:460px"><h2 style="margin:0 0 8px">Prijava z Googlom</h2>
    <p>Da se singli, ki jih odigraš ali spremljaš, zapišejo v tvoj Račun in Statistiko (na vseh napravah), se prijavi z Google računom RAXDEV.</p>
    <p class="small muted">Brez prijave DailyFold še naprej sam beleži vse single in pare v skupni statistiki.</p>
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn ghost sm" data-close>Ne zdaj</button><button class="btn sm" id="loginGo">Prijava z Googlom</button></div></div>`;
  g.hidden = false;
  $("#loginGo").onclick = () => { g.hidden = true; try { window.RXCloud?.signIn?.(); } catch {} };
}
/* rezultat mojega dne (singli) iz javne zgodovine */
function myRows() {
  const all = S().history.tickets.concat(S().today?.id ? [S().today] : []);
  const byId = new Map(all.map(t => [t.id, t]));
  return Object.entries(MY.t || {}).map(([id, m]) => {
    const t = byId.get(id), st = t?.status || "PENDING", o = m.odds || t?.total_odds || 0;
    const R = st === "PENDING" ? 0 : isSD(t) ? (t.profit_r || 0) : st === "WIN" ? o - 1 : st === "LOSS" ? -1 : 0;
    return { id, m, t, st, o, R };
  }).sort((a, b) => (b.m.date || "").localeCompare(a.m.date || ""));
}
function myCard(title = "Tvoji singli") {
  if (!rxUser()) return window.RXCloud ? `<div class="mynote small muted">Prijavi se z Googlom, da se tukaj prikažejo tudi tvoji odigrani in spremljani singli.</div>` : "";
  const rows = myRows(), done = rows.filter(r => r.st === "WIN" || r.st === "LOSS"), pl = done.filter(r => r.m.kind === "play");
  const R = pl.reduce((a, r) => a + r.R, 0), w = pl.filter(r => r.st === "WIN").length;
  return `<div class="card mycard"><div class="row" style="align-items:flex-end;flex-wrap:wrap;gap:8px"><div><div class="lbl3" style="color:var(--acc)">${title}</div><div class="bigR mono ${cls(R)}" style="font-size:30px">${sgn(R)}R</div></div>
    <span class="mono small muted">${rows.filter(r => r.m.kind === "play").length} igranih · ${rows.filter(r => r.m.kind === "track").length} spremljanih · zadetost ${pl.length ? fx(w / pl.length * 100, 0) : "—"} %</span></div>
    ${rows.length ? `<div class="mylist">${rows.slice(0, 10).map(r => `<div class="myr"><span><b class="mono">${esc(r.id)}</b> <span class="small muted">${esc(dShort(r.m.date || r.t?.date || localDate()))} · ${r.m.singles || isSD(r.t) ? `${r.m.legs || 0} ${plural(r.m.legs || 0, "single", "singla", "singli", "singlov")} po 1R` : `tiket · ${r.m.legs || r.t?.legs?.length || 0} pari @ ${fx(r.o)}`}</span></span>
      <span class="myr-r"><span class="mono small muted">${r.m.kind === "play" ? "igrano" : "spremljano"}</span> ${statusChip(r.st)} <b class="mono ${r.st === "PENDING" ? "pend" : cls(r.R)}">${r.st === "PENDING" ? "…" : sgn(r.R) + "R"}</b></span></div>`).join("")}</div>`
      : `<p class="small muted" style="margin:8px 0 0">Še nisi odigral ali spremljal nobenega singla. Ko na zavihku Danes klikneš »Odigral sem single« ali »Samo spremljaj«, se zapiše tukaj.</p>`}</div>`;
}

/* ================================================================== RAZLAGE (miška ali dotik) */
const TIP = {
  odds: "Kvota, po kateri je single zabeležen: najvišja najdena kvota, če doseže zahtevano (in vsaj 1.25), sicer poštena kvota (1/p).",
  best: "Najvišja kvota, ki jo je model našel pri EU/UK stavnicah, in ime stavnice.",
  req: "Najnižja kvota, pri kateri se single še igra: poštena kvota modela z 2 % tolerance, a nikoli pod 1.25. Nižja kvota = samo spremljanje.",
  prob: "Verjetnost izida po modelu: tržna verjetnost brez marže, popravljena s formo, goli in počitkom.",
  fair: "Poštena kvota = 1 / verjetnost modela. Pod njo stava dolgoročno izgublja.",
  score: "Ocena 0–100: trg (do 35) + forma (do 25) + goli (do 25) + počitek in lestvica (do 15). Single je vsak par z oceno vsaj 65 (brez veta).",
  stage: "Kaj se je s parom zgodilo: kvalificiran single, pod pragom ocene, veto (utrujenost ali niz porazov) …",
  verdict: "Ali je par ustrezal pogojem za igro: kvalificiran single in kvota ≥ zahtevana (najmanj 1.25).",
  result: "Končni rezultat tekme.",
};
const tipL = (label, key) => `<button type="button" class="tipl" data-tipl>${esc(label)}<span class="tp">${esc(TIP[key] || key)}</span></button>`;

/* ================================================================== KANDIDATI: zaprte vrstice, klik odpre */
const started = c => { const d = Date.parse(c.kickoff); return Number.isFinite(d) && d <= Date.now(); };
function todayCands(t) {
  const seen = new Map();
  (S().cands || []).filter(c => c.scan_date === (t?.date || localDate())).forEach(c => {
    const k = c.event_id + "|" + c.pick_code, p = seen.get(k);
    if (!p || (c.scanned_at || "") > (p.scanned_at || "")) seen.set(k, c);
  });
  return [...seen.values()];
}
/* ---- skupine spremljanih parov: q = kvalificiran (ocena >= prag), near = blizu praga (70..prag-1), out = izločen ---- */
const grpOf = (c, ms) => c.stage == null || ["SELECTED", "POOL", "NOT_TOP", "DUP"].includes(c.stage) ? "q" : c.stage === "BELOW_SCORE" && c.score != null && c.score >= ms - 5 ? "near" : "out";
const TAG = { play: ["IGRAJ", "IGRAJ"], q: ["KVALIFICIRAN", "QUALIFIED"], near: ["BLIZU PRAGA", "NEAR MISS"], out: ["IZLOČEN", "OUT"], track: ["SPREMLJAJ", "TRACK"] };
const FNAME = { market: ["trg (kvote stavnic)", "market (bookmaker odds)"], form: ["forma ekip", "team form"], goals: ["goli", "goals"], context: ["počitek in lestvica", "rest and table position"] };
const FWHY = { market: ["stavnice tej izbiri ne dajejo dovolj velike prednosti", "bookmakers don’t give this pick a big enough edge"],
  form: ["zadnja forma ekipe ni dovolj prepričljiva", "the team’s recent form isn’t convincing enough"],
  goals: ["razmerje danih in prejetih golov ni dovolj prepričljivo", "the goals scored/conceded record isn’t convincing enough"],
  context: ["počitek ali položaj na lestvici nista v prid", "rest days or table position don’t favour it"] };
/* postavka »počitek in lestvica« (15) = počitek 6 + zadnje 3 tekme brez poraza 5 + razlika na lestvici 4 */
function ctxWhy(c, en) {
  const bd = c.breakdown || {}, x = c.ctx || {};
  const rd = x.rest_days ?? +((c.badges || []).join(" ").match(/(\d+)d počitka/) || [])[1];
  const rest = x.rest ?? (Number.isFinite(rd) ? 6 * Math.max(0, Math.min(1, (rd - 2) / 3)) : null);
  const other = rest != null ? bd.context - rest : null;
  const restTxt = rest == null ? "" : rest >= 5.95 ? LL(`Počitek je bil v redu (${rd} dni, polnih 6 točk) – `, `Rest was fine (${rd} days, full 6 points) – `)
    : LL(`Počitek je bil kratek (${rd} dni, ${fx(rest, 1)} od 6 točk); `, `Rest was short (${rd} days, ${fx(rest, 1)} of 6 points); `);
  const det = x.streak != null ? LL(`zadnje 3 tekme favorita: ${fx(x.streak, 1)} od 5${x.last3_losses ? ` (${x.last3_losses} ${x.last3_losses === 1 ? "poraz" : "poraza"})` : ""}, razlika na lestvici: ${fx(x.table, 1)} od 4${x.rank_fav ? ` (${x.rank_fav}. proti ${x.rank_opp}. mestu)` : ""}`,
      `favourite’s last 3 matches: ${fx(x.streak, 1)} of 5${x.last3_losses ? ` (${x.last3_losses} loss${x.last3_losses === 1 ? "" : "es"})` : ""}, table gap: ${fx(x.table, 1)} of 4${x.rank_fav ? ` (${x.rank_fav} vs ${x.rank_opp})` : ""}`)
    : other != null ? LL(`niz zadnjih 3 tekem in razlika na lestvici sta skupaj dala ${fx(other, 1)} od 9 točk`, `the last-3-matches run and table gap gave ${fx(other, 1)} of 9 points together`) : "";
  return LL(`Največ točk je izgubil pri postavki <b>počitek in lestvica</b> (${fx(bd.context, 1)} od 15). ${restTxt}${det}.`,
    `It lost the most points on <b>rest and table position</b> (${fx(bd.context, 1)} of 15). ${restTxt}${det}.`);
}
/* razlaga v navadnem jeziku: zakaj par ni za igro (več stavkov, ne samo tehnični razlog) */
function whyPlain(c, ms, t) {
  const en = LANG === "en", L = (sl, e) => en ? e : sl, out = [];
  const sc = c.score, bd = c.breakdown || {}, okOdds = (c.odds_mode ?? c.mode) === "PLAY", p = c.true_prob ? Math.round(c.true_prob * 100) : null;
  const qN = todayCands(t).filter(x => x.score != null && x.score >= ms && x.stage !== "VETO").length;
  // največ IZGUBLJENIH točk (absolutno), ne najnižji delež
  const weak = Object.keys(FMAX).filter(k => bd[k] != null).sort((a, b) => (FMAX[b] - bd[b]) - (FMAX[a] - bd[a]))[0];
  const weakTxt = !weak ? "" : weak === "context" ? ctxWhy(c, en)
    : L(`Največ točk je izgubil pri postavki <b>${FNAME[weak][0]}</b> (${fx(bd[weak], 1)} od ${FMAX[weak]}): ${FWHY[weak][0]}.`,
      `It lost the most points on <b>${FNAME[weak][1]}</b> (${fx(bd[weak], 1)} of ${FMAX[weak]}): ${FWHY[weak][1]}.`);
  if (started(c) && (!c.leg_status || c.leg_status === "PENDING")) out.push(L("Tekma se je že začela, zato ni več za igro.", "The match has already started, so it can’t be played any more."));
  const st = c.stage || "SELECTED";
  if (st === "SELECTED" && /Dnevna omejitev/.test(c.reason || "")) out.push(L(`Par je <b>kvalificiran single</b> (ocena <b>${sc}</b>) in kvota bi bila dosežena, a danes je bilo več singlov za igro, kot je dnevna omejitev. Igra se največ 10 na dan, razvrščenih po verjetnosti – ta je bil pod mejo, zato ga samo spremljamo.`,
    `This pick is a <b>qualified single</b> (score <b>${sc}</b>) and the odds were reached, but there were more playable singles than the daily cap. At most 10 a day are played, ranked by probability – this one fell below the cut, so it is only tracked.`));
  else if (st === "SELECTED") out.push(L(`Par je <b>kvalificiran single</b> (ocena <b>${sc}</b>, prag ${ms}), a najvišja kvota pri stavnicah ne doseže zahtevane (ali je pod ${fx(c.min_odds || 1.25)}). Zato ga ne igraš – rezultat se samo zapiše za statistiko.`,
    `This pick is a <b>qualified single</b> (score <b>${sc}</b>, threshold ${ms}), but the best bookmaker odds don’t reach the required odds (or are below ${fx(c.min_odds || 1.25)}). So it isn’t played – it is only recorded for stats.`));
  else if (st === "POOL") out.push(L(`(Stari sistem s tiketi.) Par je dosegel oceno <b>${sc}</b> in je bil <b>kvalificiran</b> (prag ${ms}), a tiket je potreboval vsaj 2 taka para. Od 21. 12. 2026 bi bil tak par single.`,
    `(Old ticket system.) This pick scored <b>${sc}</b> and was <b>qualified</b> (threshold ${ms}), but a ticket needed at least 2 such picks. Since 21 Dec 2026 it would be a single.`));
  else if (st === "NOT_TOP") out.push(L(`(Stari sistem s tiketi.) Par je dosegel prag (ocena <b>${sc}</b>), a na tiket so šli največ 3 najboljši pari.`, `(Old ticket system.) This pick passed the threshold (score <b>${sc}</b>), but a ticket took at most the 3 best picks.`));
  else if (st === "DUP") out.push(L("Ta tekma je že med odprtimi singli prejšnjega pregleda, zato je ne dodamo še enkrat.", "This match is already among the open singles from an earlier scan, so it isn’t added again."));
  else if (st === "BELOW_SCORE") out.push(L(`Ocena <b>${sc}</b> je pod pragom <b>${ms}</b> – manjka ${ms - sc} ${ms - sc === 1 ? "točka" : ms - sc === 2 ? "točki" : ms - sc <= 4 ? "točke" : "točk"}. Single so samo pari, ki so po vseh štirih postavkah skupaj dovolj zanesljivi.`,
    `Score <b>${sc}</b> is below the <b>${ms}</b> threshold – ${ms - sc} point${ms - sc === 1 ? "" : "s"} short. Only picks that are reliable enough across all four factors become singles.`), weakTxt);
  else if (st === "VETO") out.push(L(`<b>Veto</b>: ${esc((c.reason || "").replace(/^VETO:\s*/, ""))}. Veto pomeni, da model para ne igra ne glede na oceno, ker je to pogost znak presenečenja.`,
    `<b>Veto</b>: ${esc(enText((c.reason || "").replace(/^VETO:\s*/, "")))}. A veto means the model skips the pick whatever its score, because this is a common sign of an upset.`), weakTxt);
  else if (st === "NOT_SCORED") out.push(L("Par je prestal prvo sito (kvota in verjetnost), a ni bil med najbolj verjetnimi po trgu (do 20. 12. je model ocenil samo 12 najmočnejših, zdaj oceni vse), zato zanj ocena sploh ni bila izračunana. Model podrobno oceni samo najmočnejše kandidate.",
    "The pick passed the first filter (odds and probability) but wasn’t among the 12 most likely by market, so no score was calculated. The model only scores the strongest candidates in detail."));
  if (c.best_odds != null) out.push(okOdds
    ? L(`Kvota: najvišja <b class="mono">${fx(c.best_odds)}</b>${c.best_book ? " (" + esc(c.best_book) + ")" : ""} je dovolj visoka (potrebno vsaj ${fx(minOdds(c))}) – težava ni v kvoti.`, `Odds: the best <b class="mono">${fx(c.best_odds)}</b>${c.best_book ? " (" + esc(c.best_book) + ")" : ""} is high enough (needed at least ${fx(minOdds(c))}) – odds aren’t the problem.`)
    : L(`Kvota: najvišja <b class="mono">${fx(c.best_odds)}</b> je pod potrebno <b class="mono">${fx(minOdds(c))}</b>, zato par ne bi bil za igro, tudi če bi imel dovolj visoko oceno.`, `Odds: the best <b class="mono">${fx(c.best_odds)}</b> is below the needed <b class="mono">${fx(minOdds(c))}</b>, so it wouldn’t be played even with a high enough score.`));
  if (p != null) out.push(L(`Model ocenjuje verjetnost izida na <b>${p} %</b>.`, `The model rates the chance of this outcome at <b>${p}%</b>.`));
  out.push(c.leg_status && c.leg_status !== "PENDING"
    ? L(`Izid: <b>${esc(LEG_TXT[c.leg_status] || c.leg_status)}${c.final_score ? " (" + esc(c.final_score) + ")" : ""}</b>. Tako preverjamo, ali je bila odločitev modela pravilna.`, `Result: <b>${esc(enText(LEG_TXT[c.leg_status] || c.leg_status))}${c.final_score ? " (" + esc(c.final_score) + ")" : ""}</b>. This is how we check whether the model’s decision was right.`)
    : L("Par se vseeno zapiše in po tekmi obračuna – tako v Statistiki vidiš, ali je model prav presodil.", "The pick is still logged and settled after the match – so Stats shows whether the model judged it right."));
  return out.filter(Boolean).map(x => `<p>${x}</p>`).join("");
}
function candDetail(c, cat, minScore, dayT) {
  const bd = c.breakdown || {}, names = { market: "TRG", form: "FORMA", goals: "GOLI", context: "POČITEK" };
  const bars = Object.keys(FMAX).map(k => bd[k] == null ? `<div class="na">${names[k]} –<i></i></div>` : `<div>${names[k]} <b>${fx(bd[k], 1)}</b><i><s style="width:${Math.min(100, bd[k] / FMAX[k] * 100)}%"></s></i></div>`).join("");
  const ok = (c.odds_mode ?? c.mode) === "PLAY", p = c.true_prob ? Math.round(c.true_prob * 100) : null;
  const tip = cat === "play"
    ? `<b>${esc(pickPlain(c.pick_code, c.home_team, c.away_team))} [${esc(c.pick_code)}] @ ${fx(c.best_odds ?? c.odds)}</b>${c.best_book ? ` · ${esc(c.best_book)}` : ""}<br>${dayT && dayT.date !== localDate() ? `Ta par je bil single za igro (kvota dosežena, ocena ${esc(c.score ?? "—")}, vložek 1R).${c.leg_status && c.leg_status !== "PENDING" ? ` Izid: <b>${esc(LEG_TXT[c.leg_status] || c.leg_status)}${c.final_score ? " " + esc(c.final_score) : ""}</b>.` : ""}` : `Današnji single za igro. Igraj ga posebej (ne v kombinaciji) samo pri kvoti <b class="mono">≥ ${fx(minOdds(c))}</b>. Vložek 1R.`}`
    : whyPlain(c, minScore, dayT || S().today);
  return `<div class="cr-body">
    <div class="cr-tip ${cat}"><div class="cr-tip-h">${cat === "play" ? "Nasvet: igraj kot single (1R)" : cat === "q" ? "Zakaj ne igraš, čeprav je kvalificiran?" : "Zakaj je izpadel?"}</div><div class="cr-why">${tip}</div>${cat !== "play" && c.reason ? `<div class="small muted" style="margin-top:6px">Tehnično: ${esc(c.reason)}</div>` : ""}</div>
    <div class="teams">${team(c.home_team, c.pick_code === "1" || c.pick_code === "1X")}<span class="vs">VS</span>${team(c.away_team, c.pick_code === "2" || c.pick_code === "X2")}</div>
    <div class="gm">
      ${gm(tipL("Verjetnost modela", "prob"), p != null ? p + " %" : "—", p != null && p >= 70 ? "pos" : "")}
      ${gm(tipL("Ocena (Score)", "score"), c.score != null ? c.score + " / 100" : "—", c.score == null ? "" : c.score >= minScore ? "pos" : c.score >= 70 ? "pend" : "neg")}
      ${gm(tipL("Najvišja kvota", "best"), fx(c.best_odds) + (c.best_book ? " · " + esc(c.best_book) : ""), ok ? "pos" : "pend")}
      ${gm(tipL("Zahtevana kvota", "req"), fx(minOdds(c)))}
    </div>
    <div class="bars">${bars}</div>
    ${(c.badges || []).length ? `<div class="badges">${c.badges.map(b => `<span>${esc(b)}</span>`).join("")}</div>` : ""}
  </div>`;
}
const gm = (label, val, cl = "") => `<div class="gm-r"><span>${label}</span><b class="mono ${cl}">${val}</b></div>`;
function candRow(c, cat, minScore, dayT) {
  const st = started(c), done = c.leg_status && c.leg_status !== "PENDING";
  const res = done ? `<span class="chip ${c.leg_status === "WIN" ? "ok" : c.leg_status === "LOSS" ? "bad" : "none"}">${esc(LEG_TXT[c.leg_status] || c.leg_status)}${c.final_score ? " · " + esc(c.final_score) : ""}</span>` : "";
  return `<details class="cr cr-${cat}${rsCls(cat === "play", c.leg_status)}" id="c-${esc(String(c.id || c.event_id).replace(/[^\w-]/g, "_"))}"><summary>
    <span class="cr-l"><span class="cr-top"><span class="tagc ${cat}">${(TAG[cat] || TAG.track)[0]}</span>${st && !done ? `<span class="small muted mono">začeto</span>` : ""}<span class="mono small muted">${esc(dayHm(c.kickoff))}</span><span class="small muted cr-lg">· ${esc(c.league)}</span></span>
      <b class="cr-t">${esc(c.home_team)} – ${esc(c.away_team)}</b></span>
    <span class="cr-r"><b class="mono" style="color:${cat === "play" ? "var(--pend)" : cat === "q" ? "var(--play)" : "var(--soft)"}">${esc(c.pick_code)} @ ${fx(cat === "play" ? (c.best_odds ?? c.odds) : c.odds)}</b><span class="mono small muted">${c.score != null ? "Score " + esc(c.score) : "brez Score"}</span>${res}</span>
    <span class="cr-ch">⌄</span></summary>${candDetail(c, cat, minScore, dayT)}</details>`;
}
function candSections(t) {
  const ms = t?.min_score || MS(), m = t?.id ? mine(t.id) : null;
  const live = t && t.status === "PENDING" && isSD(t) && t.legs?.length;
  const playLegs = live ? t.legs.filter(gPlay) : [];
  const legKeys = new Set((t?.legs || []).map(g => g.event_id + "|" + g.pick_code));
  const track = [
    ...(live ? t.legs.filter(g => !gPlay(g)) : []),
    ...todayCands(t).filter(c => !legKeys.has(c.event_id + "|" + c.pick_code)),
  ];
  const byScore = (a, b) => Number(started(a)) - Number(started(b)) || (b.score ?? -1) - (a.score ?? -1) || (a.kickoff || "").localeCompare(b.kickoff || "");
  const G = { q: [], near: [], out: [] };
  track.forEach(c => G[grpOf(c, ms)].push(c));
  Object.values(G).forEach(l => l.sort(byScore)); playLegs.sort(byScore);
  const sec = (cat, list, h, p) => `<section class="csec" id="sec-${cat}"><h3 class="csec-h ${cat}"><i></i>${h} (${list.length})</h3><p class="small muted csec-p">${p}</p>
    ${m && cat === "play" ? `<div class="cr-empty small muted">Današnje single si že ${m.kind === "play" ? "odigral" : "spremljal"} ✓ – najdeš jih v Računu in Statistiki.</div>` : ""}
    ${list.length ? list.map(c => candRow(c, cat, ms)).join("") : `<div class="cr-empty small muted">${cat === "play" ? "Danes ni singlov za igro." : "Ni drugih kandidatov."}</div>`}</section>`;
  const sub = (cat, list, h, p) => list.length ? `<div class="csub ${cat}"><h4 class="csub-h"><i></i>${h} · ${list.length}</h4><p class="small muted csec-p">${p}</p>${list.map(c => candRow(c, cat, ms)).join("")}</div>` : "";
  return sec("play", playLegs, "Singli za igro", `Kvalificirani pari (Score ${ms}+) z dovolj visoko kvoto (vsaj zahtevana in vsaj ${fx(t?.min_odds || 1.25)}). Vsak posebej po 1R. Klikni par za nasvet in analizo.`)
    + `<section class="csec" id="sec-track"><h3 class="csec-h track"><i></i>Samo za spremljanje (${track.length})</h3><p class="small muted csec-p">Ne igraj – ti pari se samo beležijo za statistiko. Klikni par in izveš, zakaj ni za igro.</p>
    ${track.length ? sub("q", G.q, "Kvalificirani – kvota prenizka", `Ocena ${ms} ali več, a najvišja kvota ne doseže zahtevane ali je pod ${fx(t?.min_odds || 1.25)}.`)
      + sub("near", G.near, "Blizu praga", `Ocena ${ms - 5}–${ms - 1}: zgrešili so za nekaj točk.`)
      + sub("out", G.out, "Izločeni", "Prenizka ocena, veto ali brez izračunane ocene.") : `<div class="cr-empty small muted">Ni drugih kandidatov.</div>`}</section>`;
}

/* ================================================================== ZAVIHEK: DANES */
/* ================================================================== SINGLI KVALIFICIRANIH (Score ≥ prag)
   Od v2.0.0 edini način igre: vsak kvalificiran par je single po 1R. Kvota dosežena (odds_mode PLAY) = »za igro«,
   sicer »kvota prenizka – samo spremljaj«. Obračun po najvišji najdeni kvoti (c.odds). */
const MS = () => S().today?.min_score || 65;
const isQual = c => c.stage !== "VETO" && c.score != null && c.score >= MS() && grpOf(c, MS()) === "q";
const sOk = c => (c.odds_mode ?? c.mode) === "PLAY";
const sRes = c => c.leg_status === "WIN" || c.leg_status === "LOSS";
function sStats(list) {
  const d = list.filter(sRes).sort((a, b) => (a.kickoff || "").localeCompare(b.kickoff || ""));
  let cum = 0, peak = 0, dd = 0; const curve = [{ date: d[0]?.scan_date || "", cum: 0 }];
  d.forEach(c => { cum += legR(c); peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); curve.push({ date: c.scan_date, cum: +cum.toFixed(2) }); });
  const w = d.filter(c => c.leg_status === "WIN").length, ao = d.length ? avgA(d.map(c => c.odds)) : 0;
  return { n: d.length, w, l: d.length - w, R: cum, roi: d.length ? cum / d.length * 100 : 0, hit: d.length ? w / d.length * 100 : 0, need: ao ? 100 / ao : 0, ao, dd,
    open: list.filter(c => c.leg_status === "PENDING").length, curve };
}
const pill = (cls, txt, title = "") => `<span class="pill ${cls}"${title ? ` title="${esc(title)}"` : ""}>${txt}</span>`;
const scPill = sc => sc == null ? pill("sc na", LL("BREZ SCORE", "NO SCORE")) : pill("sc " + (sc >= 80 ? "hi" : sc >= 70 ? "ok" : sc >= 65 ? "mid" : "lo"), "SCORE " + sc);
function singleRow(c) {
  const done = sRes(c) || c.leg_status === "VOID", r = legR(c);
  const right = done ? pill("res " + (c.leg_status === "VOID" ? "void" : r >= 0 ? "won" : "lost"), c.leg_status === "VOID" ? "VOID" : sgn(r) + " R")
    : pill("odd", "@ " + fx(c.odds));
  const st = sOk(c) ? pill("st play", "● " + LL("ZA SINGLE", "SINGLE")) : pill("st chk", LL("KVOTA PRENIZKA", "ODDS TOO LOW") + (minOdds(c) ? " · ≥ " + fx(minOdds(c)) : ""));
  const fs = c.final_score ? pill("fs " + (c.leg_status === "WIN" ? "won" : c.leg_status === "LOSS" ? "lost" : ""), esc(c.final_score)) : "";
  return `<button class="sgl${sOk(c) ? " ok" : ""}${rsCls(isPlay(c), c.leg_status)}" data-ncand="${esc(c.id)}"><span class="sgl-b"><b>${esc(c.home_team)} – ${esc(c.away_team)}</b>
    <small>${esc(c.league)} · ${esc(dayHm(c.kickoff))} · ${esc(c.pick_code)} = ${esc(pickPlain(c.pick_code, c.home_team, c.away_team))}</small>
    <span class="pills">${st}${scPill(c.score)}${fs}</span></span><span class="sgl-r">${right}</span></button>`;
}
function renderToday() {
  const el = $("#tab-today"), s = S(), t = s.today;
  let html = updBanner();
  if (!t || t.status === "EMPTY" || !t.id) {
    el.innerHTML = html + `<div class="card verdict v-wait"><div class="vi">⏳</div><div class="vt"><small>Današnji singli</small><h2>Še ni singlov</h2><p>Prvi pregled tekem bo ${esc(nextScanTxt())}. Takrat se tukaj pojavijo singli dneva ali »Danes ne igraj«.</p></div></div>`;
    return;
  }
  const stale = t.date !== localDate();
  html += verdict(t, stale);
  if (stale) html += `<h3 class="sec">Zadnji singli · ${esc(dLong(t.date))}</h3>`;
  if (t.status === "NO_PLAY" || !isSD(t)) { el.innerHTML = html + (stale ? "" : candSections(t)) + details(t); return; }
  const legs = t.legs || [], pl = legs.filter(gPlay), my = mine(t.id);
  const avgP = legs.length ? Math.round(avgA(legs.map(g => g.true_prob || 0)) * 100) : 0;
  const plOpen = pl.filter(g => !g.leg_status || g.leg_status === "PENDING"), plDone = pl.filter(g => g.leg_status === "WIN" || g.leg_status === "LOSS");
  const plNew = plOpen.filter(g => !started(g));                      // še nezačeti singli za igro – samo te lahko še odigraš
  const curR = plDone.reduce((a, g) => a + legR(g), 0), pot = plOpen.reduce((a, g) => a + (g.odds - 1), 0), done = t.status !== "PENDING";
  const canMark = !stale && t.status === "PENDING" && !my && plNew.length > 0;
  html += `<div class="dgrid"><div class="dcol dcol-a"><div class="card act tkt">
    <div class="top2"><span class="tid">${esc(t.id)}</span><span class="chip ${pl.length ? "ok" : "pend"}">${pl.length ? "IGRA" : "SPREMLJANJE"}</span>${statusChip(t.status)}</div>
    <div class="hero2">
      <div><span class="bigN num" id="bigOdds">${pl.length}</span><div class="sub2">${plural(pl.length, "single", "singla", "singli", "singlov")} za igro · ${legs.length - pl.length} spremljanje · <span class="stake">1R na single</span></div></div>
      <div class="ring" style="--p:${avgP}"><div><b>${avgP}%</b><span>Ø verjetnost</span></div></div>
    </div>
    <div class="grid3">
      <div class="kpi"><b>${esc(t.avg_score)}</b><span>Ø ocena /100</span></div>
      <div class="kpi"><b>${pl.length}R</b><span>Skupni vložek</span></div>
      ${done ? `<div class="kpi"><b class="${cls(t.profit_r)}">${sgn(t.profit_r)}R</b><span>Rezultat dneva</span></div>`
        : plDone.length ? `<div class="kpi"><b class="${cls(curR)}">${sgn(curR)}R</b><span>Do zdaj · ${plDone.length}/${pl.length} obračunanih</span></div>`
        : `<div class="kpi"><b class="pos">+${fx(pot)}R</b><span>Če vsi zadenejo</span></div>`}
    </div>
    ${!done && plDone.length && plOpen.length ? `<p class="small muted" style="margin:0">Še ${plOpen.length} ${plural(plOpen.length, "odprt single", "odprta singla", "odprti singli", "odprtih singlov")} · če ${plOpen.length === 1 ? "zadene" : "zadenejo"} še +${fx(pot)}R</p>` : ""}
    ${plNew.length && !stale ? `<button class="btn lg" id="copyBtn"><span id="copyIc" style="display:inline-flex">${ICON.copy}</span><span id="copyTx">Kopiraj single</span></button>` : ""}
    ${my ? `<div class="mydone ${my.kind}">✓ ${my.kind === "play" ? "Singli odigrani" : "Singli spremljani"} – zapisano v Račun in Statistiko</div>`
      : canMark ? `<div class="markbtns">${pl.length ? `<button class="btn obs" data-mark="play">✓ Odigral sem single</button>` : ""}<button class="btn ghost" data-mark="track">👁 Samo spremljaj</button></div>` : ""}
  </div>
  <p class="muted small" style="margin-top:14px">Objavljeno ${esc(new Date(t.generated_at).toLocaleString(LOC, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }))}. Objavljeni singli se ne spreminjajo – tako je test pošten.</p></div>
  <div class="dcol dcol-b">${stale ? `<h3 class="sec">Singli dneva</h3><div class="picks">${legs.slice().sort((a, b) => Number(gPlay(b)) - Number(gPlay(a))).map((g, i) => legCard(g, i)).join("")}</div>` : candSections(t)}</div></div>${details(t)}`;
  el.innerHTML = html;
  $$("[data-mark]", el).forEach(b => b.onclick = () => markTicket(t, b.dataset.mark));
  const cb = $("#copyBtn");
  if (cb) cb.onclick = async () => {
    const txt = [`DailyFold ${t.id} · single po 1R`, ...plNew.map(g => `${g.home_team} – ${g.away_team} (${dayHm(g.kickoff)}): ${pickPlain(g.pick_code, g.home_team, g.away_team)} [${g.pick_code}] · kvota vsaj ${fx(minOdds(g))} · 1R`)].join("\n");
    try { await navigator.clipboard.writeText(txt); $("#copyTx").textContent = "Kopirano ✓"; cb.classList.add("ok"); setTimeout(() => { $("#copyTx").textContent = "Kopiraj single"; cb.classList.remove("ok"); }, 1700); }
    catch { toast("Kopiranje v tem oknu ni dovoljeno", "Single lahko prepišeš ročno."); }
  };
}

/* ================================================================== ZAVIHEK: ZGODOVINA */
/* ================================================================== KOLEDAR + RAZLAGA DNEVA (Zgodovina in Statistika) */
/* skupen preklop za Zgodovino in Statistiko: play = igrani, track = spremljani, all = vsi */
const MODES = [["play", "Igrani", "Played"], ["track", "Spremljani", "Tracked"], ["all", "Vsi", "All"]];
const modeOf = () => (["play", "track", "all"].includes(UI.sk) ? UI.sk : "all");
const LL = (sl, en) => (LANG === "en" ? en : sl);
function modeSeg() {
  const m = modeOf(), s = S(), L = dayLegs(s.history.tickets);
  const n = { play: L.filter(gPlay).length, track: L.filter(g => !gPlay(g)).length, all: L.length };
  const hint = { play: LL("Samo singli za igro (kvota dosežena, 1R vsak).", "Only played singles (odds reached, 1R each)."),
    track: LL("Kvalificirani singli s prenizko kvoto in vsi pari, ki niso bili za igro.", "Qualified singles with odds too low and every pick that wasn’t played."),
    all: LL("Vse skupaj: igrani in spremljani singli ter dnevi brez singlov.", "Everything: played and tracked singles and days without singles.") }[m];
  return `<div class="mseg" role="tablist">${MODES.map(([k, sl, en]) => `<button role="tab" class="${k === m ? "on " + k : ""}" data-mode="${k}"><b>${LL(sl, en)}</b><span>${n[k]} ${LL("singlov", "singles")}</span></button>`).join("")}</div><p class="small muted mseg-p">${hint}</p>`;
}
function bindMode(el) { $$("[data-mode]", el).forEach(b => b.onclick = () => { UI.sk = b.dataset.mode; UI.lim = 30; saveUI(); renderHist(); renderStat(); }); }

const dayTicket = d => S().history.tickets.find(t => t.date === d) || null;
const dayPicks = d => todayCands({ date: d });
/* podatki enega dne za izbrani prikaz */
function dayInfo(d, mode) {
  const t = dayTicket(d), picks = dayPicks(d);
  const mp = mode === "play" ? picks.filter(isPlay) : mode === "track" ? picks.filter(c => !isPlay(c)) : picks;
  const rel = t && (mode === "all" || (t.status !== "NO_PLAY" && (mode === "play") === !!t.play)) ? t : null;
  const done = mp.filter(c => c.leg_status === "WIN" || c.leg_status === "LOSS"), w = done.filter(c => c.leg_status === "WIN").length;
  return { t, rel, picks, mp, w, l: done.length - w, open: mp.filter(c => c.leg_status === "PENDING").length, pR: done.reduce((a, c) => a + legR(c), 0) };
}
function calendar(mode) {
  const now = new Date(), mk = UI.cmon || localDate().slice(0, 7), [Y, M] = mk.split("-").map(Number);
  const first = new Date(Y, M - 1, 1), days = new Date(Y, M, 0).getDate(), lead = (first.getDay() + 6) % 7, td = localDate();
  const wd = LANG === "en" ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Po", "To", "Sr", "Če", "Pe", "So", "Ne"];
  let cells = "", tw = 0, tl = 0, tR = 0, pw = 0, pl = 0, np = 0;
  const dayL = t => isSD(t) ? (t.legs || []).filter(g => inSk(g, mode)) : [];
  for (let i = 0; i < lead; i++) cells += `<div class="cd cd-x"></div>`;
  for (let dn = 1; dn <= days; dn++) {
    const d = `${Y}-${String(M).padStart(2, "0")}-${String(dn).padStart(2, "0")}`, x = dayInfo(d, mode), T = x.t, L = dayL(T);
    const sd = L.filter(g => g.leg_status === "WIN" || g.leg_status === "LOSS"), R = sd.reduce((a, g) => a + legR(g), 0), op = L.filter(g => g.leg_status === "PENDING").length;
    const st = !T ? (x.picks.length ? "PICKS" : "NONE") : T.status === "NO_PLAY" ? "NO_PLAY" : !L.length ? "OTHER" : op ? "PENDING" : R > 0 ? "WIN" : R < 0 ? "LOSS" : "VOID";
    const t = st === "OTHER" || st === "PICKS" || st === "NONE" ? null : T;
    tw += sd.filter(g => g.leg_status === "WIN").length; tl += sd.filter(g => g.leg_status === "LOSS").length; tR += R; if (st === "NO_PLAY") np++;
    pw += x.w; pl += x.l;
    const big = st === "NO_PLAY" ? `<em>NP</em>` : st === "PENDING" ? `<em class="pend">${L.length}×</em>` : st === "VOID" ? `<em>void</em>` : t ? `<em class="${cls(R)}">${sgn(R)}</em>`
      : T && !isSD(T) && T.status !== "NO_PLAY" ? `<em>${LL("tiket", "ticket")}</em>` : "";
    const n = x.w + x.l, bar = n ? `<i class="cbar"><s style="width:${x.w / n * 100}%"></s></i>` : "";
    const clickable = x.t || x.picks.length;
    cells += `<${clickable ? "button" : "div"} class="cd s-${st}${d === td ? " today" : ""}${t && st !== "NO_PLAY" && mode === "all" ? (L.some(gPlay) ? " k-play" : " k-trk") : ""}"${clickable ? ` data-day="${d}" aria-label="${esc(dLong(d))}"` : ""}>
      <span class="cdn">${dn}</span>${big}${n ? `<span class="cpk">${x.w}/${n}</span>` : x.open ? `<span class="cpk">${x.open}…</span>` : ""}${bar}</${clickable ? "button" : "div"}>`;
  }
  const mName = first.toLocaleDateString(LOC, { month: "long", year: "numeric" });
  const prev = new Date(Y, M - 2, 1), next = new Date(Y, M, 1), canNext = localDate(next).slice(0, 7) <= td.slice(0, 7);
  return `<div class="card calc"><div class="cal-h"><button class="ib cnav" data-cm="${localDate(prev).slice(0, 7)}" aria-label="${LL("Prejšnji mesec", "Previous month")}">‹</button>
      <div><b class="cal-m">${esc(mName)}</b><div class="small muted mono">${LL("singli", "singles")} ${tw}W · ${tl}L · <b class="${cls(tR)}">${sgn(tR)}R</b> · ${LL("vsi pari", "all picks")} ${pw}/${pw + pl}${np && mode === "all" ? ` · ${np} NO PLAY` : ""}</div></div>
      <button class="ib cnav" data-cm="${localDate(next).slice(0, 7)}" ${canNext ? "" : "disabled"} aria-label="${LL("Naslednji mesec", "Next month")}">›</button></div>
    <div class="cgrid">${wd.map(w => `<div class="cwd">${w}</div>`).join("")}${cells}</div>
    <div class="clegend"><span><i class="lg-w"></i>${LL("zadet", "won")}</span><span><i class="lg-l"></i>${LL("nezadet", "lost")}</span><span><i class="lg-p"></i>${LL("odprt", "open")}</span><span><i class="lg-n"></i>${LL("brez singlov", "no singles")}</span><span class="mono">+0.6 = R ${LL("singlov dneva", "of the day’s singles")} · 3/5 = ${LL("zadeti pari", "picks won")}</span></div>
    <p class="small muted" style="margin:8px 0 0">${LL("Klikni dan za razlago: kaj je model izbral, zakaj in kako se je izšlo.", "Tap a day for the story: what the model picked, why, and how it went.")}</p></div>`;
}
function bindCal(el) {
  $$("[data-cm]", el).forEach(b => b.onclick = () => { UI.cmon = b.dataset.cm; saveUI(); renderHist(); renderStat(); });
  $$("[data-day]", el).forEach(b => b.onclick = () => openDay(b.dataset.day));
}

/* okno z razlago enega dne */
function openDay(d) {
  let sh = $("#day");
  if (!sh) { document.body.insertAdjacentHTML("beforeend", `<div class="sheet" id="day" hidden role="dialog"><div class="in dayin" id="dayIn"></div></div>`); sh = $("#day"); }
  $("#dayIn").innerHTML = dayStory(d);
  sh.hidden = false; sh.scrollTop = 0;
}
const plural = (n, a, b, c, d) => (n === 1 ? a : n === 2 ? b : n <= 4 ? c : d);
function dayStory(d) {
  const t = dayTicket(d), picks = dayPicks(d), ms = t?.min_score || MS(), en = LANG === "en";
  const head = `<div class="nw-top"><div><small class="muted">${LL("Razlaga dneva", "Day explained")}</small><h2 style="margin:2px 0 0">${esc(dLong(d))}</h2></div><button class="btn ghost sm" data-close>${LL("Zapri", "Close")}</button></div>`;
  if (!t && !picks.length) return head + `<p>${LL("Za ta dan ni podatkov – pregled tekem se ni izvedel.", "No data for this day – the match check didn’t run.")}</p>`;
  const P = [];
  /* 1) kaj se je zgodilo s singli (ali s starim tiketom) */
  let ic = "–", cl = "v-no", h = "";
  if (!t) h = LL("Ni zapisa o dnevu", "No record for this day");
  else if (t.status === "NO_PLAY") { h = LL("Ni bilo singlov (NO PLAY)", "No singles (NO PLAY)"); ic = "⛔"; P.push(en ? enText(noPlayPlain(t)) : noPlayPlain(t)); }
  else if (isSD(t)) {
    const L = t.legs || [], pl = L.filter(gPlay), tr = L.filter(g => !gPlay(g));
    const pd = pl.filter(g => g.leg_status === "WIN" || g.leg_status === "LOSS"), pw = pd.filter(g => g.leg_status === "WIN").length;
    if (t.status === "PENDING") { ic = "⏳"; cl = "v-wait"; h = LL("Singli čakajo na rezultate", "Singles waiting for results"); }
    else if (pl.length) { ic = t.profit_r >= 0 ? "✓" : "✕"; cl = t.profit_r >= 0 ? "v-win" : "v-loss"; h = LL(`Singli za igro · ${sgn(t.profit_r)}R`, `Played singles · ${sgn(t.profit_r)}R`); }
    else h = LL(`Samo spremljanje · ${sgn(t.track_r || 0)}R`, `Tracking only · ${sgn(t.track_r || 0)}R`);
    P.push(LL(`Model je ta dan kvalificiral <b>${L.length}</b> ${plural(L.length, "single", "singla", "single", "singlov")} (ocena ${ms}+): <b>${pl.length}</b> za igro (kvota dosežena, 1R vsak) in ${tr.length} samo za spremljanje (kvota prenizka).`,
      `The model qualified <b>${L.length}</b> single${L.length === 1 ? "" : "s"} that day (score ${ms}+): <b>${pl.length}</b> to play (odds reached, 1R each) and ${tr.length} tracking only (odds too low).`));
    if (pd.length) P.push(LL(`Igrani singli: ${pw} zadetih, ${pd.length - pw} nezadetih → <b class="${cls(t.profit_r)}">${sgn(t.profit_r)}R</b>.`, `Played singles: ${pw} won, ${pd.length - pw} lost → <b class="${cls(t.profit_r)}">${sgn(t.profit_r)}R</b>.`));
    const lost = pl.filter(g => g.leg_status === "LOSS");
    if (lost.length) P.push(LL(`Ni zadel: ${lost.map(g => `<b>${esc(g.home_team)} – ${esc(g.away_team)}</b> (${esc(pickPlain(g.pick_code, g.home_team, g.away_team))}, rezultat ${esc(g.final_score || "—")}, model je dal ${Math.round(g.true_prob * 100)} %)`).join(", ")}. Tudi par s 75 % verjetnostjo izgubi vsako četrto tekmo – zato ravni vložek 1R.`,
      `Lost: ${lost.map(g => `<b>${esc(g.home_team)} – ${esc(g.away_team)}</b> (${esc(enText(pickPlain(g.pick_code, g.home_team, g.away_team)))}, result ${esc(g.final_score || "—")}, model gave ${Math.round(g.true_prob * 100)}%)`).join(", ")}. Even a 75% pick loses one match in four – hence the flat 1R stake.`));
  }
  else {
    const kind = t.play ? LL("za igro", "to play") : LL("samo za spremljanje", "tracking only");
    const lowL = t.legs.filter(g => g.odds_mode !== "PLAY");
    if (t.status === "WIN") { ic = "✓"; cl = "v-win"; h = LL(`Tiket je zadel · ${sgn(t.profit_r)}R`, `Ticket won · ${sgn(t.profit_r)}R`); }
    else if (t.status === "LOSS") { ic = "✕"; cl = "v-loss"; h = LL("Tiket ni zadel · −1R", "Ticket lost · −1R"); }
    else if (t.status === "VOID") h = LL("Tiket razveljavljen", "Ticket void");
    else { ic = "⏳"; cl = "v-wait"; h = LL("Tiket čaka na rezultate", "Ticket waiting for results"); }
    P.push(LL(`Model je sestavil tiket iz ${t.legs.length} ${plural(t.legs.length, "para", "parov", "parov", "parov")} s skupno kvoto <b class="mono">${fx(t.total_odds)}</b> in povprečno oceno ${esc(t.avg_score)}. Tiket je bil <b>${kind}</b>.`,
      `The model built a ticket of ${t.legs.length} picks at total odds <b class="mono">${fx(t.total_odds)}</b>, average score ${esc(t.avg_score)}. The ticket was <b>${kind}</b>.`));
    if (!t.play && lowL.length) P.push(LL(`Zakaj samo spremljanje: najvišja kvota je bila prenizka pri ${lowL.map(g => `${esc(g.home_team)} – ${esc(g.away_team)} (${fx(g.best_odds)} < ${fx(minOdds(g))})`).join(", ")}.`,
      `Why tracking only: the best odds were too low for ${lowL.map(g => `${esc(g.home_team)} – ${esc(g.away_team)} (${fx(g.best_odds)} < ${fx(minOdds(g))})`).join(", ")}.`));
    const lost = t.legs.filter(g => g.leg_status === "LOSS");
    if (t.status === "LOSS" && lost.length) P.push(LL(`Padel je ${lost.map(g => `<b>${esc(g.home_team)} – ${esc(g.away_team)}</b> (${esc(pickPlain(g.pick_code, g.home_team, g.away_team))}, rezultat ${esc(g.final_score || "—")}, model je dal ${Math.round(g.true_prob * 100)} %)`).join(" in ")}. Pri ${Math.round((1 - t.combined_prob_pct / 100) * 100)} % možnosti za poraz tiketa se to zgodi približno ${t.combined_prob_pct < 50 ? "vsak drugi dan" : `enkrat na ${Math.max(2, Math.round(100 / (100 - t.combined_prob_pct)))} dni`}.`,
      `Lost on ${lost.map(g => `<b>${esc(g.home_team)} – ${esc(g.away_team)}</b> (${esc(enText(pickPlain(g.pick_code, g.home_team, g.away_team)))}, result ${esc(g.final_score || "—")}, model gave ${Math.round(g.true_prob * 100)}%)`).join(" and ")}. With a ${Math.round(100 - t.combined_prob_pct)}% chance of losing, this happens about ${t.combined_prob_pct < 50 ? "every other day" : `once every ${Math.max(2, Math.round(100 / (100 - t.combined_prob_pct)))} days`}.`));
    if (t.status === "WIN") P.push(t.play ? LL("Ker je bil tiket za igro, šteje v tvoj račun in v statistiko »Igrani«.", "As a PLAY ticket it counts in your account and in “Played” stats.")
      : LL("Tiket je zadel, a ni bil za igro – šteje samo v statistiko »Spremljani«.", "It won, but wasn’t a PLAY ticket – it counts only in “Tracked” stats."));
  }
  /* 2) kaj je model pregledal in kako so se izšle skupine */
  const G = { q: [], near: [], out: [] };
  picks.forEach(c => G[grpOf(c, ms)].push(c));
  const hr = l => { const dn = l.filter(c => c.leg_status === "WIN" || c.leg_status === "LOSS"), w = dn.filter(c => c.leg_status === "WIN").length; return { w, n: dn.length, r: dn.length ? w / dn.length : null }; };
  const hq = hr(G.q), hn = hr(G.near), ho = hr(G.out);
  if (picks.length) {
    P.push(LL(`Model je pregledal <b>${picks.length}</b> ${plural(picks.length, "par", "para", "pare", "parov")}: ${G.q.length} kvalificiranih (ocena ${ms}+), ${G.near.length} blizu praga in ${G.out.length} izločenih.`,
      `The model checked <b>${picks.length}</b> picks: ${G.q.length} qualified (score ${ms}+), ${G.near.length} near misses and ${G.out.length} dropped.`));
    const part = (lbl, x) => x.n ? `${lbl} ${x.w}/${x.n}` : null;
    const parts = [part(LL("kvalificirani", "qualified"), hq), part(LL("blizu praga", "near miss"), hn), part(LL("izločeni", "dropped"), ho)].filter(Boolean);
    if (parts.length) {
      P.push(LL(`Zadeli so: ${parts.join(" · ")}.`, `Won: ${parts.join(" · ")}.`));
    } else P.push(LL("Rezultati parov še niso znani.", "Pick results aren’t in yet."));
  }
  /* 3) seznam */
  const legKeys = new Set((t?.legs || []).map(g => g.event_id + "|" + g.pick_code));
  const playL = isSD(t) ? picks.filter(isPlay) : t && t.status !== "NO_PLAY" && t.play ? picks.filter(c => legKeys.has(c.event_id + "|" + c.pick_code)) : [];
  const rest = picks.filter(c => !playL.includes(c)), R = { q: [], near: [], out: [] };
  rest.forEach(c => R[grpOf(c, ms)].push(c));
  const by = (a, b) => (b.score ?? -1) - (a.score ?? -1);
  const sub = (cat, list, title) => list.length ? `<div class="csub ${cat}"><h4 class="csub-h"><i></i>${title} · ${list.length}</h4>${list.sort(by).map(c => candRow(c, cat, ms, t || { date: d })).join("")}</div>` : "";
  return head + `<div class="card verdict ${cl}" style="margin-top:12px"><div class="vi">${ic}</div><div class="vt"><h2 style="font-size:22px">${h}</h2>${P.map(x => `<p>${x}</p>`).join("")}</div></div>
    ${sub("play", playL, isSD(t) ? LL("Singli za igro", "Played singles") : LL("Igrano na tiketu", "Played on the ticket"))}${sub("q", R.q, LL("Kvalificirani", "Qualified"))}${sub("near", R.near, LL("Blizu praga", "Near miss"))}${sub("out", R.out, LL("Izločeni", "Dropped"))}
    <p class="small muted" style="margin-top:12px">${LL("Klikni par za podrobno razlago.", "Tap a pick for the full explanation.")}</p>`;
}

function renderHist() {
  const el = $("#tab-hist"), s = S(), all = s.history.tickets.slice().sort((a, b) => b.date.localeCompare(a.date));
  const mode = modeOf(), mL = t => (t.legs || []).filter(g => inSk(g, mode));
  const inMode = t => mode === "all" || (isSD(t) ? mL(t).length > 0 : t.status !== "NO_PLAY" && (mode === "play") === !!t.play);
  const allM = all.filter(inMode), f = UI.filt || "Vsi", list = f === "Vsi" ? allM : allM.filter(t => t.status === f);
  const cnt = k => (k === "Vsi" ? allM.length : allM.filter(t => t.status === k).length);
  const dayR = t => isSD(t) ? mL(t).reduce((a, g) => a + legR(g), 0) : t.profit_r;
  const row = t => { const L = isSD(t) ? mL(t) : t.legs || [], np = L.filter(gPlay).length, R = dayR(t);
    return `<details class="item tk2 ${t.status}"><summary><div class="hd"><div><span class="tid">${esc(t.id)}</span> ${statusChip(t.status)}${t.status !== "NO_PLAY" && (t.legs || []).length ? ` <span class="chip ${(isSD(t) ? np : t.play) ? "ok" : "pend"}">${(isSD(t) ? np : t.play) ? "IGRA" : "SPR."}</span>` : ""}<div class="dt">${esc(dShort(t.date))} · ${!(t.legs || []).length ? "brez singlov – premalo zanesljivih tekem" : isSD(t) ? `${L.length} ${plural(L.length, "single", "singla", "singli", "singlov")} · ${np} za igro · Ø ocena ${esc(t.avg_score)}` : `stari tiket · ${t.legs.length} pari · Ø ocena ${esc(t.avg_score)}`}</div></div>
      <div><div class="od">${isSD(t) ? (np ? np + "R" : "—") : t.total_odds ? fx(t.total_odds) : "—"}</div><div class="pr ${t.status === "PENDING" ? "pend" : t.status === "NO_PLAY" ? "nonec" : cls(R)}">${t.status === "PENDING" ? "…" : t.status === "NO_PLAY" ? "0.00R" : sgn(R) + "R"}</div></div></div></summary>
    ${L.length ? `<div class="legs">${L.map(g => `<div class="lgr ${esc(g.leg_status)}"><i></i><div><b>${esc(g.home_team)} – ${esc(g.away_team)}</b><small>${esc(g.league)} · ${esc(pickPlain(g.pick_code, g.home_team, g.away_team))} (${esc(g.pick_code)}) · ocena ${esc(g.score)}${isSD(t) ? ` · ${gPlay(g) ? "igra 1R" : "spremljano"}` : ""}</small></div><span class="o">${fx(g.odds)}</span><span class="fs">${esc(g.final_score || "–")}</span></div>`).join("")}</div>` : ""}</details>`; };
  el.innerHTML = `${demoStrip()}<h2>Zgodovina</h2><p class="sub">Vsak dan je zapisan – tudi dnevi brez singlov. Klikni dan v koledarju za razlago. Do 20. 12. 2026 je DailyFold igral tikete, od 21. 12. igra samo single po 1R.</p>
    ${modeSeg()}${calendar(mode)}
    <h3 class="sec">${LL("Dnevi s singli", "Days with singles")}</h3>
    <div class="perTabs">${[["Vsi", "Vsi"], ["WIN", "V plusu"], ["LOSS", "V minusu"], ["PENDING", "Odprti"], ...(mode === "all" ? [["NO_PLAY", "Brez singlov"]] : [])].map(([k, l]) => `<button class="perTab${k === f ? " on" : ""}" data-f="${k}">${l} · ${cnt(k)}</button>`).join("")}</div>
    <div class="card list" style="padding-top:6px;padding-bottom:6px">${list.length ? list.map(row).join("") : `<div class="empty"><p class="muted small">Za ta filter še ni dni.</p></div>`}</div>`;
  $$(".perTab", el).forEach(b => b.onclick = () => { UI.filt = b.dataset.f; saveUI(); renderHist(); });
  bindSrc(el); bindMode(el); bindCal(el);
}

/* ================================================================== ZAVIHEK: STATISTIKA */
let eqN = 0;
function equity(c) {
  if (c.length < 2) return `<p class="muted small" style="margin:14px 0 4px;text-align:center">Krivulja se pojavi po prvem obračunanem singlu.</p>`;
  const id = "eq" + (++eqN), W = matchMedia("(min-width:900px)").matches ? 1040 : 600, H = 200, P = 36, vals = c.map(x => x.cum), mn = Math.min(0, ...vals), mx = Math.max(0, ...vals), rg = mx - mn || 1;
  const X = i => P + (i / (c.length - 1)) * (W - P - 10), Y = v => 14 + (mx - v) / rg * (H - 40);
  const d = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join(" ");
  const ticks = [mx, (mx + mn) / 2, mn].map(v => `<text x="2" y="${Y(v) + 4}" font-size="12" class="axt">${v.toFixed(1)}</text><line x1="${P}" x2="${W - 10}" y1="${Y(v)}" y2="${Y(v)}" class="gridln" stroke-dasharray="2 4"/>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Krivulja kapitala v R">
    <defs><linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" class="stopA"/><stop offset="1" class="stopB"/></linearGradient>
    <linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="stopA" stop-opacity=".30"/><stop offset="1" class="stopA" stop-opacity="0"/></linearGradient></defs>
    ${ticks}<line x1="${P}" x2="${W - 10}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--edge)" stroke-width="1.2"/>
    <path d="${d} L${X(c.length - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z" fill="url(#${id}a)"/>
    <path d="${d}" fill="none" stroke="url(#${id}l)" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" pathLength="1" ${RM ? "" : `style="stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.8s ease .2s forwards"`}/>
    <circle cx="${X(c.length - 1)}" cy="${Y(vals.at(-1))}" r="5.5" class="enddot" stroke-width="3"/>
    <text x="${P}" y="${H - 4}" font-size="12" class="axt">${esc(c[1].date.slice(5))}</text><text x="${W - 10}" y="${H - 4}" font-size="12" text-anchor="end" class="axt">${esc(c.at(-1).date.slice(5))}</text></svg>`;
}
const PERS = [["today", "Danes"], ["week", "Ta teden"], ["month", "Ta mesec"], ["year", "Letos"], ["all", "Vsi"]];
function inPer(d, per) {
  if (per === "all" || !d) return true;
  const td = localDate(); d = String(d).slice(0, 10);
  if (per === "today") return d === td;
  if (per === "month") return d.slice(0, 7) === td.slice(0, 7);
  if (per === "year") return d.slice(0, 4) === td.slice(0, 4);
  const n = new Date(), mon = new Date(n.getFullYear(), n.getMonth(), n.getDate() - ((n.getDay() + 6) % 7));
  return d >= localDate(mon) && d <= td;
}
const avgA = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const legR = c => (c.leg_status === "WIN" ? c.odds - 1 : c.leg_status === "LOSS" ? -1 : 0);
function bandRows(list, key, defs) {
  return defs.map(([lbl, lo, hi]) => {
    const a = list.filter(c => { const v = key(c); return v != null && v >= lo && v < hi; });
    if (!a.length) return null;
    const w = a.filter(c => c.leg_status === "WIN").length;
    return { lbl, w, l: a.length - w, hit: w / a.length * 100, mp: avgA(a.map(c => c.true_prob)) * 100, need: 100 / avgA(a.map(c => c.odds)), R: a.reduce((s, c) => s + legR(c), 0) };
  }).filter(Boolean);
}
const bandTbl = (rows, first, empty) => rows.length ? `<table class="tbl"><thead><tr><th>${first}</th><th>W / L</th><th>Zadetki</th><th>Model</th><th>Potrebno</th><th>R</th></tr></thead><tbody>${rows.map(r =>
  `<tr><td class="mono"><b>${esc(r.lbl)}</b></td><td class="mono muted">${r.w} / ${r.l}</td><td class="mono ${r.hit >= r.need ? "pos" : "neg"}"><b>${fx(r.hit, 0)} %</b></td><td class="mono muted">${fx(r.mp, 0)} %</td><td class="mono muted">${fx(r.need, 0)} %</td><td class="mono ${cls(r.R)}"><b>${sgn(r.R)}</b></td></tr>`).join("")}</tbody></table>`
  : `<p class="muted small" style="padding:14px 0 4px">${empty}</p>`;
const ledRow = c => {
  const R = legR(c), st = c.leg_status;
  return `<details class="led"><summary><div class="hd"><div><b>${esc(c.home_team)} – ${esc(c.away_team)}</b> <span class="mono small gold">${esc(c.pick_code)} @ ${fx(c.odds)}</span>
    <div class="dt mono"><span class="chip ${isPlay(c) ? "ok" : "pend"}">${isPlay(c) ? "IGRA" : "SPR."}</span> ${esc(dShort(c.scan_date))} · ${esc(c.league)}${c.score != null ? ` · ocena ${esc(c.score)}` : ""} · ${esc(STAGE[c.stage] || c.stage)}</div></div>
    <b class="mono ${st === "PENDING" ? "pend" : cls(R)}">${st === "PENDING" ? "odprto" : st === "VOID" ? "void" : sgn(R) + "R"}</b></div></summary>
    <div class="led-g"><div><span>Verjetnost modela</span><b>${fx(c.true_prob * 100, 1)} %</b></div><div><span>Poštena kvota</span><b>${fx(c.fair_odds)}</b></div><div><span>Najvišja kvota</span><b>${fx(c.best_odds)}${c.best_book ? " · " + esc(c.best_book) : ""}</b></div>
    <div><span>Zahtevana kvota</span><b>${fx(minOdds(c))}</b></div><div><span>Uporabljena</span><b>${fx(c.odds)} (${c.odds_mode === "PLAY" ? "najvišja" : "poštena"})</b></div><div><span>Rezultat</span><b>${esc(c.final_score || "—")}</b></div></div></details>`;
};
/* vrstica v slogu GoalCompound: zaprta, + / − odpre, barve in razlage */
const glRow = c => {
  const play = isPlay(c), R = legR(c), st = c.leg_status, ms = 76;
  const back = c.pick_code === "2" || c.pick_code === "X2" ? c.away_team : c.home_team;
  const rc = st === "WIN" ? "pos" : st === "LOSS" ? "neg" : "";
  const okOdds = (c.odds_mode ?? c.mode) === "PLAY";
  return `<details class="gl${play ? " gl-play" : ""}${rsCls(play, st)}"><summary>${av(back, "xs")}
    <span class="gl-m"><b class="gl-t">${esc(c.home_team)} – ${esc(c.away_team)}</b>
      <span class="gl-s mono">${esc(dShort(c.scan_date))} · ${esc(pickPlain(c.pick_code, c.home_team, c.away_team))} · <span style="color:var(--pend)">@${fx(c.odds)}</span>${c.final_score ? ` · <b class="${rc}">${esc(c.final_score)}</b>` : ""}</span></span>
    <span class="gl-r"><b class="mono ${st === "PENDING" ? "muted" : cls(R)}">${st === "PENDING" ? "odprto" : st === "VOID" ? "void" : sgn(R) + "R"}</b>${play ? `<span class="tagc play">● IGRANO</span>` : `<span class="tagc trk">SPREMLJANO ✓</span>`}</span>
    <span class="pm"></span></summary>
    <div class="gl-g">
      ${gm(tipL("Kvota ob stavi", "odds"), fx(c.odds) + (okOdds ? "" : " (poštena)"), okOdds ? "pos" : "pend")}
      ${gm(tipL("Zahtevana kvota", "req"), fx(minOdds(c)))}
      ${gm(tipL("Najvišja kvota", "best"), fx(c.best_odds) + (c.best_book ? " · " + esc(c.best_book) : ""), okOdds ? "pos" : "neg")}
      ${gm(tipL("Poštena kvota", "fair"), fx(c.fair_odds))}
      ${gm(tipL("Verjetnost modela", "prob"), c.true_prob ? fx(c.true_prob * 100, 1) + " %" : "—", c.true_prob >= .7 ? "pos" : "")}
      ${gm(tipL("Ocena (Score)", "score"), c.score != null ? c.score + " / 100" : "—", c.score == null ? "" : c.score >= ms ? "pos" : c.score >= 70 ? "pend" : "neg")}
      ${gm(tipL("Faza", "stage"), esc(STAGE[c.stage] || c.stage || "—"), c.stage === "SELECTED" ? "pos" : "")}
      ${gm(tipL("Ocena za igro", "verdict"), play ? "ustrezala" : "ni ustrezala", play ? "pos" : "neg")}
    </div>
    ${!play && c.reason ? `<div class="gl-why"><b>Zakaj samo spremljano:</b> ${esc(c.reason)}${okOdds ? "" : " · kvota prenizka"}</div>` : ""}
  </details>`;
};
function glGroups(rows, lim) {
  const grp = (play, list) => {
    if (!list.length) return "";
    const d = list.filter(c => c.leg_status === "WIN" || c.leg_status === "LOSS"), w = d.filter(c => c.leg_status === "WIN").length, R = d.reduce((a, c) => a + legR(c), 0);
    return `<section class="glsec"><div class="glsec-h ${play ? "play" : "trk"}"><b><i></i>${play ? "Igrano" : "Spremljano"} (${list.length})</b><span class="mono small muted">${w} / ${d.length - w} · <b class="${cls(R)}">${sgn(R)}R</b></span></div>
      ${list.slice(0, lim).map(glRow).join("")}</section>`;
  };
  return grp(true, rows.filter(isPlay)) + grp(false, rows.filter(c => !isPlay(c)));
}
/* ================================================================== SINGLI: kaj če bi vsak par igral posebej (1R na par) */
const SG = Object.assign({ grp: "all", odds: "best", val: "all" }, (() => { try { return JSON.parse(localStorage.getItem("rt.sg1")) || {}; } catch { return {}; } })());
const saveSG = () => { try { localStorage.setItem("rt.sg1", JSON.stringify(SG)); } catch {} };
/* vsi pari brez podvojitev (isti dogodek + izbira: zadnji pregled) */
function allPicks() {
  const m = new Map();
  (S().cands || []).forEach(c => { const k = c.event_id + "|" + c.pick_code, p = m.get(k); if (!p || (c.scanned_at || "") > (p.scanned_at || "")) m.set(k, c); });
  return [...m.values()];
}
const sgOdds = c => (SG.odds === "median" ? c.odds_median ?? c.best_odds : c.best_odds) ?? c.odds;
const sgVal = c => (c.odds_mode ?? c.mode) === "PLAY";
const SGRP = [["all", "Vsi pari", "All picks"], ["s70", "Ocena 70+", "Score 70+"], ["q", "Kvalificirani", "Qualified"], ["near", "Blizu praga", "Near miss"], ["out", "Izločeni", "Dropped"]];
function sgFilter(list, grp, val) {
  return list.filter(c => {
    const g = grpOf(c, 76);
    const okG = grp === "all" || (grp === "s70" ? c.score != null && c.score >= 70 && c.stage !== "VETO" : g === grp);
    return okG && (val === "all" || sgVal(c));
  });
}
function sgStats(list) {
  const d = list.filter(c => c.leg_status === "WIN" || c.leg_status === "LOSS").sort((a, b) => (a.kickoff || "").localeCompare(b.kickoff || ""));
  let cum = 0; const curve = [{ date: d[0]?.scan_date || "", cum: 0 }];
  d.forEach(c => { cum += c.leg_status === "WIN" ? sgOdds(c) - 1 : -1; curve.push({ date: c.scan_date, cum: +cum.toFixed(2) }); });
  const w = d.filter(c => c.leg_status === "WIN").length, ao = d.length ? avgA(d.map(sgOdds)) : 0;
  return { n: d.length, w, l: d.length - w, R: cum, roi: d.length ? cum / d.length * 100 : 0, hit: d.length ? w / d.length * 100 : 0, need: ao ? 100 / ao : 0, ao, open: list.filter(c => c.leg_status === "PENDING").length, curve };
}
const sgRow = (lbl, x) => x.n ? `<tr><td><b>${lbl}</b></td><td class="mono muted">${x.w} / ${x.l}</td><td class="mono ${x.hit >= x.need ? "pos" : "neg"}"><b>${fx(x.hit, 0)} %</b></td><td class="mono muted">${fx(x.need, 0)} %</td><td class="mono ${cls(x.R)}"><b>${sgn(x.R)}</b></td><td class="mono ${cls(x.roi)}">${sgn(x.roi, 0)} %</td></tr>` : "";
const sgTbl = (title, rows) => { const r = rows.map(([l, x]) => sgRow(l, x)).join(""); return r ? `<div class="card"><h4 class="h4">${title}</h4><table class="tbl"><thead><tr><th></th><th>W / L</th><th>${LL("Zadetki", "Hits")}</th><th>${LL("Potrebno", "Needed")}</th><th>R</th><th>ROI</th></tr></thead><tbody>${r}</tbody></table></div>` : ""; };
function openSingles() {
  let sh = $("#singles");
  if (!sh) { document.body.insertAdjacentHTML("beforeend", `<div class="sheet" id="singles" hidden role="dialog"><div class="in sgin" id="sgIn"></div></div>`); sh = $("#singles"); }
  renderSingles(); sh.hidden = false; sh.scrollTop = 0;
}
function renderSingles() {
  const sp = UI.sp || "all", mode = modeOf();
  const base = allPicks().filter(c => inPer(c.scan_date, sp) && (mode === "all" || isPlay(c) === (mode === "play")));
  const list = sgFilter(base, SG.grp, SG.val), st = sgStats(list);
  const tk = computeStats(S().history.tickets.filter(t => inPer(t.date, sp)), "play");
  const by = (keyf, defs) => defs.map(([l, f]) => [l, sgStats(list.filter(f))]);
  const scoreB = by(c => c.score, [["< 60", c => c.score != null && c.score < 60], ["60–69", c => c.score >= 60 && c.score < 70], ["70–75", c => c.score >= 70 && c.score < 76], ["76+", c => c.score >= 76], [LL("brez ocene", "no score"), c => c.score == null]]);
  const pickB = ["1", "2", "1X", "X2"].map(k => [k === "1" ? LL("1 · zmaga domačih", "1 · home win") : k === "2" ? LL("2 · zmaga gostov", "2 · away win") : k === "1X" ? LL("1X · domači ne izgubijo", "1X · home doesn’t lose") : LL("X2 · gostje ne izgubijo", "X2 · away doesn’t lose"), sgStats(list.filter(c => c.pick_code === k))]);
  const oddsB = by(null, [["1.20–1.29", c => sgOdds(c) < 1.3], ["1.30–1.39", c => sgOdds(c) >= 1.3 && sgOdds(c) < 1.4], ["1.40+", c => sgOdds(c) >= 1.4]]);
  const valB = [[LL("Kvota dovolj visoka", "Odds high enough"), sgStats(list.filter(sgVal))], [LL("Kvota prenizka", "Odds too low"), sgStats(list.filter(c => !sgVal(c)))]];
  const lg = [...new Set(list.map(c => c.league))].map(l => [esc(l), sgStats(list.filter(c => c.league === l))]).filter(([, x]) => x.n).sort((a, b) => b[1].R - a[1].R);
  /* iskanje obetavnega filtra (samo hipoteza – preveri naprej) */
  const all = sgFilter(base, "all", "all"), MIN = 20, cands = [];
  for (const ms of [0, 60, 65, 70, 72, 74, 76]) for (const pk of ["all", "1", "2", "1X", "X2"]) for (const v of ["all", "val"]) {
    const x = sgStats(all.filter(c => (ms === 0 || (c.score != null && c.score >= ms && c.stage !== "VETO")) && (pk === "all" || c.pick_code === pk) && (v === "all" || sgVal(c))));
    if (x.n >= MIN) cands.push({ ms, pk, v, x });
  }
  cands.sort((a, b) => b.x.roi - a.x.roi);
  const doneAll = sgStats(all).n;
  const sugg = cands.length ? `<ol class="sgsug">${cands.slice(0, 3).map(c => `<li><b>${c.ms ? LL("ocena ", "score ") + c.ms + "+" : LL("vsi pari", "all picks")}${c.pk !== "all" ? " · " + c.pk : ""}${c.v === "val" ? LL(" · samo dovolj visoka kvota", " · odds high enough only") : ""}</b> — ${c.x.n} ${LL("parov", "picks")}, ${fx(c.x.hit, 0)} % ${LL("zadetih", "won")}, <b class="${cls(c.x.R)}">${sgn(c.x.R)}R</b> (ROI ${sgn(c.x.roi, 1)} %)</li>`).join("")}</ol>`
    : `<p class="small muted">${LL(`Za predlog je potrebnih vsaj ${MIN} obračunanih parov v posamezni skupini. Zdaj jih je skupaj ${doneAll}.`, `A suggestion needs at least ${MIN} settled picks per group. There are ${doneAll} in total now.`)}</p>`;
  const segB = (key, opts) => `<div class="seg sgseg">${opts.map(([k, sl, en]) => `<button class="${SG[key] === k ? "on" : ""}" data-sg="${key}:${k}">${LL(sl, en)}</button>`).join("")}</div>`;
  $("#sgIn").innerHTML = `<div class="nw-top"><div><small class="muted">${LL("Simulacija", "Simulation")}</small><h2 style="margin:2px 0 0">${LL("Kaj če bi igral single?", "What if you played singles?")}</h2></div><button class="btn ghost sm" data-close>${LL("Zapri", "Close")}</button></div>
    <p class="sub" style="margin-top:8px">${LL("Vsak zabeležen par posebej (tudi tisti pod pragom), vložek <b>1R na par</b>. Tako preverjaš, ali bi drugačen filter deloval bolje od singlov modela. Brez dodatnih klicev.", "Every logged pick on its own (including those below the threshold), <b>1R per pick</b>. This checks whether a different filter would beat the model’s singles. No extra calls.")}</p>
    ${modeSeg()}
    <div class="sgctl"><div><span class="small muted">${LL("Kateri pari", "Which picks")}</span>${segB("grp", SGRP)}</div>
      <div><span class="small muted">${LL("Kvota", "Odds")}</span>${segB("odds", [["best", "Najvišja", "Best"], ["median", "Povprečna", "Typical"]])}</div>
      <div><span class="small muted">${LL("Pogoj kvote", "Odds rule")}</span>${segB("val", [["all", "Vsi", "All"], ["val", "Samo dovolj visoka", "High enough only"]])}</div></div>
    <div class="card act sperf"><div class="row" style="align-items:flex-end;flex-wrap:wrap"><div><div class="lbl3">${LL("Singli · 1R na par", "Singles · 1R per pick")}</div><div class="bigR mono ${cls(st.R)}">${sgn(st.R)}R</div></div>
      <span class="mono muted small">${st.n} ${LL("obračunanih", "settled")} · ${st.open} ${LL("odprtih", "open")}</span></div>
      <div class="eqwrap">${equity(st.curve)}</div>
      <div class="tiles">${[[LL("Zadetnost", "Hit rate"), st.n ? fx(st.hit, 1) + " %" : "—"], ["ROI", st.n ? sgn(st.roi, 1) + " %" : "—"], [LL("Povpr. kvota", "Avg odds"), st.ao ? fx(st.ao) : "—"], [LL("Potrebna zadetnost", "Needed hit rate"), st.need ? fx(st.need, 1) + " %" : "—"], [LL("Igrani singli modela (isto obdobje)", "Model’s played singles (same period)"), (tk.settled ? sgn(tk.profit_r) + "R" : "—") + ` <small>(${tk.settled})</small>`]].map(([k, v]) => `<div class="tile"><b class="mono">${v}</b><span>${k}</span></div>`).join("")}</div></div>
    <div class="card sgnote"><h4 class="h4">${LL("Najbolj obetaven filter do zdaj", "Most promising filter so far")}</h4>${sugg}
      <p class="small muted" style="margin:8px 0 0">${LL("To je samo hipoteza iz preteklih parov – ker je izbrana naknadno, je skoraj vedno preveč optimistična. Pravo preverjanje je, da filter od danes naprej spremljaš na novih dneh.", "This is only a hypothesis from past picks – chosen after the fact, it is almost always too optimistic. The real test is to track the filter on new days from now on.")}</p></div>
    <div class="g2">${sgTbl(LL("Po oceni", "By score"), scoreB)}${sgTbl(LL("Po vrsti stave", "By bet type"), pickB)}</div>
    <div class="g2">${sgTbl(LL("Po kvoti", "By odds"), oddsB)}${sgTbl(LL("Po pogoju kvote", "By odds rule"), valB)}</div>
    ${sgTbl(LL("Po ligi", "By league"), lg)}
    <p class="small muted">${LL("Pozor: »najvišja« kvota je najboljša med vsemi stavnicami hkrati – v praksi je redko dosežeš vedno. »Povprečna« je bližje temu, kar dobiš pri eni stavnici. Pri majhnem številu parov lahko nekaj zadetkov ali porazov popolnoma spremeni sliko.", "Note: “best” odds are the best across all bookmakers at once – rarely achievable every time. “Typical” is closer to what one bookmaker gives. With few picks, a handful of results can change the picture completely.")}</p>`;
  $$("[data-sg]", $("#sgIn")).forEach(b => b.onclick = () => { const [k, v] = b.dataset.sg.split(":"); SG[k] = v; saveSG(); renderSingles(); });
  $$("[data-mode]", $("#sgIn")).forEach(b => b.onclick = () => { UI.sk = b.dataset.mode; saveUI(); renderSingles(); renderHist(); renderStat(); });
}

/* ---- Statistika: dolgoročna sled singlov + zložljivi oddelki ---- */
const LS_SACC = "rt.sacc1";
const SACC = new Set((() => { try { return JSON.parse(localStorage.getItem(LS_SACC)) || ["tiketi"]; } catch { return ["tiketi"]; } })());
const saveSacc = () => { try { localStorage.setItem(LS_SACC, JSON.stringify([...SACC])); } catch {} };
const accO = (k, title, meta = "") => `<details class="acc" data-acc="${k}"${SACC.has(k) ? " open" : ""}><summary><span class="acc-t">${title}</span>${meta ? `<span class="acc-m mono">${meta}</span>` : ""}<span class="acc-x" aria-hidden="true"></span></summary><div class="acc-b">`;
const accC = `</div></details>`;
function openAcc(k) {
  $$("details.acc").forEach(d => { d.open = d.dataset.acc === k; });
  const d = $(`details.acc[data-acc="${k}"]`); if (d) setTimeout(() => window.scrollTo({ top: d.getBoundingClientRect().top + scrollY - 90, behavior: "smooth" }), 30);
}
document.addEventListener("toggle", e => {
  const d = e.target; if (!d.matches?.("details.acc")) return;
  d.open ? SACC.add(d.dataset.acc) : SACC.delete(d.dataset.acc); saveSacc();
  $$(`[data-accgo="${d.dataset.acc}"]`).forEach(b => b.classList.toggle("on", d.open));
}, true);
document.addEventListener("click", e => { const b = e.target.closest("[data-accgo]"); if (b) openAcc(b.dataset.accgo); });
function singlesHero(sp) {
  const q = allPicks().filter(c => isQual(c) && inPer(c.scan_date, sp));
  const ok = sStats(q.filter(sOk)), low = sStats(q.filter(c => !sOk(c))), all = sStats(q);
  const nearLo = MS() - 5;
  const near = sStats(allPicks().filter(c => inPer(c.scan_date, sp) && c.stage === "BELOW_SCORE" && c.score != null && c.score >= nearLo && c.score < MS()));
  const goal = 80, bar = (x, need) => `<div class="hitbar"><i style="width:${Math.min(100, x)}%" class="${x >= need ? "ok" : "no"}"></i><em style="left:${need}%" title="${LL("potrebno", "needed")}"></em><u style="left:${goal}%" title="${LL("cilj 80 %", "goal 80%")}"></u></div>`;
  const tile = (v, l, c = "") => `<div class="tile"><b class="mono ${c}">${v}</b><span>${l}</span></div>`;
  const sub = (lbl, x, c) => `<div class="sgsub ${c}"><span>${lbl}</span><b class="mono">${x.n ? `${x.w} / ${x.l} · ${fx(x.hit, 0)} %` : "—"}</b><b class="mono ${cls(x.R)}">${x.n ? sgn(x.R) + " R" : "—"}</b></div>`;
  return `<div class="card act shero"><div class="row" style="align-items:flex-end;flex-wrap:wrap;gap:8px"><div>
      <div class="lbl3">${LL("Dolgoročna sled · singli kvalificiranih", "Long-term record · qualified singles")} (Score ${MS()}+ · 1R)</div>
      <div class="bigR mono ${cls(ok.R)}">${ok.n ? sgn(ok.R) + "R" : "0.00R"}</div>
      <div class="small muted">${LL("Singli, kjer je bila kvota dosežena (za igro)", "Singles where the odds were reached (playable)")}</div></div>
      <span class="mono muted small">${ok.n} ${LL("obračunanih", "settled")} · ${ok.open} ${LL("odprtih", "open")}</span></div>
    <div class="hitrow"><div class="row"><span class="small"><b>${LL("Zadetost", "Hit rate")} ${ok.n ? fx(ok.hit, 1) + " %" : "—"}</b> · ${LL("potrebno", "needed")} ${ok.need ? fx(ok.need, 1) + " %" : "—"} · ${LL("cilj", "goal")} ${goal} %</span>
      <span class="small ${ok.n && ok.hit >= ok.need ? "pos" : ok.n ? "neg" : "muted"}"><b>${ok.n ? (ok.hit >= ok.need ? LL("nad pragom ✓", "above break-even ✓") : LL("pod pragom", "below break-even")) : LL("čaka na prve rezultate", "waiting for first results")}</b></span></div>${bar(ok.n ? ok.hit : 0, ok.need || 76)}</div>
    <div class="eqwrap">${equity(ok.curve)}</div>
    <div class="tiles">${tile(`${ok.w} / ${ok.l}`, "W / L")}${tile(ok.n ? sgn(ok.roi, 1) + " %" : "—", "ROI", ok.n ? cls(ok.roi) : "")}${tile(ok.ao ? fx(ok.ao) : "—", LL("Ø kvota", "Avg odds"))}${tile(ok.n ? "−" + fx(ok.dd) + "R" : "—", "Max drawdown", ok.dd ? "neg" : "")}${tile(ok.open, LL("Odprti", "Open"))}</div>
    <div class="sgsplit">${sub(LL("● Za igro (kvota dosežena)", "● Playable (odds reached)"), ok, "g-pl")}${sub(LL("Kvota prenizka (samo spremljano)", "Odds too low (tracked only)"), low, "g-tr")}${sub(LL("Vsi kvalificirani skupaj", "All qualified together"), all, "")}${sub(LL(`Za primerjavo: blizu praga (Score ${nearLo}–${MS() - 1})`, `For comparison: near miss (Score ${nearLo}–${MS() - 1})`), near, "g-nr")}</div>
    <p class="small muted" style="margin:10px 0 0">${LL("Za zanesljivo oceno potrebujemo vsaj 100 obračunanih singlov. Pri Ø kvoti ~1.30 je za dobiček potrebnih okoli 77 % zadetkov – 80 %+ dolgoročno pomeni stabilen plus.", "A reliable verdict needs at least 100 settled singles. At avg odds ~1.30 about 77% hits are needed to profit – 80%+ long-term means a steady plus.")}</p></div>`;
}
function renderStat() {
  const el = $("#tab-stat"), s = S(), sp = UI.sp || "all", sk = modeOf(), lim = UI.lim || 30;
  const perT = s.history.tickets.filter(t => inPer(t.date, sp));
  const cdAll = (s.cands || []).filter(c => inPer(c.scan_date, sp));
  const cd = cdAll.filter(c => sk === "all" || isPlay(c) === (sk === "play"));
  const done = cd.filter(c => c.leg_status === "WIN" || c.leg_status === "LOSS");
  const st = computeStats(perT, sk);
  const head = { all: "Vsi singli skupaj (1R na single)", play: "Igrani singli (kvota dosežena, 1R)", track: "Spremljani singli (po pošteni kvoti)" }[sk];
  const fnames = { market: "Trg", form: "Forma", goals: "Goli", context: "Kont." };
  const fac = Object.keys(FMAX).map(k => { const f = st.factors[k] || { win: 0, loss: 0 }; return `<div class="f"><span>${fnames[k]}</span><div class="trk2"><s class="w" style="width:${f.win / FMAX[k] * 100}%"></s><s class="l" style="width:${f.loss / FMAX[k] * 100}%"></s></div><span style="color:var(--pos)">${f.win ? fx(f.win, 1) : "–"}</span><span style="color:var(--bad)">${f.loss ? fx(f.loss, 1) : "–"}</span></div>`; }).join("");
  const be = st.avg_odds ? 100 / st.avg_odds : 0;
  const tiles = [["Obračunanih", st.settled], ["Zadetnost", st.settled ? fx(st.hit_rate_pct, 1) + " %" : "—"], ["ROI", st.settled ? sgn(st.roi_pct, 1) + " %" : "—"], ["Povpr. kvota", st.avg_odds ? fx(st.avg_odds) : "—"], ["Potrebna zadetnost", be ? fx(be, 1) + " %" : "—"]]
    .map(([k, v]) => `<div class="tile"><b class="mono">${v}</b><span>${k}</span></div>`).join("");
  const scoreRows = bandRows(done, c => c.score, [["< 70", -1, 70], ["70–75", 70, 76], ["76–81", 76, 82], ["82+", 82, 101]]);
  const oddsRows = bandRows(done, c => c.odds, [["< 1.25", 1, 1.25], ["1.25–1.29", 1.25, 1.3], ["1.30–1.39", 1.3, 1.4], ["1.40–1.59", 1.4, 1.6], ["1.60+", 1.6, 99]]);
  const cw = done.filter(c => c.leg_status === "WIN").length, n = done.length;
  const roiOf = k => (n ? done.reduce((a, c) => a + (c.leg_status === "WIN" ? c[k] - 1 : -1), 0) / n * 100 : 0);
  /* seznam parov: lasten preklop Igrani / Spremljani / Vsi – nanj so vezani številke, procenti, graf in seznam tekem */
  const lk = ["play", "track", "all"].includes(UI.lk) ? UI.lk : "play";
  const inLk = c => lk === "all" || isPlay(c) === (lk === "play");
  const lkN = { play: cdAll.filter(isPlay).length, track: cdAll.filter(c => !isPlay(c)).length, all: cdAll.length };
  const rows = cdAll.filter(inLk).sort((a, b) => (b.kickoff || "").localeCompare(a.kickoff || ""));
  const ls = sStats(rows);
  const lkHead = { play: LL("Igrani pari (kvota dosežena, 1R)", "Played picks (odds reached, 1R)"), track: LL("Spremljani pari (po pošteni kvoti)", "Tracked picks (at fair odds)"), all: LL("Vsi pari skupaj (1R na par)", "All picks (1R each)") }[lk];
  el.innerHTML = `<h2>Statistika</h2><p class="sub">Vložek je vedno 1R na single. Zgoraj je dolgoročna sled singlov, spodaj odpri oddelek, ki te zanima.${computeStats(s.history.tickets, "play").settled < 100 ? ` <b>Do vsaj 100 obračunanih singlov so številke samo okvirne.</b>` : ""}</p>
    <div class="sfilt"><div class="perTabs">${PERS.map(([k, l]) => `<button class="perTab${k === sp ? " on" : ""}" data-sp="${k}">${l}</button>`).join("")}</div></div>
    ${singlesHero(sp)}
    ${myCard("Tvoji singli")}
    <div class="accNav">${[["tiketi", LL("Singli in koledar", "Singles & calendar")], ["kalib", LL("Kalibracija", "Calibration")], ["pari", LL("Vsi pregledani pari", "All scanned picks")], ["seznam", LL("Seznam parov", "Pick list")]].map(([k, l]) => `<button type="button" class="accChip${SACC.has(k) ? " on" : ""}" data-accgo="${k}">${l}</button>`).join("")}</div>
    ${accO("tiketi", LL("Singli (1R na single) in koledar", "Singles (1R each) & calendar"), `${st.settled} · ${sgn(st.profit_r)}R`)}
    ${modeSeg()}
    <div class="card act sperf">
      <div class="row" style="align-items:flex-end;flex-wrap:wrap"><div><div class="lbl3">${head}</div><div class="bigR mono ${cls(st.profit_r)}">${sgn(st.profit_r)}R</div></div><span class="mono muted small">${st.settled} obračunanih · ${st.pending} odprtih · ${st.no_play_days} NO PLAY</span></div>
      <div class="eqwrap">${equity(st.equity_curve)}</div><div class="tiles">${tiles}</div>
    </div>
    <h3 class="sec">${LL("Koledar", "Calendar")}</h3>${calendar(sk)}
    ${accC}${accO("kalib", LL("Kalibracija: ocena, kvote, dejavniki", "Calibration: score, odds, factors"))}
    <div class="g2">
      <div class="card"><h4 class="h4">Kalibracija singlov</h4>
        <div class="cal" style="padding:0"><div class="r"><span>Obračunani singli (W / L)</span><b><span class="pos">${st.wins}</span> / <span class="neg">${st.losses}</span></b></div>
        <div class="r"><span>Odprti singli (PENDING)</span><b class="pend">${st.pending}</b></div><div class="r"><span>Najdaljši niz zmag</span><b class="pos">${st.best_win_streak}</b></div>
        <div class="r"><span>Najdaljši niz porazov</span><b class="neg">${st.worst_loss_streak}</b></div><div class="r"><span>Max drawdown</span><b class="neg">${st.max_drawdown_r ? "−" + fx(st.max_drawdown_r) + "R" : "0.00R"}</b></div></div></div>
      <div class="card"><h4 class="h4">Ø ocena: zadeti proti nezadetim</h4><p class="muted small" style="margin:0 0 6px">Ali višja ocena res pogosteje zadene?</p>
        <div class="vs3"><div><b class="pos">${st.avg_score_win ? fx(st.avg_score_win, 1) : "—"}</b><span>Ø ocena zadetih</span></div><div><b class="neg">${st.avg_score_loss ? fx(st.avg_score_loss, 1) : "—"}</b><span>Ø ocena nezadetih</span></div></div>
        <div class="fac">${fac}</div><div class="legend"><span><i style="background:var(--pos)"></i>WIN singli</span><span><i style="background:var(--bad)"></i>LOSS singli</span><span>Ø točk po dejavniku</span></div></div>
    </div>
    <div class="g2">
      <div class="card"><h4 class="h4">Zadetnost po oceni</h4><p class="muted small" style="margin:0">Vsi pregledani pari: dejanska zadetnost proti napovedi modela in proti zadetnosti, ki je potrebna za dobiček.</p>${bandTbl(scoreRows, "Ocena", "Še ni obračunanih parov z oceno.")}</div>
      <div class="card"><h4 class="h4">Uspešnost po pasovih kvot</h4><p class="muted small" style="margin:0">Zeleno = zadetnost je višja od potrebne za dobiček.</p>${bandTbl(oddsRows, "Pas", "Še ni obračunanih kandidatov.")}</div>
    </div>
    ${accC}${accO("pari", LL("Vsi pregledani pari", "All scanned picks"), `${cd.length}`)}
    <div class="card"><h4 class="h4">Vsi pregledani pari</h4>
      <div class="cal" style="padding:0" id="candSum"><div class="r"><span>Zabeleženih tipov</span><b>${cd.length}</b></div><div class="r"><span>Obračunanih (W / L)</span><b>${cw} / ${n - cw} · ${cd.length - n} odprtih</b></div>
      <div class="r"><span>Zadetnost kandidatov</span><b>${n ? fx(cw / n * 100, 1) : "—"}% <span class="muted">(napovedano ${n ? fx(avgA(done.map(c => c.true_prob)) * 100, 1) : "—"}%)</span></b></div>
      <div class="r"><span>Ø najvišja / poštena kvota</span><b>${n ? fx(avgA(done.map(c => c.best_odds))) + " / " + fx(avgA(done.map(c => c.fair_odds))) : "—"}</b></div>
      <div class="r"><span>ROI po najvišji kvoti</span><b class="${cls(roiOf("best_odds"))}">${n ? sgn(roiOf("best_odds"), 1) + "%" : "—"}</b></div><div class="r"><span>ROI po pošteni kvoti</span><b class="${cls(roiOf("fair_odds"))}">${n ? sgn(roiOf("fair_odds"), 1) + "%" : "—"}</b></div>
      <div class="r"><span>Delež parov z dovolj visoko kvoto</span><b>${cd.length ? fx(cd.filter(c => c.odds_mode === "PLAY").length / cd.length * 100, 0) + "%" : "—"}</b></div></div></div>
    ${accC}${accO("seznam", LL("Seznam parov in simulacija singlov", "Pick list & singles simulation"), `${lkN[lk]}`)}
    <div class="mseg" role="tablist">${[["play", "Igrani", "Played"], ["track", "Spremljani", "Tracked"], ["all", "Vsi", "All"]].map(([k, sl, en]) => `<button role="tab" class="${k === lk ? "on " + k : ""}" data-lk="${k}"><b>${LL(sl, en)}</b><span>${lkN[k]} ${LL("parov", "picks")}</span></button>`).join("")}</div>
    <div class="card act sperf">
      <div class="row" style="align-items:flex-end;flex-wrap:wrap"><div><div class="lbl3">${lkHead}</div><div class="bigR mono ${cls(ls.R)}">${sgn(ls.R)}R</div></div><span class="mono muted small">${ls.n} ${LL("obračunanih", "settled")} · ${ls.open} ${LL("odprtih", "open")}</span></div>
      <div class="hitrow"><div class="row"><span class="small"><b>${LL("Zadetost", "Hit rate")} ${ls.n ? fx(ls.hit, 1) + " %" : "—"}</b> · ${LL("potrebno", "needed")} ${ls.need ? fx(ls.need, 1) + " %" : "—"}</span>
        <span class="small ${ls.n && ls.hit >= ls.need ? "pos" : ls.n ? "neg" : "muted"}"><b>${ls.n ? (ls.hit >= ls.need ? LL("nad pragom ✓", "above break-even ✓") : LL("pod pragom", "below break-even")) : LL("čaka na rezultate", "waiting for results")}</b></span></div>
        <div class="hitbar"><i style="width:${Math.min(100, ls.n ? ls.hit : 0)}%" class="${ls.hit >= ls.need ? "ok" : "no"}"></i><em style="left:${ls.need || 76}%"></em></div></div>
      <div class="eqwrap">${equity(ls.curve)}</div>
      <div class="tiles">${[["W / L", `${ls.w} / ${ls.l}`], [LL("Zadetnost", "Hit rate"), ls.n ? fx(ls.hit, 0) + " %" : "—"], ["ROI", ls.n ? sgn(ls.roi, 1) + " %" : "—"], [LL("Ø kvota", "Avg odds"), ls.ao ? fx(ls.ao) : "—"], ["Max drawdown", ls.n ? "−" + fx(ls.dd) + "R" : "—"]]
        .map(([k, v], i) => `<div class="tile"><b class="mono ${i === 2 && ls.n ? cls(ls.roi) : ""}">${v}</b><span>${k}</span></div>`).join("")}</div>
    </div>
    <button class="btn sgbtn" id="sgOpen"><b>${LL("Kaj če bi igral single?", "What if you played singles?")}</b><span>${LL("Vsak par posebej po 1R – dobiček, zadetnost in najbolj obetavni filtri", "Each pick on its own at 1R – profit, hit rate and the most promising filters")}</span></button>
    <details class="acc" data-acc="tekme"${SACC.has("tekme") ? " open" : ""}><summary><span class="acc-t">${LL("Tekme", "Matches")} · ${{ play: LL("igrane", "played"), track: LL("spremljane", "tracked"), all: LL("vse", "all") }[lk]}</span><span class="acc-m mono">${rows.length}</span><span class="acc-x" aria-hidden="true"></span></summary><div class="acc-b">
      <p class="small muted" style="margin:0 0 8px">${LL("Klikni vrstico za kvote in vir.", "Tap a row for odds and source.")}</p>
      ${rows.length ? `<div class="glw">${glGroups(rows, lim)}</div>${rows.length > lim ? `<button class="btn ghost" id="moreLed" style="margin-top:12px;width:100%">${LL("Prikaži več", "Show more")}</button>` : ""}` : `<p class="muted small" style="text-align:center;padding:18px 0">${LL("V tem obdobju še ni zabeleženih tipov.", "No picks logged in this period yet.")}</p>`}
    </div></details>
    ${accC}
    <p class="by2">DailyFold · <a class="rxp" href="https://raxdev-apps.github.io/" target="_blank" rel="noopener"><b>by RAXDEV</b> · RX portal</a> · stave so na papirju, samo za analizo · 18+</p>`;
  $$("[data-sp]", el).forEach(b => b.onclick = () => { UI.sp = b.dataset.sp; UI.lim = 30; saveUI(); renderStat(); });
  bindMode(el); bindCal(el);
  const so = $("#sgOpen"); if (so) so.onclick = openSingles;
  const mb = $("#moreLed"); if (mb) mb.onclick = () => { UI.lim = lim + 30; saveUI(); renderStat(); };
  $$("[data-lk]", el).forEach(b => b.onclick = () => { UI.lk = b.dataset.lk; UI.lim = 30; saveUI(); renderStat(); });
}

/* ================================================================== ZAVIHEK: RAČUN IGRALCA */
const LS_ACC = "rt.acct1";
let ACC = Object.assign({ bank: 1000, unit: 10, minOdds: 0, view: "play" }, (() => { try { return JSON.parse(localStorage.getItem(LS_ACC)) || {}; } catch { return {}; } })());
const saveAcc = () => { try { localStorage.setItem(LS_ACC, JSON.stringify(ACC)); } catch {} };
const eur = x => (x < 0 ? "−" : x > 0 ? "+" : "") + Math.abs(x).toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
function accRows() {
  const unit = +ACC.unit || 0, rows = [];
  S().history.tickets.filter(isSD).forEach(t => (t.legs || []).forEach(g => {
    const ok = gPlay(g) && (g.best_odds ?? 0) >= (+ACC.minOdds || 0);
    const odds = ok ? g.best_odds ?? g.odds : g.odds, st = g.leg_status || "PENDING";
    const profit = st === "WIN" ? unit * (odds - 1) : st === "LOSS" ? -unit : 0;
    rows.push({ t, g, ok, odds, profit, st });
  }));
  return rows.sort((a, b) => (b.g.kickoff || "").localeCompare(a.g.kickoff || "")).filter(r => ACC.view === "track" || r.ok);
}
function renderAcct() {
  const el = $("#tab-acct"), rows = accRows(), unit = +ACC.unit || 0, done = rows.filter(r => r.st === "WIN" || r.st === "LOSS");
  const profit = done.reduce((a, r) => a + r.profit, 0), wins = done.filter(r => r.st === "WIN").length, open = rows.filter(r => r.st === "PENDING").length;
  const staked = done.length * unit, roi = staked ? profit / staked * 100 : 0, play = ACC.view === "play";
  const hd = play ? "Igra" : "Spremljanje";
  el.innerHTML = `<h2>${LANG === "en" ? "My account" : "Moj račun"}</h2><p class="sub">${play ? "Koliko bi imel, če bi igral vse single z oznako IGRA (kvota dosežena), vsakega po 1R." : "Vsi kvalificirani singli, tudi tisti za spremljanje – samo za primerjavo."} Spodaj nastavi začetno stanje in koliko € je 1R.</p>
    <div class="perTabs"><button class="perTab${play ? " on" : ""}" data-av="play">Igra</button><button class="perTab${play ? "" : " on"}" data-av="track">Spremljanje</button></div>
    ${myCard("Moji singli (odigrani in spremljani)")}
    <div class="kpis2">
      <div class="k2"><span>${play ? "Stanje računa" : "Navidezno stanje"}</span><b>${(+ACC.bank + profit).toLocaleString(LOC, { maximumFractionDigits: 2 })} €</b><em>začetno ${(+ACC.bank).toLocaleString(LOC)} €</em></div>
      <div class="k2"><span>Dobiček</span><b class="${cls(profit)}">${eur(profit)}</b><em>${done.length} obračunanih</em></div>
      <div class="k2"><span>ROI</span><b class="${cls(roi)}">${sgn(roi, 1)}%</b><em>vložek ${unit} € / single</em></div>
      <div class="k2"><span>Zadetnost</span><b>${done.length ? fx(wins / done.length * 100, 1) + "%" : "—"}</b><em>${wins} W · ${done.length - wins} L · ${open} odprtih</em></div>
    </div>
    <div class="dgrid dg-acc"><div class="dcol"><h3 class="sec">${hd}: singli</h3>
    <div class="card list" style="padding-top:6px;padding-bottom:6px">${rows.length ? rows.map(r => `<div class="item acr"><div><b>${esc(r.g.home_team)} – ${esc(r.g.away_team)}</b> ${statusChip(r.st)}${!play && !r.ok ? ` <span class="chip pend">pod zahtevano</span>` : ""}<div class="dt small muted">${esc(dShort(r.t.date))} · ${esc(pickPlain(r.g.pick_code, r.g.home_team, r.g.away_team))} · kvota ${fx(r.odds)}</div></div><b class="${r.st === "PENDING" ? "pend" : cls(r.profit)}">${r.st === "PENDING" ? "…" : eur(r.profit)}</b></div>`).join("") : `<div class="empty"><p class="muted small">${play ? "Še ni singla z oznako IGRA." : "Še ni singlov."} Singli se beležijo od 21. 12. 2026.</p></div>`}</div></div>
    <div class="dcol"><h3 class="sec">RAXDEV račun</h3>
    <div class="card" data-authcard><div class="row" style="gap:14px;flex-wrap:wrap"><div style="flex:1;min-width:200px"><b>Prijava z Google</b><div class="small muted">${esc(rxEmail() ? "Prijavljen: " + rxEmail() : "En račun za vse RAXDEV aplikacije.")}</div>
      <p class="muted small" style="margin:8px 0 0">Račun igralca (stanje, vložek, najnižja kvota) se shrani v oblak in je na voljo na vseh tvojih napravah. Brez prijave vse deluje, podatki ostanejo samo na tej napravi.</p></div><div class="rxlogin" data-rx-login></div></div></div>
    <h3 class="sec">Nastavitve računa</h3>
    <div class="card acs">
      <label><span>Začetno stanje (€)</span><input type="number" inputmode="decimal" min="0" step="10" id="accBank" value="${esc(ACC.bank)}"></label>
      <label><span>Vložek na single – koliko € je 1R</span><input type="number" inputmode="decimal" min="0" step="1" id="accUnit" value="${esc(ACC.unit)}"></label>
      <label><span>Moja najnižja kvota na single (pusti 0, če ne veš)</span><input type="number" inputmode="decimal" min="0" step="0.01" id="accMin" value="${esc(ACC.minOdds)}"></label>
      <p class="muted small">Nastavitve se shranijo na tej napravi. Če se prijaviš z Google, so na voljo na vseh tvojih napravah.</p>
    </div></div></div>`;
  $$("[data-av]", el).forEach(b => b.onclick = () => { ACC.view = b.dataset.av; saveAcc(); renderAcct(); });
  [["accBank", "bank"], ["accUnit", "unit"], ["accMin", "minOdds"]].forEach(([id, k]) => { const i = $("#" + id); if (i) i.onchange = () => { ACC[k] = Math.max(0, +i.value || 0); saveAcc(); renderAcct(); }; });
  authMount();
}
function rxEmail() { try { return window.RXCloud?.user?.()?.email || ""; } catch { return ""; } }

/* ================================================================== SPLOŠNO */
function toast(t, s = "") {
  $("#toastBox").innerHTML = `<div class="toast"><div style="flex:1"><b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ""}</div><button class="x" aria-label="Zapri">×</button></div>`;
  $("#toastBox .x").onclick = () => ($("#toastBox").innerHTML = "");
  clearTimeout(toast.h); toast.h = setTimeout(() => ($("#toastBox").innerHTML = ""), 3600);
}
function bindSrc(el) {
  $$("[data-src]", el).forEach(b => b.onclick = () => {
    if (b.dataset.src === "live" && !LIVE) { toast("Živih podatkov še ni", "Pojavijo se po prvem skeniranju."); return; }
    UI.src = b.dataset.src; saveUI(); renderAll();
  });
}
function renderAll() { renderToday(); renderHist(); renderAcct(); renderStat(); }
function go(tab) {
  UI.tab = tab; saveUI();
  $$(".tab").forEach(s => s.classList.toggle("active", s.id === "tab-" + tab));
  $$(".nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  window.scrollTo(0, 0);
}
$$(".nav button").forEach(b => b.onclick = () => go(b.dataset.tab));

/* ozadje: sveče + krivulja (isto kot GoalCompound) */
(function drawCandles() {
  const g = $("#candles"); if (!g) return;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let y = 860, out = "";
  for (let i = 0; i < 46; i++) {
    const x = 20 + i * 34, trend = -9 - i * 0.35, o = y, c = y + trend + (rnd() - 0.45) * 46;
    const hi = Math.min(o, c) - rnd() * 26, lo = Math.max(o, c) + rnd() * 26, up = c < o;
    out += `<line x1="${x + 7}" x2="${x + 7}" y1="${hi.toFixed(0)}" y2="${lo.toFixed(0)}"/><rect class="${up ? "up" : "dn"}" x="${x}" y="${Math.min(o, c).toFixed(0)}" width="14" height="${Math.max(3, Math.abs(c - o)).toFixed(0)}"/>`;
    y = c;
  }
  g.innerHTML = out;
})();

/* ================================================================== JEZIK, PREDSTRAN, VODIČ */
const FLAG = {
  sl: `<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff"/><rect y="6.67" width="30" height="6.67" fill="#005DA4"/><rect y="13.33" width="30" height="6.67" fill="#ED1C24"/><path d="M6 3h6v5c0 2.6-1.6 4.1-3 4.8C7.6 12.1 6 10.6 6 8z" fill="#005DA4" stroke="#ED1C24" stroke-width=".8"/><path d="M6.9 9.2 8.4 6.6l1 1.4.9-1.4 1 2.6z" fill="#fff"/></svg>`,
  en: `<svg viewBox="0 0 60 40" aria-hidden="true"><rect width="60" height="40" fill="#012169"/><path d="M0 0l60 40M60 0 0 40" stroke="#fff" stroke-width="8"/><path d="M0 0l60 40M60 0 0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0v40M0 20h60" stroke="#fff" stroke-width="13"/><path d="M30 0v40M0 20h60" stroke="#C8102E" stroke-width="7.5"/></svg>`,
};
let LANG = UI.lang === "en" ? "en" : "sl";
const TXT = {
  sl: { navT: "Danes", navH: "Zgodovina", navA: "Račun", navS: "Statistika", home: "DailyFold – domov",
    badge: "100 % brezplačno · brez registracije", h1a: "Dnevni singli", h1b: "brez ugibanja.",
    lead: "DailyFold vsak dan s tržnim modelom in analizo forme izbere single s kvoto vsaj 1.25 (brez zgornje meje). Igra se samo, ko stavnica ponudi zahtevano kvoto. Ravni vložek 1R na single in javna sled vsakega – tudi ko je odgovor NO PLAY.",
    open: "Vstopi v DailyFold", demo: "Zgodovina singlov", s1: "dobiček singlov", s2: "zadetkov", s4: "singli na dan",
    howK: "Kako deluje", howH: "Od tekme do singla v treh korakih",
    h1t: "Tržni filter", h1p: "Iz kvot stavnic odstranimo maržo (de-vig) in obdržimo pare s kvoto od 1.20 naprej in verjetnostjo vsaj 70 %. Igra se samo pri kvoti vsaj 1.25.",
    h2t: "Analiza forme", h2p: "Najboljših 12 kandidatov dobi Score 0–100: trg, forma doma/gosti, goli in počitek. Veto, če je favorit izgubil dva zaporedna ali ima manj kot 3 dni počitka.",
    h3t: "Single ali NO PLAY", h3p: "Vsak par s Score ≥ 65 je single po 1R. Igra se, ko najvišja kvota doseže zahtevano (min. 1.25), sicer se samo spremlja. Brez takega para je odgovor NO PLAY – in tudi to je disciplina.",
    fK: "Zakaj DailyFold", fH: "Zgrajeno za disciplino, ne za srečo",
    f: [["Dva koraka", "Tržna verjetnost, nato forma, goli in kontekst."], ["Samo single", "Brez kombinacij: en poraz ne pokvari ostalih. Pogosto tudi nič."], ["Ravni vložek 1R", "Brez progresij. ROI, Hit Rate in Max Drawdown so vidni."], ["Nespremenljiva sled", "Objavljeni singli se ne popravljajo. Vsak je v zgodovini z rezultatom."], ["0 € in zasebno", "GitHub Pages + Actions. Brez računa, reklam in sledenja."], ["Kalibracija", "Statistika primerja napovedano in dejansko verjetnost."]],
    cH: "Pripravljen na današnje single?", cP: "Odpri aplikacijo in poglej, kaj je model izbral – ali zakaj ni izbral ničesar.",
    card1: "današnji singli", fallback: "Danes še ni singlov.", pOdds: "Singli za igro", pProb: "Ø verjetnost", pScore: "Ø Score", todayH: "Današnji singli", play: "Kopiraj single",
    foot: "Stave so na papirju, samo za analizo. 18+. Model ne zagotavlja dobička.",
    gT: "Vodič", g: ["<b>Danes</b>: singli dneva (kvota, verjetnost, Score) ali NO PLAY z razlogom. Gumb »Kopiraj single« prekopira pare in najnižje kvote.", "<b>Zgodovina</b>: vsi dnevi s singli in koledar. Odpri dan za pare, Score in rezultate.", "<b>Statistika</b>: ROI, Hit Rate, Max Drawdown, krivulja dobička in kalibracija.", "<b>Račun</b>: tvoj račun igralca. »Igra« šteje single samo, ko dosežeš zahtevano kvoto ali višjo; »Spremljanje« beleži vse po pošteni kvoti.", "Vložek je vedno 1R na single. Vsak single je samostojen – poraz enega ne vpliva na ostale."], close: "Zapri" },
  en: { navT: "Today", navH: "History", navA: "Account", navS: "Stats", home: "DailyFold – home",
    badge: "100% free · no sign-up", h1a: "Daily singles", h1b: "without guessing.",
    lead: "Every day DailyFold uses a market model and form analysis to pick singles at odds of 1.25 or more (no upper limit). A single is played only when a bookmaker offers the required odds. A flat 1R stake per single and a public record of every one – even when the answer is NO PLAY.",
    open: "Enter DailyFold", demo: "Singles history", s1: "singles profit", s2: "hit rate", s4: "singles a day",
    howK: "How it works", howH: "From fixture to single in three steps",
    h1t: "Market filter", h1p: "We strip the bookmaker margin (de-vig) from the odds and keep picks priced from 1.20 up with a probability of at least 70%. A single is played only at odds of 1.25 or more.",
    h2t: "Form analysis", h2p: "The top 12 candidates get a 0–100 Score: market, home/away form, goals and rest. A veto applies if the favourite lost twice in a row or has under 3 days of rest.",
    h3t: "Single or NO PLAY", h3p: "Every pick with Score ≥ 65 is a 1R single. It is played when the best odds reach the required odds (min. 1.25), otherwise it is only tracked. With no such pick the answer is NO PLAY – and that is discipline too.",
    fK: "Why DailyFold", fH: "Built for discipline, not luck",
    f: [["Two stages", "Market probability first, then form, goals and context."], ["Singles only", "No accumulators: one loss doesn’t spoil the rest. Often none at all."], ["Flat 1R stake", "No progressions. ROI, hit rate and max drawdown are visible."], ["Immutable record", "Published singles are never edited. Every one is in the history with its result."], ["€0 and private", "GitHub Pages + Actions. No account, ads or tracking."], ["Calibration", "Stats compare predicted and actual probability."]],
    cH: "Ready for today's singles?", cP: "Open the app and see what the model picked – or why it picked nothing.",
    card1: "today's singles", fallback: "No singles yet today.", pOdds: "Singles to play", pProb: "avg probability", pScore: "Avg Score", todayH: "Today's singles", play: "Copy singles",
    foot: "Paper bets, for analysis only. 18+. The model does not guarantee profit.",
    gT: "Guide", g: ["<b>Today</b>: the day's singles (odds, probability, Score) or NO PLAY with a reason. “Copy singles” copies picks and minimum odds.", "<b>History</b>: every day with singles and a calendar. Open a day for picks, Score and results.", "<b>Stats</b>: ROI, hit rate, max drawdown, equity curve and calibration.", "<b>Account</b>: your player account. “Play” counts a single only when you reach the required odds or higher; “Tracking” logs every pick at fair odds.", "The stake is always 1R per single. Every single stands alone – one loss doesn’t affect the others."], close: "Close" },
};
const tx = k => TXT[LANG][k];
const flagsHTML = () => `<div class="flags" id="flags">${[["sl", "SL", "Slovenščina"], ["en", "EN", "English"]].map(([l, c, n]) => `<button class="fl${LANG === l ? " on" : ""}" data-flag="${l}" aria-label="${n}" aria-pressed="${LANG === l}">${FLAG[l]}<small>${c}</small></button>`).join("")}</div>`;
const isLanding = () => document.body.classList.contains("onland");
const LICON = {
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`,
  ball: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M13 7v10" stroke-dasharray="2 2"/></svg>`,
  pie: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/></svg>`,
  log: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>`,
};
const FICON = ["chart", "ball", "pie", "log", "shield", "sliders"];
function applyLang() {
  document.documentElement.lang = LANG;
  LOC = LANG === "en" ? "en-GB" : "sl-SI";
  const fl = $("#flags"); if (fl) fl.outerHTML = flagsHTML();
  const nv = $$(".nav button span"); [tx("navT"), tx("navH"), tx("navA"), tx("navS")].forEach((v, i) => { if (nv[i]) nv[i].textContent = v; });
  $("#homeBtn").setAttribute("aria-label", tx("home"));
  renderGuide();
}
/* ---- vodič: preprosta navodila + slovar oznak + stanje sistema ---- */
function renderGuide() {
  const m = S().meta || {}, en = LANG === "en", last = m.last_run ? new Date(m.last_run).toLocaleString(LOC, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : null;
  const old = m.last_run && Date.now() - new Date(m.last_run).getTime() > 30 * 3600e3;
  const ns = nextScan(), sTimes = [SCAN_H[0], SCAN_H[1]].map(h => hhmm(new Date(Date.UTC(2000, 0, 1, h, SCAN_M)))).join(en ? " to " : " do ");
  const status = `<div class="sys ${old ? "warn" : m.last_run ? "ok" : ""}"><b>${en ? "System status" : "Stanje sistema"}</b>
    <div>${en ? "Last update" : "Zadnja posodobitev"}: <b>${last ? esc(last) : en ? "none yet" : "še ni bilo"}</b>${old ? (en ? " – older than 30 h, check GitHub Actions" : " – starejše od 30 h, preveri GitHub Actions") : ""}</div>
    <div>${en ? "Next match check" : "Naslednji pregled tekem"}: <b>${esc((localDate(ns) === localDate() ? (en ? "today " : "danes ob ") : (en ? "tomorrow " : "jutri ob ")) + hhmm(ns))}</b></div>
    <div>${en ? "Results are checked every hour at :45." : "Rezultati se preverijo vsako uro ob :45."}${m.scan_mode ? ` ${en ? "Mode" : "Način"}: <b>${esc(m.scan_mode)}</b>` : ""} · v${APP_VERSION}</div></div>`;
  const body = en ? `
    <h3>How to use it (30 seconds a day)</h3>
    <ol><li>Open the <b>Today</b> tab. The top card tells you what to do: <b>Play this ticket</b>, <b>Tracking only</b> or <b>Don't play today</b>.</li>
      <li>If it says <b>Play</b>: press <b>Copy ticket</b> and enter the picks at your bookmaker. Every pick must have odds of at least the number under “Play only at odds of at least”.</li>
      <li>Results appear on their own. Check them in <b>History</b>, your money in <b>Account</b>.</li></ol>
    <h3>Labels</h3><dl>
      <dt>PLAY</dt><dd>Qualified single and the odds are high enough (required odds, at least 1.25). Stake 1R.</dd>
      <dt>TRACKING</dt><dd>Qualified single, but odds too low. Don't play – it is only recorded for stats.</dd>
      <dt>NO PLAY</dt><dd>No reliable matches today. No single, no stake.</dd>
      <dt>Score</dt><dd>0–100, how reliable the pick is (market, form, goals, rest). A single needs at least ${esc(MS())}.</dd>
      <dt>1R</dt><dd>One unit = your fixed stake per single (set it in Account).</dd>
      <dt>1 / 2 / 1X / X2</dt><dd>Home win / away win / home team doesn't lose / away team doesn't lose.</dd>
      <dt>Open / Won / Lost / Void</dt><dd>Waiting for result / won / lost / match not played (stake back).</dd></dl>
    <h3>When does what happen</h3><p>The model tries every hour from ${esc(sTimes)} until the day's singles are published (GitHub sometimes starts runs hours late, so it keeps trying). If the first check finds nothing, it looks once more at least ${RESCAN_GAP_H} hours later. Published singles never change.</p>`
  : `
    <h3>Kako uporabljam (30 sekund na dan)</h3>
    <ol><li>Odpri zavihek <b>Danes</b>. Zgornja kartica ti pove, kaj narediti: <b>Igraj N singlov</b>, <b>Samo spremljanje</b> ali <b>Danes ne igraj</b>.</li>
      <li>Če piše <b>Igraj</b>: pritisni <b>Kopiraj single</b> in vsak par vnesi pri stavnici <b>posebej</b> (single, 1R). Kvota mora biti vsaj toliko, kot piše pri »Zahtevana kvota« (nikoli pod 1.25).</li>
      <li>Rezultati se vpišejo sami. Poglej jih v <b>Zgodovini</b>, svoj denar pa v zavihku <b>Račun</b>.</li></ol>
    <h3>Kaj pomenijo oznake</h3><dl>
      <dt>IGRA</dt><dd>Kvalificiran single in kvota je dovolj visoka (zahtevana, najmanj 1.25). Vložek 1R.</dd>
      <dt>SPREMLJANJE</dt><dd>Kvalificiran single, kvota pa prenizka. Ne igraj – samo zapiše se za statistiko.</dd>
      <dt>NO PLAY</dt><dd>Danes ni zanesljivih tekem. Ni singla, ni vložka.</dd>
      <dt>Ocena (Score)</dt><dd>0–100, kako zanesljiv je par (trg, forma, goli, počitek). Single je samo par z oceno vsaj ${esc(MS())}.</dd>
      <dt>1R</dt><dd>Ena enota = tvoj stalni vložek na single (nastaviš ga v zavihku Račun).</dd>
      <dt>Zahtevana kvota</dt><dd>Poštena kvota modela − 2 %, nikoli pod 1.25. Če jo najvišja kvota doseže, igramo; sicer samo spremljamo.</dd>
      <dt>1 / 2 / 1X / X2</dt><dd>Zmaga domačih / zmaga gostov / domači ne izgubijo / gostje ne izgubijo.</dd>
      <dt>Odprt / Zadet / Nezadet / Razveljavljen</dt><dd>Čaka na rezultat / zmaga / poraz / tekma ni bila odigrana (vložek nazaj).</dd></dl>
    <h3>Kdaj se kaj zgodi</h3><p>Model poskuša vsako uro od ${esc(sTimes)}, dokler singli dneva niso objavljeni (GitHub zagone včasih zamudi za več ur, zato poskuša večkrat). Če prvi pregled ne najde singla, pogleda še enkrat, najprej ${RESCAN_GAP_H} ur kasneje. Objavljeni singli se nikoli ne spremenijo.</p>`;
  $("#guideIn").innerHTML = `<div class="guide-s"><h2 style="margin:0 0 6px">${tx("gT")}</h2>${status}${body}
    <p class="small muted" style="margin-top:16px">${tx("foot")}</p><button class="btn" data-close style="width:100%;margin-top:6px">${en ? "Got it" : "Razumem"}</button></div>`;
}
function setLang(l) { LANG = l; UI.lang = l; saveUI(); applyLang(); renderAll(); if (!$("#news").hidden) renderNews(); if (isLanding()) renderLanding(); enTree(document.body); }
function phoneScreen() {
  const s = S(), t = s.today, ok = t && t.id && t.status !== "EMPTY", en = LANG === "en";
  const legs = ok ? t.legs || [] : [], pl = legs.filter(gPlay), avgP = legs.length ? Math.round(avgA(legs.map(g => g.true_prob || 0)) * 100) : 0;
  const body = !ok ? `<div class="ph-pick"><div><b>${tx("fallback")}</b></div></div>`
    : t.status === "NO_PLAY" || !legs.length ? `<div class="ph-pick"><div><b>NO PLAY</b><span>${en ? "Not enough reliable matches – no single." : "Premalo zanesljivih tekem – brez singla."}</span></div></div>`
    : `<div class="ph-tk"><small>${tx("pOdds")}</small><b class="num big">${pl.length}</b><div class="row2"><span><b>${avgP}%</b>${tx("pProb")}</span><span><b>${esc(t.avg_score)}</b>${tx("pScore")}</span><span><b>1R</b>${en ? "per single" : "na single"}</span></div></div>
       ${(pl.length ? pl : legs).slice(0, 3).map(g => `<div class="ph-pick">${av(g.home_team, "xs")}<div><b>${esc(g.pick_label)}</b><span>${esc(g.home_team)} – ${esc(g.away_team)}</span></div><em>${fx(g.odds)}</em></div>`).join("")}`;
  return `<div class="ph-notch"></div><div class="ph-scr"><div class="ph-bar"><span class="logo"><img src="icons/logo.svg" alt="" width="24" height="24"></span><b>DailyFold</b><span class="chip red live" style="margin-left:auto;padding:3px 8px;font-size:10px">LIVE</span></div>
    <div class="ph-h">${tx("todayH")}</div>${body}<div class="ph-btn">${tx("play")}</div><div class="ph-nav"><i class="on"></i><i></i><i></i></div></div>`;
}
function renderLanding() {
  const el = $("#landing"); if (!el) return;
  const s = S(), st = computeStats(s.history.tickets, "play"), t = s.today, ok = t && t.id && t.status === "PENDING" || t && t.status && ["WIN", "LOSS"].includes(t.status);
  const ICON_ = k => LICON[k] || "";
  el.innerHTML = `
  <div class="ln-fx"><canvas id="lnFx"></canvas></div>
  <header class="ln-top"><div class="bar">
    <div class="brand"><span class="logo"><img src="icons/logo.svg" alt="" width="44" height="44"></span><span class="bt"><b>DailyFold</b><small>by RAXDEV</small></span></div>
    <div class="acts">${flagsHTML().replace(' id="flags"', "")}<div class="rxslot" data-rx-login></div><button class="btn sm" data-enter>${tx("open")}</button></div>
  </div></header>
  <div class="ln-hero">
    <div class="ln-copy">
      <span class="chip red live">${tx("badge")}</span>
      <h1 class="ln-h1"><span class="w">${tx("h1a")}</span> <em>${tx("h1b")}</em></h1>
      <p class="ln-lead">${tx("lead")}</p>
      <div class="ctas"><button class="btn lg" data-enter>${tx("open")}</button><button class="btn ghost lg" data-enter="hist">${tx("demo")}</button></div>
      <div class="ln-stats">
        <div><b class="num">${st.settled ? sgn(st.profit_r, 1) + "R" : "—"}</b><span>${tx("s1")}</span></div>
        <div><b class="num">${st.settled ? fx(st.hit_rate_pct, 0) + " %" : "—"}</b><span>${tx("s2")}</span></div>
        <div><b class="num">1R</b><span>${LANG === "en" ? "per single" : "na single"}</span></div>
      </div>
    </div>
    <div class="ln-stage" id="lnStage">
      <div class="orbit o-a"></div><div class="orbit o-b"></div><div class="orbit o-c"></div>
      <div class="phone" data-depth="10">${phoneScreen()}</div>
      <div class="fcard fc1" data-depth="34">${t && t.status === "PENDING" && isSD(t) ? `<small>${tx("card1")}</small><div class="row"><b>${esc(t.id)}</b><span class="od">${(t.legs || []).filter(gPlay).length}×</span></div><span class="small muted">${(t.legs || []).filter(gPlay).length} ${LANG === "en" ? "to play" : "za igro"} · ${(t.legs || []).length} ${LANG === "en" ? "qualified" : "kvalificiranih"}</span>` : `<small>${tx("card1")}</small><b>${t && t.status === "NO_PLAY" ? "NO PLAY" : tx("fallback")}</b>`}</div>
      <div class="fcard fc2" data-depth="22"><small>ROI</small><b class="num big">${st.settled ? sgn(st.roi_pct, 1) + "%" : "—"}</b></div>
    </div>
  </div>
  <section class="ln-sec rv"><div class="kick">${tx("howK")}</div><h2 class="ln-h2">${tx("howH")}</h2>
    <div class="ln-how">${[1, 2, 3].map(i => `<div class="card rv" style="--d:${i}"><div class="hn">0${i}</div><b>${tx("h" + i + "t")}</b><p>${tx("h" + i + "p")}</p></div>`).join("")}</div></section>
  <section class="ln-sec rv"><div class="kick">${tx("fK")}</div><h2 class="ln-h2">${tx("fH")}</h2>
    <div class="ln-feat">${tx("f").map(([a, b], i) => `<div class="card rv" style="--d:${i % 3}"><span class="fi">${ICON_(FICON[i])}</span><b>${a}</b><p>${b}</p></div>`).join("")}</div></section>
  <section class="ln-sec rv"><div class="ln-final">
    <h2 class="ln-h2">${tx("cH")}</h2><p class="ln-p">${tx("cP")}</p>
    <div class="ctas" style="justify-content:center"><button class="btn lg" data-enter>${tx("open")}</button><button class="btn ghost lg" data-enter="hist">${tx("demo")}</button></div>
  </div></section>
  <div class="ln-sec"><p class="foot"><b>DailyFold v${APP_VERSION}</b> · © 2026 RAXDEV<br>${tx("foot")}<br><a class="rxp" href="https://raxdev-apps.github.io/" target="_blank" rel="noopener">${LANG === "en" ? "More free apps and games · RX portal" : "Več brezplačnih aplikacij in iger · RX portal"} →</a></p></div>`;
  bindLanding(); authMount();
}
function bindLanding() {
  const el = $("#landing"), stg = $("#lnStage");
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tilt = (mx, my) => { stg.querySelectorAll("[data-depth]").forEach(n => { const k = +n.dataset.depth; n.style.transform = `translate(${-mx * k}px,${-my * k}px)`; }); stg.style.transform = `perspective(1200px) rotateY(${mx * 6}deg) rotateX(${-my * 6}deg)`; };
  if (stg && !RM) {
    el.onmousemove = e => { const r = stg.getBoundingClientRect(); tilt((e.clientX - r.left - r.width / 2) / r.width, (e.clientY - r.top - r.height / 2) / r.height); };
    el.onpointermove = e => { if (e.pointerType === "mouse") return; tilt(Math.max(-.6, Math.min(.6, (e.clientX / innerWidth - .5) * 1.2)), Math.max(-.6, Math.min(.6, (e.clientY / innerHeight - .5) * 1.2))); };
    stg.style.transition = "transform .25s ease-out";
  }
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .12 });
  el.querySelectorAll(".rv").forEach(n => io.observe(n));
  Fx.init($("#lnFx"), RM);
}
/* delci v ozadju predstrani (kot GoalCompound) */
const Fx = (() => {
  let cv, ctx, P = [], W = 0, H = 0, mx = -999, my = -999, col = "#C04747", rm = false, raf = 0, last = 0;
  function init(c, reduced) {
    cv = c; rm = reduced; if (!cv) return; ctx = cv.getContext("2d");
    const rs = () => { const r = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    rs(); addEventListener("resize", rs);
    P = Array.from({ length: Math.min(70, Math.round(W / 22)) }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * 12, vy: -6 - Math.random() * 14, r: 1 + Math.random() * 1.8 }));
    const host = cv.parentElement.parentElement;
    host.onmousemove = e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; };
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop); if (!isLanding() || !cv || rm) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, W, H);
    for (const p of P) { p.x += p.vx * dt; p.y += p.vy * dt; const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy); if (d < 120) { p.x += dx / d * 30 * dt; p.y += dy / d * 30 * dt; } if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; } if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; }
    ctx.strokeStyle = col; ctx.fillStyle = col;
    for (let i = 0; i < P.length; i++) { const a = P[i]; for (let j = i + 1; j < P.length; j++) { const b = P[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 110) { ctx.globalAlpha = (1 - d / 110) * .18; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } } ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  return { init };
})();
function showLanding() { document.body.classList.add("onland"); window.scrollTo(0, 0); renderLanding(); }
function enterApp(where) {
  document.body.classList.remove("onland");
  try { sessionStorage.setItem("rt.in", "1"); } catch {}
  go(where === "hist" ? "hist" : where === "acct" ? "acct" : "today");
  try { if (!localStorage.getItem("rt.guide1")) openGuide(); } catch {}   // prvi obisk: kratek vodič
}
document.addEventListener("click", e => {
  if (e.target.closest("[data-news]")) { openNews(); return; }
  const nc = e.target.closest("[data-ncand]"); if (nc) { goCands("track", nc.dataset.ncand); return; }
  const gc = e.target.closest("[data-gocands]"); if (gc) { goCands(gc.dataset.gocands); return; }
  const tl = e.target.closest("[data-tipl]"); if (tl) { e.preventDefault(); $$(".tipl.open").forEach(x => x !== tl && x.classList.remove("open")); tl.classList.toggle("open"); return; }
  const gt = e.target.closest("[data-gotab]"); if (gt) { $("#news").hidden = true; go(gt.dataset.gotab); return; }
  const en = e.target.closest("[data-enter]"); if (en) { enterApp(en.dataset.enter); return; }
  const f = e.target.closest("[data-flag]"); if (f && f.dataset.flag !== LANG) { setLang(f.dataset.flag); return; }
  if (e.target.closest("[data-close]")) e.target.closest(".sheet").hidden = true;
  if (e.target.classList?.contains("sheet")) e.target.hidden = true;
});
document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".sheet").forEach(x => x.hidden = true); if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-news]")) { e.preventDefault(); openNews(); } });
$("#homeBtn").onclick = () => showLanding();
function openGuide() { renderGuide(); $("#guide").hidden = false; try { localStorage.setItem("rt.guide1", "1"); } catch {} }
$("#guideBtn").onclick = openGuide;

/* ================================================================== ANGLEŠČINA: prevod vsega prikazanega besedila (tudi razlogov iz backenda) */
const EN_EXACT = {
  "NOVO": "NEW", "Danes": "Today", "Zgodovina": "History", "Račun": "Account", "Statistika": "Stats", "Vsi": "All", "Igra": "Play", "Spremljanje": "Tracking",
  "Trg": "Market", "Forma": "Form", "Goli": "Goals", "Kont.": "Ctx.", "TRG": "MARKET", "FORMA": "FORM", "GOLI": "GOALS", "POČITEK": "REST",
  "TRG –": "MARKET –", "FORMA –": "FORM –", "GOLI –": "GOALS –", "POČITEK –": "REST –", "Pari": "Picks", "pari": "picks", "Pas": "Band",
  "Ocena": "Score", "Zadetki": "Hits", "Potrebno": "Needed", "Model": "Model", "Dobiček": "Profit", "Zadetnost": "Hit rate", "Vložek": "Stake",
  "Faza": "Stage", "IGRA": "PLAY", "IGRAJ": "PLAY", "SPREMLJAJ": "TRACK", "SPREMLJANJE": "TRACKING", "SPREMLJANO ✓": "TRACKED ✓", "● IGRANO": "● PLAYED",
  "Seznam igranih parov": "Played picks", "Seznam spremljanih parov": "Tracked picks", "Seznam tiketov": "Ticket list", "Koledar": "Calendar",
  "Klikni dan v koledarju za razlago.": "Tap a day in the calendar for the explanation.", "Igrano na tiketu": "Played on the ticket",
  "Vsak dan je zapisan – tudi dnevi brez tiketa. Klikni dan v koledarju za razlago.": "Every day is recorded – even days without a ticket. Tap a day in the calendar for the explanation.",
  "Rezultat igranih tiketov (kvote dosežene)": "Played tickets result (odds reached)",
  "IZLOČEN": "OUT", "KVALIFICIRAN": "QUALIFIED", "BLIZU PRAGA": "NEAR MISS", "Kvalificirani za tiket": "Qualified for the ticket", "Blizu praga": "Near miss", "Izločeni": "Out",
  "Zakaj ne igraš, čeprav je kvalificiran?": "Why not play it, if it qualified?", "Zakaj je izpadel?": "Why was it dropped?", "Tehnično:": "Technical:", "SPR.": "TRK.", "igrano": "played", "spremljano": "tracked", "odprto": "open", "začeto": "started", "ali": "or", "vsaj": "at least",
  "zadel": "won", "ni zadel": "lost", "razveljavljen": "void", "čaka": "pending", "ustrezala": "qualified", "ni ustrezala": "not qualified",
  "Pod pragom": "Below threshold", "Na tiketu": "On ticket", "Veto": "Veto", "Ni med najboljšimi": "Not in top", "Že na odprtem tiketu": "Already on open ticket",
  "Brez koraka 2": "No stage 2", "brez Score": "no Score", "Letos": "This year", "Ta mesec": "This month", "Ta teden": "This week",
  "Zapri": "Close", "Razumem": "Got it", "Ne zdaj": "Not now", "Vodič": "Guide", "Novosti": "Updates", "Prikaži več": "Show more",
  "Zgodovini": "History", "Pritisni": "Press", "Odpri zavihek": "Open the", "Če piše": "If it says", "verjetnost": "probability", "verj.": "prob.",
  "Stava": "Bet", "VS": "VS", "Igraj": "Play", "Samo spremljanje": "Tracking only", "Danes ne igraj": "Don’t play today", "Igraj ta tiket": "Play this ticket",
};
const EN_PH = [
  ["Kaj naredim danes?", "What do I do today?"],
  ["Današnji singli še niso objavljeni", "Today’s singles aren’t published yet"], ["Današnji singli", "Today’s singles"], ["Zadnji singli", "Last singles"],
  ["Singli samo za spremljanje (kvote prenizke)", "Singles for tracking only (odds too low)"], ["Danes ne igraj – ni kvalificiranih singlov", "Don’t play today – no qualified singles"],
  ["Singli za igro", "Singles to play"], ["Kvalificirani – kvota prenizka", "Qualified – odds too low"], ["Nasvet: igraj kot single (1R)", "Tip: play as a single (1R)"],
  ["Kopiraj single", "Copy singles"], ["✓ Odigral sem single", "✓ I played the singles"], ["✓ Singli odigrani – zapisano v Račun in Statistiko", "✓ Singles played – saved to Account and Stats"],
  ["✓ Singli spremljani – zapisano v Račun in Statistiko", "✓ Singles tracked – saved to Account and Stats"], ["Objavljeni singli se ne spreminjajo – tako je test pošten.", "Published singles never change – that keeps the test fair."],
  ["Singli dneva", "Singles of the day"], ["Skupni vložek", "Total stake"], ["Če vsi zadenejo", "If all win"], ["Rezultat dneva", "Day result"], ["Ø verjetnost", "avg probability"],
  ["Še ni singlov", "No singles yet"], ["Še niso objavljeni", "Not published yet"], ["Dnevi s singli", "Days with singles"], ["V plusu", "In profit"], ["V minusu", "In loss"], ["Brez singlov", "No singles"],
  ["Za ta filter še ni dni.", "No days for this filter yet."], ["brez singlov – premalo zanesljivih tekem", "no singles – too few reliable fixtures"], ["Kvalificiran single", "Qualified single"],
  ["Že med odprtimi singli", "Already among open singles"], ["Vsi singli skupaj (1R na single)", "All singles (1R each)"], ["Igrani singli (kvota dosežena, 1R)", "Played singles (odds reached, 1R)"],
  ["Spremljani singli (po pošteni kvoti)", "Tracked singles (at fair odds)"], ["Kalibracija singlov", "Singles calibration"], ["Obračunani singli (W / L)", "Settled singles (W / L)"], ["Odprti singli (PENDING)", "Open singles (PENDING)"],
  ["Moji singli (odigrani in spremljani)", "My singles (played and tracked)"], ["Tvoji singli", "Your singles"], ["Vložek na single – koliko € je 1R", "Stake per single – how many € is 1R"],
  ["Moja najnižja kvota na single (pusti 0, če ne veš)", "My minimum odds per single (leave 0 if unsure)"], ["Igra: singli", "Play: singles"], ["Spremljanje: singli", "Tracking: singles"],
  ["Še ni singla z oznako IGRA.", "No PLAY single yet."], ["Še ni singlov.", "No singles yet."], ["Singli se beležijo od 21. 12. 2026.", "Singles are logged from 21 Dec 2026."],
  ["Prijavi se z Googlom, da se tukaj prikažejo tudi tvoji odigrani in spremljani singli.", "Sign in with Google to also see your played and tracked singles here."],
  ["Singli čakajo na rezultate", "Singles waiting for results"], ["Danes ni singlov za igro.", "No singles to play today."], ["Današnji tiket si že odigral ✓ – najdeš ga v Računu in Statistiki.", "You already played today’s ticket ✓ – find it in Account and Stats."],
  ["Današnji tiket si že spremljal ✓ – najdeš ga v Računu in Statistiki.", "You already tracked today’s ticket ✓ – find it in Account and Stats."],
  ["Današnji tiket si že odigral ✓", "You already played today’s ticket ✓"], ["Današnji tiket si že spremljal ✓", "You already tracked today’s ticket ✓"],
  ["Današnji tiket še ni objavljen", "Today’s ticket isn’t published yet"], ["Današnji tiket", "Today’s ticket"], ["Zadnji tiket", "Last ticket"],
  ["Tiket samo za spremljanje (kvote prenizke)", "Ticket for tracking only (odds too low)"], ["Danes ne igraj – ni tiketa", "Don’t play today – no ticket"],
  ["Odpri kandidate", "Open candidates"], ["Zgodovina posodobitev", "Update history"], ["Zadnje posodobitve, pregledane tekme in obračunani rezultati.", "Latest updates, scanned fixtures and settled results."],
  ["Najdeni kandidati (klikni za dnevnik)", "Candidates found (tap to open)"], ["Obračunano", "Settled"], ["Odpri tiket →", "Open ticket →"],
  ["Obračun rezultatov", "Result settlement"], ["Sken tekem", "Fixture scan"], ["Danes ni tekem s kvoto vsaj 1.20 in verjetnostjo vsaj 70 %. Model raje ne stavi kot da bi stavil slabo.", "No fixtures today with odds 1.20–1.55 and at least 70% probability. The model would rather not bet than bet badly."],
  ["Danes ni dovolj kakovostnih tekem.", "Not enough quality fixtures today."], ["Danes ni dovolj zanesljivih tekem.", "Not enough reliable fixtures today."],
  ["Še ni zabeleženih posodobitev. Prvi sken se izvede z Actions → daily_scan → Run workflow.", "No updates recorded yet. The first scan runs via Actions → daily_scan → Run workflow."],
  ["Kvalificirano za igro", "Qualified to play"], ["Samo za spremljanje", "Tracking only"],
  ["Pari na današnjem tiketu z dovolj visoko kvoto. Klikni par za nasvet in analizo.", "Picks on today’s ticket with high enough odds. Tap a pick for the tip and analysis."],
  ["Ne igraj – ti pari se samo beležijo za statistiko. Klikni par za podrobnosti.", "Don’t play – these picks are only logged for stats. Tap a pick for details."],
  ["Danes ni parov za igro.", "No picks to play today."], ["Ni drugih kandidatov.", "No other candidates."],
  ["Nasvet: igraj na tiketu", "Tip: play on the ticket"], ["Nasvet: samo spremljaj", "Tip: track only"],
  ["Ta par je na današnjem tiketu. Igraj ga samo pri kvoti", "This pick is on today’s ticket. Play it only at odds"], [". Vložek tiketa je 1R.", ". Ticket stake is 1R."],
  ["Tekma se je že začela – ni več za igro.", "The match has already started – no longer playable."],
  ["Kvota bi bila dovolj visoka, a par ni prišel na tiket.", "The odds would be high enough, but the pick didn’t make the ticket."],
  ["Najvišja kvota je prenizka.", "The best odds are too low."], ["Samo spremljaj za statistiko.", "Track it for stats only."],
  ["Verjetnost modela", "Model probability"], ["Ocena (Score)", "Score"], ["Najvišja kvota", "Best odds"], ["Zahtevana kvota", "Required odds"],
  ["Poštena kvota", "Fair odds"], ["Kvota ob stavi", "Odds at bet"], ["Ocena za igro", "Play verdict"], ["Zakaj samo spremljano:", "Why tracking only:"],
  ["✓ Odigral sem tiket", "✓ I played the ticket"], ["👁 Samo spremljaj", "👁 Track only"], ["✓ Tiket odigran – zapisan v Račun in Statistiko", "✓ Ticket played – saved to Account and Stats"],
  ["✓ Tiket spremljan – zapisan v Račun in Statistiko", "✓ Ticket tracked – saved to Account and Stats"], ["Odigrano ✓", "Played ✓"], ["Spremljano ✓", "Tracked ✓"],
  ["Zapisano v Račun in Statistiko.", "Saved to Account and Stats."], ["Prijava z Googlom", "Sign in with Google"], ["Prijava z Google", "Sign in with Google"],
  ["Da se tiket, ki ga odigraš ali spremljaš, zapiše v tvoj Račun in Statistiko (na vseh napravah), se prijavi z Google računom RAXDEV.", "To save the tickets you play or track to your Account and Stats (on all devices), sign in with your RAXDEV Google account."],
  ["Brez prijave DailyFold še naprej sam beleži vse tikete in pare v skupni statistiki.", "Without signing in, DailyFold keeps logging every ticket and pick in its overall stats."],
  ["Prijavi se z Googlom, da se tukaj prikažejo tudi tvoji odigrani in spremljani tiketi.", "Sign in with Google to also see your played and tracked tickets here."],
  ["Moji tiketi (odigrani in spremljani)", "My tickets (played and tracked)"], ["Tvoji tiketi", "Your tickets"],
  ["Še nisi odigral ali spremljal nobenega tiketa. Ko na zavihku Danes klikneš »Odigral sem tiket« ali »Samo spremljaj«, se zapiše tukaj.", "You haven’t played or tracked a ticket yet. When you tap “I played the ticket” or “Track only” on the Today tab, it appears here."],
  ["Kopiraj tiket", "Copy ticket"], ["Kopirano ✓", "Copied ✓"], ["Kopiranje v tem oknu ni dovoljeno", "Copying isn’t allowed in this window"], ["Tiket lahko prepišeš ročno.", "You can copy the ticket by hand."],
  ["Skupna kvota", "Total odds"], ["vložek 1R", "stake 1R"], ["Ø ocena /100", "Avg score /100"], ["Možen dobiček", "Potential profit"],
  ["Objavljen tiket se ne spreminja – tako je test pošten.", "A published ticket never changes – that keeps the test fair."], ["Objavljeno", "Published"],
  ["Pari na tiketu", "Picks on the ticket"], ["Igraj samo pri kvoti vsaj", "Play only at odds of at least"], ["✓ Kvota je dovolj visoka.", "✓ The odds are high enough."],
  ["✕ Najvišja kvota je prenizka – ta par se samo spremlja.", "✕ The best odds are too low – this pick is tracked only."], ["Zakaj ta par?", "Why this pick?"],
  ["Ocena = trg (do 35) + forma (do 25) + goli (do 25) + počitek in lestvica (do 15). Na tiket gredo samo pari z oceno vsaj", "Score = market (up to 35) + form (up to 25) + goals (up to 25) + rest and table (up to 15). Only picks scoring at least"],
  ["Najbližje izločene tekme", "Closest rejected fixtures"], ["Tekme, ki so izpadle že pri tržnem filtru (kvota ali verjetnost)", "Fixtures rejected by the market filter (odds or probability)"],
  ["Še ni objavljen", "Not published yet"], ["Tiket je zadel", "The ticket won"], ["Tiket ni zadel", "The ticket lost"], ["Tiket je razveljavljen", "The ticket is void"],
  ["Tekme niso bile odigrane, vložek se vrne.", "The matches weren’t played, the stake is returned."], ["Izguba 1R. Ravni vložek pomeni, da en poraz ne spremeni načrta.", "Loss of 1R. A flat stake means one loss doesn’t change the plan."],
  ["Še ni tiketa", "No ticket yet"], ["Ta dan ni bilo tiketa", "There was no ticket that day"], ["Rezultat", "Result"],
  ["Model je našel tiket, a stavnice ne ponujajo dovolj visokih kvot. Ne igraj ga – rezultat se zabeleži za statistiko. Če pri svoji stavnici najdeš kvote vsaj toliko kot »Igraj samo pri kvoti vsaj«, ga lahko igraš.", "The model found a ticket, but bookmakers don’t offer high enough odds. Don’t play it – the result is logged for stats. If your bookmaker offers at least the “Play only at odds of at least” price, you can play it."],
  ["Pri stavnici vnesi pare. Vsak mora imeti kvoto", "Enter the picks at your bookmaker. Each must have odds of"], ["toliko, kot piše pri »Igraj samo pri kvoti vsaj«.", "the “Play only at odds of at least” value."],
  ["(tvoj znesek nastaviš v zavihku Račun). Če katera kvota ni dosežena, tiketa ne igraj.", "(set your amount in the Account tab). If any price isn’t reached, don’t play the ticket."],
  ["Zgodovina tiketov", "Ticket history"], ["Vsak dan je zapisan – tudi dnevi brez tiketa. Klikni tiket za pare in rezultate.", "Every day is recorded – even days without a ticket. Tap a ticket for picks and results."],
  ["Zadeti", "Won"], ["Nezadeti", "Lost"], ["Odprti", "Open"], ["Brez tiketa", "No ticket"], ["Za ta filter še ni tiketov.", "No tickets for this filter yet."],
  ["brez tiketa – premalo zanesljivih tekem", "no ticket – too few reliable fixtures"], ["Ø ocena", "avg score"],
  ["Vložek je vedno 1R. »Igra« = tiketi z dovolj visokimi kvotami, »Spremljanje« = ostali.", "The stake is always 1R. “Play” = tickets with high enough odds, “Tracking” = the rest."],
  ["Do vsaj 30 obračunanih tiketov so številke samo okvirne.", "Until at least 30 settled tickets, the numbers are only indicative."],
  ["Skupni rezultat vseh tiketov (1R na tiket)", "Overall result of all tickets (1R per ticket)"], ["Rezultat igranih tiketov (zahtevana kvota dosežena)", "Result of played tickets (required odds reached)"],
  ["Rezultat spremljanih tiketov (po pošteni kvoti)", "Result of tracked tickets (at fair odds)"], ["Krivulja se pojavi po prvem obračunanem singlu.", "The curve appears after the first settled single."],
  ["Obračunanih (W / L)", "Settled (W / L)"], ["Obračunanih", "Settled"], ["Povpr. kvota", "Avg odds"], ["Potrebna zadetnost", "Break-even hit rate"],
  ["Kalibracija tiketov", "Ticket calibration"], ["Obračunani tiketi (W / L)", "Settled tickets (W / L)"], ["Odprti tiketi (PENDING)", "Open tickets (PENDING)"],
  ["Najdaljši niz zmag", "Longest win streak"], ["Najdaljši niz porazov", "Longest losing streak"], ["Ø ocena: zadeti proti nezadetim", "Avg score: won vs lost"],
  ["Ali višja ocena res pogosteje zadene?", "Does a higher score really win more often?"], ["Ø ocena zadetih", "Avg score (won)"], ["Ø ocena nezadetih", "Avg score (lost)"],
  ["WIN pari", "WIN picks"], ["LOSS pari", "LOSS picks"], ["Ø točk po dejavniku", "Avg points per factor"], ["Zadetnost po oceni", "Hit rate by score"],
  ["Vsi pregledani pari: dejanska zadetnost proti napovedi modela in proti zadetnosti, ki je potrebna za dobiček.", "All scanned picks: actual hit rate vs the model’s forecast and vs the hit rate needed for profit."],
  ["Uspešnost po pasovih kvot", "Performance by odds band"], ["Zeleno = zadetnost je višja od potrebne za dobiček.", "Green = hit rate is above what’s needed for profit."],
  ["Še ni obračunanih parov z oceno.", "No settled picks with a score yet."], ["Še ni obračunanih kandidatov.", "No settled candidates yet."],
  ["Vsi pregledani pari", "All scanned picks"], ["Zabeleženih tipov", "Logged picks"], ["Zadetnost kandidatov", "Candidate hit rate"], ["napovedano", "forecast"],
  ["Ø najvišja / poštena kvota", "Avg best / fair odds"], ["ROI po najvišji kvoti", "ROI at best odds"], ["ROI po pošteni kvoti", "ROI at fair odds"],
  ["Delež parov z dovolj visoko kvoto", "Share of picks with high enough odds"], ["Seznam parov (igrano in spremljano)", "Pick list (played and tracked)"],
  ["Klikni vrstico za kvote in vir", "Tap a row for odds and source"], ["W / L (igra)", "W / L (play)"], ["Zadetnost (igra)", "Hit rate (play)"], ["Igra R", "Play R"], ["Spremljanje R", "Tracking R"],
  ["Igrano", "Played"], ["Spremljano", "Tracked"], ["V tem obdobju še ni zabeleženih tipov.", "No picks logged in this period yet."],
  ["stave so na papirju, samo za analizo", "paper bets, for analysis only"], ["Moj račun", "My account"],
  ["Koliko bi imel, če bi igral samo tikete z oznako IGRA (vsi pari z dovolj visoko kvoto).", "What you’d have if you played only PLAY tickets (all picks with high enough odds)."],
  ["Vsi tiketi, tudi tisti za spremljanje – samo za primerjavo.", "All tickets, including tracking ones – for comparison only."], ["Spodaj nastavi začetno stanje in koliko € je 1R.", "Set your starting balance and how many € 1R is below."],
  ["Stanje računa", "Account balance"], ["Navidezno stanje", "Virtual balance"], ["začetno", "starting"], ["obračunanih", "settled"], ["odprtih", "open"], ["vložek", "stake"], ["/ tiket", "/ ticket"],
  ["Igra: tiketi", "Play: tickets"], ["Spremljanje: tiketi", "Tracking: tickets"], ["pod zahtevano", "below required"], ["kvota", "odds"],
  ["Še ni tiketa z oznako IGRA.", "No PLAY ticket yet."], ["Še ni tiketov.", "No tickets yet."], ["RAXDEV račun", "RAXDEV account"], ["Prijavljen:", "Signed in:"],
  ["En račun za vse RAXDEV aplikacije.", "One account for all RAXDEV apps."],
  ["Račun igralca (stanje, vložek, najnižja kvota) se shrani v oblak in je na voljo na vseh tvojih napravah. Brez prijave vse deluje, podatki ostanejo samo na tej napravi.", "Your player account (balance, stake, minimum odds) is saved to the cloud and available on all your devices. Everything works without signing in, but data stays on this device only."],
  ["Nastavitve računa", "Account settings"], ["Začetno stanje (€)", "Starting balance (€)"], ["Vložek na tiket – koliko € je 1R", "Stake per ticket – how many € is 1R"],
  ["Moja najnižja kvota na par (pusti 0, če ne veš)", "My minimum odds per pick (leave 0 if unsure)"],
  ["Nastavitve se shranijo na tej napravi. Če se prijaviš z Google, so na voljo na vseh tvojih napravah.", "Settings are saved on this device. Sign in with Google to have them on all your devices."],
  ["Zadnja posodobitev:", "Last update:"], ["naslednji pregled", "next check"], ["Naslednji samodejni pregled:", "Next automatic check:"], ["Čaka na prvi pregled tekem", "Waiting for the first fixture check"],
  ["starejše od 30 h – preveri Actions", "older than 30 h – check Actions"], ["rezultati se preverijo vsako uro", "results are checked hourly"], ["odprt tiket", "open ticket"], ["odprtih tiketov", "open tickets"],
  ["Prvi pregled tekem bo", "The first fixture check is"], ["Takrat se tukaj pojavi tiket ali »Danes ne igraj«.", "The ticket or “Don’t play today” will appear here then."],
  ["Model bo tekme pregledal", "The model will check fixtures"], ["Spodaj je zadnji objavljeni tiket.", "The last published ticket is below."], ["Model bo ob", "At"], ["pogledal še enkrat – morda se pojavi tiket.", "the model will check again – a ticket may appear."],
  ["Stanje sistema", "System status"], ["Rezultati se preverijo vsako uro ob :45.", "Results are checked every hour at :45."], ["Način:", "Mode:"],
  ["Kaj pomenijo oznake", "Labels"], ["Kako uporabljam (30 sekund na dan)", "How to use it (30 seconds a day)"], ["Kdaj se kaj zgodi", "When does what happen"],
  ["Model tekme pregleda ob", "The model checks fixtures at"], ["Drugi pregled se zgodi samo, če prvi ni našel tiketa. Objavljen tiket se nikoli ne spremeni.", "The second check runs only if the first found no ticket. A published ticket never changes."],
  [". Zgornja kartica ti pove, kaj narediti:", ". The top card tells you what to do:"], [": pritisni", ": press"], ["in pare vnesi pri stavnici. Vsak par mora imeti kvoto vsaj toliko, kot piše pri »Igraj samo pri kvoti vsaj«.", "and enter the picks at your bookmaker. Every pick must have odds of at least the “Play only at odds of at least” value."],
  ["Rezultati se vpišejo sami. Poglej jih v", "Results appear on their own. See them in"], [", svoj denar pa v zavihku", ", and your money in the"],
  ["Tiket je dober in kvote so dovolj visoke. Vložek 1R.", "The ticket is good and the odds are high enough. Stake 1R."], ["Tiket je dober, kvote pa prenizke. Ne igraj – samo zapiše se za statistiko.", "Good ticket, but odds too low. Don’t play – it’s only logged for stats."],
  ["Danes ni zanesljivih tekem. Ni tiketa, ni vložka.", "No reliable fixtures today. No ticket, no stake."],
  ["0–100, kako zanesljiv je par (trg, forma, goli, počitek). Na tiket gre samo par z oceno vsaj", "0–100, how reliable the pick is (market, form, goals, rest). Only picks scoring at least"],
  ["Ena enota = tvoj stalni vložek na tiket (nastaviš ga v zavihku Račun).", "One unit = your fixed stake per ticket (set it in the Account tab)."],
  ["Zmaga domačih / zmaga gostov / domači ne izgubijo / gostje ne izgubijo.", "Home win / away win / home team doesn’t lose / away team doesn’t lose."],
  ["Odprt / Zadet / Nezadet / Razveljavljen", "Open / Won / Lost / Void"], ["Čaka na rezultat / zmaga / poraz / tekma ni bila odigrana (vložek nazaj).", "Waiting for result / won / lost / match not played (stake back)."],
  ["Naslednji pregled tekem:", "Next fixture check:"], ["Zadnja posodobitev", "Last update"], ["še ni bilo", "none yet"],
  ["Stave so na papirju, samo za analizo. 18+. Model ne zagotavlja dobička.", "Paper bets, for analysis only. 18+. The model does not guarantee profit."],
  ["Kvota, po kateri je par zabeležen: najvišja najdena kvota, če doseže zahtevano, sicer poštena kvota (1/p).", "Odds the pick is logged at: the best odds found if they reach the required odds, otherwise fair odds (1/p)."],
  ["Najvišja kvota, ki jo je model našel pri EU/UK stavnicah, in ime stavnice.", "The best odds the model found at EU/UK bookmakers, and the bookmaker’s name."],
  ["Najnižja kvota, pri kateri se par še splača igrati (poštena kvota modela). Nižja kvota = samo spremljanje.", "The lowest odds at which the pick is still worth playing (the model’s fair odds). Lower = tracking only."],
  ["Verjetnost izida po modelu: tržna verjetnost brez marže, popravljena s formo, goli in počitkom.", "Outcome probability per the model: vig-free market probability, adjusted for form, goals and rest."],
  ["Poštena kvota = 1 / verjetnost modela. Pod njo stava dolgoročno izgublja.", "Fair odds = 1 / model probability. Below it a bet loses in the long run."],
  ["Ocena 0–100: trg (do 35) + forma (do 25) + goli (do 25) + počitek in lestvica (do 15). Na tiket gre par z oceno vsaj 70 (največ 3 pari z najvišjo oceno).", "Score 0–100: market (up to 35) + form (up to 25) + goals (up to 25) + rest and table (up to 15). A pick needs at least 76 to make the ticket."],
  ["Kaj se je s parom zgodilo pri sestavi tiketa: na tiketu, pod pragom ocene, veto (utrujenost ali niz porazov) …", "What happened to the pick when the ticket was built: on the ticket, below the score threshold, veto (fatigue or losing streak) …"],
  ["Ali je par ustrezal pogojem za igro: na tiketu in kvota ≥ zahtevana.", "Whether the pick met play criteria: on the ticket and odds ≥ required."], ["Končni rezultat tekme.", "Final score of the match."],
  ["Premalo parov za tiket (NO PLAY)", "Too few picks for a ticket (NO PLAY)"], ["kvota prenizka", "odds too low"], ["kvota bi bila dovolj visoka", "odds would be high enough"],
  ["Ni med najboljšimi 12 po tržni verjetnosti (brez koraka 2)", "Not in the top 12 by market probability (no stage 2)"],
  ["VETO: favorit je izgubil zadnji 2 tekmi zapored", "VETO: the favourite lost its last 2 matches in a row"], ["VETO: favorit ima premalo počitka", "VETO: the favourite has too little rest"],
  ["Več brezplačnih aplikacij in iger · RX portal →", "More free apps and games · RX portal →"], ["(poštena)", "(fair)"], ["Ø", "Avg"],
];
const EN_RX = [
  [/^Score (\d+) je pod pragom (\d+)/, "Score $1 is below the $2 threshold"], [/Score (\d+) je pod pragom (\d+)/g, "Score $1 is below the $2 threshold"],
  [/Kvota ([\d.]+) je pod ([\d.]+)/g, "Odds $1 are below $2"], [/Kvota ([\d.]+) je nad ([\d.]+)/g, "Odds $1 are above $2"],
  [/Samo (\d+) par\(ov\) s Score ≥ (\d+) \(potrebna sta vsaj (\d+)\)/g, "Only $1 pick(s) with Score ≥ $2 (at least $3 needed)"],
  [/Pregledanih je bilo (\d+) (?:tekma|tekem), a (?:nobena ni dosegla|le ena je dosegla|le (\d+) so dosegle) oceno (\d+) ali več\. Za tiket sta potrebna vsaj 2 para\./g,
    (m, n, k, s) => `${n} fixtures were checked, but ${m.includes("nobena") ? "none" : m.includes("le ena") ? "only one" : "only " + k} reached a score of ${s} or more. A ticket needs at least 2 picks.`],
  [/(\d+) pari · skupna kvota/g, "$1 picks · total odds"], [/· prva tekma /g, "· first match "], [/Skupna kvota · (\d+) pari ·/g, "Total odds · $1 picks ·"],
  [/Igraj tiket · (\d+) pari @/g, "Play ticket · $1 picks @"], [/(\d+) za igro · /g, "$1 to play · "], [/(\d+) samo za spremljanje/g, "$1 tracking only"],
  [/Kvalificirano za igro \((\d+)\)/g, "Qualified to play ($1)"], [/^(Kvalificirani za tiket|Blizu praga|Izločeni) · (\d+)$/, (m, a, n) => ({ "Kvalificirani za tiket": "Qualified for the ticket", "Blizu praga": "Near miss", "Izločeni": "Out" }[a] + " · " + n)],
  [/^Ocena (\d+) ali več – a danes niso za igro\.$/, "Score $1 or more – but not for play today."], [/^Ocena (\d+)–(\d+): zgrešili so za nekaj točk\.$/, "Score $1–$2: missed by a few points."],
  [/^Prenizka ocena, veto ali brez izračunane ocene\.$/, "Score too low, a veto, or no score calculated."],
  [/^Ne igraj – ti pari se samo beležijo za statistiko\. Klikni par in izveš, zakaj ni za igro\.$/, "Don’t play – these picks are only logged for stats. Tap a pick to see why it isn’t played."], [/Samo za spremljanje \((\d+)\)/g, "Tracking only ($1)"],
  [/Igrano \((\d+)\)/g, "Played ($1)"], [/Spremljano \((\d+)\)/g, "Tracked ($1)"], [/Igra \((\d+)\)/g, "Play ($1)"], [/Spremljanje \((\d+)\)/g, "Tracking ($1)"], [/Vsi \((\d+)\)/g, "All ($1)"],
  [/^(Vsi|Zadeti|Nezadeti|Odprti|Brez tiketa) · (\d+)$/, (m, a, n) => ({ Vsi: "All", Zadeti: "Won", Nezadeti: "Lost", Odprti: "Open", "Brez tiketa": "No ticket" }[a] + " · " + n)],
  [/(\d+) igranih · (\d+) spremljanih · zadetost/g, "$1 played · $2 tracked · hit rate"],
  [/obračunanih (\d+) parov/g, "$1 picks settled"], [/(\d+) kandidatov/g, "$1 candidates"], [/način (\w+)/g, "mode $1"], [/pregledanih (\d+) lig/g, "$1 leagues checked"], [/\((\d+) tekem\)/g, "($1 fixtures)"],
  [/(\d+) obračunanih · (\d+) odprtih · (\d+) NO PLAY/g, "$1 settled · $2 open · $3 NO PLAY"], [/(\d+) W · (\d+) L · (\d+) odprtih/g, "$1 W · $2 L · $3 open"],
  [/(\d+) \/ (\d+) · (\d+) odprtih/g, "$1 / $2 · $3 open"], [/(\d+) obračunanih/g, "$1 settled"], [/začetno ([\d.,\s]+) €/g, "starting $1 €"], [/vložek ([\d.,]+) € \/ tiket/g, "stake $1 € / ticket"],
  [/\bdanes ob /g, "today at "], [/\bjutri ob /g, "tomorrow at "], [/^danes /, "today "], [/^jutri /, "tomorrow "], [/\bdanes (\d)/g, "today $1"], [/\bjutri (\d)/g, "tomorrow $1"], [/(^| )(\d+) pari @/g, "$1$2 picks @"], [/(\d+) pari · Ø ocena/g, "$1 picks · avg score"],
  [/^(.+) ne izgubi( \[[12X]+\])?/, "$1 doesn’t lose$2"], [/· (.+?) ne izgubi ·/g, "· $1 doesn’t lose ·"], [/(^|· )Zmaga (.+?)( ·| \[|$)/g, "$1$2 win$3"],
  [/Dvojni znak (1X|X2) \((.+)\)/g, "Double chance $1 ($2)"], [/(\d+)d počitka/g, "$1d rest"], [/Score (\d+) · (Pod pragom|Veto|NO PLAY|Na tiketu|Brez koraka 2|Ni med najboljšimi)/g,
    (m, s, st) => `Score ${s} · ${EN_EXACT[st] || st}`], [/^(Pod pragom|Veto|NO PLAY|Brez koraka 2|Ni med najboljšimi|Na tiketu) · /, (m, st) => (EN_EXACT[st] || st) + " · "],
  [/zadel · /g, "won · "], [/^ni won · /, "lost · "], [/Prijavljen: /g, "Signed in: "],
];
const EN_PH_SORTED = EN_PH.slice().sort((a, b) => b[0].length - a[0].length);
function enText(v) {
  if (LANG !== "en" || !v || !/[A-Za-zčšžČŠŽ]/.test(v)) return v;
  const lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0], core = v.trim();
  if (EN_EXACT[core]) return lead + EN_EXACT[core] + trail;
  let s = v;
  for (const [a, b] of EN_PH_SORTED) if (a.length >= 30 && s.includes(a)) s = s.split(a).join(b);
  for (const [re, r] of EN_RX) s = s.replace(re, r);
  for (const [a, b] of EN_PH_SORTED) if (s.includes(a)) s = s.split(a).join(b);
  const c2 = s.trim(); if (EN_EXACT[c2]) s = lead + EN_EXACT[c2] + trail;
  return s;
}
function enTree(root) {
  if (LANG !== "en" || !root) return;
  if (root.nodeType === 3) { const nv = enText(root.nodeValue); if (nv !== root.nodeValue) root.nodeValue = nv; return; }
  if (root.nodeType !== 1 || root.closest?.("script,style")) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const nv = enText(n.nodeValue); if (nv !== n.nodeValue) n.nodeValue = nv; }
  [root, ...root.querySelectorAll("[aria-label],[title]")].forEach(el => ["aria-label", "title"].forEach(a => { const v = el.getAttribute?.(a); if (v) { const t = enText(v); if (t !== v) el.setAttribute(a, t); } }));
}
new MutationObserver(ms => { if (LANG !== "en") return; for (const m of ms) m.addedNodes.forEach(enTree); }).observe(document.body, { childList: true, subtree: true });

/* ---- RAXDEV Cloud: prijava z Google (skupna skripta vseh RAXDEV aplikacij) ---- */
function authMount() { try { if (window.RXCloud && [...document.querySelectorAll("[data-rx-login]")].some(el => !el.__rxc)) RXCloud.mount(); } catch {} }
function authInit() {
  if (!window.RXCloud) return;           // skripta ni dosegljiva (brez povezave) – aplikacija deluje naprej brez prijave
  try {
    RXCloud.init({
      app: "dailyfold", keys: /^rt\.(ui1|acct1|my1)$/, mount: "#rxLogin", compact: true, size: 38,
      theme: () => "dark",
      isEmpty: snap => !snap["rt.acct1"] && !snap["rt.my1"],  // račun igralca (stanje, vložek) + nastavitve; tiketi so javni (data/*.json)
      describe: snap => { try { const a = JSON.parse(snap["rt.acct1"]); return (LANG === "en" ? "Account · bank " : "Račun · začetno stanje ") + a.bank + " €"; } catch { return LANG === "en" ? "DailyFold settings" : "Nastavitve DailyFold"; } },
    });
    // Stran izrišemo na novo SAMO, ko se zamenja uporabnik ali pridejo novi podatki iz oblaka.
    // Spremembe stanja sinhronizacije (shranjujem… / shranjeno) ne smejo izrisati strani – sicer utripa.
    let rxSig = null;
    // rt.ui1 (izbran zavihek, filtri) je samo prikaz – menjava zavihka ne sme sprožiti ponovnega izrisa
    const sig = e => [e?.user?.id || "", localStorage.getItem(LS_ACC) || "", localStorage.getItem(LS_MY) || ""].join("|");
    RXCloud.onChange?.(e => {
      authMount();
      let k; try { k = sig(e); } catch { k = String(Math.random()); }
      if (k === rxSig) return;
      const first = rxSig === null; rxSig = k;
      try { Object.assign(ACC, JSON.parse(localStorage.getItem(LS_ACC)) || {}); } catch {}
      try { MY = Object.assign({ t: {} }, JSON.parse(localStorage.getItem(LS_MY)) || {}); } catch {}
      if (!first || e?.user) { renderAll(); authMount(); }
    });
  } catch {}
}
authInit();

/* ================================================================== NALAGANJE PODATKOV */
async function getJSON(path) {
  const r = await fetch(path + "?v=" + Date.now(), { cache: "no-store" });
  if (!r.ok) throw new Error(path + " " + r.status);
  return r.json();
}
async function loadLive() {
  try {
    const [today, history] = await Promise.all([getJSON("data/today.json"), getJSON("data/history.json")]);
    let meta = {}, stats = null; try { meta = await getJSON("data/meta.json"); } catch {} try { stats = await getJSON("data/stats.json"); } catch {}
    let cands = []; try { cands = (await getJSON("data/candidates.json")).entries || []; } catch {}
    let updates = []; try { updates = (await getJSON("data/updates.json")).entries || []; } catch {}
    LIVE = { today, history: { tickets: history.tickets || [] }, stats, meta, cands, updates };
  } catch { LIVE = null; }
}
(async function boot() {
  await loadLive();
  const startOnLanding = (() => { try { return !sessionStorage.getItem("rt.in") && !/[?&]app\b/.test(location.search); } catch { return true; } })();
  if (startOnLanding) document.body.classList.add("onland");
  { const h = location.hash.slice(1); if (["today", "hist", "acct", "stat"].includes(h)) UI.tab = h; }
  applyLang(); renderAll(); go(UI.tab || "today");
  if (location.hash === "#news") openNews();
  if (startOnLanding) renderLanding();
  else try { if (!localStorage.getItem("rt.guide1")) openGuide(); } catch {}
  if (!window.__RT_BUNDLED && "serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
