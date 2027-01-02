/* ===== 찌릿 마을 — what happens here. No pictures: the clock that everyone shares, the fish under the water, casting, the bite, the long pull together. ===== */
/* c: how big a catch (0 small … 4 giant) · cm · v: coins · w: how common · L: how long it looks in the village (m) */
const FISH = {
  horse: { c: 0, cm: [18, 32], v: 12, w: 9, L: .44 }, mackerel: { c: 0, cm: [22, 38], v: 15, w: 9, L: .50 }, rockfish: { c: 0, cm: [14, 27], v: 18, w: 7, L: .40 }, halfbeak: { c: 0, cm: [20, 36], v: 14, w: 5, L: .52 }, filefish: { c: 0, cm: [16, 30], v: 22, w: 5, L: .42 },
  blackbream: { c: 1, cm: [28, 54], v: 60, w: 6, L: .70 }, redbream: { c: 1, cm: [30, 72], v: 85, w: 5, L: .76 }, knifejaw: { c: 1, cm: [26, 50], v: 110, w: 3.5, L: .70 }, squid: { c: 1, cm: [24, 44], v: 70, w: 5, L: .80 },
  seabass: { c: 2, cm: [55, 98], v: 190, w: 4, L: 1.15 }, yellowtail: { c: 2, cm: [60, 108], v: 230, w: 3, L: 1.2 }, hairtail: { c: 2, cm: [80, 132], v: 210, w: 3, L: 1.6 }, octopus: { c: 2, cm: [50, 112], v: 260, w: 2.4, L: 1.2 },
  tuna: { c: 3, cm: [130, 215], v: 900, w: 1, L: 2.1 }, sunfish: { c: 3, cm: [120, 195], v: 800, w: 1, L: 1.9 }, angler: { c: 3, cm: [80, 124], v: 700, w: .9, L: 1.5 },
  shark: { c: 4, cm: [380, 530], v: 4200, w: 3, L: 4.6 }, oarfish: { c: 4, cm: [520, 830], v: 5200, w: 2, L: 8.2 }, coelacanth: { c: 4, cm: [160, 210], v: 4800, w: 1.5, L: 3.4 }, koi: { c: 4, cm: [150, 260], v: 8800, w: .8, L: 3.2 }
};
const CLS = [[], [], [], [], []]; for (const k in FISH) CLS[FISH[k].c].push(k);
/* numbers out of a place and a time: the same for everybody */
const mix = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const pickF = (L, q) => { let s = 0; for (const k of L) s += FISH[k].w; q *= s; for (const k of L) { q -= FISH[k].w; if (q <= 0) return k; } return L[L.length - 1]; };
/* places where fish go round: x, z, how wide */
const LANES = [[-61, -18, 4, 2.4], [-52, -12, 4, 2], [-46, -20, 3, 3], [-40, -36, 5, 2], [-25.5, -30, 3, 3], [-27, -12, 4, 2.4], [-18, -7, 4, 2], [-8, -6, 4, 2.2], [3, -6, 4, 2], [13, -7, 4, 2.2], [23, -9, 4, 2.4], [33, -11, 4, 2.6], [41.5, -11.5, 2.6, 3], [44, -18, 3, 4], [47, -33, 3, 4], [48, -47, 3, 4], [55, -62, 5, 2.4], [-4, -18, 6, 3], [18, -22, 6, 3]];
const BEAT = .86, BIGT = 240, BIGAT = 40, BIGLEN = 130, BIGS = [[46, -38, 5, 6], [-37, -42, 7, 4], [52, -64, 6, 4]];
/* the shadows under the water at a moment */
function shoal(T, gone) { const o = []; for (let i = 0; i < LANES.length; i++) { const P = 46 + (i * 7) % 17, u = T + i * 9.7, b = Math.floor(u / P), t = u - b * P; if (mix(b, i, 1) > .86) continue; const key = i + '.' + b; if (gone && gone.has(key)) continue; const q = mix(b, i, 2), c = q < .50 ? 0 : q < .80 ? 1 : q < .95 ? 2 : 3, sp = pickF(CLS[c], mix(b, i, 3)), [x, z, rx, rz] = LANES[i], d = mix(b, i, 4) < .5 ? -1 : 1, w = d * (.16 + .12 * mix(b, i, 5)) * (c > 2 ? .7 : 1), a = mix(b, i, 6) * 6.283 + t * w, k = .55 + .45 * Math.sin(t * .11 + i); const px = x + Math.cos(a) * rx * k, pz = z + Math.sin(a) * rz * k, e = .05, a2 = a + w * e, qx = x + Math.cos(a2) * rx * k, qz = z + Math.sin(a2) * rz * k; o.push({ key, sp, c, x: px, z: pz, yaw: Math.atan2(qx - px, qz - pz), L: FISH[sp].L, al: Math.min(1, t / 3, (P - t) / 3), gold: mix(b, i, 7) < .025, r: mix(b, i, 8), ph: i * 1.7 }); } const g = bigAt(T, gone); if (g) o.push(g); return o; }
/* now and then a giant comes near the breakwater or the pier, for everyone at the same time */
function bigAt(T, gone) { const b = Math.floor(T / BIGT), t = T - b * BIGT - BIGAT; if (t < 0 || t > BIGLEN) return null; const key = 'G' + b; if (gone && gone.has(key)) return null; const sp = pickF(CLS[4], mix(b, 77, 1)), s = Math.floor(mix(b, 77, 2) * BIGS.length), [x, z, rx, rz] = BIGS[s], w = (mix(b, 77, 3) < .5 ? -1 : 1) * .20, a = t * w + mix(b, 77, 4) * 6, px = x + Math.cos(a) * rx, pz = z + Math.sin(a) * rz, qx = x + Math.cos(a + w * .05) * rx, qz = z + Math.sin(a + w * .05) * rz; return { key, sp, c: 4, x: px, z: pz, yaw: Math.atan2(qx - px, qz - pz), L: FISH[sp].L, al: Math.min(1, t / 4, (BIGLEN - t) / 4), gold: false, r: mix(b, 77, 5), ph: 1, place: s, left: BIGLEN - t, t }; }
const nextBig = T => { const b = Math.floor(T / BIGT), t = T - b * BIGT; return t < BIGAT ? BIGAT - t : t < BIGAT + BIGLEN ? 0 : BIGT + BIGAT - t; };
const sizeOf = (sp, r) => { const f = FISH[sp], q = Math.pow(r, 1.35); return Math.round((f.cm[0] + (f.cm[1] - f.cm[0]) * q) * 10) / 10; }, worth = (sp, cm, gold) => { const f = FISH[sp], m = (f.cm[0] + f.cm[1]) / 2; return Math.max(5, Math.round(f.v * Math.pow(cm / m, 1.6) * (gold ? 10 : 1))); };
const levelOf = xp => Math.floor(1 + Math.pow(xp / 12, .58)), xpOf = l => Math.ceil(12 * Math.pow(l - 1, 1 / .58)), XP = [4, 10, 24, 60, 120];

