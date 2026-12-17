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
const LOC = "sl-SI";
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

/* ================================================================== STATISTIKA (ista logika kot scripts/settler.py) */
const FMAX = { market: 35, form: 25, goals: 25, context: 15 };
function computeStats(tickets) {
  const done = tickets.filter(t => t.status === "WIN" || t.status === "LOSS").sort((a, b) => a.date.localeCompare(b.date));
  const w = done.filter(t => t.status === "WIN"), l = done.filter(t => t.status === "LOSS");
  let cum = 0, peak = 0, dd = 0; const curve = [{ date: "start", cum: 0 }];
  done.forEach(t => { cum += t.profit_r; peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); curve.push({ date: t.date, cum: +cum.toFixed(2), id: t.id }); });
  let bw = 0, bl = 0, cw = 0, cl = 0; done.forEach(t => { if (t.status === "WIN") { cw++; cl = 0; } else { cl++; cw = 0; } bw = Math.max(bw, cw); bl = Math.max(bl, cl); });
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const legs = (arr, k) => avg(arr.flatMap(t => t.legs).map(g => g.breakdown?.[k]).filter(v => v != null));
  const factors = {}; Object.keys(FMAX).forEach(k => { factors[k] = { win: +legs(w, k).toFixed(1), loss: +legs(l, k).toFixed(1) }; });
  return {
    settled: done.length, wins: w.length, losses: l.length, pending: tickets.filter(t => t.status === "PENDING").length, no_play_days: tickets.filter(t => t.status === "NO_PLAY").length,
    profit_r: +cum.toFixed(2), roi_pct: done.length ? +(cum / done.length * 100).toFixed(1) : 0, hit_rate_pct: done.length ? +(w.length / done.length * 100).toFixed(1) : 0,
    max_drawdown_r: +dd.toFixed(2), avg_odds: +avg(done.map(t => t.total_odds)).toFixed(2), best_win_streak: bw, worst_loss_streak: bl,
    avg_score_win: +avg(w.map(t => t.avg_score)).toFixed(1), avg_score_loss: +avg(l.map(t => t.avg_score)).toFixed(1), factors, equity_curve: curve,
  };
}

