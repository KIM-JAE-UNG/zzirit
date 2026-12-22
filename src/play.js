/* ===== The first page: the game. The sea fills the whole screen; the menu lies on it like the edge of a boat and slides
   away while the line is out. This file ties the game (deepui.js) to the app: my name and character, my friends' records,
   real catches of the last two weeks (their fish shine), today's wind and waves, saving with my profile, sharing. ===== */
const PLAY = { save: { at: 0, dirty: false, t: 0 }, wx: null, wxAt: 0 };
const plNum = (v, max) => Math.max(0, Math.min(max, Math.round(+v || 0))); // numbers of other people's records are checked before use
// what other anglers did in the game: [{ uid, n, d (deepest, m), t (best round), x (kinds), day: { k, s, d, n } }]
function plOthers() {
  const L = []; for (const [uid, a] of allAnglers()) { const g = a && a.g; if (!g || typeof g !== 'object' || !a.nick || uid === myId() || a._local) continue; const b = g.best || {}, y = g.day || {}; L.push({ uid, a, n: String(a.nick).slice(0, 20), d: plNum(b.d, 11000), t: plNum(b.t, 1e12), c: plNum(b.n, 12), x: Object.keys(g.dex || {}).filter(gfish).length, day: { k: String(y.k || ''), s: plNum(y.s, 1e9), d: plNum(y.d, 11000), n: plNum(y.n, 12) } }); }
  return L;
}
function plFriends() { const fr = new Set(frLists().friends.map(x => x.uid)), L = plOthers(); return fr.size ? L.sort((a, b) => fr.has(b.uid) - fr.has(a.uid)).slice(0, 30) : L.sort((a, b) => b.d - a.d).slice(0, 12); }
// what people really caught in a sea in the last fourteen days: { species: how many }
function plHot(rg) { const t0 = nowMs() - 14 * 864e5, o = {}; for (const [uid, a] of allAnglers()) for (const c of (a && a.catches) || []) if ((c.ts || 0) >= t0 && c.rg === rg && SPI[c.sp] && eligible(c, uid)) o[c.sp] = (o[c.sp] || 0) + 1; return o; }
/* --- a real fish pays in the game: every catch of mine that was confirmed since the last time --- */
function plGift(G) { if (!S.me) return null; const since = G.rt || 0, L = myCatches().filter(c => (c.at || c.ts || 0) > since && SPI[c.sp] && eligible(c, myId())).sort((a, b) => (a.at || a.ts) - (b.at || b.ts)); if (!G.rt) { G.rt = nowMs() - 864e5 * 3; return plGiftOf(L.filter(c => (c.at || c.ts) > G.rt), G); } return plGiftOf(L, G); }
function plGiftOf(L, G) { const c = L[0]; if (!c) return null; const sp = SPI[c.sp], n = DPM.nice(DPM.inc(G) * (1.6 + sp.r * .5)); return { n, at: c.at || c.ts, text: t('pl_gift', { sp: spName(sp), n: fmtN(n) }) }; }
/* --- saving: on the device at once, with the profile at most once a minute and when the page is left --- */
function plSave(G) { if (!S.me || !S.me.nick) return; S.me.g = G; const V = PLAY.save; V.dirty = true; if (nowMs() - V.at > 6e4) plFlush(); else if (!V.t) V.t = setTimeout(plFlush, 6e4 - (nowMs() - V.at)); }
function plFlush() { const V = PLAY.save; clearTimeout(V.t); V.t = 0; if (!V.dirty || !S.me || !S.me.nick) return; V.dirty = false; V.at = nowMs(); Promise.resolve(store.saveMe()).catch(() => { V.dirty = true; }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) plFlush(); });
/* --- the real sea of today over the game: one line of text, and its wind and waves in the picture --- */
function plNow() {
  const rg = homeRegion(), ti = tideInfo(rg), w = PLAY.wx, L = [regionName(rg) + (ti.kr ? ' ' + ti.label : '')]; if (w && w.wind != null) L.push(t('pl_wind', { n: `${Math.round(w.wind)} m/s` })); if (w && w.wave != null) L.push(t('pl_wave', { n: `${(+w.wave).toFixed(1)} m` })); return `<a class="pl-now" href="#home">${icon('today')}<span>${L.map(esc).join(' · ')}</span>${icon('chev-r')}</a>`;
}
function plWeather() {
  if (nowMs() - PLAY.wxAt < 6e5) return; PLAY.wxAt = nowMs(); const h = GEO.HOME[homeRegion()]; if (!h || typeof wxFetch !== 'function') return;
  Promise.resolve(wxFetch(h[1], h[0])).then(d => { if (!d) return; PLAY.wx = d; const o = DP.opts; if (o) { o.wave = Math.max(.2, Math.min(1.15, .22 + (d.wave || 0) * .5)); o.cloud = d.code == null ? .35 : d.code < 1 ? .12 : d.code < 3 ? .35 : d.code < 40 ? .7 : .88; DP.look(); } const n = $('#v-play .pl-now'); if (n) n.outerHTML = plNow(); }).catch(() => { });
}
/* --- a picture to show off with (1080 × 1350) --- */
async function plShare(o) {
  const W = 1080, H = 1350, c = document.createElement('canvas'), g = c.getContext('2d'), f = o.fish[o.fish.length - 1], sp = f.sp; c.width = W; c.height = H; try { await document.fonts.ready; } catch (e) { /* the device's own letters */ }
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1E7FC0'); bg.addColorStop(.3, '#0E4C8C'); bg.addColorStop(.66, '#07244E'); bg.addColorStop(1, '#040B1C'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .2, x = W / 2 + Math.cos(a) * 1500, y = 560 - Math.sin(a) * 1500; const r = g.createLinearGradient(W / 2, -200, x, y); r.addColorStop(0, 'rgba(140,220,255,.16)'); r.addColorStop(1, 'rgba(140,220,255,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(W / 2 + (i - 4) * 90 - 30, -40); g.lineTo(W / 2 + (i - 4) * 90 + 40, -40); g.lineTo(x + 170, y); g.lineTo(x - 120, y); g.fill(); } const gl = g.createRadialGradient(W / 2, 560, 20, W / 2, 560, 520); gl.addColorStop(0, 'rgba(150,225,255,.55)'); gl.addColorStop(1, 'rgba(90,180,255,0)'); g.fillStyle = gl; g.fillRect(0, 40, W, 1040); g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, 250); g.stroke();
  const pic = F3.still(sp, 960, 560, { v: f.v, env: { top: [.8, .9, 1], bot: [.16, .3, .46], rim: .5 } }); if (pic) { const im = new Image(); await new Promise(r => { im.onload = im.onerror = r; im.src = pic; }); g.drawImage(im, 60, 280, 960, 560); } else { const cv = document.createElement('canvas'); cv.width = 900; cv.height = 520; DP.thumb(cv, sp); g.drawImage(cv, 90, 300); }
  const D = 'italic 700 ', DF = 'px "Chakra Petch", sans-serif', KF = 'px "IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', put = (x, y, font, s, col = '#fff', al = 'center', max) => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y, max); };
  g.shadowColor = 'rgba(0,14,44,.7)'; g.shadowBlur = 22; put(W / 2, 110, '700 40' + KF, t('pl_share_h'), '#D6EFFF'); put(W / 2, 930, '700 92' + KF, (f.v ? t('dp_v' + f.v) + ' ' : '') + spName(sp), f.v === 2 ? '#FFD772' : '#fff', 'center', 980); put(W / 2, 1010, D + '58' + DF, f.cm >= 100 ? (f.cm / 100).toFixed(2) + ' m' : f.cm.toFixed(1) + ' cm', '#BFE6FF');
  const cells = [[t('dp_chain'), '×' + o.mult], [t('dp_scale'), fmtN(o.day ? o.total : o.sum)], [t('dp_t_deep'), fmtN(Math.round(o.best)) + ' m']]; g.shadowBlur = 0; cells.forEach(([k, v], i) => { const x = 60 + i * 325; g.fillStyle = 'rgba(150,205,255,.13)'; g.beginPath(); g.roundRect ? g.roundRect(x, 1060, 310, 142, 30) : g.rect(x, 1060, 310, 142); g.fill(); put(x + 155, 1108, '600 26' + KF, k, '#A9CDEF'); put(x + 155, 1172, D + '56' + DF, v, '#fff', 'center', 290); });
  put(60, 1290, '700 40' + KF, t('pl_share_c'), '#fff', 'left', 660); put(1020, 1290, '700 40' + KF, APP_NAME[S.li] || 'ZZIRIT', '#7CC4FF', 'right');
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); if (blob) await shareImage(blob, 'zzirit-game.jpg', t('pl_share_t', { sp: spName(sp), cm: f.cm >= 100 ? (f.cm / 100).toFixed(2) + ' m' : f.cm.toFixed(1) + ' cm', m: o.mult, n: fmtN(o.day ? o.total : o.sum) }), { tall: true });
}
/* --- the game's records on the ranking page: the day's sea, the deepest, the best round, the collection --- */
function rkGameHTML() {
  const k = S.rkG || 'day', today = DPM.dayKey(), G = DP.G, me = S.me && S.me.nick ? [{ uid: myId(), a: S.me, me: 1, n: S.me.nick, d: Math.round(G.best.d), t: Math.round(G.best.t), c: G.best.n, x: Object.keys(G.dex).filter(gfish).length, day: G.day || { k: '', s: 0 } }] : [];
  const val = x => (k === 'day' ? (x.day.k === today ? x.day.s : 0) : k === 'd' ? x.d : k === 't' ? x.t : x.x), show = x => (k === 'd' ? `${fmtN(x.d)} m` : k === 'x' ? `${fmtN(x.x)}/${SP.length + DSP.length}` : fmtN(val(x))), L = plOthers().concat(me).filter(x => val(x) > 0).sort((a, b) => val(b) - val(a)).slice(0, 100), top = L.slice(0, 3);
  return `<div class="seg seg-sm rk-g" role="group">${[['day', 'rk_g_day'], ['d', 'rk_g_d'], ['t', 'rk_g_t'], ['x', 'rk_g_x']].map(([id, l]) => `<button type="button" aria-pressed="${id === k}" data-rkg="${id}">${t(l)}</button>`).join('')}</div>
  ${L.length ? `<div class="podium">${[1, 0, 2].map(i => top[i] ? `<button class="pod pod-${i + 1}" data-seauid="${top[i].uid}"><span class="pod-medal num">${i + 1}</span>${avatar(top[i].a, 56)}<span class="pod-nick">${nickHTML(top[i].a)}${teamTag(top[i].uid)}</span><b class="num pod-val">${show(top[i])}</b></button>` : `<div class="pod pod-empty pod-${i + 1}"></div>`).join('')}</div>
  <div class="lb card"><table><thead><tr><th>#</th><th>${t('angler')}</th><th class="r">${t('rk_g_' + k)}</th></tr></thead><tbody>${L.map((x, i) => `<tr class="${x.me ? 'me' : ''}" data-seauid="${x.uid}"><td class="num">${i + 1}</td><td><span class="lb-who">${avatar(x.a, 30)}${nickHTML(x.a)}${teamTag(x.uid)} <span class="muted">${flag(x.a.cc)}</span></span></td><td class="r num">${show(x)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty card big rk-g0">${icon('hook', 'big')}<h2>${t('rk_g_none')}</h2></div>`}
  <a class="btn btn-primary btn-lg rk-go" href="#play">${icon('hook')}${t('nav_play')}</a>`;
}
VIEWS.play = {
  render(el) {
    if (DP.root && DP.root.isConnected && DP.root.parentNode === el) { DP.wake(); this.top(el); return; } el.innerHTML = '';
    const man = (() => { try { return CH.image(S.me && S.me.nick ? charOf(S.me, myId()) : {}, 'body'); } catch (e) { return null; } })();
    const ok = DP.mount(el, { man, rg: homeRegion(), hot: plHot, friends: plFriends, onSave: plSave, share: plShare, gift: plGift, join: () => !(S.me && S.me.nick), left: () => (innerWidth >= 1024 && !document.body.classList.contains('playing') ? 248 : 0), busy: on => document.body.classList.toggle('playing', on), active: () => S.route === 'play' && !document.querySelector('.modal-wrap'), onLost: () => { DP.unmount(); if (S.route === 'play') setTimeout(() => VIEWS.play.render($('#v-play')), 300); } });
    if (!ok) { el.innerHTML = `<div class="page"><div class="empty card big"><h2>${t('err_view')}</h2><a class="btn btn-primary" href="#home">${t('nav_today')}</a></div></div>`; return; }
    this.top(el); plWeather();
  },
  top(el) { let b = $('.pl-top', el); if (!b) { b = document.createElement('div'); b.className = 'pl-top'; el.append(b); } const h = plNow(); if (b._h !== h) { b._h = h; b.innerHTML = h; } },
  leave() { document.body.classList.remove('playing'); DP.sleep(); plFlush(); }
};
