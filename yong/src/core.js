/* ===== 멸치에서 용까지 — the rules. No pictures and no page here, so bots can play it alone. =====
   eat what is smaller, flee from what is bigger, grow from anchovy to dragon; eight of them in one sea that goes round */
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const WX = 380, DEEP = -132; /* the sea: this wide, then it starts again; this deep */
const wrapX = x => ((x % WX) + WX) % WX, near = (a, b) => { const d = a - b; return d - WX * Math.round(d / WX); };

/* the way up: L length, xp what it takes to get here, v speed, hp, bite, view: how wide the picture is, zr: reach of the shock */
const ST = [
  { id: 'anchovy', L: 1.7, xp: 0, v: 8.8, hp: 50, bite: 16, view: 11.5, zr: 4.2, k: 7 },
  { id: 'mackerel', L: 2.7, xp: 42, v: 10.8, hp: 95, bite: 30, view: 14.5, zr: 5.4, k: 6.5 },
  { id: 'knifejaw', L: 3.9, xp: 150, v: 11, hp: 180, bite: 56, view: 18.5, zr: 7, k: 6 },
  { id: 'tuna', L: 5.9, xp: 370, v: 14.5, hp: 290, bite: 88, view: 24, zr: 9, k: 5 },
  { id: 'shark', L: 8.8, xp: 800, v: 15, hp: 460, bite: 150, view: 31, zr: 12, k: 4.4 },
  { id: 'imugi', L: 12.5, xp: 1650, v: 17.5, hp: 800, bite: 230, view: 41, zr: 17, k: 4.2, long: 24 },
  { id: 'dragon', L: 19, xp: 3200, v: 24, hp: 5000, bite: 900, view: 54, zr: 26, k: 4, long: 36 }
];
/* what there is to eat: L length, xp, from–to depth, n: how many together, sp: speed */
const PREY = [
  { id: 'fry', L: .8, xp: 2, d: [3, 60], n: [9, 15], sp: 3, c: 12 },
  { id: 'anchovy', L: 1.25, xp: 3.4, d: [4, 62], n: [9, 15], sp: 4.4, c: 10 },
  { id: 'halfbeak', L: 2.0, xp: 6.5, d: [2, 22], n: [4, 7], sp: 6, c: 4 },
  { id: 'horse', L: 1.9, xp: 7, d: [12, 70], n: [6, 10], sp: 5.4, c: 7 },
  { id: 'rockfish', L: 2.2, xp: 10, d: [30, 110], n: [3, 6], sp: 4, c: 5 },
  { id: 'filefish', L: 2.3, xp: 11, d: [34, 100], n: [2, 5], sp: 3.6, c: 4 },
  { id: 'blackbream', L: 3.1, xp: 19, d: [30, 110], n: [3, 5], sp: 6, c: 5 },
  { id: 'redbream', L: 3.3, xp: 23, d: [40, 118], n: [2, 5], sp: 6, c: 5 },
  { id: 'squid', L: 3.2, xp: 26, d: [55, 124], n: [4, 7], sp: 7, c: 4 },
  { id: 'yellowtail', L: 4.5, xp: 44, d: [34, 112], n: [3, 5], sp: 9, c: 5 },
  { id: 'octopus', L: 3.9, xp: 52, d: [80, 126], n: [1, 1], sp: 4, c: 4 },
  { id: 'angler', L: 3.6, xp: 48, d: [96, 126], n: [1, 2], sp: 3, c: 4 },
  { id: 'sunfish', L: 5.0, xp: 85, d: [24, 80], n: [1, 1], sp: 2.4, c: 3 }
];
const PI = {}; PREY.forEach((p, i) => { PI[p.id] = i; });
const BEAST = [{ id: 'shark', L: 8.2, hp: 420, xp: 190, v: 12, c: 4, d: [22, 90] }];
const EAT = .64, TIME = 180, ORB_AT = 116, HOLD = 10, REIGN = 20;
/* the bottom of the sea; goes round without a seam */
const floorY = x => { const a = x / WX * TAU; let y = DEEP + 7 * Math.sin(a * 5 + 1) + 4 * Math.sin(a * 11 + 2) + 2 * Math.sin(a * 23); for (const [c, w, h] of HILLS) { const d = near(x, c) / w; y += h * Math.exp(-d * d * d * d * .9 - d * d * .4); } return y; };
const HILLS = [[52, 15, 74], [128, 24, 46], [206, 13, 88], [262, 26, 40], [334, 17, 66]];
/* seaweed that hides whoever is inside: x, half width, top, bottom */
const WEED = [[24, 8, -60], [98, 9, -70], [176, 8, -64], [292, 10, -60], [360, 8, -62]];
const inWeed = (x, y) => { for (const [c, w, t] of WEED) if (Math.abs(near(x, c)) < w && y < t && y > floorY(x)) return true; return false; };

class Sea {
  constructor(o = {}) {
    this.R = o.rnd || Math.random; this.t = 0; this.ev = []; this.A = []; this.S = []; this.B = []; this.K = []; this.D = []; this.boats = []; this.orb = null; this.over = null; this.level = o.level || 0; this.id = 1; this.first = !!o.first; this.T = o.time || TIME;
    const names = o.names || []; for (let i = 0; i < 8; i++) { const a = this.actor(i, names[i] || 'P' + i); this.A.push(a); if (i || o.auto) a.ai = this.mind(i, o); }
    for (const p of PREY) for (let i = 0; i < p.c; i++) this.school(PI[p.id]);
    for (let i = 0; i < 88; i++) this.cloud(null, i < 16); for (const b of BEAST) for (let i = 0; i < b.c; i++) this.beast(b, i);
    for (let i = 0; i < 6; i++) this.boats.push(this.boat(i));
    for (const a of this.A) this.place(a, true);
  }
  say(k, o = {}) { o.k = k; this.ev.push(o); }
  rr(a, b) { return a + this.R() * (b - a); }
  get me() { return this.A[0]; }

