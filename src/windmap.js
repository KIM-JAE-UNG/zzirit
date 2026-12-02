/* ===== 바람·파도 지도 (wind & wave map): the next 48 hours of wind flowing over the sea as thousands of moving
   streaks, the waves as a coloured glow under them, a timeline to slide through (or play), the calm daylight hours
   picked out, and a tap anywhere on the map to read the wind and waves there.
   Weather from Open-Meteo (free for non-commercial use), asked for a 7×7 lattice of points 0.5° apart around the
   chosen place, whose middle is snapped to 0.25° (about 25 km) — never the exact spot. Kept for an hour on this
   device. Website only (the Claude page has no weather). ===== */
const WM = { mode: lsGet('wmMode', 'wind') === 'flow' ? 'flow' : 'wind', el: null, map: null, d: null, h: 0, play: false, raf: 0, parts: [], place: null, probe: null, pin: null, cv: null, wv: null, dirty: true, fld: null, last: 0, key: null, moving: false, load: 0 };
const WM_LS = 'wm2', WM_TTL = 3600e3, WM_N = 7, WM_DLA = .5, WM_DLO = .5, WM_HRS = 48;
// the wind's colour by its strength (m/s): calm sky, light white, strong lavender, storm pink (no orange)
const WM_WC = [[0, '#7CC4FF'], [4, '#E6F1FF'], [8, '#B9A7FF'], [12, '#FF6FB5']];
const wmWCol = w => { let c = WM_WC[0][1]; for (const [k, v] of WM_WC) if (w >= k) c = v; return c; };
// 물흐름 (the sea's own current, tide included) by its speed (m/s): still teal, moving sky, strong white, rip lavender
const WM_CC = [[0, '#5ED6C8'], [.15, '#7CC4FF'], [.45, '#E6F1FF'], [.85, '#B9A7FF']];
const wmPal = () => (WM.mode === 'flow' ? WM_CC : WM_WC);
const wmCol = v => { let c = wmPal()[0][1]; for (const [k, x] of wmPal()) if (v >= k) c = x; return c; };
// how the current suits fishing: too still, just right (bait spreads, fish feed), strong, too strong
const wmFlowGo = v => (v == null ? 'none' : v > 1.2 ? 'bad' : v > .8 ? 'care' : v < .1 ? 'slow' : 'good');
// the waves' glow (m): clear → teal → sky → violet → pink
const WM_VC = [[0, [16, 60, 110, 0]], [.4, [30, 150, 170, .28]], [1, [79, 195, 247, .4]], [2, [142, 124, 255, .42]], [3.5, [255, 111, 181, .46]]];
function wmVCol(h) {
  if (h == null || !isFinite(h)) return [0, 0, 0, 0];
  for (let i = 1; i < WM_VC.length; i++) if (h <= WM_VC[i][0]) { const [a, ca] = WM_VC[i - 1], [b, cb] = WM_VC[i], f = (h - a) / (b - a); return ca.map((v, k) => v + (cb[k] - v) * f); }
  return WM_VC[WM_VC.length - 1][1];
}
const wmCalmMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

