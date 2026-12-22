/* ===== 찌릿 — the game's rules (no drawing here, so that robots can play thousands of rounds in a check).
   One round: the lure sinks from the surface into the deep. Hold = sink and steer, let go = hang still, tap = twitch.
   A fish takes the bait → 찌릿! strike in time → tire it out (hold = reel, let go = give line, lean against its run) →
   the choice: bring it up, or send that very fish down as live bait for a bigger one (x2, x4, x8 …). The line breaks: the
   chain is lost, a small part is kept. Lengths in world units (u), depth in u below the surface; dpM(d) is the depth in
   metres on the counter (it speeds up on the way down). Everything random comes from the round's seed and the depth, so
   a day's sea is the same for everyone. ===== */
const dpM = d => d <= 0 ? d : d * (1 + Math.pow(d / 70, 1.6)), dpU = m => { let a = 0, b = 900; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (dpM(c) < m) a = c; else b = c; } return (a + b) / 2; };
const dpLen = cm => 2.7 * Math.pow(cm / 100, .55); // how long a fish is drawn (u)
const DP_W = 4.6; // half the width of the water one can steer in
function dpRng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function dpHash(...a) { let h = 2166136261; for (const x of a.join('|')) { h ^= x.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/* --- the tackle: six things to grow --- */
const DP_LINE = [40, 60, 85, 115, 155, 210, 280, 370, 490, 640, 840, 1100, 1450, 1900, 2500, 3300, 4400, 6000, 8000, 11000]; // metres
const dpCost = (b, k = 1) => l => { const x = l * k, c = b * Math.exp(.33 * x) * (1 + .85 * x + .205 * x * x), q = Math.pow(10, Math.max(0, Math.floor(Math.log10(c)) - 1)); return Math.round(c / q) * q; };
const DP_GEAR = {
  line: { max: DP_LINE.length - 1, cost: dpCost(30) }, rod: { max: 20, cost: dpCost(28) }, reel: { max: 20, cost: dpCost(26) },
  hook: { max: 12, cost: dpCost(40, 1.5) }, bait: { max: 15, cost: dpCost(32, 1.25) }, lamp: { max: 12, cost: dpCost(36, 1.5) }
};
const DP_G0 = () => ({ line: 0, rod: 0, reel: 0, hook: 0, bait: 0, lamp: 0 });
const DP_TIER = [0, 1, 1.35, 1.8, 2.5, 3.4, 5, 8, 20]; // what a kind is worth by its rarity
const dpDeep = m => 1 + Math.pow(Math.max(0, m) / 90, .62); // … and the deeper it was taken, the more
const DP_VAR = [ // the rare skins: chance 1 in n, worth
  null, { n: 26, x: 2 }, { n: 130, x: 5 }, { n: 420, x: 10 }, { n: 1600, x: 25 }, { n: 6000, x: 60 }];
const DP_GRADE = { C: 1, B: 1.15, A: 1.6, S: 2.6 };
const dpMult = n => n < 1 ? 0 : Math.pow(2, n - 1);
// fish that only ever take small bait, however big they grow
const DP_SOFT = new Set(['mejina', 'aigo', 'konoshiro', 'tilapia', 'bora', 'funa', 'koi', 'nigoi', 'kusauo', 'hakuren', 'kawahagi', 'sayori', 'wakasagi', 'ayu', 'hasu', 'shirogisu', 'mahaze', 'nishin', 'd_mola', 'd_lantern', 'd_vamp', 'd_barrel', 'd_blob', 'd_seapig', 'd_tripod']);
const DP_TEMPER = { torpedo: 'rush', tuna: 'rush', jack: 'rush', dorado: 'rush', ribbon: 'rush', pike: 'rush', marlin: 'rush', sail: 'rush', bass: 'rush', snakehead: 'rush', squid: 'rush', porgy: 'wary', trout: 'wary', carp: 'wary', mullet: 'wary' };
const dpTemper = sp => sp.tmp || DP_TEMPER[sp.sh] || 'curious';
// how a fish fights: Korean anglers have a word for each
const DP_FIGHT = { porgy: 'thump', tuna: 'run', torpedo: 'run', jack: 'run', dorado: 'run', marlin: 'run', sail: 'run', bass: 'shake', trout: 'shake', pike: 'shake', snakehead: 'shake', flat: 'heavy', cod: 'heavy', flathead: 'heavy', ray: 'lift', octopus: 'lift', squid: 'pump', cuttle: 'pump', eel: 'twist', catfish: 'twist', ribbon: 'twist', needle: 'buzz', mullet: 'shake', scorpion: 'thump', lion: 'buzz', puffer: 'buzz', file: 'buzz', goby: 'buzz', carp: 'run',
  dlantern: 'buzz', dmola: 'lift', doar: 'twist', dcoela: 'heavy', dangler: 'heavy', dviper: 'shake', dgulper: 'twist', dsquid: 'pump', ddumbo: 'pump', dhammer: 'run', dshark: 'run', dmegalo: 'heavy', dzzirit: 'shake', dchim: 'run', disopod: 'buzz', dgoblin: 'run', dbarrel: 'buzz', dvamp: 'pump', dblob: 'heavy', dgrenad: 'shake', dtripod: 'buzz', dseapig: 'heavy', dbigfin: 'pump', damph: 'shake', dsnail: 'buzz', dkraken: 'lift', dimugi: 'twist' };
function dpFight(sp, cm) { if (sp.id === 'madai') return 'pestle'; if (sp.id === 'ishidai' || sp.id === 'mejina') return 'burst'; const f = DP_FIGHT[sp.sh]; if (f) return f; return cm < 32 ? 'buzz' : cm > 90 ? 'heavy' : 'thump'; }
// the pull of a hooked fish: calm water, a warning, then a burst. calm/len/gap in seconds; w: how the calm moves; n: knocks in one burst
const DP_KIND = {
  buzz: { calm: [1.5, 2.6], len: [.4, .6], pow: .8, base: .34, w: 5.2, wa: .14 },
  thump: { calm: [1.2, 2.1], len: [.3, .4], pow: .95, base: .36, w: 1.5, wa: .16, n: [1, 3], gap: .26 },
  pestle: { calm: [1.3, 2.2], len: [.2, .24], pow: 1, base: .36, w: 2.2, wa: .16, n: [3, 5], gap: .24 },
  burst: { calm: [1.7, 2.7], len: [.9, 1.3], pow: 1.06, base: .3, w: 1.1, wa: .1, first: 1 },
  shake: { calm: [1.1, 1.9], len: [.7, 1.0], pow: 1, base: .32, w: 1.3, wa: .12, j: .22 },
  run: { calm: [1.5, 2.6], len: [1.0, 1.7], pow: 1.02, base: .4, w: .7, wa: .13, first: 1 },
  heavy: { calm: [1.6, 2.6], len: [1.2, 1.8], pow: .95, base: .46, w: .6, wa: .16, ramp: 1 },
  pump: { calm: [.7, 1.1], len: [.32, .45], pow: .95, base: .3, w: 1, wa: .1 },
  lift: { calm: [1.7, 2.8], len: [.8, 1.1], pow: 1, base: .5, w: .5, wa: .08 },
  twist: { calm: [.8, 2.2], len: [.4, 1.1], pow: .98, base: .36, w: 2.6, wa: .2, feint: .3 }
};
class DpPull {
  constructor(kind, seed, S) { this.K = DP_KIND[kind] || DP_KIND.run; this.R = dpRng(dpHash('pull', seed)); this.t = 0; this.st = 'calm'; this.big = Math.min(1, S / 3); this.left = this.K.first && S > .9 ? .45 : this.rnd(this.K.calm) * .7; this.p = this.K.base; this.last = 0; this.r = this.R() * 6; }
  rnd(a) { return a[0] + (a[1] - a[0]) * this.R(); }
  step(dt, stam) { // → 'warn', 'burst' or 'calm' when it changes
    const K = this.K; this.t += dt; this.left -= dt; let ev = null;
    if (stam < .26 && !this.last && this.st === 'calm') { this.last = 1; this.left = 0; } // the last struggle
    if (this.left <= 0) {
      if (this.st === 'calm') { this.st = 'warn'; this.left = .42 - .1 * this.big; this.fake = K.feint && this.last !== 1 && this.R() < K.feint; this.k = K.n ? Math.round(this.rnd(K.n)) : 1; ev = 'warn'; }
      else if (this.st === 'warn') { if (this.fake) { this.st = 'calm'; this.left = this.rnd(K.calm) * .6; } else { this.st = 'burst'; this.len = this.left = this.rnd(K.len) * (this.last === 1 ? 1.25 : 1); ev = 'burst'; } if (this.last === 1) this.last = 2; }
      else if (this.st === 'burst') { if (--this.k > 0) { this.st = 'gap'; this.left = K.gap; } else { this.st = 'calm'; this.left = this.rnd(K.calm); ev = 'calm'; } }
      else { this.st = 'burst'; this.len = this.left = this.rnd(K.len); }
    }
    const s = Math.sin(this.t * 6.283 * K.w + this.r), calm = K.base + K.wa * s;
    this.p = this.st === 'burst' ? K.pow * (K.ramp ? .72 + .28 * Math.sin(Math.min(1, 1 - this.left / this.len) * Math.PI) : 1) + (K.j ? K.j * Math.sin(this.t * 40) * .4 : 0) : this.st === 'warn' ? calm * .75 : calm; return ev;
  }
}

/* --- who lives here: region, month, night; hot = kinds people really caught lately (a map id → count) --- */
const DP_ZONE = { shore: [2, 60], coast: [6, 120], shelf: [35, 260], offshore: [14, 420], brack: [2, 60], fresh: [2, 300], deep: [80, 900] };
function dpPool(rg, month, o = {}) {
  const hot = o.hot || {}, fresh = !!(o.fresh || (typeof GEO !== 'undefined' && GEO.FRESH && GEO.FRESH[rg])), out = [], sv = (sp, m) => Math.max(0, +sp.mo[m] || 0);
  for (const sp of SP) {
    const ab = sp.ab[rg] || 0; if (!ab && !hot[sp.id]) continue;
    let [lo, hi] = DP_ZONE[sp.z] || [2, 100]; const k = (sp.r - 1) / 4; lo = lo + k * (sp.z === 'offshore' ? 34 : 14); // the rarer, the deeper it starts
    const night = sp.me.includes('night') || sp.sh === 'ribbon' || sp.sh === 'squid' ? (o.night ? 1.7 : .7) : 1;
    out.push({ sp, w: Math.pow(Math.max(ab, 1), 1.25) * (.35 + .32 * sv(sp, month)) * night * (hot[sp.id] ? 2.4 : 1) * [0, 1.25, 1, .72, .46, .28][sp.r], lo, hi, hot: hot[sp.id] || 0 });
  }
  // a water with few kinds borrows the common travellers, so that there is always something bigger to hope for
  const have = new Set(out.map(x => x.sp.id)), add = (id, w) => { const sp = SPI[id]; if (sp && !have.has(id)) { const [lo, hi] = DP_ZONE[sp.z] || [2, 100]; out.push({ sp, w, lo, hi, hot: 0 }); have.add(id); } };
  if (fresh) { for (const [id, w] of [['bass', .5], ['namazu', .5], ['raigyo', .3], ['taimen', .15], ['wels', .12], ['pike', .2], ['muskie', .1], ['arapaima', .05], ['funa', .6], ['bluegill', .6]]) add(id, w); }
  else { for (const [id, w] of [['maaji', .9], ['saba', .9], ['buri', .4], ['kanpachi', .22], ['sawara', .3], ['kuromaguro', .16], ['tachiuo', .4], ['mahata', .12], ['yellowfin', .12], ['sailfish', .06], ['bluemarlin', .05], ['madara', .25], ['surumeika', .5]]) add(id, w); }
  for (const sp of DSP) { if (sp.id === 'd_zzirit' || fresh) continue; out.push({ sp, w: { 2: 1.5, 3: 1, 4: .6, 5: .34, 6: .16, 7: .08, 8: .02 }[sp.r], lo: sp.d[0], hi: sp.d[1], hot: 0, deep: 1 }); }
  return out;
}
function dpPick(pool, m, R, f) { let s = 0; const L = []; for (const x of pool) { if (m < x.lo || m > x.hi || (f && !f(x))) continue; const e = Math.min(1, (m - x.lo) / (6 + x.lo * .15) + .25) * Math.min(1, (x.hi - m) / (4 + x.hi * .1) + .2), w = x.w * e; s += w; L.push([x, w]); } let r = R() * s; for (const [x, w] of L) if ((r -= w) <= 0) return x; return L.length ? L[L.length - 1][0] : null; }
function dpSize(sp, R, luck = 0) { const big = R() < .07 + luck * .05, X = sp.X, L = sp.L; const cm = big && X > L * 1.05 ? L * 1.05 + (X - L * 1.05) * Math.pow(R(), 1.5) : L * (.55 + .5 * R()); return Math.round(cm * 10) / 10; }
function dpGrade(sp, cm) { const k = (cm - sp.L) / Math.max(1, sp.X - sp.L); return k >= .62 ? 'S' : k >= .22 ? 'A' : cm >= sp.L * .86 ? 'B' : 'C'; }
const dpValue = (f, m = 0) => Math.max(1, Math.round(7 * DP_TIER[f.sp.r] * Math.pow(f.cm / 30, .45) * DP_GRADE[f.grade] * (f.v ? DP_VAR[f.v].x : 1) * (f.hot ? 1.5 : 1) * dpDeep(m)));
// how strong a fish is, and how strong the tackle: above 1 it pulls harder than the line likes, above 3 nothing holds it
const dpStrong = (sp, cm) => Math.pow(cm / 42, .6) * (1 + .1 * (sp.r - 1)), dpHold = g => Math.pow(1.1, g.rod);
const DP_SHRIMP = 5;
const DP_LO = .3, DP_HI = .62; // a live bait is between these parts of the hunter's length
function dpEats(sp, cm, bait) { return bait <= DP_SHRIMP ? cm <= 74 || DP_SOFT.has(sp.id) : !DP_SOFT.has(sp.id) && bait >= cm * DP_LO * .8 && bait <= cm * DP_HI; }

/* --- one round --- */
class DeepRun {
  // o: { seed, pool, gear, luck, marks, tutor }
  constructor(o) {
    this.o = o; this.seed = o.seed >>> 0; this.pool = o.pool; this.g = Object.assign(DP_G0(), o.gear); this.luck = o.luck || 0;
    this.maxD = dpU(DP_LINE[Math.min(DP_LINE.length - 1, this.g.line)]);
    this.t = 0; this.rt = 0; this.phase = 'cast'; this.x = 0; this.d = 0; this.vx = 0; this.vd = 0; this.tx = 0;
    this.hold = false; this.fish = []; this.coins = []; this.jel = []; this.things = []; this.chunk = -1; this.side = 0; this.sideT = 1.2;
    this.chain = []; this.bait = DP_SHRIMP; this.fresh = 1; this.coin = 0; this.combo = 0; this.comboT = 0; this.bestD = 0; this.ev = []; this.nid = 1; this.perf = 0; this.stat = { perfect: 0, coins: 0, twitch: 0 }; this.slow = 1; this.over = null; this.tw = -9; this.tw2 = -9; this.ang = 0;
  }
  emit(k, x) { this.ev.push(Object.assign({ k }, x)); }
  get baitTime() { return 24 + this.g.bait * 2.2; }
  get see() { return 1 + this.g.bait * .035; }
  /* --- the cast: q 0 … 1 (how close to the sweet spot) --- */
  cast(q) { if (this.phase !== 'cast') return; this.castQ = q; this.phase = 'dive'; this.d = .2; this.vd = 9 + q * 9; this.boost = q > .9 ? 1.1 : .35 * q; this.emit('splash', { q }); this.spawnTo(this.d + 24); }
  /* --- filling the water ahead, chunk by chunk (the same for the same seed) --- */
  spawnTo(d) {
    while ((this.chunk + 1) * 5 < Math.min(d, this.maxD + 16)) {
      const c = ++this.chunk, R = dpRng(dpHash(this.seed, 'c', c)), d0 = c * 5; if (c === 0) { this.coinRow(R, 5.5); continue; }
      const m = dpM(d0 + 2.5), n = c < 3 ? 1 + (R() < .5) : 1 + (R() < .72) + (R() < .3);
      for (let i = 0; i < n; i++) this.addFish(R, d0 + R() * 5, m);
      if (R() < .52) this.coinRow(R, d0 + R() * 4);
      if (c > 3 && R() < Math.min(.34, .08 + c * .006)) this.jel.push({ id: this.nid++, x: (R() * 2 - 1) * DP_W * .9, d: d0 + R() * 5, r: .5 + R() * .5, ph: R() * 6, hue: R(), hit: 0 });
      if (c > 4 && R() < .055) this.things.push({ id: this.nid++, k: 'chest', x: (R() * 2 - 1) * DP_W * .85, d: d0 + 2.5, got: 0, val: Math.round((14 + m * .22) * (1 + R())) });
      else if (c > 6 && R() < .05) this.things.push({ id: this.nid++, k: 'bubble', x: (R() * 2 - 1) * DP_W * .8, d: d0 + 2.5, got: 0 }); // refreshes the bait
    }
  }
  coinRow(R, d) {
    const k = Math.floor(R() * 4), n = 5 + Math.floor(R() * 4), x0 = (R() * 2 - 1) * DP_W * .6, dir = R() < .5 ? -1 : 1, val = 1 + Math.floor(Math.pow(dpM(d), .75) / 8), gold = R() < .05, set = this.nid++;
    for (let i = 0; i < n; i++) { const t = i / (n - 1); let x = x0, y = d + i * .62; if (k === 1) x += dir * Math.sin(t * Math.PI) * 1.9; else if (k === 2) x += dir * (t - .5) * 3.4; else if (k === 3) x += Math.sin(t * Math.PI * 2) * 1.2; this.coins.push({ x: Math.max(-DP_W, Math.min(DP_W, x)), d: y, v: gold ? val * 5 : val, gold, set, n, got: 0 }); }
  }
  addFish(R, d, m, want) {
    const e = want || (m > 900 && typeof DSPI !== 'undefined' && R() < .0025 * (1 + this.luck) ? { sp: DSPI.d_zzirit, hot: 0 } : dpPick(this.pool, m, R)); if (!e) return null; const sp = e.sp, cm = want && want.cm ? want.cm : dpSize(sp, R, this.luck), len = dpLen(cm);
    let v = 0; const lk = 1 + this.luck * .6 + (this.perf >= 3 ? .5 : 0); for (let k = 5; k > 0; k--) if (R() < lk / DP_VAR[k].n) { v = k; break; }
    const f = { id: this.nid++, sp, cm, len, grade: dpGrade(sp, cm), v, hot: e.hot, x: (R() * 2 - 1) * (DP_W + 1.5), d, z: -.6 + R() * 1.1, dir: R() < .5 ? -1 : 1, spd: (.7 + R() * .9) * (dpTemper(sp) === 'rush' ? 1.5 : 1), ph: R() * 6.28, tmp: dpTemper(sp), st: 'roam', in: 0, t: 0, y0: d, yaw: 0, sp0: 0, seed: R() * 99 };
    f.vx = f.dir * f.spd; f.val = dpValue(f, dpM(d)); this.fish.push(f); return f;
  }
  // someone swims in from the side while the lure hangs still
  addSide() {
    const R = dpRng(dpHash(this.seed, 's', Math.floor(this.d / 5), this.side++)), up = Math.min(this.maxD + 4, this.d + 1 + R() * 4.5), m = dpM(up); let want = null;
    if (this.bait > DP_SHRIMP && R() < .62) want = this.hunter(R, m);
    const f = this.addFish(R, up, m, want); if (f) { f.dir = R() < .5 ? -1 : 1; f.x = -f.dir * (DP_W + 2.4 + f.len * .5); f.vx = f.dir * f.spd; f.in0 = 1; }
  }
  // a hunter that would take the fish on the hook: a kind of this water if there is one, sized to fit
  hunter(R, m) {
    const b = this.bait, span = x => [Math.max(x.sp.L * .5, b / DP_HI), Math.min(x.sp.X, b / DP_LO)], fit = x => { if (DP_SOFT.has(x.sp.id)) return false; const [lo, hi] = span(x); return hi > lo; };
    const e = dpPick(this.pool, m, R, fit) || dpPick(this.pool.map(x => Object.assign({}, x, { lo: x.lo * .3, hi: x.hi * 4 })), m, R, fit); if (!e) return null;
    const [lo, hi] = span(e); return Object.assign({}, e, { cm: Math.round((lo + (hi - lo) * Math.pow(R(), 1.6)) * 10) / 10 });
  }
  /* --- the thumb --- */
  press(x) { // x: where the thumb is, -1 … 1 across the water
    this.hold = true; this.pt = this.rt; this.px = x;
    if (this.phase === 'strike') this.strike(); else if (this.phase === 'dive') { this.ax = this.x; } else if (this.phase === 'fight') this.rx0 = x;
  }
  move(dx) { // how far the thumb has moved since it touched (u)
    if (this.phase === 'dive') this.tx = Math.max(-DP_W, Math.min(DP_W, this.ax + dx)); else if (this.phase === 'fight') this.rod = Math.max(-1, Math.min(1, dx / 1.5));
  }
  steer(v) { this.key = v; } // the arrow keys: -1, 0, 1
  release() { const quick = this.rt - (this.pt || -9) < .19; this.hold = false; this.rod = 0; if (quick && this.phase === 'dive') this.twitch(); }
  twitch() { if (this.t - this.tw < .16) return; this.tw2 = this.tw; this.tw = this.t; this.stat.twitch++; this.vd = Math.min(this.vd, -2.2); this.emit('twitch'); }

  step(dt) {
    this.rt += dt; const w = dt * this.slow; this.t += w; if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    if (this.phase === 'cast') return;
    if (this.phase === 'dive') this.dive(w); else if (this.phase === 'strike') this.striking(dt, w); else if (this.phase === 'fight') this.fight(w); else if (this.phase === 'choice') this.choosing(dt, w); else if (this.phase === 'up') this.up(dt);
    this.swim(w); if (this.d > this.bestD) this.bestD = this.d;
  }
  dive(dt) {
    const on = this.hold && this.rt - this.pt > .1; this.run = on && this.d < this.maxD - .5 ? Math.min(1, (this.run || 0) + dt / 3.2) : Math.max(0, (this.run || 0) - dt * 2.5); const sink = (6.2 + this.g.reel * .1) * (1 + this.run * this.run * (.35 + Math.min(1.5, this.d / 130)));
    if (this.boost > 0) { this.boost -= dt; this.vd += (12 - this.vd) * Math.min(1, dt * 4); }
    else this.vd += ((on ? sink : 0) - this.vd) * Math.min(1, dt * (on ? 7 : 9));
    if (this.key) { this.tx = Math.max(-DP_W, Math.min(DP_W, this.x + this.key * 2.2)); } else if (!this.hold) this.tx = this.x;
    const nx = this.x + (this.tx - this.x) * Math.min(1, dt * 11); this.vx = (nx - this.x) / Math.max(dt, 1e-4); this.x = nx; this.d += this.vd * dt; if (this.d < .4) this.d = .4;
    if (this.d >= this.maxD) { this.d = this.maxD; this.vd = Math.min(0, this.vd); if (!this.edge) { this.edge = true; this.emit('edge'); } } else if (this.d < this.maxD - 2) this.edge = false;
    this.spd = Math.hypot(this.vx * .5, this.vd); this.spawnTo(this.d + 24);
    this.fresh -= dt / this.baitTime * (this.boost > 0 ? 0 : 1);
    if ((this.sideT -= dt * (on ? .35 : 1)) <= 0) { this.sideT = 1.5; if (this.fish.filter(f => Math.abs(f.d - this.d) < 9).length < 9) this.addSide(); }
    // scales, chests, jellyfish
    const mag = .62 + this.g.lamp * .05; for (const c of this.coins) if (!c.got) { const q = Math.hypot(c.x - this.x, c.d - this.d); if (q < mag + .9 && q > .01) { const k = Math.min(1, dt * 9 * (1 - q / (mag + 1.2))); c.x += (this.x - c.x) * k; c.d += (this.d - c.d) * k; } if (q < .55) { c.got = this.t; this.combo++; this.comboT = 1.1; const v = c.v * Math.max(1, dpMult(this.chain.length)); this.coin += v; this.stat.coins++; this.emit('coin', { x: c.x, d: c.d, v, n: this.combo, gold: c.gold }); if (!this.coins.some(o => o.set === c.set && !o.got) && c.n > 3) { const b = v * 3; this.coin += b; this.emit('set', { v: b, x: c.x, d: c.d }); } } }
    for (const o of this.things) if (!o.got && Math.hypot(o.x - this.x, o.d - this.d) < 1.0) { o.got = this.t; if (o.k === 'chest') { const v = o.val * Math.max(1, dpMult(this.chain.length)); this.coin += v; this.emit('chest', { x: o.x, d: o.d, v }); } else { this.fresh = Math.min(1, this.fresh + .45); this.emit('fresh', { x: o.x, d: o.d }); } }
    for (const j of this.jel) { j.d -= dt * .25 * Math.max(0, Math.sin(this.t * 1.6 + j.ph)); j.x += Math.sin(this.t * .4 + j.ph) * dt * .2; if (this.t - j.hit > 1.6 && Math.hypot(j.x - this.x, j.d - this.d) < j.r * .8 + .22) { j.hit = this.t; this.fresh -= .16; this.vd = -3; this.tx = this.x = Math.max(-DP_W, Math.min(DP_W, this.x + (this.x > j.x ? .5 : -.5))); this.emit('sting', { x: j.x, d: j.d }); } }
    if (this.fresh <= 0) { this.fresh = 0; this.emit('baitout'); this.goUp('bait'); }
    this.tidy();
  }
  tidy() { const a = this.d - 15; if (this.fish.length > 40) this.fish = this.fish.filter(f => f.d > a || f === this.on); this.coins = this.coins.filter(c => c.d > a && (!c.got || this.t - c.got < .4)); this.jel = this.jel.filter(j => j.d > a); this.things = this.things.filter(o => o.d > a && (!o.got || this.t - o.got < 1.2)); }
  swim(dt) {
    const dive = this.phase === 'dive', tw = this.t - this.tw < .32, dbl = this.tw - this.tw2 < .42;
    for (const f of this.fish) {
      if (f === this.on || f === this.biter) continue; f.t += dt; const dx = this.x - f.x, dy = this.d - f.d, q = Math.hypot(dx, dy), mouth = .3 + f.len * .32;
      f.eats = dpEats(f.sp, f.cm, this.bait) && f.st !== 'fled';
      if (dive && f.eats && !f.off) {
        const R = (f.tmp === 'rush' ? 5.4 : f.tmp === 'curious' ? 4.6 : 4.3) * this.see + f.len * .3;
        if (f.st === 'roam' && q < R) { if (f.tmp === 'wary' && this.spd > 4.6) { if (q < 3) this.spook(f); } else { f.st = 'look'; f.t = 0; f.in = 0; this.emit('look', { id: f.id }); } }
        else if (f.st === 'look') {
          if (q > R * 1.5) f.st = 'roam';
          else if (f.tmp === 'rush') { f.in += dt * 2.2; if (f.in > .55) f.st = 'go'; }
          else if (f.tmp === 'curious') { f.in += dt * (this.spd < 2.4 ? .85 : .28) + (tw && !f.twd ? .34 : 0); f.twd = tw; if (f.in >= 1) f.st = 'go'; }
          else { if (this.spd > 4.6 && q < 3.2) { this.spook(f); } else { f.in += dt * (this.spd < 1.6 ? .62 : .1) + (tw && !f.twd ? .26 : 0); if (tw && dbl && !f.twd && q < 2.6) this.spook(f); f.twd = tw; if (f.in >= 1) f.st = 'go'; } }
        }
        if (f.st === 'go' && q < mouth) { this.bite(f); if (this.phase !== 'dive') return; }
      } else if (f.st === 'look' || f.st === 'go') f.st = 'roam';
      let wx = f.dir * f.spd, wy = Math.sin(f.t * .9 + f.ph) * .22 + (f.y0 - f.d) * .15;
      if (f.st === 'look') { const keep = f.tmp === 'rush' ? .4 : 1.05 + f.len * .35, s = f.tmp === 'wary' ? 1.7 : 2.5, u = q > keep ? 1 : -.5; wx = dx / (q || 1) * s * u; wy = dy / (q || 1) * s * u; f.y0 = f.d; }
      else if (f.st === 'go') { const s = f.tmp === 'rush' ? 11 : 9; wx = dx / (q || 1) * s; wy = dy / (q || 1) * s; f.y0 = f.d; }
      else if (f.st === 'fled') { wx = f.dir * 7; wy = 1.2; }
      else if (this.bait > DP_SHRIMP && !f.eats && q < 2.4 && f.cm < this.bait) { wx -= dx / (q || 1) * 3; }
      const k = Math.min(1, dt * (f.st === 'go' ? 9 : 3)); f.vx += (wx - f.vx) * k; f.vy = (f.vy || 0) + (wy - (f.vy || 0)) * k; f.x += f.vx * dt; f.d += f.vy * dt; if (f.d < 1) f.d = 1;
      if (f.st === 'roam' && Math.abs(f.x) > DP_W + 3.2 && Math.sign(f.x) === f.dir) { f.dir = -f.dir; if (f.in0) f.off = 1; }
    }
  }
  spook(f) { f.st = 'fled'; f.t = 0; f.dir = this.x > f.x ? -1 : 1; this.emit('spook', { id: f.id, x: f.x, d: f.d }); }
  /* --- 찌릿! --- */
  bite(f) {
    this.biter = f; this.phase = 'strike'; this.slow = .14; this.sT = 0; const n = this.chain.length, hard = Math.min(1, n * .16 + Math.max(0, f.sp.r - 2) * .08);
    this.sLen = 1.02 - hard * .34; this.sAt = .72; this.wP = .058 + this.g.hook * .0046; this.wG = .17 + this.g.hook * .006; if (this.o.tutor) { this.sLen *= 1.4; this.wP *= 1.35; this.wG *= 1.25; } this.emit('bite', { id: f.id, big: f.len > 2.2, r: f.sp.r, v: f.v, len: this.sLen });
  }
  striking(dt, w) { this.sT += dt; const f = this.biter; f.x += (this.x - f.dir * f.len * .42 - f.x) * Math.min(1, dt * 14); f.d += (this.d - f.d) * Math.min(1, dt * 14); if (this.sT / this.sLen > this.sAt + this.wG + .1) this.judge('miss'); }
  strike() { const k = Math.abs(this.sT / this.sLen - this.sAt); this.judge(k <= this.wP ? 'perfect' : k <= this.wG ? 'good' : this.sT / this.sLen < this.sAt ? 'early' : 'late'); }
  judge(q) {
    const f = this.biter; this.biter = null; this.slow = 1;
    if (q === 'miss') { // swam off with the bait
      this.perf = 0; this.spook(f); this.fresh -= .3; const lost = this.chain.pop(); this.emit('missed', { lost: lost ? lost.sp.id : null }); this.bait = this.chain.length ? this.chain[this.chain.length - 1].cm : DP_SHRIMP; this.phase = 'dive'; this.vd = 0; if (this.fresh <= 0) { this.fresh = 0; this.goUp('bait'); } return;
    }
    this.on = f; this.phase = 'fight'; this.q = q; if (q === 'perfect') { this.perf++; this.stat.perfect++; } else this.perf = 0;
    f.st = 'on'; f.stam = q === 'perfect' ? .72 : q === 'good' ? 1 : 1.18; this.tn = .42; this.strain = 0; this.slack = 0; this.fT = 0; this.fdir = this.x > 0 ? -1 : 1; this.fdT = 1.1; this.kind = dpFight(f.sp, f.cm); this.rod = 0; this.fr = f.seed;
    const S = dpStrong(f.sp, f.cm); this.pw = Math.max(.22, S / dpHold(this.g)); this.tire = (.8 + 1.5 * Math.pow(S, .85)) / (1 + this.g.reel * .045); this.pl = new DpPull(this.kind, f.seed, S);
    this.emit('hook', { q, id: f.id, sp: f.sp.id, cm: f.cm, v: f.v, kind: this.kind, n: this.perf });
  }
  fight(dt) {
    const f = this.on; this.fT += dt; const ev = this.pl.step(dt, f.stam), P = this.pl.p, on = this.hold; this.pull = P; this.burst = this.pl.st === 'burst'; this.warned = this.pl.st === 'warn'; if (ev) this.emit(ev);
    if ((this.fdT -= dt) <= 0) { this.fdir = -this.fdir; this.fdT = 1.3 + (this.fr * 7.3 + this.fT * 3.1) % 1.5; this.emit('turn', { dir: this.fdir }); }
    const c = this.key ? -this.fdir * this.key : -this.fdir * (this.rod || 0); this.lean = c; const calm = 1 - .2 * Math.max(0, c) + .16 * Math.max(0, -c), pk = P * this.pw * calm;
    // the line is a spring: reeling loads it, the fish loads it, letting go eases it
    const aim = on ? .34 + .6 * pk : Math.max(0, .3 * pk - .04); this.tn += (Math.min(1.35, aim) - this.tn) * Math.min(1, dt * (aim > this.tn ? on ? 4.4 : 3.2 : 6.5));
    const lo = .46, hi = .82, sweet = on && this.tn >= lo && this.tn <= hi; this.lo = lo; this.hi = hi; this.sweet = sweet;
    if (this.tn > hi) this.strain += dt * (1 + 2.6 * (this.tn - hi) / .3); else this.strain = Math.max(0, this.strain - dt * 1.3);
    if (!on && this.tn < .12) this.slack += dt; else this.slack = Math.max(0, this.slack - dt * 2.5);
    if (on) f.stam -= dt / this.tire * (sweet ? 1.25 : this.tn > hi ? 1.1 : .85) * (1 + .45 * Math.max(0, c)) * (this.q === 'perfect' ? 1.12 : 1); else if (this.slack > .7) f.stam = Math.min(1.1, f.stam + dt * .09);
    // the pair moves: up with the reel, away with the fish
    this.x += this.fdir * P * Math.min(1.5, .35 + this.pw * .7) * 2.6 * dt - (this.x > DP_W ? 3 : this.x < -DP_W ? -3 : 0) * dt; if (Math.abs(this.x) > DP_W) { this.x = Math.sign(this.x) * DP_W; if (Math.sign(this.fdir) === Math.sign(this.x)) { this.fdir = -this.fdir; this.fdT = 1.4; } }
    this.vd = (on ? -2.6 * (1 - P * .55) : 0) + (on ? .6 : 3.0) * P * Math.min(1.5, .3 + this.pw * .7); this.d = Math.max(1.2, Math.min(this.maxD, this.d + this.vd * dt)); this.vx = this.fdir * P * 2.6; this.spawnTo(this.d + 20);
    f.x += (this.x - this.fdir * f.len * .42 - f.x) * Math.min(1, dt * 9); f.d += (this.d + .1 - f.d) * Math.min(1, dt * 9); f.dir = this.fdir; f.vx = this.fdir * (3 + P * 4); f.vy = this.vd;
    if (this.strain >= 1) return this.snap(); if (this.slack > 3) return this.shed(); if (f.stam <= 0) this.tame();
  }
  snap() { const f = this.on; this.emit('snap', { sp: f.sp.id, cm: f.cm }); f.st = 'fled'; f.t = 0; f.dir = this.fdir; f.y0 = f.d; this.on = null; this.lost = { sp: f.sp, cm: f.cm, v: f.v, id: f.sp.id }; this.end('snap'); }
  shed() { const f = this.on; this.emit('shed', { sp: f.sp.id }); f.st = 'fled'; f.t = 0; f.y0 = f.d; this.on = null; this.phase = 'dive'; this.vd = 0; this.fresh -= .15; const l = this.chain.pop(); this.bait = this.chain.length ? this.chain[this.chain.length - 1].cm : DP_SHRIMP; this.emit('lostbait', { lost: l ? l.sp.id : null }); }
  tame() {
    const f = this.on; this.on = null; this.fish = this.fish.filter(x => x !== f); f.st = 'bait'; this.chain.push({ sp: f.sp, cm: f.cm, v: f.v, grade: f.grade, hot: f.hot, val: f.val, q: this.q, len: f.len, seed: f.seed }); this.bait = f.cm; this.hold = false; const n = this.chain.length;
    // is there anything bigger down there for it?
    const R = dpRng(dpHash(this.seed, 'h', n, Math.floor(this.d))), nd = this.d + 9 + R() * 5 + n * 2.2, short = this.d + 7 > this.maxD; this.nd = Math.min(this.maxD, nd); this.next = this.hunter(R, dpM(this.nd));
    this.emit('tame', { sp: f.sp.id, cm: f.cm, grade: f.grade, v: f.v, val: f.val, n, more: !!this.next && !short, q: this.q });
    if (short || !this.next) { this.next = null; this.emit(short ? 'short' : 'top'); this.goUp(short ? 'short' : 'top'); return; }
    this.phase = 'choice'; this.slow = .3; this.cT = 0;
  }
  get pot() { return Math.round(this.chain.reduce((a, c) => a + c.val, 0) * dpMult(this.chain.length)); }
  get potNext() { const v = this.next ? dpValue({ sp: this.next.sp, cm: this.next.cm, grade: dpGrade(this.next.sp, this.next.cm), v: 0, hot: this.next.hot }, dpM(this.nd)) : 0; return Math.round((this.chain.reduce((a, c) => a + c.val, 0) + v) * dpMult(this.chain.length + 1)); }
  choosing(dt) { this.cT += dt; this.d += Math.sin(this.rt * 2) * .002; if (this.cT > 9) this.pick('up'); }
  pick(k) {
    if (this.phase !== 'choice') return; this.slow = 1; this.emit('pick', { to: k, n: this.chain.length }); if (k === 'up') { this.goUp('pick'); return; }
    this.phase = 'dive'; this.fresh = Math.min(1, this.fresh + .55 + .1 * this.g.bait / 15); this.vd = 0; this.pt = this.rt; const h = this.next; this.next = null; if (h) { const R = dpRng(dpHash(this.seed, 'n', this.chain.length)), f = this.addFish(R, this.nd, 0, h); if (f) { f.x = (R() * 2 - 1) * DP_W * .8; f.y0 = f.d; f.fated = 1; } }
  }
  goUp(why) { this.phase = 'up'; this.why = why; this.slow = 1; this.uT = 0; this.u0 = this.d; this.uL = Math.max(1.0, Math.min(2.7, .7 + this.d / 85)); this.hold = false; this.emit('up', { why, d: this.d, len: this.uL }); }
  up(dt) { this.uT += dt; const k = Math.min(1, this.uT / this.uL), e = k * k * (3 - 2 * k); this.d = this.u0 * (1 - Math.pow(e, 1.25)); this.vd = -this.u0 / this.uL; this.x += (0 - this.x) * Math.min(1, dt * 2); if (k >= 1) this.end('land'); }
  end(how) {
    this.phase = 'end'; const keep = how === 'land' ? 1 : .2, fish = this.chain.map(c => Object.assign({}, c)); const pot = this.pot, got = how === 'land' ? pot : Math.round(this.chain.reduce((a, c) => a + c.val, 0) * keep);
    const deep = Math.round(dpM(this.bestD) * .12); this.over = { how, fish, n: fish.length, mult: dpMult(fish.length), pot, got, coin: this.coin, deep, total: got + this.coin + deep, best: dpM(this.bestD), lost: this.lost || null, stat: this.stat, t: this.rt }; this.emit('end', this.over);
  }
}

/* --- 보일링: the sea boils, fish leap, swipe to snatch them out of the air (puffers sting) --- */
class DeepBoil {
  constructor(o) { this.R = dpRng(o.seed); this.pool = o.pool; this.luck = o.luck || 0; this.t = 0; this.len = o.len || 12; this.f = []; this.ev = []; this.next = .25; this.n = 0; this.combo = 0; this.cT = 0; this.best = 0; this.got = []; this.score = 0; this.id = 1; this.stun = 0; this.done = false; this.max = Math.max(60, o.max || 60); }
  emit(k, x) { this.ev.push(Object.assign({ k }, x)); }
  step(dt) {
    this.t += dt; if (this.stun > 0) this.stun -= dt; if (this.cT > 0 && (this.cT -= dt) <= 0) this.combo = 0; const R = this.R, k = this.t / this.len;
    if (this.t < this.len && (this.next -= dt) <= 0) { const n = 1 + (R() < .25 + k * .5) + (R() < k * .6) + (R() < k * .35); for (let i = 0; i < n; i++) this.leap(R, k); this.next = .62 - k * .26 + R() * .18; }
    for (const f of this.f) { f.t += dt; f.vy -= 13 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a = Math.atan2(f.vy, Math.abs(f.vx) + .001); if (f.y < -1.2 && f.vy < 0) f.gone = 1; }
    this.f = this.f.filter(f => !f.gone && !(f.cut && f.t - f.cut > .5)); if (this.t > this.len && !this.f.length) this.done = true;
  }
  leap(R, k) {
    const bad = R() < .13, m = 4 + R() * Math.min(this.max, 200), e = bad ? null : dpPick(this.pool, m, R, x => x.sp.X < 260 && !x.deep && x.sp.r < 5 && x.sp.sh !== 'flat' && x.sp.sh !== 'octopus' && x.sp.sh !== 'ray'), sp = bad ? SPI.kusafugu : e ? e.sp : SPI.maaji, cm = Math.min(110, dpSize(sp, R, this.luck)), dir = R() < .5 ? -1 : 1, x = -dir * (1 + R() * 2.2); let v = 0; for (let i = 5; i > 0; i--) if (!bad && R() < 1.6 / DP_VAR[i].n) { v = i; break; }
    const f = { id: this.id++, sp, cm, len: Math.max(1.15, dpLen(cm)), v, bad, x, y: -1, vx: dir * (.9 + R() * 1.6), vy: 9.6 + R() * 3.0, dir, t: 0, z: (R() - .5) * 1.4, grade: dpGrade(sp, cm), seed: R() * 99 }; f.val = Math.max(2, Math.round(dpValue(f) * .5)); this.f.push(f); this.emit('leap', { x, big: f.len > 1.7 });
  }
  // the finger crossed the air from (x0, y0) to (x1, y1)
  swipe(x0, y0, x1, y1) {
    if (this.stun > 0) return; const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy; if (L < .0004) return;
    for (const f of this.f) { if (f.cut || f.y < -.3) continue; const k = Math.max(0, Math.min(1, ((f.x - x0) * dx + (f.y - y0) * dy) / L)), q = Math.hypot(f.x - x0 - dx * k, f.y - y0 - dy * k); if (q < .34 + f.len * .3) { f.cut = f.t; if (f.bad) { this.combo = 0; this.stun = .8; this.emit('ouch', { x: f.x, y: f.y }); return; } else { this.combo++; this.cT = .9; this.best = Math.max(this.best, this.combo); this.n++; const v = Math.round(f.val * (1 + Math.min(20, this.combo - 1) * .1)); this.score += v; this.got.push({ sp: f.sp, cm: f.cm, v: f.v, grade: f.grade, val: v }); f.vy = 5; f.vx *= .3; this.emit('snatch', { id: f.id, x: f.x, y: f.y, v, n: this.combo, sp: f.sp.id, va: f.v }); } } }
  }
}
