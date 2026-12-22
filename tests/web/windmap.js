// 바람·파도 지도 and 순풍 캐스팅: the button on the home weather card and in the planner, the map overlay (a 7×7 lattice
// asked in one go, snapped to 0.25° — never the exact spot), 48 hour bars coloured by how the hour looks, the calm
// daylight stretch, the readout (wind, gust, direction, waves, "stay ashore"), tapping the map, play, keys, Escape,
// streaks drawn on the canvas (arrows when moving less), kept for an hour, a failed weather, the phone, English;
// and the tailwind cast (further downwind, shorter upwind, nothing in a calm or with an old reading).
// Run with a fresh fake server up (node web/server.js). Screenshots land in tests/out/windmap/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/windmap/'; fs.mkdirSync(OUT, { recursive: true });
const SRV = 'http://127.0.0.1:8768', BASE = SRV + '/index.html';
const WN = (fs.readFileSync(__dirname + '/../../index.html', 'utf8').match(/WHATS_NEW = '([^']+)'/) || [])[1] || '';
const logs = [], fails = []; const ok = (c, m) => { logs.push((c ? '✓ ' : '✗ ') + m); if (!c) fails.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 6000, step = 80) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); } catch (e) { v = null; } if (v) return v; await sleep(step); } return v; }
// 72 hours from 00:00 UTC today. From the current hour: 9 stormy hours (13 m/s from the west), then 31 calm ones
// (3 m/s from the north-west), then windy again. Waves 0.6 m (2.8 m in the storm); the first column is "land" (no waves).
const T0 = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
const H_NOW = Math.floor((Date.now() - T0) / 3600e3);
const TIMES = [...Array(72)].map((_, i) => new Date(T0 + i * 3600e3).toISOString().slice(0, 16));
const rel = i => i - H_NOW;
const WS = i => (rel(i) < 9 ? 13 : rel(i) <= 39 ? 3 : 9), WD = i => (rel(i) < 9 ? 270 : 315), GU = i => (rel(i) < 9 ? 19 : rel(i) <= 39 ? 5 : 13), WV = i => (rel(i) < 9 ? 2.8 : .6);
// the middle point (row 3, column 3) gets exactly these; around it the wind grows eastward and turns a little by row
const one = (lat, lon, k) => { const col = k % 7, row = Math.floor(k / 7), f = 1 + (col - 3) * .08; return { latitude: lat, longitude: lon, utc_offset_seconds: 0, hourly: { time: TIMES, wind_speed_10m: TIMES.map((_, i) => +(WS(i) * f).toFixed(1)), wind_direction_10m: TIMES.map((_, i) => WD(i) + (row - 3) * 9), wind_gusts_10m: TIMES.map((_, i) => +(GU(i) * f).toFixed(1)) } }; };
// the current (km/h, heading toward): 4.5 (1.25 m/s, too strong) in the storm, 1.44 (0.4 m/s, just right) in the calm, 0.18 (0.05 m/s, still) after; flowing north-east
const CS = i => (rel(i) < 9 ? 4.5 : rel(i) <= 39 ? 1.44 : .18);
const oneM = (lat, lon, k) => ({ latitude: lat, longitude: lon, utc_offset_seconds: 0, hourly: { time: TIMES, wave_height: TIMES.map((_, i) => (k % 7 === 0 ? null : +(WV(i) * (1 + (k % 7 - 3) * .12)).toFixed(2))),
  ocean_current_velocity: TIMES.map((_, i) => (k % 7 === 0 ? null : CS(i))), ocean_current_direction: TIMES.map(() => (k % 7 === 0 ? null : 45)) } });
