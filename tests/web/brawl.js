// 찌릿 난투전: the medal button in 찌릿 라이브, the hub (3/5/10 minutes, rules, record), opening a room (the link with the code
// only), the pier with six places, friends coming in from the link (a phone too), the host's start held until three are in,
// stepping out, the countdown, the lane board (points, places, reordering, 「N위로!」), the strip on the live map, a watcher,
// the podium, the prize by place once, the next round for the whole room, the picture (1080×1350), the home card, my record,
// the cross-link from the duel hub, English, a server without 0033 (the button stays away).
// Run with a fresh fake server up (node web/server.js). Screenshots land in tests/out/brawl/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/brawl/'; fs.mkdirSync(OUT, { recursive: true });
const SRV = 'http://127.0.0.1:8768', BASE = SRV + '/index.html';
const WN = (fs.readFileSync(__dirname + '/../../index.html', 'utf8').match(/WHATS_NEW = '([^']+)'/) || [])[1] || '';
const logs = [], fails = []; const ok = (c, m) => { logs.push((c ? '✓ ' : '✗ ') + m); if (!c) fails.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = (path, body) => fetch(SRV + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(r => r.json());
async function until(fn, ms = 6000, step = 80) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); } catch (e) { v = null; } if (v) return v; await sleep(step); } return v; }
const reachable = (p, sel) => p.evaluate(s => {
  const n = document.querySelector(s); if (!n) return 'missing';
  const r = n.getBoundingClientRect(); if (!r.width || !r.height) return 'no size';
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return 'off screen y=' + Math.round(y);
  const top = document.elementFromPoint(x, y); return top && (top === n || n.contains(top)) ? 'ok' : 'covered by ' + (top ? (top.className || top.tagName) : 'nothing');
}, sel);
(async () => {
  const b = await chromium.launch();
  try {
    const mk = async (name, opts = {}) => {
      const touch = !!opts.isMobile;
      const ctx = await b.newContext(Object.assign({ viewport: { width: 1360, height: 860 }, locale: 'ko-KR', acceptDownloads: true }, opts));
      if (touch) await ctx.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /hover: hover|pointer: fine/.test(q) ? { matches: false, media: q, onchange: null, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { }, dispatchEvent() { return false; } } : mm(q); });
      await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); localStorage.setItem('eosin.liveOk', 'true'); localStorage.setItem('eosin.liveGeo', 'false'); localStorage.setItem('eosin.liveSnd', 'false'); localStorage.setItem('eosin.liveAt', JSON.stringify({ lng: 8.54, lat: 47.366 })); } catch (e) { } }, WN);
      await ctx.addInitScript(() => { window.LIVE_TILES = { tiles: '/tests/fixtures/tiles/{z}/{x}/{y}.pbf', glyphs: '', minzoom: 10 }; });
      await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
      await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com/, r => r.abort());
      await ctx.route('https://tnvzckfssjocgtmlxkii.supabase.co/functions/v1/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
      const p = await ctx.newPage();
      p.on('pageerror', e => { logs.push(name + ' PAGEERROR: ' + e.message); fails.push(name + ' pageerror ' + e.message); });
      await p.goto(BASE + '#home'); await p.waitForTimeout(1400);
      return p;
    };
    const go = async (p, h, w = 900) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(w); };
    const onboard = async (p, nick) => { await go(p, 'home'); await p.click('[data-act="onboard"]:visible'); await p.waitForTimeout(400); await p.fill('#pf-nick', nick); await p.selectOption('#pf-home', 'KS'); if (await p.$('#onb-noid')) await p.click('#onb-noid'); else await p.click('#onb-go'); await p.waitForTimeout(1500); };
    const shot = (p, n) => p.screenshot({ path: OUT + n + '.png' });
    const idOf = p => p.evaluate(() => myId());
    const fish = (acct, score, sp) => post('/__sb/live_seed', { rows: [{ acct, score, sp: sp || 'kurodai', cm: 42, now: true }] });
    const shift = (code, ms) => post('/__sb/brawls', { code, shift: ms });
    const toLive = async p => { await go(p, 'live', 1500); return until(() => p.evaluate(() => LV.ready && !$('#lv-cover').dataset.k), 20000); };
    const closeAll = async p => { for (let i = 0; i < 3 && await p.$('.modal-wrap.in'); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(350); } };

    const A = await mk('A'); await onboard(A, '갯바위왕');
    const aId = await idOf(A);

    ok(await soon(async () => (!(await A.$('.bw-card')))), 'home: no room, no brawl card');

    /* ---------- the medal button and the hub ---------- */
    ok(await soon(async () => (!!(await toLive(A)))), 'live: the map is up');
    ok(!!(await until(() => A.$eval('#lv-bw', n => !n.hidden))), 'the medal button is on the side');
    ok(await soon(async () => ((await reachable(A, '#lv-bw')) === 'ok')), 'the medal button can be pressed');
    // the duel hub points here too
    await A.click('#lv-dl'); await until(() => A.$('.dl-hub'));
    ok(await soon(async () => (await A.$eval('.bw-cross', n => /3명 이상이면 난투전/.test(n.textContent)).catch(() => false))), 'the duel hub offers the brawl for 3 or more');
    await A.click('.bw-cross');
    ok(!!(await until(async () => !!(await A.$('.bw-hub')) && !(await A.$('.dl-hub:not(.bw-hub)')))), 'it opens the brawl hub instead');
    ok(await soon(async () => (await A.$eval('.bw-hub', n => /여럿이 함께 낚시 난투전/.test(n.textContent) && /1등 40P/.test(n.textContent) && /최대 6명/.test(n.textContent) && /아직 난투전 기록이 없어요/.test(n.textContent)))), 'the hub: what it is, the prizes, no record yet');
    ok(await soon(async () => (await A.$$eval('[data-bwmins]', ns => ns.map(n => n.dataset.bwmins + ':' + n.getAttribute('aria-checked')).join(' ') === '3:false 5:true 10:false'))), 'three lengths, 5 minutes picked');
    await A.click('[data-bwmins="3"]');
    await shot(A, 'b01_hub_pc');
    await A.click('#bw-make');
    ok(!!(await until(() => A.$('.bw[data-state="open"]'))), 'the room is open');
    const url = await A.$eval('#bw-url', n => n.value);
    const code = (/#brawl=([A-Z2-9]{6})$/.exec(url) || [])[1];
    ok(!!code && !/8\.5|47\.3/.test(url), 'the link carries only the code: ' + url);
    ok(await soon(async () => (await A.$$eval('.bw-slot', ns => ns.length === 6 && ns.filter(n => n.classList.contains('in')).length === 1))), 'the pier: six places, me in one');
    ok(await soon(async () => (await A.$eval('[data-bwstart]', n => n.disabled) && await A.$eval('.bw-count', n => /2명 더 오면/.test(n.textContent)))), 'start waits: 2 more needed');
    ok(await soon(async () => (await A.$eval('#lv-bw [data-bwdot]', n => !n.hidden && n.textContent === '1'))), 'the medal button counts the room');
    await shot(A, 'b02_open_pc');
    await closeAll(A);

    /* ---------- friends come in (a phone, then a computer) ---------- */
    const B = await mk('B', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await onboard(B, '감성돔러버'); const bId = await idOf(B);
    await B.goto(BASE + '#brawl=' + code); await B.waitForTimeout(2500);
    ok(!!(await until(() => B.$('.bw [data-bwjoin]'), 8000)), 'phone: the link opens the room with 「들어가기」');
    ok(await soon(async () => (await B.$eval('.bw', n => /갯바위왕 님이 3분 낚시 난투전에 불렀어요/.test(n.textContent)))), 'phone: who calls and for how long');
    ok(await soon(async () => (await B.evaluate(() => !/brawl=/.test(location.hash)))), 'the code leaves the address bar');
    ok(await soon(async () => ((await reachable(B, '[data-bwjoin]')) === 'ok')), 'phone: 「들어가기」 can be pressed');
    await B.tap('[data-bwjoin]');
    ok(!!(await until(() => B.$eval('.bw', n => n.querySelectorAll('.bw-slot.in').length === 2 && !!n.querySelector('[data-bwleave]') && !n.querySelector('[data-bwstart]')))), 'phone: in the room; a guest may leave but not start');
    ok(!!(await until(() => A.evaluate(() => BW.me && BW.me.live && BW.me.live.ppl.length === 2), 6000)), 'the host hears someone came in');
    ok(!!(await until(() => A.$eval('body', n => /감성돔러버 님이 들어왔어요/.test(n.textContent)), 6000)), 'with a note');
    await shot(B, 'b03_phone_in');
    const C = await mk('C'); await onboard(C, '우럭왕자'); const cId = await idOf(C);
    await C.goto(BASE + '#brawl=' + code); await C.waitForTimeout(2500);
    await until(() => C.$('[data-bwjoin]'), 8000); await C.click('[data-bwjoin]');
    ok(!!(await until(() => C.$eval('.bw', n => n.querySelectorAll('.bw-slot.in').length === 3))), 'a third comes in');
    // a fourth comes in and steps out again
    const D = await mk('D'); await onboard(D, '잠깐손님');
    await D.goto(BASE + '#brawl=' + code); await D.waitForTimeout(2500); await until(() => D.$('[data-bwjoin]'), 8000); await D.click('[data-bwjoin]');
    await until(() => D.$('[data-bwleave]'));
    await D.click('[data-bwleave]'); await D.waitForTimeout(150);
    ok(await soon(async () => (await D.$eval('[data-bwleave]', n => /한 번 더/.test(n.textContent)).catch(() => false))), 'leaving asks twice');
    await D.click('[data-bwleave]');
    ok(!!(await until(() => D.evaluate(() => !$('.modal-wrap.in'))) ), 'stepped out: the room closes on that screen');
    // the host opens the room again: three in, start lights up
    await A.evaluate(c => bwOpen(c), code);
    ok(!!(await until(() => A.$eval('.bw', n => n.querySelectorAll('.bw-slot.in').length === 3 && /시작할 수 있어요/.test(n.textContent)), 6000)), 'the host sees three in: ready to start');
    ok(await soon(async () => (await A.$eval('[data-bwstart]', n => !n.disabled))), '「시작!」 can be pressed');
    await A.waitForTimeout(700); await shot(A, 'b04_pier_pc');
    await A.click('[data-bwstart]');
    ok(!!(await until(() => A.$('.bw[data-state="ready"] .dl-cd'))), 'started: the countdown');
    ok(!!(await until(() => B.$('.bw[data-state="ready"], .bw[data-state="on"]'), 9000)), 'phone: the countdown shows by itself');
    ok(!!(await until(() => A.$('.bw[data-state="on"] .bw-ring'), 12000)), 'after the countdown: the clock runs');
    ok(await soon(async () => (await A.$$eval('.bw-lane', ns => ns.length === 3))), 'three lanes');

    /* ---------- the race ---------- */
    await fish(cId, 200, 'madai');
    ok(!!(await until(() => A.$eval('.bw-lane:first-child', n => /우럭왕자/.test(n.textContent) && /200/.test(n.textContent)), 6000)), 'the first fish takes the lead');
    ok(await soon(async () => (await A.$eval('.bw-myrank b', n => n.textContent === '2'))), 'I am second (shared with the other who has none)');
    await fish(aId, 150); await fish(aId, 90, 'mebaru');
    ok(!!(await until(() => A.$eval('.bw-lane:first-child', n => /갯바위왕/.test(n.textContent) && /240/.test(n.textContent)), 6000)), 'my two fish: 240, I lead');
    ok(!!(await until(() => A.$eval('body', n => /1위로 올라섰어요/.test(n.textContent)), 5000)), '「1위로 올라섰어요!」');
    ok(await soon(async () => (await A.$eval('.bw-lane.me', n => Math.abs(parseFloat(n.style.getPropertyValue('--f')) - 1) < .01) && await A.$eval('.bw-lane:nth-child(2)', n => Math.abs(parseFloat(n.style.getPropertyValue('--f')) - 200 / 240) < .01))), 'the fish swim along by points');
    await fish(bId, 120, 'maaji');
    ok(!!(await until(() => B.$eval('.bw-lane.me', n => /120/.test(n.textContent)), 6000)), 'phone: my lane shows 120');
    ok(!!(await until(() => A.$eval('body', n => /감성돔러버:/.test(n.textContent)), 6000)), 'the host hears about another\'s fish');
    ok(await soon(async () => (await A.$$eval('.dl-feed li', ns => ns.length === 4))), 'the feed: four fish');
    await A.waitForTimeout(400); await shot(A, 'b05_race_pc');
    await B.waitForTimeout(400); await shot(B, 'b06_race_phone');
    ok(await soon(async () => (await B.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))), 'phone: nothing spills sideways');

    /* ---------- the strip on the live map ---------- */
    await A.click('[data-bwfish]'); await A.waitForTimeout(800);
    ok(await soon(async () => (!(await A.$('.modal-wrap.in')))), '「낚시하러 가기」 closes the room');
    ok(!!(await until(() => A.$eval('#bw-strip', n => /240/.test(n.textContent) && /1\s*\/3/.test(n.textContent) && !!n.querySelector('[data-bwclock]')))), 'the strip on the map: #1 of 3, 240 and the clock');
    ok(await soon(async () => (await A.$eval('#lv-bw', n => n.classList.contains('on')))), 'the medal button glows while it runs');
    await shot(A, 'b07_strip_pc');
    await closeAll(B);
    ok(await soon(async () => (!!(await toLive(B)))), 'phone: the live map');
    ok(!!(await until(() => B.$eval('#bw-strip', n => /120/.test(n.textContent) && /3\s*\/3/.test(n.textContent)))), 'phone: the strip, #3 of 3');
    ok(await soon(async () => (await B.evaluate(() => { const r = $('#bw-strip').getBoundingClientRect(), s = $('.lv-side').getBoundingClientRect(); return r.left >= 0 && r.right <= s.left + 2 && r.right <= innerWidth; }))), 'phone: the strip fits beside the side buttons');
    ok(await soon(async () => ((await reachable(B, '#lv-bw')) === 'ok')), 'phone: the medal button can be pressed');
    await B.waitForTimeout(500); await shot(B, 'b08_phone_strip');
    await B.tap('#bw-strip');
    ok(!!(await until(() => B.$('.bw[data-state="on"]'))), 'the strip opens the board');
    await closeAll(B);

    /* ---------- a watcher ---------- */
    await D.evaluate(c => bwOpen(c), code);
    ok(!!(await until(() => D.$eval('.bw', n => /구경 중/.test(n.textContent) && !n.querySelector('[data-bwfish]')), 8000)), 'someone who left can still watch');
    await closeAll(D);

    /* ---------- the end: the podium ---------- */
    await shift(code, -4 * 60e3);
    await go(A, 'home', 600);
    await A.evaluate(c => bwOpen(c), code);
    ok(!!(await until(() => A.$('.bw[data-state="done"]'), 9000)), 'the end');
    ok(await soon(async () => (await A.$eval('.bw', n => /1등! 난투전의 왕/.test(n.textContent) && !!n.querySelector('.bw-step.r1 .bw-fig.me .dl-crown') && !!n.querySelector('.bw-step.r2') && !!n.querySelector('.bw-step.r3')))), 'the podium: me on top with a crown, 2nd and 3rd');
    ok(await soon(async () => (await A.$eval('[data-bwclaim]', n => /\+40P/.test(n.textContent)))), '1st takes 40P');
    await A.waitForTimeout(1200); await shot(A, 'b09_podium_pc');
    await A.click('[data-bwclaim]');
    ok(!!(await until(() => A.$eval('.dl-paid', n => /\+40P/.test(n.textContent)))), 'taken: +40P');
    const dump = await post('/__sb/dump'); ok(dump.ZPS.led.filter(x => x.acct === aId && x.ref === 'brawl:' + code).length === 1, 'the wallet got it once');
    await B.evaluate(c => bwOpen(c), code);
    ok(!!(await until(() => B.$eval('.bw', n => /3등! 시상대에 올랐어요/.test(n.textContent)), 8000)) && await B.$eval('[data-bwclaim]', n => /\+15P/.test(n.textContent)), 'phone: 3rd on the podium, 15P');
    await B.waitForTimeout(1000); await shot(B, 'b10_phone_podium');
    ok(await soon(async () => (await B.evaluate(() => { const r = $('.bw-podium').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }))), 'phone: the podium fits');

    /* ---------- the next round for the whole room ---------- */
    await C.evaluate(c => bwOpen(c), code); await until(() => C.$('[data-bwre]'), 8000);
    await C.click('[data-bwre]');
    ok(!!(await until(() => C.$('.bw[data-state="open"]'))), 'the next round is open');
    const re = await C.evaluate(() => BW.cur.code); ok(re && re !== code, 'a new code for it');
    await A.evaluate(() => closeModal($('.bw-wrap'))); await A.waitForTimeout(300); await A.evaluate(c => bwOpen(c), code);
    ok(!!(await until(() => A.$eval('[data-bwrejoin]', n => /우럭왕자 님의 다음 판에 들어가기/.test(n.textContent)), 8000)), 'the old room offers the next round');
    await A.click('[data-bwrejoin]');
    ok(!!(await until(() => A.$eval('.bw[data-state="open"]', n => n.querySelectorAll('.bw-slot.in').length === 2), 6000)), 'I am in the next round');
    const log = await post('/__sb/brawls'); ok(log.BRAWLS[re] && log.BRAWLS[re].of === code, 'the server knows it is a rematch');
    // the picture
    await closeAll(A); await A.evaluate(c => bwOpen(c), code); await until(() => A.$('.bw[data-state="done"]'));
    await A.click('[data-bwimg]'); await A.waitForTimeout(1800);
    ok(await soon(async () => (await A.$eval('.share-card img', n => n.naturalWidth === 1080 && n.naturalHeight === 1350).catch(() => false))), 'the podium picture (1080×1350)');
    await shot(A, 'b11_picture_pc');
    await closeAll(A);
    // the home card while waiting in the next room
    await go(A, 'home', 1500); await A.evaluate(() => bwLoad(true)); await A.waitForTimeout(800);
    ok(!!(await until(() => A.$eval('.bw-card', n => /찌릿 난투전/.test(n.textContent) && /2명 모였어요/.test(n.textContent)))), 'home: the brawl card while waiting');
    await shot(A, 'b12_home_card');
    // my record
    await A.evaluate(async c => { await APP_AUTH.brawl.leave(c).catch(() => null); }, re); // step out of the next room: the hub shows instead
    await A.evaluate(() => bwLoad(true)); await A.waitForTimeout(800); await closeAll(A);
    await A.evaluate(() => bwHub());
    ok(!!(await until(() => A.$eval('.bw-hub .dl-rec-n', n => /1\s*판/.test(n.textContent) && /1\s*1등/.test(n.textContent) && /1\s*시상대/.test(n.textContent)), 6000)), 'my record: 1 played, 1 win, 1 podium');
    ok(await soon(async () => (await A.$$eval('.bw-hist li', ns => ns.length === 1 && /3명/.test(ns[0].textContent) && /240/.test(ns[0].textContent)))), 'the last brawl in the list');
    await closeAll(A);

    /* ---------- English, and a server without 0033 ---------- */
    await B.evaluate(() => { setLang('en'); rerender(); }); await B.waitForTimeout(1500); await closeAll(B);
    await B.evaluate(() => { BW.me.live = null; }); await B.evaluate(() => bwHub()); await B.waitForTimeout(600);
    ok(await soon(async () => (await B.$eval('.bw-hub', n => /A fishing brawl for the whole crew/.test(n.textContent) && /Open a brawl room/.test(n.textContent)).catch(() => false))), 'English: the hub');
    await closeAll(B);
    await fetch(SRV + '/__sb/feature?brawl=0');
    const E = await mk('E'); await onboard(E, '옛서버');
    ok(await soon(async () => (!!(await toLive(E)))), 'old server: the live map');
    ok(!!(await until(() => E.evaluate(() => BW.off && $('#lv-bw').hidden), 6000)), 'no 0033 on the server: the medal button stays away');
    await fetch(SRV + '/__sb/feature?brawl=1');
  } catch (e) { logs.push('CRASH ' + e.stack); fails.push('crash'); }
  await b.close();
  console.log(logs.join('\n'));
  console.log(fails.length ? `FAILED ${fails.length}` : 'ALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