/* ================================================================== UI: komponente */
const statusChip = s => `<span class="chip ${s === "WIN" ? "ok" : s === "LOSS" ? "bad" : s === "PENDING" ? "pend" : "none"}">${s === "NO_PLAY" ? "NO PLAY" : s}</span>`;
const demoStrip = () => "";
function updBanner() {
  const s = S(), m = s.meta || {}, at = m.last_run || s.today?.generated_at;
  if (!at) return `<div class="upd"><span class="liveDot"></span><span class="muted small">Čakam na prvo skeniranje (Actions → daily_scan → Run workflow).</span></div>`;
  const dt = new Date(at), old = Date.now() - dt.getTime() > 30 * 3600e3 && !isDemo();
  const when = dt.toLocaleString(LOC, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const open = s.history.tickets.filter(t => t.status === "PENDING").length;
  return `<div class="upd${old ? " old" : ""}"><span class="liveDot ${old ? "" : "live"}"></span><div><b>Zadnja posodobitev: ${esc(when)}</b>${old ? ` <span class="chip warn">starejše od 30 h</span>` : ""}
    <div class="small muted">Način ${esc(s.today?.mode || "—")} · odprtih tiketov: ${open}</div></div></div>`;
}

function legCard(g, i) {
  const bd = g.breakdown || {}, side = g.pick_code === "1" || g.pick_code === "1X" ? "H" : "A", p = Math.round(g.true_prob * 100);
  const names = { market: "TRG", form: "FORMA", goals: "GOLI", context: "KONT." };
  const bars = Object.keys(FMAX).map(k => bd[k] == null ? `<div class="na">${names[k]} –<i></i></div>` : `<div>${names[k]} <b>${fx(bd[k], 1)}</b><i><s style="width:${Math.min(100, bd[k] / FMAX[k] * 100)}%"></s></i></div>`).join("");
  return `<article class="card act leg" style="--i:${i}">
    <div class="pk-top"><span>${esc(g.league)} · <span class="mono">${hm(g.kickoff)}</span></span><span class="scoreTag">SCORE ${esc(g.score)}/100</span></div>
    <div class="teams">${team(g.home_team, side === "H")}<span class="vs">VS</span>${team(g.away_team, side === "A")}</div>
    <div class="pk-main">
      <div class="ring sm" style="--p:${p}"><div><b>${p}%</b><span>verj.</span></div></div>
      <div class="pk-sel" style="flex:1"><span class="small muted">Izbrani trg</span><b>${esc(g.pick_label)}</b></div>
      <span class="pcode">${esc(g.pick_code)}</span>
    </div>
    ${g.odds_mode ? `<div class="oddsmode ${g.odds_mode}"><span class="chip ${g.odds_mode === "PLAY" ? "ok" : "pend"}">${g.odds_mode === "PLAY" ? "IGRA" : "SPREMLJANJE"}</span><small>${g.odds_mode === "PLAY" ? "Najvišja kvota je dosegla zahtevano – igra se po najvišji." : "Najvišja kvota je pod zahtevano – spremlja se po pošteni kvoti."}</small></div>` : ""}
    <div class="grid3">
      <div class="kpi"><b class="gold">${fx(g.odds)}</b><span>Kvota (${g.odds_mode === "PLAY" ? "najvišja" : g.odds_mode ? "poštena" : "tržna"})</span></div>
      <div class="kpi"><b>${g.best_odds != null ? fx(g.best_odds) : "—"}</b><span>Najvišja${g.best_book ? " · " + esc(g.best_book) : ""}</span></div>
      <div class="kpi"><b>${fx(g.req_odds ?? 1 / g.true_prob)}</b><span>Zahtevana (poštena)</span></div>
    </div>
    <div class="bars">${bars}</div>
    ${(g.badges || []).length ? `<div class="badges">${g.badges.map(b => `<span>${esc(b)}</span>`).join("")}</div>` : ""}
  </article>`;
}
function filterLog(t) {
  const f = t?.filter_log || [];
  if (!f.length) return "";
  return `<h3 class="sec">Filter Log</h3><div class="card list flog">${ch("filter", "Izločeni kandidati", `<span class="chip">${f.length}</span>`)}
    ${f.map(x => `<div class="item"><span class="x">✕</span><div><b>${esc(x.match)}</b> <span class="mono small muted">${esc(x.pick || "")}</span><div class="why2">${esc(x.reason)}</div></div>${x.score != null ? `<span class="sc">${esc(x.score)}</span>` : ""}</div>`).join("")}</div>`;
}

const STAGE = { SELECTED: "Na tiketu", VETO: "Veto", BELOW_SCORE: "Pod pragom", NOT_TOP: "Ni med najboljšimi", DUP: "Že na odprtem tiketu", NOT_SCORED: "Brez koraka 2", POOL: "NO PLAY" };
function candLog(t) {
  const c = (S().cands || []).filter(e => e.scan_date === (t?.date || localDate()));
  if (!c.length) return "";
  const sorted = c.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.true_prob - a.true_prob);
  return `<h3 class="sec">Vsi kandidati (${c.length})</h3><details class="card list flog cand"><summary>${ch("log", "Dnevnik kandidatov – vsak tip se shrani za analize", `<span class="chip">${c.length}</span>`)}</summary>
    ${sorted.map(e => `<div class="item"><span class="x ${e.odds_mode === "PLAY" ? "p" : ""}">${e.odds_mode === "PLAY" ? "✓" : "·"}</span><div><b>${esc(e.home_team)} – ${esc(e.away_team)}</b> <span class="mono small muted">${esc(e.pick_code)} · najv. ${fx(e.best_odds)} · poštena ${fx(e.fair_odds)}</span>
      <div class="why2">${esc(STAGE[e.stage] || e.stage)}${e.reason ? " · " + esc(e.reason) : ""} · ${e.odds_mode === "PLAY" ? "igra" : "spremljanje"}${e.leg_status !== "PENDING" ? " · " + esc(e.leg_status) + " " + esc(e.final_score || "") : ""}</div></div>${e.score != null ? `<span class="sc">${esc(e.score)}</span>` : ""}</div>`).join("")}</details>`;
}
/* ================================================================== ZAVIHEK: DANES */
function renderToday() {
  const el = $("#tab-today"), s = S(), t = s.today;
  let html = demoStrip() + updBanner();
  if (!t || t.status === "EMPTY" || !t.id) {
    el.innerHTML = html + emptyCard("calm", "Še ni tiketa", "Podatki se pojavijo po prvem skeniranju: v GitHubu odpri Actions → daily_scan → Run workflow.");
    bindSrc(el); return;
  }
  const today = localDate(), isToday = t.date === today;
  html += `<div class="row"><h2>${isToday ? "Današnji tiket" : "Zadnji tiket"}</h2><span class="chip red mono">${esc(t.mode)}</span></div><p class="sub">${esc(dLong(t.date))}</p>`;
  if (t.status === "NO_PLAY") {
    html += `<div class="card noplay"><div class="ring0">∅</div><h2>NO PLAY</h2><p>${esc(t.no_play_reason || "Danes ni dovolj kakovostnih tekem.")}</p><p class="mono small" style="margin-top:12px;color:var(--dim)">${esc(t.id)} · brez vložka · šteje kot NO PLAY dan</p></div>${filterLog(t)}${candLog(t)}`;
    el.innerHTML = html; bindSrc(el); return;
  }
  const win = t.total_odds - 1;
  html += `<div class="card act tkt">
    <div class="top2"><span class="tid">${esc(t.id)}</span>${t.play != null ? `<span class="chip ${t.play ? "ok" : "pend"}">${t.play ? "IGRA" : "SPREMLJANJE"}</span>` : ""}${statusChip(t.status)}</div>
    <div class="hero2">
      <div><span class="bigN num" id="bigOdds">${fx(t.total_odds)}</span><div class="sub2">Skupna kvota · ${t.legs.length} pari · <span class="stake">vložek 1.00R</span></div></div>
      <div class="ring" style="--p:${Math.round(t.combined_prob_pct)}"><div><b>${fx(t.combined_prob_pct, 1)}%</b><span>verjetnost</span></div></div>
    </div>
    <div class="grid3">
      <div class="kpi"><b>${esc(t.avg_score)}</b><span>Ø Score /100</span></div>
      <div class="kpi"><b>${t.legs.length}</b><span>Pari</span></div>
      <div class="kpi"><b class="pos">+${fx(win)}R</b><span>Možen dobiček</span></div>
    </div>
    <button class="btn lg" id="copyBtn"><span id="copyIc" style="display:inline-flex">${ICON.copy}</span><span id="copyTx">Kopiraj tiket (1.00R vložek)</span></button>
  </div>
  <h3 class="sec">Pari na tiketu</h3><div class="picks">${t.legs.map((g, i) => legCard(g, i)).join("")}</div>${filterLog(t)}${candLog(t)}
  <p class="muted small" style="margin-top:14px">Ustvarjeno ${esc(new Date(t.generated_at).toLocaleString(LOC, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }))} · tiket se po objavi ne spreminja (forward-test).</p>`;
  el.innerHTML = html; bindSrc(el);
  $("#copyBtn").onclick = async () => {
    const txt = [`${t.id} · DailyFold`, ...t.legs.map(g => `${g.home_team} – ${g.away_team} | ${g.pick_code} @ ${fx(g.odds)}`), `Skupna kvota: ${fx(t.total_odds)} · Vložek: 1.00R`].join("\n");
    const b = $("#copyBtn");
    try { await navigator.clipboard.writeText(txt); $("#copyTx").textContent = "Kopirano ✓"; b.classList.add("ok"); setTimeout(() => { $("#copyTx").textContent = "Kopiraj tiket (1.00R vložek)"; b.classList.remove("ok"); }, 1700); }
    catch { toast("Kopiranje v tem oknu ni dovoljeno", "Tiket lahko prepišeš ročno."); }
  };
}