// the weather card's own single-place ask
const CARD = { utc_offset_seconds: 32400, current: { temperature_2m: 9, weather_code: 2, wind_speed_10m: 4, wind_direction_10m: 300, wind_gusts_10m: 7 }, hourly: { time: [], precipitation_probability: [] }, daily: { sunrise: ['2026-12-01T07:20'], sunset: ['2026-12-01T17:15'] } };
const CARDM = { current: { wave_height: .7, sea_surface_temperature: 15 } };
(async () => {
  const b = await chromium.launch();
  const asked = []; let wxOk = true;
  try {
    const mk = async (name, opts = {}) => {
      const touch = !!opts.isMobile;
      const ctx = await b.newContext(Object.assign({ viewport: { width: 1360, height: 900 }, locale: 'ko-KR' }, opts));
      if (touch) await ctx.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /hover: hover|pointer: fine/.test(q) ? { matches: false, media: q, onchange: null, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { }, dispatchEvent() { return false; } } : mm(q); });
      await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); } catch (e) { } }, WN);
      await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
      await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      const answer = (r, marine) => {
        const u = new URL(r.request().url()); asked.push(u.href);
        const la = (u.searchParams.get('latitude') || '').split(','), lo = (u.searchParams.get('longitude') || '').split(',');
        if (la.length < 2) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(marine ? CARDM : CARD) });
        if (!wxOk) return r.abort();
        const body = la.map((x, k) => (marine ? oneM(+x, +lo[k], k) : one(+x, +lo[k], k)));
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
      };
      await ctx.route('https://api.open-meteo.com/**', r => answer(r, false));
      await ctx.route('https://marine-api.open-meteo.com/**', r => answer(r, true));
      await ctx.route('https://tnvzckfssjocgtmlxkii.supabase.co/functions/v1/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
      const p = await ctx.newPage();
      p.on('pageerror', e => { logs.push(name + ' PAGEERROR: ' + e.message); fails.push(name + ' pageerror ' + e.message); });
      await p.goto(BASE + '#home'); await p.waitForTimeout(1400);
      return p;
    };
    const go = async (p, h, w = 900) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(w); };
    const onboard = async (p, nick) => { await go(p, 'home'); await p.click('[data-act="onboard"]:visible'); await p.waitForTimeout(400); await p.fill('#pf-nick', nick); await p.selectOption('#pf-home', 'KS'); if (await p.$('#onb-noid')) await p.click('#onb-noid'); else await p.click('#onb-go'); await p.waitForTimeout(1500); };
    const shot = (p, n) => p.screenshot({ path: OUT + n + '.png' });
    const inked = p => p.evaluate(() => { const c = document.querySelector('.wnd-fl'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 20) n++; return n; });

    const A = await mk('A'); await onboard(A, '바람왕');
    await A.evaluate(() => { S.points.set('pt1', { id: 'pt1', name: '오륙도 방파제', lat: 35.0987, lon: 129.1234, kind: 'breakwater', _owner: S.uid, upd: Date.now() }); });
    await go(A, 'home', 1800);
    ok(await until(() => A.$eval('#wx-card .wnd-peek', n => /바람·파도 지도/.test(n.textContent))), 'home: the weather card has the wind map button');
    await A.click('#wx-card .wnd-peek');
    ok(await until(() => A.$('.wnd')), 'the wind map opens over the page');
    ok(await until(() => A.$$eval('.wnd-tl .wnd-b', ns => ns.length === 48), 8000), 'the timeline: 48 hour bars');
    // what was asked: one multi-place ask each, a 7×7 lattice on 0.25° steps, nothing finer
    const multi = asked.filter(u => /latitude=[^&]*,/.test(u));
    const latsOk = multi.length >= 2 && multi.every(u => { const q = new URL(u).searchParams; const la = q.get('latitude').split(','), lo = q.get('longitude').split(','); return la.length === 49 && lo.length === 49 && [...la, ...lo].every(x => Math.abs(+x * 4 - Math.round(+x * 4)) < 1e-6 && !/\.\d{3}/.test(x)); });
    ok(latsOk, 'asked once for wind and once for waves: 49 points, all on 0.25° steps (no exact spot) ' + multi.length);
    ok(multi.some(u => /marine-api/.test(u) && /wave_height/.test(u)) && multi.some(u => /wind_direction_10m/.test(u)), 'the wind (with direction) and the waves');
    const bars = await A.$$eval('.wnd-tl .wnd-b', ns => ns.map(n => n.className));
    ok(bars.slice(0, 9).every(c => /go-bad/.test(c)) && bars.slice(9, 40).every(c => /go-good/.test(c)) && bars.slice(40).every(c => /go-care/.test(c)), 'the bars: storm (pink), calm (green), windy (yellow)');
    ok(bars.some(c => /\bnt\b/.test(c)) && bars.some(c => !/\bnt\b/.test(c)), 'nights are darker in the timeline');
    // the readout now: the storm
    const rdt = await A.$eval('.wnd-read', n => n.textContent).catch(() => ''); logs.push('readout: ' + rdt.replace(/\s+/g, ' '));
    ok(await until(() => A.$eval('.wnd-read', n => /1[234]\.\d/.test(n.textContent) && /m\/s/.test(n.textContent) && /나가지 마세요/.test(n.textContent) && /2\.\d/.test(n.textContent) && /돌풍/.test(n.textContent) && /서풍/.test(n.textContent))), 'the readout: 13 m/s from the west, gusts, 2.8 m waves, stay ashore');
    ok(await soon(async () => (await A.$eval('#wnd-when', n => /오늘|내일/.test(n.textContent) && /지금/.test(n.textContent)))), 'the hour is now');
    ok(await soon(async () => (await A.$eval('.wnd-read .wnd-arrow', n => /rotate|deg/.test(getComputedStyle(n).getPropertyValue('--r')) || /deg/.test(n.style.cssText)))), 'the arrow turns with the wind');
    // the calm daylight stretch
    const calm = await A.$eval('[data-wmcalm]', n => ({ h: +n.dataset.h, dis: n.disabled, txt: n.textContent }));
    ok(!calm.dis && calm.h >= 9 && calm.h <= 38 && /가장 잔잔한 때/.test(calm.txt) && /~/.test(calm.txt), 'the calmest daylight: ' + calm.txt.replace(/\s+/g, ' '));
    ok(await soon(async () => (await A.evaluate(h => LMAP.sunAlt(WM.d.lo, WM.d.la, WM.d.t0 + h * 3600e3) > -4, calm.h))), 'the calm stretch starts in daylight');
    await sleep(1200);
    ok(await soon(async () => (await inked(A) > 50)), 'the wind streaks are drawn on the map');
    await shot(A, 'w01_storm_pc');
    await A.click('[data-wmcalm]'); await A.waitForTimeout(500);
    ok(await soon(async () => (await A.$eval('#wnd-range', (n, h) => +n.value === h, calm.h) && await A.$eval('.wnd-read', n => /3\.0/.test(n.textContent) && /낚시하기 좋아요/.test(n.textContent) && /북서풍/.test(n.textContent)))), 'tapping it goes there: 3 m/s from the north-west, good to go');
    await sleep(900); await shot(A, 'w02_calm_pc');
    // 물흐름: the same map shows the sea's current instead of the wind
    ok(multi.some(u => /marine-api/.test(u) && /ocean_current_velocity/.test(u) && /ocean_current_direction/.test(u)), 'the current is asked with the waves (same lattice)');
    ok(await soon(async () => (await A.$eval('[data-wmmode="wind"]', n => n.getAttribute('aria-pressed') === 'true' && /바람/.test(n.textContent)) && await A.$eval('[data-wmmode="flow"]', n => /물흐름/.test(n.textContent)))), 'the wind / current switch (wind first)');
    const nAsk = asked.length;
    await A.click('[data-wmmode="flow"]'); await A.waitForTimeout(600);
    ok(asked.length === nAsk, 'switching asks nothing new');
    ok(await soon(async () => (await A.$eval('.wnd-ttl h2', n => n.textContent === '물흐름 지도') && await A.evaluate(() => lsGet('wmMode') === 'flow' && document.querySelector('.wnd').dataset.mode === 'flow'))), 'the current map (remembered on this device)');
    await A.click('[data-wmnow]'); await A.waitForTimeout(300);
    const fbars = await A.$$eval('.wnd-tl .wnd-b', ns => ns.map(n => n.className));
    ok(fbars.slice(0, 9).every(c => /go-bad/.test(c)) && fbars.slice(9, 40).every(c => /go-good/.test(c)) && fbars.slice(40).every(c => /go-slow/.test(c)), 'the bars: too strong (pink), just right (green), still (dim)');
    ok(await soon(async () => (await A.$eval('.wnd-read', n => /1\.25/.test(n.textContent) && /m\/s/.test(n.textContent) && /kn/.test(n.textContent) && /북동쪽으로 흘러요/.test(n.textContent) && /물살이 아주 세요/.test(n.textContent) && /조심/.test(n.textContent)))), 'the readout: 1.25 m/s, knots, flowing north-east, very strong, take care');
    ok(await soon(async () => (await A.$eval('.wnd-read .wnd-arrow.fl', n => /45deg/.test(n.style.cssText)))), 'the arrow points where the water goes');
    const best = await A.$eval('[data-wmcalm]', n => ({ h: +n.dataset.h, dis: n.disabled, txt: n.textContent }));
    ok(!best.dis && best.h >= 9 && best.h <= 38 && /물이 잘 가는 때/.test(best.txt), 'the best moving water: ' + best.txt.replace(/\s+/g, ' '));
    await A.click('[data-wmcalm]'); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.$eval('.wnd-read', n => /0\.40/.test(n.textContent) && /물이 알맞게 가요/.test(n.textContent) && /밑밥/.test(n.textContent)))), 'there: 0.4 m/s, just right, the chum spreads');
    ok(await soon(async () => (await A.$eval('.wnd-lg', n => /물흐름 m\/s/.test(n.textContent) && /파도 m/.test(n.textContent)))), 'the legend follows');
    await sleep(1300);
    ok(await soon(async () => (await inked(A) > 50)), 'the current streaks run on the map');
    ok(await soon(async () => (await A.evaluate(() => { const s = wmSample(WM.d, WM.d.lat0 - 1.5, WM.d.lon0, 20), sea = wmSample(WM.d, WM.d.lat0 - 1.5, WM.d.lon0 + 1.5, 20); return s.flow === null && Math.abs(sea.flow.speed - .4) < .01 && Math.abs(sea.flow.dir - 45) < .5; }))), 'no current on land; at sea 0.4 m/s toward the north-east');
    await shot(A, 'w06_flow_pc');
    await A.click('[data-wmmode="wind"]'); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.$eval('.wnd-ttl h2', n => n.textContent === '바람·파도 지도') && await A.$eval('[data-wmcalm]', n => /가장 잔잔한 때/.test(n.textContent)))), 'back to the wind');
    await A.click('[data-wmcalm]'); await A.waitForTimeout(300);
    // tap the map: that spot's wind and waves; the land column has no waves
    const box = await A.$eval('#wnd-map', n => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await A.mouse.click(box.x + box.w * .45, box.y + box.h * .5); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.$eval('.wnd-read', n => /누른 곳/.test(n.textContent) && !/지도를 누르면/.test(n.textContent)))), 'a tap on the map reads that spot');
    ok(await soon(async () => (!!(await A.$('.wnd-pin')))), 'a pin marks the tapped spot');
    const land = await A.evaluate(() => { const s = wmSample(WM.d, WM.d.lat0 - 1.5, WM.d.lon0, 0), sea = wmSample(WM.d, WM.d.lat0 - 1.5, WM.d.lon0 + 1.5, 0); return [s.wave, sea.wave]; });
    ok(land[0] == null && Math.abs(land[1] - 2.8) < .01, 'no waves on land, waves at sea ' + JSON.stringify(land));
    // keys and play
    await A.focus('.wnd-x'); await A.keyboard.press('ArrowRight').catch(() => null);
    await A.evaluate(() => document.querySelector('.wnd-play').blur());
    const h0 = await A.$eval('#wnd-range', n => +n.value);
    await A.keyboard.press('ArrowLeft'); await A.waitForTimeout(150);
    ok(await soon(async () => (await A.$eval('#wnd-range', (n, h) => +n.value === h - 1, h0))), 'arrow keys move an hour');
    await A.click('[data-wmnow]'); await A.waitForTimeout(200);
    ok(await soon(async () => (await A.$eval('#wnd-range', n => +n.value === 0))), '「지금」 goes back to now');
    await A.click('[data-wmplay]'); await A.waitForTimeout(2200); logs.push('play: ' + JSON.stringify(await A.evaluate(() => ({ h: WM.h, mv: WM.moving, p: WM.play, raf: !!WM.raf }))));
    ok(await soon(async () => (await A.$eval('#wnd-range', n => +n.value >= 2) && await A.$eval('[data-wmplay]', n => n.getAttribute('aria-pressed') === 'true'))), 'play: the hours run');
    await A.click('[data-wmplay]');
    // a saved point: the chips switch the place
    ok(await soon(async () => (await A.$$eval('[data-wmat]', ns => ns.length === 2))), 'the home sea and my point as chips');
    const n1 = asked.length;
    await A.click('[data-wmat="pt1"]'); await A.waitForTimeout(1500);
    ok(await soon(async () => (asked.length > n1 && await A.$eval('[data-wmat="pt1"]', n => n.getAttribute('aria-pressed') === 'true'))), 'switching to my point asks for its area');
    ok(asked.slice(n1).every(u => !/35\.09|129\.12/.test(u)), 'my point\'s exact spot is never in the ask');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    ok(await soon(async () => (!(await A.$('.wnd')) && await A.evaluate(() => !document.body.classList.contains('has-modal')))), 'Escape closes it');
    // kept for an hour: open again, nothing asked
    const n2 = asked.length;
    await A.click('#wx-card .wnd-peek'); await until(() => A.$$eval('.wnd-tl .wnd-b', ns => ns.length === 48));
    ok(asked.length === n2, 'opened again: nothing asked again');
    await A.click('[data-wmclose]'); await A.waitForTimeout(300);
    // from the planner
    await A.click('#wx-card .pl-peek:not(.wnd-peek)'); await A.waitForTimeout(900);
    ok(await soon(async () => (!!(await A.$('.pl-head .wnd-peek')))), 'the planner has the wind map button too');
    await A.click('.pl-head .wnd-peek'); await A.waitForTimeout(700);
    ok(await soon(async () => (!!(await A.$('.wnd')) && !!(await A.$('.modal-wrap.in')))), 'it opens over the planner');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    ok(await soon(async () => (!(await A.$('.wnd')) && !!(await A.$('.modal-wrap.in')) && await A.evaluate(() => document.body.classList.contains('has-modal')))), 'closing it leaves the planner open');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);

    // 순풍 캐스팅: the factor for a cast
    const carry = await A.evaluate(() => {
      const keep = Object.assign({}, LWX); const out = {};
      Object.assign(LWX, { d: { wind: 10, gust: 14, wdir: 270, code: 2 }, kind: 'wind', at: nowMs() });
      out.down = lwxCarryB(90); out.up = lwxCarryB(270); out.side = lwxCarryB(0);
      out.reach = [LV.stand = { lng: 129, lat: 35 }, lvReachTo({ lng: 129.01, lat: 35 }) / lvReach(), lvReachTo({ lng: 128.99, lat: 35 }) / lvReach()].slice(1);
      LWX.d.wind = 2; out.calm = lwxCarryB(90);
      LWX.d.wind = 6; out.mid = lwxCarryB(90);
      LWX.d.wind = 10; LWX.at = nowMs() - 2 * 3600e3; out.old = lwxCarryB(90);
      LWX.at = nowMs(); LWX.d.wdir = null; out.nodir = lwxCarryB(90);
      Object.assign(LWX, keep); LV.stand = null; return out;
    });
    ok(Math.abs(carry.down - 1.25) < 1e-9 && Math.abs(carry.up - .85) < 1e-9 && Math.abs(carry.side - 1) < 1e-9, 'tailwind +25%, headwind −15%, crosswind nothing ' + JSON.stringify(carry));
    ok(Math.abs(carry.reach[0] - 1.25) < 1e-6 && Math.abs(carry.reach[1] - .85) < 1e-6, 'the reach of a cast follows the wind');
    ok(carry.calm === 1 && carry.mid > 1 && carry.mid < 1.25 && carry.old === 1 && carry.nodir === 1, 'nothing in a calm, an old reading or without a direction; half way at 6 m/s');
    ok(await soon(async () => (await A.evaluate(() => typeof T.wn_tail_h === 'object' && T.lwx_tail[0].includes('{m}')))), 'the tailwind cast has its words');

    // the weather fails
    const F = await mk('F'); await onboard(F, '바람실패'); await go(F, 'home', 1500);
    wxOk = false;
    await F.click('#wx-card .wnd-peek');
    ok(await until(() => F.$eval('.wnd-msg', n => !n.hidden && /받지 못했어요/.test(n.textContent) && !!n.querySelector('[data-wmretry]'))), 'no weather: says so, with a retry');
    wxOk = true;
    await F.click('[data-wmretry]');
    ok(await until(() => F.$$eval('.wnd-tl .wnd-b', ns => ns.length === 48)), 'retry brings it');
    await F.close();

    // moving less: still arrows, no streaks running
    const R = await mk('R', { reducedMotion: 'reduce' }); await onboard(R, '조용한바람'); await go(R, 'home', 1500);
    await R.click('#wx-card .wnd-peek'); await until(() => R.$$eval('.wnd-tl .wnd-b', ns => ns.length === 48)); await R.waitForTimeout(800);
    const a1 = await inked(R); await R.waitForTimeout(500); const a2 = await inked(R);
    ok(await soon(async () => (a1 > 20 && a1 === a2 && await R.evaluate(() => WM.parts.length === 0))), 'moving less: still arrows, nothing running ' + a1 + '/' + a2);
    await shot(R, 'w03_arrows');
    await R.close();

    /* ---------- the phone ---------- */
    const P = await mk('P', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await onboard(P, '폰바람');
    await go(P, 'home', 1800);
    await until(() => P.$('#wx-card .wnd-peek'));
    await P.$eval('#wx-card .wnd-peek', n => n.scrollIntoView({ block: 'center' })); await P.waitForTimeout(300);
    await P.tap('#wx-card .wnd-peek');
    ok(await until(() => P.$$eval('.wnd-tl .wnd-b', ns => ns.length === 48), 8000), 'phone: the map opens');
    await P.waitForTimeout(1300);
    const lay = await P.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect();
      const rd = r('.wnd-read'), bar = r('.wnd-bar'), top = r('.wnd-top'), play = r('.wnd-play'), x = r('.wnd-x');
      return { fit: document.documentElement.scrollWidth <= 390 && rd.left >= 0 && rd.right <= 390 && bar.right <= 391, noOverlap: rd.bottom <= bar.top + 2 && rd.top >= top.bottom - 40, big: play.width >= 44 && x.width >= 44, inView: bar.bottom <= 844 && play.bottom <= 844 };
    });
    ok(lay.fit && lay.noOverlap && lay.big && lay.inView, 'phone: everything fits, the readout sits above the timeline, buttons big enough ' + JSON.stringify(lay));
    ok(await soon(async () => (await inked(P) > 50)), 'phone: the streaks run');
    await shot(P, 'w04_phone');
    await P.tap('[data-wmcalm]'); await P.waitForTimeout(1200);
    await shot(P, 'w05_phone_calm');
    await P.tap('[data-wmmode="flow"]'); await P.waitForTimeout(1500);
    const lay2 = await P.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const rd = r('.wnd-read'), md = r('.wnd-modes'), bar = r('.wnd-bar'); return document.documentElement.scrollWidth <= 390 && rd.top >= md.bottom - 2 && rd.bottom <= bar.top + 2 && md.right <= 390; });
    ok(lay2, 'phone: the current map fits (switch, readout, timeline)');
    await shot(P, 'w07_phone_flow');
    await P.tap('[data-wmmode="wind"]'); await P.waitForTimeout(300);
    await P.tap('.wnd-x'); await P.waitForTimeout(300);
    ok(await soon(async () => (!(await P.$('.wnd')))), 'phone: closes');
    // English
    await P.evaluate(() => { setLang('en'); rerender(); }); await P.waitForTimeout(1500);
    await go(P, 'home', 1500);
    await until(() => P.$('#wx-card .wnd-peek'));
    ok(await soon(async () => (await P.$eval('#wx-card .wnd-peek', n => /Wind & wave map/.test(n.textContent)))), 'English: the button');
    await P.$eval('#wx-card .wnd-peek', n => n.click());
    ok(await until(() => P.$eval('.wnd', n => /Wind & wave map/.test(n.textContent) && /Calmest time/.test(n.textContent) && /Stay ashore/.test(n.textContent))), 'English: the map');
  } catch (e) { logs.push('CRASH ' + (e && e.stack || e)); fails.push('crash'); }
  finally {
    await b.close();
    console.log(logs.join('\n'));
    console.log(fails.length ? `FAILED: ${fails.length}` : 'ALL PASSED');
    process.exit(fails.length ? 1 : 0);
  }
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
