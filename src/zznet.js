/* ===== 찌릿 — two people, two devices, one street: the room where they meet. One makes a room (a number of four, or a link), the other comes
   in, both see each other and it begins. The fight itself is in rnet.js; how it starts and ends in zzmode.js.
   ZNet(C, M) → { menu, open, act, leave, again, get on } — C.opt.rt.room(topic, key, { events, sync, msg, status }) is the line ===== */
const ZNet = (C, M) => {
  const { Z, later } = C, { I, IC, KS } = ZK, key = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3), LENT = ['sailfish', 'torafugu', 'mizudako', 'kuromaguro', 'ishidai'], fine = L => Array.isArray(L) && L.length && L.every(q => Array.isArray(q) && ZD.get(q[0]) && [1, 2, 3, 4].includes(q[1]));
  let R = null;
  // three fish each: mine, and lent ones where I have fewer (they look as grown as my best)
  const three = () => { const f = Math.max(2, ...Z.team.map(id => (Z.c[id] || {}).f || 1)), L = Z.team.map(id => { const c = Z.c[id] || {}, q = [id, c.f || 1], nm = C.T.tidy(c.nm); if (nm) q.push(nm); return q; }); for (const id of LENT) if (L.length < 3 && !L.some(q => ZD.kit(q[0]) === ZD.kit(id))) L.push([id, f]); return L.slice(0, 3); };
  // the same strength for everybody
  const fight = L => L.slice(0, 3).map(([id, f, own]) => { const k = ZD.kit(id), b = RU_HERO[k]; return { id: k, sp: id, look: ZG.look(id, f), f, form: f, size: [0, .86, .97, 1.06, 1.2][f], atk: .1 * b.atk, hp: .11 * b.hp, can: { q: 1, w: 1, r: 1 }, nm: C.T.theirs({ nm: own, f }, id) }; });
  const card = () => ({ n: String((C.opt.me && C.opt.me()) || '').slice(0, 16), p: C.power, t: three(), j: R ? R.j : 0 }), nameOf = o => String((o && o.n) || '').slice(0, 16) || t('zv_anon');

  function menu() { C.sheet('znt', `<div class="zbox"><h3>${esc(t('zp_live'))}<button type="button" data-z="close" aria-label="${esc(t('zg_close'))}">${I(IC.x)}</button></h3><p>${esc(t('zp_s'))}</p><button type="button" class="zzbtn c" data-z="pvpnew">${esc(t('zp_new'))}</button><div class="or"><input type="tel" inputmode="numeric" maxlength="4" placeholder="0000" aria-label="${esc(t('zp_enter'))}"><button type="button" class="zzbtn g" data-z="pvpin">${esc(t('zp_enter'))}</button></div></div>`); }
  function wait() { if (!R) return; C.sheet('znt', `<div class="zbox"><h3>${esc(t('zp_live'))}<button type="button" data-z="pvpout" aria-label="${esc(t('zg_close'))}">${I(IC.x)}</button></h3><div class="code num">${R.code.split('').map(c => `<i>${c}</i>`).join('')}</div><p>${esc(t(R.on ? (R.late ? 'zp_full' : 'zp_wait') : 'zp_line'))}<u class="dots"><i></i><i></i><i></i></u></p>${R.late ? '' : `<button type="button" class="zzbtn c" data-z="pvpsend">${I(IC.send)}${esc(t('zp_send'))}</button><p class="h">${esc(t('zp_code'))}</p>`}</div>`, { out: false }); }
  function open(code) {
    if (!C.opt.rt || !C.opt.rt()) { ZSND.snd('no'); C.toast(`<b>${esc(t('zp_off'))}</b>`, '#FF7BAA'); return; } leave(); const me = R = { code: code || String(1000 + Math.floor(Math.random() * 9000)), ot: null, st: 'wait', j: Date.now(), re: [0, 0] }; wait();
    const track = () => { if (R === me && me.room) me.room.track(card()); }; me.room = C.opt.rt().room('zzpvp-' + me.code, key, { events: ['s', 'e', 'x', 'y', 'go', 're'], sync: st => { if (R === me) sync(st); }, msg: (k, p) => { if (R === me) msg(k, p); }, status: s => { if (R !== me) return; if (s === 'SUBSCRIBED') { me.on = 1; track(); later(track, 60); if (me.st === 'wait') wait(); } else if ((s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') && !me.on) { C.toast(`<b>${esc(t('zp_off'))}</b>`, '#FF7BAA'); leave(); C.close(); } } });
  }
  // who is in the room: the first two fight
  function sync(st) {
    const L = Object.keys(st || {}).map(k => Object.assign({ k }, (st[k] && st[k][0]) || {})).filter(q => q.j).sort((a, b) => a.j - b.j || (a.k < b.k ? -1 : 1)), at = L.findIndex(q => q.k === key); if (at < 0) return; if (at > 1) { if (!R.late) { R.late = 1; wait(); } return; } if (R.late) { R.late = 0; wait(); } R.host = at === 0; const o = L[at ? 0 : 1] || null;
    if (o && !R.ot && fine(o.t)) { R.ot = o; meet(); } else if (!o && R.ot) gone();
  }
  function meet() { R.st = 'meet'; const me = R; C.close(); ZSND.snd('quest'); C.buzz([30, 40, 60]); C.toast(`<b>${esc(nameOf(R.ot))}</b>`, '#C6FF3A', 'nw'); if (R.host) later(() => { if (R === me && me.ot && me.st === 'meet') { me.room.send('go', { r: 1 }); begin(); } }, 1100); else later(() => { if (R === me && me.st === 'meet') { me.st = 'wait'; me.ot = null; wait(); } }, 7000); }
  function begin() { const me = R; R.st = 'fight'; R.re = [0, 0]; const N = RNet.link((k, p) => { if (R === me) me.room.send(k, p); }, { gone: () => { if (R === me) gone(true); } }); R.N = N; M.start('net', { net: 1, name: nameOf(R.ot), pw: Math.max(1, Math.round(+R.ot.p || 0)), team: fight(R.ot.t), mine: fight(three()), link: N }); }
  function msg(k, p) { if (k === 'go') { if (R.st !== 'fight' && R.ot) begin(); } else if (k === 're') { R.re[1] = 1; if (R.st === 'end') { C.toast(`<b>${esc(t('zp_askd'))}</b>`, '#C6FF3A', 'nw'); ZSND.snd('quest'); } both(); } else if (R.N && R.st === 'fight') R.N.take(k, p); }
  // the other one is gone
  function gone(quiet) { const f = R.st === 'fight'; R.ot = null; C.toast(`<b>${esc(t('zp_left'))}</b>`, '#8CC8FF', 'nw'); if (f) { M.gone(); R.st = 'end'; R.alone = 1; } else if (R.st === 'end') { R.alone = 1; const b = C.root.querySelector('[data-z="pvpre"]'); if (b) b.classList.add('no'); } else { R.st = 'wait'; wait(); } }
  const both = () => { if (R && R.re[0] && R.re[1] && R.host && R.ot) { R.re = [0, 0]; const me = R; later(() => { if (R === me && me.ot) { me.room.send('go', { r: 1 }); C.close(); begin(); } }, 500); } };
  function leave() { if (!R) return; const r = R; R = null; C.root.classList.remove('net'); try { r.room && r.room.leave(); } catch (e) { /* gone already */ } }
  return {
    menu, open, leave, three, get on() { return !!R; }, get room() { return R; }, ended() { if (R) R.st = 'end'; },
    act(k, b) {
      if (k === 'pvpmenu') { menu(); return true; } if (k === 'pvpnew') { open(); return true; } if (k === 'pvpin') { const i = C.root.querySelector('.znt input'), v = String((i && i.value) || '').replace(/\D/g, ''); if (v.length === 4) open(v); else { ZSND.snd('no'); if (i) i.focus(); } return true; }
      if (k === 'pvpout') { leave(); C.close(); return true; } if (k === 'pvpsend') { if (R) C.M.share(t('zp_text', { c: R.code }), '#pvp=' + R.code); return true; }
      if (k === 'pvpre') { if (!R || R.alone || !R.ot) { ZSND.snd('no'); return true; } R.re[0] = 1; b.classList.add('no'); b.textContent = t('zp_wait'); R.room.send('re', {}); both(); return true; } return false;
    }
  };
};
