// Robots with human hands: they see late (lag), aim roughly (sig), sometimes doze off (lapse), and are more or less careful.
const G = require('./load.cjs'); const { DeepRun, dpRng, DP_W, dpStrong, dpHold, dpM } = G;
const SK = { new: { lag: .32, sig: .13, tn: .13, care: .35, steer: .5, lapse: .14 }, mid: { lag: .22, sig: .075, tn: .07, care: .7, steer: .8, lapse: .07 }, pro: { lag: .16, sig: .04, tn: .035, care: .95, steer: 1, lapse: .02 } };
const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.283 * R());
// o: { skill, seed, rs (the robot's own luck), pool, gear, pw (goes deeper while the next one pulls less than this), deep (sinks this part of the line first) }
function play(o) {
  const S = SK[o.skill || 'mid'], R = dpRng(o.rs || 1), r = new DeepRun({ seed: o.seed, pool: o.pool, gear: o.gear, luck: o.luck || 0 }); r.cast(Math.min(1, Math.max(.2, .8 + gauss(R) * S.sig * 1.5)));
  const dt = 1 / 60, buf = [], log = { ev: {}, events: [] }; let strikeAt = null, press = false, noise = 0, nt = 0, lag = S.lag, care = 0, decide = 0;
  const lagged = () => buf[Math.max(0, buf.length - 1 - Math.round(lag * 60))], set = on => { if (on !== press) { press = on; if (on) r.press(r.x / DP_W); else r.release(); } };
  for (let i = 0; i < 60 * 400 && r.phase !== 'end'; i++) {
    press = r.hold; buf.push({ tn: r.tn == null ? .42 : r.tn, warn: r.phase === 'fight' && r.ev.some(e => e.k === 'warn'), burst: r.burst }); if (buf.length > 60) buf.shift(); if ((nt -= dt) <= 0) { nt = .25; noise = gauss(R) * S.tn; lag = S.lag * (.8 + .6 * R()) + (R() < S.lapse ? .35 : 0); }
    if (r.phase === 'dive') {
      const near = r.fish.filter(f => f.eats && f.st !== 'fled' && !f.off && Math.abs(f.d - r.d) < 5 && Math.abs(f.x - r.x) < DP_W * 1.6).sort((a, b) => Math.hypot(a.x - r.x, a.d - r.d) - Math.hypot(b.x - r.x, b.d - r.d)), f = near.find(f => f.st === 'look' || f.st === 'go') || (dpM(r.d) >= (o.deep || 0) * dpM(r.maxD) || r.d > r.maxD - 1 ? near[0] : null);
      if (f && R() < S.steer + .3) { r.key = Math.abs(f.x - r.x) > 1 ? Math.sign(f.x - r.x) : 0; if (f.d > r.d + 1 && f.st === 'roam') set(true); else { set(false); if (f.tmp !== 'rush' && R() < dt * 1.1) { r.press(0); r.rt += .05; r.release(); press = false; } } } else { r.key = 0; set(r.d < r.maxD - .5); }
    } else if (r.phase === 'strike') { set(false); if (strikeAt == null) strikeAt = r.sAt + gauss(R) * S.sig; if (r.sT / r.sLen >= strikeAt) { r.press(0); strikeAt = null; for (const b of buf) b.tn = .42; } }
    else if (r.phase === 'fight') { const l = lagged(), up = .77 + noise, lo = .5 + noise; if (l.warn && R() < S.care) care = .4 + R() * .3; if (care > 0) care -= dt; if (press && (l.tn > up || care > 0 || (l.burst && R() < S.care * .5 && r.pw > .8))) set(false); else if (!press && l.tn < lo && care <= 0 && !(l.burst && r.pw > .9 && S.care > .5)) set(true); r.key = 0; r.rod = S.care > .5 ? -r.fdir * .6 : 0; }
    else if (r.phase === 'choice') { if (!decide) decide = r.cT + .8; if (r.cT >= decide) { decide = 0; r.pick(dpStrong(r.next.sp, r.next.cm) / dpHold(r.g) < (o.pw || 1.6) ? 'down' : 'up'); } }
    r.ev.length = 0; r.step(dt); for (const e of r.ev) { log.ev[e.k] = (log.ev[e.k] || 0) + 1; if (o.keep) log.events.push(e.k); }
  }
  return Object.assign({ log, run: r }, r.over || { how: 'timeout', n: r.chain.length, total: 0, best: dpM(r.bestD), fish: [], t: r.rt });
}
// one fight only: a fish of this kind and size against this rod; → caught or not
function fight(skill, sp, cm, rod, rs) {
  const S = SK[skill], R = dpRng(rs), r = new DeepRun({ seed: rs, pool: G.dpPool('KS', 11), gear: { rod } }); r.cast(.8); r.phase = 'dive'; r.d = 20; const f = { id: 1, sp, cm, len: 1, grade: 'B', v: 0, x: 0, d: 20, z: 0, dir: 1, seed: R() * 9, ph: 0, val: 1, st: 'go', t: 0, y0: 20, spd: 1, vx: 0 }; r.fish = [f]; r.bite(f); r.sT = r.sAt * r.sLen; r.strike(); r.press(0);
  const buf = []; let nz = 0, nt = 0, care = 0, lag = S.lag; for (let i = 0; i < 60 * 90 && r.phase === 'fight'; i++) { buf.push({ tn: r.tn, warn: r.ev.some(e => e.k === 'warn'), burst: r.burst }); if (buf.length > 60) buf.shift(); const l = buf[Math.max(0, buf.length - 1 - Math.round(lag * 60))]; if ((nt -= 1 / 60) <= 0) { nt = .25; nz = gauss(R) * S.tn; lag = S.lag * (.8 + .6 * R()) + (R() < S.lapse ? .35 : 0); } if (l.warn && R() < S.care) care = .4 + R() * .3; if (care > 0) care -= 1 / 60; if (r.hold && (l.tn > .77 + nz || care > 0 || (l.burst && R() < S.care * .5 && r.pw > .8))) r.release(); else if (!r.hold && l.tn < .5 + nz && care <= 0 && !(l.burst && r.pw > .9 && S.care > .5)) r.press(0); r.rod = S.care > .5 ? -r.fdir * .6 : 0; r.ev.length = 0; r.step(1 / 60); r.fish = r.on ? [r.on] : []; }
  return { ok: r.phase === 'choice' || r.phase === 'up', t: r.fT, pw: r.pw };
}
module.exports = { play, fight, SK };
