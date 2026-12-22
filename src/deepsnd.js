/* ===== 찌릿 — the game's sound: everything is made by the device while playing (Web Audio), nothing is downloaded.
   Water that darkens with depth, a reel that clicks, a drag that screams, a coin run that climbs a scale, and music that
   gains an instrument with every fish on the chain. DSND.fx.<name>() plays once; DSND.loop(name, level, rate) holds. ===== */
const DSND = (() => {
  let ac = null, out, comp, fxB, muB, wet, nz, on = true, mus = true, loops = {}, seq = null, lastCoin = 0;
  const now = () => ac.currentTime, SC = [0, 2, 4, 7, 9]; // five-tone scale for everything that climbs
  const hz = n => 440 * Math.pow(2, (n - 69) / 12), pent = i => 12 * Math.floor(i / 5) + SC[i % 5];
  function wake() { // must be called from a tap
    if (!on) return false;
    try {
      if (!ac) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A({ latencyHint: 'interactive' }); comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .09; out = ac.createGain(); out.gain.value = .92; const push = ac.createGain(); push.gain.value = 1.7; comp.connect(push).connect(lim).connect(out).connect(ac.destination);
        fxB = ac.createGain(); fxB.gain.value = .85; fxB.connect(comp); muB = ac.createGain(); muB.gain.value = mus ? .42 : 0; muB.connect(comp);
        nz = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const ir = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length, k = .15 + .75 * t; lp += ((Math.random() * 2 - 1) - lp) * (1 - k); q[i] = lp * Math.pow(1 - t, 2.6) * 2.4; } } const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .5; wet.connect(cv).connect(comp);
      }
      if (ac.state !== 'running') ac.resume(); return true;
    } catch (e) { return false; }
  }
  const ok = () => on && ac && ac.state === 'running';
  function env(g, t, a, peak, d, end = .0001) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  // a tone: f (Hz), o { to, type, a, d, v, w (echo), t (later), bus, det, lp }
  function tone(f, o = {}) {
    const t = now() + (o.t || 0), n = ac.createOscillator(), g = ac.createGain(); n.type = o.type || 'sine'; n.frequency.setValueAtTime(f, t); if (o.to) n.frequency.exponentialRampToValueAtTime(Math.max(8, o.to), t + (o.gl || (o.a || .004) + (o.d || .2))); if (o.det) n.detune.value = o.det; env(g, t, o.a || .004, o.v == null ? .2 : o.v, o.d || .2); let x = n;
    if (o.lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(o.lp, t); if (o.lpTo) q.frequency.exponentialRampToValueAtTime(o.lpTo, t + (o.a || .004) + (o.d || .2)); q.Q.value = o.q || 1; x.connect(q); x = q; }
    x.connect(g); g.connect(o.bus || fxB); if (o.w) { const s = ac.createGain(); s.gain.value = o.w; g.connect(s).connect(wet); } n.start(t); n.stop(t + (o.a || .004) + (o.d || .2) + .05); return n;
  }
  // a burst of noise: o { f, to, q, type, a, d, v, w, t }
  function hiss(o = {}) {
    const t = now() + (o.t || 0), n = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nz; n.loop = true; q.type = o.type || 'bandpass'; q.frequency.setValueAtTime(o.f || 900, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + (o.a || .004) + (o.d || .2)); q.Q.value = o.q || 1; env(g, t, o.a || .004, o.v == null ? .3 : o.v, o.d || .2); n.connect(q).connect(g).connect(o.bus || fxB); if (o.w) { const s = ac.createGain(); s.gain.value = o.w; g.connect(s).connect(wet); } n.start(t, Math.random() * 1.5); n.stop(t + (o.a || .004) + (o.d || .2) + .05);
  }
  const chord = (ns, o) => ns.forEach((n, i) => tone(hz(n), Object.assign({}, o, { t: (o.t || 0) + i * (o.st || 0) })));
  const FX = {
    tap() { tone(1500, { to: 900, d: .05, v: .1 }); }, no() { tone(220, { to: 150, d: .16, v: .2, type: 'triangle' }); },
    whip() { hiss({ f: 700, to: 4200, q: 1.4, a: .05, d: .22, v: .88 }); hiss({ f: 3500, to: 900, q: 3, a: .02, d: .5, v: .264, t: .16 }); },
    splash(k = 1) { hiss({ f: 1400, to: 300, q: .6, a: .004, d: .35 + k * .3, v: .4 + k * .3, w: .3 }); hiss({ f: 5200, to: 1800, q: .7, a: .01, d: .5 + k * .3, v: .16 + .1 * k, t: .03 }); tone(170, { to: 52, d: .3 + .2 * k, v: .3 + .25 * k }); for (let i = 0; i < 3 + k * 3; i++) tone(500 + Math.random() * 900, { to: 1400 + Math.random() * 900, d: .05, v: .05, t: .1 + Math.random() * .35 }); },
    twitch() { tone(620, { to: 980, d: .06, v: .192, type: 'triangle' }); },
    look() { tone(1180, { to: 1240, d: .22, v: .085, w: .6 }); }, spook() { hiss({ f: 1800, to: 500, d: .18, v: .18 }); tone(700, { to: 260, d: .16, v: .07 }); },
    coin(n = 1, gold) { const t = now(); if (t - lastCoin < .028) return; lastCoin = t; const f = hz(74 + pent(Math.min(24, n - 1))); tone(f, { d: .16, v: .221, type: 'triangle' }); tone(f * 2.01, { d: .1, v: .102 }); if (gold) tone(f * 3, { d: .22, v: .102, t: .03, w: .5 }); },
    set() { chord([86, 90, 93, 98], { st: .035, d: .3, v: .162, type: 'triangle', w: .4 }); }, chest() { chord([74, 78, 81, 86, 90], { st: .05, d: .5, v: .204, type: 'triangle', w: .5 }); hiss({ f: 7000, q: 2, a: .05, d: .6, v: .136, w: .4 }); },
    fresh() { for (let i = 0; i < 6; i++) tone(400 + i * 120, { to: 800 + i * 160, d: .09, v: .09, t: i * .045 }); chord([79, 86], { d: .4, v: .08, w: .5, t: .2 }); },
    sting() { hiss({ f: 2600, to: 700, q: 5, d: .3, v: .35 }); tone(980, { to: 90, d: .3, v: .2, type: 'sawtooth', lp: 2200 }); },
    // 찌릿! — a spark, a drop, a shiver
    bite(big) { hiss({ f: 6200, to: 1800, q: 4, a: .001, d: .16, v: .5 }); for (let i = 0; i < 5; i++) tone(1700 + Math.random() * 2600, { to: 300, d: .05 + Math.random() * .05, v: .12, type: 'square', t: i * .026, lp: 5200 }); tone(big ? 92 : 128, { to: 34, d: .7, v: .6, type: 'triangle' }); tone(1900, { to: 1880, a: .1, d: .7, v: .035, w: .8 }); },
    perfect(n = 1) { const b = Math.min(5, n - 1); chord([79 + b, 83 + b, 86 + b, 91 + b], { st: .022, d: .55, v: .15, type: 'triangle', w: .5 }); hiss({ f: 8000, to: 2600, q: 2, a: .001, d: .28, v: .42 }); tone(120, { to: 42, d: .32, v: .6, type: 'triangle' }); },
    good() { chord([74, 81], { st: .02, d: .3, v: .14, type: 'triangle', w: .3 }); tone(110, { to: 48, d: .22, v: .4 }); hiss({ f: 3000, to: 900, d: .12, v: .22 }); }, bad() { tone(190, { to: 80, d: .22, v: .3, type: 'triangle' }); hiss({ f: 1200, to: 400, d: .15, v: .2 }); },
    missed() { tone(520, { to: 130, d: .4, v: .15, type: 'triangle' }); hiss({ f: 900, to: 260, d: .35, v: .2 }); },
    warn() { tone(980, { d: .06, v: .288, type: 'square', lp: 2600 }); tone(980, { d: .06, v: .288, type: 'square', lp: 2600, t: .09 }); }, burst() { hiss({ f: 500, to: 1900, q: 1.2, a: .02, d: .3, v: .34 }); tone(80, { to: 46, d: .25, v: .4 }); },
    snap() { hiss({ f: 7000, to: 600, q: .8, a: .001, d: .22, v: .8 }); tone(2400, { to: 60, d: .5, v: .3, type: 'sawtooth', lp: 4200, w: .4 }); tone(70, { to: 28, d: .9, v: .6 }); tone(659, { to: 622, a: .3, d: 1.3, v: .05, t: .35, w: .7 }); },
    tame(n = 1) { const b = (n - 1) * 2; chord([67 + b, 71 + b, 74 + b, 79 + b, 83 + b], { st: .045, d: .5, v: .14, type: 'triangle', w: .4 }); tone(98, { to: 49, d: .4, v: .4 }); hiss({ f: 5000, to: 2200, d: .3, v: .16 }); },
    choice() { tone(hz(50), { a: .2, d: 1.1, v: .12, type: 'sawtooth', lp: 500, w: .4 }); }, down(n = 1) { tone(320, { to: 46, d: .7, v: .4, type: 'sawtooth', lp: 900, w: .3 }); hiss({ f: 1800, to: 200, a: .02, d: .7, v: .3 }); chord([50, 57, 62 + Math.min(12, n * 2)], { d: .8, v: .09, type: 'sawtooth', lp: 1400, w: .5 }); }, upPick() { chord([74, 78, 81], { st: .04, d: .4, v: .192, type: 'triangle', w: .4 }); },
    rise(len = 2) { tone(90, { to: 980, a: len * .7, d: len * .35, gl: len, v: .1, type: 'sawtooth', lp: 1600, w: .4 }); hiss({ f: 300, to: 5200, q: .9, a: len * .85, d: .25, v: .26 }); },
    leap(k = 0) { tone(hz(62 + pent(k)), { to: hz(74 + pent(k)), d: .22, v: .208, type: 'triangle', w: .3 }); }, slam(g = 'B') { tone(g === 'S' ? 78 : 104, { to: 34, d: g === 'S' ? .8 : .35, v: .7, type: 'triangle' }); hiss({ f: 2200, to: 300, q: .6, a: .001, d: g === 'S' ? .5 : .2, v: .45 }); if (g === 'S') chord([67, 74, 79, 83, 86, 91], { st: .02, d: 1.1, v: .1, type: 'sawtooth', lp: 3600, w: .7 }); else if (g === 'A') chord([74, 79, 83], { st: .02, d: .6, v: .1, type: 'triangle', w: .5 }); },
    tick(k = 0) { tone(1200 + k * 1500, { d: .03, v: .055, type: 'square', lp: 5200 }); }, total() { chord([67, 71, 74, 79, 83, 86], { st: .03, d: .9, v: .11, type: 'triangle', w: .6 }); tone(98, { to: 49, d: .5, v: .5 }); },
    fresh_kind() { chord([72, 76, 79, 84, 88, 91], { st: .07, d: .8, v: .209, type: 'triangle', w: .7 }); chord([60, 64, 67], { d: 1.2, v: .114, type: 'sawtooth', lp: 1800, w: .5 }); }, best() { [0, .12, .24, .42].forEach((t, i) => chord([[67, 71], [71, 74], [74, 79], [79, 83, 86]][i], { t, d: i === 3 ? 1 : .2, v: .154, type: 'square', lp: 2800, w: .5 })); },
    buy(l = 0) { hiss({ f: 3400, q: 6, d: .05, v: .6 }); hiss({ f: 2200, q: 6, d: .06, v: .6, t: .07 }); chord([76, 83, 88].map(n => n + Math.min(7, l >> 1)), { st: .05, d: .45, v: .22, type: 'triangle', w: .4, t: .1 }); },
    boil() { hiss({ f: 300, to: 2600, q: .7, a: .9, d: .6, v: .76, w: .4 }); [0, .14, .28, .42, .56, .7].forEach((t, i) => tone(hz(62 + pent(i)), { t, d: .16, v: .247, type: 'square', lp: 2600 })); }, snatch(n = 1) { const f = hz(69 + pent(Math.min(20, n - 1))); hiss({ f: 3800, to: 900, q: 1.5, d: .12, v: .448 }); tone(f, { d: .22, v: .238, type: 'triangle', w: .25 }); tone(f * 1.5, { d: .14, v: .112, t: .03 }); }, ouch() { tone(140, { to: 60, d: .4, v: .4, type: 'sawtooth', lp: 900 }); hiss({ f: 700, d: .2, v: .3 }); },
    zone() { tone(hz(38), { a: .4, d: 2.4, v: .3, w: .6 }); tone(hz(57), { a: .5, d: 2.2, v: .05, type: 'sawtooth', lp: 900, w: .8 }); tone(hz(64), { a: .8, d: 2.0, v: .04, w: .9 }); }, edge() { tone(140, { d: .12, v: .35, type: 'triangle' }); tone(880, { d: .3, v: .07, t: .05, w: .4 }); }, whale() { tone(210, { to: 330, a: .5, d: 1.6, gl: 1.2, v: .06, w: 1 }); tone(330, { to: 150, a: .3, d: 1.9, gl: 2, v: .05, t: 1.5, w: 1 }); }
  };
  const fx = new Proxy({}, { get: (_, k) => (...a) => { if (ok() && FX[k]) try { FX[k](...a); } catch (e) { /* a sound is never worth an error */ } } });

  /* --- sounds that last --- */
  function mk(name) {
    const g = ac.createGain(); g.gain.value = 0; g.connect(fxB); const L = { g, lv: 0 };
    if (name === 'sea') { const n = ac.createBufferSource(); n.buffer = nz; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = .4; n.connect(f).connect(g); n.start(); L.set = (v, r) => { f.frequency.setTargetAtTime(110 + 900 * r, now(), .3); }; }
    else if (name === 'rush') { const n = ac.createBufferSource(); n.buffer = nz; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = .8; n.connect(f).connect(g); n.start(); L.set = (v, r) => { f.frequency.setTargetAtTime(260 + 1500 * r, now(), .08); }; }
    else if (name === 'reel') { // a ratchet: clicks at a rate
      let next = 0; L.set = () => {}; L.tick = (v, r) => { if (v < .02) return; const t = now(); if (next < t) next = t; while (next < t + .06) { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain(); n.buffer = nz; f.type = 'bandpass'; f.frequency.value = 2300 + r * 900; f.Q.value = 5; e.gain.setValueAtTime(.5 * v, next); e.gain.exponentialRampToValueAtTime(.001, next + .022); n.connect(f).connect(e).connect(fxB); n.start(next, Math.random()); n.stop(next + .03); next += 1 / (9 + 24 * r); } }; }
    else if (name === 'drag') { const o1 = ac.createOscillator(), n = ac.createBufferSource(), am = ac.createGain(), lf = ac.createOscillator(), f = ac.createBiquadFilter(); o1.type = 'sawtooth'; o1.frequency.value = 900; n.buffer = nz; n.loop = true; lf.type = 'square'; lf.frequency.value = 46; const lg = ac.createGain(); lg.gain.value = .5; am.gain.value = .5; lf.connect(lg).connect(am.gain); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 2.2; const m = ac.createGain(); m.gain.value = .12; o1.connect(m).connect(f); n.connect(f); f.connect(am).connect(g); o1.start(); n.start(); lf.start(); L.set = (v, r) => { lf.frequency.setTargetAtTime(30 + 60 * r, now(), .05); f.frequency.setTargetAtTime(1900 + 1700 * r, now(), .05); }; }
    else if (name === 'strain') { const o1 = ac.createOscillator(), f = ac.createBiquadFilter(), v2 = ac.createOscillator(), vg = ac.createGain(); o1.type = 'sawtooth'; o1.frequency.value = 220; v2.frequency.value = 9; vg.gain.value = 10; v2.connect(vg).connect(o1.frequency); f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 7; o1.connect(f).connect(g); o1.start(); v2.start(); L.set = (v, r) => { o1.frequency.setTargetAtTime(170 + 420 * r, now(), .04); f.frequency.setTargetAtTime(700 + 1800 * r, now(), .04); }; }
    return L;
  }
  const VOL = { sea: .22, rush: .3, reel: .5, drag: .32, strain: .10 };
  function loop(name, lv, rate = .5) { if (!ok() || !(lv >= 0) || !(rate >= 0)) return; const L = loops[name] || (loops[name] = mk(name)); if (L.set) L.set(lv, rate); if (L.tick) return L.tick(lv, rate); L.g.gain.setTargetAtTime(lv * VOL[name], now(), lv > L.lv ? .03 : .09); L.lv = lv; }
  const hush = () => { for (const k in loops) if (loops[k].g) { loops[k].g.gain.setTargetAtTime(0, now(), .08); loops[k].lv = 0; } };

  /* --- the music: four chords, one more instrument with every fish on the chain --- */
  const PROG = { sun: [[53, 60, 64, 69, 72], [48, 55, 64, 67, 71], [50, 57, 62, 65, 72], [46, 58, 62, 65, 69]], deep: [[50, 57, 60, 65, 69], [46, 53, 60, 62, 69], [43, 55, 58, 62, 65], [45, 57, 61, 64, 67]], abyss: [[38, 50, 57, 63, 65], [39, 51, 58, 62, 67], [36, 48, 55, 60, 63], [37, 49, 56, 61, 64]] };
  const M = { mood: 'sun', lvl: 0, bpm: 96, step: 0, next: 0, hot: 0 };
  function beat() {
    if (!ok() || !mus) return; const t = now(); if (M.next < t) M.next = t + .05; const six = 60 / M.bpm / 4;
    while (M.next < t + .16) { play(M.step, M.next - t, six); M.step = (M.step + 1) % 64; M.next += six * (M.step % 2 ? 1.06 : .94); }
  }
  function play(s, at, six) {
    const ch = PROG[M.mood][s >> 4], q = s % 16, l = M.lvl, b = muB;
    if (q === 0) ch.slice(1).forEach((n, i) => { tone(hz(n), { a: .7, d: six * 15, v: .085, type: 'sawtooth', lp: M.mood === 'sun' ? 1100 : 640, lpTo: 300, det: i % 2 ? 6 : -6, bus: b, t: at, w: .5 }); }); // the pad
    if (l >= 1 && [0, 6, 10].includes(q)) tone(hz(ch[0] - (ch[0] > 45 ? 12 : 0)), { d: .3, v: .26, type: 'triangle', bus: b, t: at });
    if (l >= 2) { if (q % 8 === 0) { tone(120, { to: 40, d: .18, v: .55, bus: b, t: at }); } if (q % 4 === 2) hiss({ f: 9000, q: 1, d: .04, v: .10, bus: b, t: at }); }
    if (l >= 3) { if (q === 4 || q === 12) { hiss({ f: 1900, q: .7, d: .14, v: .26, bus: b, t: at }); tone(210, { to: 130, d: .1, v: .2, bus: b, t: at }); } if (l >= 5 && q % 2) hiss({ f: 10500, q: 1, d: .025, v: .06, bus: b, t: at }); }
    if (l >= 1 || M.mood === 'sun') { const pat = l >= 4 ? 1 : l >= 3 ? 2 : 4; if (q % pat === 0) { const n = ch[1 + ((s * 7 + (s >> 3)) % 4)] + 12 + (l >= 4 && s % 3 === 0 ? 12 : 0); tone(hz(n), { d: .18, v: .09 + .014 * l, type: 'triangle', bus: b, t: at, w: .45 }); } }
    if (l >= 6 && q % 4 === 0) tone(hz(ch[4] + 12), { a: .02, d: six * 3.4, v: .07, type: 'square', lp: 2400, bus: b, t: at, w: .4 });
    if (l >= 4 && M.hot && q % 2 === 0) tone(hz(ch[0]), { d: .1, v: .13, type: 'sawtooth', lp: 700, bus: b, t: at });
  }
  function music(o) { Object.assign(M, o); if (o.lvl != null) M.bpm = 92 + Math.min(8, o.lvl) * 6; if (!seq) seq = setInterval(beat, 60); }
  function duck(k = .3, len = .5) { if (!ok() || !mus) return; const g = muB.gain, t = now(); g.cancelScheduledValues(t); g.setTargetAtTime(.42 * k, t, .03); g.setTargetAtTime(.42, t + len, .3); }
  function rest() { if (seq) { clearInterval(seq); seq = null; } if (ac) hush(); }
  function set(k, v) { if (k === 'on') { on = v; if (!v && ac) { rest(); ac.suspend(); } } else { mus = v; if (ac) muB.gain.setTargetAtTime(v ? .42 : 0, now(), .1); } }
  return { wake, fx, loop, hush, music, duck, rest, set, ok, get on() { return on; }, get mus() { return mus; }, get node() { return out; }, get ac() { return ac; } };
})();
