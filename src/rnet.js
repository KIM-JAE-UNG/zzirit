/* ===== 찌릿 — a duel in real time: two people, two devices. Everybody is the judge of their own fish: I say how much life mine has left,
   the other device says it for theirs. A blow from over there shows itself here for a moment and then falls: what I can see, I can
   dodge, so the way through the air costs nobody anything. Strength is the same on both sides; only the hands decide.
   RNet.link(send) → N; N.G = the fight (Rush with o.net = N and o.rival = the other team); N.step(dt) after every step of the fight;
   N.take(event, payload) for what comes in. Each of us stands at the left on their own screen: the other world is a mirror ===== */
const RNet = (() => {
  const HZ = 12, LAG = .12, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, ok = v => typeof v === 'number' && isFinite(v);
  // how much of a whole life a blow takes
  const D = { a: .09, a2: .12, q: .24, w: .25, r: .50, t: .10 };
  function link(send, o = {}) {
    const B = []; let t = 0, nx = 0, seq = 0, last = 0, la = -1, skip = 0, R = null, got = -1; const N = { G: null, over: null, D, heard: 0, sent: 0, get sum() { return N.G ? N.G.me.reduce((a, m) => a + (m.ko ? 0 : m.hp / m.hpM), 0) : 0; }, get rsum() { return R ? R.h.reduce((a, v) => a + v, 0) : 3; } };
    const X = x => N.G.room.x0 + N.G.room.x1 - x, A = a => Math.PI - a, out = (k, p) => { N.sent++; send(k, p); };

    /* ---------- what I tell ---------- */
    function state() { const G = N.G, h = G.h; out('s', { n: ++seq, i: G.i, x: r2(h.x - G.room.x0), y: r2(h.y), f: h.face > 0 ? 1 : -1, h: G.me.map(m => (m.ko ? 0 : Math.max(.001, r3(m.hp / m.hpM)))) }); }
    N.step = dt => {
      const G = N.G; if (!G) return; t += dt; if (last && t - last > (o.wait || 8) && !N.over) { N.over = 'gone'; if (o.gone) o.gone(); return; }
      for (const v of G.ev) { if (v.nt) continue; v.nt = 1; const k = v.k; if (k === 'skill') { out('e', { k: v.b, a: r2(G.h.aim), i: G.i }); skip = 1; } else if (k === 'great') { out('e', { k: 'r', a: r2(G.h.aim), i: G.i }); skip = 1; } else if (k === 'tag') { out('e', { k: 't', a: 0, i: v.i }); skip = 1; nx = 0; } else if (k === 'dash') out('e', { k: 'd', a: r2(v.a), i: G.i }); else if (k === 'move') { if (skip) { skip = 0; continue; } if (t - la > .13) { la = t; out('e', { k: 'a', a: r2(v.a || 0), i: G.i }); } } else if (k === 'fail' && !N.over) { N.over = v.why === 'time' ? 'time' : 'lose'; state(); out(v.why === 'time' ? 'y' : 'x', {}); } }
      if ((nx -= dt) <= 0) { nx = 1 / HZ; state(); }
    };

    /* ---------- what I hear ---------- */
    N.take = (k, p) => {
      const G = N.G; if (!G || !p || typeof p !== 'object') return; last = t || .001; N.heard++;
      if (k === 's') { if (!(p.n > got) || !ok(p.x) || !ok(p.y) || !Array.isArray(p.h)) return; got = p.n; R = { i: Math.max(0, Math.min(2, p.i | 0)), h: p.h.slice(0, 3).map(v => (ok(v) ? Math.max(0, Math.min(1, v)) : 0)) }; const w = G.room.x1 - G.room.x0; B.push({ t, x: G.room.x0 + w - Math.max(0, Math.min(w, p.x)), y: Math.max(.4, Math.min(RU.H, p.y)), f: p.f > 0 ? -1 : 1 }); if (B.length > 24) B.shift(); }
      else if (k === 'e') { if (!N.over) cast(p); } else if (k === 'x') { if (!N.over) { N.over = 'win'; const e = G.big; if (e) { e.refill = null; for (const m of e.team) { m.ko = true; m.hp = 0; } G.kill(e, 0); } } } else if (k === 'y') { if (!N.over && !G.down) G.fail('time'); }
    };
    // where the other one is a moment ago, between two words of theirs
    const at = q => { if (!B.length) return null; let a = B[0]; for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.t > q) { if (b === a) return a; const k = Math.max(0, Math.min(1, (q - a.t) / Math.max(.001, b.t - a.t))); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, f: b.f }; } a = b; } return a; };
    N.drive = (e, dt) => {
      const G = N.G, h = G.h, T = RU_BOSS.rival; G.room.u.dmg = h.hpM / Math.max(.2, h.tough || 1); G.slow = 0; e.bal = 0; e.poise = e.poise0; e.stun = 0; if (e.inv > 0) e.inv -= dt; if (!e.net) { e.net = 1; e.refill = q => { q.hp = 1; }; e.st = 'free'; e.t = 0; }
      const q = at(t - LAG), ox = e.x, oy = e.y; if (q) { const k = 1 - Math.exp(-22 * dt); e.x += (q.x - e.x) * k; e.y += (q.y - e.y) * k; if (e.st === 'free') e.face = q.f; } else { e.x += (G.room.x1 - 6 - e.x) * Math.min(1, dt * 2.4); } e.vx = (e.x - ox) / Math.max(dt, .004); e.vy = (e.y - oy) / Math.max(dt, .004);
      if (R) { R.h.forEach((v, i) => { const m = e.team[i]; if (m && !m.ko && v <= 0) { m.ko = true; m.hp = 0; G.emit('kill', { x: e.x, y: e.y, a: 0, n: e.n, big: 1, r: e.r, id: e.id }); } else if (m) m.hp = v * m.hpM; }); if (R.i !== e.i && e.team[R.i] && !e.team[R.i].ko) { T.take(G, e, R.i); e.inv = .4; G.emit('rtag', { x: e.x, y: e.y, id: e.kit, i: R.i }); } e.hp = Math.max(1, (R.h[e.i] || 0) * e.hpM); }
      if (e.st === 'act' && e.t > (e.aT || .2) || e.st === 'dodge' && e.t > .22 || !['act', 'dodge', 'free'].includes(e.st)) { e.st = 'free'; e.mv = ''; }
    };
    // a blow from over there: it shows itself, then it falls
    function cast(p) {
      const G = N.G, e = G.big; if (!e || e.dead || G.down || !ok(p.a)) return; const h = G.h, k = e.kit, a = A(p.a), x = e.x, y = e.y, c = Math.cos(a), s = Math.sin(a), face = () => { e.aim = a; if (Math.abs(c) > .12) e.face = c > 0 ? 1 : -1; }, act = T2 => { e.st = 'act'; e.t = 0; e.aT = T2; e.mv = ''; };
      const lane = (len, w, T, d, thin) => G.warn({ f: 'lane', x, y, a, len, w, T, d, thin, quiet: 1, at: () => (thin ? G.emit('zapat', { x1: x, y1: y, x2: x + c * len, y2: y + s * len, i: 0 }) : G.emit('zoom', { x, y, a, big: 1 })) }), ring = (qx, qy, r, T, d, o2) => G.warn(Object.assign({ f: 'ring', x: qx, y: qy, r, T, d, at: () => G.emit('rboom', { x: qx, y: qy, r, id: k }) }, o2)), cone = (r, w, T, d) => G.warn({ f: 'cone', x, y, a, r, A: w, T, d, at: () => G.emit('rcut', { x, y, a, id: k, i: e.cn }) });
      if (p.k === 'd') { e.da = a; e.inv = .28; e.st = 'dodge'; e.t = 0; G.emit('rdash', { x, y, a }); return; }
      if (p.k === 'a') { face(); act(.18); e.cn = (e.cn || 0) + 1; if (k === 'volt') lane(7.2, .42, .24, D.a, 1); else cone(k === 'guard' ? 2.9 : k === 'jaws' ? 2.7 : 2.5, .95, k === 'guard' ? .26 : .19, k === 'guard' || k === 'bomb' ? D.a2 : D.a); return; }
      if (p.k === 't') { ring(x, y, 2.1, .32, D.t); return; }
      if (p.k === 'q') { face(); act(.34); e.mv = 'q'; if (k === 'blade') lane(8.5, .85, .40, D.q); else if (k === 'train') lane(13, 1.05, .46, D.q); else if (k === 'bomb') lane(7, 1.0, .38, D.q); else if (k === 'jaws') cone(3.6, .75, .38, D.q); else if (k === 'guard') cone(3.4, 1.15, .42, D.q); else if (k === 'volt') for (let i = 0; i < 3; i++) G.Q.push({ t: i * .24, f: () => { const qx = h.x + h.vx * .12, qy = Math.max(.8, h.y + h.vy * .12); G.warn({ f: 'ring', x: qx, y: qy, r: 1.35, T: .55, d: D.q * .5, at: () => G.emit('thunder', { x: qx, y: qy }) }); } }); else { for (let i = -3; i <= 3; i++) G.S.push({ x, y, vx: Math.cos(a + i * .2) * 7.5, vy: Math.sin(a + i * .2) * 7.5, r: .22, d: D.q * .4, life: 2.2, k: 'ink', n: G.uid++ }); G.emit('spit', { x, y, a, big: 1 }); } return; }
      if (p.k === 'w') { face(); act(.4); e.mv = 'w'; if (k === 'volt') ring(x, y, 2.8, .42, D.w); else if (k === 'bomb' || k === 'guard') ring(x, y, 3.5, .62, D.w); else if (k === 'fists' || k === 'jaws') ring(h.x, h.y, 2.2, .66, D.w, { follow: 5 }); else ring(h.x, h.y, 2.6, .66, D.w); return; }
      if (p.k === 'r') { act(1); e.mv = 'great'; e.inv = .5; G.emit('rgreat', { x, y, id: k, look: e.look }); ring(x, y, 6.0, 1.05, D.r); }
    }
    return N;
  }
  return { link, D };
})();
// the fighter over there is moved by a person, not by the device
{ const step0 = RU_BOSS.rival.step; RU_BOSS.rival.step = function (G, e, dt) { if (G.o.net) G.o.net.drive(e, dt); else step0.call(this, G, e, dt); }; }
