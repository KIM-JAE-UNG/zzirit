/* ===== 찌릿 — the other big ones: 먹물 대왕 (a giant squid), 이무기 (a serpent that would be a dragon), 크라켄 (it holds the whole
   street). Rules only. born: how it comes in; body: where it can be struck; step: what it does ===== */
Object.assign(RU_FOE, { squid: { hp: 700, sp: 4.2, r: 1.2, s: 4.6, d: .13, m: 60, ai: 'squid', xp: 60, boss: 1, bal: 100 }, imugi: { hp: 760, sp: 7, r: .9, s: 3.0, d: .13, m: 60, ai: 'imugi', xp: 60, boss: 1, bal: 105 }, kraken: { hp: 620, sp: 2, r: 2.4, s: 9, d: .14, m: 99, ai: 'kraken', xp: 80, boss: 1, bal: 999 }, limb: { hp: 52, sp: 0, r: .85, s: 1, d: .12, m: 99, ai: 'limb', xp: 6, poise: 999 } });
(() => {
  const TAU = Math.PI * 2, prowl = (e, w) => { e.st = 'prowl'; e.t = 0; e.job = null; e.wait = w; }, swim = (e, tx, ty, sp, dt, k = 3) => { const ux = tx - e.x, uy = ty - e.y, l = Math.hypot(ux, uy) || 1, v = Math.min(sp, l * 2.6), q = 1 - Math.exp(-k * dt); e.vx += (ux / l * v - e.vx) * q; e.vy += (uy / l * v - e.vy) * q; }, turn = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
  // what they all share: coming in, getting angry, lying down, winding up
  function common(G, e, dt, o) {
    const h = G.h; if (!e.rage && e.hp < e.hpM * .5 && !['down', 'intro'].includes(e.st)) { e.rage = 1; G.cancel(e); G.Z.length = 0; e.hide = !!o.hidden; e.st = 'roar'; e.t = 0; G.stop = .1; G.emit('rage', { x: e.x, y: e.y }); if (o.rage) o.rage(); }
    if (e.st === 'down') { e.vx *= Math.exp(-3 * dt); e.vy *= Math.exp(-3 * dt); if (e.t > (o.down || 5.2)) { prowl(e, .8); e.roll = 0; G.emit('up', { x: e.x, y: e.y }); if (o.up) o.up(); } return true; }
    if (e.st === 'roar') { e.vx *= .9; e.vy *= .9; if (e.t > 1.3) { prowl(e, .3); for (let i = 0; i < 6; i++) G.Q.push({ t: i * .08, f: () => G.spawn(i % 2 ? 'iwashi' : 'maaji', i % 2 ? G.room.x0 - 1 : G.room.x1 + 1, 1.5 + G.R() * 7) }); } return true; }
    if (e.st === 'tell') { if (!o.moves) { e.vx *= Math.exp(-5 * dt); e.vy *= Math.exp(-5 * dt); } if (e.job && e.job.tell) e.job.tell(dt); if (e.t >= e.tT) { e.st = 'act'; e.t = 0; if (e.job && e.job.go) e.job.go(); } return true; }
    if (e.st === 'act') { if (e.job && e.job.act) e.job.act(dt); if (e.job && e.t >= e.job.T) { const nx = e.job.next, w = e.job.wait; if (nx) nx(); else prowl(e, ((w || (e.rage ? .6 : 1.1)) + G.R() * .6) / (1 + .5 * (G.U.fury || 0))); } return true; } return false;
  }
  const pick = (G, e, L) => { let k = L[Math.floor(G.R() * L.length)]; if (k === e.last) k = L[Math.floor(G.R() * L.length)]; e.last = k; return k; }, Kf = (G, e) => (e.rage ? .82 : 1) * (1.04 - .16 * Math.min(1.3, (G.U.fury || 0)));

  /* ---------- 먹물 대왕 ---------- */
  RU_BOSS.squid = {
    born(G, e) { e.y = -5; e.x = G.room.x1 - 7; e.ang = Math.PI / 2; },
    body(G, e) { const c = Math.cos(e.ang), s = Math.sin(e.ang); return [[.2, 1.3], [-1.2, 1.1], [1.7, 1.0], [2.9, .6]].map(([q, r]) => [e.x + q * c, e.y + q * s, r]); },
    step(G, e, dt) {
      const h = G.h, r = G.room, K = Kf(G, e), D = e.d; if (e.st === 'intro') { e.y += (6.2 - e.y) * (1 - Math.exp(-1.6 * dt)); if (e.t > 2.7) prowl(e, .5); return; }
      if (!common(G, e, dt, {})) { const sd = e.x > h.x ? 1 : -1; swim(e, Math.max(r.x0 + 3, Math.min(r.x1 - 3, h.x + sd * 5.6)), 6.0 + Math.sin(e.t * 1.7) * .9, 4.6 * (e.rage ? 1.25 : 1), dt); e.wait -= dt; if (e.wait <= 0 && !h.ko) this.plan(G, e, K, D); }
      if (!e.fly) e.ang = turn(e.ang, Math.PI / 2 - e.vx * .05, 1 - Math.exp(-6 * dt)); e.x += e.vx * dt; e.y += e.vy * dt; const w = 1.8; if (e.x < r.x0 + w || e.x > r.x1 - w) { if (e.fly && Math.abs(e.vx) > 12) { G.emit('crash', { x: e.x, y: e.y }); e.fly = 0; } e.x = Math.max(r.x0 + w, Math.min(r.x1 - w, e.x)); e.vx *= -.2; } e.y = Math.max(1.6, Math.min(RU.H - 1.2, e.y)); e.face = h.x > e.x ? 1 : -1;
    },
    plan(G, e, K, D) {
      const h = G.h, r = G.room, k = pick(G, e, e.rage ? ['slam', 'sweep', 'ink', 'grab', 'jet', 'storm', 'storm'] : ['slam', 'slam', 'sweep', 'ink', 'grab', 'jet']);
      const slam = (n, T, step) => { for (let i = 0; i < n; i++) { const x = Math.max(r.x0 + 1, Math.min(r.x1 - 1, h.x + (i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.5 + (G.R() - .5) : 0))); G.warn({ f: 'lane', x, y: RU.H + 1.4, a: -Math.PI / 2, len: 12.6, w: .92, T: T + i * step, d: D, by: e.n, at: () => G.emit('limbslam', { x, up: 0 }) }); } };
      if (k === 'slam') { const n = e.rage ? 6 : 4; slam(n, .85 * K, .14); G.emit('grr', { x: e.x, y: e.y }); G.tell(e, .8 * K, { T: .4 + n * .14 }); }
      else if (k === 'sweep') { const me = h.y < 3.5 ? 0 : h.y < 7 ? 1 : 2; let safe = Math.floor(G.R() * 3); if (safe === me && G.R() < .75) safe = (safe + 1 + Math.floor(G.R() * 2)) % 3; [1.75, 5.2, 8.65].forEach((y, i) => { if (i !== safe) G.warn({ f: 'lane', x: r.x0 - 1.4, y, a: 0, len: RU.ROOM + 2.8, w: 1.6, T: 1.28 * K, d: D * 1.2, by: e.n, at: () => G.emit('limbsweep', { y, x: e.x, x0: r.x0, x1: r.x1 }) }); }); G.emit('grr', { x: e.x, y: e.y }); G.tell(e, 1.28 * K, { T: .5 }); }
      else if (k === 'ink') { G.tell(e, .7 * K, { T: 1.4, go: () => G.emit('inkcloud', { x: e.x, y: e.y }), act: () => { const n = Math.floor(e.t / .42); if (n !== e.shN && n < 3) { e.shN = n; const m = e.rage ? 18 : 13; for (let i = 0; i < m; i++) { const a = i / m * TAU + n * .24; G.S.push({ x: e.x, y: e.y - .6, vx: Math.cos(a) * 5.4, vy: Math.sin(a) * 5.4, r: .27, d: D * .5, life: 3.4, k: 'ink', n: G.uid++ }); } G.emit('spit', { x: e.x, y: e.y, a: 0, big: 1 }); } }, next: () => { e.shN = -1; prowl(e, .7); } }); }
      else if (k === 'grab') { let n = e.rage ? 3 : 2; const one = () => { G.warn({ f: 'ring', x: h.x, y: h.y, r: 2.0, T: .95 * K, d: D * 1.2, by: e.n, follow: 9, at: () => {} }); const z = G.Z[G.Z.length - 1]; z.at = () => G.emit('limbgrab', { x: z.x, y: z.y, x0: e.x, y0: e.y - 1.5 }); G.tell(e, .95 * K, { T: .3, next: () => { if (--n > 0 && !h.ko) one(); else prowl(e, .9); } }); }; one(); }
      else if (k === 'storm') { slam(4, .9 * K, .16); const y = h.y < 5.2 ? 2.2 : 8.2; G.warn({ f: 'lane', x: r.x0 - 1.4, y, a: 0, len: RU.ROOM + 2.8, w: 1.9, T: 1.9 * K, d: D * 1.2, by: e.n, at: () => G.emit('limbsweep', { y, x: e.x, x0: r.x0, x1: r.x1 }) }); G.tell(e, 1.5 * K, { T: .9 }); }
      else { let n = e.rage ? 3 : 1; const one = () => { const a = Math.atan2(h.y - e.y, h.x - e.x); e.hitD = 0; G.warn({ f: 'lane', x: e.x - Math.cos(a) * 1.5, y: e.y - Math.sin(a) * 1.5, a, len: 28, w: 1.2, T: .9 * K, by: e.n, quiet: 1 }); G.emit('grr', { x: e.x, y: e.y }); G.tell(e, .9 * K, { T: .6, tell: dt => { e.fly = 1; e.ang = turn(e.ang, a, 1 - Math.exp(-9 * dt)); }, go: () => { e.vx = Math.cos(a) * 35; e.vy = Math.sin(a) * 35; e.fly = 1; G.emit('zoom', { x: e.x, y: e.y, a, big: 2 }); }, act: () => { if (!e.hitD && this.body(G, e).some(([x, y, s]) => G.threat(x, y, s))) { if (G.strike(D * 1.4, { a }) || h.st === 'dash') e.hitD = 1; } }, next: () => { e.fly = 0; e.vx *= .1; e.vy *= .1; if (--n > 0 && !h.ko) one(); else prowl(e, 1.2); } }); }; one(); }
    }
  };

  /* ---------- 이무기 ---------- */
  const SEG = 24, GAP = .64;
  RU_BOSS.imugi = {
    born(G, e) { e.age = 0; e.x = G.room.x1 + 8; e.y = 12; e.dir = Math.PI * 1.15; e.path = []; for (let i = 0; i < 80; i++) e.path.push([e.x + i * .3, e.y + i * .12]); e.seg = this.lay(e); },
    // the body follows where the head has been
    lay(e) { const L = [[e.x, e.y]]; let d = 0, px = e.x, py = e.y, want = GAP; for (const p of e.path) { let l = Math.hypot(p[0] - px, p[1] - py); while (l > 0 && d + l >= want && L.length < SEG) { const f = (want - d) / l; L.push([px + (p[0] - px) * f, py + (p[1] - py) * f]); want += GAP; } d += l; px = p[0]; py = p[1]; if (L.length >= SEG) break; } while (L.length < SEG) L.push([px, py]); return L; },
    body(G, e) { const L = []; if (e.seg) for (let i = 0; i < SEG; i += i ? 2 : 1) { if (i > 17 && i % 2) continue; L.push([e.seg[i][0], e.seg[i][1], i ? .62 * (1 - i / SEG * .55) : .95]); } return L.length ? L : [[e.x, e.y, 1]]; },
    step(G, e, dt) {
      const h = G.h, r = G.room, K = Kf(G, e), D = e.d, cx = (r.x0 + r.x1) / 2; let sp = 7.2 * (e.rage ? 1.2 : 1), tx = cx + Math.cos(e.age * .9) * 7, ty = 5.4 + Math.sin(e.age * 1.7) * 3.4, tr = 2.7; e.age = (e.age || 0) + dt;
      if (e.st === 'intro') { if (e.t > 3) prowl(e, .3); sp = 9; } else if (e.st === 'down') { sp = .6; ty = 3.4; tr = .5; } else if (e.goal) { [tx, ty] = e.goal; sp = e.gsp || sp; tr = e.gtr || tr; }
      common(G, e, dt, { moves: 1 }); if (e.st === 'prowl') { e.goal = null; e.wait -= dt; if (e.wait <= 0 && !h.ko) this.plan(G, e, K, D); }
      if (!e.line) { const want = Math.atan2(ty - e.y, tx - e.x); let d = (want - e.dir) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; e.dir += Math.max(-tr * dt, Math.min(tr * dt, d)); e.vx = Math.cos(e.dir) * sp; e.vy = Math.sin(e.dir) * sp; } e.x += e.vx * dt; e.y += e.vy * dt; e.face = e.vx > 0 ? 1 : -1; if (!e.path.length || Math.hypot(e.x - e.path[0][0], e.y - e.path[0][1]) > .22) { e.path.unshift([e.x, e.y]); if (e.path.length > 110) e.path.pop(); } e.seg = this.lay(e);
    },
    plan(G, e, K, D) {
      const h = G.h, r = G.room, k = pick(G, e, e.rage ? ['dive', 'dive', 'bolts', 'orbs', 'coil', 'beam', 'beam'] : ['dive', 'dive', 'bolts', 'orbs', 'coil']);
      if (k === 'dive') { let n = e.rage ? 4 : 2, sd = e.x > h.x ? 1 : -1; const out = () => { const y = Math.max(1.6, Math.min(8.8, h.y)); e.goal = [sd > 0 ? r.x1 + 9 : r.x0 - 9, y]; e.gsp = 24; e.gtr = 7; G.tell(e, .62, { T: .02, next: () => { e.line = 1; e.x = sd > 0 ? r.x1 + 8 : r.x0 - 8; e.y = Math.max(1.6, Math.min(8.8, h.y)); e.vx = e.vy = 0; e.dir = sd > 0 ? Math.PI : 0; e.hitD = 0; e.path = []; for (let i = 0; i < 80; i++) e.path.push([e.x + sd * i * .25, e.y + Math.sin(i * .16) * .5]); const a = e.dir; G.warn({ f: 'lane', x: sd > 0 ? r.x1 + .6 : r.x0 - .6, y: e.y, a, len: RU.ROOM + 1.2, w: 1.35, T: .80 * K, by: e.n, quiet: 1 }); G.emit('grr', { x: e.x, y: e.y }); G.tell(e, .80 * K, { T: 1.0, go: () => { e.vx = Math.cos(a) * 38; e.vy = 0; G.emit('zoom', { x: sd > 0 ? r.x1 : r.x0, y: e.y, a, big: 2 }); }, act: () => { e.vy = Math.cos(e.t * 9) * 3.2; if (!e.hitD && this.body(G, e).slice(0, 9).some(([x, y, s]) => G.threat(x, y, s))) { if (G.strike(D * 1.4, { a }) || h.st === 'dash') e.hitD = 1; } }, next: () => { sd = -sd; e.line = 0; if (--n > 0 && !h.ko) out(); else { e.goal = null; prowl(e, 1.0); } } }); } }); }; out(); }
      else if (k === 'bolts') { const n = e.rage ? 11 : 7; G.emit('grr', { x: e.x, y: e.y }); for (let i = 0; i < n; i++) { const x = i % 3 ? r.x0 + 1.5 + G.R() * (RU.ROOM - 3) : h.x + (G.R() - .5) * 1.5, y = i % 3 ? 1.2 + G.R() * 8 : h.y + (G.R() - .5) * 1.5; G.warn({ f: 'ring', x, y, r: 1.8, T: .85 * K + i * .15, d: D, by: e.n, at: () => G.emit('thunder', { x, y, big: 1 }) }); } G.tell(e, .8 * K, { T: n * .15 }); }
      else if (k === 'orbs') { e.goal = [(r.x0 + r.x1) / 2, 7.2]; G.tell(e, .9 * K, { T: 2.3, act: () => { const n = Math.floor(e.t / .085); if (n !== e.shN) { e.shN = n; const m = e.rage ? 3 : 2; for (let i = 0; i < m; i++) { const a = n * .37 + i * TAU / m; G.S.push({ x: e.x, y: e.y, vx: Math.cos(a) * 5.6, vy: Math.sin(a) * 5.6, r: .23, d: D * .45, life: 3.2, k: 'orb', n: G.uid++ }); } if (n % 4 === 0) G.emit('spit', { x: e.x, y: e.y, a: 0 }); } }, next: () => { e.shN = -1; prowl(e, .8); } }); }
      else if (k === 'coil') { const x = Math.max(r.x0 + 4, Math.min(r.x1 - 4, h.x)), y = Math.max(3, Math.min(7.6, h.y)); G.warn({ f: 'ring', x, y, r: 6.6, r0: 1.9, T: 1.25 * K, d: D * 1.3, by: e.n, at: () => G.emit('spin', { x, y, r: 6.4 }) }); G.tell(e, 1.25 * K, { T: .35, tell: () => { const a = e.age * 7; e.goal = [x + Math.cos(a) * 4.4, y + Math.sin(a) * 4.4]; e.gsp = 26; e.gtr = 9; }, next: () => prowl(e, .9) }); }
      else { let a = 0; e.goal = [e.x > h.x ? r.x1 - 2 : r.x0 + 2, h.y > 5 ? 3 : 7.5]; e.gtr = 5; G.tell(e, 1.0 * K, { T: 1.35, tell: () => { a = Math.atan2(h.y - e.y, h.x - e.x); if (!e.bz || e.bz.off) { e.bz = G.warn({ f: 'lane', x: e.x, y: e.y, a, len: 24, w: .85, T: 9, by: e.n, quiet: 1 }); } e.bz.x = e.x; e.bz.y = e.y; e.bz.a = a; e.bz.t = e.t / (1.0 * K) * 8.6; }, go: () => { if (e.bz) e.bz.off = true; e.bz = null; e.beam = { a, s: G.R() < .5 ? 1 : -1 }; G.emit('beam', { x: e.x, y: e.y }); }, act: dt => { e.goal = [e.x + Math.cos(a), e.y + Math.sin(a)]; e.gsp = .5; const b = e.beam; b.a = turn(b.a, Math.atan2(h.y - e.y, h.x - e.x), Math.min(1, dt * .85)); b.t = (b.t || 0) + dt; const dx = h.x - e.x, dy = h.y - e.y, u = dx * Math.cos(b.a) + dy * Math.sin(b.a), v = Math.abs(-dx * Math.sin(b.a) + dy * Math.cos(b.a)); if (u > 0 && v < .85 + h.r * .5) G.strike(D * .8, { a: b.a }); }, next: () => { e.beam = null; prowl(e, 1.1); } }); }
    }
  };

  /* ---------- 크라켄: the arms first, then the eye ---------- */
  RU_BOSS.kraken = {
    born(G, e) { e.x = (G.room.x0 + G.room.x1) / 2; e.y = 5; e.hide = true; e.open = 0; e.zz = 1; e.limbs = []; },
    body(G, e) { return e.open > .6 ? [[e.x, e.y, 2.5]] : [[e.x, -50, .1]]; },
    grow(G, e) { const r = G.room, n = e.rage ? 5 : 4; e.limbs = []; for (let i = 0; i < n; i++) { const l = G.spawn('limb', r.x0 + 2.4 + (RU.ROOM - 4.8) * i / (n - 1), 0); l.fixed = 1; l.st = 'grow'; l.i = i; l.own = e; l.big = true; l.onDead = () => { G.emit('limbcut', { x: l.x, y: 3 }); }; e.limbs.push(l); } G.emit('limbs', { n }); },
    step(G, e, dt) {
      const h = G.h, r = G.room, K = Kf(G, e), D = e.d; if (e.st === 'intro') { if (e.t > 2.8) { this.grow(G, e); prowl(e, 1.2); } return; }
      e.hide = e.open < .5; e.zz = 1 - e.open; const alive = e.limbs.filter(l => !l.dead).length;
      if (e.st !== 'down' && e.st !== 'roar' && !alive && e.limbs.length) { G.cancel(e); G.Z.length = 0; e.st = 'down'; e.t = 0; e.used = false; e.bal = 0; G.stop = .12; G.emit('eye', { x: e.x, y: e.y }); G.emit('break', { x: e.x, y: e.y, n: e.n }); }
      const down = e.st === 'down'; e.open += ((down ? 1 : 0) - e.open) * (1 - Math.exp(-5 * dt)); common(G, e, dt, { hidden: 1, down: 8.5, up: () => { this.grow(G, e); }, rage: () => { for (const l of e.limbs) if (!l.dead) { l.hp = 0; G.kill(l, 0); } e.limbs = []; G.Q.push({ t: 1.6, f: () => { if (!e.dead) this.grow(G, e); } }); } });
      if (e.st === 'prowl') { e.wait -= dt; if (e.wait <= 0 && !h.ko) this.plan(G, e, K, D); }
    },
    plan(G, e, K, D) {
      const h = G.h, r = G.room, k = pick(G, e, e.rage ? ['rain', 'gaze', 'gaze', 'whirl', 'rows'] : ['rain', 'gaze', 'rows']);
      if (k === 'rain') { const n = e.rage ? 7 : 5; for (let i = 0; i < n; i++) { const x = i % 2 ? r.x0 + 1.5 + G.R() * (RU.ROOM - 3) : h.x + (i ? (G.R() - .5) * 4 : 0); G.warn({ f: 'lane', x, y: RU.H + 1.4, a: -Math.PI / 2, len: 12.6, w: .95, T: .95 * K + i * .2, d: D, by: e.n, at: () => G.emit('limbslam', { x }) }); } G.tell(e, .9 * K, { T: n * .2 }); }
      else if (k === 'gaze') { const n = e.rage ? 7 : 5; G.emit('grr', { x: e.x, y: e.y }); for (let i = 0; i < n; i++) G.Q.push({ t: i * .30 * K, f: () => { if (e.dead || e.st === 'down' || h.ko) return; const x = h.x + h.vx * .25, y = Math.max(.8, Math.min(9.6, h.y + h.vy * .25)); G.warn({ f: 'ring', x, y, r: 1.75, T: .72 * K, d: D, by: e.n, at: () => G.emit('gaze', { x, y, x0: e.x, y0: 8 }) }); } }); G.tell(e, .6, { T: n * .30 * K + .5 }); }
      else if (k === 'rows') { const me = h.y < 5.2 ? 0 : 1, y = me ? 7.9 : 2.5; G.warn({ f: 'lane', x: r.x0 - 1.4, y, a: 0, len: RU.ROOM + 2.8, w: 2.5, T: 1.2 * K, d: D * 1.2, by: e.n, at: () => G.emit('limbsweep', { y, x: e.x, x0: r.x0, x1: r.x1, big: 1 }) }); G.tell(e, 1.2 * K, { T: .6 }); }
      else { const x = (r.x0 + r.x1) / 2, y = 5.2; G.emit('whirlpool', { x, y }); G.tell(e, .5, { T: 3.0, act: dt => { if (h.st !== 'dash') { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy) || 1; h.x += dx / d * 3.6 * dt; h.y += dy / d * 3.6 * dt; } const n = Math.floor(e.t / .34); if (n !== e.shN) { e.shN = n; for (let i = 0; i < 6; i++) { const a = n * .5 + i * TAU / 6; G.S.push({ x, y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, r: .26, d: D * .5, life: 3, k: 'ink', n: G.uid++ }); } } }, next: () => { e.shN = -1; prowl(e, .8); } }); }
    }
  };
  // an arm of the kraken: it stands in the street and falls to one side
  RU_BOSS.limb = { born() {}, body(G, e) { const k = e.up == null ? 0 : e.up, L = []; for (let i = 0; i < 5; i++) L.push([e.x + (e.lean || 0) * i * i * .16, (.4 + i * 1.45) * k, .82 - i * .08]); return L; }, step(G, e, dt) { e.y = 3; if (e.st === 'in' || e.st === 'grow') { e.st = 'grow'; e.up = Math.min(1, (e.up || 0) + dt * 1.6); if (e.up >= 1) { e.st = 'stand'; e.wait = 1 + G.R() * 2.4 + e.i * .4; } return; } if (e.st === 'stun') e.st = 'stand'; const h = G.h, D = e.d; if (e.st === 'stand') { e.lean = (e.lean || 0) * Math.exp(-4 * dt) + Math.sin(G.t * 1.6 + e.i) * .01; e.wait -= dt; if (e.wait <= 0 && !h.ko && Math.abs(h.x - e.x) < 7.5) { const s = h.x > e.x ? 1 : -1; e.sd = s; G.warn({ f: 'lane', x: e.x, y: 1.5, a: s > 0 ? 0 : Math.PI, len: 6.8, w: 1.5, T: .82, d: D, by: e.n, at: () => { e.st = 'fall'; e.t = 0; G.emit('limbfall', { x: e.x + s * 3.4, y: .4, s }); } }); e.st = 'aim'; e.t = 0; } } else if (e.st === 'aim') { e.lean += (-e.sd * .5 - e.lean) * (1 - Math.exp(-5 * dt)); if (e.t > 1.4) { e.st = 'stand'; e.wait = 1.5; } } else if (e.st === 'fall') { e.lean += ((e.t < .5 ? e.sd * 3.4 : 0) - e.lean) * (1 - Math.exp(-(e.t < .5 ? 26 : 5) * dt)); if (e.t > 1.1) { e.st = 'stand'; e.wait = (e.own && e.own.rage ? 1.4 : 2.4) + G.R() * 2; } } } };
})();
/* ---------- who lives where: every place has fish of its own. They move and bite like one of the kinds in rush.js; only the body is another ---------- */
for (const [k, b, o] of [
  // crowds
  ['fkono', 'iwashi', { id: 'konoshiro' }], ['fgisu', 'iwashi', { id: 'shirogisu', s: 1.05 }], ['flamp', 'iwashi', { id: 'd_lantern' }], ['fbora', 'iwashi', { id: 'bora', s: 1.05 }], ['fika', 'iwashi', { id: 'surumeika@15', s: 1.05 }], ['fbing', 'iwashi', { id: 'wakasagi' }],
  // darters
  ['konoshiro', 'maaji'], ['shirogisu', 'maaji'], ['d_lantern', 'maaji'], ['bora', 'maaji', { s: 1.35 }], ['hokke', 'maaji', { s: 1.3 }], ['wakasagi', 'maaji'], ['nishin', 'maaji'], ['d_snail', 'maaji', { s: 1.3 }],
  // rushers
  ['buri', 'saba', { s: 1.6 }], ['suzuki', 'saba', { s: 1.55 }], ['sawara', 'tachiuo', { s: 1.9 }], ['d_viper', 'saba', { s: 1.5 }],
  // biters
  ['kurosoi', 'mebaru', { s: 1.45 }], ['mejina', 'mebaru', { s: 1.45 }], ['d_gulper', 'mebaru', { s: 1.9 }], ['d_amph', 'mebaru'],
  // shooters
  ['surumeika', 'aoriika', { id: 'surumeika@15' }], ['kouika', 'aoriika', { id: 'kouika@14', s: 1.4 }], ['kouika2', 'aoriika', { id: 'kouika@12', s: 1.4 }], ['d_vamp', 'aoriika', { s: 1.45 }], ['d_bigfin', 'aoriika', { s: 1.7 }],
  // those that burst
  ['aigo', 'kusafugu', { s: 1.4 }], ['onioko', 'kusafugu'], ['d_blob', 'kusafugu'], ['d_seapig', 'kusafugu'],
  // the heavy ones
  ['madara', 'ishidai', { s: 2.1 }], ['kue', 'ishidai', { s: 2.15 }], ['kanpachi', 'ishidai', { s: 2.1 }], ['hiramasa', 'ishidai', { s: 2.2 }], ['taimen', 'ishidai', { s: 2.3 }], ['d_hammer', 'd_angler', { s: 2.6 }], ['d_goblin', 'd_angler', { s: 2.6 }], ['d_coela', 'd_angler', { s: 2.2 }],
  // the great ones of the outer sea
  ['shark2', 'shark', { id: 'shark@14', dye: 14 }], ['squid2', 'squid', { id: 'squid', dye: 15 }], ['imugi2', 'imugi', { id: 'imugi', dye: 12, hp: 610 }], ['kraken2', 'kraken', { id: 'kraken', dye: 13, hp: 450 }]
]) RU_FOE[k] = Object.assign({}, RU_FOE[b], { id: k }, o);