/* --- the lattice: its middle snapped to 0.25°, so only the rough area is ever asked --- */
function wmGrid(p) {
  const la = Math.round(p.lat * 4) / 4, lo = Math.round(p.lon * 4) / 4, h = (WM_N - 1) / 2;
  const lats = [], lons = [];
  for (let j = 0; j < WM_N; j++) for (let i = 0; i < WM_N; i++) { lats.push(+(la + (h - j) * WM_DLA).toFixed(2)); lons.push(+(lo + (i - h) * WM_DLO).toFixed(2)); }
  return { la, lo, lat0: la + h * WM_DLA, lon0: lo - h * WM_DLO, lats, lons, key: la.toFixed(2) + ',' + lo.toFixed(2) };
}
function wmCached(g) { const c = (lsGet(WM_LS, {}) || {})[g.key]; return c && nowMs() - c.at < WM_TTL && c.d && c.d.t0 + 3 * 3600e3 > nowMs() ? c.d : null; }
const WM_MEM = new Map();
function wmFetch(p) {
  const g = wmGrid(p), hit = wmCached(g); if (hit) return Promise.resolve(hit);
  if (WM_MEM.has(g.key)) return WM_MEM.get(g.key);
  const q = `latitude=${g.lats.join(',')}&longitude=${g.lons.join(',')}&timezone=GMT&forecast_days=3`;
  const get = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const pr = Promise.all([
    get(`https://api.open-meteo.com/v1/forecast?${q}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=ms`),
    get(`https://marine-api.open-meteo.com/v1/marine?${q}&hourly=wave_height,ocean_current_velocity,ocean_current_direction`)
  ]).then(([f, m]) => {
    WM_MEM.delete(g.key);
    const d = wmParse(g, f, m); if (!d) return null;
    // the last three areas stay on this device for an hour
    try { const c = lsGet(WM_LS, {}) || {}; delete c[g.key]; c[g.key] = { at: nowMs(), d }; const ks = Object.keys(c); for (const k of ks.slice(0, Math.max(0, ks.length - 3))) delete c[k]; lsSet(WM_LS, c); } catch (e) { }
    return d;
  });
  WM_MEM.set(g.key, pr);
  return pr;
}
// Open-Meteo answers a list of places with a list (one place: one object)
function wmParse(g, f, m) {
  const arr = x => (Array.isArray(x) ? x : x ? [x] : []);
  const F = arr(f), M = arr(m), NP = WM_N * WM_N;
  if (!F.length || !F[0].hourly || !Array.isArray(F[0].hourly.time)) return null;
  const tm = F[0].hourly.time.map(s => Date.parse(String(s).slice(0, 16) + ':00Z'));
  const from = Math.floor(nowMs() / 3600e3) * 3600e3;
  let i0 = tm.findIndex(x => x >= from); if (i0 < 0) return null;
  const n = Math.min(WM_HRS, tm.length - i0); if (n < 6) return null;
  const num = v => (typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : null);
  const ws = [], wd = [], gu = [], wv = [], cs = [], cd = [];
  // the current comes in km/h, heading toward a direction
  const kmh = v => (typeof v === 'number' && isFinite(v) ? Math.round(v / 3.6 * 100) / 100 : null);
  for (let k = 0; k < NP; k++) {
    const fh = (F[k] || F[0]).hourly || {}, mh = ((M[k] || (M.length === 1 ? M[0] : null)) || {}).hourly || {};
    for (let h = 0; h < n; h++) {
      ws.push(num((fh.wind_speed_10m || [])[i0 + h])); wd.push(num((fh.wind_direction_10m || [])[i0 + h])); gu.push(num((fh.wind_gusts_10m || [])[i0 + h]));
      wv.push(num((mh.wave_height || [])[i0 + h]));
      cs.push(kmh((mh.ocean_current_velocity || [])[i0 + h])); cd.push(num((mh.ocean_current_direction || [])[i0 + h]));
    }
  }
  return { key: g.key, la: g.la, lo: g.lo, lat0: g.lat0, lon0: g.lon0, t0: tm[i0], n, ws, wd, gu, wv, cs, cd, flow: cs.some(v => v != null) };
}
// one value at a lattice point and hour
const wmAt = (d, arr, k, h) => d[arr][k * d.n + h];
// the wind (east, north in m/s), the gust and the waves anywhere in the lattice at any moment (hours may be fractional)
function wmSample(d, lat, lon, hf) {
  const fx = clamp((lon - d.lon0) / WM_DLO, 0, WM_N - 1), fy = clamp((d.lat0 - lat) / WM_DLA, 0, WM_N - 1);
  const x0 = Math.min(WM_N - 2, Math.floor(fx)), y0 = Math.min(WM_N - 2, Math.floor(fy)), ax = fx - x0, ay = fy - y0;
  const h0 = clamp(Math.floor(hf), 0, d.n - 1), h1 = Math.min(d.n - 1, h0 + 1), at = clamp(hf - h0, 0, 1);
  let u = 0, v = 0, g = 0, wvs = 0, wvw = 0, sw = 0, cu = 0, cv = 0, cw = 0;
  for (const [i, j, w] of [[x0, y0, (1 - ax) * (1 - ay)], [x0 + 1, y0, ax * (1 - ay)], [x0, y0 + 1, (1 - ax) * ay], [x0 + 1, y0 + 1, ax * ay]]) {
    const k = j * WM_N + i;
    for (const [hh, tw] of [[h0, 1 - at], [h1, at]]) {
      const s = wmAt(d, 'ws', k, hh), dir = wmAt(d, 'wd', k, hh), ww = w * tw; if (!ww) continue;
      if (s != null && dir != null) { const r = dir * Math.PI / 180; u += -s * Math.sin(r) * ww; v += -s * Math.cos(r) * ww; sw += ww; }
      const gg = wmAt(d, 'gu', k, hh); if (gg != null) g += gg * ww;
      const h = wmAt(d, 'wv', k, hh); if (h != null) { wvs += h * ww; wvw += ww; }
      if (d.cs) { const fs = wmAt(d, 'cs', k, hh), fd = wmAt(d, 'cd', k, hh); if (fs != null && fd != null) { const r = fd * Math.PI / 180; cu += fs * Math.sin(r) * ww; cv += fs * Math.cos(r) * ww; cw += ww; } }
    }
  }
  if (sw) { u /= sw; v /= sw; g /= sw; }
  const speed = Math.hypot(u, v);
  let flow = null; if (cw > .35) { cu /= cw; cv /= cw; const fsp = Math.hypot(cu, cv); flow = { u: cu, v: cv, speed: fsp, dir: fsp ? (Math.atan2(cu, cv) * 180 / Math.PI + 360) % 360 : null }; }
  return { flow, u, v, speed, dir: speed ? (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360 : null, gust: sw ? Math.max(g, speed) : null, wave: wvw > .35 ? wvs / wvw : null };
}
// how the hour looks for fishing, as the weather card says it
function wmGo(s) { return wxGo({ wind: s.speed, gust: s.gust, wave: s.wave }); }
const wmMs = h => WM.d.t0 + h * 3600e3;
function wmDayWord(ms) {
  const a = new Date(nowMs()), b = new Date(ms), d0 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()), d1 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()), k = Math.round((d1 - d0) / 864e5);
  return k === 0 ? t('wm_d0') : k === 1 ? t('wm_d1') : k === 2 ? t('wm_d2') : fmtDate(ms, { month: 'short', day: 'numeric' });
}
const wmHour = ms => { try { return new Date(ms).toLocaleTimeString(locale(), { hour: 'numeric' }); } catch (e) { return new Date(ms).getHours() + ':00'; } };
const wmWhen = ms => wmDayWord(ms) + ' ' + wmHour(ms);
const wmDay = (d, h) => LMAP.sunAlt(d.lo, d.la, wmMs(h)) > -4;
// the calm daylight stretch: daylight, wind under 6 m/s, gusts under 10, waves under 1 m — the longest (2 hours or more)
function wmCalm(d) {
  let best = null, run = null;
  for (let h = 0; h <= d.n; h++) {
    const s = h < d.n ? wmSample(d, d.la, d.lo, h) : null;
    const ok = s && wmDay(d, h) && s.speed < 6 && (s.gust == null || s.gust < 10) && (s.wave == null || s.wave < 1);
    if (ok) { if (!run) run = { a: h, b: h, w: 0 }; run.b = h; run.w += s.speed; }
    else if (run) { const L = run.b - run.a + 1; if (L >= 2 && (!best || L > best.b - best.a + 1 || (L === best.b - best.a + 1 && run.w / L < best.w / L))) best = run; run = null; }
  }
  return best;
}

