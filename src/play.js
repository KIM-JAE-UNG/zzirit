/* ===== The first page: the game (zzmain.js). It fills the whole screen; a small sign leads to the real sea (today's sea, photos,
   guide, friends …) and every other page has the way back. This file ties the game to the app: my save lies with my profile
   (S.me.g.z), fish I really caught come into the game as cards, friends' teams wait for a duel, and the ranking page shows
   who is how strong. The game lives in a shadow tree of its own, so that its looks and the app's never touch each other. ===== */
const PLAY = { C: null, vs: null, pvp: null, li: -1, uid: null, met: false, at: 0, dirty: false, t: 0 };
const plZ = a => (a && a.g && a.g.z && a.g.z.v >= 3 && a.g.z.c && Array.isArray(a.g.z.team) ? a.g.z : null), plSigned = () => !!(S.me && S.me.nick);
/* --- saving: on the device at once, with the profile at most once a minute and when the page is left --- */
function plSave(Z) { if (!plSigned()) return; Z.uid = myId(); S.me.g = { z: Z }; PLAY.dirty = true; if (nowMs() - PLAY.at > 6e4) plFlush(); else if (!PLAY.t) PLAY.t = setTimeout(plFlush, 6e4 - (nowMs() - PLAY.at)); }
function plFlush() { clearTimeout(PLAY.t); PLAY.t = 0; if (!PLAY.dirty || !plSigned()) return; PLAY.dirty = false; PLAY.at = nowMs(); Promise.resolve(store.saveMe()).catch(() => { PLAY.dirty = true; }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) plFlush(); });
async function plOut() { if (PLAY.C) { const Z = PLAY.C.Z; if (plSigned()) { Z.uid = myId(); S.me.g = { z: Z }; } PLAY.C.free(true); PLAY.C = null; } clearTimeout(PLAY.t); PLAY.t = 0; if (plSigned() && S.me.g) await Promise.race([Promise.resolve(store.saveMe()), new Promise(r => setTimeout(r, 2500))]); PLAY.dirty = false; lsSet('z3', null); try { localStorage.removeItem('zzgame.z3'); } catch (e) { /* no trial here */ } }
// which save to go on with: this device's and the profile's become one; somebody else's save on this device stays out
function plLoad() { let a = lsGet('z3', null); if (!a) try { a = JSON.parse(localStorage.getItem('zzgame.z3') || 'null'); } catch (e) { /* nothing from the trial page */ } const b = plSigned() ? plZ(S.me) : null; if (a && a.uid && plSigned() && a.uid !== myId()) a = null; return a || b ? ZG.merge(a, b) : null; }
/* --- the others --- */
function plOthers() { const L = []; for (const [uid, a] of allAnglers()) { const z = plZ(a); if (!z || !a.nick || uid === myId() || a._local) continue; let Z; try { Z = ZG.fix(JSON.parse(JSON.stringify(z))); } catch (e) { continue; } L.push({ uid, a, z: Z, pw: ZG.power(Z), n1: Z.n1, wave: Z.best.wave || 0, duel: (Z.duel && Math.min(1e6, +Z.duel.pt || 0)) || 0, kinds: Object.keys(Z.c).length }); } return L; }
function plFriends() { const fr = new Set(frLists().friends.map(x => x.uid)); return plOthers().sort((a, b) => fr.has(b.uid) - fr.has(a.uid)).slice(0, 40).map(o => ({ name: String(o.a.nick).slice(0, 16), z: o.z })); }
// how strong somebody is, next to the name; and the button that leads into a duel with exactly that team
const plPow = a => { const z = plZ(a); if (!z) return ''; try { return `<b class="num fr-pw">${icon('bolt')}${ZK.big(ZG.power(ZG.fix(JSON.parse(JSON.stringify(z)))))}</b>`; } catch (e) { return ''; } }, plDuelBtn = uid => (plZ(S.anglers.get(uid)) ? `<button class="btn btn-primary btn-sm" data-gduel="${esc(uid)}">${icon('swords')}${t('pl_duel')}</button>` : '');
function plDuel(uid) { const a = S.anglers.get(uid), z = plZ(a); if (!z) return; PLAY.vs = { name: a.nick, z }; if (S.route === 'play') { const v = PLAY.vs; PLAY.vs = null; if (PLAY.C) PLAY.C.M.challenge(v); } else location.hash = 'play'; }
/* --- fish I really caught since the last time: they come in person. At once, while the photo is still being checked; only a refused one stays out --- */
function plReal() {
  const C = PLAY.C; if (!C || !plSigned()) return; const Z = C.Z, had = new Set(Z.rc || []), L = myCatches().filter(c => c && c.id && !had.has(c.id) && SPI[c.sp] && catchState(myId(), c) !== 'no').sort((a, b) => (a.ts || 0) - (b.ts || 0)); if (!L.length) return; Z.rc = [...had, ...L.map(c => c.id)].slice(-600); C.realFish(L.map(c => ({ id: c.sp, cm: +c.len || 0 })));
}
/* --- the way back into the game: my fish at the top of the home page, and the one I have just photographed --- */
const plPics = new Map(), plPic = (l, w, h) => { const k = l + w, u = plPics.get(k); return u ? `<img src="${u}" alt="" width="${w}" height="${h}">` : `<img alt="" data-l="${l}" data-w="${w}" data-h="${h}" data-k="${k}" width="${w}" height="${h}">`; };
function plDraw(root) { root.querySelectorAll('img[data-l]').forEach(im => { const { l, w, h, k } = im.dataset; delete im.dataset.l; ZK.later(im, () => { const u = ZK.whole(l, +w, +h); if (u) plPics.set(k, u); return u; }); }); }
function gameCardHTML() {
  const Z = PLAY.C ? PLAY.C.Z : plLoad(), on = Z && Z.seen && Z.seen.intro, L = on ? Z.team.map(id => ZG.look(id, (Z.c[id] || {}).f || 1)) : [ZG.look('sailfish', 4)], pw = on ? ZG.power(Z) : 0, r = ZG.rk(pw);
  return `<a class="gm${on ? '' : ' new'}" href="#play" style="--rk:${r.c}"><span class="gm-f n${L.length}">${L.map(l => plPic(l, 420, 300)).join('')}</span><span class="gm-t">${on ? `<small><i>${esc(t('zk_' + r.k))}</i>${esc(ZG.name(Z.n1))}</small><b class="num">${ZK.big(pw)}</b>` : `<b>${esc(t('pl_new'))}</b><small>${esc(t('pl_new2'))}</small>`}</span><span class="gm-b">${icon('bolt')}${esc(t(on ? 'pl_go2' : 'pl_go'))}</span></a>`;
}
function gameGotHTML(c) { if (!c || !ZD.get(c.sp)) return ''; return `<a class="gm got" href="#play" style="--rk:${ZD.COL[ZD.kit(c.sp)]}"><span class="gm-f n1">${plPic(c.sp + '@2', 420, 300)}</span><span class="gm-t"><b>${esc(t('pl_got'))}</b><small>${esc(t('zr_h'))}</small></span><span class="gm-b">${icon('bolt')}${esc(t('pl_meet'))}</span></a>`; }
/* --- the game on the ranking page --- */
function rkGameHTML() {
  const k = S.rkG || 'pw', C = PLAY.C, Z = C ? C.Z : plLoad(), me = plSigned() && Z ? [{ uid: myId(), a: S.me, me: 1, pw: ZG.power(Z), n1: Z.n1, wave: Z.best.wave || 0, duel: (Z.duel && Z.duel.pt) || 0, kinds: Object.keys(Z.c).length }] : [], num = n => ZK.big(n), show = x => (k === 'n1' ? ZG.name(x.n1) : num(x[k])), L = plOthers().concat(me).filter(x => x[k] > 0).sort((a, b) => b[k] - a[k]).slice(0, 100), top = L.slice(0, 3);
  return `<div class="seg seg-sm rk-g" role="group">${[['pw', 'rk_g_pw'], ['n1', 'rk_g_n1'], ['duel', 'rk_g_duel'], ['wave', 'rk_g_wave'], ['kinds', 'rk_g_kinds']].map(([id, l]) => `<button type="button" aria-pressed="${id === k}" data-rkg="${id}">${t(l)}</button>`).join('')}</div>
  ${L.length ? `<div class="podium">${[1, 0, 2].map(i => top[i] ? `<button class="pod pod-${i + 1}" data-seauid="${top[i].uid}"><span class="pod-medal num">${i + 1}</span>${avatar(top[i].a, 56)}<span class="pod-nick">${nickHTML(top[i].a)}${teamTag(top[i].uid)}</span><b class="num pod-val">${show(top[i])}</b></button>` : `<div class="pod pod-empty pod-${i + 1}"></div>`).join('')}</div>
  <div class="lb card"><table><thead><tr><th>#</th><th>${t('angler')}</th><th class="r">${t('rk_g_' + k)}</th></tr></thead><tbody>${L.map((x, i) => `<tr class="${x.me ? 'me' : ''}" data-seauid="${x.uid}"><td class="num">${i + 1}</td><td><span class="lb-who">${avatar(x.a, 30)}${nickHTML(x.a)}${teamTag(x.uid)} <span class="muted">${flag(x.a.cc)}</span></span></td><td class="r num">${show(x)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty card big rk-g0">${icon('bolt', 'big')}<h2>${t('rk_g_none')}</h2></div>`}
  <a class="btn btn-primary btn-lg rk-go" href="#play">${icon('bolt')}${t('nav_play')}</a>`;
}
VIEWS.play = {
  render(el) {
    document.body.classList.add('playing'); const C = PLAY.C; if (C && PLAY.li === S.li && el.firstChild) { C.wake(); this.meet(el); } else this.build(el); if (PLAY.vs && PLAY.C) { const v = PLAY.vs; PLAY.vs = null; if (!PLAY.C.M.challenge(v)) toast(t('zv_bad'), 'warn'); } if (PLAY.pvp && PLAY.C) { const v = PLAY.pvp; PLAY.pvp = null; PLAY.C.M.pvp(v); }
  },
  build(el) {
    if (PLAY.C) { try { PLAY.C.free(); } catch (e) { /* gone already */ } PLAY.C = null; } el.innerHTML = ''; const host = document.createElement('div'); host.className = 'zz-host'; el.appendChild(host); const sh = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host, st = document.createElement('style'), root = document.createElement('div'); st.textContent = ZZ_CSS; sh.appendChild(st); sh.appendChild(root); const save = plLoad(); PLAY.li = S.li; PLAY.uid = plSigned() ? myId() : null; PLAY.met = plSigned();
    const C = ZZ.mount(root, Object.assign({ save, onSave: plSave, friends: plFriends, rt: () => (window.APP_AUTH && APP_AUTH.rt) || null, others: () => plOthers().map(o => ({ name: String(o.a.nick).slice(0, 16), pw: o.pw, wb: o.z.wb, t: +o.z.t || 0 })), me: () => (plSigned() ? S.me.nick : ''), site: SITE_URL || (location.origin + location.pathname), scan: '#scan', tide: () => { const q = tideInfo(homeRegion()); return q.kr ? q.label : ''; }, home: `<a class="zhome" href="#home">${ZK.I(ZK.IC.fish)}<span>${esc(t('zg_home'))}</span></a>`, links: `<a class="zlk" href="#home">${esc(t('nav_today'))}</a><a class="zlk" href="#rank">${esc(t('nav_rank'))}</a>${plSigned() ? '' : `<button type="button" class="zlk" data-z="join">${esc(t('pl_join'))}</button>`}`, signed: plSigned, join: () => { if (window.APP_RT === 'web' && idSupported() && !S.idOff) openAuth('join'); else openOnboarding(); } }, window.ZZ_OPT || {}));
    if (!C) { document.body.classList.remove('playing'); el.innerHTML = `<div class="page"><div class="empty card big"><h2>${t('z_no3d')}</h2><a class="btn btn-primary" href="#home">${t('nav_today')}</a></div></div>`; return; } PLAY.C = C; window.PG = C; plReal();
  },
  // I signed in after the game had begun: both saves become one; and fish that were caught meanwhile
  meet(el) { const id = plSigned() ? myId() : null; if (id !== PLAY.uid) { PLAY.uid = id; const b = id ? plZ(S.me) : null, a = PLAY.C.Z; if (id && a.uid && a.uid !== id) { PLAY.C.free(true); PLAY.C = null; lsSet('z3', b); this.build(el); return; } if (b && (b.n1 > a.n1 || b.lv > a.lv || Object.keys(b.c).length > Object.keys(a.c).length)) { const M = ZG.merge(a, b); PLAY.C.free(true); PLAY.C = null; lsSet('z3', M); this.build(el); return; } if (id) plSave(a); } plReal(); },
  leave() { document.body.classList.remove('playing'); if (PLAY.C) PLAY.C.sleep(); plFlush(); }
};
