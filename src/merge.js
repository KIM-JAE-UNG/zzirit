/* ===== 찌릿 — the bubble tank, rules only (no drawing: robots play it in node). Every fish sits in a bubble. They fall into a
   narrow tank; two of a kind that touch melt into one of the next kind, from a small puffer to the whale, and what melts pushes its
   neighbours about, so that one thing leads to another. Lightning makes one bubble a step bigger. When the tank runs over it ends.
   Lengths: the tank is MG.W wide and MG.H high, its floor is y = 0, its middle x = 0. ===== */
const MG = {
  W: 6.6, H: 8.7, G: 19, R: [.36, .47, .60, .75, .91, 1.08, 1.27, 1.48, 1.71, 1.97, 2.32], PT: [10, 30, 60, 100, 150, 210, 280, 360, 450, 550, 800], KING: 3000, ZAP: 13, MAXZ: 3, LIFE: 1.5,
  ID: ['kusafugu', 'd_dumbo', 'maaji', 'kawahagi', 'mebaru', 'kurodai', 'madai', 'buri', 'kuromaguro', 'd_mola', 'whale'], WT: [30, 26, 20, 14, 10]
};
class Merge {
  // o: { seed, real: [which kinds I have really caught] }
  constructor(o = {}) { let a = (o.seed >>> 0) || 1; this.R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; this.real = new Set(o.real || []); this.B = []; this.ev = []; this.t = 0; this.uid = 1; this.sc = 0; this.n = 0; this.mg = 0; this.cmb = 0; this.cT = 0; this.long = 0; this.top = 0; this.chg = 0; this.zaps = 1; this.wait = 0; this.over = false; this.last = [-1, -1]; this.cur = this.pick(); this.next = this.pick(); }
  emit(k, x) { this.ev.push(Object.assign({ k }, x)); }
  // the next one: small ones mostly, and never the same kind three times running
  pick() { const n = this.n < 3 ? 2 : this.n < 8 ? 3 : 5; let k = 0; for (let i = 0; i < 6; i++) { let s = 0; for (let j = 0; j < n; j++) s += MG.WT[j]; let r = this.R() * s; for (k = 0; k < n - 1; k++) if ((r -= MG.WT[k]) < 0) break; if (!(this.last[0] === k && this.last[1] === k)) break; } this.last = [this.last[1], k]; return k; }
  lim(k, x) { const r = MG.R[k], m = MG.W / 2 - r - .01; return Math.max(-m, Math.min(m, x)); }
  add(k, x, y, o) { const b = Object.assign({ n: this.uid++, k, x: this.lim(k, x), y, vx: 0, vy: 0, r: MG.R[k], r1: MG.R[k], g: 1, a: 0, w: 0, t: 0, hi: 0, sq: 0 }, o); this.B.push(b); if (k > this.top) this.top = k; return b; }
  drop(x) { if (this.over || this.wait > 0) return false; const k = this.cur, b = this.add(k, x + (this.R() - .5) * .02, MG.H + 1.05, { vy: -3 }); this.cur = this.next; this.next = this.pick(); this.wait = .40; this.n++; this.emit('drop', { k, x: b.x }); return true; }
  // lightning: this one becomes a step bigger, just so
  zap(n) { const b = this.B.find(q => q.n === n); if (!b || this.over || this.zaps < 1 || b.k > 9) return false; this.zaps--; this.emit('zap', { x: b.x, y: b.y, b: b.k }); this.B.splice(this.B.indexOf(b), 1); this.born(b.k + 1, b.x, b.y, 0, 0, b.r, 1); return true; }
  points(k) { return Math.round(MG.PT[k] * Math.min(4, 1 + .3 * Math.max(0, this.cmb - 1)) * (this.real.has(MG.ID[k]) ? 1.5 : 1)); }
  born(k, x, y, vx, vy, r0, zap) { this.cmb = this.cT > 0 ? this.cmb + 1 : 1; this.cT = .95; if (this.cmb > this.long) this.long = this.cmb; const v = this.points(k); this.sc += v; const b = this.add(k, x, Math.max(y, .2), { vx, vy, r: r0, g: 0, r0 }); this.push(b, 2.1 + k * .22); this.emit('merge', { b: k, x: b.x, y: b.y, c: this.cmb, v, n: b.n, real: this.real.has(MG.ID[k]) ? 1 : 0, zap }); if (!zap) { this.mg++; this.chg++; if (this.chg >= MG.ZAP && this.zaps < MG.MAXZ) { this.chg = 0; this.zaps++; this.emit('charge', { n: this.zaps }); } } return b; }
  push(b, f) { const R = MG.R[b.k]; for (const q of this.B) { if (q === b) continue; const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || .01, g = d - R - q.r; if (g < .9) { const v = f * (1 - Math.max(0, g) / .9) / Math.sqrt(.6 + q.r); q.vx += dx / d * v; q.vy += dy / d * v * .8 + .3; } } }
  step(dt) {
    this.t += dt; if (this.wait > 0) this.wait -= dt; if (this.cT > 0 && (this.cT -= dt) <= 0) this.cmb = 0; const S = 3, h = dt / S, X = MG.W / 2, B = this.B; if (this.over) { return; }
    for (const b of B) { b.t += dt; if (b.g < 1) { b.g = Math.min(1, b.g + dt / .15); const e = 1 - Math.pow(1 - b.g, 3); b.r = b.r0 + (b.r1 - b.r0) * e; } b.sq *= Math.exp(-9 * dt); }
    let M = null; for (let s = 0; s < S; s++) {
      for (const b of B) { b.vy -= MG.G * h; const v = Math.hypot(b.vx, b.vy); if (v > 15) { b.vx *= 15 / v; b.vy *= 15 / v; } b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; b.vx *= 1 - .35 * h; b.w *= 1 - 1.2 * h; }
      for (let it = 0; it < 3; it++) {
        for (let i = 0; i < B.length; i++) { const a = B[i]; for (let j = i + 1; j < B.length; j++) { const b = B[j], R = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y; if (dx > R + .02 || dx < -R - .02 || dy > R + .02 || dy < -R - .02) continue; const d = Math.hypot(dx, dy) || .001; if (d > R + .015) continue; if (a.k === b.k && a.t > .06 && b.t > .06 && !a.mt && !b.mt) { a.mt = b.mt = 1; (M || (M = [])).push([a, b]); } if (d >= R) continue; const nx = dx / d, ny = dy / d, ma = a.r * a.r, mb = b.r * b.r, im = 1 / (ma + mb), o = (R - d) * .62; a.x -= nx * o * mb * im; a.y -= ny * o * mb * im; b.x += nx * o * ma * im; b.y += ny * o * ma * im; const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn < 0) { const p = -vn * (vn < -2.4 ? 1.14 : 1), hit = -vn; a.vx -= nx * p * mb * im; a.vy -= ny * p * mb * im; b.vx += nx * p * ma * im; b.vy += ny * p * ma * im; if (hit > 2.5) { a.sq = Math.max(a.sq, Math.min(1, hit * .07)); b.sq = Math.max(b.sq, Math.min(1, hit * .07)); if (hit > 4 && (a.t < 1.2 || b.t < 1.2) && !a.ld && !b.ld) { if (a.t < b.t) a.ld = 1; else b.ld = 1; this.emit('land', { v: hit, x: a.x + nx * a.r, y: a.y + ny * a.r }); } } } const tx = -ny, ty = nx, vt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty - a.w * a.r - b.w * b.r, p = -vt * .12; a.vx -= tx * p * mb * im; a.vy -= ty * p * mb * im; b.vx += tx * p * ma * im; b.vy += ty * p * ma * im; a.w -= p * .8 / a.r * mb * im; b.w -= p * .8 / b.r * ma * im; } }
        for (const b of B) { if (b.x < -X + b.r) { b.x = -X + b.r; if (b.vx < 0) b.vx *= -.12; b.vy *= .995; } if (b.x > X - b.r) { b.x = X - b.r; if (b.vx > 0) b.vx *= -.12; b.vy *= .995; } if (b.y < b.r) { if (b.vy < -4 && !b.ld) { b.ld = 1; this.emit('land', { v: -b.vy, x: b.x, y: 0 }); b.sq = Math.max(b.sq, Math.min(1, -b.vy * .07)); } b.y = b.r; if (b.vy < 0) b.vy *= b.vy < -3 ? -.10 : 0; const q = b.vx + b.w * b.r; b.vx -= q * .10; b.w -= q * .10 / b.r; } }
      }
    }
    if (M) for (const [a, b] of M) { const i = B.indexOf(a), j = B.indexOf(b); if (i < 0 || j < 0) { a.mt = b.mt = 0; continue; } B.splice(Math.max(i, j), 1); B.splice(Math.min(i, j), 1); const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; if (a.k >= 10) { this.cmb = this.cT > 0 ? this.cmb + 1 : 1; this.cT = .95; this.sc += MG.KING; this.kings = (this.kings || 0) + 1; this.push({ x, y, k: 10 }, 9); this.emit('king', { x, y, v: MG.KING }); continue; } this.born(a.k + 1, x, y, (a.vx + b.vx) * .3, (a.vy + b.vy) * .3 + .6, a.r); }
    // over the edge for too long: it ends
    let w = 0; for (const b of B) { if (b.t > .9 && b.y + b.r > MG.H && Math.abs(b.vy) < 3.5) b.hi += dt; else b.hi = Math.max(0, b.hi - dt * 2.5); if (b.hi > w) w = b.hi; } this.warn = Math.min(1, w / MG.LIFE); if (w >= MG.LIFE) { this.over = true; this.emit('over', { sc: this.sc }); }
  }
  // how high it is filled at x
  high(x) { let y = 0; for (const b of this.B) { const d = Math.abs(b.x - x); if (d < b.r) y = Math.max(y, b.y + Math.sqrt(b.r * b.r - d * d)); } return y; }
}
/* someone who plays it: looks for its like, else for the next bigger one, else for a low place. skill 0–1 */
class MergeBot {
  constructor(M, skill, R) { this.M = M; this.s = skill; this.R = R || Math.random; this.w = 0; }
  step(dt) { const M = this.M; if (M.over || (this.w -= dt) > 0 || M.wait > 0) return; this.w = .45 + this.R() * .4 * (1.4 - this.s); if (M.zaps > 0 && M.warn > .2 || M.zaps >= MG.MAXZ) { const L = M.B.filter(b => b.k < 10).sort((a, b) => b.k - a.k), q = L.find(b => M.B.some(c => c !== b && c.k === b.k + 1 && Math.hypot(c.x - b.x, c.y - b.y) < c.r + b.r + .1)) || L[0]; if (q) { M.zap(q.n); return; } } if (this.R() > .55 + this.s * .45) { M.drop((this.R() - .5) * MG.W); return; } const k = M.cur, r = MG.R[k]; let bx = 0, bs = -1e9; for (let i = 0; i <= 26; i++) { const x = M.lim(k, (i / 26 - .5) * MG.W); let y = r, hit = null; for (const b of M.B) { const d = Math.abs(b.x - x), R = b.r + r; if (d < R) { const q = b.y + Math.sqrt(R * R - d * d); if (q > y) { y = q; hit = b; } } } let s = -y * 1.1; if (hit) { if (hit.k === k) s += 9 + k; else if (hit.k === k + 1) s += 1.6; else s -= Math.abs(hit.k - k) * .28 + (hit.k < k ? 1.2 : 0); } s -= Math.abs(Math.abs(x) - MG.W / 2) * .05; if (s > bs) { bs = s; bx = x; } } M.drop(bx); }
}