/* ---------- one line in the water: everything from the throw to the fish in the hands ---------- */
class Angler {
  constructor(o) { this.say = o.say; this.R = o.rnd || Math.random; this.ph = 'free'; this.t = 0; this.gone = o.gone || new Set(); this.lv = o.lv || (() => 1); this.solo = o.solo; }
  rr(a, b) { return a + this.R() * (b - a); }
  go(p) { this.ph = p; this.t = 0; }
  get busy() { return this.ph !== 'free'; }
  /* throws towards the nearest shadow in front, or just out to sea */
  aim(x, z, yaw, T) { let b = null, bs = 1e9; for (const s of shoal(T, this.gone)) { const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz), a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw))); if (d > (s.c === 4 ? 21 : 15) || d < 1.5 || a > 1.15 || s.al < .5) continue; const q = d * (1 + a * .7) * (s.c === 4 ? .3 : 1); if (q < bs) { bs = q; b = s; } } if (b) { const d = Math.hypot(b.x - x, b.z - z), k = Math.max(0, d - .9 - b.L * .3) / d; for (const q of [k, Math.min(1, k + .1), 1]) { const px = x + (b.x - x) * q, pz = z + (b.z - z) * q; if (waterAt(px, pz)) return [px, pz, b]; } } for (const a of [0, .3, -.3, .6, -.6, .95, -.95]) for (const d of [7, 5.5, 9, 4, 11, 13]) { const px = x + Math.sin(yaw + a) * d, pz = z + Math.cos(yaw + a) * d; if (waterAt(px, pz)) return [px, pz, null]; } return null; }
  cast(x, z, yaw, T) { if (this.ph !== 'free') return false; const a = this.aim(x, z, yaw, T); if (!a) return false; this.fx = a[0]; this.fz = a[1]; this.yaw = Math.atan2(a[0] - x, a[1] - z); this.px = x; this.pz = z; this.fish = null; this.go('wind'); this.say('wind', { x: a[0], z: a[1], yaw: this.yaw }); return true; }
  /* the big button */
  press(T) { switch (this.ph) { case 'wait': case 'nib': if (this.t > .3 || this.ph === 'nib') { if (this.fish) { this.gone.add(this.fish.key); this.say('scare', { f: this.fish }); } this.back(); } return 'in'; case 'bite': { const f = this.fish; this.say('hook', { f, q: this.t }); this.pr = .12; this.ten = .25; this.surge = 0; this.st = this.rr(1, 2); this.sN = 0; this.hold = false; if (f.c === 0) { this.go('pull'); } else if (f.c === 4) { this.haulStart(T); } else { this.go('fight'); this.say('fight', { f }); } return 'hook'; } case 'fight': this.hold = true; return 'hold'; case 'haul': return this.beat(T); case 'show': if (this.t > .8) { this.go('free'); this.say('put'); } return 'put'; } return null; }
  release() { this.hold = false; }
  back() { this.fish = null; this.go('free'); this.say('in'); }
  step(dt, T) {
    if (this.ph === 'free') return; this.t += dt; const t = this.t, f = this.fish;
    switch (this.ph) {
      case 'wind': if (t > .38) { this.go('fly'); this.say('whip', { x: this.fx, z: this.fz }); } break;
      case 'fly': if (t > .78) { this.go('wait'); this.wt = this.rr(5, 8.5); this.seen = null; this.say('plop', { x: this.fx, z: this.fz }); } break;
      case 'wait': { /* somebody down there has seen it */ if (!this.seen) { let b = null, bd = 1e9; for (const s of shoal(T, this.gone)) { const d = Math.hypot(s.x - this.fx, s.z - this.fz) - s.L * .35; if (d < (s.c === 4 ? 6.5 : 3.4) && d < bd && s.al > .4) { bd = d; b = s; } } if (b && t > .5) { this.seen = b; this.ap = 0; this.fish = { key: b.key, sp: b.sp, c: b.c, gold: b.gold, r: b.r, L: b.L, x: b.x, z: b.z, yaw: b.yaw }; this.gone.add(b.key); this.nb = Math.floor(this.rr(0, b.c > 2 ? 3.9 : 3.2)); this.say('near', { f: this.fish }); } else if (t > this.wt) { const c = this.R() < .74 ? 0 : 1, sp = pickF(CLS[c], this.R()); this.fish = { key: 'r' + T, sp, c, gold: this.R() < .02, r: this.R(), L: FISH[sp].L, x: this.fx + this.rr(-3, 3), z: this.fz - 2.5, yaw: 0 }; this.seen = this.fish; this.nb = Math.floor(this.rr(0, 2.5)); } break; }
        /* it comes closer, nose first */ const F = this.fish, dx = this.fx - F.x, dz = this.fz - F.z, d = Math.hypot(dx, dz), stop = .18 + F.L * .5; F.yaw = turnTo(F.yaw, Math.atan2(dx, dz), 1 - Math.exp(-4.5 * dt)); if (d > stop) { const v = Math.min(d - stop, (F.c === 4 ? 2.2 : 1.5) * dt * (1 + .5 * Math.sin(T * 3))); F.x += dx / d * v; F.z += dz / d * v; } if (d < stop + .12) { this.go('nib'); this.nt = this.rr(.5, 1.3); } break; }
      case 'nib': if (t > this.nt) { this.t = 0; if (this.nb-- > 0) { this.nt = this.rr(.45, 1.5); this.dip = 1; this.say('nib', {}); } else { this.go('bite'); this.win = [.95, .80, .72, .66, .85][f.c] + Math.min(.15, this.lv() * .01); this.say('bite', { f }); } } this.dip = (this.dip || 0) * Math.exp(-7 * dt); break;
      case 'bite': if (t > this.win) { this.say('late', { f }); this.back(); } break;
      case 'pull': if (t > .55) this.land(); break;
      case 'fight': { const pw = [0, 1, 1.5, 2.1][f.c], lv = 1 + Math.min(.5, this.lv() * .02), help = 1 + (this.helpers || 0) * .45; this.st -= dt; if (this.st <= 0) { if (this.surge > 0) { this.surge = 0; this.st = this.rr(1.1, 2.3); } else { this.surge = 1; this.st = this.rr(.7, 1.25) + f.c * .1; this.sN++; this.say('surge', { n: this.sN }); } } if (this.hold) { this.ten += dt * (this.surge ? .78 * pw / lv : .30); if (!this.surge) this.pr += dt * .30 / pw * help * lv; else this.pr += dt * .04 * help; } else { this.ten -= dt * .85; this.pr -= dt * (this.surge ? .055 : .02) * pw; } this.ten = Math.max(.05, this.ten); this.pr = Math.max(.02, this.pr); if (this.ten >= 1) { this.say('snap', { f }); this.back(); } else if (this.pr >= 1) this.land(); break; }
      case 'haul': { const H = this.H; H.hp -= 0; const n = Math.floor(T / BEAT); if (n !== H.n) { H.n = n; H.beats++; /* those who stand by without a phone in their hands */ for (const h of H.npc) { const k = .55 + .45 * this.R(); this.pull(h, k); } if (H.beats > 2 && this.miss++ > 1) { H.hp = Math.min(H.mx, H.hp + H.mx * .012); } this.say('beat', { n }); } this.pr = 1 - H.hp / H.mx; if (H.hp <= 0) this.land(); else if (t > 42) { this.say('away', { f }); this.back(); } break; }
      case 'land': if (t > (f.c === 4 ? 1.35 : .85)) { this.go('show'); this.say('show', { f, cm: this.cm, v: this.v, gold: f.gold }); } break;
      case 'show': if (t > (f.c === 4 ? 9 : 6)) { this.go('free'); this.say('put'); } break;
    }
  }
  /* ---- the giant: everybody pulls to one beat ---- */
  haulStart(T) { const f = this.fish; this.H = { mx: 30, hp: 30, n: Math.floor(T / BEAT), beats: 0, who: {}, npc: [], cb: 0 }; this.miss = 0; this.go('haul'); this.say('big', { f }); }
  /* how well a tap sits on the beat: 1 right on it, 0 in between */
  static on(T) { const p = T / BEAT, d = Math.abs(p - Math.round(p)) * BEAT; return d < .10 ? 1 : d < .20 ? .7 : d < .30 ? .35 : .12; }
  beat(T) { const n = Math.round(T / BEAT); if (this.H.last === n) return 'early'; this.H.last = n; this.miss = 0; const q = Angler.on(T); this.pull('me', q); return q; }
  pull(who, q) { const H = this.H; if (!H) return; H.who[who] = (H.who[who] || 0) + 1; const s = Object.keys(H.who).length + H.npc.filter(h => !H.who[h]).length; H.hp -= q * (.52 + .09 * Math.min(8, s)); this.say('heave', { who, q }); }
  land() { const f = this.fish; this.cm = sizeOf(f.sp, f.r); this.v = worth(f.sp, this.cm, f.gold); this.go('land'); this.say('land', { f, cm: this.cm, v: this.v, gold: f.gold, big: f.c === 4, who: this.H ? Object.keys(this.H.who) : [] }); this.H = null; }
}
if (typeof module !== 'undefined') module.exports = { FISH, CLS, LANES, shoal, bigAt, nextBig, sizeOf, worth, levelOf, xpOf, XP, Angler, BEAT, mix };