  /* ---------- who is there ---------- */
  actor(i, name) { return { i, name, x: 0, y: -12, vx: 0, vy: 0, dx: i % 2 ? 1 : -1, dy: 0, st: 0, xp: 0, hp: ST[0].hp, L: ST[0].L * .9, dash: 3, dashT: 0, zap: 0, stun: 0, inv: 2, evo: 0, dead: 0, kills: 0, deaths: 0, ate: 0, combo: 0, comboT: 0, hurt: 0, biteT: 0, hold: 0, streak: 0, streakT: 0, fast: 0, air: 0, hook: null, hidden: 0, joints: null, inp: { x: 0, y: 0, dash: 0, zap: 0 }, born: 0, best: 0, ph: this.R() * 9, pop: 0, nem: -1 }; }
  mind(i, o) { const lv = this.level, s = clamp((o.skill ?? .28 + lv * .09) + (this.R() - .5) * .3, .05, 1); return { s, brave: this.R(), gain: clamp(.62 + lv * .06 + (this.R() - .5) * .3, .45, 1.25) * (this.first ? .8 : 1), nt: this.R() * .3, mode: '', tx: 0, ty: 0, far: 0 }; }
  place(a, start) { let bx = 0, by = -14, bd = -1; for (let k = 0; k < 14; k++) { const x = start ? a.i * WX / 8 + this.rr(-9, 9) : this.rr(0, WX), y = -this.rr(7, a.st > 2 ? 55 : 24); let d = 99; for (const b of this.A) if (b !== a && !b.dead && b.L > a.L * 1.05) d = Math.min(d, Math.hypot(near(x, b.x), y - b.y)); for (const b of this.B) d = Math.min(d, Math.hypot(near(x, b.x), y - b.y)); if (y < floorY(x) + 6) d = -1; if (d > bd) { bd = d; bx = x; by = y; } } a.x = wrapX(bx); a.y = by; a.vx = a.vy = 0; a.joints = null; }
  school(k, far) { const p = PREY[k], x = this.spot(far), d = this.rr(p.d[0], p.d[1]), y = Math.max(-d, floorY(x) + 5), n = Math.round(this.rr(p.n[0], p.n[1])), dir = this.R() < .5 ? -1 : 1, s = { k, x, y, vx: dir * p.sp * .45, vy: 0, dir, f: [], t: this.R() * 9, fear: 0 }; for (let i = 0; i < n; i++) { const a = i * 2.4, r = p.L * .62 * Math.sqrt(i); s.f.push({ k, L: p.L * this.rr(.9, 1.1), x: wrapX(x + Math.cos(a) * r), y: y + Math.sin(a) * r * .7, ox: Math.cos(a) * r, oy: Math.sin(a) * r * .7, vx: s.vx, vy: 0, dx: dir, dy: 0, stun: 0, ph: this.R() * 9, gold: 0, s }); } if (this.R() < .05) s.f[0].gold = 1; this.S.push(s); return s; }
  /* somewhere no one is looking */
  spot(far) { let x = this.rr(0, WX); if (far) for (let i = 0; i < 9; i++) { const m = this.A[0]; if (Math.abs(near(x, m.x)) > ST[m.st].view * .75 + 6) break; x = this.rr(0, WX); } return wrapX(x); }
  /* little shrimps: in clouds, on strings, and arcs over the water */
  cloud(c, top, far) { const x = this.spot(far), q = this.R(), n = q < .45 ? 14 : 12, b = []; let y = top ? 0 : -Math.pow(this.R(), 1.35) * 92 - 4; y = Math.max(y, floorY(x) + 4); const d = this.R() < .5 ? -1 : 1, am = this.rr(.8, 2.6), w = this.rr(.35, .7); for (let i = 0; i < n; i++) { let bx, by; if (top) { const u = i / (n - 1) * 2 - 1; bx = x + u * 6.5; by = 5.2 * (1 - u * u) + .5; } else if (q < .45) { const r = .62 * Math.sqrt(i + .3); bx = x + Math.cos(i * 2.4) * r; by = y + Math.sin(i * 2.4) * r; } else { bx = x + (i - n / 2) * .95 * d; by = y + Math.sin(i * w) * am; } b.push({ x: wrapX(bx), y: top ? by : Math.min(-1, Math.max(by, floorY(bx) + 1)), on: 1, ph: this.R() * 9 }); } if (c) Object.assign(c, { x, y, b, n, top, t: 0 }); else this.K.push({ x, y, b, n, top, t: 0 }); }
  beast(b, i) { const x = (i + .5) * WX / b.c + this.rr(-20, 20), y = Math.max(-this.rr(b.d[0], b.d[1]), floorY(x) + 9); this.B.push({ b, x: wrapX(x), y, vx: b.v * .4, vy: 0, dx: 1, dy: 0, hp: b.hp, L: b.L * this.rr(.94, 1.08), tx: x, ty: y, t: 0, prey: null, rest: 0, stun: 0, hurt: 0, biteT: 0, ph: this.R() * 9, dead: 0 }); }
  boat(i) { const x = (i + .35) * WX / 6 + this.rr(-12, 12); return { x: wrapX(x), vx: this.rr(.6, 1.2) * (i % 2 ? 1 : -1), sunk: 0, t: this.R() * 9, hx: x, hy: -this.rr(11, 30), len: 0, c: null, pull: 0, bait: 1, bt: 0 }; }

  /* ---------- time ---------- */
  step(dt) {
    if (this.over && this.over.done) return; dt = Math.min(dt, .05); this.t += dt; const t = this.t;
    for (const a of this.A) this.live(a, dt); this.eat(dt); this.fights(dt); this.swim(dt); this.hunt(dt); this.fish(dt); this.drops(dt); this.pearl(dt); this.reign(dt);
    for (const c of this.K) { if (c.n <= 0) { c.t += dt; if (c.t > 3) this.cloud(c, c.top, true); } }
    /* the food comes back */
    if ((this.ft = (this.ft || 0) + dt) > .5) { this.ft = 0; for (let i = this.S.length - 1; i >= 0; i--) if (!this.S[i].f.length) { const k = this.S[i].k; this.S.splice(i, 1); this.school(k, true); } }
    if (t >= this.T && !this.over) this.end(this.rank()[0], false);
    if (this.over) { this.over.t += dt; if (this.over.t > (this.over.up ? 7 : 2.2)) this.over.done = true; }
  }
  rank() { return this.A.slice().sort((a, b) => (b.st === 6) - (a.st === 6) || b.xp - a.xp); }
  end(w, up) { if (this.over) return; this.over = { w, up, t: 0 }; this.say('over', { a: w, up }); }