// the best moving water: daylight, the current just right (0.1–0.8 m/s), the wind not dangerous — the longest stretch
function wmBestFlow(d) {
  let best = null, run = null;
  for (let h = 0; h <= d.n; h++) {
    const s = h < d.n ? wmSample(d, d.la, d.lo, h) : null;
    const ok = s && s.flow && wmDay(d, h) && wmFlowGo(s.flow.speed) === 'good' && wmGo(s) !== 'bad';
    if (ok) { if (!run) run = { a: h, b: h, w: 0 }; run.b = h; run.w += s.flow.speed; }
    else if (run) { const L = run.b - run.a + 1; if (L >= 2 && (!best || L > best.b - best.a + 1)) best = run; run = null; }
  }
  return best;
}

/* --- the screen --- */
function wmPlaces() { return (typeof wxPlaces === 'function' ? wxPlaces() : []).slice(0, 6); }
function wmOpen(at) {
  if (WM.el) return;
  if (typeof wxOn !== 'function' || !wxOn()) { toast(t('lv_web_only'), 'warn'); return; }
  const places = wmPlaces(); if (!places.length) return;
  WM.place = places.find(x => x.id === at) || places.find(x => x.id === lsGet('wxAt', 'home')) || places[0];
  const el = document.createElement('div'); el.className = 'wnd'; el.id = 'wm';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('wm_title'));
  el.innerHTML = `<div class="wnd-map" id="wnd-map"></div><canvas class="wnd-cv wnd-wv" aria-hidden="true"></canvas><canvas class="wnd-cv wnd-fl" aria-hidden="true"></canvas><div class="wnd-shade" aria-hidden="true"></div>
    <header class="wnd-top"><div class="wnd-ttl"><p class="wnd-eye">${icon('wind')}${t('wm_eye')}</p><h2>${t(WM.mode === 'flow' ? 'wm_title_flow' : 'wm_title')}</h2></div>
      <button class="wnd-x" data-wmclose aria-label="${esc(t('close'))}">${icon('x')}</button>
      <div class="wnd-modes" role="group" aria-label="${esc(t('wm_mode'))}"><button data-wmmode="wind" aria-pressed="${WM.mode === 'wind'}">${icon('wind')}${t('wm_m_wind')}</button><button data-wmmode="flow" aria-pressed="${WM.mode === 'flow'}">${icon('wave')}${t('wm_m_flow')}</button></div>
      ${places.length > 1 ? `<div class="wnd-places" role="group" aria-label="${esc(t('wx_where'))}">${places.map(p => `<button class="chip chip-tab" data-wmat="${esc(p.id)}" aria-pressed="${p.id === WM.place.id}">${esc(p.name)}</button>`).join('')}</div>` : ''}
    </header>
    <aside class="wnd-read" aria-live="polite"></aside>
    <div class="wnd-msg" hidden></div>
    <footer class="wnd-bar">
      <div class="wnd-now"><b class="num" id="wnd-when">—</b><button class="wnd-calm" data-wmcalm hidden></button></div>
      <div class="wnd-tl" aria-hidden="true"></div>
      <div class="wnd-ctl"><button class="wnd-play" data-wmplay aria-label="${esc(t('wm_play'))}">${icon('play')}</button>
        <input type="range" id="wnd-range" min="0" max="47" value="0" step="1" aria-label="${esc(t('wm_scrub'))}">
        <button class="wnd-nowb" data-wmnow>${t('wm_now')}</button></div>
      <div class="wnd-lg">${wmLegend()}</div>
      <p class="wnd-src">${t('wm_priv')} · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a></p>
    </footer>`;
  document.body.appendChild(el); document.body.classList.add('has-modal'); WM.el = el;
  WM.cv = $('.wnd-fl', el); WM.wv = $('.wnd-wv', el);
  el.addEventListener('click', e => {
    const tg = e.target;
    if (tg.closest('[data-wmclose]')) { wmClose(); return; }
    const md = tg.closest('[data-wmmode]'); if (md) { wmMode(md.dataset.wmmode); return; }
    if (tg.closest('[data-wmplay]')) { wmToggle(); return; }
    if (tg.closest('[data-wmnow]')) { wmToggle(false); wmSet(0); return; }
    if (tg.closest('[data-wmretry]')) { wmLoad(); return; }
    const c = tg.closest('[data-wmcalm]'); if (c && c.dataset.h) { wmToggle(false); wmSet(+c.dataset.h); return; }
    const a = tg.closest('[data-wmat]'); if (a) { const p = wmPlaces().find(x => x.id === a.dataset.wmat); if (p && p.id !== WM.place.id) { WM.place = p; $$('[data-wmat]', el).forEach(b => b.setAttribute('aria-pressed', String(b === a))); wmLoad(); } return; }
    const b = tg.closest('[data-wmbar]'); if (b) { wmToggle(false); wmSet(+b.dataset.wmbar); }
  });
  const rg = $('#wnd-range', el);
  rg.addEventListener('input', () => { wmToggle(false); wmSet(+rg.value); });
  WM.key = e => {
    if (!WM.el) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); wmClose(); }
    else if (e.key === ' ' && !e.target.closest('button,input,a')) { e.preventDefault(); wmToggle(); }
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target !== rg) { e.preventDefault(); wmToggle(false); wmSet(Math.round(WM.h) + (e.key === 'ArrowRight' ? 1 : -1)); }
  };
  document.addEventListener('keydown', WM.key, true); // first, so Escape closes only the map (not a planner under it)
  WM.rs = () => wmSize(); window.addEventListener('resize', WM.rs);
  setTimeout(() => { const b = $('.wnd-x', el); if (b) b.focus(); }, 50);
  const box = $('#wnd-map', el);
  const build = () => {
    if (!WM.el) return;
    const L = window.L; box.innerHTML = '';
    const map = L.map(box, { zoomControl: false, attributionControl: false, minZoom: 5, maxZoom: 10, zoomSnap: .25, fadeAnimation: false });
    map.setView([WM.place.lat, WM.place.lon], 7.25);
    try { const LY = MAPX.makeLayers(L); new LY.Sat({ night: true }).addTo(map); new LY.Vec({ toggles: () => ({ night: true, coast: true, fresh: true, bathy: true }) }).addTo(map); } catch (e) { console.warn(e); }
    WM.map = map;
    map.on('movestart zoomstart', () => { WM.moving = true; wmClear(); });
    map.on('moveend zoomend', () => { WM.moving = false; WM.dirty = true; wmClear(); WM.parts = []; });
    map.on('click', e => wmProbe(e.latlng.lat, e.latlng.lng, true));
    wmSize(); wmLoad();
    setTimeout(() => { map.invalidateSize(); wmSize(); }, 60);
  };
  if (window.L && window.L.map) build(); else mapWait(box, build);
}
function wmLegend() {
  return (WM.mode === 'flow' ? `<span class="wnd-lg-k">${t('wm_lg_flow')}</span><i class="wnd-lg-c"></i><span class="num">0 · .15 · .45 · .85+</span>`
    : `<span class="wnd-lg-k">${t('wm_lg_wind')}</span><i class="wnd-lg-w"></i><span class="num">0 · 4 · 8 · 12+</span>`) + `<span class="wnd-lg-k">${t('wm_lg_wave')}</span><i class="wnd-lg-v"></i><span class="num">0 · 1 · 2 · 3+</span>`;
}
// 바람 ↔ 물흐름: the streaks, the hour bars, the best-time button and the readout all switch
function wmMode(m) {
  m = m === 'flow' ? 'flow' : 'wind'; if (!WM.el || m === WM.mode) return;
  WM.mode = m; lsSet('wmMode', m); WM.parts = []; WM.dirty = true; wmClear();
  $$('[data-wmmode]', WM.el).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.wmmode === m)));
  WM.el.dataset.mode = m;
  const lg = $('.wnd-lg', WM.el); if (lg) lg.innerHTML = wmLegend();
  $('.wnd-ttl h2', WM.el).textContent = t(m === 'flow' ? 'wm_title_flow' : 'wm_title');
  if (WM.d) { wmTimeline(); wmSet(WM.h); wmReadout(); }
  if (typeof LVS !== 'undefined') { LVS.noise(.35, .05, m === 'flow' ? 500 : 1400); LVS.buzz(8); }
}
function wmClose() {
  if (!WM.el) return;
  cancelAnimationFrame(WM.raf); WM.raf = 0;
  document.removeEventListener('keydown', WM.key, true); window.removeEventListener('resize', WM.rs);
  try { if (WM.map) WM.map.remove(); } catch (e) { }
  WM.el.remove(); WM.el = null; WM.map = null; WM.d = null; WM.play = false; WM.parts = []; WM.pin = null; WM.probe = null;
  if (!$('.modal-wrap.in') && !$('.rc') && !$('.jn')) document.body.classList.remove('has-modal');
}
function wmSize() {
  if (!WM.el) return;
  const r = WM.el.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const c of [WM.cv, WM.wv]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
  WM.w = r.width; WM.hh = r.height; WM.dirty = true; WM.parts = [];
}
function wmMsg(kind) {
  const m = $('.wnd-msg', WM.el); if (!m) return;
  m.hidden = !kind;
  m.innerHTML = kind === 'load' ? `<span class="pl-spin"></span>${t('wm_loading')}` : kind === 'fail' ? `<p>${icon('warn')}${t('wm_fail')}</p><button class="btn btn-light" data-wmretry>${icon('refresh')}${t('wm_retry')}</button>` : '';
}
function wmLoad() {
  if (!WM.el) return;
  const p = WM.place, n = ++WM.load;
  WM.d = null; wmClear(); wmMsg('load'); $('.wnd-read', WM.el).innerHTML = '';
  if (WM.map) { WM.map.setMaxBounds(null); WM.map.setMinZoom(5); WM.map.setView([p.lat, p.lon], 7.25, { animate: false }); }
  wmFetch(p).then(d => {
    if (!WM.el || n !== WM.load) return;
    if (!d) { wmMsg('fail'); return; }
    WM.d = d; wmMsg('');
    if (WM.map) { const L = window.L, bb = L.latLngBounds([d.lat0, d.lon0], [d.lat0 - (WM_N - 1) * WM_DLA, d.lon0 + (WM_N - 1) * WM_DLO]); WM.map.fitBounds(bb, { animate: false }); WM.map.setMaxBounds(bb.pad(.6)); WM.map.setMinZoom(Math.max(5, WM.map.getZoom() - 1)); }
    const rg = $('#wnd-range', WM.el); rg.max = d.n - 1;
    WM.calm = wmCalm(d); WM.bestFlow = d.flow ? wmBestFlow(d) : null; WM.el.dataset.mode = WM.mode;
    wmTimeline(); wmSet(0);
    WM.probe = null; wmProbe(p.lat, p.lon, false);
    if (!WM.raf) { WM.last = performance.now(); WM.raf = requestAnimationFrame(wmTick); }
  });
}
// the strip of hours: a bar each, as tall as the wind at the place, coloured by how it looks; nights darker
function wmTimeline() {
  const d = WM.d, el = $('.wnd-tl', WM.el); if (!d || !el) return;
  let html = '', prevDay = null;
  for (let h = 0; h < d.n; h++) {
    const s = wmSample(d, d.la, d.lo, h), fl = WM.mode === 'flow', go = fl ? wmFlowGo(s.flow && s.flow.speed) : wmGo(s), day = new Date(wmMs(h)).getDate();
    const best = fl ? WM.bestFlow : WM.calm, calm = best && h >= best.a && h <= best.b;
    const hh = fl ? (s.flow ? clamp(s.flow.speed / 1.1, .08, 1) : .04) : clamp(s.speed / 14, .08, 1);
    html += `<i class="wnd-b go-${go}${wmDay(d, h) ? '' : ' nt'}${calm ? ' cm' : ''}${prevDay != null && day !== prevDay ? ' nd' : ''}" style="--h:${Math.round(hh * 100)}%" data-wmbar="${h}"></i>`;
    prevDay = day;
  }
  el.innerHTML = html + '<b class="wnd-cur"></b>';
  el.style.setProperty('--n', d.n);
  el.setAttribute('aria-hidden', 'true');
  const c = $('[data-wmcalm]', WM.el);
  c.hidden = false;
  const fl = WM.mode === 'flow', best = fl ? WM.bestFlow : WM.calm;
  if (best) { c.dataset.h = best.a; c.innerHTML = `${icon(fl ? 'wave' : 'sun')}<span>${t(fl ? 'wm_flow_best' : 'wm_calm')}</span><b>${esc(wmDayWord(wmMs(best.a)))} ${esc(wmHour(wmMs(best.a)))}~${esc(wmHour(wmMs(best.b + 1)))}</b>`; c.disabled = false; }
  else { delete c.dataset.h; c.innerHTML = `${icon('warn')}<span>${t(fl ? (d.flow ? 'wm_flow_none' : 'wm_noflow') : 'wm_calm_none')}</span>`; c.disabled = true; }
}
function wmSet(h, fromPlay) {
  const d = WM.d; if (!d || !WM.el) return;
  h = fromPlay ? h : clamp(Math.round(h), 0, d.n - 1); WM.h = h; WM.dirty = true;
  const hi = Math.round(h), rg = $('#wnd-range', WM.el); if (+rg.value !== Math.floor(h)) rg.value = Math.floor(h);
  rg.setAttribute('aria-valuetext', wmWhen(wmMs(hi)));
  $('#wnd-when', WM.el).innerHTML = `${esc(wmWhen(wmMs(Math.floor(h))))}${Math.floor(h) === 0 ? ` <span class="wnd-tag">${t('wm_now')}</span>` : ''}`;
  const cur = $('.wnd-cur', WM.el); if (cur) cur.style.left = `calc(${(h + .5) / d.n * 100}% - 1px)`;
  if (!fromPlay || Math.floor(h) !== WM._lastH) { WM._lastH = Math.floor(h); wmReadout(); }
  wmWaves();
}
function wmToggle(on) {
  if (!WM.d) return;
  WM.play = on == null ? !WM.play : !!on;
  if (WM.play && WM.h >= WM.d.n - 1.01) WM.h = 0;
  const b = $('[data-wmplay]', WM.el); if (b) { b.innerHTML = icon(WM.play ? 'pause' : 'play'); b.setAttribute('aria-label', t(WM.play ? 'wm_pause' : 'wm_play')); b.setAttribute('aria-pressed', String(WM.play)); }
  if (WM.play && typeof LVS !== 'undefined') { LVS.noise(.5, .04, 700); LVS.buzz(8); }
}
// what the wind and waves are at the picked point
function wmProbe(lat, lon, tapped) {
  if (!WM.d || !WM.map) return;
  WM.probe = { lat, lon, tapped };
  const L = window.L;
  if (!WM.pin) WM.pin = L.marker([lat, lon], { icon: L.divIcon({ className: 'wnd-pinw', html: '<span class="wnd-pin"><i></i></span>', iconSize: [30, 30], iconAnchor: [15, 15] }), interactive: false, keyboard: false }).addTo(WM.map);
  else WM.pin.setLatLng([lat, lon]);
  wmReadout();
  if (tapped && typeof LVS !== 'undefined') { LVS.play('nib'); LVS.buzz(6); }
}
function wmReadout() {
  const d = WM.d, el = WM.el && $('.wnd-read', WM.el); if (!d || !el || !WM.probe) return;
  const h = Math.floor(WM.h), s = wmSample(d, WM.probe.lat, WM.probe.lon, h), go = wmGo(s);
  if (WM.mode === 'flow') { el.innerHTML = wmFlowRead(s, go); return; }
  const fw = fsWind({ wind: s.speed, gust: s.gust, wdir: s.dir }), fv = s.wave != null ? fsWave({ wave: s.wave }) : null;
  const where = WM.probe.tapped ? t('wm_here') : WM.place.name;
  el.innerHTML = `<div class="wnd-r-h"><span>${icon('pin')}${esc(where)}</span><span class="wnd-go go-${go}">${t('wm_go_' + go)}</span></div>
    <div class="wnd-r-b"><span class="wnd-arrow" style="--r:${(s.dir ?? 0) + 180}deg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5 19 19 12 14.6 5 19Z"/></svg></span>
      <div><b class="num">${wxF1(s.speed)}</b><small>m/s</small><p>${esc(fw ? fw.word : '—')} · ${esc(windDir(s.dir))}${s.gust != null && s.gust - s.speed >= 2 ? ` · ${esc(t('wx_gust', { v: wxF1(s.gust) }))}` : ''}</p></div>
      <div class="wnd-r-v">${icon('wave')}${fv ? `<b class="num">${wxF1(s.wave)}</b><small>m</small><p>${esc(fv.word)}</p>` : `<p class="muted">${t('wm_nowave')}</p>`}</div></div>
    ${WM.probe.tapped ? '' : `<p class="wnd-r-tip">${t('wm_tap')}</p>`}`;
}
// the current at the picked point: speed, where it goes, what it means for fishing (and the wind, short)
function wmFlowRead(s, go) {
  const where = WM.probe.tapped ? t('wm_here') : WM.place.name, f = s.flow, fg = wmFlowGo(f && f.speed);
  const dirW = f && f.dir != null ? t('wm_cd_' + ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'][Math.round(((f.dir % 360) + 360) % 360 / 45) % 8]) : '—';
  return `<div class="wnd-r-h"><span>${icon('pin')}${esc(where)}</span><span class="wnd-go go-${fg === 'slow' ? 'care' : fg === 'none' ? 'care' : fg}">${t('wm_fl_' + fg)}</span></div>
    ${f ? `<div class="wnd-r-b"><span class="wnd-arrow fl" style="--r:${f.dir ?? 0}deg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5 19 19 12 14.6 5 19Z"/></svg></span>
      <div><b class="num">${f.speed.toFixed(2)}</b><small>m/s</small><p>${esc(t('wm_fl_to', { d: dirW }))} · <span class="num">${fmtN(f.speed * 1.944, 1)}</span> kn</p></div>
      <div class="wnd-r-v">${icon('wind')}<b class="num">${wxF1(s.speed)}</b><small>m/s</small><p>${esc(t('wm_go_' + go))}</p></div></div>
      <p class="wnd-r-tip">${t('wm_fl_tip_' + fg)}</p>` : `<p class="muted">${t('wm_noflow')}</p>`}
    ${WM.probe.tapped ? '' : `<p class="wnd-r-tip">${t('wm_tap_flow')}</p>`}`;
}
// the waves: the lattice coloured by height at this hour, smoothed and stretched over the map
function wmWaves() {
  const d = WM.d, c = WM.wv, map = WM.map; if (!d || !c || !map) return;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, WM.w, WM.hh);
  if (WM.moving) return;
  const R = 4, n = (WM_N - 1) * R + 1, off = WM._off || (WM._off = document.createElement('canvas')); off.width = n; off.height = n;
  const oc = off.getContext('2d'), im = oc.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const lat = d.lat0 - y / R * WM_DLA, lon = d.lon0 + x / R * WM_DLO, s = wmSample(d, lat, lon, WM.h), col = wmVCol(s.wave), o = (y * n + x) * 4;
    const edge = clamp(Math.min(x, y, n - 1 - x, n - 1 - y) / (R * 1.2), 0, 1); // soft edges, no hard box
    im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = Math.round(col[3] * 255 * edge * edge * (3 - 2 * edge));
  }
  oc.putImageData(im, 0, 0);
  const a = map.latLngToContainerPoint([d.lat0 + WM_DLA / 2, d.lon0 - WM_DLO / 2]), b = map.latLngToContainerPoint([d.lat0 - (WM_N - .5) * WM_DLA, d.lon0 + (WM_N - .5) * WM_DLO]);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, a.x, a.y, b.x - a.x, b.y - a.y);
}
function wmClear() { for (const c of [WM.cv, WM.wv]) if (c) c.getContext('2d').clearRect(0, 0, WM.w || 9999, WM.hh || 9999); }
// the wind on the screen: a coarse grid of (east, north) m/s, worked out again when the map or the hour moves
function wmField() {
  const d = WM.d, map = WM.map, S2 = 14, cols = Math.ceil(WM.w / S2) + 1, rows = Math.ceil(WM.hh / S2) + 1;
  const u = new Float32Array(cols * rows), v = new Float32Array(cols * rows), sp = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const ll = map.containerPointToLatLng([i * S2, j * S2]), s = wmSample(d, ll.lat, ll.lng, WM.h), k = j * cols + i;
    if (WM.mode === 'flow') { const f = s.flow; u[k] = f ? f.u : 0; v[k] = f ? f.v : 0; sp[k] = f ? f.speed : 0; }
    else { u[k] = s.u; v[k] = s.v; sp[k] = s.speed; }
  }
  const a = map.latLngToContainerPoint([d.lat0, d.lon0]), b = map.latLngToContainerPoint([d.lat0 - (WM_N - 1) * WM_DLA, d.lon0 + (WM_N - 1) * WM_DLO]);
  const box = { x0: Math.max(0, a.x), y0: Math.max(0, a.y), x1: Math.min(WM.w, b.x), y1: Math.min(WM.hh, b.y) };
  WM.fld = { S2, cols, rows, u, v, sp, box }; WM.dirty = false;
}
function wmTick(now) {
  if (!WM.el) { WM.raf = 0; return; }
  WM.raf = requestAnimationFrame(wmTick);
  const raw = Math.max(0, (now - WM.last) / 1000), dt = Math.min(.05, raw); WM.last = now;
  const d = WM.d; if (!d || !WM.map || WM.moving || !WM.w) return;
  if (WM.play) { let h = WM.h + Math.min(.25, raw) * 1.6; if (h >= d.n - 1) { h = d.n - 1; wmToggle(false); } wmSet(h, true); }
  if (WM.dirty || !WM.fld) { wmField(); if (wmCalmMotion()) wmArrows(); }
  if (wmCalmMotion()) return;
  const F = WM.fld, c = WM.cv.getContext('2d'), W = WM.w, H = WM.hh, B = F.box, bw = B.x1 - B.x0, bh = B.y1 - B.y0;
  if (bw < 20 || bh < 20) { c.clearRect(0, 0, W, H); return; }
  // streaks only where the lattice has wind (about one for every 900 px²)
  const want = Math.round(clamp(bw * bh / 900, 250, 1800)), spawn = p => { p.x = B.x0 + Math.random() * bw; p.y = B.y0 + Math.random() * bh; p.a = 0; return p; };
  while (WM.parts.length < want) { const p = spawn({ m: 40 + Math.random() * 60 | 0 }); p.a = Math.random() * 60 | 0; WM.parts.push(p); }
  if (WM.parts.length > want) WM.parts.length = want;
  // the old streaks fade
  c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = 'rgba(0,0,0,.93)'; c.fillRect(0, 0, W, H); c.restore();
  const PAL = wmPal(), fl = WM.mode === 'flow', K = dt * (fl ? 150 : 17); // wind: 17 px a second for each m/s; the current, far slower, 150
  const buckets = PAL.map(() => []);
  for (const p of WM.parts) {
    const i = Math.round(p.x / F.S2), j = Math.round(p.y / F.S2);
    if (p.x < B.x0 || p.y < B.y0 || p.x > B.x1 || p.y > B.y1 || i >= F.cols || j >= F.rows || ++p.a > p.m) { spawn(p); continue; }
    const k = j * F.cols + i; if (fl && !F.sp[k]) { spawn(p); continue; } // no current on land
    const x1 = p.x + F.u[k] * K, y1 = p.y - F.v[k] * K;
    let b = 0; for (let q = PAL.length - 1; q >= 0; q--) if (F.sp[k] >= PAL[q][0]) { b = q; break; }
    buckets[b].push(p.x, p.y, x1, y1); p.x = x1; p.y = y1;
  }
  c.lineWidth = fl ? 1.8 : 1.2; c.lineCap = 'round';
  buckets.forEach((seg, b) => {
    if (!seg.length) return; c.beginPath();
    for (let q = 0; q < seg.length; q += 4) { c.moveTo(seg[q], seg[q + 1]); c.lineTo(seg[q + 2], seg[q + 3]); }
    c.strokeStyle = PAL[b][1]; c.globalAlpha = .85; c.stroke();
  });
  c.globalAlpha = 1;
}
// moving less: still arrows instead of streaks
function wmArrows() {
  const F = WM.fld, c = WM.cv.getContext('2d'); c.clearRect(0, 0, WM.w, WM.hh);
  const step = Math.round(56 / F.S2);
  for (let j = 1; j < F.rows; j += step) for (let i = 1; i < F.cols; i += step) {
    const k = j * F.cols + i, s = F.sp[k]; if (!s) continue;
    const x = i * F.S2, y = j * F.S2, L = 8 + Math.min(14, s * (WM.mode === 'flow' ? 16 : 1.4)), ux = F.u[k] / s, uy = -F.v[k] / s;
    c.beginPath(); c.moveTo(x - ux * L / 2, y - uy * L / 2); c.lineTo(x + ux * L / 2, y + uy * L / 2);
    c.lineTo(x + ux * L / 2 - (ux * 5 - uy * 4), y + uy * L / 2 - (uy * 5 + ux * 4)); c.moveTo(x + ux * L / 2, y + uy * L / 2); c.lineTo(x + ux * L / 2 - (ux * 5 + uy * 4), y + uy * L / 2 - (uy * 5 - ux * 4));
    c.strokeStyle = wmCol(s); c.lineWidth = 2; c.stroke();
  }
}
// the button on the home weather card and in the planner
function wmPeekHTML() {
  if (typeof wxOn !== 'function' || !wxOn()) return '';
  return `<button class="pl-peek wnd-peek" data-wmopen>${icon('wind')}<span>${t('wm_peek')}</span>${icon('chev')}</button>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-wmopen]'); if (b) { e.preventDefault(); wmOpen(b.dataset.wmopen || (b.closest('#wx-card') && b.closest('#wx-card').dataset.at) || null); } });
