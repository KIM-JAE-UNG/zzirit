/* ===== 찌릿 — my fish is somebody. It says a word now and then (about the place, a big one, the tide of today, the hour), and it likes
   to be stroked: a finger on it, and hearts come. The more, the fonder it grows, and that is worth a little strength.
   ZLife(C) → { say(k, vars), pet(), tick(dt), hear(k, a, b) } ===== */
const ZLife = C => {
  const { Z, box, later } = C, el = ZK.h('<div class="zsayb" hidden><span></span></div>'); box.appendChild(el); let left = 0, cool = 5, last = '', quiet = 0, seen = -1, petT = 0, hello = 0;
  const day = () => ZD.dayNo(), lines = k => t('zl_' + k).split('|');
  function say(k, vars, now) { if (C.scene || !C.G || C.G.down || (!now && (left > 0 || cool > 0))) return false; const L = lines(k); let s = L[Math.floor(Math.random() * L.length)]; for (let i = 0; i < 5 && L.length > 1 && s === last; i++) s = L[Math.floor(Math.random() * L.length)]; last = s; if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]); el.firstChild.textContent = s; el.hidden = false; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); left = 2.4 + s.length * .035; cool = 13 + Math.random() * 12; quiet = 0; return true; }
  // a finger on my own fish
  function pet() {
    const G = C.G, c = Z.c[G && G.h.who]; if (!c || performance.now() - petT < 260) return; petT = performance.now(); const p = Z.pt && Z.pt.d === day() ? Z.pt : (Z.pt = { d: day(), n: 0 }), l0 = ZG.fond(c), gain = p.n < 12; if (gain) { p.n++; c.h = Math.min(900, (c.h || 0) + 3); } ZSND.snd('pet'); C.buzz(9); if (C.V) C.V.hop = 1; const q = C.R.at(C.V.cam, G.h.x, G.h.y + .7); for (let i = 0; i < (gain ? 4 : 2); i++) { const d = ZK.h(`<i class="zhrt" style="left:${(q[0] + (Math.random() - .5) * 60).toFixed(0)}px;top:${(q[1] - Math.random() * 16).toFixed(0)}px;animation-delay:${i * 70}ms;--x:${((Math.random() - .5) * 50).toFixed(0)}px">${ZK.I(ZK.IC.hp)}</i>`); box.appendChild(d); later(() => d.remove(), 1300); }
    if (left <= 0 || Math.random() < .3) say('pet', null, true); if (ZG.fond(c) > l0) grown(G.h.who); else C.save();
  }
  function grown(id) { const n = ZG.fond(Z.c[id]); C.apply({ quiet: 1 }); C.save(true); ZSND.snd('quest'); C.toast(`<b>${esc(C.T.call(id))}</b> ${'♥'.repeat(n)} <span class="num">+${n * 3}%</span>`, '#FF7BE0', 'nw'); say('fond', null, true); }
  // what happens around it
  function hear(k, a) {
    const r = Math.random(); if (k === 'ko') later(() => say('win'), 1500); else if (k === 'fail') later(() => say('lose', null, true), 1700); else if (k === 'boss') later(() => say('boss', null, true), 3300); else if (k === 'hype') { if (a >= 3 && r < .4) say('kill'); } else if (k === 'up') { if (r < .3) say('up'); } else if (k === 'wear') { if (r < .4) say('wear'); } else if (k === 'gadgo') { if (r < .5) later(() => say('gad'), 900); } else if (k === 'evolve') later(() => say('evo', null, true), 1200);
    else if (k === 'block') { const c = Z.c[Z.team[0]]; if (c) { const l0 = ZG.fond(c); c.h = Math.min(900, (c.h || 0) + .25); if (ZG.fond(c) > l0) grown(Z.team[0]); } }
  }
  function tick(dt, hand) {
    if (cool > 0) cool -= dt; if (left > 0) { left -= dt; if (left <= 0 || hand) { left = 0; el.classList.remove('on'); el.hidden = true; } else { const G = C.G, q = C.R.at(C.V.cam, G.h.x, G.h.y + 1.05), w = box.clientWidth, h2 = el.offsetWidth / 2 + 8; el.style.transform = `translate(${Math.max(h2, Math.min(w - h2, q[0])).toFixed(1)}px, ${Math.max(150, q[1]).toFixed(1)}px) translate(-50%, -100%)`; } return; }
    if (hand || !C.cur || C.cur.kind !== 'street' || C.scene || cool > 0) return; quiet += dt; const G = C.G, c = ZG.chap(G.room.n) % ZG.CH.length;
    if (!hello) { hello = 1; const H = new Date().getHours(), tide = C.opt.tide && C.opt.tide(), S = ZD.sea(); const k = Z.n1 < 4 ? 'first' : H >= 23 || H < 5 ? 'night' : Math.random() < .5 && tide ? 'tide' : 'sea'; say(k, { n: k === 'tide' ? tide : C.T.spN(S[Math.floor(Math.random() * S.length)]) }); return; }
    if (c !== seen) { seen = c; if (Z.n1 > 3) { say('p' + c); return; } } if (quiet > 38) say(Math.random() < .35 ? 'p' + c : 'idle');
  }
  return { say, pet, tick, hear };
};