  /* ---------- one of the eight ---------- */
  size(a) { const s = ST[a.st], n = ST[a.st + 1], q = n ? clamp((a.xp - s.xp) / (n.xp - s.xp)) : 1; return s.L * (.9 + .24 * q); }
  live(a, dt) {
    const s = ST[a.st]; a.pop = Math.max(0, a.pop - dt * 4); a.hurt = Math.max(0, a.hurt - dt * 3); a.inv = Math.max(0, a.inv - dt); a.biteT = Math.max(0, a.biteT - dt); a.fast = Math.max(0, a.fast - dt); a.comboT -= dt; if (a.comboT <= 0) a.combo = 0; a.streakT -= dt; if (a.streakT <= 0) a.streak = 0; a.zap = Math.max(0, a.zap - dt);
    if (a.dead > 0) { a.dead -= dt; if (a.dead <= 0) { a.dead = 0; this.place(a); a.inv = 2.6; a.hp = ST[a.st].hp; a.L = this.size(a); this.say('back', { a }); } return; }
    if (a.evo > 0) { a.evo -= dt; a.vx *= Math.exp(-4 * dt); a.vy *= Math.exp(-4 * dt); a.x = wrapX(a.x + a.vx * dt); a.y += a.vy * dt; if (a.evo <= 0) { a.evo = 0; a.inv = 1.1; this.say('evolved', { a }); this.push(a, s.zr * 1.1); } this.chain(a, dt); return; }
    if (a.ai) this.think(a, dt); const I = a.inp; a.dash = Math.min(3, a.dash + dt / (a.st === 6 ? .8 : 2.3)); a.hp = Math.min(s.hp, a.hp + s.hp * .022 * dt); a.L += (this.size(a) - a.L) * (1 - Math.exp(-5 * dt)); a.hidden = inWeed(a.x, a.y) ? 1 : 0;
    const wet = a.y < 0; if (a.stun > 0) a.stun -= dt; if (I.zap && a.zap <= 0 && a.stun <= 0) this.shock(a); I.zap = 0;
    if (I.dash && a.dash >= 1 && a.dashT <= 0 && a.stun <= 0 && (wet || a.st === 6)) { a.dash--; a.dashT = .34; a.biteT = Math.min(a.biteT, .05); const l = Math.hypot(I.x, I.y); if (l > .1) { a.dx = I.x / l; a.dy = I.y / l; } this.say('dash', { a }); } I.dash = 0;
    let l = Math.hypot(I.x, I.y), ix = I.x, iy = I.y; if (l > 1) { ix /= l; iy /= l; l = 1; } const hold = this.orb && this.orb.h === a; let sp = s.v * (a.fast > 0 ? 1.45 : 1) * (hold ? .93 : 1) * (a.frenzy > 0 ? 1.18 : 1); if (a.frenzy > 0) a.frenzy -= dt;
    if (a.hook) { /* caught on a line: it goes up */ const b = a.hook; sp *= .35; }
    if (a.stun > 0) { const q = Math.exp(-3 * dt); a.vx *= q; a.vy *= q; if (wet) a.vy += .6 * dt; }
    else if (wet || a.st === 6) { if (a.dashT > 0) { a.dashT -= dt; const dv = s.v * 2.75; a.vx += (a.dx * dv - a.vx) * (1 - Math.exp(-22 * dt)); a.vy += (a.dy * dv - a.vy) * (1 - Math.exp(-22 * dt)); } else { const q = 1 - Math.exp(-s.k * (l > .05 ? 1 : .45) * dt); a.vx += (ix * sp - a.vx) * q; a.vy += (iy * sp - a.vy) * q; } }
    if (!wet && a.st !== 6) { a.vy -= 27 * dt; a.vx += ix * 9 * dt; }
    const was = a.y; a.x = wrapX(a.x + a.vx * dt); a.y += a.vy * dt; if ((was < 0) !== (a.y < 0) && Math.abs(a.vy) > 3) this.say('splash', { x: a.x, v: Math.abs(a.vy), s: a.L, a }); if (a.y > 0) a.air += dt; else a.air = 0;
    const fl = floorY(a.x) + a.L * .13 + .3; if (a.y < fl) { a.y = fl; if (a.vy < 0) a.vy *= -.2; } if (a.y > 60) { a.y = 60; a.vy = Math.min(0, a.vy); }
    const v = Math.hypot(a.vx, a.vy); if (v > .6) { const q = 1 - Math.exp(-(13 - a.st) * dt); let nx = a.dx + (a.vx / v - a.dx) * q, ny = a.dy + (a.vy / v - a.dy) * q; if (a.stun <= 0) { const n = Math.hypot(nx, ny) || 1; a.dx = nx / n; a.dy = ny / n; } }
    a.hx = a.x + a.dx * a.L * (s.long ? .04 : .40); a.hy = a.y + a.dy * a.L * (s.long ? .04 : .40); this.chain(a, dt);
  }
  /* the long ones drag their body behind them */
  chain(a, dt) { const n = ST[a.st].long; if (!n) { a.joints = null; return; } const gap = a.L * (a.st === 6 ? 2.0 : 1.7) / n; if (!a.joints || a.joints.length !== n) { a.joints = []; for (let i = 0; i < n; i++) a.joints.push([a.x - a.dx * gap * i, a.y - a.dy * gap * i]); } const J = a.joints; J[0][0] = a.x; J[0][1] = a.y; for (let i = 1; i < n; i++) { let ex = near(J[i][0], J[i - 1][0]), ey = J[i][1] - J[i - 1][1]; const wob = Math.sin(this.t * 3.2 - i * .55 + a.ph) * gap * .09; const l = Math.hypot(ex, ey) || 1; ex /= l; ey /= l; J[i][0] = J[i - 1][0] + ex * gap - ey * wob; J[i][1] = J[i - 1][1] + ey * gap + ex * wob; const f = floorY(J[i][0]) + a.L * .07; if (J[i][1] < f) J[i][1] = f; } }
  /* how big its mouth is */
  mouth(a) { return .34 + a.L * .17 + (a.frenzy > 0 ? a.L * .12 : 0) + (a.dashT > 0 ? a.L * .05 : 0); }
  gain(a, xp, x, y) { if (a.ai) xp *= a.ai.gain; a.xp += xp; a.best = Math.max(a.best, a.xp); this.up(a); }
  up(a) { const n = ST[a.st + 1]; if (n && a.st < 5 && a.xp >= n.xp && !a.evo && !a.dead) { a.st++; a.evo = a.i ? .55 : 1.0; a.hp = ST[a.st].hp; a.dash = 3; a.zap = 0; a.hook = null; a.inv = 2; this.say('evolve', { a }); } }
  took(a) { a.ate++; a.pop = 1; a.combo = a.comboT > 0 ? a.combo + 1 : 1; a.comboT = 1.5; a.zap = Math.max(0, a.zap - .14); if (a.combo === 18 && !(a.frenzy > 0)) { a.frenzy = 5; this.say('frenzy', { a }); } }

