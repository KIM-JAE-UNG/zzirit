/* ===== 찌릿 — the game on the screen: the loop, the thumb, the camera, the sparks, the numbers and the sheets.
   Rules live in deep.js (DeepRun, DeepBoil), the sea is drawn by deepgl.js (or deep2d.js without WebGL), sounds come from
   deepsnd.js. What the angler owns is kept on the device (lsSet 'dp') and, when signed in, in the profile (S.me.g). ===== */
const DP = (() => {
  const q$ = (s, r = root) => r.querySelector(s), clampN = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clampN((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), rnd = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2;
  const G0 = () => ({ v: 1, coin: 0, all: 0, g: DP_G0(), dex: {}, best: { d: 0, t: 0, n: 0 }, n: 0, boil: 35, tut: 0, fights: 0, mile: 0, sea: '', at: 0 });
  let G = null, root = null, cv = null, V = null, O = {}, run = null, boil = null, ph = 'off', raf = 0, last = 0, clock = 0, freeze = 0, pool = null, poolKey = '', paused = false, S3 = null, atlasDone = false;
  const FISH = id => SPI[id] || DSPI[id], fmt = n => fmtN(Math.round(n));
  const short = n => { n = Math.round(n); if (n < 100000) return fmt(n); const k = S.li === 1 ? [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']] : S.li === 0 ? [[1e8, '억'], [1e4, '만']] : S.li === 2 ? [[1e8, '億'], [1e4, '万']] : [[1e8, '亿'], [1e4, '万']]; for (const [d, s] of k) if (n >= d) return (n / d).toFixed(n / d < 100 ? 1 : 0).replace(/\.0$/, '') + s; return fmt(n); };
  const cmT = cm => cm >= 100 ? (cm / 100).toFixed(cm >= 1000 ? 1 : 2) + ' m' : cm.toFixed(1) + ' cm', mT = m => fmt(m) + ' m';

  /* --- what is kept --- */
  function load() { const a = lsGet('dp', null), b = typeof S !== 'undefined' && S.me && S.me.g; let g = a; if (b && (!a || (b.at || 0) > (a.at || 0))) g = b; G = Object.assign(G0(), g || {}); G.g = Object.assign(DP_G0(), G.g); G.best = Object.assign({ d: 0, t: 0, n: 0 }, G.best); G.dex = G.dex || {}; return G; }
  let saveT = 0;
  function save() { G.at = Date.now(); lsSet('dp', G); if (O.onSave) { clearTimeout(saveT); saveT = setTimeout(() => O.onSave(G), 4000); } }
  const mask = (id, v) => { const e = G.dex[id]; return !!(e && (e[2] >> v & 1)); };

  /* --- the skeleton --- */
  const IC = { // small drawings for the buttons (24 × 24)
    scale: '<path d="M12 2.6c4.6 2.6 7.6 6 7.6 10.6A7.6 7.6 0 0 1 12 21a7.6 7.6 0 0 1-7.6-7.8C4.4 8.6 7.4 5.2 12 2.6Z" fill="url(#dpsc)" stroke="#dff2ff" stroke-width="1.1"/><path d="M7.8 12.6a5 5 0 0 1 8.4 0M8.8 16.2a4 4 0 0 1 6.4 0" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" stroke-linecap="round"/>',
    line: '<circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="8.5"/><path d="M20 14c2 3-3 6-6 7.5"/>', rod: '<path d="M3 21 20 4M20 4c1 5-1 9-1 13M6.5 15.5l2 2"/><circle cx="19" cy="18.5" r="1.5"/>', reel: '<circle cx="10.5" cy="13" r="6.5"/><circle cx="10.5" cy="13" r="2"/><path d="M17 13h4v-3M7 3h7M10.5 3v3.5"/>', hook: '<path d="M14 3v11.5a4.5 4.5 0 0 1-9 0L8.5 12"/><circle cx="14" cy="3.5" r="1.3"/>', bait: '<path d="M18 6c-6-3-13 1-13 8 0 2 1 4 3 5M18 6l3-2M18 6l3 1M9 8l1 4M13 6.5l1 4M6 12l4 1M8 19l-3 2"/>', lamp: '<rect x="9" y="6" width="6" height="12" rx="3"/><path d="M12 2.5v1M12 20.5v1M4 12h1.5M18.5 12H20M6 6l1 1M17 17l1 1M18 6l-1 1M7 17l-1 1"/>',
    dex: '<path d="M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0Z"/><path d="M12 5.5V19"/>', gear: '<path d="M14 4a5 5 0 0 0-4.5 7L3.5 17a2.1 2.1 0 0 0 3 3l6-6A5 5 0 0 0 19 9l-3 2-2.5-2.5 2-3A5 5 0 0 0 14 4Z"/>', pause: '<path d="M9 6v12M15 6v12"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', snd: '<path d="M4 10v4h3.5L12 18V6L7.5 10Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', up: '<path d="M12 20V5M6 11l6-6 6 6"/>', down: '<path d="M12 4v15M6 13l6 6 6-6"/>', bolt: '<path d="M13 2 5 13.5h5.5L9.5 22 19 9.5h-6Z" fill="currentColor" stroke="none"/>'
  };
  const ic = (k, c = '') => `<svg class="dp-ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
  const HTML = () => `<canvas class="dp-cv" aria-label="${esc(t('dp_name'))}"></canvas>
  <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="dpsc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E9F7FF"/><stop offset=".5" stop-color="#7CC4FF"/><stop offset="1" stop-color="#2D77CF"/></linearGradient></defs></svg>
  <div class="dp-pops" aria-hidden="true"></div>
  <div class="dp-top"><div class="dp-l"><button type="button" class="dp-coin" data-dp="gear">${ic('scale', 'sc')}<b>0</b></button><button type="button" class="dp-rb" data-dp="pause" aria-label="${esc(t('dp_pause'))}">${ic('pause')}</button></div>
    <div class="dp-depth"><b>0</b><span>m</span><em></em></div><div class="dp-r"><div class="dp-mul"><i>×</i><b>1</b></div></div></div>
  <div class="dp-chain" aria-hidden="true"></div>
  <div class="dp-boss"><div class="dp-bn"><b></b><span></span></div><div class="dp-bar"><i class="g"></i><i class="f"></i></div></div>
  <div class="dp-call" aria-live="polite"></div>
  <div class="dp-hint"></div>
  <div class="dp-zone"><b></b><span></span></div>
  <div class="dp-choice"><div class="dp-ask"></div><div class="dp-two"><button type="button" class="dp-b up" data-dp="up"><small>${esc(t('dp_up_sub'))}</small><strong></strong><span>${ic('up')}${esc(t('dp_up'))}</span></button><button type="button" class="dp-b dn" data-dp="down"><small>${esc(t('dp_down_sub'))}</small><strong></strong><span>${ic('down')}${esc(t('dp_down'))}</span></button></div><div class="dp-fuse"><i></i></div></div>
  <div class="dp-lobby"><div class="dp-goal"></div><div class="dp-cast" aria-hidden="true"><svg viewBox="0 0 320 44" preserveAspectRatio="none"><path class="w" d="M0 22H118c10 0 14-13 20-13s8 28 14 28 7-24 12-24 6 18 12 18 6-9 12-9H320" fill="none"/></svg><i class="z"></i><b></b></div><button type="button" class="dp-go" data-dp="cast"><strong>${esc(t('dp_cast'))}</strong><span>${esc(t('dp_cast_sub'))}</span></button>
    <div class="dp-tabs"><button type="button" data-dp="gear">${ic('gear')}<span>${esc(t('dp_gear'))}</span><i class="dot" hidden></i></button><button type="button" data-dp="dex">${ic('dex')}<span>${esc(t('dp_dex'))}</span></button></div></div>
  <div class="dp-card"></div>
  <div class="dp-res"></div>
  <div class="dp-sheet" hidden><div class="dp-sh-b"></div></div>
  <div class="dp-pausebox" hidden></div>`;

  /* --- sound and shiver --- */
  const buzz = p => { if (G && G.nobuzz) return; try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* not here */ } };

  /* --- sparks, bubbles, drops --- */
  let PT = [], bolts = [], rings = [];
  const part = o => { if (PT.length < 520) PT.push(Object.assign({ t: 0, z: 0, vx: 0, vy: 0, g: 0, dr: 0, s: .1, s1: null, r: 1, gg: 1, b: 1, a: 1, rot: 0, vr: 0, k: 0, L: .6, asp: 1, e: 0 }, o)); };
  const bubbles = (x, y, n, sp = 1, sz = 1) => { for (let i = 0; i < n; i++) part({ k: 1, x: x + rnd(-.3, .3) * sp, y: y + rnd(-.2, .2) * sp, vx: rnd(-.6, .6) * sp, vy: rnd(.8, 2.6), dr: .6, s: rnd(.03, .12) * sz, r: .8, gg: .95, b: 1, a: .8, L: rnd(.7, 1.8), z: rnd(-.5, .5) }); };
  const sparks = (x, y, n, sp = 5, col = [.6, .9, 1], sz = 1, L = .5) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = sp * rnd(.3, 1); part({ k: rnd() < .35 ? 3 : 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dr: 3.2, s: rnd(.07, .22) * sz, s1: 0, r: col[0], gg: col[1], b: col[2], a: 1, L: L * rnd(.6, 1.4), rot: rnd(3), vr: rnd(-4, 4) }); } };
  const shock = (x, y, s = 2.4, col = [.7, .92, 1], L = .45, w = .05) => rings.push({ x, y, s, col, L, t: 0, w });
  const splash = (x, k = 1, y = 0) => { for (let i = 0; i < 16 + 26 * k; i++) { const a = rnd(.25, Math.PI - .25), v = rnd(2.5, 7.5) * Math.sqrt(k); part({ k: 7, x: x + rnd(-.4, .4) * k, y, vx: Math.cos(a) * v * .55, vy: Math.sin(a) * v, g: 13, s: rnd(.03, .1) * (.7 + k * .4), asp: rnd(1, 1.7), r: .88, gg: .97, b: 1, a: .95, L: rnd(.6, 1.3) }); } for (let i = 0; i < 5 + k * 5; i++) part({ k: 12, x: x + rnd(-.7, .7) * k, y: y + rnd(.1, .8) * k, vx: rnd(-.7, .7), vy: rnd(.6, 1.8), g: 1.6, s: rnd(.35, .8) * k, s1: rnd(.9, 1.5) * k, r: .9, gg: .97, b: 1, a: .5, L: rnd(.5, .9), e: rnd(), z: .1 }); shock(x, y, 1.6 * k, [.85, .97, 1], .5, .04); bubbles(x, y - .4, 8 + 10 * k, 1 + k); };
  const bolt = (A, B, w = 1, L = .28, col = [.45, .8, 1]) => bolts.push({ A, B, w, L, t: 0, col });
  function jag(A, B, amp) { const n = Math.max(4, Math.min(26, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) * 2.2))), P = [], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const k = i / n, o = i && i < n ? rnd(-amp, amp) : 0; P.push([A[0] + dx * k - dy / l * o, A[1] + dy * k + dx / l * o]); } return P; }
  function stepFx(dt) {
    for (const p of PT) { p.t += dt; const d = Math.exp(-p.dr * dt); p.vx *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.k === 1) { p.x += Math.sin(clock * 5 + p.s * 90) * dt * .3; if (p.y > -.1) p.t = p.L; } if (p.k === 7 && p.vy < 0 && p.y < -.1) p.t = p.L; }
    PT = PT.filter(p => p.t < p.L); for (const b of bolts) b.t += dt; bolts = bolts.filter(b => b.t < b.L); for (const r of rings) r.t += dt; rings = rings.filter(r => r.t < r.L);
  }
  function drawFx() {
    const F = V.front; for (const p of PT) { const k = p.t / p.L, a = p.a * (k < .12 ? k / .12 : 1 - smooth(.55, 1, k)), s = p.s1 == null ? p.s : lerp(p.s, p.s1, k); if (p.k === 7) { const an = Math.atan2(p.vy, p.vx) - Math.PI / 2; F.put(p.x, p.y, p.z, s, s * p.asp * (1 + Math.min(1.2, Math.hypot(p.vx, p.vy) * .08)), an, 7, p.r, p.gg, p.b, a); } else F.put(p.x, p.y, p.z, s, s, p.rot, p.k, p.r, p.gg, p.b, a, p.e, p.e * .7, 1); }
    for (const r of rings) { const k = r.t / r.L, e = 1 - Math.pow(1 - k, 3); F.put(r.x, r.y, 0, r.s * (.25 + .75 * e), r.s * (.25 + .75 * e), 0, 4, r.col[0], r.col[1], r.col[2], (1 - k) * .9, .86, r.w * (1.3 - k)); }
    for (const b of bolts) { const k = 1 - b.t / b.L, P = jag(b.A, b.B, .16 * b.w + .05); V.rib.path(P, .19 * b.w, 1, b.col, k); V.rib.path(P, .035 * b.w, 0, [1, 1, 1], k); if (rnd() < .5 && P.length > 5) { const s = P[2 + Math.floor(rnd(P.length - 4))], a = rnd(TAU), l = rnd(.5, 1.4) * b.w; const Q = jag(s, [s[0] + Math.cos(a) * l, s[1] + Math.sin(a) * l], .1); V.rib.path(Q, .1 * b.w, 1, b.col, k * .8); V.rib.path(Q, .018 * b.w, 0, [1, 1, 1], k * .8); } }
  }

  /* --- words that fly --- */
  let pops = [], popI = 0;
  function pop(text, x, y, cls = '', isPage) {
    if (!pops.length) for (let i = 0; i < 26; i++) { const e = document.createElement('span'); q$('.dp-pops').append(e); pops.push(e); } const e = pops[popI = (popI + 1) % pops.length], [px, py] = isPage ? [x, y] : V.toScreen(S3, x, y); e.className = ''; e.textContent = text; e.style.left = clampN(px, 40, O.w - 40) + 'px'; e.style.top = clampN(py, 70, O.h - 60) + 'px'; void e.offsetWidth; e.className = 'on ' + cls;
  }
  function call(html, cls = '', ms = 900) { const e = q$('.dp-call'); e.innerHTML = `<div class="c ${cls}">${html}</div>`; clearTimeout(call.t); call.t = setTimeout(() => { if (e.firstChild) e.firstChild.classList.add('off'); }, ms); }
  let hintK = ''; function hint(k, cls = '') { if (k === hintK) return; hintK = k; const e = q$('.dp-hint'); e.className = 'dp-hint' + (k ? ' on ' + cls : ''); if (k) e.textContent = t(k); }
  function zone(i) { const e = q$('.dp-zone'); e.children[0].textContent = t('dp_z' + i); e.children[1].textContent = i ? t('dp_z' + i + '_s') : ''; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  const ZM = [0, 200, 1000, 4000, 6000], MILE = [[30, 20], [60, 60], [100, 150], [200, 500], [300, 1000], [500, 3000], [1000, 12000], [2000, 40000], [3000, 80000], [4000, 150000], [6000, 300000], [8000, 600000], [10000, 1000000]];

  /* --- where in the world, what time, what lives here --- */
  function place() {
    const rg = G.sea || (typeof homeRegion === 'function' && homeRegion()) || O.rg || 'KS', d = new Date(), h = d.getHours() + d.getMinutes() / 60, ll = (typeof GEO !== 'undefined' && GEO.HOME && GEO.HOME[rg]) || [129, 35], mo = d.getMonth();
    // the sun's height from the day of the year and the hour (good enough for a picture)
    const N = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), dec = -23.44 * Math.cos(TAU * (N + 10) / 365) * Math.PI / 180, la = ll[1] * Math.PI / 180, ha = (h - 12.4) / 24 * TAU, alt = O.alt != null ? O.alt : Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)); return { rg, sea: DGL.SEAOF[rg] || 'south', mo, alt, night: alt < -.03, az: clampN(ha * .12, -.13, .13), cloud: O.cloud == null ? .35 : O.cloud, wave: O.wave == null ? .42 : O.wave };
  }
  let PL = null;
  function getPool() { PL = place(); const k = [PL.rg, PL.mo, PL.night].join(); if (k !== poolKey) { pool = dpPool(PL.rg, PL.mo, { night: PL.night, hot: O.hot }); poolKey = k; } return pool; }

  /* --- the picture of one frame --- */
  const cam = { x: 0, y: 1.9, h: 13.5, roll: 0, kx: 0, ky: 0 }, look = { env: null, d: -99, t: 0 }; let shake = 0, flash = [0, 0, 0, 0], sat = 1.08, danger = 0, speed = 0, rodB = 0, lure = { x: 0, y: 0, vy: 0, on: false }, drift = [0, 0, 0], lobbyFish = [], loadQ = [], hangT = 0, boatY = 0;
  const asp = () => O.w / O.h, kick = (a, x = 0, y = 0) => { shake = Math.max(shake, a); cam.kx += x; cam.ky += y; }, glint = (c, a) => { flash = [c[0], c[1], c[2], a]; };
  function want(sp, len) { const q = len > 1.7 ? 512 : 256; if (V.has && !V.has(sp, q) && !loadQ.some(x => x[0] === sp && x[1] === q)) loadQ.push([sp, q]); return q; }
  function wave(x) { return PL.wave * (Math.sin(x * .55 + clock) * .5 + Math.sin(x * 1.25 - clock * 1.55) * .27 + Math.sin(x * 2.7 + clock * 2.2) * .1); }
  const ROD = () => { const bx = boatX(), tx = bx + 2.62 - rodB * .32, ty = 3.35 + boatY - rodB * 1.1; return { base: [bx + .72, 1.62 + boatY], tip: [tx, ty] }; }, boatX = () => asp() < .8 ? -2.25 : -3.1;

  function putFish(list, f, o) { const sp = f.sp, q = want(sp, f.len); if (V.has && !V.has(sp, q)) return; list.push(Object.assign({ sp, q, s: f.len, v: f.v || 0, seed: f.seed || 0, ph: f._ph || 0, freq: 4.2 }, o)); }
  function build(dt, s) {
    const B = V.back, F = V.front, R = V.rib; B.clear(); F.clear(); R.clear(); s.fish = []; const dive = run && ph === 'run', dep = dive ? run.d : 0, E = s.env, dark = E.deep;
    // things in the water, only the ones in view
    const y0 = cam.y - cam.h * .72, y1 = cam.y + cam.h * .72, see = y => y > y0 && y < y1;
    scenery(B, s, y0, y1);
    if (dive) {
      const r = run, pulse = 1 + Math.sin(clock * 5) * .06;
      for (const c of r.coins) { if (!see(-c.d)) continue; if (c.got) continue; const w = clock * 3.2 + c.d * 1.7, k = Math.cos(w), sz = c.gold ? .25 : .2; const col = c.gold ? [1, .84, .42] : [.62, .84, 1]; B.put(c.x, -c.d, 0, sz * 2.3, sz * 2.3, 0, 0, col[0], col[1], col[2], .16 + .2 * dark); B.put(c.x, -c.d, 0, sz * Math.max(.1, Math.abs(k)), sz, Math.sin(w * .5) * .15, 2, col[0], col[1], col[2], 1, Math.sin(w)); }
      for (const o of r.things) { if (!see(-o.d)) continue; if (o.k === 'chest') { const u = DART.uv[o.got ? 'chestO' : 'chest'], a = o.got ? Math.max(0, 1 - (r.t - o.got) * .9) : 1, y = -o.d + Math.sin(clock * 1.6 + o.id) * .08; B.put(o.x, y, 0, 1.3 * pulse, 1.3 * pulse, 0, 0, .55, .85, 1, .4 * a); B.put(o.x, y + (o.got ? .06 : 0), 0, .52, o.got ? .49 : .42, Math.sin(clock + o.id) * .08, 8, 1, 1, 1, a, u[0], u[1], u[2], u[3]); } else if (!o.got) { const y = -o.d + Math.sin(clock * 1.3 + o.id) * .12, u = DART.uv.shrimp; B.put(o.x, y, 0, .3, .15, .2, 8, 1, 1, 1, 1, u[0], u[1], u[2], u[3]); B.put(o.x, y, 0, .5 * pulse, .5 * pulse, 0, 1, .75, .95, 1, 1); } }
      for (const j of r.jel) if (see(-j.d)) { const pk = j.hue < .4 ? [1, .52, .86] : j.hue < .75 ? [.62, .6, 1] : [.45, .95, 1], hit = r.t - j.hit < .3 ? 1.5 : 1; B.put(j.x, -j.d, -.2, j.r * 1.9, j.r * 1.9, 0, 0, pk[0], pk[1], pk[2], .16 + .25 * dark); B.put(j.x, -j.d - j.r * .25, 0, j.r * .82, j.r * 1.2, Math.sin(clock * .7 + j.ph) * .12, 6, pk[0] * hit, pk[1] * hit, pk[2] * hit, .95, j.ph); }
      for (const f of r.fish) {
        if (f === r.on || !see(-f.d)) { if (Math.abs(f.d - r.d) < 26) want(f.sp, f.len); continue; } const face = f.dir > 0 ? 0 : -Math.PI, tr = f.st === 'look' || f.st === 'go' || f === r.biter ? (r.x > f.x ? 0 : -Math.PI) : face; if (f._y == null) { f._y = tr; f._p = 0; f._ph = f.seed; f._in = 0; } f._y = damp(f._y, tr, f.st === 'go' ? 14 : 5, dt); const sp = Math.hypot(f.vx || 0, f.vy || 0), pt = clampN(Math.atan2(-(f.vy || 0), Math.abs(f.vx || 0) + 1.2), -.8, .8); f._p = damp(f._p, pt, 6, dt); f._ph += dt * (3.5 + Math.min(16, sp * 2.6 + (f.st === 'look' ? 2 : 0))); f._in = Math.min(1, f._in + dt * 1.6);
        const known = !!G.dex[f.sp.id], far = f === r.biter; putFish(s.fish, f, { x: f.x, y: -f.d, z: f.z, yaw: f._y + Math.sin(clock * .8 + f.seed) * .16, pitch: f._p, roll: 0, amp: .045 + Math.min(.05, sp * .006), shade: known ? 0 : far ? .35 : .78, fade: f._in, hit: far ? Math.max(0, .9 - r.sT * 7) : 0, rim: known ? undefined : 1.0 });
        if (f.st === 'look' && f.in > 0) { const hx = f.x + Math.cos(f._y) * f.len * .5, k = clampN(f.in, 0, 1); F.put(hx, -f.d + f.len * .16 + .42, 0, .16 + .05 * k, .16 + .05 * k, clock * 2, 3, .7, .95, 1, .5 + .5 * k); }
        if (f.v) { const c = VCOL[f.v]; F.put(f.x, -f.d, .2, f.len * .85, f.len * .6, 0, 0, c[0], c[1], c[2], .22 + .08 * Math.sin(clock * 5)); if (rnd() < dt * 7) part({ k: 3, x: f.x + rnd(-.5, .5) * f.len, y: -f.d + rnd(-.25, .25) * f.len, s: .16, s1: 0, r: c[0], gg: c[1], b: c[2], L: .6, vy: .3 }); }
        if (f.hot && known !== null) F.put(f.x, -f.d, .1, f.len * .8, f.len * .5, 0, 0, 1, .82, .4, .16);
      }
    }
    // the line, the glowing float and what hangs on it
    const L = lure; if (L.on) {
      const top = dep > 14 ? [lerp(0, L.x, .35), cam.y + cam.h * .75] : ROD().tip, n = 26, P = [], tw = twang * Math.exp(-(clock - twangT) * 5), tn = dive && ph === 'run' && run.phase === 'fight' ? run.tn : .3, buzzA = tn > .7 ? (tn - .7) * .16 : 0, by = L.y + .78; for (let i = 0; i <= n; i++) { const k = i / n, sag = Math.sin(k * Math.PI) * (.5 * Math.max(0, .45 - tn)); P.push([lerp(top[0], L.x, k) + sag + Math.sin(k * 21 - clock * 60) * tw * Math.sin(k * Math.PI) + Math.sin(k * 60 + clock * 90) * buzzA * Math.sin(k * Math.PI), lerp(top[1], by, k)]); }
      const hot = smooth(.6, 1, tn), c = [lerp(.86, 1, hot), lerp(.96, .35, hot), lerp(1, .5, hot)]; R.path(P, .09 + .05 * tn, 1, hot > .3 ? [1, .3, .5] : [.4, .75, 1], .28 + .35 * tn); R.path(P, .017, 0, c, .95);
      const gl2 = (.30 + .6 * dark) * (1 + .1 * Math.sin(clock * 7)), sw = clampN((L.vx || 0) * .05, -.5, .5); F.put(L.x, by, 0, 1.25 + dark * .7, 1.25 + dark * .7, 0, 0, .5, .85, 1, gl2); const u = DART.uv.bulb; F.put(L.x + sw * .1, by, 0, .15, .28, -sw, 8, 1, 1, 1, 1, u[0], u[1], u[2], u[3]); R.path([[L.x + sw * .2, by - .26], [L.x, L.y + .1]], .012, 0, [.9, .97, 1], .9);
      const b = L.bait; if (b && b.sp) { // the fish of the chain, alive on the hook
        const len = b.len, dirT = (L.vx || 0) < -.5 ? -Math.PI : (L.vx || 0) > .5 ? 0 : L.face || 0; L.face = dirT; L.yaw = damp(L.yaw || 0, dirT, 6, dt); const p = clampN(-(L.vd || 0) * .09, -.75, 1.05); L.pit = damp(L.pit || 0, p, 7, dt); const ya = L.yaw + Math.sin(clock * 3.1) * .22, cx = L.x - Math.cos(ya) * Math.cos(L.pit) * len * .46, cy = L.y - Math.sin(L.pit) * len * .46; putFish(s.fish, b, { x: cx, y: cy, z: .35, yaw: ya, pitch: L.pit, amp: .075, freq: 4.6, ph: clock * 13, hit: b.hit > 0 ? b.hit : 0, roll: Math.sin(clock * 5) * .1 }); if (b.hit > 0) b.hit -= dt * 5; }
      else if (!(dive && (run.phase === 'fight' || run.phase === 'up' || run.phase === 'end'))) { const v = DART.uv.shrimp, w = Math.sin(clock * 6) * .12; F.put(L.x + .02, L.y - .06, 0, .3, .15, w, 8, 1, 1, 1, 1, v[0], v[1], v[2], v[3]); }
    }
    // the fish that is fighting: its mouth is where the line ends
    if (dive && run.on) { const f = run.on, r = run, P = r.pull || .4, tr = r.fdir > 0 ? 0 : -Math.PI; if (f._y == null) { f._y = tr; f._p = 0; f._ph = f.seed; } f._y = damp(f._y, tr, 9, dt); const bu = r.burst ? 1 : 0; f._ph += dt * (9 + 22 * P); f._p = damp(f._p, clampN(-(r.vd || 0) * .11 + Math.sin(clock * 11) * .16 * bu, -.9, .9), 8, dt); const yw = f._y + Math.sin(clock * (4 + 12 * bu)) * (.12 + .3 * bu), cx = r.x - Math.cos(yw) * Math.cos(f._p) * f.len * .46, cy = -r.d - Math.sin(f._p) * f.len * .46, tired = f.stam < .22 ? 1 : 0; f.hit = Math.max(0, (f.hit || 0) - dt * 6); putFish(s.fish, f, { x: cx, y: cy, z: 0, yaw: yw, pitch: f._p, roll: Math.sin(clock * (7 + 9 * bu)) * (.08 + .3 * bu) + tired * .5 * Math.sin(clock * 2.4), amp: .06 + .07 * P, freq: 4.4, shade: G.dex[f.sp.id] ? 0 : .35, hit: Math.max(f.hit, r.warned ? .35 + .35 * Math.sin(clock * 40) : 0) }); if (rnd() < dt * (4 + 16 * P)) bubbles(cx + rnd(-.4, .4) * f.len, cy, 1, 1, 1 + f.len * .2); if (f.v) { const c = VCOL[f.v]; F.put(cx, cy, .2, f.len * .9, f.len * .65, 0, 0, c[0], c[1], c[2], .3); } }
    if (dive && run.phase === 'choice' && run.next) hunter(s, dt); else if (hunt) hunter(s, dt);
    rides(s, dt); drawFx();
  }
  const VCOL = [null, [.8, .92, 1], [1, .84, .36], [.25, 1, .82], [.8, .6, 1], [.6, .86, 1]]; let twang = 0, twangT = -9, hunt = null; const pluck = a => { twang = a; twangT = clock; };
  // the next one, a huge shadow that waits below while you make up your mind
  function hunter(s, dt) {
    if (!hunt) { const n = run.next; hunt = { sp: n.sp, len: clampN(dpLen(n.cm) * 1.25, 2.6, 9.5), t: 0, seed: 3, x: -7 }; want(hunt.sp, hunt.len); } const h = hunt; const out = h.t2 ? h.t2 * 1.6 : 0, big = h.len, half = cam.h / 2 * asp(), x = Math.sin(h.t * .55 - 1.2) * Math.min(1.2, half * .3), y = -run.d - 3.1 - Math.min(1.6, big * .16) - out * out * 6, k = smooth(0, .8, h.t) * (1 - smooth(.5, 1.2, out)); if (k <= 0 && h.t2) { hunt = null; return; } V.back.put(x * .8, y, -3, big * .95 + 1, big * .55 + 1.1, 0, 0, .35, .7, 1, k * (.34 + .06 * Math.sin(clock * 3)));
    putFish(s.fish, h, { x: x * .8, y, z: -2.2, yaw: Math.cos(h.t * .55 - 1.2) > 0 ? -.32 : -Math.PI + .32, pitch: .12, amp: .05, ph: h.t * 4.5, shade: .97, fade: k, rim: 1.5 }); h._y = 0;
    for (const d of [0]) { const dir = Math.cos(h.t * .55 - 1.2) > 0 ? 1 : -1; V.front.put(x * .8 + dir * big * .36, y + big * .035, -1.9, .3, .3, clock, 3, .75, .95, 1, k * (.5 + .5 * Math.sin(clock * 4 + d))); }
  }

  /* --- what one passes on the way down --- */
  const SCN = [['buoy', 1.6, 6.5, -14, .9, 1.65], ['anchor', 20, 3.4, -5, .55, .86], ['wreck', 62, -3.6, -11, 6.2, 2.1], ['sub', 118, 3.0, -9, 1.7, .8], ['bones', 262, -2.6, -6, 2.4, 1.2], ['wreck', 236, 5, -16, 7.2, 2.4], ['sub', 402, -3.2, -8, 1.7, .8]];
  function scenery(B, s, y0, y1) {
    const E = s.env, D = cam.h / 2 / DGL.TAN; for (const [k, d, x, z, w, h] of SCN) { const y = -d, sc = (D - z) / D, vy = cam.y + (y - cam.y) / sc; if (vy < y0 - h || vy > y1 + h) continue; const u = DART.uv[k], f = k === 'buoy' ? .94 : Math.exp(z * (.028 + .02 * E.turb)), w2 = k === 'buoy' ? E.skyH : E.water, m = k === 'sub' ? .9 : k === 'buoy' ? 1 : .5, l = k === 'sub' ? 1 : k === 'buoy' ? .3 + .7 * E.day : clampN(.16 + E.light * 2.2, 0, 1), xx = k === 'sub' ? x + Math.sin(clock * .13) * 1.6 : k === 'buoy' ? x : x, yy = y + (k === 'sub' ? Math.sin(clock * .5) * .25 : k === 'buoy' ? wave(x) + 1.8 : 0); B.put(xx, yy, z, w, h, k === 'buoy' ? Math.sin(clock) * .08 : k === 'sub' ? Math.sin(clock * .4) * .05 : 0, 8, lerp(w2[0] * 1.3, m, f * l), lerp(w2[1] * 1.3, m, f * l), lerp(w2[2] * 1.3, m, f * l), 1, u[0], u[1], u[2], u[3]); if (k === 'sub') { B.put(xx + w * .42, yy + .05, z + .1, 1.6, 1.6, 0, 0, .7, .95, 1, .8); } }
    // schools of small fish far off
    const c0 = Math.max(0, Math.floor((-y1) / 7) - 1), c1 = Math.floor((-y0) / 7) + 1; for (let c = c0; c <= Math.min(26, c1); c++) { const h = dpHash('school', c), a = (h % 1000) / 1000, n = 12 + h % 18, dir = h & 64 ? 1 : -1, z = -5 - (h >> 8) % 9, sp = .5 + a * .5, span = 26, bx = ((clock * sp * dir + a * span) % span + span) % span - span / 2, by = -(c * 7 + 2 + a * 4), f = Math.exp(z * (.04 + .03 * E.turb)), w = E.water, li = clampN(E.light * 3, .06, 1), cr = lerp(w[0], .72 * li + w[0] * .5, f), cg = lerp(w[1], .86 * li + w[1] * .5, f), cb = lerp(w[2], .95 * li + w[2] * .5, f); for (let i = 0; i < n; i++) { const r1 = (i * 37 % 23) / 23, r2 = (i * 53 % 29) / 29, x = bx + (r1 - .5) * 4.2 + Math.sin(clock * .7 + i) * .22, y = by + (r2 - .5) * 1.8 + Math.sin(clock * .9 + r1 * 6) * .2; if (y > -.6) continue; B.put(x, y, z, .24 * dir, .105, Math.sin(clock * .7 + r1 * 5) * .12, 10, cr, cg, cb, 1, i); } }
    // weed on the rocks, up where there is light
    for (const w of weeds()) { const y = -w.d, sc = (D + 9) / D, vy = cam.y + (y - cam.y) / sc; if (vy < y0 - 3 || vy > y1 + 3) continue; const li = clampN(.25 + E.light * 1.1, 0, 1), f = .62, wt = E.water; B.put(w.x, y + w.h * .8, -9 + w.z, w.h * .34, w.h, w.r, 11, lerp(wt[0], w.c[0] * li, f), lerp(wt[1], w.c[1] * li, f), lerp(wt[2], w.c[2] * li, f), 1, w.p); }
  }
  const wallW = () => 6.2 + clampN((asp() - .8) * 3.6, 0, 5); let WD = null, WW = 0; function weeds() { const w0 = wallW(); if (WD && WW === w0) return WD; WD = []; WW = w0; const R = dpRng(99); for (let i = 0; i < 46; i++) { const side = R() < .5 ? -1 : 1, d = 3 + i * .75 + R(), e = DGL.edge ? DGL.edge(-d, side, w0) : 7; WD.push({ x: side * (e + .15 + R() * .9), d, h: .7 + R() * 1.1, r: side * (.1 + R() * .4), z: .2 + R() * .5, p: R() * 9, c: R() < .7 ? [.30 + R() * .1, .52 + R() * .14, .24] : [.55, .30, .38] }); } return WD; }

  /* --- the boat, the angler, and the leaps at the end --- */
  function boatDraw(s) {
    if (cam.y + cam.h / 2 < -2) return; const bx = boatX(), f = V.front, li = clampN(.34 + .66 * s.env.day, 0, 1), c = [li * (.92 + .08 * s.env.day), li * .97, Math.min(1, li * 1.08)]; const w1 = wave(bx - 1.4), w2 = wave(bx + 1.6); boatY = damp(boatY, (w1 + w2) / 2, 5, 1 / 60); const tilt = clampN((w2 - w1) * .16, -.09, .09); let u = DART.uv.boat; const m = DART.uv.man;
    V.back.put(bx + .68, 1.62 + boatY + tilt * .8, -.12, .62, .68, tilt * .7 + Math.sin(clock * 1.7) * .012, 8, c[0], c[1], c[2], 1, m[0], m[1], m[2], m[3]); V.back.put(bx - .35, 1.02 + boatY, -.1, 2.95, 1.475, tilt, 8, c[0], c[1], c[2], 1, u[0], u[1], u[2], u[3]); if (s.env.night > .3) f.put(bx - .35 - 2.95 + 5.9 * .293, 1.02 + boatY + 1.40, 0, .9, .9, 0, 0, .8, .95, 1, .8 * s.env.night);
    // the rod bends with the load
    const { base, tip } = ROD(), P = []; for (let i = 0; i <= 14; i++) { const k = i / 14; P.push([lerp(base[0], tip[0], k) + Math.sin(k * Math.PI * .5) * 0, lerp(base[1], tip[1] + rodB * 1.1, k) - Math.pow(k, 2.4) * rodB * 1.1 + Math.sin(k * Math.PI) * .10]); } V.rib.path(P, k => lerp(.05, .012, k), 0, [.09 * li + .03, .15 * li + .04, .28 * li + .08], 1); V.rib.path(P.slice(0, 6), k => lerp(.02, .012, k), 0, [.45 * li, .72 * li, .95 * li], .9);
  }
  let ride = null; // the fish leaping out at the end
  function rides(s, dt) {
    if (!ride) return; const r = ride; for (const j of r.list) { const k = r.t - j.at; if (k < 0) continue; const f = j.f; if (!j.out) { j.out = 1; splash(j.x, Math.min(2.2, .5 + f.len * .32)); DSND.fx.leap(j.i); DSND.fx.splash(Math.min(2, f.len * .35)); kick(.08 + f.len * .04); buzz(12 + f.len * 5); }
      let x, y, pit, yaw = j.dir > 0 ? -.35 : -Math.PI + .35, roll = 0; if (!j.hero) { const g = 11, v = j.v; x = j.x + j.dir * k * 1.15; y = -.6 + v * k - g * k * k / 2; pit = Math.atan2(v - g * k, 2.4) * .8; roll = k * 2.2 * j.dir; if (y < -1.2 && k > .3) { if (!j.back) { j.back = 1; splash(x, .4); } continue; } if (!j.paid && v - g * k < 0) { j.paid = 1; pop('+' + fmt(f.val), x, y + .5, 'coin'); sparks(x, y, 8, 3, VCOL[f.v] || [.7, .92, 1]); DSND.fx.coin(3 + j.i * 3); } }
      else { const up = clampN(k / .52, 0, 1), e = 1 - Math.pow(1 - up, 2.4); x = j.x * (1 - e * .8); y = -f.len * .4 + (r.apex + f.len * .4) * e + Math.sin(clock * 1.5) * .06 * e; pit = lerp(1.1, .10, e) + Math.sin(clock * 1.3) * .03; yaw += Math.sin(clock * .9) * .22 * e + (1 - e) * j.dir * -1.2; roll = Math.sin(clock * 1.1) * .06; if (r.drop) { const d = r.t - r.drop; y -= d * d * 9; pit -= d * 1.6; if (y < -f.len * .5 && !j.back) { j.back = 1; splash(x, Math.min(2.4, .8 + f.len * .3)); DSND.fx.splash(1.2); } if (y < -f.len * .9) continue; } hero(j, x, y); }
      j.px = x; j.py = y; putFish(s.fish, Object.assign({}, f, { _ph: 0 }), { x, y, z: j.hero ? .6 : 0, yaw, pitch: pit, roll, amp: j.hero ? .035 : .09, ph: clock * (j.hero ? 6 : 16), hit: j.hero && r.hit > 0 ? r.hit : 0 }); if (rnd() < dt * (j.hero ? 10 : 20)) part({ k: 7, x: x + rnd(-.4, .4) * f.len, y: y - f.len * .1, vy: -.4, g: 9, s: rnd(.02, .05), r: .85, gg: .96, b: 1, L: .9 }); }
  }
  function hero(j, x, y) { const f = j.f, c = VCOL[f.v] || [.6, .88, 1], a = clampN((ride.t - j.at - .3) * 2, 0, 1); V.back.put(x, y, -2, f.len * 1.15 + 1.4, f.len * 1.15 + 1.4, 0, 0, c[0], c[1], c[2], .42 * a); for (let i = 0; i < 9; i++) { const an = i / 9 * TAU + clock * .22, l = f.len * .9 + 1.5 + Math.sin(clock * 2 + i * 2) * .25; V.back.put(x + Math.cos(an) * l * .62, y + Math.sin(an) * l * .62, -2, .16 + f.len * .03, l * .7, an - Math.PI / 2, 5, c[0], c[1], c[2], .16 * a); } }

  /* --- the camera --- */
  function camera(dt) {
    const a = asp(), narrow = a < .8; let tx = 0, ty = narrow ? 1.95 : 1.7, th = narrow ? 13.2 : 11.5, k = 4; const r = run;
    if (ph === 'run' && r) {
      const base = narrow ? 14 : 12.5; if (r.phase === 'dive' || r.phase === 'cast') { const ahead = clampN(r.vd * .28, -.6, 3.2) + 1.1; tx = r.x * (narrow ? .42 : .12); ty = -r.d - ahead; th = base + clampN(r.vd - 6, 0, 12) * .22; k = 7; if (r.d < 6) ty = Math.max(ty, -r.d - ahead); }
      else if (r.phase === 'strike') { const f = r.biter; tx = r.x * .7; ty = -r.d; th = Math.max(8.6, Math.min(15, (f ? f.len : 1) * 1.7 / Math.min(1, a) + 2)); k = 9; }
      else if (r.phase === 'fight') { const f = r.on, need = f ? f.len * 1.55 / Math.min(1.1, a) : 8; tx = r.x * (narrow ? .55 : .25); ty = -r.d - .5; th = clampN(need, narrow ? 10.8 : 9.5, 22) + (r.burst ? -.5 : 0); k = 5; }
      else if (r.phase === 'choice') { tx = r.x * .5; ty = -r.d - (narrow ? 2.6 : 2.0); th = narrow ? 13.4 : 12; k = 3.4; }
      else if (r.phase === 'up') { tx = r.x * .3; ty = -r.d + 2.2; th = base + 2; k = 10; } else { ty = -r.d; k = 6; }
    } else if (ride) { const h = ride.hero.f.len, on = ride.t > ride.hero.at; tx = on ? ride.hero.px * .4 || 0 : 0; th = on ? Math.max(narrow ? 11 : 9.5, h * 1.42 / Math.min(1.15, a)) : 12.5; ty = on ? ride.apex - th * (narrow ? .13 : .03) : 2.3; k = on ? 4 : 5; }
    else if (boil) { tx = 0; ty = narrow ? 2.6 : 2.3; th = narrow ? 12.6 : 11; }
    cam.x = damp(cam.x, tx, k, dt); cam.y = damp(cam.y, ty, k, dt); cam.h = damp(cam.h, th, k * .7, dt); shake *= Math.exp(-dt * 7); cam.kx *= Math.exp(-dt * 9); cam.ky *= Math.exp(-dt * 9);
  }

  /* --- one tick --- */
  function frame(ts) {
    raf = requestAnimationFrame(frame); if (!V || document.hidden) { last = ts; return; } let dt = Math.min(.05, Math.max(.001, (ts - last) / 1000)); perf(ts - last); last = ts; if (paused) dt = 0; tick(dt); render(dt);
  }
  function tick(dt) {
    clock += dt; flash[3] = flash[3] < .012 ? 0 : flash[3] * Math.exp(-dt * 9); if (ride) { ride.t += dt * ride.slow; if (ride.hit > 0) ride.hit -= dt * 4; } if (hunt) { hunt.t += dt; if (!(run && run.phase === 'choice')) hunt.t2 = (hunt.t2 || 0) + dt; } if (freeze > 0) { freeze -= dt; stepFx(dt * .3); camera(dt * .6); return; }
    if (ph === 'run' && run) { let left = dt; while (left > 0) { const h = Math.min(left, 1 / 90); run.step(h); left -= h; } const ev = run.ev.splice(0); for (const e of ev) on(e); if (run) follow(dt); }
    else { speed = damp(speed, 0, 9, dt); danger = damp(danger, 0, 9, dt); if (boil) boilTick(dt); } if (castFly) flyTick(dt); stepFx(dt); camera(dt); hud(dt);
    if (loadQ.length && V.load) { const [sp, q] = loadQ.shift(); try { V.load(sp, q); } catch (e) { console.warn('fish', e); } }
  }
  function follow(dt) {
    const r = run; lure.on = true; lure.vx = r.vx; lure.vd = r.vd; lure.x = r.x; lure.y = -r.d; const c = r.chain[r.chain.length - 1]; if (c && r.phase !== 'fight') { if (lure.bait !== c) { lure.bait = c; } } else if (r.phase === 'fight') lure.bait = null; else if (!c) lure.bait = null;
    const f = r.phase === 'fight'; rodB = damp(rodB, f ? .5 + r.tn * .7 : r.phase === 'up' ? .8 : r.phase === 'choice' ? .35 : .08, 6, dt); drift[1] += 0; speed = damp(speed, r.phase === 'up' ? 1 : clampN((r.vd - 8) / 9, 0, 1), 5, dt); danger = damp(danger, f ? clampN(r.strain * 1.15, 0, 1) : 0, 12, dt); if (f) { shake = Math.max(shake, r.pull * Math.min(1.4, r.pw) * .045 + r.strain * .1 + (r.burst ? .05 : 0)); if (r.strain > .3 && clock - (follow.b || 0) > .11) { follow.b = clock; buzz(18); } }
    DSND.loop('sea', .7, clampN(1 - r.d / 90, .06, 1)); DSND.loop('rush', clampN(Math.abs(r.vd) / 13, 0, 1) * (f ? .3 : 1), clampN(Math.abs(r.vd) / 20, 0, 1)); DSND.loop('reel', f && r.hold ? .9 : r.phase === 'up' ? .6 : 0, f ? clampN(1 - r.pull * .6, .1, 1) : 1); DSND.loop('drag', f && !r.hold && r.pull > .55 ? clampN(r.pull, 0, 1) : 0, f ? clampN(r.pull * r.pw * .6, 0, 1) : 0); DSND.loop('strain', f ? clampN((r.tn - .62) * 2.2, 0, 1) : 0, f ? clampN((r.tn - .6) * 2, 0, 1) : 0);
  }
  function render(dt) {
    PL = PL || place(); const dv = ph === 'run' && run ? run.d : 0; if (!look.env || Math.abs(look.d - dv) > .4 || clock - look.t > 20) { look.env = DGL.env({ sea: PL.sea, alt: PL.alt, az: PL.az, cloud: PL.cloud, wave: PL.wave, wall: wallW() }, dv); look.d = dv; look.t = clock; }
    const sx = (Math.random() - .5) * shake * 2 + cam.kx, sy = (Math.random() - .5) * shake * 2 + cam.ky, slow = ph === 'run' && run && (run.phase === 'strike' || run.phase === 'choice'); sat = damp(sat, slow && run.phase === 'strike' ? .55 : 1.1, 8, dt || .016); const s = S3 = { t: clock, cam: { x: cam.x + sx, y: cam.y + sy, h: cam.h, roll: cam.roll + shake * (Math.random() - .5) * .06 }, env: ph === 'leap' || ph === 'boil' || ph === 'result' ? Object.assign({}, look.env, { fish: look.env.air }) : look.env, lamp: [lure.x, lure.on ? lure.y + .5 : 4, .8, 5.2 + (G ? G.g.lamp * .35 : 0)], lampC: [.62, .9, 1.05].map(v => v * (lure.on ? 1 : 0)), fish: [], drift, stretch: clampN(Math.abs(ph === 'run' && run ? run.vd : 0) * .5, 0, 16), flash: flash.slice(), danger, speed, vig: ph === 'lobby' || ph === 'cast' || ph === 'leap' || ph === 'result' ? .22 : .5 + .25 * (slow ? 1 : 0), sat, bolt: bolts.length ? [.5, .8, 1, .7 * (1 - bolts[0].t / bolts[0].L)] : null };
    build(dt, s); boatDraw(s); if (ph === 'run' && run) gauges(s); if (ph === 'lobby' || ph === 'cast') lobbyLife(s, dt); if (boil) boilDraw(s, dt); if (!window.ZZ_NODRAW) V.draw(s);
  }
  // the rings round the lure: strike, strain, how fresh the bait is
  function gauges(s) {
    const r = run, F = V.front, x = r.x, y = -r.d; if (r.phase === 'strike') { const k = r.sT / r.sLen, g = .5 / r.sAt, c = Math.max(.02, 1 - k * g), a = smooth(0, .1, k); F.put(x, y, .5, 2.15, 2.15, 0, 13, .5, .85, 1, a, c, .5, r.wP * g, r.wG * g); }
    else if (r.phase === 'fight') { F.put(x, y + .1, .6, 1.5, 1.5, 0, 9, 1, 1, 1, 1, clampN(r.tn / 1.04, 0, 1), .46 / 1.04, .82 / 1.04, r.strain); if (r.sweet) F.put(x, y + .1, .5, 1.75, 1.75, 0, 4, .45, 1, .95, .10 + .06 * Math.sin(clock * 18), .72, .10); }
    else if (r.phase === 'dive' && r.fresh < .999) { const k = clampN(r.fresh, 0, 1), low = k < .28; F.put(x, y + .78, .4, .62, .62, 0, 9, 1, 1, 1, low ? .6 + .4 * Math.sin(clock * 14) : .5, k, low ? 0 : 0, low ? 0 : 2, 0); }
  }

  /* --- numbers on the screen --- */
  const txt = (e, v) => { if (e._t !== v) { e._t = v; e.textContent = v; } }; let coinShow = 0, zI = 0, H = null;
  function hud(dt) {
    const h = H || (H = { d: q$('.dp-depth b'), de: q$('.dp-depth em'), c: q$('.dp-coin b'), m: q$('.dp-mul b'), mw: q$('.dp-mul'), bs: q$('.dp-boss'), bf: q$('.dp-bar .f'), bg: q$('.dp-bar .g'), fz: q$('.dp-fuse i') }); const goal = G.coin + (run && ph === 'run' ? run.coin : 0); coinShow = Math.abs(goal - coinShow) < 1 ? goal : damp(coinShow, goal, 9, dt); txt(h.c, short(coinShow));
    if (ph !== 'run' || !run) return; const r = run, m = Math.round(dpM(r.d)); txt(h.d, fmt(m)); const ln = m >= 10000 ? 'xl' : m >= 1000 ? 'lg' : ''; if (h.ln !== ln) { h.ln = ln; h.d.parentNode.className = 'dp-depth ' + ln; } const z = ZM.filter(v => m >= v).length - 1; if (r.phase === 'dive' && z > zI) { zI = z; zone(z); DSND.fx.zone(); DSND.music({ mood: z >= 3 ? 'abyss' : z >= 1 ? 'deep' : 'sun' }); }
    if (r.phase === 'fight' && r.on) { const st = clampN(r.on.stam, 0, 1); h.bf.style.transform = `scaleX(${st.toFixed(3)})`; h.gs = damp(h.gs == null ? 1 : h.gs, st, 4, dt); h.bg.style.transform = `scaleX(${h.gs.toFixed(3)})`; if (G.fights < 14) { const over = r.hold && (r.burst || r.warned) && r.pw > .6 && r.tn > .6; if (over) hint('dp_h_give', 'hot'); else if (!r.hold && !r.burst) hint(r.fT < 1 ? 'dp_h_reel' : 'dp_h_again'); else if (r.hold) hint(''); } }
    if (r.phase === 'choice') h.fz.style.transform = `scaleX(${Math.max(0, 1 - r.cT / 9).toFixed(3)})`;
    if (r.phase === 'dive' && G.n < 3) { if (r.rt < 2.2 && !r.hold) hint('dp_h_hold'); else if (r.hold && r.d < 9) hint('dp_h_steer'); else if (r.fish.some(f => f.st === 'look')) hint(r.hold ? 'dp_h_let' : r.stat.twitch < 1 && r.rt > 6 ? 'dp_h_twitch' : 'dp_h_let'); else if (!r.hold && r.d < r.maxD - 1 && r.t - r.tw > 2.5) hint('dp_h_hold'); else hint(''); }
  }
  function chainHUD(n) {
    const box = q$('.dp-chain'); if (!run || !run.chain.length) { box.innerHTML = ''; box.classList.remove('on'); q$('.dp-mul').classList.remove('on'); return; } box.classList.add('on'); box.innerHTML = run.chain.map((c, i) => `<i class="${i === run.chain.length - 1 ? 'new' : ''} v${c.v}"><canvas width="72" height="48"></canvas></i>`).join(''); box.querySelectorAll('canvas').forEach((c, i) => thumb(c, run.chain[i].sp)); const m = q$('.dp-mul'); q$('.dp-mul b').textContent = dpMult(run.chain.length); m.classList.add('on'); m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit');
  }
  // a small picture of a kind of fish, painted flat (dark: only its shape)
  function thumb(c, sp, dark) {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); try { if (DSPI[sp.id]) { const p = F3.pic(sp, 256); if (p) { const k = Math.min(c.width / p.width, c.height / p.height) * .96; g.drawImage(p, (c.width - p.width * k) / 2, (c.height - p.height * k) / 2, p.width * k, p.height * k); } } else { const w = c.width, h = c.height, b = FD.kit.box(sp), bw = b[2] - b[0], bh = b[3] - b[1], L = Math.min(w / bw, h / bh) * .94; g.save(); g.translate(w / 2 - (b[0] + b[2]) / 2 * L, h / 2 - (b[1] + b[3]) / 2 * L); FD.kit.paint(g, sp, L); g.restore(); } } catch (e) { /* no picture */ }
    if (dark) { g.globalCompositeOperation = 'source-in'; g.fillStyle = dark === true ? '#1b3357' : dark; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
  }

  /* --- what the rules tell us --- */
  function on(e) {
    const r = run, x = r.x, y = -r.d, fx = DSND.fx; switch (e.k) {
      case 'splash': splash(x, .9); fx.splash(.7); kick(.12); pluck(.12); break;
      case 'twitch': fx.twitch(); pluck(.1); bubbles(x, y, 4, .5); shock(x, y, .9, [.6, .85, 1], .3, .04); buzz(6); break;
      case 'look': fx.look(); break;
      case 'spook': fx.spook(); bubbles(e.x, -e.d, 6); break;
      case 'coin': fx.coin(e.n, e.gold); sparks(e.x, -e.d, e.gold ? 7 : 3, 2.4, e.gold ? [1, .88, .5] : [.7, .92, 1], .7, .35); if (e.n % 5 === 0 || e.gold) pop('+' + fmt(e.v), e.x, -e.d + .4, e.gold ? 'gold' : 'coin'); buzz(4); coinHit(); break;
      case 'set': fx.set(); pop('+' + fmt(e.v), e.x, -e.d + .7, 'gold'); shock(e.x, -e.d, 1.3); break;
      case 'chest': fx.chest(); sparks(e.x, -e.d, 26, 6, [1, .9, .6], 1.2, .8); pop('+' + fmt(e.v), e.x, -e.d + .9, 'gold big'); shock(e.x, -e.d, 2); kick(.08); buzz([10, 30, 20]); break;
      case 'fresh': fx.fresh(); bubbles(e.x, -e.d, 16, 1.4); shock(e.x, -e.d, 1.5, [.6, 1, .9]); break;
      case 'sting': fx.sting(); bolt([e.x, -e.d], [x, y], .8, .3, [1, .5, .9]); sparks(x, y, 12, 4, [1, .55, .9]); kick(.22); buzz([30, 20, 30]); break;
      case 'edge': if (!r._eh) { r._eh = 1; fx.edge(); pop(t('dp_edge'), x, y + 1.6, 'info'); kick(.1); } break;
      case 'bite': bite(e); break; case 'hook': hooked(e); break; case 'missed': fx.missed(); hint(''); pop(t(e.lost ? 'dp_missed_live' : 'dp_missed'), x, y + 1.3, 'bad'); bubbles(x, y, 12); if (e.lost) chainHUD(); break;
      case 'warn': fx.warn(); buzz(14); break;
      case 'burst': fx.burst(); bubbles(x, y, 9, 1.6); kick(.06 + Math.min(.16, r.pw * .06)); break;
      case 'turn': break;
      case 'snap': snapped(e); break; case 'shed': fx.missed(); q$('.dp-boss').classList.remove('on'); pop(t('dp_shed'), x, y + 1.2, 'bad'); break; case 'lostbait': chainHUD(); break;
      case 'tame': tamed(e); break;
      case 'top': case 'short': setTimeout(() => { if (run === r) call(`<small>${esc(t('dp_' + e.k))}</small>`, 'info', 1500); }, 350); break;
      case 'pick': root.classList.remove('is-choice'); if (e.to === 'down') { fx.down(e.n); pluck(.3); kick(.1, 0, .5); DSND.music({ lvl: e.n + 1 }); if (hunt) hunt.t2 = .001; } else { fx.upPick(); if (hunt) hunt.t2 = .001; } break;
      case 'baitout': pop(t('dp_baitout'), x, y + 1.2, 'info'); break;
      case 'up': fx.rise(e.len); hint(''); root.classList.add('is-up'); bubbles(x, y, 24, 2); DSND.hush(); if (hunt) hunt.t2 = hunt.t2 || .001; break;
      case 'end': ended(e); break;
    }
  }
  function coinHit() { const c = q$('.dp-coin'); if (clock - (coinHit.t || 0) < .1) return; coinHit.t = clock; c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); }
  function bite(e) {
    const r = run, x = r.x, y = -r.d; DSND.fx.bite(e.big); DSND.duck(.12, 1.1); DSND.hush(); pluck(.45); freeze = .05; glint([.75, .92, 1], .55); kick(.2); buzz([18, 24, 40]); bolt([x, y + .8], [ROD().tip[0] * .3 + x * .7, cam.y + cam.h * .6], 1.3, .34); bolt([x, y], [x + rnd(-1.6, 1.6), y - 1.4], .7, .24); sparks(x, y, 14, 5, [.7, .92, 1]); shock(x, y, 2.6); call(`<b>${esc(t('dp_bite'))}</b>`, 'zz', 640); if (G.fights < 5) hint('dp_h_strike', 'hi'); root.classList.add('is-strike'); if (e.v) call(`<b>${esc(t('dp_v' + e.v))}</b>`, 'zz v' + e.v, 800);
  }
  function hooked(e) {
    const r = run, f = r.on, x = r.x, y = -r.d; root.classList.remove('is-strike'); G.fights++; hint(''); if (e.q === 'perfect') { DSND.fx.perfect(e.n); freeze = .11; glint([1, 1, 1], .7); kick(.4); shock(x, y, 3.4, [1, 1, 1], .5, .06); shock(x, y, 2.2); sparks(x, y, 34, 9, [.8, .95, 1], 1.3, .6); for (let i = 0; i < 4; i++) { const a = rnd(TAU); bolt([x, y], [x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6], .8, .26); } call(`<b>${esc(t('dp_perfect'))}</b>${e.n > 1 ? `<small>${esc(t('dp_combo', { n: e.n }))}</small>` : ''}`, 'pf', 800); buzz([30, 20, 60]); }
    else { DSND.fx[e.q === 'good' ? 'good' : 'bad'](); freeze = .05; kick(.2); shock(x, y, 2); sparks(x, y, 12, 5); call(`<small>${esc(t('dp_' + e.q))}</small>`, e.q === 'good' ? 'gd' : 'bd', 600); buzz(26); }
    f.hit = 1; const known = !!G.dex[f.sp.id], b = q$('.dp-boss'); b.className = 'dp-boss on v' + f.v; b.querySelector('b').textContent = known ? (f.v ? t('dp_v' + f.v) + ' ' : '') + spName(f.sp) : t('dp_unknown'); b.querySelector('span').innerHTML = risk(r.pw); if (H) H.gs = 1;
  }
  const rk = pw => pw < .8 ? 0 : pw < 1.25 ? 1 : pw < 1.9 ? 2 : 3, risk = pw => { const k = rk(pw); return `<em class="rk r${k}">${'<i></i>'.repeat(k + 1)}${esc(t('dp_risk' + k))}</em>`; };
  function snapped(e) { const r = run, x = r.x, y = -r.d; DSND.fx.snap(); DSND.hush(); DSND.duck(.05, 1.6); freeze = .22; glint([1, .25, .45], .5); kick(.55); buzz([80, 40, 120]); bolt([x, y], [x + .4, cam.y + cam.h * .6], 1.1, .3, [1, .45, .6]); sparks(x, y + .6, 20, 7, [1, .6, .7]); q$('.dp-boss').classList.remove('on'); hint(''); lure.on = false; call(`<b>${esc(t('dp_snap'))}</b>`, 'sn', 1300); }
  function tamed(e) {
    const r = run, x = r.x, y = -r.d, sp = FISH(e.sp), c = r.chain[r.chain.length - 1], isNew = !G.dex[e.sp]; DSND.fx.tame(e.n); DSND.hush(); freeze = .1; glint([.7, .95, 1], .45); kick(.22); buzz([20, 30, 30]); shock(x, y, 3); sparks(x, y, 30, 7, VCOL[e.v] || [.6, .95, 1], 1.2, .7); bubbles(x, y, 18, 2); c.hit = 1; lure.bait = c; q$('.dp-boss').classList.remove('on'); hint(''); chainHUD(e.n); if (isNew) setTimeout(() => DSND.fx.fresh_kind(), 160);
    call(`<b class="n">${e.v ? `<i class="tv v${e.v}">${esc(t('dp_v' + e.v))}</i> ` : ''}${esc(spName(sp))}</b><small>${cmT(e.cm)}${isNew ? ` <i class="tnew">${esc(t('dp_new'))}</i>` : ''}</small>`, 'ct' + (isNew ? ' nw' : ''), e.more ? 1500 : 1200); pop('+' + fmt(e.val), x, y + 1.2, 'gold big'); if (e.more) choice();
  }
  function choice() {
    const r = run, n = r.next, pw = dpStrong(n.sp, n.cm) / dpHold(r.g), k = rk(pw); hunt = null; q$('.dp-ask').innerHTML = `<b>${esc(t('dp_next', { cm: cmT(n.cm) }))}</b>${risk(pw)}`; q$('.dp-b.up strong').textContent = short(r.pot); const dn = q$('.dp-b.dn strong'); dn.innerHTML = `<i>×${dpMult(r.chain.length + 1)}</i>${short(r.potNext)}`; q$('.dp-b.dn').className = 'dp-b dn r' + k; root.classList.add('is-choice'); DSND.fx.choice(); hint(G.n < 1 && r.chain.length < 2 ? '' : '');
  }

  /* --- the end of a round --- */
  let over = null;
  function ended(e) {
    root.classList.remove('is-up', 'is-strike', 'is-choice'); over = e; const o = e; o.newK = []; o.bonus = 0; o.mile = []; hunt = null; G.n++; G.all += o.fish.length;
    if (o.how === 'land') for (const f of o.fish) { const d = G.dex[f.sp.id], isNew = !d; const cur = d || (G.dex[f.sp.id] = [0, 0, 0, 0]); f.isNew = isNew; f.isBig = !isNew && f.cm > cur[1]; cur[0]++; cur[1] = Math.max(cur[1], f.cm); const vNew = f.v && !(cur[2] >> f.v & 1); cur[2] |= 1 << f.v; cur[3] = Math.max(cur[3] || 0, { C: 0, B: 1, A: 2, S: 3 }[f.grade]); if (isNew) { o.newK.push(f.sp.id); o.bonus += Math.round(f.val * 2 + 15 * DP_TIER[f.sp.r]); } if (vNew) o.bonus += f.val; G.boil = Math.min(100, G.boil + 4.5 + (f.q === 'perfect' ? 2 : 0)); } else G.boil = Math.min(100, G.boil + 3 * o.fish.length);
    for (let i = G.mile; i < MILE.length && o.best >= MILE[i][0]; i++) { o.mile.push(MILE[i]); G.mile = i + 1; } o.milB = o.mile.reduce((a, m) => a + m[1], 0); o.sum = o.total + o.bonus + o.milB; o.rec = { d: o.best > G.best.d + .5 && G.n > 1, t: o.sum > G.best.t && G.n > 1, n: o.how === 'land' && o.n > G.best.n && G.n > 1 }; G.best.d = Math.max(G.best.d, o.best); G.best.t = Math.max(G.best.t, o.sum); if (o.how === 'land') G.best.n = Math.max(G.best.n, o.n); G.coin += o.sum; save(); coinShow = G.coin - o.sum + run.coin; DSND.hush(); DSND.music({ lvl: 0, mood: 'sun' }); zI = 0; chainHUD(); q$('.dp-chain').innerHTML = '';
    if (o.how === 'land' && o.fish.length) leapStart(o); else { const wait = o.how === 'snap' ? 1500 : 300; if (o.how !== 'snap') { splash(0, .6); DSND.fx.splash(.5); } setTimeout(() => { if (over !== o) return; run = null; lure.on = false; lure.bait = null; setPh('result'); result(o); }, wait); }
  }
  function leapStart(o) {
    run = null; lure.on = false; lure.bait = null; setPh('leap'); cam.y = Math.max(cam.y, -3); rodB = 0; const L = o.fish.length, list = o.fish.map((f, i) => { const hero = i === L - 1, dir = i % 2 ? -1 : 1; return { f, i, hero, dir: hero ? 1 : dir, x: hero ? 0 : -dir * rnd(.5, 1.9) * Math.min(1, asp() * 1.7), at: .05 + i * .26 + (hero && L > 1 ? .22 : 0), v: 8.6 + rnd(1.2) }; }), hero = list[L - 1]; hero.f = Object.assign({}, hero.f, { len: Math.max(2.35, hero.f.len) }); const len = hero.f.len; ride = { t: 0, slow: 1, list, hero, apex: asp() < .8 ? 3.4 + Math.min(2.4, len * .16) : 3.2, hit: 0, o };
    const T0 = hero.at + .5; ride.tm = [setTimeout(() => heroCard(o, o.fish[L - 1]), T0 * 1000)];
  }
  function heroCard(o, f) {
    if (!ride || ride.card) return; ride.card = 1; ride.slow = .25; ride.hit = .9; glint([1, 1, 1], .4); kick(.2); const c = q$('.dp-card'), sp = f.sp, m = dpMult(o.n); c.innerHTML = `<div class="k">${f.isNew ? `<i class="tnew">${esc(t('dp_new'))}</i>` : f.isBig ? `<i class="tbig">${esc(t('dp_big'))}</i>` : ''}${f.v ? `<i class="tv v${f.v}">${esc(t('dp_v' + f.v))}</i>` : ''}</div><h2>${esc(spName(sp))}</h2><div class="cm"><b>0.0</b><span>cm</span></div><div class="gr g${f.grade}">${f.grade}</div>`; c.className = 'dp-card on' + (f.isNew ? ' nw' : ''); if (f.isNew) DSND.fx.fresh_kind();
    const b = c.querySelector('.cm b'), t0 = performance.now(), D = 620; let lt = 0; const step = () => { if (!ride) return; const k = Math.min(1, (performance.now() - t0) / D), e = 1 - Math.pow(1 - k, 3); b.textContent = (f.cm * e).toFixed(1); if (performance.now() - lt > 45) { lt = performance.now(); DSND.fx.tick(e); } if (k < 1) requestAnimationFrame(step); else { c.classList.add('stamp'); DSND.fx.slam(f.grade); kick(f.grade === 'S' ? .5 : .22); buzz(f.grade === 'S' ? [40, 30, 90] : 30); if (f.grade === 'S' || f.v) { sparks(0, ride.apex, 46, 9, VCOL[f.v] || [1, .95, .75], 1.6, 1); } } }; step();
    ride.tm.push(setTimeout(() => finishLeap(), 1750 + (f.isNew ? 500 : 0)));
  }
  function finishLeap() { if (!ride || ride.done) return; const r = ride; r.done = 1; r.tm.forEach(clearTimeout); r.slow = 1; r.drop = r.t; q$('.dp-card').classList.add('off'); setPh('result'); result(r.o); setTimeout(() => { if (ride === r) ride = null; }, 1500); }
  function skipLeap() { if (!ride || ride.done) return; if (!ride.card) { ride.t = Math.max(ride.t, ride.hero.at + .5); heroCard(ride.o, ride.o.fish[ride.o.fish.length - 1]); } else finishLeap(); }

  function nextGoal() { // the cheapest thing not yet owned
    let b = null; for (const k in DP_GEAR) { const d = DP_GEAR[k], l = G.g[k]; if (l >= d.max) continue; const c = d.cost(l); if (!b || c < b.c) b = { k, c, l }; } return b;
  }
  const afford = () => Object.keys(DP_GEAR).filter(k => G.g[k] < DP_GEAR[k].max && DP_GEAR[k].cost(G.g[k]) <= G.coin).length;
  function goalHTML() { const g = nextGoal(); if (!g) return ''; const k = Math.min(1, G.coin / g.c), n = afford(); return `<button type="button" class="dp-ng${k >= 1 ? ' ok' : ''}" data-dp="gear">${ic(g.k)}<span><b>${esc(t('dp_g_' + g.k))} ${esc(t('dp_lv', { n: g.l + 1 }))}</b><em>${k >= 1 ? esc(t('dp_goal_ok')) : esc(t('dp_goal_need', { n: short(g.c - G.coin) }))}</em></span><i class="bar"><i style="transform:scaleX(${k.toFixed(3)})"></i></i>${n > 1 ? `<u>${n}</u>` : ''}</button>`; }
  function result(o) {
    const e = q$('.dp-res'), land = o.how === 'land', L = o.lost, rows = []; if (land && o.fish.length) rows.push([t('dp_t_fish') + (o.n > 1 ? ` <i>×${o.mult}</i>` : ''), o.got]); else if (o.got) rows.push([t('dp_t_fish'), o.got]); if (o.coin) rows.push([t('dp_t_coin'), o.coin]); if (o.deep) rows.push([`${t('dp_t_deep')} <i>${mT(o.best)}</i>`, o.deep]); if (o.bonus) rows.push([`${t('dp_t_new')} <i>${o.newK.length || ''}</i>`, o.bonus]); for (const m of o.mile) rows.push([t('dp_first_m', { m: mT(m[0]) }), m[1]]);
    e.innerHTML = `<div class="in"><div class="hd">${land ? (o.fish.length ? '' : `<p class="mut">${esc(t('dp_empty'))}</p>`) : `<p class="lost"><canvas width="144" height="84"></canvas><span><small>${esc(t('dp_lostline'))}</small><b>${esc(G.dex[L.sp.id] ? spName(L.sp) : t('dp_unknown'))} · ${cmT(L.cm)}</b></span></p>`}</div>
      ${land && o.fish.length ? `<div class="ch">${o.fish.map((f, i) => `<span class="${f.isNew ? 'nw' : ''} v${f.v}" style="--i:${i}"><canvas width="104" height="66"></canvas><b>${esc(spName(f.sp))}</b><small>${cmT(f.cm)}</small></span>`).join('<em></em>')}</div>` : ''}
      <div class="sum">${ic('scale', 'sc')}<b>0</b></div><ul>${rows.map((r, i) => `<li style="--i:${i}"><span>${r[0]}</span><b>+${short(r[1])}</b></li>`).join('')}</ul>
      ${o.rec.d || o.rec.t || o.rec.n ? `<p class="rec">${[o.rec.n && `${t('dp_best_n')} ×${o.mult}`, o.rec.d && `${t('dp_best_d')} ${mT(o.best)}`, o.rec.t && t('dp_best_t')].filter(Boolean).map(x => `<i>${esc(x)}</i>`).join('')}</p>` : ''}
      ${goalHTML()}<div class="bl"><span>${esc(t('dp_boil_g'))}</span><i><i style="transform:scaleX(${G.boil / 100})"></i></i></div>
      <button type="button" class="dp-go big${G.boil >= 100 ? ' hot' : ''}" data-dp="again"><strong>${esc(t(G.boil >= 100 ? 'dp_boil' : 'dp_again'))}</strong></button></div>`;
    e.className = 'dp-res on' + (land ? '' : ' lose'); const cs = e.querySelectorAll('canvas'); if (land) cs.forEach((c, i) => thumb(c, o.fish[i].sp)); else if (cs[0]) thumb(cs[0], L.sp, G.dex[L.sp.id] ? null : '#24446f');
    const b = e.querySelector('.sum b'), t0 = performance.now() + 260, D = 520 + Math.min(700, Math.log10(1 + o.sum) * 130); let lt = 0; const step = () => { if (ph !== 'result') return; const n = performance.now(), k = clampN((n - t0) / D, 0, 1), v = o.sum * (1 - Math.pow(1 - k, 3)); b.textContent = '+' + short(v); if (k > 0 && n - lt > 48) { lt = n; DSND.fx.tick(k); } if (k < 1) requestAnimationFrame(step); else { e.classList.add('sumd'); if (o.sum > 0) { DSND.fx[o.rec.t || o.rec.n ? 'best' : 'total'](); buzz(24); } badge(); } }; step();
  }
  function badge() { const n = afford(); root.querySelectorAll('.dp-tabs .dot').forEach(d => { d.hidden = !n; d.textContent = n || ''; }); }

  /* --- casting --- */
  let castT = 0, castFly = null;
  function setPh(p) { ph = p; root.dataset.ph = p; if (p === 'lobby') { q$('.dp-res').className = 'dp-res'; q$('.dp-card').className = 'dp-card'; q$('.dp-goal').innerHTML = goalHTML(); badge(); castT = clock; hint(''); lure.on = false; lure.bait = null; rodB = 0; } }
  const castK = () => { const u = (clock - castT) * .95 % 2; return u < 1 ? u : 2 - u; }; // 0 … 1 … 0
  function castGauge() { const e = q$('.dp-cast b'); if (ph === 'lobby' && e) { const k = castK(); e.style.transform = `translateX(${(k * (e.parentNode.clientWidth)).toFixed(1)}px)`; } }
  function throwIt() {
    if (ph !== 'lobby') return; DSND.wake(); DSND.music({ lvl: 0, mood: 'sun' }); const k = castK(), q = clampN(1 - Math.abs(k - .5) * 2.4, .15, 1), pf = q > .87; getPool(); const seed = O.seed != null ? O.seed : (Math.random() * 4294967295) >>> 0; run = new DeepRun({ seed, pool, gear: G.g, luck: pf ? 1 : 0, tutor: G.fights < 3 }); if (O.first !== false && G.n === 0) firstRound(run); run.spawnTo(24); for (const f of run.fish) want(f.sp, f.len); setPh('cast'); castFly = { t: 0, q, pf, from: ROD().tip }; DSND.fx.whip(); buzz(12); rodB = -.6; if (pf) { call(`<b>${esc(t('dp_perfect'))}</b>`, 'pf', 700); DSND.fx.perfect(1); sparks(castFly.from[0], castFly.from[1], 18, 6); } lure.on = true; lure.bait = null; lure.vx = lure.vd = 0; O.onCast && O.onCast();
  }
  function flyTick(dt) { const c = castFly; c.t += dt; const k = Math.min(1, c.t / .42), a = c.from; lure.x = lerp(a[0], 0, k); lure.y = lerp(a[1] - .8, 0, k) + Math.sin(k * Math.PI) * 1.9; rodB = damp(rodB, .1, 8, dt); if (k >= 1) { castFly = null; setPh('run'); run.cast(c.q); chainHUD(); } }
  // the very first round is arranged: a small fish that bites at once, then one that is not too strong
  function firstRound(r) { r.addFish2 = r.addFish; const R = dpRng(5), small = pool.find(x => x.sp.id === 'maaji') || pool.find(x => x.sp.r === 1) || pool[0]; r._first = 1; r.fish.length = 0; r.spawnTo(6); r.fish.length = 0; const f = r.addFish(R, 8.5, 12, Object.assign({}, small, { cm: Math.min(small.sp.X, small.sp.L * .8) })); if (f) { f.x = 2.2; f.tmp = 'rush'; f.v = 0; } }

  /* --- the lobby: fish pass under the boat --- */
  function lobbyLife(s, dt) {
    castGauge(); if (!pool) getPool(); if (lobbyFish.length < 6 && rnd() < dt * 1.2) { const R = Math.random, e = dpPick(pool, rnd(4, 26), R, x => x.sp.X < 160 && !x.deep); if (e) { const dir = R() < .5 ? -1 : 1, cm = dpSize(e.sp, R), len = dpLen(cm); lobbyFish.push({ sp: e.sp, cm, len, dir, x: -dir * (cam.h * asp() / 2 + len + 1), y: -1.9 - R() * 3.4, z: -2.5 + R() * 2.2, seed: R() * 9, v: 0, spd: .5 + R() * .8, _ph: R() * 9 }); want(e.sp, len); } }
    for (const f of lobbyFish) { f.x += f.dir * f.spd * dt; f._ph += dt * (4 + f.spd * 3); const known = !!G.dex[f.sp.id]; putFish(s.fish, f, { x: f.x, y: f.y + Math.sin(clock * .7 + f.seed) * .2, z: f.z, yaw: f.dir > 0 ? .12 : -Math.PI - .12, amp: .05, shade: known ? 0 : .7, rim: known ? undefined : .8 }); } const lim = cam.h * asp() / 2 + 3; lobbyFish = lobbyFish.filter(f => f.x * f.dir < lim + f.len);
  }

  /* --- 보일링 --- */
  let trail = [];
  function boilStart() { getPool(); G.boil = 0; boil = new DeepBoil({ seed: Math.random() * 1e9 >>> 0, pool, max: DP_LINE[G.g.line], len: 12 }); setPh('boil'); q$('.dp-res').className = 'dp-res'; q$('.dp-card').className = 'dp-card'; ride = null; call(`<b>${esc(t('dp_boil'))}</b><small>${esc(t('dp_boil_s'))}</small>`, 'bo', 2200); DSND.fx.boil(); DSND.music({ lvl: 6, mood: 'sun' }); kick(.4); buzz([30, 30, 30, 30, 80]); lure.on = false; }
  function boilTick(dt) {
    const b = boil; b.step(dt); for (const e of b.ev.splice(0)) { if (e.k === 'leap') { splash(e.x, e.big ? .8 : .45); DSND.fx.splash(.3); } else if (e.k === 'snatch') { DSND.fx.snatch(e.n); sparks(e.x, e.y, 14, 6, VCOL[e.va] || [.7, .95, 1], 1.1); shock(e.x, e.y, 1.5); pop('+' + fmt(e.v), e.x, e.y + .5, e.n >= 5 ? 'gold big' : 'gold'); kick(.07); buzz(14); if (e.n > 1 && e.n % 5 === 0) call(`<b>${e.n}</b><small>${esc(t('dp_combo', { n: e.n }))}</small>`, 'gd', 500); } else if (e.k === 'ouch') { DSND.fx.ouch(); kick(.3); glint([.8, .5, 1], .35); buzz([60, 30, 60]); bubbles(e.x, e.y, 10); } } if (Math.random() < dt * 9) { const x = rnd(-1, 1) * cam.h * asp() * .45; bubbles(x, -.8, 3, 1.4, 1.4); if (rnd() < .4) splash(x, .22); }
    for (const p of trail) p.t += dt; trail = trail.filter(p => p.t < .16); if (b.done) boilEnd();
  }
  function boilDraw(s) { for (const f of boil.f) { if (f.cut && f.t - f.cut > .34) continue; putFish(s.fish, f, { x: f.x, y: f.y, z: f.z, yaw: f.dir > 0 ? -.3 : -Math.PI + .3, pitch: f.a, roll: f.t * 1.6 * f.dir, amp: .1, ph: clock * 18, hit: f.cut ? 1 - (f.t - f.cut) * 2.4 : 0, fade: f.cut ? Math.max(0, 1 - (f.t - f.cut) / .34) : 1 }); if (f.v) { const c = VCOL[f.v]; V.front.put(f.x, f.y, .2, f.len, f.len, 0, 0, c[0], c[1], c[2], .4); } } if (trail.length > 1) { const P = trail.map(p => [p.x, p.y]); V.rib.path(P, k => .02 + .20 * k, 1, [.5, .85, 1], k => k); V.rib.path(P, k => .01 + .045 * k, 0, [1, 1, 1], k => k); } const tl = clampN(1 - boil.t / boil.len, 0, 1); txt(q$('.dp-depth b'), String(Math.ceil(tl * boil.len))); }
  function boilEnd() { const b = boil; boil = null; DSND.music({ lvl: 0 }); let sum = b.score; const fr = []; for (const f of b.got) { const cur = G.dex[f.sp.id] || (G.dex[f.sp.id] = [0, 0, 0, 0]); f.isNew = !cur[0]; if (f.isNew) { fr.push(f.sp.id); sum += Math.round(f.val * 2 + 15 * DP_TIER[f.sp.r]); } cur[0]++; cur[1] = Math.max(cur[1], f.cm); cur[2] |= 1 << f.v; } G.coin += sum; G.all += b.n; save(); setPh('result'); const o = { how: 'land', fish: b.got.sort((a, c) => c.val - a.val).slice(0, 4).map(f => Object.assign(f, { len: 1 })), n: 1, mult: 1, got: b.score, coin: 0, deep: 0, bonus: sum - b.score, newK: fr, mile: [], best: 0, sum, rec: {}, boil: b.n }; over = o; result(o); call(`<b>${esc(t('dp_boil_got', { n: b.n }))}</b>`, 'pf', 1100); }

  /* --- sheets: tackle and collection --- */
  function sheet(html, cls) { const s = q$('.dp-sheet'); s.className = 'dp-sheet ' + cls; s.hidden = false; s.firstElementChild.innerHTML = html; requestAnimationFrame(() => s.classList.add('on')); }
  function closeSheet() { const s = q$('.dp-sheet'); s.classList.remove('on'); setTimeout(() => { if (!s.classList.contains('on')) s.hidden = true; }, 260); if (ph === 'lobby') q$('.dp-goal').innerHTML = goalHTML(); else if (ph === 'result') { const g = q$('.dp-res .dp-ng'); if (g) g.outerHTML = goalHTML() || '<span></span>'; } badge(); }
  const effect = { line: l => mT(DP_LINE[l]), rod: l => '×' + Math.pow(1.1, l).toFixed(2), reel: l => '+' + Math.round(l * 4.5) + '%', hook: l => '+' + Math.round(l * .0046 / .058 * 100) + '%', bait: l => (24 + l * 2.2).toFixed(0) + (S.li === 0 ? '초' : ' s'), lamp: l => '+' + Math.round(l * .05 / .62 * 100) + '%' };
  function gearHTML() { return `<header><h3>${esc(t('dp_gear'))}</h3><div class="dp-coin st">${ic('scale', 'sc')}<b>${short(G.coin)}</b></div><button type="button" class="dp-rb" data-dp="close" aria-label="×">${ic('close')}</button></header><div class="dp-gs">${Object.keys(DP_GEAR).map(k => { const d = DP_GEAR[k], l = G.g[k], mx = l >= d.max, c = mx ? 0 : d.cost(l), ok = !mx && c <= G.coin; return `<div class="dp-g${ok ? ' ok' : ''}${mx ? ' mx' : ''}" data-k="${k}"><div class="i">${ic(k)}</div><div class="m"><b>${esc(t('dp_g_' + k))} <small>${esc(mx ? t('dp_max') : t('dp_lv', { n: l + 1 }))}</small></b><em>${esc(t('dp_g_' + k + '_d'))}</em><span class="ef">${effect[k](l)}${mx ? '' : ` <i>→</i> <u>${effect[k](l + 1)}</u>`}</span><span class="pp"><i style="transform:scaleX(${(l / d.max).toFixed(3)})"></i></span></div>${mx ? '' : `<button type="button" data-dp="buy" data-k="${k}">${ic('scale', 'sc')}<b>${short(c)}</b></button>`}</div>`; }).join('')}</div>`; }
  function buy(k, el) {
    const d = DP_GEAR[k], l = G.g[k]; if (l >= d.max) return; const c = d.cost(l); if (c > G.coin) { DSND.fx.no(); buzz(20); const g = el.closest('.dp-g'); g.classList.remove('no'); void g.offsetWidth; g.classList.add('no'); return; } G.coin -= c; G.g[k]++; coinShow = G.coin; save(); DSND.fx.buy(l); buzz([12, 30, 24]); const sc = q$('.dp-sh-b').scrollTop; q$('.dp-sh-b').innerHTML = gearHTML(); q$('.dp-sh-b').scrollTop = sc; const n = q$(`.dp-g[data-k="${k}"]`); if (n) n.classList.add('up');
  }
  const RARE = ['', '★', '★★', '★★★', '★★★★', '★★★★★', '★★★★★★', '★★★★★★★', '⚡'];
  let dexTab = 'here';
  function dexList(tab) { getPool(); if (tab === 'deep') return DSP; if (tab === 'all') return SP.concat(DSP); return pool.filter(x => !x.deep).map(x => x.sp).sort((a, b) => a.r - b.r || a.L - b.L); }
  function dexHTML() { const all = SP.length + DSP.length, a = Object.keys(G.dex).filter(k => FISH(k)).length, L = dexList(dexTab), n = L.filter(s => G.dex[s.id]).length; return `<header><h3>${esc(t('dp_dex'))} <small>${esc(t('dp_found', { a, b: all }))}</small></h3><button type="button" class="dp-rb" data-dp="close" aria-label="×">${ic('close')}</button></header><div class="dp-tb">${[['here', typeof regionName === 'function' ? regionName(PL.rg) : t('dp_z0')], ['deep', t('dp_z2')], ['all', S.li === 0 ? '전부' : S.li === 2 ? 'すべて' : S.li === 3 ? '全部' : 'All']].map(([k, l]) => `<button type="button" data-dp="dextab" data-k="${k}" class="${k === dexTab ? 'on' : ''}">${esc(l)}</button>`).join('')}<span>${n}/${L.length}</span></div><div class="dp-dx">${L.map(s => { const e = G.dex[s.id]; return `<button type="button" data-dp="dexone" data-k="${s.id}" class="r${s.r}${e ? '' : ' no'}"><canvas width="150" height="92" data-sp="${s.id}"></canvas><b>${e ? esc(spName(s)) : '???'}</b><small>${e ? cmT(e[1]) : RARE[s.r]}</small>${e && e[2] > 1 ? `<i class="vs">${[1, 2, 3, 4, 5].map(v => e[2] >> v & 1 ? `<i class="v${v}"></i>` : '').join('')}</i>` : ''}</button>`; }).join('')}</div>`; }
  function dexPaint() { const L = Array.from(root.querySelectorAll('.dp-dx canvas')); const go = () => { const t0 = performance.now(); while (L.length && performance.now() - t0 < 9) { const c = L.shift(), sp = FISH(c.dataset.sp); thumb(c, sp, G.dex[sp.id] ? null : '#1a3358'); } if (L.length && !q$('.dp-sheet').hidden) requestAnimationFrame(go); }; go(); }
  function dexOne(id) { const s = FISH(id), e = G.dex[id]; if (!e) { DSND.fx.no(); return; } const pic = F3.still(s, 340, 200, {}); q$('.dp-sh-b').innerHTML = `<header><button type="button" class="dp-rb" data-dp="dex" aria-label="‹">‹</button><h3>${esc(spName(s))}</h3><button type="button" class="dp-rb" data-dp="close" aria-label="×">${ic('close')}</button></header><div class="dp-one">${pic ? `<img src="${pic}" alt="${esc(spName(s))}" width="340" height="200">` : '<canvas width="340" height="200"></canvas>'}<p class="sci">${esc(s.sci || '')}</p><p class="st">${RARE[s.r]}</p><dl><div><dt>${esc(t('dp_count'))}</dt><dd>${fmt(e[0])}</dd></div><div><dt>${esc(t('dp_big'))}</dt><dd>${cmT(e[1])}</dd></div></dl><div class="vv">${[1, 2, 3, 4, 5].map(v => { const h = e[2] >> v & 1, im = h ? F3.still(s, 120, 74, { v }) : F3.still(s, 120, 74, { shade: 1 }); return `<span class="${h ? 'v' + v : 'no'}">${im ? `<img src="${im}" width="96" height="59" alt="">` : ''}<b>${esc(t('dp_v' + v))}</b><small>1/${fmt(DP_VAR[v].n)}</small></span>`; }).join('')}</div>${s.t ? `<p class="lore">${esc(dict(s.t))}</p>` : ''}</div>`; const c = q$('.dp-one canvas'); if (c) thumb(c, s); }

  /* --- the thumb and the keys --- */
  let pid = null, px0 = 0, py0 = 0;
  const uPerPx = () => cam.h / O.h;
  function down(e) {
    if (e.target.closest('button, .dp-sheet, .dp-res .in, .dp-pausebox')) return; DSND.wake(); if (pid != null) return; pid = e.pointerId; px0 = e.clientX; py0 = e.clientY; try { cv.setPointerCapture(pid); } catch (x) { /* fine */ } if (paused) return;
    if (ph === 'lobby') throwIt(); else if (ph === 'leap') skipLeap(); else if (ph === 'boil') { const [x, y] = V.toWorld(S3, e.clientX - O.x, e.clientY - O.y); trail = [{ x, y, t: 0 }]; } else if (ph === 'run' && run) run.press((e.clientX - O.x) / O.w * 2 - 1); if (e.cancelable) e.preventDefault();
  }
  function move(e) { if (e.pointerId !== pid || paused) return; if (ph === 'boil' && boil) { const [x, y] = V.toWorld(S3, e.clientX - O.x, e.clientY - O.y), p = trail[trail.length - 1]; if (p) boil.swipe(p.x, p.y, x, y); trail.push({ x, y, t: 0 }); } else if (ph === 'run' && run) run.move((e.clientX - px0) * uPerPx() * 1.35); }
  function upP(e) { DSND.wake(); if (e.pointerId !== pid) return; pid = null; if (ph === 'run' && run) run.release(); trail = []; }
  const keys = {}; function key(e, dn) {
    if (!root || !root.isConnected || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return; const k = e.key; if (![' ', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'Enter', 'Escape', 'a', 'd', 's'].includes(k)) return; if (!q$('.dp-sheet').hidden) { if (k === 'Escape' && dn) closeSheet(); return; } if (O.active && !O.active()) return; e.preventDefault(); if (dn && keys[k]) return; keys[k] = dn; DSND.wake();
    if (k === 'Escape' && dn) return pause(!paused); if (paused) return; if (dn && ph === 'lobby' && (k === ' ' || k === 'Enter')) return throwIt(); if (dn && ph === 'leap') return skipLeap(); if (dn && ph === 'result' && (k === ' ' || k === 'Enter')) return act('again'); if (ph !== 'run' || !run) return; if (run.phase === 'choice' && dn) { if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'a') run.pick('up'); else if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'd' || k === 's') run.pick('down'); return; } run.steer((keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0)); if (k === ' ' || k === 'ArrowDown' || k === 's') { if (dn) run.press(0); else run.release(); }
  }
  function act(a, el) {
    if (a !== 'up' && a !== 'down') DSND.fx.tap(); switch (a) {
      case 'cast': return throwIt(); case 'up': case 'down': if (run && run.phase === 'choice' && run.cT > .12) run.pick(a); return;
      case 'again': if (G.boil >= 100) return boilStart(); ride = null; run = null; over = null; setPh('lobby'); return;
      case 'gear': if (ph === 'run' || ph === 'cast' || ph === 'boil') return; return sheet(gearHTML(), 'gear'); case 'dex': if (ph === 'run' || ph === 'cast') return; sheet(dexHTML(), 'dex'); return dexPaint(); case 'dextab': dexTab = el.dataset.k; q$('.dp-sh-b').innerHTML = dexHTML(); return dexPaint(); case 'dexone': return dexOne(el.dataset.k);
      case 'buy': return buy(el.dataset.k, el); case 'close': return closeSheet(); case 'pause': return pause(true); case 'resume': return pause(false); case 'quit': pause(false); if (run && ph === 'run' && ['dive', 'fight', 'choice', 'strike'].includes(run.phase)) { if (run.phase === 'choice') run.pick('up'); else { run.on = null; run.biter = null; root.classList.remove('is-strike', 'is-choice'); q$('.dp-boss').classList.remove('on'); run.goUp('quit'); } } return;
      case 'snd': DSND.set('on', !DSND.on); G.mute = !DSND.on; save(); if (DSND.on) DSND.wake(); return pauseHTML(); case 'mus': DSND.set('mus', !DSND.mus); G.nomus = !DSND.mus; save(); return pauseHTML(); case 'bz': G.nobuzz = !G.nobuzz; save(); buzz(20); return pauseHTML(); case 'exit': return O.onExit && O.onExit();
    }
  }
  function pauseHTML() { const sw = (k, a, on) => `<button type="button" class="sw${on ? ' on' : ''}" data-dp="${a}" aria-pressed="${on}"><span>${esc(t(k))}</span><i></i></button>`; q$('.dp-pausebox').innerHTML = `<div class="in"><h3>${esc(t('dp_pause'))}</h3>${sw('dp_sound', 'snd', DSND.on)}${sw('dp_music', 'mus', DSND.mus)}${navigator.vibrate ? sw('dp_buzz', 'bz', !G.nobuzz) : ''}<button type="button" class="dp-go" data-dp="resume"><strong>${esc(t('dp_resume'))}</strong></button>${ph === 'run' ? `<button type="button" class="tx" data-dp="quit">${esc(t('dp_quit'))}</button>` : ''}</div>`; }
  function pause(on) { if (on === paused) return; paused = on; const b = q$('.dp-pausebox'); if (on) { pauseHTML(); b.hidden = false; DSND.hush(); if (run) run.release(); } else b.hidden = true; }

  /* --- sharpness follows the device --- */
  let ft = 0, fn = 0, dprNow = 1, dprMax = 1, steps = 0;
  function perf(ms) { if (ms > 250) return; ft += ms; if (++fn < 70) return; const a = ft / fn; ft = 0; fn = 0; if (window.ZZ_SOFT3D) return; if (a > 24 && dprNow > .8) { dprNow = Math.max(.8, dprNow * .82); steps++; fitTo(); } else if (a < 13 && dprNow < dprMax && steps < 3) { dprNow = Math.min(dprMax, dprNow * 1.12); fitTo(); } }
  function fitTo() { const b = root.getBoundingClientRect(); O.w = Math.max(200, b.width); O.h = Math.max(260, b.height); O.x = b.left; O.y = b.top; V.size(O.w, O.h, dprNow); }

  /* --- start and stop --- */
  function mount(host, o = {}) {
    O = Object.assign({}, o); load(); root = document.createElement('div'); root.className = 'dp'; root.innerHTML = HTML(); host.append(root); cv = q$('.dp-cv'); H = null; pops = []; if (G.mute) DSND.set('on', false); if (G.nomus) DSND.set('mus', false);
    V = (GLX.ok() && DGL.create(cv, { lost: () => { if (O.onLost) O.onLost(); } })) || (typeof D2D !== 'undefined' ? D2D.create(cv) : null); if (!V) { root.innerHTML = ''; return null; } if (V.fish && V.gl) { V.has = (sp, q) => V.fish.has(sp, q); V.load = (sp, q) => V.fish.load(sp, q); }
    dprMax = Math.min(2, window.devicePixelRatio || 1); dprNow = Math.min(dprMax, 1.75); PL = place(); getPool(); fitTo(); V.setAtlas(DART.sheet(null)); const man = O.man || (typeof CH !== 'undefined' ? CH.image((S.me && S.me.ch) || {}, 'body') : null); if (man) { const f = () => { if (V) V.setAtlas(DART.sheet(man)); }; if (man.complete && man.naturalWidth) f(); else man.onload = f; }
    root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); root.addEventListener('pointerup', upP); root.addEventListener('pointercancel', upP); root.addEventListener('contextmenu', e => e.preventDefault()); root.addEventListener('click', e => { const b = e.target.closest('[data-dp]'); if (b && root.contains(b)) act(b.dataset.dp, b); else if (e.target.classList.contains('dp-sheet')) closeSheet(); }); const kd = e => key(e, true), ku = e => key(e, false), rs = () => { if (V) fitTo(); }, vis = () => { if (document.hidden) { DSND.hush(); DSND.rest(); if (ph === 'run') pause(true); } else if (DSND.on && ph !== 'off') DSND.music({}); }; window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('resize', rs); document.addEventListener('visibilitychange', vis); O.un = () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('resize', rs); document.removeEventListener('visibilitychange', vis); };
    coinShow = G.coin; setPh('lobby'); last = performance.now(); raf = requestAnimationFrame(frame); return api;
  }
  function unmount() { cancelAnimationFrame(raf); if (O.un) O.un(); DSND.rest(); if (V && V.free) V.free(); if (root) root.remove(); V = null; root = null; run = null; boil = null; ride = null; hunt = null; ph = 'off'; PT = []; bolts = []; rings = []; lobbyFish = []; loadQ = []; paused = false; }
  const api = { mount, unmount, load, save, thumb, get G() { return G || load(); }, get run() { return run; }, get ph() { return ph; }, get root() { return root; }, get cam() { return cam; }, get V() { return V; }, act, throwIt, tick, render, dbg: { on, set(r, p) { run = r; setPh(p); }, get boil() { return boil; }, boilStart, get ride() { return ride; }, get over() { return over; }, stop() { cancelAnimationFrame(raf); }, zone } };
  return api;
})();