/* ================================================================== ZAVIHEK: ZGODOVINA */
function renderHist() {
  const el = $("#tab-hist"), s = S(), all = s.history.tickets.slice().sort((a, b) => b.date.localeCompare(a.date));
  const f = UI.filt, list = f === "Vsi" ? all : all.filter(t => t.status === f);
  const cnt = k => (k === "Vsi" ? all.length : all.filter(t => t.status === k).length);
  const row = t => `<details class="item tk2 ${t.status}"><summary><div class="hd"><div><span class="tid">${esc(t.id)}</span> ${statusChip(t.status)}${t.play != null && t.status !== "NO_PLAY" ? ` <span class="chip ${t.play ? "ok" : "pend"}">${t.play ? "IGRA" : "SPR."}</span>` : ""}<div class="dt">${esc(dShort(t.date))} · ${t.legs.length ? t.legs.length + " pari · Ø Score " + esc(t.avg_score) : esc(t.no_play_reason || "brez tiketa")}</div></div>
      <div><div class="od">${t.total_odds ? fx(t.total_odds) : "—"}</div><div class="pr ${t.status === "PENDING" ? "pend" : t.status === "NO_PLAY" ? "nonec" : cls(t.profit_r)}">${t.status === "PENDING" ? "…" : t.status === "NO_PLAY" ? "0.00R" : sgn(t.profit_r) + "R"}</div></div></div></summary>
    ${t.legs.length ? `<div class="legs">${t.legs.map(g => `<div class="lgr ${esc(g.leg_status)}"><i></i><div><b>${esc(g.home_team)} – ${esc(g.away_team)}</b><small>${esc(g.league)} · ${esc(g.pick_code)} · Score ${esc(g.score)}</small></div><span class="o">${fx(g.odds)}</span><span class="fs">${esc(g.final_score || "–")}</span></div>`).join("")}</div>` : ""}</details>`;
  el.innerHTML = `${demoStrip()}<h2>Zgodovina</h2><p class="sub">Vsi tiketi, ravni vložek 1R. Klikni tiket za pare in rezultate.</p>
    <div class="perTabs">${["Vsi", "WIN", "LOSS", "PENDING"].map(k => `<button class="perTab${k === f ? " on" : ""}" data-f="${k}">${k} · ${cnt(k)}</button>`).join("")}</div>
    <div class="card list" style="padding-top:6px;padding-bottom:6px">${list.length ? list.map(row).join("") : `<div class="empty"><p class="muted small">Za ta filter še ni tiketov.</p></div>`}</div>`;
  $$(".perTab", el).forEach(b => b.onclick = () => { UI.filt = b.dataset.f; saveUI(); renderHist(); });
  bindSrc(el);
}

