// Fake Supabase backend: tables, own-row checks through account links, a trigger-like guard, realtime feed, RPCs
const http = require('http'), fs = require('fs'), path = require('path');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const ROOT = path.resolve(__dirname, '..', '..'), LEAFLET = LIB('leaflet/dist/leaflet.js');
let ver = 1; const events = []; const STATS = { photoSelects: 0 };
const T = { anglers: {}, photos: {}, labels: {}, orders: {}, suggest: {}, admin_docs: {}, spots: {}, board: {}, teams: {}, news: {}, points: {}, reviews: {}, chat: {}, dm: {} };
const FEATURES = { del: true, wd: true, zp: true, live: true, trip: true, duel: true, brawl: true };
const DUELS = {}, DUELLOG = []; // 찌릿 듀얼 (0032)
const BRAWLS = {}, BRAWLLOG = []; // 찌릿 난투전 (0033)
const TRIPS = {}, TRIPLOG = []; // 출조 약속 (0031)
// live chat: the open chat and 1:1 between friends (the same rules as private.chat_guard / dm_guard), mutes, rate limits
let seq = 100; const MUTES = {}; const RATE = {};
function tryOk(k, max, ms) { const now = Date.now(); const a = (RATE[k] || []).filter(x => now - x < ms); if (a.length >= max) { RATE[k] = a; return false; } a.push(now); RATE[k] = a; return true; }
function areFriends(x, y) {
  if (!x || !y || x === y) return false;
  const ax = T.anglers[x], ay = T.anglers[y]; const xy = ax && ax.data.fr && ax.data.fr[y], yx = ay && ay.data.fr && ay.data.fr[x];
  if (!Array.isArray(xy) || !Array.isArray(yx) || !['r', 'a'].includes(xy[0]) || !['r', 'a'].includes(yx[0])) return false;
  const tx = +xy[1] || 0, ty = +yx[1] || 0;
  if (xy[0] === 'a' && yx[0] === 'r') return tx >= ty; if (xy[0] === 'r' && yx[0] === 'a') return ty >= tx; return true;
}
// park rooms: who is in each topic (presence) and a queue of messages per client; clients that stop polling drop out
const RT = {}, RTQ = {}, RTSEEN = {}; const RTSTATS = { sent: 0, delivered: 0 };
function rtState(topic) { const st = {}; for (const [cid, m] of RT[topic] || []) if (m.payload) (st[m.key] = st[m.key] || []).push(Object.assign({ presence_ref: cid }, m.payload)); return st; }
function rtSync(topic) { const st = rtState(topic); for (const cid of (RT[topic] || new Map()).keys()) (RTQ[cid] = RTQ[cid] || []).push({ topic, type: 'presence', state: st }); }
setInterval(() => { const now = Date.now(); for (const [topic, m] of Object.entries(RT)) { let ch = false; for (const cid of [...m.keys()]) if (now - (RTSEEN[cid] || 0) > 3000) { m.delete(cid); ch = true; } if (ch) rtSync(topic); } }, 1000);
// 찌릿 포인트 (the same rules as migration 0016): wallets, the book, owned lures, the weekly 챔질 반응속도 board, runs that
// start here and are checked when they end, prizes paid once per finished week (300 / 200 / 100, 20 for playing, gold lure)
const ZPS = { wal: {}, led: [], owned: {}, scores: {}, runs: {}, settled: {}, seq: 0, items: [['spoon', 100], ['vib', 150], ['egi', 200], ['tai', 300], ['jig', 800], ['minnow', 1000], ['gold', null], ['rod_iso', 150], ['rod_wine', 250], ['rod_spark', 900], ['rod_bolt', 1200], ['reel_red', 180], ['reel_lbr', 250], ['reel_spark', 900], ['reel_bolt', 1200], ['float_ball', 100], ['float_led', 200], ['float_spark', 800], ['float_bolt', 1000], ['emo_bow', 150], ['emo_dance', 300], ['emo_zzirit', 800]] };
function zpWeek(ms = Date.now()) { const d = new Date(ms + 9 * 3600e3); const off = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - off)).toISOString().slice(0, 10); }
const zpAddDays = (wk, n) => new Date(Date.parse(wk + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function zpAdd(acct, d, r, ref, n) {
  if (ZPS.led.some(x => x.acct === acct && x.r === r && x.ref === ref)) return false;
  const w = ZPS.wal[acct] || (ZPS.wal[acct] = { bal: 0, earned: 0 });
  if (w.bal + d < 0) throw new Error('not_enough');
  w.bal += d; if (d > 0) w.earned += d;
  ZPS.led.push({ id: ++ZPS.seq, acct, d, r, ref, n: n || '', at: new Date().toISOString() }); return true;
}
function zpBoard(game, wk) {
  const rows = Object.values(ZPS.scores).filter(x => x.game === game && x.wk === wk && !x.void).sort((a, b) => a.score - b.score || (a.best == null ? 1e9 : a.best) - (b.best == null ? 1e9 : b.best) || a.at - b.at);
  return rows.map((x, i) => ({ a: x.acct, s: x.score, b: x.best == null ? null : x.best, r: i + 1, n: rows.length }));
}
function zpAward(game, wk) {
  if (Date.now() < Date.parse(wk + 'T00:00:00+09:00') + 7 * 864e5 + 60e3 || ZPS.settled[game + wk]) return 0;
  ZPS.settled[game + wk] = true; const ref = game + ':' + wk;
  for (const x of zpBoard(game, wk)) {
    if (x.r <= 3) { zpAdd(x.a, [300, 200, 100][x.r - 1], 'prize', ref, String(x.r)); if (x.r === 1) (ZPS.owned[x.a] = ZPS.owned[x.a] || []).includes('gold') || ZPS.owned[x.a].push('gold'); }
    else zpAdd(x.a, 20, 'join', ref, '');
  }
  return 1;
}
const lvRaid = () => LVS.raid || (LVS.raid = { cfg: { every: 120, dur: 0, base: 1500, add: 600, gap: 600, sp: null }, list: {}, hits: {} });
const zpNick = me => { const a = T.anglers[me]; return !!(a && a.data && String(a.data.nick || '').trim()); };
// 찌릿 라이브 (0019, 0021), the same rules as the database: schools, casts, strikes, landings, the fish book, the keepnet
// and the fish market, the weekly bag.
// The waits are short here so the browser tests do not sit by the water; /__sb/live_cfg changes them and fixes the rolls.
const LVS = { cfg: { remote: 5, cap: 80, waitMin: 1300, waitMax: 1700, fightMin: 700, tier: null, big: null, u: null, school: null, netMax: 30, rate: null, missions: ['fish6', 'sell', 'free'], visitPay: false }, casts: {}, days: {}, catches: [], dex: {}, settled: {}, void: {}, streak: {}, seq: 0 };
const LV_SP = (() => { try { const { SP } = new Function(fs.readFileSync(path.join(ROOT, 'src', 'fishdb.js'), 'utf8') + '; return { SP };')(); return Object.fromEntries(SP.map(x => [x.id, { tier: x.r, L: x.L, X: x.X, w: x.w, z: x.z }])); } catch (e) { return {}; } })();
const LV_PERK = { egi: { win: .3 }, jig: { wait: .7, trophy: 1.3 }, minnow: { trophy: 2 }, gold: { trophy: 2 }, rod_spark: { trophy: 1.2 }, rod_bolt: { trophy: 1.3 }, reel_lbr: { win: .05 }, reel_bolt: { win: .1 }, float_ball: { win: .1 }, float_led: { win: .15, wait: .92 }, float_spark: { win: .2, wait: .88 }, float_bolt: { win: .25, wait: .85 } };
const lvDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const lvHash = (...a) => { let h = 2166136261; for (const ch of a.join(':')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const lvSchool = (cx, cy) => { if (LVS.cfg.school != null) return LVS.cfg.school; const thr = .05 + .13 * lvHash('z', Math.floor(cx / 6), Math.floor(cy / 6), Math.floor(Date.now() / 3600e3)), h = lvHash(cx, cy, Math.floor(Date.now() / 600e3)); return h < thr * .18 ? 3 : h < thr * .5 ? 2 : h < thr ? 1 : 0; };
const LV_RATES = [.8, .9, .9, 1, 1, 1, 1.1, 1.1, 1.2, 1.4];
const lvRate = sp => (LVS.cfg.rate != null ? LVS.cfg.rate : LV_RATES[Math.min(9, Math.floor(lvHash('mkt', sp, lvDay()) * 10))]);
const lvPrice = (val, rate) => (val > 0 ? Math.max(1, Math.round(val * rate)) : 0);
const lvNet = me => LVS.catches.filter(c => c.acct === me && c.val != null && c.soldAt == null).reverse().map(c => ({ id: c.id, sp: c.sp, cm: c.cm, tier: c.tier, big: c.big, on: c.onsite, val: c.val, p: lvPrice(c.val, lvRate(c.sp)), at: c.at }));
const lvCm = (sp, u, v, big) => Math.round(Math.min(sp.X, big && sp.X > sp.L * 1.05 ? sp.L * 1.05 + (sp.X - sp.L * 1.05) * Math.pow(v, 1.7) : sp.L * (.55 + .5 * u)) * 10) / 10;
function lvBoard(wk) {
  const by = {};
  for (const c of LVS.catches) if (c.wk === wk && !LVS.void[wk + c.acct]) (by[c.acct] = by[c.acct] || []).push(c);
  const rows = Object.entries(by).map(([a, l]) => { l.sort((x, y) => y.score - x.score); return { a, s: l.slice(0, 5).reduce((n, c) => n + c.score, 0), n: l.length, sp: l[0].sp, cm: l[0].cm, at: Math.max(...l.map(c => c.id)) }; }).sort((x, y) => y.s - x.s || x.at - y.at);
  return rows.map((x, i) => Object.assign(x, { r: i + 1 }));
}
function lvAward(wk) {
  if (wk >= zpWeek() || LVS.settled[wk]) return; LVS.settled[wk] = true;
  for (const x of lvBoard(wk)) if (x.r <= 3) { zpAdd(x.a, [300, 200, 100][x.r - 1], 'prize', 'live:' + wk, String(x.r)); if (x.r === 1) (ZPS.owned[x.a] = ZPS.owned[x.a] || []).includes('gold') || ZPS.owned[x.a].push('gold'); }
}
// 0030 바다 땅따먹기 and 동호회 대항전 (the same rules as the SQL): the week's catches replayed in order — power per 10 km square
// (floor(g / 10)), the most power owns it (a tie keeps who was first), every change of hands written down, clubs by members together
function lvTurf(wk) {
  const P = {}, own = {}, log = [];
  for (const c of LVS.catches.filter(c => c.wk === wk).sort((a, b) => a.id - b.id)) {
    const x = Math.floor(c.gx / 10), y = Math.floor(c.gy / 10), k = x + ',' + y, m = P[k] || (P[k] = {});
    const r = m[c.acct] || (m[c.acct] = { p: 0, anon: false, at: 0, n: 0 }); r.p += Math.max(0, c.score); r.anon = r.anon || !!c.anon; r.at = c.id; r.n++;
    const o = own[k]; if (!o) { own[k] = c.acct; log.push({ id: c.id, x, y, won: c.acct, lost: null, at: c.at }); continue; }
    const best = Object.entries(m).sort((a, b) => b[1].p - a[1].p || a[1].at - b[1].at)[0];
    if (best[0] !== o && best[1].p > ((m[o] || {}).p || 0)) { own[k] = best[0]; log.push({ id: c.id, x, y, won: best[0], lost: o, at: c.at }); }
  }
  const cells = [];
  for (const [k, m] of Object.entries(P)) {
    const rows = Object.entries(m).filter(([a, r]) => r.p > 0 && !LVS.void[wk + a]).sort((a, b) => b[1].p - a[1].p || a[1].at - b[1].at);
    if (!rows.length) continue; const [x, y] = k.split(',').map(Number);
    cells.push({ x, y, a: rows[0][0], p: rows[0][1].p, anon: rows[0][1].anon, c: rows.length, m });
  }
  return { cells, log, P };
}
function lvTeams() {
  const of = {};
  for (const [id, tm] of Object.entries(T.teams)) if (tm.data && String(tm.data.name || '') !== '') of[id] = id;
  for (const [id, a] of Object.entries(T.anglers)) { const tid = a.data && a.data.team && a.data.team.id, tm = tid && T.teams[tid]; if (!tm || !tm.data || !String(tm.data.name || '') || id === tid) continue; const d = tm.data; if (d.ban && d.ban[id]) continue; if (d.open === true || (d.members && d.members[id])) of[id] = tid; }
  return of;
}
const lvTeamCard = tid => { const d = (T.teams[tid] || {}).data || {}; return { id: tid, name: String(d.name || '').slice(0, 24), tag: String(d.tag || '').slice(0, 6), emoji: String(d.emoji || '').slice(0, 4), color: /^#[0-9A-Fa-f]{6}$/.test(d.color || '') ? d.color : '#0B6E8E' }; };
function lvTeamTurf(wk, P) {
  const of = lvTeams(), out = {};
  for (const [k, m] of Object.entries(P)) {
    const by = {}; for (const [a, r] of Object.entries(m)) { const tid = of[a]; if (!tid || r.p <= 0 || LVS.void[wk + a]) continue; const b = by[tid] || (by[tid] = { p: 0, at: 1e15 }); b.p += r.p; b.at = Math.min(b.at, r.at); }
    const best = Object.entries(by).sort((a, b) => b[1].p - a[1].p || a[1].at - b[1].at)[0]; if (best) out[k] = { t: best[0], tp: best[1].p };
  }
  return out;
}
const lvTurfEnds = () => Date.parse(zpAddDays(zpWeek(), 7) + 'T00:00:00+09:00');
const MS_DEF = { fish3: [3, 10], fish6: [6, 20], rare: [1, 20], big: [1, 20], sell: [3, 10], free: [1, 10], remote: [1, 10], sea: [2, 15], fresh: [2, 15] };
function lvMissions(acct, day) {
  let ks = LVS.cfg.missions;
  if (!ks) { const h = require('crypto').createHash('md5').update(acct + ':' + day + ':mission').digest('hex'), pool = ['rare', 'big', 'sell', 'free', 'remote', 'water'];
    const a = parseInt(h.slice(0, 4), 16) % 6; let b = parseInt(h.slice(4, 8), 16) % 5; if (b >= a) b++;
    ks = [parseInt(h.slice(8, 10), 16) % 3 === 0 ? 'fish6' : 'fish3', pool[a], pool[b]].map(k => k === 'water' ? (parseInt(h.slice(10, 12), 16) % 2 === 0 ? 'sea' : 'fresh') : k); }
  return ks.map(k => ({ k, goal: MS_DEF[k][0], pts: MS_DEF[k][1] }));
}
function lvMissionN(acct, day, k) {
  const t0 = Date.parse(day + 'T00:00:00+09:00'), t1 = t0 + 864e5, c = LVS.catches.filter(x => x.acct === acct && x.at >= t0 && x.at < t1), g = LVS.catches.filter(x => x.acct === acct && x.soldAt != null && x.soldAt >= t0 && x.soldAt < t1 && x.soldAt > x.at);
  const W = x => (LV_SP[x.sp] || {}).w;
  return ({ fish3: c.length, fish6: c.length, rare: c.filter(x => x.tier >= 3).length, big: c.filter(x => x.big).length, remote: c.filter(x => !x.onsite).length,
    sea: c.filter(x => ['S', 'B'].includes(W(x))).length, fresh: c.filter(x => ['F', 'B'].includes(W(x))).length, sell: g.filter(x => x.soldFor > 0).length, free: g.filter(x => x.soldFor === 0).length })[k] || 0;
}
function lvEarn(acct, d, ref) {
  if (d <= 0) return; const w = ZPS.wal[acct] || (ZPS.wal[acct] = { bal: 0, earned: 0 }); w.bal += d; w.earned += d;
  const l = ZPS.led.find(x => x.acct === acct && x.r === 'join' && x.ref === ref); if (l) l.d += d; else ZPS.led.push({ id: ++ZPS.seq, acct, d, r: 'join', ref, n: 'live', at: new Date().toISOString() });
}
const PUSH = {}, PUSHLOG = [], PUSHPREFS = {}; // phone notices: subscriptions saved through the RPCs, and what the app asked the push function // admin_delete_user present on the "server" (the live one gets it with the SQL update)
const isAdmin = uid => !!uid && (admins.has(uid) || admins.has(acct(uid)));
const admins = new Set(); const links = {}; const codes = {};
const acct = uid => links[uid] || uid;
const key = (t, row) => t === 'photos' ? row.angler + '|' + row.cid : row.id;
const cell = v => (Math.floor(v / 0.25) + 0.5) * 0.25;
function canWrite(t, row, uid) {
  if (!uid) return false;
  if (t === 'reviews') return false;
  if (t === 'points') { const old = T.points[row.id]; return old ? (acct(old.owner) === acct(uid) || isAdmin(uid)) : true; }
  if (t === 'admin_docs') return admins.has(uid) || admins.has(acct(uid));
  if (t === 'news' || t === 'spots') return false;
  if (t === 'photos') return row.angler === acct(uid);
  return row.id === acct(uid);
}
function paid(id, ref) { const o = T.orders[id]; const g = (T.admin_docs.grants && T.admin_docs.grants.data[id]) || {}; return !!(o && (o.data.items || []).some(it => it.kind === 'item' && it.ref === ref && g[it.id] === 'ok')); }
// orders: saved ones never change; new ones only for the two premium items or a tip, one waiting per item, at most 3 waiting
function ordersGuard(row, old) {
  const g = (T.admin_docs.grants && T.admin_docs.grants.data[row.id]) || {};
  const prev = new Map(((old && old.data.items) || []).map(o => [o.id, o]));
  const waiting = o => !['ok', 'no'].includes(g[o.id]);
  const items = (row.data && row.data.items) || []; const out = []; const seen = new Set();
  let wait = items.filter(o => prev.has(o.id) && waiting(prev.get(o.id))).length;
  const refs = new Set(items.filter(o => prev.has(o.id) && waiting(prev.get(o.id)) && prev.get(o.id).kind === 'item').map(o => prev.get(o.id).ref));
  for (const o of items) {
    if (!o || !o.id || seen.has(o.id)) continue;
    if (prev.has(o.id)) { out.push(prev.get(o.id)); seen.add(o.id); continue; }
    if (g[o.id]) continue;
    if (!((o.kind === 'item' && ['pr_gold', 'th_palace'].includes(o.ref)) || o.kind === 'donate')) continue;
    if (wait >= 3 || (o.kind === 'item' && refs.has(o.ref))) continue;
    wait++; if (o.kind === 'item') refs.add(o.ref);
    out.push(Object.assign({}, o, { amt: 500, ts: Date.now() })); seen.add(o.id);
  }
  row.data = { items: out }; return row;
}
const logins = {}; // name -> { owner, pass }
const SIZE_X = { kurodai: 71, madai: 100, saba: 60, mejina: 60 };
function guard(row, old) {
  const d = row.data || {};
  if (old && old.data && old.data.own) d.own = old.data.own; else delete d.own;
  for (const c of (d.catches || [])) {
    if (typeof c.lat === 'number' && typeof c.lon === 'number') {
      const cl = cell(c.lat), co = cell(c.lon);
      if (c.lat !== cl || c.lon !== co) T.spots[row.id + '|' + c.id] = { uid: row.id, cid: c.id, lat: c.lat, lon: c.lon };
      c.lat = cl; c.lon = co;
    }
    if (c.st === 'ok' && !c.tk) c.st = 'review';
    const x = SIZE_X[c.sp]; if (x && c.len > x * 1.3) c.st = 'no'; else if (x && c.len > x && c.st === 'ok') c.st = 'review';
  }
  if (!paid(row.id, 'pr_gold')) { if (d.flair && d.flair.gold) d.flair.gold = false; if (d.decor) { d.decor.items = (d.decor.items || []).filter(x => x !== 'dc_goldboat'); d.decor.fx = (d.decor.fx || []).filter(x => x !== 'fx_sparkle'); } if (d.char && d.char.rd === 'gold') d.char.rd = 'carbon'; }
  if (!paid(row.id, 'th_palace') && d.decor && d.decor.theme === 'th_palace') d.decor.theme = 'th_dawn';
  return row;
}
function visible(t, row, uid) {
  if (t === 'chat') return (!row.hidden || isAdmin(uid)) && Date.now() - Date.parse(row.created_at) < 3 * 864e5;
  if (t === 'dm') return !!uid && [row.a, row.b].includes(acct(uid));
  if (t === 'points') return !!row.pub || (!!uid && acct(row.owner) === acct(uid)) || isAdmin(uid);
  if (t === 'reviews') return (!!uid && acct(row.id) === acct(uid)) || isAdmin(uid);
  if (t === 'orders' || t === 'suggest') return row.id === acct(uid) || admins.has(uid) || admins.has(acct(uid));
  if (t === 'spots') return row.uid === acct(uid);
  return true;
}
const push = (table, eventType, row, old) => { ver++; events.push({ ver, table, eventType, new: row || {}, old: old || {} }); };
const body = req => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => r(b ? JSON.parse(b) : {})); });
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const send = (o, s = 200) => { res.statusCode = s; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
  if (u.pathname === '/__sb/select') {
    const q = await body(req); if (q.table === 'photos') STATS.photoSelects++;
    const rows = Object.values(T[q.table] || {}).filter(r => visible(q.table, r, q.uid))
      .filter(r => !q.match || Object.entries(q.match).every(([k, v]) => String(r[k]) === String(v)))
      .filter(r => !q.in || q.in.vals.map(String).includes(String(r[q.in.col])));
    if (q.order) rows.sort((a, b) => ((a[q.order.col] > b[q.order.col]) - (a[q.order.col] < b[q.order.col])) * (q.order.asc ? 1 : -1));
    return send({ data: JSON.parse(JSON.stringify(rows.slice(0, q.limit || 1000))) });
  }
  if (u.pathname === '/__sb/insert') {
    const q = await body(req); const uid = q.uid; const row = q.row || {};
    const err = m => send({ error: { code: 'P0001', message: m } });
    if (!uid) return err('not_signed_in');
    const me = acct(uid);
    if (q.table === 'chat') {
      const a = T.anglers[me]; const nick = a && a.data && String(a.data.nick || '').trim(); if (!nick) return err('no_profile');
      if (MUTES[me] && MUTES[me] > Date.now()) return err('muted');
      const text = String(row.body || '').replace(/\s+/g, ' ').trim(); if (text.length < 1 || text.length > 200) return err('bad_body');
      if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|kr|io|me|ly|gg|co)(\/|$|[^a-z]))/i.test(text)) return err('no_links');
      if (/01[016789][ .-]?[0-9]{3,4}[ .-]?[0-9]{4}/.test(text)) return err('no_phone');
      if (!tryOk('chat:' + me, 6, 15000)) return err('slow_down');
      const r = { id: ++seq, room: /^[a-z0-9]{1,16}$/.test(row.room || '') ? row.room : 'all', uid: me, nick: nick.slice(0, 16), body: text, hidden: false, created_at: new Date().toISOString() };
      T.chat[r.id] = r; push('chat', 'INSERT', r); return send({ data: r });
    }
    if (q.table === 'dm') {
      const peer = acct((row.a === me || row.a === uid) ? row.b : row.a);
      if (!peer || peer === me || !T.anglers[peer]) return err('bad_peer');
      if (!areFriends(me, peer)) return err('not_friends');
      if (MUTES[me] && MUTES[me] > Date.now()) return err('muted');
      const text = String(row.body || '').trim(); if (text.length < 1 || text.length > 500) return err('bad_body');
      if (!tryOk('dm:' + me, 10, 20000)) return err('slow_down');
      const [a, b] = me < peer ? [me, peer] : [peer, me];
      const r = { id: ++seq, a, b, sender: me, body: text, created_at: new Date().toISOString() };
      T.dm[r.id] = r; push('dm', 'INSERT', r); return send({ data: r });
    }
    return send({ error: { code: '42501', message: 'permission denied' } });
  }
  if (u.pathname.startsWith('/__sb/rt/')) {
    const q = await body(req); const op = u.pathname.slice(9); RTSEEN[q.cid] = Date.now();
    if (op === 'poll') { const m = RTQ[q.cid] || []; RTQ[q.cid] = []; RTSTATS.delivered += m.length; return send({ msgs: m }); }
    if (op === 'join') { (RT[q.topic] = RT[q.topic] || new Map()).set(q.cid, { key: q.key, payload: null }); rtSync(q.topic); return send({ ok: true }); }
    if (op === 'track') { const m = RT[q.topic] && RT[q.topic].get(q.cid); if (m) { m.payload = q.payload; rtSync(q.topic); } return send({ ok: !!m }); }
    if (op === 'leave') { if (RT[q.topic]) { RT[q.topic].delete(q.cid); rtSync(q.topic); } return send({ ok: true }); }
    if (op === 'send') { RTSTATS.sent++; for (const cid of (RT[q.topic] || new Map()).keys()) if (cid !== q.cid) (RTQ[cid] = RTQ[cid] || []).push({ topic: q.topic, type: 'broadcast', event: q.event, payload: q.payload }); return send({ ok: true }); }
    return send({ error: 'unknown' }, 404);
  }
  if (u.pathname === '/__sb/upsert') {
    const q = await body(req); let row = JSON.parse(JSON.stringify(q.row));
    if (!canWrite(q.table, row, q.uid)) return send({ error: { code: '42501', message: 'new row violates row-level security policy' } });
    const k = key(q.table, row); const old = T[q.table][k];
    if (q.table === 'anglers') row = guard(row, old);
    if (q.table === 'orders') row = ordersGuard(row, old);
    if (q.table === 'points') {
      if (!/^[a-z0-9]{6,24}$/.test(row.id || '') || JSON.stringify(row.data || {}).length > 4000) return send({ error: { code: '23514', message: 'check constraint' } });
      row = { id: row.id, owner: old ? old.owner : acct(q.uid), data: row.data, pub: !!(row.data && row.data.pub === true), updated_at: new Date().toISOString() };
    }
    T[q.table][k] = row;
    push(q.table, old ? 'UPDATE' : 'INSERT', row, old ? { id: old.id } : {});
    return send({ data: null });
  }
  if (u.pathname === '/__sb/delete') {
    const q = await body(req);
    for (const [k, r] of Object.entries(T[q.table])) if (Object.entries(q.match).every(([kk, v]) => String(r[kk]) === String(v)) && canWrite(q.table, r, q.uid)) { delete T[q.table][k]; push(q.table, 'DELETE', {}, q.table === 'photos' ? { angler: r.angler, cid: r.cid } : { id: r.id }); }
    return send({ data: null });
  }
  if (u.pathname === '/__sb/rpc') {
    const q = await body(req); const uid = q.uid;
    if (q.name === 'is_admin') return send({ data: admins.has(uid) || admins.has(acct(uid)) });
    if (q.name === 'claim_admin') { if (uid && q.args.code === 'TESTCODE1234ABCD') { admins.add(uid); admins.add(acct(uid)); return send({ data: true }); } return send({ data: false }); }
    if (q.name === 'my_acct') return send({ data: uid ? acct(uid) : null });
    if (q.name === 'link_create') { if (!uid) return send({ error: { message: 'not_signed_in' } }); const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 8; i++) c += A[Math.floor(Math.random() * 32)]; codes[c] = { owner: acct(uid), exp: Date.now() + 600000 }; return send({ data: c }); }
    if (q.name === 'link_redeem') {
      const code = String(q.args.p_code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); const c = codes[code];
      if (!c || c.exp < Date.now()) return send({ data: { ok: false, err: 'bad_code' } });
      delete codes[code]; const me = acct(uid), owner = c.owner;
      if (me !== owner) {
        const mine = T.anglers[me]; const theirs = T.anglers[owner];
        if (mine && theirs) { const ids = new Set((theirs.data.catches || []).map(x => x.id)); theirs.data.catches = (theirs.data.catches || []).concat((mine.data.catches || []).filter(x => !ids.has(x.id))); push('anglers', 'UPDATE', theirs, { id: owner }); }
        for (const t of ['anglers', 'labels', 'orders', 'suggest', 'board']) if (T[t][me]) { delete T[t][me]; push(t, 'DELETE', {}, { id: me }); }
        links[uid] = owner;
      }
      return send({ data: { ok: true, acct: owner } });
    }
    if (q.name === 'link_leave') { delete links[uid]; return send({ data: true }); }
    const join = owner => {
      const me = acct(uid); if (me === owner) return { ok: true, acct: owner };
      if (Object.values(logins).some(l => l.owner === me)) return { ok: false, err: 'has_id' };
      const mine = T.anglers[me]; const theirs = T.anglers[owner];
      if (mine && theirs) { const ids = new Set((theirs.data.catches || []).map(x => x.id)); theirs.data.catches = (theirs.data.catches || []).concat((mine.data.catches || []).filter(x => !ids.has(x.id))); push('anglers', 'UPDATE', theirs, { id: owner }); }
      for (const t of ['anglers', 'labels', 'orders', 'suggest', 'board']) if (T[t][me]) { delete T[t][me]; push(t, 'DELETE', {}, { id: me }); }
      links[uid] = owner; return { ok: true, acct: owner };
    };
    if (q.name === 'id_me') { const l = Object.entries(logins).find(([, v]) => v.owner === acct(uid)); return send({ data: l ? l[0] : null }); }
    if (q.name === 'id_register') {
      const n = String(q.args.p_name || '').trim().toLowerCase(), p = String(q.args.p_pass || '');
      if (!/^[a-z0-9_]{3,20}$/.test(n)) return send({ data: { ok: false, err: 'bad_name' } });
      if (p.length < 6) return send({ data: { ok: false, err: 'bad_pass' } });
      if (Object.values(logins).some(l => l.owner === acct(uid))) return send({ data: { ok: false, err: 'has_id' } });
      if (logins[n]) return send({ data: { ok: false, err: 'taken' } });
      logins[n] = { owner: acct(uid), pass: p }; return send({ data: { ok: true, name: n } });
    }
    if (q.name === 'id_login') {
      const n = String(q.args.p_name || '').trim().toLowerCase(); const l = logins[n];
      if (!l || l.pass !== q.args.p_pass) return send({ data: { ok: false, err: 'wrong' } });
      return send({ data: Object.assign(join(l.owner), { name: n }) });
    }
    if (q.name === 'id_password') { const e = Object.entries(logins).find(([, v]) => v.owner === acct(uid)); if (!e) return send({ data: { ok: false, err: 'no_id' } }); if (e[1].pass !== q.args.p_old) return send({ data: { ok: false, err: 'wrong' } }); e[1].pass = q.args.p_new; return send({ data: { ok: true } }); }
    if (q.name === 'admin_id_reset') { if (!(admins.has(uid) || admins.has(acct(uid)))) return send({ error: { message: 'not_admin' } }); const l = logins[String(q.args.p_name || '').toLowerCase()]; if (!l) return send({ data: { ok: false, err: 'no_id' } }); l.pass = q.args.p_new; return send({ data: { ok: true } }); }
    if (q.name === 'admin_delete_user') {
      if (!FEATURES.del) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.admin_delete_user(p_uid) in the schema cache' } });
      if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } });
      if (!q.args.p_uid) return send({ data: false });
      const target = acct(q.args.p_uid); if (target === acct(uid)) return send({ error: { message: 'cannot_delete_self' } });
      for (const t of ['anglers', 'labels', 'orders', 'suggest', 'board', 'teams', 'reviews']) if (T[t][target]) { delete T[t][target]; push(t, 'DELETE', {}, { id: target }); }
      for (const [k, r] of Object.entries(T.photos)) if (r.angler === target) { delete T.photos[k]; push('photos', 'DELETE', {}, { angler: r.angler, cid: r.cid }); }
      for (const [k, r] of Object.entries(T.points)) if (acct(r.owner) === target) { delete T.points[k]; push('points', 'DELETE', {}, { id: k }); }
      for (const [n, l] of Object.entries(logins)) if (l.owner === target) delete logins[n];
      for (const a of [...admins]) if (acct(a) === target) admins.delete(a);
      return send({ data: true });
    }
    if (q.name === 'chat_hide') { if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } }); const r = T.chat[q.args.p_id]; if (!r) return send({ data: false }); r.hidden = q.args.p_on !== false; push('chat', 'UPDATE', r, { id: r.id }); return send({ data: true }); }
    if (q.name === 'chat_mute') {
      if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } });
      const target = acct(q.args.p_uid); if (!target || target === acct(uid)) return send({ error: { message: 'cannot_mute_self' } });
      const until = new Date(Date.now() + Math.max(0, +q.args.p_minutes || 0) * 60000).toISOString(); MUTES[target] = Date.parse(until); return send({ data: until });
    }
    if (q.name === 'chat_mutes') { if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } }); return send({ data: Object.entries(MUTES).filter(([, v]) => v > Date.now()).map(([k, v]) => ({ acct: k, until: new Date(v).toISOString() })) }); }
    if (q.name === 'chat_my_mute') { const m = MUTES[acct(uid)]; return send({ data: m && m > Date.now() ? new Date(m).toISOString() : null }); }
    if (q.name === 'board_admin_remove') {
      if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } });
      const b = T.board[q.args.p_owner]; const col = q.args.p_kind === 'post' ? 'posts' : q.args.p_kind === 'cmt' ? 'cmts' : null;
      if (!b || !col || !Array.isArray(b.data[col])) return send({ data: false });
      const n0 = b.data[col].length; b.data[col] = b.data[col].filter(x => x.id !== q.args.p_id);
      if (b.data[col].length === n0) return send({ data: false });
      push('board', 'UPDATE', b, { id: b.id }); return send({ data: true });
    }
    if (q.name === 'delete_my_account') {
      if (!FEATURES.wd) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.delete_my_account(p_pass) in the schema cache' } });
      if (!uid) return send({ data: { ok: false, err: 'not_signed_in' } });
      const me = acct(uid);
      if (isAdmin(uid)) return send({ data: { ok: false, err: 'admin' } });
      if (!tryOk('del:' + uid, 5, 3600e3)) return send({ data: { ok: false, err: 'slow_down' } });
      const l = Object.entries(logins).find(([, v]) => v.owner === me);
      if (l && l[1].pass !== q.args.p_pass) return send({ data: { ok: false, err: 'wrong' } });
      for (const a of Object.values(T.anglers)) { let ch = false; if (a.data.fr && a.data.fr[me]) { delete a.data.fr[me]; ch = true; } if (a.data.team && a.data.team.id === me) { delete a.data.team; ch = true; } if (ch) push('anglers', 'UPDATE', a, { id: a.id }); }
      for (const tm of Object.values(T.teams)) if (tm.data.members && tm.data.members[me]) { delete tm.data.members[me]; push('teams', 'UPDATE', tm, { id: tm.id }); }
      for (const t of ['anglers', 'labels', 'orders', 'suggest', 'board', 'teams', 'reviews']) if (T[t][me]) { delete T[t][me]; push(t, 'DELETE', {}, { id: me }); }
      for (const [k, r] of Object.entries(T.photos)) if (r.angler === me) { delete T.photos[k]; push('photos', 'DELETE', {}, { angler: r.angler, cid: r.cid }); }
      for (const [k, r] of Object.entries(T.points)) if (acct(r.owner) === me) { delete T.points[k]; push('points', 'DELETE', {}, { id: k }); }
      for (const [k, r] of Object.entries(T.chat)) if (r.uid === me) delete T.chat[k];
      for (const [k, r] of Object.entries(T.dm)) if (r.a === me || r.b === me) delete T.dm[k];
      for (const [n, x] of Object.entries(logins)) if (x.owner === me) delete logins[n];
      for (const [ep, x] of Object.entries(PUSH)) if (acct(x.acct) === me) delete PUSH[ep];
      for (const [dev, own] of Object.entries(links)) if (own === me) delete links[dev];
      delete ZPS.wal[me]; delete ZPS.owned[me]; delete ZPS.runs[me]; ZPS.led = ZPS.led.filter(x => x.acct !== me); for (const [k, x] of Object.entries(ZPS.scores)) if (x.acct === me) delete ZPS.scores[k];
      return send({ data: { ok: true } });
    }
    // 0031: 출조 약속 (the same rules as the SQL; FEATURES.trip=0 plays a server without it)
    if (/^trip_/.test(q.name)) {
      const err = m => send({ error: { code: 'P0001', message: m } });
      if (FEATURES.trip === false) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
      if (!uid) return err('not_signed_in');
      const me = acct(uid), A = q.args || {}, today = lvDay(), addD = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
      const code = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
      const clean = (v, n) => String(v || '').replace(/[<>\r\n\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
      const linky = v => /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|kr|io|me|ly|gg|co|app|link|xyz)(\W|$))/i.test(v) || /\d[\d\s.-]{7,}\d/.test(v);
      const card = c => { const t = TRIPS[c]; if (!t) return null; const who = t.who.slice().sort((x, y) => (y.a === t.host) - (x.a === t.host) || x.at - y.at).slice(0, 60);
        return { code: t.code, host: t.host, day: t.day, place: t.place, lat: t.lat, lon: t.lon, fresh: t.fresh, rg: t.rg, note: t.note, gone: t.gone, today, mine: t.host === me,
          me: (t.who.find(w => w.a === me) || {}).k || null, y: t.who.filter(w => w.k === 'y').length, who: who.map(w => ({ a: w.a, k: w.k })) }; };
      if (q.name === 'trip_new') {
        if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        const day = String(A.p_day || ''); if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < today || day > addD(today, 30)) return send({ data: { err: 'bad_day' } });
        const place = clean(A.p_place, 30), note = clean(A.p_note, 80); if (!place) return send({ data: { err: 'bad_place' } });
        if (linky(place + ' ' + note)) return send({ data: { err: 'no_links' } });
        const mineT = Object.values(TRIPS).filter(t => t.host === me);
        if (mineT.filter(t => Date.now() - t.made < 864e5).length >= 10) return send({ data: { err: 'slow' } });
        if (mineT.filter(t => !t.gone && t.day >= today).length >= 8) return send({ data: { err: 'too_many' } });
        const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = ''; for (let i = 0; i < 7; i++) c += AL[Math.floor(Math.random() * 31)]; } while (TRIPS[c]);
        const geo = A.p_lat != null && A.p_lon != null && Math.abs(A.p_lat) <= 85 && Math.abs(A.p_lon) <= 180;
        TRIPS[c] = { code: c, host: me, day, place, note, lat: geo ? Math.round(A.p_lat * 10) / 10 : null, lon: geo ? Math.round(A.p_lon * 10) / 10 : null, fresh: !!A.p_fresh, rg: /^[A-Z]{2}$/.test(A.p_rg || '') ? A.p_rg : null, gone: false, made: Date.now(), who: [{ a: me, k: 'y', at: Date.now() }] };
        TRIPLOG.push({ name: q.name, args: A });
        return send({ data: card(c) });
      }
      if (q.name === 'trip_get') return send({ data: card(code(A.p_code)) || { err: 'none' } });
      if (q.name === 'trip_answer') {
        const c = code(A.p_code), t = TRIPS[c]; if (!t) return send({ data: { err: 'none' } });
        if (t.gone) return send({ data: { err: 'gone' } }); if (t.day < today) return send({ data: { err: 'past' } });
        if (!['y', 'm', 'n'].includes(A.p_ans)) return err('bad_input');
        if (t.host === me) return send({ data: { err: 'host' } }); if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        const w = t.who.find(x => x.a === me);
        if (A.p_ans === 'y' && !(w && w.k === 'y') && t.who.filter(x => x.k === 'y').length >= 30) return send({ data: { err: 'full' } });
        if (w) { if (w.k !== A.p_ans) { w.k = A.p_ans; w.at = Date.now(); } } else t.who.push({ a: me, k: A.p_ans, at: Date.now() });
        return send({ data: card(c) });
      }
      if (q.name === 'trip_mine') return send({ data: { today, trips: Object.values(TRIPS).filter(t => !t.gone && t.day >= addD(today, -3) && t.who.some(w => w.a === me && w.k !== 'n')).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.made - b.made)).slice(0, 12).map(t => card(t.code)) } });
      if (q.name === 'trip_cancel') { const t = TRIPS[code(A.p_code)]; if (!t || t.host !== me) return send({ data: { err: 'none' } }); t.gone = true; return send({ data: { ok: true } }); }
      return err('bad_input');
    }
    // 0032: 찌릿 듀얼 (the same rules as the SQL; FEATURES.duel=0 plays a server without it)
    if (/^duel_/.test(q.name)) {
      const err = m => send({ error: { code: 'P0001', message: m } });
      if (FEATURES.duel === false) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
      if (!uid) return err('not_signed_in');
      const me = acct(uid), A = q.args || {}, now = Date.now(); DUELLOG.push({ name: q.name, uid: me, args: A });
      const code = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const state = d => d.gone ? 'gone' : !d.guest && d.made < now - 30 * 60e3 ? 'expired' : !d.guest ? 'open' : now < d.start ? 'ready' : now < d.end ? 'on' : 'done';
      const side = (a, s, e) => { const cs = a && s ? LVS.catches.filter(c => c.acct === a && c.at >= s && c.at < e) : []; const b = cs.slice().sort((x, y) => y.score - x.score || x.id - y.id)[0];
        return { s: cs.reduce((t, c) => t + c.score, 0), n: cs.length, best: b ? { sp: b.sp, cm: b.cm, tier: b.tier, big: b.big } : null }; };
      const winOf = (h, g) => h.s > g.s ? 'h' : g.s > h.s ? 'g' : h.n > g.n ? 'h' : g.n > h.n ? 'g' : 'd';
      const nextOf = d => Object.values(DUELS).filter(n => n.of === d.code && !n.gone && !n.guest && n.made > now - 30 * 60e3).sort((a, b) => b.made - a.made)[0] || null;
      const card = c => { const d = DUELS[c]; if (!d) return null; const st = state(d), e = Math.min(d.end || 0, now), h = side(d.host, d.start, e), g = side(d.guest, d.start, e);
        const win = st === 'done' ? winOf(h, g) : null, sd = me === d.host ? 'h' : me === d.guest ? 'g' : null;
        const pay = st !== 'done' || !sd || !h.n || !g.n ? 0 : win === 'd' ? 15 : win === sd ? 30 : 10, nx = nextOf(d);
        const feed = d.start ? LVS.catches.filter(x => (x.acct === d.host || x.acct === d.guest) && x.at >= d.start && x.at < e).sort((a, b) => b.id - a.id).slice(0, 12).map(x => ({ w: x.acct === d.host ? 'h' : 'g', sp: x.sp, cm: x.cm, tier: x.tier, big: x.big, score: x.score, at: x.at })) : [];
        return { code: d.code, host: d.host, guest: d.guest || null, mins: d.mins, state: st, of: d.of || null, now, start: d.start || null, end: d.end || null, made: d.made, me: sd, h, g, win, pay,
          got: ZPS.led.some(x => x.acct === me && x.r === 'prize' && x.ref === 'duel:' + d.code), feed, next: nx ? nx.code : null, nextBy: nx ? nx.host : null }; };
      const running = a => Object.values(DUELS).some(d => (d.host === a || d.guest === a) && d.guest && !d.gone && d.end > now);
      if (q.name === 'duel_new') {
        if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        if (![3, 5, 10].includes(A.p_mins)) return send({ data: { err: 'bad_mins' } });
        if (running(me)) return send({ data: { err: 'busy' } });
        let of = code(A.p_of) || null; const o = of && DUELS[of]; if (!o || !(o.host === me || o.guest === me) || !o.guest || o.end > now) of = null;
        for (const d of Object.values(DUELS)) if (d.host === me && !d.guest && !d.gone) d.gone = true;
        const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = ''; for (let i = 0; i < 6; i++) c += AL[Math.floor(Math.random() * 31)]; } while (DUELS[c]);
        DUELS[c] = { code: c, host: me, guest: null, mins: A.p_mins, of, made: now, start: null, end: null, gone: false };
        return send({ data: card(c) });
      }
      if (q.name === 'duel_get') return send({ data: card(code(A.p_code)) || { err: 'none' } });
      if (q.name === 'duel_join') {
        const c = code(A.p_code), d = DUELS[c]; if (!d) return send({ data: { err: 'none' } });
        if (d.host === me) return send({ data: { err: 'host' } }); if (d.guest === me) return send({ data: card(c) });
        if (d.gone) return send({ data: { err: 'gone' } }); if (d.guest) return send({ data: { err: 'taken' } });
        if (d.made < now - 30 * 60e3) return send({ data: { err: 'expired' } }); if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        if (running(me)) return send({ data: { err: 'busy' } });
        d.guest = me; d.start = now + (FEATURES.duelCd != null ? FEATURES.duelCd : 8000); d.end = d.start + d.mins * 60e3;
        for (const x of Object.values(DUELS)) if (x.host === me && !x.guest && !x.gone) x.gone = true;
        return send({ data: card(c) });
      }
      if (q.name === 'duel_cancel') { const d = DUELS[code(A.p_code)]; if (!d || d.host !== me || d.guest || d.gone) return send({ data: { err: 'none' } }); d.gone = true; return send({ data: { ok: true } }); }
      if (q.name === 'duel_claim') {
        const c = card(code(A.p_code)); if (!c) return send({ data: { err: 'none' } });
        if (!c.me) return send({ data: { err: 'not_yours' } }); if (c.state !== 'done') return send({ data: { err: 'not_done' } }); if (c.got) return send({ data: { err: 'already' } });
        if (c.pay <= 0) return send({ data: { err: 'no_fish' } });
        const day = lvDay(); if (ZPS.led.filter(x => x.acct === me && x.r === 'prize' && /^duel:/.test(x.ref) && new Date(Date.parse(x.at) + 9 * 3600e3).toISOString().slice(0, 10) === day).length >= 3) return send({ data: { err: 'day_cap' } });
        if (!zpAdd(me, c.pay, 'prize', 'duel:' + c.code, c.win === 'd' ? 'duel draw' : c.win === c.me ? 'duel win' : 'duel')) return send({ data: { err: 'already' } });
        return send({ data: { ok: true, pts: c.pay, bal: ZPS.wal[me].bal } });
      }
      if (q.name === 'duel_mine') {
        const rec = { w: 0, l: 0, d: 0 }, list = [];
        for (const d of Object.values(DUELS).filter(d => (d.host === me || d.guest === me) && d.guest && !d.gone && d.end <= now).sort((a, b) => b.end - a.end)) {
          const h = side(d.host, d.start, d.end), g = side(d.guest, d.start, d.end), w = winOf(h, g), sd = d.host === me ? 'h' : 'g';
          rec[w === 'd' ? 'd' : w === sd ? 'w' : 'l']++;
          if (list.length < 8) list.push({ code: d.code, mins: d.mins, end: d.end, me: sd, win: w, opp: sd === 'h' ? d.guest : d.host, my: (sd === 'h' ? h : g).s, their: (sd === 'h' ? g : h).s });
        }
        const lv = Object.values(DUELS).filter(d => (d.host === me || d.guest === me) && !d.gone && ((!d.guest && d.made > now - 30 * 60e3) || (d.guest && d.end > now))).sort((a, b) => (!!b.guest - !!a.guest) || b.made - a.made)[0];
        return send({ data: { rec, list, live: lv ? card(lv.code) : null } });
      }
      return err('bad_input');
    }
    // 0033: 찌릿 난투전 (the same rules as the SQL; FEATURES.brawl=false plays a server without it)
    if (/^brawl_/.test(q.name)) {
      const err = m => send({ error: { code: 'P0001', message: m } });
      if (FEATURES.brawl === false) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
      if (!uid) return err('not_signed_in');
      const me = acct(uid), A = q.args || {}, now = Date.now(); BRAWLLOG.push({ name: q.name, uid: me, args: A });
      const code = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const state = b => b.gone ? 'gone' : !b.start && b.made < now - 30 * 60e3 ? 'expired' : !b.start ? 'open' : now < b.start ? 'ready' : now < b.end ? 'on' : 'done';
      const board = b => { const e = Math.min(b.end || 0, now);
        const t = b.ppl.map(p => { const cs = b.start ? LVS.catches.filter(c => c.acct === p.a && c.at >= b.start && c.at < e) : []; const x = cs.slice().sort((u, v) => v.score - u.score || u.id - v.id)[0];
          return { a: p.a, s: cs.reduce((t, c) => t + c.score, 0), n: cs.length, best: x ? { sp: x.sp, cm: x.cm, tier: x.tier, big: x.big } : null, at: p.at }; });
        t.forEach(p => { p.rank = 1 + t.filter(o => o.s > p.s || (o.s === p.s && o.n > p.n)).length; });
        return t.sort((u, v) => u.rank - v.rank || u.at - v.at); };
      const nextOf = b => Object.values(BRAWLS).filter(n => n.of === b.code && !n.gone && !n.start && n.made > now - 30 * 60e3).sort((x, y) => y.made - x.made)[0] || null;
      const card = c => { const b = BRAWLS[c]; if (!b) return null; const st = state(b), ppl = board(b), mine = ppl.find(p => p.a === me), e = Math.min(b.end || 0, now), nx = nextOf(b);
        const pay = st === 'done' && mine && mine.n > 0 && ppl.filter(p => p.n > 0).length >= 2 ? [0, 40, 25, 15][mine.rank] || 5 : 0;
        const feed = b.start ? LVS.catches.filter(x => b.ppl.some(p => p.a === x.acct) && x.at >= b.start && x.at < e).sort((x, y) => y.id - x.id).slice(0, 12).map(x => ({ a: x.acct, sp: x.sp, cm: x.cm, tier: x.tier, big: x.big, score: x.score, at: x.at })) : [];
        return { code: b.code, host: b.host, mins: b.mins, state: st, of: b.of || null, max: 6, now, start: b.start || null, end: b.end || null, made: b.made, me: !!mine,
          rank: mine && (st === 'on' || st === 'done') ? mine.rank : null, ppl, pay, got: ZPS.led.some(x => x.acct === me && x.r === 'prize' && x.ref === 'brawl:' + b.code), feed,
          next: nx ? nx.code : null, nextBy: nx ? nx.host : null }; };
      const busy = a => Object.values(BRAWLS).some(b => b.ppl.some(p => p.a === a) && !b.gone && b.start && b.end > now);
      const leaveOpen = (a, keep) => { for (const b of Object.values(BRAWLS)) { if (b.start || b.code === keep) continue; if (b.host === a && !b.gone) b.gone = true; else if (b.host !== a) b.ppl = b.ppl.filter(p => p.a !== a); } };
      if (q.name === 'brawl_new') {
        if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        if (![3, 5, 10].includes(A.p_mins)) return send({ data: { err: 'bad_mins' } });
        if (busy(me)) return send({ data: { err: 'busy' } });
        let of = code(A.p_of) || null; const o = of && BRAWLS[of]; if (!o || !o.ppl.some(p => p.a === me) || !o.start || o.end > now) of = null;
        leaveOpen(me, null);
        const AL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = ''; for (let i = 0; i < 6; i++) c += AL[Math.floor(Math.random() * 31)]; } while (BRAWLS[c]);
        BRAWLS[c] = { code: c, host: me, mins: A.p_mins, of, made: now, start: null, end: null, gone: false, ppl: [{ a: me, at: now }] };
        return send({ data: card(c) });
      }
      if (q.name === 'brawl_get') return send({ data: card(code(A.p_code)) || { err: 'none' } });
      if (q.name === 'brawl_join') {
        const c = code(A.p_code), b = BRAWLS[c]; if (!b) return send({ data: { err: 'none' } });
        if (b.ppl.some(p => p.a === me)) return send({ data: card(c) });
        if (b.gone) return send({ data: { err: 'gone' } }); if (b.start) return send({ data: { err: 'started' } });
        if (b.made < now - 30 * 60e3) return send({ data: { err: 'expired' } }); if (b.ppl.length >= 6) return send({ data: { err: 'full' } });
        if (!zpNick(me)) return send({ data: { err: 'no_profile' } }); if (busy(me)) return send({ data: { err: 'busy' } });
        leaveOpen(me, c); b.ppl.push({ a: me, at: now });
        return send({ data: card(c) });
      }
      if (q.name === 'brawl_leave') { const b = BRAWLS[code(A.p_code)]; if (!b || b.host === me || b.start || b.gone || !b.ppl.some(p => p.a === me)) return send({ data: { err: 'none' } }); b.ppl = b.ppl.filter(p => p.a !== me); return send({ data: { ok: true } }); }
      if (q.name === 'brawl_start') {
        const c = code(A.p_code), b = BRAWLS[c]; if (!b) return send({ data: { err: 'none' } });
        if (b.host !== me) return send({ data: { err: 'not_host' } });
        const st = state(b); if (st !== 'open') return send({ data: { err: ['ready', 'on', 'done'].includes(st) ? 'started' : st } });
        b.ppl = b.ppl.filter(p => p.a === me || !busy(p.a));
        if (b.ppl.length < 3) return send({ data: { err: 'few' } });
        b.start = now + (FEATURES.brawlCd != null ? FEATURES.brawlCd : 8000); b.end = b.start + b.mins * 60e3;
        return send({ data: card(c) });
      }
      if (q.name === 'brawl_cancel') { const b = BRAWLS[code(A.p_code)]; if (!b || b.host !== me || b.start || b.gone) return send({ data: { err: 'none' } }); b.gone = true; return send({ data: { ok: true } }); }
      if (q.name === 'brawl_claim') {
        const c = card(code(A.p_code)); if (!c) return send({ data: { err: 'none' } });
        if (!c.me) return send({ data: { err: 'not_yours' } }); if (c.state !== 'done') return send({ data: { err: 'not_done' } }); if (c.got) return send({ data: { err: 'already' } });
        if (c.pay <= 0) return send({ data: { err: 'no_fish' } });
        const day = lvDay(); if (ZPS.led.filter(x => x.acct === me && x.r === 'prize' && /^brawl:/.test(x.ref) && new Date(Date.parse(x.at) + 9 * 3600e3).toISOString().slice(0, 10) === day).length >= 3) return send({ data: { err: 'day_cap' } });
        if (!zpAdd(me, c.pay, 'prize', 'brawl:' + c.code, 'brawl #' + c.rank)) return send({ data: { err: 'already' } });
        return send({ data: { ok: true, pts: c.pay, rank: c.rank, bal: ZPS.wal[me].bal } });
      }
      if (q.name === 'brawl_mine') {
        const rec = { n: 0, w: 0, p: 0 }, list = [];
        for (const b of Object.values(BRAWLS).filter(b => b.ppl.some(p => p.a === me) && !b.gone && b.start && b.end <= now).sort((x, y) => y.end - x.end)) {
          const ppl = board(b), m = ppl.find(p => p.a === me); rec.n++; if (m.rank === 1) rec.w++; if (m.rank <= 3) rec.p++;
          if (list.length < 8) list.push({ code: b.code, mins: b.mins, end: b.end, rank: m.rank, of: ppl.length, s: m.s, top: ppl[0].a });
        }
        const lv = Object.values(BRAWLS).filter(b => b.ppl.some(p => p.a === me) && !b.gone && ((!b.start && b.made > now - 30 * 60e3) || (b.start && b.end > now))).sort((x, y) => (!!y.start - !!x.start) || y.made - x.made)[0];
        return send({ data: { rec, list, live: lv ? card(lv.code) : null } });
      }
      return err('bad_input');
    }
    if (/^live_/.test(q.name)) {
      const err = m => send({ error: { code: 'P0001', message: m } });
      if (!FEATURES.live) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
      if (!uid) return err('not_signed_in');
      const me = acct(uid), wk = zpWeek(), day = lvDay(), A = q.args || {}, C = LVS.cfg;
      const d = LVS.days[me + day] || (LVS.days[me + day] = { casts: 0, remote: 0, pts: 0, fish: 0 });
      if (q.name === 'live_state') {
        for (const w of new Set(LVS.catches.filter(c => c.wk < wk).map(c => c.wk))) lvAward(w);
        const b = lvBoard(wk), mine = b.find(x => x.a === me), l = lvBoard(zpAddDays(wk, -7));
        return send({ data: { on: true, wk, now: Date.now(), tide: .6, day: { pts: d.pts, cap: C.cap, fish: d.fish, remote: d.remote, remoteMax: C.remote }, bal: (ZPS.wal[me] || { bal: 0 }).bal,
          net: lvNet(me), netMax: C.netMax, mkt: Object.fromEntries(Object.keys(LV_SP).map(id => [id, lvRate(id)])), mktUntil: Date.parse(lvDay() + 'T00:00:00+09:00') + 86400e3,
          dex: Object.entries(LVS.dex[me] || {}).map(([sp, x]) => ({ sp, n: x.n, best: x.best })),
          top: b.slice(0, 10).map(({ a, s, n, sp, cm }) => ({ a, s, n, sp, cm })), n: b.length, me: mine ? { s: mine.s, n: mine.n, r: mine.r, sp: mine.sp, cm: mine.cm } : null,
          last: l.slice(0, 3).map(({ a, s, r, sp, cm }) => ({ a, s, r, sp, cm })),
          feed: LVS.catches.slice(-20).reverse().map(c => ({ id: c.id, a: c.anon ? null : c.acct, sp: c.sp, cm: c.cm, tier: c.tier, big: c.big, on: c.onsite, gx: c.gx, gy: c.gy, at: c.at })) } });
      }
      if (q.name === 'live_schools') {
        if (A.p_x1 < A.p_x0 || A.p_y1 < A.p_y0 || (A.p_x1 - A.p_x0 + 1) * (A.p_y1 - A.p_y0 + 1) > 3000) return err('bad_input');
        const cells = []; for (let x = A.p_x0; x <= A.p_x1; x++) for (let y = A.p_y0; y <= A.p_y1; y++) { const sc = LVS.cfg.school != null ? ((x + y) % 4 === 0 ? LVS.cfg.school : 0) : lvSchool(x, y); if (sc > 0) cells.push([x, y, sc]); }
        return send({ data: { until: (Math.floor(Date.now() / 600e3) + 1) * 600e3, feedAt: false, cells } });
      }
      // 0025: live_cast_wx is the same cast with the area's weather (a known kind nudges the wait; the rest counts as none)
      if (q.name === 'live_cast' || q.name === 'live_cast_wx') {
        const WXM = { clear: 1, cloud: .92, rain: .88, fog: .95, snow: 1.05, wind: 1.1, storm: 1.2 }, wx = q.name === 'live_cast_wx' && WXM[A.p_wx] ? A.p_wx : null, wxm = wx ? WXM[wx] : 1;
        if (LVS.cfg.noWx && q.name === 'live_cast_wx') return send({ error: { code: 'PGRST202', message: 'Could not find the function public.live_cast_wx in the schema cache' } });
        if (!zpNick(me)) return err('no_profile');
        if (!['sea', 'fresh'].includes(A.p_water) || !Number.isInteger(A.p_cx) || !Number.isInteger(A.p_cy)) return err('bad_input');
        const on = !!A.p_onsite; if (!on && d.remote >= C.remote) return send({ data: { err: 'remote_out', left: 0 } });
        let waitx = 1, trophy = 1, winx = 0; const a = T.anglers[me], own = ZPS.owned[me] || [];
        for (const k of ['lure', 'rod', 'reel', 'float']) { const id = a && a.data && a.data[k], P = own.includes(id) && LV_PERK[id]; if (P) { waitx *= P.wait || 1; trophy *= P.trophy || 1; winx += P.win || 0; } }
        const school = lvSchool(A.p_cx, A.p_cy), wait = Math.round((C.waitMin + Math.random() * (C.waitMax - C.waitMin)) * Math.max(waitx, .6) * wxm), win = Math.round(850 + Math.min(winx, .6) * 1000);
        const token = require('crypto').randomUUID();
        LVS.casts[me] = { token, cx: A.p_cx, cy: A.p_cy, water: A.p_water, onsite: on, anon: !!A.p_anon, at: Date.now(), wait, win, school, trophy: Math.min(trophy, 2.6), state: 'wait', wx, call: q.name };
        d.casts++; if (!on) d.remote++;
        return send({ data: { token, wait, win, school, feed: false, tide: .6, wx, wxm, left: C.remote - d.remote } });
      }
      // 0023: today's three missions and the visit streak (the same rules as the SQL; cfg.missions fixes the three, and a
      // visit pays only with cfg.visitPay, so the older wallet checks keep their numbers)
      if (q.name === 'live_daily' || q.name === 'live_mission_claim') {
        if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        const list = lvMissions(me, day), got = k2 => ZPS.led.some(x => x.acct === me && x.r === 'prize' && x.ref === 'mis:' + day + ':' + k2);
        if (q.name === 'live_mission_claim') {
          const k2 = A.p_k; let pts;
          if (k2 === 'all') { if (!list.every(m => got(m.k))) return send({ data: { err: 'not_done' } }); pts = 20; }
          else { const m = list.find(x => x.k === k2); if (!m) return send({ data: { err: 'not_today' } }); if (lvMissionN(me, day, k2) < m.goal) return send({ data: { err: 'not_done' } }); pts = m.pts; }
          if (!zpAdd(me, pts, 'prize', 'mis:' + day + ':' + k2, k2)) return send({ data: { err: 'already' } });
          return send({ data: { ok: true, k: k2, pts, bal: ZPS.wal[me].bal } });
        }
        const v = LVS.streak[me]; let gotP = 0;
        const prev = new Date(Date.parse(day + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
        if (!v || v.last < day) {
          const n = v && v.last === prev ? v.streak + 1 : 1;
          LVS.streak[me] = { last: day, streak: n, best: Math.max(n, v ? v.best : 1), total: (v ? v.total : 0) + 1 };
          const p = n % 7 === 0 ? 30 : 5; if (C.visitPay && zpAdd(me, p, 'prize', 'visit:' + day, String(n))) gotP = p;
        }
        const r = LVS.streak[me];
        return send({ data: { day, visit: { streak: r.streak, best: r.best, total: r.total, got: gotP, next: (r.streak + 1) % 7 === 0 ? 30 : 5, to7: 7 - (r.streak % 7) },
          missions: list.map(m => Object.assign({}, m, { n: Math.min(m.goal, lvMissionN(me, day, m.k)), got: got(m.k) })), all: 20, allGot: got('all'),
          until: Date.parse(day + 'T00:00:00+09:00') + 864e5, bal: (ZPS.wal[me] || { bal: 0 }).bal } });
      }
      // 0027: the legendary monster raid (the same rules as the SQL; cfg via /__sb/live_cfg {raid: {...}})
      if (q.name === 'live_raid' || q.name === 'live_raid_hit') {
        const R = lvRaid(), rc = R.cfg, now = Date.now(), slotMs = rc.every * 60e3;
        const nowR = () => {
          const st = Math.floor(now / slotMs) * slotMs; if (!rc.dur || now >= st + rc.dur * 60e3) return null;
          const id = st / 1000, slot = Math.floor(now / slotMs), sp = ['kue', 'ishidai', 'gt', 'tarpon', 'ishigakidai', 'hiramasa'][((slot * 5 + 1) % 6 + 6) % 6];
          const spots = [['jeju', 33.2, 126.55], ['dokdo', 37.24, 131.87], ['busan', 35.05, 129.15], ['yeosu', 34.62, 127.8], ['ulleung', 37.5, 130.85], ['taean', 36.72, 126.05], ['okinawa', 26.4, 127.7], ['tokyo', 35.3, 139.8], ['hongkong', 22.2, 114.25], ['hawaii', 21.25, -157.85], ['sydney', -33.85, 151.3], ['florida', 24.55, -81.8]][((slot * 7 + 3) % 12 + 12) % 12];
          return R.list[id] || (R.list[id] = { id, sp: rc.sp || sp, spot: spots[0], lat: spots[1], lon: spots[2], hp: rc.base, max: rc.base, starts: st, ends: st + rc.dur * 60e3, beaten: null, mvp: null });
        };
        const nick = a => (a && T.anglers[a] && T.anglers[a].data && T.anglers[a].data.nick) || null;
        const js = r => {
          const hs = Object.entries(R.hits[r.id] || {}).map(([a, h]) => Object.assign({ a }, h)).sort((x, y) => y.d - x.d || x.f - y.f), mi = hs.findIndex(h => h.a === me);
          const led = ZPS.led.find(x => x.acct === me && x.r === 'prize' && x.ref === 'raid:' + r.id);
          return { id: r.id, sp: r.sp, spot: r.spot, lat: r.lat, lon: r.lon, hp: Math.max(0, r.hp), max: r.max, starts: r.starts, ends: r.ends, beaten: r.beaten, mvp: r.mvp, mvpNick: nick(r.mvp), n: hs.length,
            top: hs.slice(0, 5).map(h => ({ a: h.a, nick: nick(h.a), d: h.d })), me: mi >= 0 ? { d: hs[mi].d, hits: hs[mi].hits, crits: hs[mi].c, rk: mi + 1 } : null, pts: led ? led.d : null };
        };
        if (q.name === 'live_raid') {
          const r = nowR(), last = Object.values(R.list).filter(x => x.ends <= now || x.beaten).sort((a, b) => b.id - a.id)[0];
          return send({ data: { now, next: (Math.floor(now / slotMs) + 1) * slotMs, every: rc.every, dur: rc.dur, raid: r ? js(r) : null, last: last && (!r || last.id !== r.id) ? js(last) : null } });
        }
        if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
        nowR(); const r = R.list[A.p_id];
        if (!r) return send({ data: { err: 'no_raid' } });
        if (r.beaten) return send({ data: { err: 'beaten', raid: js(r) } });
        if (now < r.starts || now >= r.ends) return send({ data: { err: 'over', raid: js(r) } });
        const hm = R.hits[r.id] || (R.hits[r.id] = {});
        let h = hm[me];
        if (!h) { if (Object.keys(hm).length) { r.hp += rc.add; r.max += rc.add; } h = hm[me] = { d: 0, hits: 0, c: 0, f: now, at: 0 }; }
        else if (now - h.at < rc.gap) return send({ data: { err: 'fast' } });
        const qq = Math.max(0, Math.min(1, +A.p_q || 0)), crit = qq >= .85;
        let dmg = 6 + Math.round(qq * 12) + Math.floor(Math.random() * 5); if (crit) dmg *= 2;
        // 0029 합동 챔질: others who struck in the last 1.6 s add 25% each (up to four)
        const combo = Math.min(4, Object.entries(hm).filter(([a, x]) => a !== me && x.hits > 0 && now - x.at <= 1600).length) + 1;
        let bonus = combo > 1 && !rc.noCombo ? Math.round(dmg * .25 * (combo - 1)) : 0;
        dmg = Math.min(dmg + bonus, Math.max(0, r.hp)); bonus = Math.min(bonus, dmg);
        h.d += dmg; h.hits++; h.c += crit ? 1 : 0; h.at = now; r.hp -= dmg;
        if (r.hp <= 0) {
          r.hp = 0; r.beaten = now; const hs = Object.entries(hm).filter(([, x]) => x.d > 0).sort((x, y) => y[1].d - x[1].d || x[1].f - y[1].f); r.mvp = hs[0] && hs[0][0];
          const tot = hs.reduce((n, [, x]) => n + x.d, 0) || 1;
          for (const [a, x] of hs) zpAdd(a, 30 + Math.round(120 * x.d / tot) + (a === r.mvp ? 50 : 0), 'prize', 'raid:' + r.id, a === r.mvp ? 'raid mvp' : 'raid');
          if (r.mvp) { const dx = LVS.dex[r.mvp] || (LVS.dex[r.mvp] = {}); dx[r.sp] = dx[r.sp] || { n: 0, best: 0 }; dx[r.sp].n++; dx[r.sp].best = Math.max(dx[r.sp].best, 130); }
        }
        return send({ data: { ok: true, dmg, crit, ...(rc.noCombo ? {} : { combo, bonus }), hp: Math.max(0, r.hp), max: r.max, beaten: !!r.beaten, raid: r.beaten ? js(r) : null, me: { d: h.d, hits: h.hits } } });
      }
      // 0030: 바다 땅따먹기 (cfg.noTurf plays a server without it)
      if (q.name === 'live_turf' || q.name === 'live_turf_me' || q.name === 'live_turf_claim') {
        if (C.noTurf) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
        const last = zpAddDays(wk, -7), lastN = lvTurf(last).cells.filter(c => c.a === me).length;
        if (q.name === 'live_turf_claim') {
          if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
          if (!lastN) return send({ data: { err: 'none' } });
          const pts = Math.min(100, lastN * 10); if (!zpAdd(me, pts, 'prize', 'turf:' + last, lastN + ' seas')) return send({ data: { err: 'already' } });
          return send({ data: { ok: true, n: lastN, pts, bal: ZPS.wal[me].bal } });
        }
        const TF = lvTurf(wk), TT = lvTeamTurf(wk, TF.P), now = Date.now();
        if (q.name === 'live_turf') {
          if ([A.p_x0, A.p_y0, A.p_x1, A.p_y1].some(v => !Number.isInteger(v)) || A.p_x1 < A.p_x0 || A.p_y1 < A.p_y0 || (A.p_x1 - A.p_x0 + 1) * (A.p_y1 - A.p_y0 + 1) > 4000) return err('bad_input');
          const inb = (x, y) => x >= A.p_x0 && x <= A.p_x1 && y >= A.p_y0 && y <= A.p_y1, teams = {};
          const cells = TF.cells.filter(c => inb(c.x, c.y)).map(c => { const tt = TT[c.x + ',' + c.y]; if (tt) teams[tt.t] = lvTeamCard(tt.t); return { x: c.x, y: c.y, a: c.anon && c.a !== me ? null : c.a, p: c.p, me: c.a === me, mp: (c.m[me] || {}).p || 0, c: c.c, t: tt ? tt.t : null, tp: tt ? tt.tp : null }; });
          return send({ data: { wk, ends: lvTurfEnds(), now, cells, teams } });
        }
        const lordsBy = {}; for (const c of TF.cells) { const l = lordsBy[c.a] || (lordsBy[c.a] = { a: c.a, n: 0, p: 0, anon: false }); l.n++; l.p += c.p; l.anon = l.anon || c.anon; }
        const lords = Object.values(lordsBy).sort((a, b) => b.n - a.n || b.p - a.p); lords.forEach((l, i) => { l.rk = i && lords[i - 1].n === l.n && lords[i - 1].p === l.p ? lords[i - 1].rk : i + 1; });
        const clubsBy = {}; for (const tt of Object.values(TT)) { const c = clubsBy[tt.t] || (clubsBy[tt.t] = { t: tt.t, n: 0, p: 0 }); c.n++; c.p += tt.tp; }
        const clubs = Object.values(clubsBy).sort((a, b) => b.n - a.n || b.p - a.p); clubs.forEach((c, i) => { c.rk = i && clubs[i - 1].n === c.n && clubs[i - 1].p === c.p ? clubs[i - 1].rk : i + 1; });
        const myTid = lvTeams()[me], mineL = lordsBy[me], club = c => Object.assign(lvTeamCard(c.t), { n: c.n, p: c.p, rk: c.rk });
        const anonAt = (g, a) => !!(((TF.P[g.x + ',' + g.y] || {})[a] || {}).anon);
        return send({ data: { wk, ends: lvTurfEnds(), now, n: mineL ? mineL.n : 0, rk: mineL ? mineL.rk : null, lords_n: lords.length,
          cells: TF.cells.filter(c => c.a === me).sort((a, b) => b.p - a.p).slice(0, 60).map(c => [c.x, c.y, c.p]),
          lords: lords.slice(0, 10).map(l => ({ a: l.anon && l.a !== me ? null : l.a, n: l.n, p: l.p, rk: l.rk })),
          clubs: clubs.slice(0, 10).map(club), team: myTid ? (clubsBy[myTid] ? club(clubsBy[myTid]) : Object.assign(lvTeamCard(myTid), { n: 0, p: 0, rk: null })) : null, clubs_n: clubs.length,
          log: TF.log.filter(g => g.won === me || g.lost === me).reverse().slice(0, 20).map(g => ({ id: g.id, x: g.x, y: g.y, k: g.won === me ? 'won' : 'lost', who: g.won === me ? (g.lost && !anonAt(g, g.lost) ? g.lost : null) : (anonAt(g, g.won) ? null : g.won), at: g.at })),
          last: { wk: last, n: lastN, pts: Math.min(100, lastN * 10), got: ZPS.led.some(x => x.acct === me && x.r === 'prize' && x.ref === 'turf:' + last) }, bal: (ZPS.wal[me] || { bal: 0 }).bal } });
      }
      // 0028: my raid record and the raid titles (the same counting as the SQL; cfg.noRaidRec plays a server without it)
      if (q.name === 'live_raid_record' || q.name === 'live_raid_title_claim') {
        if (C.noRaidRec) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
        const R = lvRaid(), MON = ['kue', 'ishidai', 'gt', 'tarpon', 'ishigakidai', 'hiramasa'];
        const TT = [['raid_hunter', 'won', 1, 30], ['raid_mvp', 'mvp', 1, 80], ['raid_veteran', 'won', 10, 120], ['raid_all', 'all', 6, 200]];
        const mine = Object.values(R.list).map(r => { const hm = R.hits[r.id] || {}, h = hm[me]; if (!h || !(h.d > 0)) return null; const hs = Object.entries(hm).sort((x, y) => y[1].d - x[1].d || x[1].f - y[1].f); return { r, h, n: hs.length, rk: hs.findIndex(([a]) => a === me) + 1 }; }).filter(Boolean).sort((a, b) => b.r.id - a.r.id);
        const won = mine.filter(x => x.r.beaten), dex = {}; won.forEach(x => { dex[x.r.sp] = (dex[x.r.sp] || 0) + 1; });
        const st = { joined: mine.length, won: won.length, mvp: mine.filter(x => x.r.mvp === me).length, dmg: mine.reduce((n, x) => n + x.h.d, 0), hits: mine.reduce((n, x) => n + x.h.hits, 0), crits: mine.reduce((n, x) => n + x.h.c, 0), dex };
        const b = mine.slice().sort((x, y) => y.h.d - x.h.d || y.r.id - x.r.id)[0];
        st.best = b ? { id: b.r.id, sp: b.r.sp, d: b.h.d, rk: b.rk } : null;
        const nOf = m => m === 'won' ? st.won : m === 'mvp' ? st.mvp : Object.keys(dex).filter(k => MON.includes(k)).length;
        const got = k2 => ZPS.led.some(x => x.acct === me && x.r === 'prize' && x.ref === 'set:' + k2);
        LVS.titles = LVS.titles || {};
        if (q.name === 'live_raid_title_claim') {
          if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
          const x = TT.find(y => y[0] === A.p_k); if (!x) return send({ data: { err: 'no_title' } });
          if (nOf(x[1]) < x[2]) return send({ data: { err: 'not_done' } });
          if (!zpAdd(me, x[3], 'prize', 'set:' + x[0], x[0])) return send({ data: { err: 'already' } });
          if (!LVS.titles[me]) LVS.titles[me] = x[0];
          return send({ data: { ok: true, k: x[0], pts: x[3], title: LVS.titles[me], bal: ZPS.wal[me].bal } });
        }
        st.list = mine.slice(0, 12).map(x => { const led = ZPS.led.find(l => l.acct === me && l.r === 'prize' && l.ref === 'raid:' + x.r.id); return { id: x.r.id, sp: x.r.sp, spot: x.r.spot, won: !!x.r.beaten, mvp: x.r.mvp === me, d: x.h.d, rk: x.rk, n: x.n, at: x.r.beaten || x.r.ends, pts: led ? led.d : null }; });
        st.monsters = MON; st.titles = TT.map(([k2, m, goal, pts]) => ({ k: k2, metric: m, goal, pts, n: Math.min(nOf(m), goal), got: got(k2) })); st.title = LVS.titles[me] || null;
        return send({ data: st });
      }
      // 0026: fish-book sets and titles (the same lists and rules as the SQL; cfg.noSets plays a server without them)
      if (/^live_(sets|set_claim|title_set|titles)$/.test(q.name)) {
        if (C.noSets) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
        const SETS = [['rock', ['kurodai', 'mejina', 'ishidai'], 3, null, null, 80], ['west', ['kurosoi', 'hirame', 'suzuki', 'iidako', 'kouika', 'mahaze'], 5, null, null, 60],
          ['ink', ['iidako', 'madako', 'mizudako', 'aoriika', 'kensakiika', 'kouika'], 4, null, null, 60], ['spiky', ['kasago', 'onioko', 'minokasago', 'haokoze', 'akaei', 'gonzui', 'aigo', 'kusafugu', 'torafugu'], 4, null, null, 50],
          ['fresh', ['funa', 'koi', 'bass', 'kerguigyo', 'namazu', 'gigi', 'raigyo'], 5, null, null, 60], ['tropic', ['gt', 'bonefish', 'barracuda', 'lionfish', 'barramundi', 'snook', 'tarpon'], 3, null, null, 100],
          ['rivers', ['pike', 'walleye', 'muskie', 'wels', 'peacockbass', 'arapaima', 'taimen', 'murraycod'], 3, null, null, 100], ['legend', ['ishidai', 'ishigakidai', 'kue', 'gt', 'tarpon', 'taimen', 'muskie', 'arapaima'], 3, null, null, 200],
          ['spring', ['makogarei', 'mebaru', 'iidako', 'kouika', 'madai', 'sayori', 'kurodai', 'funa'], 4, 3, 5, 50], ['summer', ['ishidai', 'kensakiika', 'isaki', 'shirogisu', 'minokasago', 'ayu', 'miuy', 'namazu'], 4, 6, 8, 50],
          ['autumn', ['kurodai', 'tachiuo', 'saba', 'maaji', 'konoshiro', 'mahaze', 'aoriika', 'sawara'], 4, 9, 11, 50], ['winter', ['mebaru', 'usumebaru', 'hokke', 'magarei', 'nishin', 'wakasagi', 'mizudako', 'kurosoi'], 4, 12, 2, 50]];
        const kmo = ms => +new Date(ms + 9 * 3600e3).toISOString().slice(5, 7);
        const inS = (m0, m1, m) => m0 <= m1 ? m >= m0 && m <= m1 : m >= m0 || m <= m1;
        const have = ([, sps, , m0, m1]) => [...new Set(m0 == null ? Object.keys(LVS.dex[me] || {}).filter(x => sps.includes(x)) : LVS.catches.filter(c => c.acct === me && sps.includes(c.sp) && inS(m0, m1, kmo(c.at))).map(c => c.sp))].sort();
        const got = k2 => ZPS.led.some(x => x.acct === me && x.r === 'prize' && x.ref === 'set:' + k2);
        LVS.titles = LVS.titles || {};
        if (q.name === 'live_sets') return send({ data: { sets: SETS.map(x => { const h = have(x); return { k: x[0], sps: x[1], need: x[2], m0: x[3], m1: x[4], pts: x[5], have: h, n: Math.min(h.length, x[2]), got: got(x[0]) }; }), title: LVS.titles[me] || null, mo: kmo(Date.now()) } });
        if (q.name === 'live_set_claim') {
          if (!zpNick(me)) return send({ data: { err: 'no_profile' } });
          const x = SETS.find(y => y[0] === A.p_k); if (!x) return send({ data: { err: 'no_set' } });
          if (have(x).length < x[2]) return send({ data: { err: 'not_done' } });
          if (!zpAdd(me, x[5], 'prize', 'set:' + x[0], x[0])) return send({ data: { err: 'already' } });
          if (!LVS.titles[me]) LVS.titles[me] = x[0];
          return send({ data: { ok: true, k: x[0], pts: x[5], title: LVS.titles[me], bal: ZPS.wal[me].bal } });
        }
        if (q.name === 'live_title_set') {
          if (!A.p_k) { delete LVS.titles[me]; return send({ data: { ok: true, title: null } }); }
          if (!got(A.p_k)) return send({ data: { err: 'not_yours' } });
          LVS.titles[me] = A.p_k; return send({ data: { ok: true, title: A.p_k } });
        }
        return send({ data: Object.fromEntries([].concat(A.p_accts || []).slice(0, 50).filter(a => LVS.titles[a]).map(a => [a, LVS.titles[a]])) });
      }
      const k = LVS.casts[me];
      if (q.name === 'live_strike') {
        if (!k || k.token !== A.p_token || k.state !== 'wait') return send({ data: { err: 'no_cast' } });
        const ms = Date.now() - k.at;
        if (ms < k.wait - 150) { k.state = 'done'; return send({ data: { err: 'early' } }); }
        if (ms > k.wait + k.win + 2500) { k.state = 'done'; return send({ data: { err: 'late' } }); }
        const m = (1 + .5 * k.school) * (k.onsite ? 1.25 : 1), w = [55, 27, 12 * m, 5 * m * (k.onsite ? 1 : .5), k.onsite ? m : 0]; let r = Math.random() * w.reduce((x, y) => x + y, 0), tier = 1;
        for (let i = 0; i < 5; i++) { tier = i + 1; r -= w[i]; if (r < 0) break; }
        if (C.tier) tier = k.onsite ? C.tier : Math.min(C.tier, 4);
        Object.assign(k, { state: 'hooked', hookAt: Date.now(), tier, u: C.u != null ? C.u : Math.random(), v: Math.random(), big: C.big != null ? C.big : Math.random() < Math.min(.3, .04 * k.trophy * (1 + .25 * k.school)), seed: Math.floor(Math.random() * 2147483647) });
        return send({ data: { tier: k.tier, u: k.u, v: k.v, big: k.big, seed: k.seed } });
      }
      if (q.name === 'live_land') {
        if (!k || k.token !== A.p_token || k.state !== 'hooked') return send({ data: { err: 'no_cast' } });
        k.state = 'done'; if (!A.p_ok) return send({ data: { lost: true } });
        if (Date.now() - k.hookAt < C.fightMin) return send({ data: { err: 'too_fast' } });
        const sp = LV_SP[A.p_sp];
        if (!sp || sp.tier > k.tier || (k.water === 'sea' && !(['S', 'B'].includes(sp.w) && ['shore', 'coast', 'brack', 'shelf'].includes(sp.z))) || (k.water === 'fresh' && !['F', 'B'].includes(sp.w))) return send({ data: { err: 'bad_species' } });
        const cm = lvCm(sp, k.u, k.v, k.big), score = Math.round(100 * cm / sp.X * [1, 1.3, 1.7, 2.3, 3][sp.tier - 1]);
        let pts = [1, 3, 6, 12, 30][sp.tier - 1]; if (k.big) pts = Math.ceil(pts * 1.5); if (!k.onsite) pts = Math.max(1, Math.ceil(pts * .5));
        const keep = lvNet(me).length < C.netMax, dx = LVS.dex[me] || (LVS.dex[me] = {}), old = dx[A.p_sp], first = !old, best = !!old && cm > old.best, bonus = first ? 10 : 0;
        dx[A.p_sp] = { n: (old ? old.n : 0) + 1, best: Math.max(old ? old.best : 0, cm) };
        const row = { id: ++LVS.seq, acct: me, sp: A.p_sp, cm, tier: sp.tier, big: k.big, score, pts: bonus, onsite: k.onsite, anon: k.anon, gx: Math.floor(k.cx / 8), gy: Math.floor(k.cy / 10), wk, at: Date.now(), val: pts, soldAt: keep ? null : Date.now(), soldFor: keep ? null : 0 };
        LVS.catches.push(row); d.fish++; lvEarn(me, bonus, 'day:' + day);
        const mine = lvBoard(wk).find(x => x.a === me);
        return send({ data: { id: row.id, sp: A.p_sp, cm, tier: sp.tier, big: k.big, score, pts: bonus, first, best, capped: false, onsite: k.onsite, val: pts, rate: lvRate(A.p_sp), price: lvPrice(pts, lvRate(A.p_sp)), kept: keep, net: lvNet(me).length, netMax: C.netMax, day: { pts: d.pts, cap: C.cap, fish: d.fish }, wk: { s: mine ? mine.s : 0, r: mine ? mine.r : null }, bal: (ZPS.wal[me] || { bal: 0 }).bal } });
      }
      if (q.name === 'live_sell') {
        const ids = A.p_ids == null ? null : [].concat(A.p_ids).map(Number), rel = !!A.p_release;
        const list = LVS.catches.filter(c => c.acct === me && c.val != null && c.soldAt == null && (!ids || ids.includes(c.id))).map(c => ({ c, p: lvPrice(c.val, lvRate(c.sp)) })).sort((x, y) => y.p - x.p || x.c.id - y.c.id);
        let left = Math.max(0, C.cap - d.pts), sum = 0, n = 0, over = 0; const sold = [];
        for (const { c, p } of list) {
          if (rel) { c.soldAt = Date.now(); c.soldFor = 0; n++; }
          else if (p <= left) { c.soldAt = Date.now(); c.soldFor = p; left -= p; sum += p; n++; sold.push({ id: c.id, sp: c.sp, cm: c.cm, p }); }
          else over++;
        }
        if (sum > 0) { d.pts += sum; lvEarn(me, sum, 'day:' + day); }
        return send({ data: { n, sum, over, sold, released: rel, day: { pts: d.pts, cap: C.cap }, net: lvNet(me), netMax: C.netMax, bal: (ZPS.wal[me] || { bal: 0 }).bal } });
      }
      if (q.name === 'live_void') { if (!isAdmin(uid)) return err('not_allowed'); LVS.void[A.p_wk + acct(A.p_acct)] = A.p_void !== false; return send({ data: true }); }
      return err('no_function');
    }
    if (/^(zp_|rx_)/.test(q.name)) {
      const err = m => send({ error: { code: 'P0001', message: m } });
      if (!FEATURES.zp) return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
      if (!uid) return err('not_signed_in');
      const me = acct(uid), wk = zpWeek(), A = q.args || {};
      if (q.name === 'zp_state') {
        for (const w of new Set(Object.values(ZPS.scores).filter(x => x.game === 'rx' && x.wk < wk && x.wk >= zpAddDays(wk, -35)).map(x => x.wk))) zpAward('rx', w);
        const w = ZPS.wal[me] || { bal: 0, earned: 0 }, b = zpBoard('rx', wk), l = zpBoard('rx', zpAddDays(wk, -7)), mine = b.find(x => x.a === me);
        return send({ data: { wk, bal: w.bal, earned: w.earned, owned: ZPS.owned[me] || [], items: ZPS.items.map(([id, price]) => ({ id, price })),
          rx: { top: b.slice(0, 10).map(({ a, s, b: bb }) => ({ a, s, b: bb })), n: b.length, me: mine ? { s: mine.s, b: mine.b, r: mine.r } : null, last: l.slice(0, 3).map(({ a, s, b: bb, r }) => ({ a, s, b: bb, r })), lastn: l.length },
          led: ZPS.led.filter(x => x.acct === me).sort((x, y) => y.id - x.id).slice(0, 30).map(({ id, d, r, ref, n, at }) => ({ id, d, r, ref, n, at })) } });
      }
      if (q.name === 'rx_begin') {
        if (!zpNick(me)) return err('no_profile');
        if (!tryOk('rxb:' + me, 60, 3600e3)) return err('slow_down');
        const token = require('crypto').randomUUID(); ZPS.runs[me] = { token, at: Date.now(), used: false }; return send({ data: token });
      }
      if (q.name === 'rx_submit') {
        const r = ZPS.runs[me];
        if (!r || r.token !== A.p_token || r.used || Date.now() - r.at > 15 * 60e3) return send({ data: { err: 'bad_run' } });
        r.used = true; const ts = A.p_times;
        if (!Array.isArray(ts) || ts.length !== 5 || ts.some(x => !Number.isInteger(x) || x < 100 || x > 1500)) return send({ data: { err: 'bad_run' } });
        const sum = ts.reduce((a, b) => a + b, 0), avg = Math.round(sum / 5), ok = ts.filter(x => x < 1500), best = ok.length ? Math.min(...ok) : null;
        if (avg < 140 || Date.now() - r.at < 5 * 1500 + 4 * 1000 + sum - 1500) return send({ data: { err: 'too_fast' } });
        const k = 'rx|' + wk + '|' + me, old = ZPS.scores[k]; let rec = false;
        if (!old) { ZPS.scores[k] = { game: 'rx', wk, acct: me, score: avg, best, void: false, at: Date.now() }; rec = true; }
        else if (avg < old.score) { Object.assign(old, { score: avg, best, at: Date.now() }); rec = true; }
        const mine = zpBoard('rx', wk).find(x => x.a === me);
        return send({ data: { avg, best, rec, r: mine ? mine.r : null, n: mine ? mine.n : null, wk } });
      }
      if (q.name === 'zp_buy') {
        if (!zpNick(me)) return err('no_profile');
        const it = ZPS.items.find(x => x[0] === A.p_item); if (!it || it[1] == null) return err('no_item');
        const own = ZPS.owned[me] || (ZPS.owned[me] = []); if (own.includes(A.p_item)) return err('owned');
        const w = ZPS.wal[me] || (ZPS.wal[me] = { bal: 0, earned: 0 }); if (w.bal < it[1]) return err('not_enough');
        if (it[1] > 0) zpAdd(me, -it[1], 'buy', A.p_item, ''); own.push(A.p_item);
        return send({ data: { item: A.p_item, bal: w.bal } });
      }
      if (q.name === 'zp_grant') {
        if (!isAdmin(uid)) return err('not_admin');
        const to = acct(A.p_acct); if (!to || !T.anglers[to]) return err('no_account');
        let d = Math.round(+A.p_delta || 0); if (!d || Math.abs(d) > 100000) return err('bad_amount');
        const w = ZPS.wal[to] || (ZPS.wal[to] = { bal: 0, earned: 0 }); if (d < 0) d = Math.max(d, -w.bal);
        if (d) zpAdd(to, d, 'grant', require('crypto').randomUUID(), String(A.p_note || '').slice(0, 80));
        return send({ data: w.bal });
      }
      if (q.name === 'zp_void') {
        if (!isAdmin(uid)) return err('not_admin');
        const x = ZPS.scores[A.p_game + '|' + A.p_wk + '|' + acct(A.p_acct)]; if (!x) return send({ data: false });
        x.void = A.p_void !== false; return send({ data: true });
      }
    }
    if (q.name === 'push_subscribe') {
      if (!uid) return send({ error: { message: 'not_signed_in' } });
      if (!/^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com)\//.test(q.args.p_endpoint || '')) return send({ error: { message: 'bad_endpoint' } });
      PUSH[q.args.p_endpoint] = { acct: acct(uid), p256dh: q.args.p_p256dh, auth: q.args.p_auth, lang: q.args.p_lang, off: false }; return send({ data: true });
    }
    if (q.name === 'push_unsubscribe') { const x = PUSH[q.args.p_endpoint]; if (x && acct(x.acct) === acct(uid)) { x.off = true; return send({ data: true }); } return send({ data: false }); }
    if (q.name === 'push_prefs') { if (!uid) return send({ error: { message: 'permission denied for function push_prefs' } }); const p = PUSHPREFS[acct(uid)] || {}; return send({ data: { market: p.market !== false, tide: p.tide !== false, rank: p.rank !== false } }); }
    if (q.name === 'push_prefs_set') { if (!uid) return send({ error: { message: 'not_signed_in' } }); PUSHPREFS[acct(uid)] = { market: !!q.args.p_market, tide: !!q.args.p_tide, rank: !!q.args.p_rank }; return send({ data: PUSHPREFS[acct(uid)] }); }
    if (q.name === 'push_is_on') { const x = PUSH[q.args.p_endpoint]; return send({ data: !!(x && !x.off && acct(x.acct) === acct(uid)) }); }
    if (q.name === 'admin_logins') {
      if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } });
      return send({ data: Object.entries(logins).map(([name, l]) => ({ acct: acct(l.owner), name, created_at: new Date().toISOString() })) });
    }
    if (q.name === 'admin_link_code') {
      if (!isAdmin(uid)) return send({ error: { message: 'not_admin' } });
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 8; i++) c += A[Math.floor(Math.random() * 32)];
      codes[c] = { owner: acct(q.args.p_acct), exp: Date.now() + 1800000 }; return send({ data: c });
    }
    return send({ error: { code: 'PGRST202', message: 'Could not find the function public.' + q.name + ' in the schema cache' } });
  }
  if (u.pathname === '/__fn/news') {
    const now = new Date().toISOString();
    const items = [['ko', '부산 앞바다서 1.2m 부시리 낚아… 역대급 손맛', '바다신문'], ['ko', '제주 갯바위서 초대형 돌돔 잡혀 화제', '제주일보'], ['ko', '낚싯배서 희귀 어종 포획, 학계 관심', '해양뉴스'], ['en', 'Angler lands record 300-pound bluefin tuna', 'Fishing Times'], ['en', 'Giant catfish caught in river breaks state record', 'Outdoor News'], ['ja', '巨大マダイ釣り上げ 記録級の大物', '釣り新聞']];
    items.forEach(([lang, title, source], i) => { const id = 'n' + i; T.news[id] = { id, lang, title, link: 'https://example.com/n' + i, source, pub: new Date(Date.now() - i * 3600e3).toISOString(), score: 40 - i, fetched_at: now }; push('news', 'INSERT', T.news[id]); });
    return send({ ok: true, added: items.length });
  }
  if (u.pathname === '/__fn/push') { const q = await body(req); PUSHLOG.push(Object.assign({ auth: req.headers['x-auth'] || '' }, q)); return send(q.op === 'key' ? { key: 'B' + 'K'.repeat(86) } : { sent: 0 }); }
  if (u.pathname === '/__fn/review') {
    let n = 0; const v = T.admin_docs.verdicts || (T.admin_docs.verdicts = { id: 'verdicts', data: {} }); const touched = new Set();
    for (const [id, a] of Object.entries(T.anglers)) for (const c of (a.data.catches || [])) {
      if (c.st !== 'review' || (v.data[id] && v.data[id][c.id])) continue;
      const hasPhoto = Object.values(T.photos).some(p => p.angler === id && p.cid === c.id);
      const verdict = !hasPhoto ? 'no' : c.sp === 'saba' ? 'no' : 'hold';
      const why = !hasPhoto ? 'no_photo|' : verdict === 'no' ? 'species|Chub mackerel?' : 'unclear|사진이 흐려요';
      v.data[id] = Object.assign({}, v.data[id], { [c.id]: verdict });
      const rv = T.reviews[id] || (T.reviews[id] = { id, data: {} }); rv.data = Object.assign({}, rv.data, { [c.id]: { v: verdict, why, m: 'fake', at: Date.now() } }); touched.add(id); n++;
    }
    if (n) { push('admin_docs', 'UPDATE', v, { id: 'verdicts' }); for (const id of touched) push('reviews', 'UPDATE', T.reviews[id], { id }); }
    return send({ ok: true, decided: n });
  }
  if (u.pathname === '/__sb/changes') {
    const since = +u.searchParams.get('since') || 0, who = u.searchParams.get('uid') || null;
    return send({ ver, events: events.filter(e => e.ver > since && (e.eventType === 'DELETE' || !['points', 'reviews', 'dm', 'chat'].includes(e.table) || visible(e.table, e.new, who))) });
  }
  if (u.pathname === '/__sb/zp_seed') { const q = await body(req); const wk = q.wk || zpAddDays(zpWeek(), q.weeksAgo ? -7 * q.weeksAgo : 0); for (const r of q.rows || []) ZPS.scores['rx|' + wk + '|' + r.acct] = { game: 'rx', wk, acct: r.acct, score: r.score, best: r.best == null ? null : r.best, void: !!r.void, at: Date.now() - 864e5 * 9 + (r.order || 0) }; return send({ ok: true, wk }); }
  if (u.pathname === '/__sb/live_seed') { const q = await body(req); const wk = zpAddDays(zpWeek(), q.weeksAgo ? -7 * q.weeksAgo : 0); for (const r of q.rows || []) LVS.catches.push({ id: ++LVS.seq, acct: r.acct, sp: r.sp || 'kurodai', cm: r.cm || 40, tier: 4, big: false, score: r.score, pts: 12, onsite: true, anon: !!r.anon, gx: r.gx != null ? r.gx : 1, gy: r.gy != null ? r.gy : 1, wk, at: r.now ? Date.now() : Date.now() - 864e5 * 8 }); return send({ ok: true, wk }); }
  if (u.pathname === '/__sb/live_dex') { const q = await body(req); const dx = LVS.dex[q.acct] || (LVS.dex[q.acct] = {}); for (const sp of q.sps || []) dx[sp] = { n: 1, best: 30 }; return send({ ok: true }); }
  if (u.pathname === '/__sb/live_cfg') { const q = await body(req); Object.assign(LVS.cfg, q.cfg || {}); if (q.raid) Object.assign(lvRaid().cfg, q.raid); if (q.raidReset) { lvRaid().list = {}; lvRaid().hits = {}; } if (q.raidHp != null) { for (const r of Object.values(lvRaid().list)) if (!r.beaten) r.hp = Math.min(r.hp, q.raidHp); } if (q.weeksBack) for (const c of LVS.catches) c.wk = zpAddDays(c.wk, -7 * q.weeksBack); if (q.reset) { LVS.casts = {}; LVS.days = {}; LVS.catches = []; LVS.dex = {}; LVS.settled = {}; } if (q.streak) for (const [a, x] of Object.entries(q.streak)) LVS.streak[a] = x; return send({ cfg: LVS.cfg, n: LVS.catches.length, casts: LVS.casts }); }
  if (u.pathname === '/__sb/trips') { const q = await body(req); if (q.shift) for (const t of Object.values(TRIPS)) if (!q.code || t.code === q.code) t.day = new Date(Date.parse(t.day + 'T00:00:00Z') + q.shift * 864e5).toISOString().slice(0, 10); return send({ TRIPS, TRIPLOG }); }
  // move a duel's clock (ms; negative = it began that long ago), and the fish landed since it was made with it
  // move a brawl's clock (ms; negative = it began that long ago), with the room's fish landed since it was made
  if (u.pathname === '/__sb/brawls') { const q = await body(req); if (q.shift) for (const b of Object.values(BRAWLS)) if (!q.code || b.code === q.code) { for (const c of LVS.catches) if (c.at >= b.made && b.ppl.some(p => p.a === c.acct)) c.at += q.shift; b.made += q.shift; b.ppl.forEach(p => { p.at += q.shift; }); if (b.start) { b.start += q.shift; b.end += q.shift; } } return send({ BRAWLS, BRAWLLOG }); }
  if (u.pathname === '/__sb/duels') { const q = await body(req); if (q.shift) for (const d of Object.values(DUELS)) if (!q.code || d.code === q.code) { for (const c of LVS.catches) if (c.at >= d.made && (c.acct === d.host || c.acct === d.guest)) c.at += q.shift; d.made += q.shift; if (d.start) { d.start += q.shift; d.end += q.shift; } } return send({ DUELS, DUELLOG }); }
  if (u.pathname === '/__sb/feature') { for (const [k, v] of u.searchParams) FEATURES[k] = v === '1'; return send(FEATURES); }
  if (u.pathname === '/__sb/dump') return send({ T, admins: [...admins], links, STATS, PUSH, PUSHLOG, PUSHPREFS, logins: Object.keys(logins), MUTES, RTSTATS, ZPS, RT: Object.fromEntries(Object.entries(RT).map(([k, m]) => [k, [...m.values()].map(x => x.key)])) });
  if (u.pathname === '/__sb/config') { const q = await body(req); const g = T.admin_docs.config || (T.admin_docs.config = { id: 'config', data: {} }); g.data = Object.assign({}, g.data, q); push('admin_docs', 'UPDATE', g, { id: 'config' }); return send({ ok: true }); }
  if (u.pathname === '/__sb/grant') { const q = await body(req); const g = T.admin_docs.grants || (T.admin_docs.grants = { id: 'grants', data: {} }); g.data[q.uid] = Object.assign({}, g.data[q.uid], { [q.oid]: q.v }); push('admin_docs', 'UPDATE', g, { id: 'grants' }); return send({ ok: true }); }
  const f = u.pathname === '/_leaflet_test.js' ? LEAFLET : path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  fs.readFile(f, (e, buf) => {
    if (e) { res.statusCode = 404; res.end(); return; }
    const ext = path.extname(f).slice(1);
    res.setHeader('content-type', { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', webmanifest: 'application/manifest+json', css: 'text/css', pbf: 'application/x-protobuf', webp: 'image/webp' }[ext] || 'application/octet-stream');
    res.end(buf);
  });
}).listen(8768, () => console.log('fake supabase on 8768'));