  /* ---------- eating ---------- */
  eat(dt) {
    for (const a of this.A) {
      if (a.dead || a.evo || a.stun > 0) continue; const m = this.mouth(a), m2 = m * 2.1, hx = a.hx, hy = a.hy; const see = a.L * 1.2 + 8;
      for (const c of this.K) { if (c.n <= 0 || Math.abs(near(c.x, hx)) > see + 9 || !c.top && Math.abs(c.y - hy) > see + 9) continue; if (a.st > 3) { /* too big for shrimps: they are just sucked in */ } for (const b of c.b) { if (!b.on) continue; const ex = near(b.x, hx), ey = b.y - hy, d = ex * ex + ey * ey; if (d < (m + .32) * (m + .32)) { b.on = 0; c.n--; this.took(a); this.say('krill', { a, x: b.x, y: b.y }); this.gain(a, 1.05); } else if (d < m2 * m2) { const q = Math.sqrt(d) || 1, v = 16 * dt; b.x = wrapX(b.x - ex / q * v); b.y -= ey / q * v; } } }
      for (const s of this.S) { if (Math.abs(near(s.x, hx)) > see + 12 || Math.abs(s.y - hy) > see + 12) continue; for (let i = s.f.length - 1; i >= 0; i--) { const f = s.f[i]; if (f.L > a.L * EAT) continue; const ex = near(f.x, hx), ey = f.y - hy, r = m + f.L * .30; if (ex * ex + ey * ey < r * r) { s.f.splice(i, 1); this.took(a); const p = PREY[f.k], xp = p.xp * (f.gold ? 10 : 1); this.say('eat', { a, x: f.x, y: f.y, s: p.id, L: f.L, gold: f.gold, xp, dx: f.dx, dy: f.dy }); this.gain(a, xp); } } }
    }
  }
  /* ---------- the eight among themselves, and the beasts ---------- */
  tail(o, k) { if (o.joints) return o.joints[Math.min(o.joints.length - 1, Math.round(o.joints.length * (.22 + .2 * k)))]; return [o.x - o.dx * o.L * (.08 + .12 * k), o.y - o.dy * o.L * (.08 + .12 * k)]; }
  fights(dt) {
    const all = this.A.concat(this.B); for (const a of all) { if (a.dead || a.evo || a.stun > 0 || a.biteT > 0) continue; const beast = !!a.b, hx = beast ? a.x + a.dx * a.L * .42 : a.hx, hy = beast ? a.y + a.dy * a.L * .42 : a.hy, m = beast ? a.L * .2 : this.mouth(a);
      for (const o of all) { if (o === a || o.dead || o.evo || beast && o.b || o.inv > 0) continue; const cx = near(o.x, hx), cy = o.y - hy; if (Math.abs(cx) + Math.abs(cy) > m + o.L * 2.4) continue; const small = o.L < a.L * EAT || a.st === 6 && !(o.st === 6);
        if (small) { const r = m + o.L * .32; let hit = cx * cx + cy * cy < r * r; if (!hit && o.joints) for (let k = 2; k < o.joints.length; k += 4) { const ex = near(o.joints[k][0], hx), ey = o.joints[k][1] - hy; if (ex * ex + ey * ey < r * r * .6) { hit = true; break; } } if (hit) { this.kill(o, a, true); a.biteT = .25; break; } continue; }
        let b = null; for (let k = 0; k < 4; k++) { const q = this.tail(o, k), ex = near(q[0], hx), ey = q[1] - hy, r = m * .9 + o.L * .10; if (ex * ex + ey * ey < r * r) { b = q; break; } } if (b && !(o.hurt > .25)) { const dash = a.dashT > 0, dm = (beast ? 95 : ST[a.st].bite) * (dash ? 1.6 : 1) * (a.ai ? .6 + .35 * a.ai.s : 1); o.hp -= dm; o.hurt = 1; o.fast = .75; o.by = a; o.byT = this.t; a.biteT = .5; const ix = a.dx, iy = a.dy; o.vx += ix * 9; o.vy += iy * 9; a.vx *= .2; a.vy *= .2; this.say('bite', { a, o, x: b[0], y: b[1], dash, dm }); if (this.orb && this.orb.h === o) this.letGo(o); if (o.hp <= 0) this.kill(o, a, false); else if (!o.b) this.spill(o, .035, 4); break; } } }
  }
  spill(o, part, n) { const v = Math.max(3, o.xp * part) / n; if (o.xp > 0) o.xp = Math.max(ST[o.st].xp, o.xp - v * n); for (let i = 0; i < n; i++) this.drop(o.x, o.y, v, o); }
  drop(x, y, v, from) { const a = this.R() * TAU, s = this.rr(4, 11); this.D.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, v, t: 0, from, ph: this.R() * 9 }); }
  kill(o, a, whole) {
    const xp = o.b ? o.b.xp : Math.max(14, o.xp), n = o.b ? 12 : 8 + o.st * 3, share = o.b ? 1 : .42; if (this.orb && this.orb.h === o) this.letGo(o); for (let i = 0; i < n; i++) this.drop(o.x + this.rr(-1, 1) * o.L * .3, o.y + this.rr(-1, 1) * o.L * .2, xp * share / n, null); o.stun = 0; o.hook = null;
    if (!a.b) { a.kills++; a.streak = a.streakT > 0 ? a.streak + 1 : 1; a.streakT = 9; a.pop = 1; this.gain(a, xp * .12); a.hp = Math.min(ST[a.st].hp, a.hp + ST[a.st].hp * .3); }
    this.say('kill', { o, a, x: o.x, y: o.y, whole, n: a.streak || 0, L: o.L, st: o.st, s: o.b ? o.b.id : ST[o.st].id, rev: !o.b && !a.b && a.nem === o.i });
    if (o.b) { o.dead = 1; o.re = 16; return; } if (!a.b) { if (a.nem === o.i) a.nem = -1; o.nem = a.i; } o.deaths++; this.fall(o);
  }
  /* beaten: one step down */
  fall(o) { o.was = o.st; if (o.st < 6) { o.st = Math.max(0, o.st - 1); o.xp = ST[o.st].xp + (ST[o.st + 1].xp - ST[o.st].xp) * .35; } o.hp = ST[o.st].hp; o.dead = o.i ? 2.6 : 2.2; o.hold *= .5; o.frenzy = 0; o.combo = 0; o.joints = null; }
  push(a, r) { for (const o of this.A.concat(this.B)) { if (o === a || o.dead) continue; const ex = near(o.x, a.x), ey = o.y - a.y, d = Math.hypot(ex, ey) || 1; if (d < r) { const k = (1 - d / r) * 26; o.vx += ex / d * k; o.vy += ey / d * k; if (o.biteT != null) o.biteT = .4; } } for (const s of this.S) for (const f of s.f) { const ex = near(f.x, a.x), ey = f.y - a.y, d = Math.hypot(ex, ey) || 1; if (d < r) { f.vx += ex / d * 14; f.vy += ey / d * 14; } } }
  /* the shock: whatever is near cannot move for a moment */
  shock(a) { const s = ST[a.st], r = s.zr, hit = []; a.zap = a.st === 6 ? 1.6 : 8; const T = .9 + a.st * .09; for (const q of this.S) { if (Math.abs(near(q.x, a.x)) > r + 9) continue; for (const f of q.f) { const d = Math.hypot(near(f.x, a.x), f.y - a.y); if (d < r + f.L * .3) { f.stun = T + .5; hit.push([f.x, f.y, d]); } } } for (const o of this.A.concat(this.B)) { if (o === a || o.dead || o.evo || o.inv > 0) continue; const d = Math.hypot(near(o.x, a.x), o.y - a.y); if (d < r + o.L * .3) { const big = o.L > a.L * 1.5; o.stun = Math.max(o.stun, big ? T * .55 : T); o.hurt = .2; if (a.st >= 5) { o.hp -= a.st === 6 ? 260 : 70; if (o.hp <= 0) { this.kill(o, a, false); } } hit.unshift([o.x, o.y, d]); if (this.orb && this.orb.h === o) this.letGo(o); } } this.say('zap', { a, r, hit }); return hit; }
  drops(dt) { let j = 0; for (const d of this.D) { d.t += dt; if (d.t > 14) continue; const q = Math.exp(-2.2 * dt); d.vx *= q; d.vy *= q; if (d.y > 0) d.vy -= 20 * dt; let best = null, bd = 1e9; if (d.t > .35) for (const a of this.A) { if (a.dead || a.evo || a === d.from && d.t < 1.2) continue; const ex = near(d.x, a.hx), ey = d.y - a.hy, l = Math.hypot(ex, ey), m = this.mouth(a); if (l < m + 3.2 + a.L * .4 && l < bd) { bd = l; best = a; if (l < m + .35) { this.say('orb', { a, x: d.x, y: d.y, v: d.v }); a.pop = Math.max(a.pop, .5); a.comboT = Math.max(a.comboT, .9); this.gain(a, d.v); d.t = 99; break; } } } if (d.t > 90) continue; if (best) { const ex = near(d.x, best.hx), ey = d.y - best.hy, l = bd || 1, v = 9 + 60 / (1 + l); d.vx += (-ex / l * v - d.vx) * (1 - Math.exp(-9 * dt)); d.vy += (-ey / l * v - d.vy) * (1 - Math.exp(-9 * dt)); } d.x = wrapX(d.x + d.vx * dt); d.y += d.vy * dt; this.D[j++] = d; } this.D.length = j; }

  /* ---------- the little ones ---------- */
  swim(dt) {
    for (const s of this.S) { const p = PREY[s.k]; s.t += dt; if (!s.f.length) continue; let fx = 0, fy = 0, fear = 0; for (const a of this.A) { if (a.dead || a.L * EAT < p.L * .9) continue; const ex = near(s.x, a.x), ey = s.y - a.y, d = Math.hypot(ex, ey), r = 5.5 + a.L * .55 - (a.hidden ? 3 : 0); if (d < r) { const k = (1 - d / r); fx += ex / (d || 1) * k; fy += ey / (d || 1) * k; fear = Math.max(fear, k); } } s.fear += (fear - s.fear) * (1 - Math.exp(-4 * dt)); if (this.R() < dt * .12) s.dir *= -1; const sp = p.sp; let wx = s.dir * sp * .42, wy = Math.sin(s.t * .5 + s.k) * sp * .12; if (fear > .02) { const l = Math.hypot(fx, fy) || 1; wx = fx / l * sp * 1.15; wy = fy / l * sp * 1.0; } const q = 1 - Math.exp(-2.6 * dt); s.vx += (wx - s.vx) * q; s.vy += (wy - s.vy) * q; s.x = wrapX(s.x + s.vx * dt); s.y += s.vy * dt; const lo = Math.max(floorY(s.x) + 3.5, -p.d[1] - 8), hi = -Math.max(1.6, p.d[0] * .5); if (s.y < lo) { s.y = lo; s.vy = Math.abs(s.vy); } if (s.y > hi) { s.y = hi; s.vy = -Math.abs(s.vy); }
      for (const f of s.f) { if (f.stun > 0) { f.stun -= dt; f.vx *= Math.exp(-3 * dt); f.vy *= Math.exp(-3 * dt); f.y += .25 * dt; } else { let tx = s.vx + near(s.x + f.ox * (1 + s.fear * .9), f.x) * 1.5, ty = s.vy + (s.y + f.oy * (1 + s.fear * .9) + Math.sin(s.t * 1.7 + f.ph) * .25 - f.y) * 1.5; if (s.fear > .05) for (const a of this.A) { if (a.dead || a.L * EAT < f.L) continue; const ex = near(f.x, a.hx), ey = f.y - a.hy, d = Math.hypot(ex, ey), r = 2.6 + a.L * .4; if (d < r) { const k = (1 - d / r) * sp * 1.25; tx += ex / (d || 1) * k; ty += ey / (d || 1) * k; } } const l = Math.hypot(tx, ty), mx = sp * 1.45; if (l > mx) { tx *= mx / l; ty *= mx / l; } const q2 = 1 - Math.exp(-5 * dt); f.vx += (tx - f.vx) * q2; f.vy += (ty - f.vy) * q2; } f.x = wrapX(f.x + f.vx * dt); f.y += f.vy * dt; if (f.y > -.3) { f.y = -.3; f.vy = Math.min(0, f.vy); } const fl = floorY(f.x) + .5; if (f.y < fl) f.y = fl; const v = Math.hypot(f.vx, f.vy); if (v > .5 && !(f.stun > 0)) { const k = 1 - Math.exp(-8 * dt); f.dx += (f.vx / v - f.dx) * k; f.dy += (f.vy / v - f.dy) * k; } } }
  }
  /* ---------- sharks that belong to no one ---------- */
  hunt(dt) {
    for (const b of this.B) { if (b.dead) { b.re -= dt; if (b.re <= 0) { b.dead = 0; b.hp = b.b.hp; b.x = this.spot(true); b.y = Math.max(-this.rr(b.b.d[0], b.b.d[1]), floorY(b.x) + 9); } continue; } b.t += dt; b.rest -= dt; b.hurt = Math.max(0, b.hurt - dt * 3); b.biteT = Math.max(0, b.biteT - dt); b.hp = Math.min(b.b.hp, b.hp + 6 * dt); if (b.stun > 0) { b.stun -= dt; b.vx *= Math.exp(-3 * dt); b.vy *= Math.exp(-3 * dt); b.x = wrapX(b.x + b.vx * dt); b.y += b.vy * dt; continue; } let sp = b.b.v * .42, run = 0;
      for (const a of this.A) if (!a.dead && a.L * EAT > b.L && Math.hypot(near(a.x, b.x), a.y - b.y) < 20) { b.tx = b.x - near(a.x, b.x) * 2; b.ty = b.y - (a.y - b.y); run = 1; sp = b.b.v * .95; b.prey = null; }
      if (!run) { if (!b.prey && b.rest <= 0) { let bd = 15; for (const a of this.A) { if (a.dead || a.evo || a.inv > 0 || a.L > b.L * .9 || a.hidden || a.y > 0) continue; const d = Math.hypot(near(a.x, b.x), a.y - b.y); if (d < bd) { bd = d; b.prey = a; } } if (b.prey) { b.chase = 0; this.say('spot', { b, a: b.prey }); } } if (b.prey) { const a = b.prey; b.chase += dt; if (a.dead || a.evo || a.hidden || b.chase > (this.first ? 2.6 : 3.8) || Math.hypot(near(a.x, b.x), a.y - b.y) > 24) { b.prey = null; b.rest = this.first ? 6 : 4; } else { b.tx = b.x + near(a.x, b.x); b.ty = Math.min(-1, a.y); sp = b.b.v * (this.first ? .86 : .98); } } else if (Math.hypot(near(b.tx, b.x), b.ty - b.y) < 5 || b.t > 9) { b.t = 0; b.tx = b.x + this.rr(-45, 45); b.ty = clamp(b.y + this.rr(-22, 22), -b.b.d[1], -b.b.d[0]); } }
      const ex = near(b.tx, b.x), ey = b.ty - b.y, l = Math.hypot(ex, ey) || 1, q = 1 - Math.exp(-2.6 * dt); b.vx += (ex / l * sp - b.vx) * q; b.vy += (ey / l * sp - b.vy) * q; b.x = wrapX(b.x + b.vx * dt); b.y = Math.min(-1.4, Math.max(b.y + b.vy * dt, floorY(b.x) + 2)); const v = Math.hypot(b.vx, b.vy) || 1, k = 1 - Math.exp(-5 * dt); b.dx += (b.vx / v - b.dx) * k; b.dy += (b.vy / v - b.dy) * k; const n = Math.hypot(b.dx, b.dy) || 1; b.dx /= n; b.dy /= n; }
  }
  /* ---------- people with rods ---------- */
  fish(dt) {
    for (const b of this.boats) { b.t += dt; if (b.sunk > 0) { b.sunk += dt; if (b.sunk > 22) { const i = this.boats.indexOf(b), n = this.boat(i); n.x = this.spot(true); n.hx = n.x; Object.assign(b, n); } continue; } b.x = wrapX(b.x + b.vx * dt); const hy0 = -14 - 9 * (1 + Math.sin(b.t * .21 + b.x * .01)); 
      /* thrown over by something big that jumps or rams */
      for (const a of this.A) if (!a.dead && a.st >= 3 && Math.abs(near(a.x, b.x)) < 2.4 + a.L * .25 && a.y > -1.6 - a.L * .1 && a.y < 3 && Math.hypot(a.vx, a.vy) > 8) { b.sunk = .01; if (b.c) { b.c.hook = null; b.c = null; } this.say('sink', { b, a }); for (let i = 0; i < 9; i++) this.drop(b.x + this.rr(-2, 2), .8, 9 + a.st * 4, null); this.took(a); break; } if (b.sunk) continue;
      if (b.c) { const a = b.c; if (a.dead || a.hook !== b) { b.c = null; b.pull = 0; b.bt = 0; b.bait = 0; continue; } b.pull += dt; const up = 3.6 + b.pull * 1.1; a.vy += (up * (a.dashT > 0 ? .2 : 1)) * dt * 5; a.y += up * dt * .55; if (a.dashT > .3) { a.tug = (a.tug || 0) + 1; this.say('tug', { a, n: a.tug }); } const need = a.st >= 3 ? 1 : 2; if (a.tug >= need || a.st >= 4) { a.hook = null; b.c = null; b.bait = 0; b.bt = 0; this.gain(a, 12 + a.st * 8); this.say('snap', { a, b }); } else if (a.y > -1.2) { a.hook = null; b.c = null; b.bait = 0; b.bt = 0; a.deaths++; this.say('caught', { a, b, x: a.x, y: a.y }); this.fall(a); } else { b.hx = a.hx; b.hy = a.hy; } continue; }
      b.hx = wrapX(b.hx + near(b.x + Math.sign(b.vx) * 1.5, b.hx) * (1 - Math.exp(-1.2 * dt))); b.hy += (hy0 - b.hy) * (1 - Math.exp(-.9 * dt)); if (!b.bait) { b.bt += dt; if (b.bt > 5) b.bait = 1; continue; }
      for (const a of this.A) { if (a.dead || a.evo || a.inv > 0 || a.st > 5) continue; if (Math.hypot(near(b.hx, a.hx), b.hy - a.hy) < this.mouth(a) + .25) { if (a.st >= 4) { b.bait = 0; b.bt = 0; this.gain(a, 24); this.took(a); this.say('steal', { a, x: b.hx, y: b.hy }); } else { a.hook = b; b.c = a; b.pull = 0; a.tug = 0; a.dash = Math.max(a.dash, 2); this.say('hooked', { a, b }); } break; } } }
  }
  /* ---------- the jewel that makes a dragon ---------- */
  pearl(dt) {
    if (!this.orb && this.t > ORB_AT - 6 && !this.warned) { this.warned = 1; this.ox = wrapX(this.me.x + this.rr(-1, 1) * 26); this.say('omen', { x: this.ox }); }
    if (!this.orb) { if (this.t >= ORB_AT) { this.orb = { x: this.ox, y: 56, vx: 0, vy: -26, h: null, t: 0, free: 0 }; this.say('orbfall', { x: this.ox }); } return; }
    const o = this.orb; if (o.gone) return; o.t += dt; o.free -= dt;
    if (o.h) { const a = o.h; if (a.dead) { o.h = null; return; } o.x = a.hx; o.y = a.hy; a.hold += dt; const n = ST[a.st + 1]; if (a.st < 5) this.gain(a, (n.xp - ST[a.st].xp) * .30 * dt); if (Math.floor(a.hold) !== Math.floor(a.hold - dt)) this.say('tick', { a, n: HOLD - Math.floor(a.hold) }); if (a.hold >= HOLD && a.st >= 5 && !a.evo) { o.gone = 1; o.h = null; a.st = 6; a.xp = Math.max(a.xp, ST[6].xp); a.hp = ST[6].hp; a.evo = a.i ? 1.4 : 2.2; a.reign = REIGN; this.say('dragon', { a }); this.T = Math.max(this.T, this.t + REIGN + 3); } return; }
    if (o.y > 0) { o.vy -= 6 * dt; } else { const ty = -34; o.vy += ((ty - o.y) * .5 - o.vy) * (1 - Math.exp(-1.6 * dt)); o.vx *= Math.exp(-1.2 * dt); } const was = o.y; o.x = wrapX(o.x + o.vx * dt); o.y = Math.max(o.y + o.vy * dt, floorY(o.x) + 3); if (was > 0 && o.y <= 0) this.say('orbsea', { x: o.x });
    if (o.free <= 0 && o.y < 0) { let b = null, bd = 1e9; for (const a of this.A) { if (a.dead || a.evo || a.stun > 0) continue; const d = Math.hypot(near(o.x, a.hx), o.y - a.hy) - this.mouth(a) - .9; if (d < 0 && d < bd) { bd = d; b = a; } } if (b) { o.h = b; this.say('hold', { a: b }); } }
  }
  letGo(a) { const o = this.orb; if (!o || o.h !== a) return; o.h = null; o.free = .7; const q = this.R() * TAU; o.vx = Math.cos(q) * 13; o.vy = 7 + Math.sin(q) * 5; this.say('lost', { a }); }
  reign(dt) { const a = this.A.find(q => q.st === 6); if (!a || this.over) return; if (a.evo) return; a.reign -= dt; if (a.reign <= 0) this.end(a, true); }

  /* ---------- how the others think ---------- */
  think(a, dt) {
    const M = a.ai, I = a.inp; M.nt -= dt; if (M.nt <= 0) { M.nt = .10 + .22 * (1 - M.s) * this.R(); this.decide(a, M); }
    if (a.hook) { I.x = this.rr(-.4, .4); I.y = -1; if (this.R() < dt * (1 + 3 * M.s)) I.dash = 1; return; }
    const ex = near(M.tx, a.x), ey = M.ty - a.y, l = Math.hypot(ex, ey) || 1, sp = M.mode === 'rest' ? .4 : 1; I.x += (ex / l * sp - I.x) * (1 - Math.exp(-(5 + 9 * M.s) * dt)); I.y += (ey / l * sp - I.y) * (1 - Math.exp(-(5 + 9 * M.s) * dt));
  }
  decide(a, M) {
    const I = a.inp, view = 9 + a.L * 1.6; let fx = 0, fy = 0, dang = 0, close = 99, cb = null; const long = a.st === 6;
    if (!long) for (const o of this.A.concat(this.B)) { if (o === a || o.dead || o.hidden && !o.b) continue; const eats = o.L * EAT > a.L || o.b && o.L > a.L * .9 || o.st === 6, ex = near(a.x, o.x), ey = a.y - o.y, d = Math.hypot(ex, ey), r = 4 + o.L * (o.st >= 5 ? 1.1 : 1.35) + 5 * M.s; if (eats && d < r) { const k = (1 - d / r); fx += ex / (d || 1) * (.2 + k); fy += ey / (d || 1) * (.2 + k); dang = Math.max(dang, k); if (d - o.L * .45 < close) { close = d - o.L * .45; cb = o; } } }
    const orb = this.orb && !this.orb.gone ? this.orb : null, holding = orb && orb.h === a;
    if (holding) { let px = 0, py = 0; for (const o of this.A) { if (o === a || o.dead) continue; const ex = near(a.x, o.x), ey = a.y - o.y, d = Math.hypot(ex, ey); if (d < 30) { px += ex / (d * d + 9) * 30; py += ey / (d * d + 9) * 30; } } const l = Math.hypot(px, py); M.mode = 'carry'; if (l > .05) { M.tx = a.x + px / l * 20; M.ty = clamp(a.y + py / l * 16, floorY(a.x) + 12, -5); } else { M.tx = a.x + a.dx * 20; M.ty = -30; } for (const o of this.A) if (o !== a && !o.dead && Math.hypot(near(a.x, o.x), a.y - o.y) < 6 + o.L * .6) { if (this.R() < .25 + .5 * M.s) I.dash = 1; if (a.zap <= 0 && this.R() < .3 + .6 * M.s) I.zap = 1; } return; }
    if (dang > .04) { M.mode = 'flee'; const l = Math.hypot(fx, fy) || 1, side = M.brave > .5 ? 1 : -1; let tx = fx / l, ty = fy / l; if (a.y > -5) ty = Math.min(ty, -.25); if (a.y < floorY(a.x) + 6) ty = Math.max(ty, .3); tx += -ty * .35 * side; M.tx = a.x + tx * 18; M.ty = a.y + ty * 18; if (close < 2.5 + a.L * .8) { if (this.R() < .25 + .55 * M.s) I.dash = 1; if (a.zap <= 0 && close < ST[a.st].zr * .6 && this.R() < .2 + .7 * M.s) I.zap = 1; } return; }
    if (orb && (a.st >= 4 || a.st >= 2 && M.brave > .45) && orb.y < 8) { const first = this.first && this.t < ORB_AT + 22; if (!(first && M.brave < .8)) { M.mode = 'orb'; const h = orb.h; if (h) { const q = this.tail(h, 2); M.tx = q[0]; M.ty = q[1]; } else { M.tx = orb.x; M.ty = Math.min(-1, orb.y); } const d = Math.hypot(near(M.tx, a.x), M.ty - a.y); if (h && d < 5 + a.L && this.R() < .1 + .35 * M.s) I.dash = 1; if (h && a.zap <= 0 && d < ST[a.st].zr * .8 && this.R() < .1 + .5 * M.s) I.zap = 1; return; } }
    /* someone to fight */
    let T = null, ts = 0; for (const o of this.A.concat(this.B)) { if (o === a || o.dead || o.evo || o.inv > 0 || o.hidden && !o.b) continue; const d = Math.hypot(near(o.x, a.x), o.y - a.y); if (d > view + 4) continue; let s = 0; if (o.L < a.L * EAT || long) s = 2.6 * (o.b ? .7 : 1); else if (o.L < a.L * 1.3 && !o.b) s = (.35 + M.brave * .9) * (1.5 - o.hp / ST[o.st].hp) * (a.hp / ST[a.st].hp); if (!o.i && !o.b) s *= this.first ? .45 : .9; s *= 1 - d / (view + 6); if (s > ts) { ts = s; T = o; } }
    if (T && ts > .28 && (M.fight || 0) < 5) { M.mode = 'hunt'; M.fight = (M.fight || 0) + .2; const small = T.L < a.L * EAT || long, q = small ? [T.x, T.y] : this.tail(T, 2), d = Math.hypot(near(q[0], a.x), q[1] - a.y), ld = Math.min(.5, d / 30) * M.s; M.tx = q[0] + T.vx * ld; M.ty = Math.min(-.8, q[1] + T.vy * ld); if (long) M.ty = q[1]; if (d < 4.5 + a.L * .9 && this.R() < .06 + .26 * M.s) I.dash = 1; if (a.zap <= 0 && d < ST[a.st].zr * .7 && this.R() < .05 + .4 * M.s) I.zap = 1; return; } M.fight = Math.max(0, (M.fight || 0) - .12);
    /* food: what is worth the way */
    M.mode = 'food'; let bs = 0, bx = M.tx, by = M.ty, n = 0; if (a.st < 3) for (const c of this.K) { if (c.n <= 0 || c.top && M.brave < .7) continue; const d = Math.hypot(near(c.x, a.x), c.y - a.y); if (d > 40) continue; const s = c.n * 1.05 / (d + 5); if (s > bs) { bs = s; let bd = 1e9; for (const b of c.b) if (b.on) { const e = Math.hypot(near(b.x, a.hx), b.y - a.hy); if (e < bd) { bd = e; bx = b.x; by = b.y; } } } }
    for (const s of this.S) { const p = PREY[s.k]; if (!s.f.length || p.L * 1.08 > a.L * EAT) continue; const d = Math.hypot(near(s.x, a.x), s.y - a.y); if (d > 60) continue; const v = Math.min(s.f.length, 6) * p.xp / (d + 7) * (p.L < a.L * .3 ? .7 : 1); if (v > bs) { bs = v; n = s.f.length; let bd = 1e9; for (const f of s.f) { const e = Math.hypot(near(f.x, a.hx), f.y - a.hy) - (f.stun > 0 ? 3 : 0); if (e < bd) { bd = e; bx = f.x + f.vx * .15; by = f.y + f.vy * .15; } } } }
    if (!bs) { bx = a.x + a.dx * 20 + this.rr(-8, 8); by = clamp(a.y + this.rr(-12, 8), floorY(a.x) + 6, -4); } for (const b of this.boats) if (b.bait && !b.sunk && a.st < 4 && Math.hypot(near(b.hx, a.hx), b.hy - a.hy) < 4 && this.R() < .5 + .5 * M.s) { bx = a.x - near(b.hx, a.x) * 4; by = a.y - (b.hy - a.y) * 4; } M.tx = bx; M.ty = Math.min(by, by > 0 ? by : -.5); if (a.zap <= 0 && n > 4 && Math.hypot(near(bx, a.x), by - a.y) < ST[a.st].zr * .6 && this.R() < .05 + .2 * M.s) I.zap = 1; if (a.dash > 2.6 && bs > .5 && this.R() < .02 + .05 * M.s) I.dash = 1;
  }
}
if (typeof module !== 'undefined') module.exports = { Sea, ST, PREY, BEAST, WX, DEEP, HILLS, WEED, floorY, near, wrapX, inWeed, TIME, ORB_AT, HOLD, REIGN, EAT, clamp };