/* ================================================================== ZAVIHEK: STATISTIKA */
function candStats(st) {
  const c = st?.candidates, p = st?.play;
  if (!c && !p) return "";
  return `${p ? `<h3 class="sec">Samo igrani tiketi (dosežena zahtevana kvota)</h3><div class="kpis2"><div class="k2"><span>Profit</span><b class="${cls(p.profit_r)}">${sgn(p.profit_r)}R</b><em>${p.settled} obračunanih</em></div><div class="k2"><span>ROI</span><b class="${cls(p.roi_pct)}">${sgn(p.roi_pct, 1)}%</b><em>zadetnost ${fx(p.hit_rate_pct, 1)}%</em></div></div>` : ""}
  ${c ? `<h3 class="sec">Dnevnik kandidatov</h3><div class="card cal">
    <div class="r"><span>Zabeleženih tipov</span><b>${c.logged}</b></div><div class="r"><span>Obračunanih (W / odprtih)</span><b>${c.wins}/${c.settled} · ${c.pending} odprtih</b></div>
    <div class="r"><span>Zadetnost kandidatov</span><b>${fx(c.hit_rate_pct, 1)}% (napovedano ${fx(c.avg_prob_pct, 1)}%)</b></div>
    <div class="r"><span>Ø najvišja / poštena kvota</span><b>${fx(c.avg_best_odds)} / ${fx(c.avg_fair_odds)}</b></div>
    <div class="r"><span>ROI po najvišji kvoti</span><b class="${cls(c.roi_best_pct)}">${sgn(c.roi_best_pct, 1)}%</b></div>
    <div class="r"><span>ROI po pošteni kvoti</span><b class="${cls(c.roi_fair_pct)}">${sgn(c.roi_fair_pct, 1)}%</b></div>
    <div class="r"><span>Delež tipov z dosežno zahtevano kvoto</span><b>${fx(c.play_share_pct, 0)}%</b></div></div>` : ""}`;
}
let eqN = 0;
function equity(c) {
  if (c.length < 2) return `<p class="muted small" style="margin:14px 0 4px;text-align:center">Krivulja se pojavi po prvem obračunanem tiketu.</p>`;
  const id = "eq" + (++eqN), W = 600, H = 200, P = 36, vals = c.map(x => x.cum), mn = Math.min(0, ...vals), mx = Math.max(0, ...vals), rg = mx - mn || 1;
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
function renderStat() {
  const el = $("#tab-stat"), s = S(), st = computeStats(s.history.tickets);       // vedno iz zgodovine (ista številka kot v stats.json)
  const fnames = { market: "Trg", form: "Forma", goals: "Goli", context: "Kont." };
  const fac = Object.keys(FMAX).map(k => { const f = st.factors[k] || { win: 0, loss: 0 }; return `<div class="f"><span>${fnames[k]}</span><div class="trk2"><s class="w" style="width:${f.win / FMAX[k] * 100}%"></s><s class="l" style="width:${f.loss / FMAX[k] * 100}%"></s></div><span style="color:var(--pos)">${f.win ? fx(f.win, 1) : "–"}</span><span style="color:var(--bad)">${f.loss ? fx(f.loss, 1) : "–"}</span></div>`; }).join("");
  el.innerHTML = `${demoStrip()}<h2>Statistika</h2><p class="sub">Test Lab: ravni vložek 1R, vsi tiketi brez izbiranja.</p>
    <div class="kpis2">
      <div class="k2"><span>Skupni profit</span><b class="${cls(st.profit_r)}">${sgn(st.profit_r)}R</b><em>${st.settled} obračunanih</em></div>
      <div class="k2"><span>ROI</span><b class="${cls(st.roi_pct)}">${sgn(st.roi_pct, 1)}%</b><em>profit / vloženo</em></div>
      <div class="k2"><span>Zadetnost</span><b>${fx(st.hit_rate_pct, 1)}%</b><em>${st.wins} W · ${st.losses} L</em></div>
      <div class="k2"><span>NO PLAY dni</span><b style="color:var(--none)">${st.no_play_days}</b><em>brez vložka</em></div>
    </div>
    <div class="card act">${ch("chart", "Krivulja kapitala", `<span class="chip mono">${sgn(st.profit_r)}R</span>`)}<div class="eqwrap">${equity(st.equity_curve)}</div></div>
    <h3 class="sec">Kalibracija</h3>
    <div class="card cal">
      <div class="r"><span>Obračunani tiketi (W / L)</span><b><span class="pos">${st.wins}</span> / <span class="neg">${st.losses}</span></b></div>
      <div class="r"><span>Odprti tiketi (PENDING)</span><b class="pend">${st.pending}</b></div>
      <div class="r"><span>Povprečna kvota</span><b>${st.avg_odds ? fx(st.avg_odds) : "—"}</b></div>
      <div class="r"><span>Najdaljši niz zmag</span><b class="pos">${st.best_win_streak}</b></div>
      <div class="r"><span>Najdaljši niz porazov</span><b class="neg">${st.worst_loss_streak}</b></div>
      <div class="r"><span>Max drawdown</span><b class="neg">${st.max_drawdown_r ? "−" + fx(st.max_drawdown_r) + "R" : "0.00R"}</b></div>
    </div>
    <h3 class="sec">Ø Score: WIN proti LOSS</h3>
    <div class="card">${ch("scale", "Ali višji Score res zmaguje?")}
      <div class="vs3"><div><b class="pos">${st.avg_score_win ? fx(st.avg_score_win, 1) : "—"}</b><span>Ø Score zmagovalnih</span></div><div><b class="neg">${st.avg_score_loss ? fx(st.avg_score_loss, 1) : "—"}</b><span>Ø Score poraženih</span></div></div>
      <div class="fac">${fac}</div>
      <div class="legend"><span><i style="background:var(--pos)"></i>WIN pari</span><span><i style="background:var(--bad)"></i>LOSS pari</span><span>Ø točk po dejavniku</span></div>
    </div>
    ${candStats(s.stats)}
    <p class="by2">DailyFold · <b>by RAXDEV</b> · stave so na papirju, samo za analizo · 18+</p>`;
  bindSrc(el);
}

/* ================================================================== ZAVIHEK: RAČUN IGRALCA */
const LS_ACC = "rt.acct1";
let ACC = Object.assign({ bank: 1000, unit: 10, minOdds: 0, view: "play" }, (() => { try { return JSON.parse(localStorage.getItem(LS_ACC)) || {}; } catch { return {}; } })());
const saveAcc = () => { try { localStorage.setItem(LS_ACC, JSON.stringify(ACC)); } catch {} };
const eur = x => (x < 0 ? "−" : x > 0 ? "+" : "") + Math.abs(x).toLocaleString(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const prodOdds = (legs, k) => +legs.filter(g => g.leg_status !== "VOID").reduce((a, g) => a * (g[k] ?? g.odds), 1).toFixed(2);
function accRows() {
  const unit = +ACC.unit || 0, tickets = S().history.tickets.filter(t => t.status !== "NO_PLAY" && t.legs.length).sort((a, b) => b.date.localeCompare(a.date));
  return tickets.map(t => {
    const ok = t.legs.every(g => (g.odds_mode ? g.odds_mode === "PLAY" : (g.best_odds ?? 0) >= (g.req_odds ?? g.fair_odds ?? 0)) && (g.best_odds ?? 0) >= (+ACC.minOdds || 0));
    const odds = ACC.view === "play" ? prodOdds(t.legs, "best_odds") : (t.settled_odds || t.total_odds);
    const profit = t.status === "WIN" ? unit * (odds - 1) : t.status === "LOSS" ? -unit : 0;
    return { t, ok, odds, profit };
  }).filter(r => ACC.view === "track" || r.ok);
}
function renderAcct() {
  const el = $("#tab-acct"), rows = accRows(), unit = +ACC.unit || 0, done = rows.filter(r => r.t.status === "WIN" || r.t.status === "LOSS");
  const profit = done.reduce((a, r) => a + r.profit, 0), wins = done.filter(r => r.t.status === "WIN").length, open = rows.filter(r => r.t.status === "PENDING").length;
  const staked = done.length * unit, roi = staked ? profit / staked * 100 : 0, play = ACC.view === "play";
  const hd = play ? "Igra" : "Spremljanje";
  el.innerHTML = `<h2>${LANG === "en" ? "My account" : "Moj račun"}</h2><p class="sub">${play ? "Samo tiketi, kjer so vsi pari dosegli zahtevano kvoto ali višjo (igra po najvišjih kvotah)." : "Vsi tipi, tudi pod zahtevano kvoto, po pošteni kvoti – za spremljanje in statistiko."}</p>
    <div class="perTabs"><button class="perTab${play ? " on" : ""}" data-av="play">Igra</button><button class="perTab${play ? "" : " on"}" data-av="track">Spremljanje</button></div>
    <div class="kpis2">
      <div class="k2"><span>${play ? "Stanje računa" : "Navidezno stanje"}</span><b>${(+ACC.bank + profit).toLocaleString(LOC, { maximumFractionDigits: 2 })} €</b><em>začetno ${(+ACC.bank).toLocaleString(LOC)} €</em></div>
      <div class="k2"><span>Dobiček</span><b class="${cls(profit)}">${eur(profit)}</b><em>${done.length} obračunanih</em></div>
      <div class="k2"><span>ROI</span><b class="${cls(roi)}">${sgn(roi, 1)}%</b><em>vložek ${unit} € / tiket</em></div>
      <div class="k2"><span>Zadetnost</span><b>${done.length ? fx(wins / done.length * 100, 1) + "%" : "—"}</b><em>${wins} W · ${done.length - wins} L · ${open} odprtih</em></div>
    </div>
    <h3 class="sec">${hd}: tiketi</h3>
    <div class="card list" style="padding-top:6px;padding-bottom:6px">${rows.length ? rows.map(r => `<div class="item acr"><div><span class="tid">${esc(r.t.id)}</span> ${statusChip(r.t.status)}${!play && !r.ok ? ` <span class="chip pend">pod zahtevano</span>` : ""}<div class="dt small muted">${esc(dShort(r.t.date))} · ${r.t.legs.length} pari · kvota ${fx(r.odds)}</div></div><b class="${r.t.status === "PENDING" ? "pend" : cls(r.profit)}">${r.t.status === "PENDING" ? "…" : eur(r.profit)}</b></div>`).join("") : `<div class="empty"><p class="muted small">${play ? "Še ni tiketa z dosežno zahtevano kvoto." : "Še ni tiketov."}</p></div>`}</div>
    <h3 class="sec">Nastavitve računa</h3>
    <div class="card acs">
      <label><span>Začetno stanje (€)</span><input type="number" inputmode="decimal" min="0" step="10" id="accBank" value="${esc(ACC.bank)}"></label>
      <label><span>Vložek na tiket 1R (€)</span><input type="number" inputmode="decimal" min="0" step="1" id="accUnit" value="${esc(ACC.unit)}"></label>
      <label><span>Moja najnižja kvota na par (0 = samo zahtevana)</span><input type="number" inputmode="decimal" min="0" step="0.01" id="accMin" value="${esc(ACC.minOdds)}"></label>
      <p class="muted small">Zahtevana kvota je poštena kvota modela (1/verjetnost). V »Igra« štejejo samo tiketi, kjer ima vsak par najvišjo kvoto ≥ zahtevana (in ≥ tvoja najnižja). Račun je lokalen; po prijavi z Google se shrani v oblak.</p>
    </div>`;
  $$("[data-av]", el).forEach(b => b.onclick = () => { ACC.view = b.dataset.av; saveAcc(); renderAcct(); });
  [["accBank", "bank"], ["accUnit", "unit"], ["accMin", "minOdds"]].forEach(([id, k]) => { const i = $("#" + id); if (i) i.onchange = () => { ACC[k] = Math.max(0, +i.value || 0); saveAcc(); renderAcct(); }; });
}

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
    badge: "100 % brezplačno · brez registracije", h1a: "Dnevni tiket", h1b: "brez ugibanja.",
    lead: "DailyFold vsak dan s tržnim modelom in analizo forme sestavi en tiket z 2–3 nizkimi kvotami (1.20–1.55). Ravni vložek 1R in javna sled vsakega tiketa – tudi ko je odgovor NO PLAY.",
    open: "Vstopi v DailyFold", demo: "Zgodovina tiketov", s1: "dobiček modela", s2: "zadetkov", s4: "tiket na dan",
    howK: "Kako deluje", howH: "Od tekme do tiketa v treh korakih",
    h1t: "Tržni filter", h1p: "Iz kvot stavnic odstranimo maržo (de-vig) in obdržimo le pare s kvoto 1.20–1.55 in verjetnostjo vsaj 70 %.",
    h2t: "Analiza forme", h2p: "Najboljših 12 kandidatov dobi Score 0–100: trg, forma doma/gosti, goli in počitek. Veto, če je favorit izgubil dva zaporedna ali ima manj kot 3 dni počitka.",
    h3t: "Tiket ali NO PLAY", h3p: "V tiket pridejo 2–3 pari s Score ≥ 76. Če jih ni dovolj, je odgovor NO PLAY – in tudi to je disciplina.",
    fK: "Zakaj DailyFold", fH: "Zgrajeno za disciplino, ne za srečo",
    f: [["Dva koraka", "Tržna verjetnost, nato forma, goli in kontekst."], ["Samo 2–3 pari", "Nizke kvote in kratka kombinacija. Pogosto tudi nič."], ["Ravni vložek 1R", "Brez progresij. ROI, Hit Rate in Max Drawdown so vidni."], ["Nespremenljiva sled", "Objavljen tiket se ne popravlja. Vsak je v zgodovini z rezultatom."], ["0 € in zasebno", "GitHub Pages + Actions. Brez računa, reklam in sledenja."], ["Kalibracija", "Statistika primerja napovedano in dejansko verjetnost."]],
    cH: "Pripravljen na današnji tiket?", cP: "Odpri aplikacijo in poglej, kaj je model izbral – ali zakaj ni izbral ničesar.",
    card1: "današnji tiket", fallback: "Danes še ni tiketa.", pOdds: "Skupna kvota", pProb: "verjetnost", pScore: "Ø Score", todayH: "Današnji tiket", play: "Kopiraj tiket",
    foot: "Stave so na papirju, samo za analizo. 18+. Model ne zagotavlja dobička.",
    gT: "Vodič", g: ["<b>Danes</b>: tiket dneva (kvota, verjetnost, Score) ali NO PLAY z razlogom. Gumb »Kopiraj tiket« prekopira pare in kvote.", "<b>Zgodovina</b>: vsi tiketi s filtri WIN / LOSS / PENDING. Odpri tiket za pare, Score in rezultate.", "<b>Statistika</b>: ROI, Hit Rate, Max Drawdown, krivulja dobička in kalibracija.", "<b>Račun</b>: tvoj račun igralca. »Igra« šteje tiketa samo, ko dosežeš zahtevano kvoto ali višjo; »Spremljanje« beleži vse tipe po pošteni kvoti.", "Vložek je vedno 1R. Poraz enega para pomeni poraz tiketa."], close: "Zapri" },
  en: { navT: "Today", navH: "History", navA: "Account", navS: "Stats", home: "DailyFold – home",
    badge: "100% free · no sign-up", h1a: "A daily ticket", h1b: "without guessing.",
    lead: "Every day DailyFold uses a market model and form analysis to build one ticket of 2–3 low-odds picks (1.20–1.55). A flat 1R stake and a public record of every ticket – even when the answer is NO PLAY.",
    open: "Enter DailyFold", demo: "Ticket history", s1: "model profit", s2: "hit rate", s4: "ticket a day",
    howK: "How it works", howH: "From fixture to ticket in three steps",
    h1t: "Market filter", h1p: "We strip the bookmaker margin (de-vig) from the odds and keep only picks priced 1.20–1.55 with a probability of at least 70%.",
    h2t: "Form analysis", h2p: "The top 12 candidates get a 0–100 Score: market, home/away form, goals and rest. A veto applies if the favourite lost twice in a row or has under 3 days of rest.",
    h3t: "Ticket or NO PLAY", h3p: "A ticket needs 2–3 picks with Score ≥ 76. If there aren't enough, the answer is NO PLAY – and that is discipline too.",
    fK: "Why DailyFold", fH: "Built for discipline, not luck",
    f: [["Two stages", "Market probability first, then form, goals and context."], ["Only 2–3 picks", "Low odds and a short accumulator. Often none at all."], ["Flat 1R stake", "No progressions. ROI, hit rate and max drawdown are visible."], ["Immutable record", "A published ticket is never edited. Every one is in the history with its result."], ["€0 and private", "GitHub Pages + Actions. No account, ads or tracking."], ["Calibration", "Stats compare predicted and actual probability."]],
    cH: "Ready for today's ticket?", cP: "Open the app and see what the model picked – or why it picked nothing.",
    card1: "today's ticket", fallback: "No ticket yet today.", pOdds: "Total odds", pProb: "probability", pScore: "Avg Score", todayH: "Today's ticket", play: "Copy ticket",
    foot: "Paper bets, for analysis only. 18+. The model does not guarantee profit.",
    gT: "Guide", g: ["<b>Today</b>: the day's ticket (odds, probability, Score) or NO PLAY with a reason. “Copy ticket” copies picks and odds.", "<b>History</b>: every ticket with WIN / LOSS / PENDING filters. Open one for picks, Score and results.", "<b>Stats</b>: ROI, hit rate, max drawdown, equity curve and calibration.", "<b>Account</b>: your player account. “Play” counts a ticket only when you reach the required odds or higher; “Tracking” logs every pick at fair odds.", "The stake is always 1R. One lost pick loses the ticket."], close: "Close" },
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
  const fl = $("#flags"); if (fl) fl.outerHTML = flagsHTML();
  const nv = $$(".nav button span"); [tx("navT"), tx("navH"), tx("navA"), tx("navS")].forEach((v, i) => { if (nv[i]) nv[i].textContent = v; });
  $("#homeBtn").setAttribute("aria-label", tx("home"));
  $("#guideIn").innerHTML = `<div class="guide-s"><h2 style="margin:0 0 6px">${tx("gT")}</h2><ol>${tx("g").map(x => `<li>${x}</li>`).join("")}</ol><button class="btn" data-close>${tx("close")}</button></div>`;
}
function setLang(l) { LANG = l; UI.lang = l; saveUI(); applyLang(); if (isLanding()) renderLanding(); }
function phoneScreen() {
  const s = S(), t = s.today, ok = t && t.id && t.status !== "EMPTY";
  const body = !ok ? `<div class="ph-pick"><div><b>${tx("fallback")}</b></div></div>`
    : t.status === "NO_PLAY" ? `<div class="ph-pick"><div><b>NO PLAY</b><span>${esc(t.no_play_reason || "")}</span></div></div>`
    : `<div class="ph-tk"><small>${tx("pOdds")}</small><b class="num big">${fx(t.total_odds)}</b><div class="row2"><span><b>${fx(t.combined_prob_pct, 1)}%</b>${tx("pProb")}</span><span><b>${esc(t.avg_score)}</b>${tx("pScore")}</span><span><b>${t.legs.length}</b>${LANG === "en" ? "picks" : "pari"}</span></div></div>
       ${t.legs.slice(0, 3).map(g => `<div class="ph-pick">${av(g.home_team, "xs")}<div><b>${esc(g.pick_label)}</b><span>${esc(g.home_team)} – ${esc(g.away_team)}</span></div><em>${fx(g.odds)}</em></div>`).join("")}`;
  return `<div class="ph-notch"></div><div class="ph-scr"><div class="ph-bar"><span class="logo"><img src="icons/logo.svg" alt="" width="24" height="24"></span><b>DailyFold</b><span class="chip red live" style="margin-left:auto;padding:3px 8px;font-size:10px">LIVE</span></div>
    <div class="ph-h">${tx("todayH")}</div>${body}<div class="ph-btn">${tx("play")}</div><div class="ph-nav"><i class="on"></i><i></i><i></i></div></div>`;
}
function renderLanding() {
  const el = $("#landing"); if (!el) return;
  const s = S(), st = s.stats || computeStats(s.history.tickets), t = s.today, ok = t && t.id && t.status === "PENDING" || t && t.status && ["WIN", "LOSS"].includes(t.status);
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
        <div><b class="num">${sgn(st.profit_r, 1)}R</b><span>${tx("s1")}</span></div>
        <div><b class="num">${fx(st.hit_rate_pct, 0)} %</b><span>${tx("s2")}</span></div>
        <div><b class="num">2–3</b><span>${LANG === "en" ? "picks" : "pari"}</span></div>
      </div>
    </div>
    <div class="ln-stage" id="lnStage">
      <div class="orbit o-a"></div><div class="orbit o-b"></div><div class="orbit o-c"></div>
      <div class="phone" data-depth="10">${phoneScreen()}</div>
      <div class="fcard fc1" data-depth="34">${t && t.status === "PENDING" ? `<small>${tx("card1")}</small><div class="row"><b>${esc(t.id)}</b><span class="od">${fx(t.total_odds)}</span></div><span class="small muted">${t.legs.length} ${LANG === "en" ? "picks" : "pari"} · ${fx(t.combined_prob_pct, 1)} %</span>` : `<small>${tx("card1")}</small><b>${t && t.status === "NO_PLAY" ? "NO PLAY" : tx("fallback")}</b>`}</div>
      <div class="fcard fc2" data-depth="22"><small>ROI</small><b class="num big">${sgn(st.roi_pct, 1)}%</b></div>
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
  <div class="ln-sec"><p class="foot"><b>DailyFold v1.0.0</b> · © 2026 RAXDEV<br>${tx("foot")}</p></div>`;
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
}
document.addEventListener("click", e => {
  const en = e.target.closest("[data-enter]"); if (en) { enterApp(en.dataset.enter); return; }
  const f = e.target.closest("[data-flag]"); if (f && f.dataset.flag !== LANG) { setLang(f.dataset.flag); return; }
  if (e.target.closest("[data-close]")) e.target.closest(".sheet").hidden = true;
  if (e.target.classList?.contains("sheet")) e.target.hidden = true;
});
document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".sheet").forEach(x => x.hidden = true); });
$("#homeBtn").onclick = () => showLanding();
$("#guideBtn").onclick = () => { $("#guide").hidden = false; };

/* ---- RAXDEV Cloud: prijava z Google (skupna skripta vseh RAXDEV aplikacij) ---- */
function authMount() { try { if (window.RXCloud && [...document.querySelectorAll("[data-rx-login]")].some(el => !el.__rxc)) RXCloud.mount(); } catch {} }
function authInit() {
  if (!window.RXCloud) return;           // skripta ni dosegljiva (brez povezave) – aplikacija deluje naprej brez prijave
  try {
    RXCloud.init({
      app: "dailyfold", keys: /^rt\.(ui1|acct1)$/, mount: "#rxLogin", compact: true, size: 38,
      theme: () => "dark",
      isEmpty: snap => !snap["rt.acct1"],  // račun igralca (stanje, vložek) + nastavitve; tiketi so javni (data/*.json)
      describe: snap => { try { const a = JSON.parse(snap["rt.acct1"]); return (LANG === "en" ? "Account · bank " : "Račun · začetno stanje ") + a.bank + " €"; } catch { return LANG === "en" ? "DailyFold settings" : "Nastavitve DailyFold"; } },
    });
    RXCloud.onChange?.(authMount);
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
    LIVE = { today, history: { tickets: history.tickets || [] }, stats, meta, cands };
  } catch { LIVE = null; }
}
(async function boot() {
  await loadLive();
  const startOnLanding = (() => { try { return !sessionStorage.getItem("rt.in") && !/[?&]app\b/.test(location.search); } catch { return true; } })();
  if (startOnLanding) document.body.classList.add("onland");
  applyLang(); renderAll(); go(UI.tab || "today");
  if (startOnLanding) renderLanding();
  if (!window.__RT_BUNDLED && "serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
