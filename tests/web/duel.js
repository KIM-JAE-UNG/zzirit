// 찌릿 듀얼: the swords button in 찌릿 라이브, the hub (3/5/10 minutes, the rules, my record), opening a duel (the link with
// the code only), a friend opening the link on a phone and taking it on, the host's screen catching up by itself, the
// 3·2·1 countdown and 「찌릿! 시작」, both sides' points from the catches in the window only (the other's fish pops in),
// the strip that follows onto the live map, a watcher, the end (crown, the prize once, 30P / 10P), the rematch taken up from
// the other side, the picture (1080×1350), my record, the home card, a server without 0032 (the button stays away).
// Run with a fresh fake server up (node web/server.js). Screenshots land in tests/out/duel/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/duel/'; fs.mkdirSync(OUT, { recursive: true });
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
    const shift = (code, ms) => post('/__sb/duels', { code, shift: ms });
    const toLive = async p => { await go(p, 'live', 1500); return until(() => p.evaluate(() => LV.ready && !$('#lv-cover').dataset.k), 20000); };
    const closeAll = async p => { for (let i = 0; i < 3 && await p.$('.modal-wrap.in'); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(350); } };

    const A = await mk('A'); await onboard(A, '갯바위왕');
    const aId = await idOf(A);
    ok(await soon(async () => (!(await A.$('.dl-card')))), 'home: no duel, no duel card');

    /* ---------- the swords button and the hub ---------- */
    ok(await soon(async () => (!!(await toLive(A)))), 'live: the map is up');
    ok(!!(await until(() => A.$eval('#lv-dl', n => !n.hidden))), 'the swords button is on the side');
    await A.click('#lv-dl');
    ok(!!(await until(() => A.$('.dl-hub'))), 'it opens the duel hub');
    ok(await soon(async () => (await A.$eval('.dl-hub', n => /친구와 1:1 낚시 대결/.test(n.textContent) && /30P/.test(n.textContent) && /하루 3번/.test(n.textContent) && /아직 듀얼 기록이 없어요/.test(n.textContent)))), 'the hub: what it is, the prizes, no record yet');
    ok(await soon(async () => (await A.$$eval('[data-dlmins]', ns => ns.map(n => n.dataset.dlmins + ':' + n.getAttribute('aria-checked')).join(' ') === '3:false 5:true 10:false'))), 'three lengths, 5 minutes picked');
    await A.click('[data-dlmins="3"]');
    ok(await soon(async () => (await A.$eval('[data-dlmins="3"]', n => n.getAttribute('aria-checked') === 'true'))), 'picking 3 minutes');
    await shot(A, 'd01_hub_pc');
    await A.click('#dl-make');
    ok(!!(await until(() => A.$('.dl[data-state="open"]'))), 'the challenge is made: waiting for a challenger');
    const url = await A.$eval('#dl-url', n => n.value);
    const code = (/#duel=([A-Z2-9]{6})$/.exec(url) || [])[1];
    ok(!!code && !/8\.5|47\.3/.test(url), 'the link carries only the code: ' + url);
    ok(await soon(async () => (await A.$eval('.dl', n => /도전자\?/.test(n.textContent) && /30분 안에/.test(n.textContent) && !!n.querySelector('.dl-ghost')))), 'an empty slot with a question mark, 30 minutes to come');
    ok(await soon(async () => (await A.$eval('#lv-dl [data-dldot]', n => !n.hidden && n.textContent === '…'))), 'the swords button shows a duel is waiting');
    await shot(A, 'd02_open_pc');
    await closeAll(A);

    /* ---------- a friend opens the link on a phone and takes it on ---------- */
    const B = await mk('B', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await onboard(B, '감성돔러버');
    const bId = await idOf(B);
    await B.goto(BASE + '#duel=' + code); await B.waitForTimeout(2500);
    ok(!!(await until(() => B.$('.dl [data-dljoin]'), 8000)), 'phone: the link opens the challenge with 「도전 받기」');
    ok(await soon(async () => (await B.$eval('.dl', n => /갯바위왕 님이 3분 낚시 대결을 신청했어요/.test(n.textContent)))), 'phone: who challenges and for how long');
    ok(await soon(async () => (await B.evaluate(() => !/duel=/.test(location.hash)))), 'the code leaves the address bar');
    ok(await soon(async () => ((await reachable(B, '[data-dljoin]')) === 'ok')), 'phone: 「도전 받기」 can be pressed');
    await shot(B, 'd03_phone_join');
    await B.tap('[data-dljoin]');
    ok(!!(await until(() => B.$('.dl[data-state="ready"] .dl-cd'))), 'phone: taken: the countdown');
    // the host's screen opens by itself
    ok(!!(await until(() => A.$('.dl[data-state="ready"]'), 9000)), 'the host: the duel opens by itself when the friend comes');
    ok(await soon(async () => (await A.$eval('.dl', n => /감성돔러버/.test(n.textContent) && /갯바위왕/.test(n.textContent)))), 'both names on the host\'s screen');
    await shot(A, 'd04_ready_pc');
    // the countdown runs out: 찌릿! 시작
    ok(!!(await until(() => A.$('.dl[data-state="on"] .dl-ring'), 12000)), 'after the countdown: the clock runs');
    ok(!!(await until(() => B.$('.dl[data-state="on"]'), 4000)), 'phone: the clock runs too');
    const clk = await A.$eval('.dl-ring b', n => n.textContent); ok(/^[23]:\d\d$/.test(clk), 'the clock shows minutes left: ' + clk);
    ok(await soon(async () => (await A.$eval('.dl', n => /아직 아무도 못 낚았어요/.test(n.textContent)))), 'no fish yet');

    /* ---------- the fish: only in the window ---------- */
    await fish(aId, 180); await fish(aId, 95, 'mebaru'); await fish(bId, 120, 'madai');
    ok(!!(await until(() => A.$eval('.dl-side:not(.r) .dl-sc', n => n.textContent === '275'), 6000)), 'the host\'s points add up: 275');
    ok(!!(await until(async () => await A.$eval('.dl-side.r .dl-sc', n => n.textContent === '120') && await A.$$eval('.dl-feed li', ns => ns.length === 3), 6000)), 'the other\'s 120 and the three fish in the feed');
    ok(!!(await until(() => B.$eval('.dl-side:not(.r) .dl-sc', n => n.textContent === '120'), 5000)) && await B.$eval('.dl-side.r .dl-sc', n => n.textContent === '275'), 'phone: my side first (120), theirs (275)');
    ok(await soon(async () => (await B.$eval('.dl-bar', n => Math.abs(parseFloat(getComputedStyle(n).getPropertyValue('--f')) - 120 / 395) < .01))), 'phone: the tug-of-war bar leans to the leader');
    await shot(B, 'd05_phone_on');
    // the other's new fish pops in with a note
    await fish(bId, 60, 'maaji');
    ok(!!(await until(() => A.$eval('#toasts, .toasts, body', n => /감성돔러버:/.test(n.textContent)), 6000)), 'the host hears about the other\'s new fish');
    ok(!!(await until(() => A.$eval('.dl-side.r .dl-sc', n => n.textContent === '180'), 4000)), 'and the other\'s points grow: 180');

    /* ---------- the strip on the live map ---------- */
    await A.click('[data-dlfish]'); await A.waitForTimeout(800);
    ok(await soon(async () => (!(await A.$('.modal-wrap.in')))), '「낚시하러 가기」 closes the duel and goes to the map');
    ok(!!(await until(() => A.$eval('#dl-strip', n => /275/.test(n.textContent) && /180/.test(n.textContent) && !!n.querySelector('[data-dlclock]')))), 'the strip on the live map: 275 : 180 and the clock');
    ok(await soon(async () => (await A.$eval('#lv-dl', n => n.classList.contains('on')))), 'the swords button glows while the duel runs');
    await shot(A, 'd06_strip_pc');
    await A.click('#dl-strip');
    ok(!!(await until(() => A.$('.dl[data-state="on"]'))), 'the strip opens the scoreboard');
    await closeAll(A);
    // the phone's strip
    await closeAll(B);
    ok(await soon(async () => (!!(await toLive(B)))), 'phone: the live map');
    ok(!!(await until(() => B.$eval('#dl-strip', n => /180/.test(n.textContent)))), 'phone: the strip');
    ok(await soon(async () => (await B.evaluate(() => { const r = $('#dl-strip').getBoundingClientRect(), s = $('.lv-side').getBoundingClientRect(); return r.left >= 0 && r.right <= s.left + 2 && r.right <= innerWidth; }))), 'phone: the strip fits beside the side buttons');
    await B.waitForTimeout(500); await shot(B, 'd07_phone_strip');

    /* ---------- a watcher ---------- */
    const C = await mk('C'); await onboard(C, '구경꾼');
    await C.goto(BASE + '#duel=' + code); await C.waitForTimeout(2500);
    ok(!!(await until(() => C.$('.dl[data-state="on"]'), 8000)), 'a watcher sees the duel');
    ok(await soon(async () => (await C.$eval('.dl', n => /구경 중/.test(n.textContent) && !n.querySelector('[data-dljoin]') && !n.querySelector('[data-dlfish]')))), 'watching: no join, no fishing button');
    await closeAll(C);

    /* ---------- the end ---------- */
    await shift(code, -4 * 60e3);
    await go(A, 'home', 600);
    ok(!!(await until(() => A.$('.dl[data-state="done"]'), 9000)), 'the end: the duel is final');
    ok(await soon(async () => (await A.$eval('.dl', n => /승리!/.test(n.textContent) && !!n.querySelector('.dl-side.win .dl-crown') && !!n.querySelector('.dl-side.r.lose')))), 'the winner: a crown; the other dims');
    ok(await soon(async () => (!!(await A.$('[data-dlclaim]')) && await A.$eval('[data-dlclaim]', n => /\+30P/.test(n.textContent)))), 'the winner may take 30P');
    await A.waitForTimeout(900); await shot(A, 'd08_win_pc');
    await A.click('[data-dlclaim]');
    ok(!!(await until(() => A.$eval('.dl-paid', n => /\+30P 받았어요/.test(n.textContent)))), 'taken once: +30P');
    const wal = await post('/__sb/dump'); ok(wal.ZPS.wal[aId] && wal.ZPS.wal[aId].bal >= 30 && wal.ZPS.led.filter(x => x.acct === aId && x.ref === 'duel:' + code).length === 1, 'the wallet got 30P once');
    ok(!!(await until(() => B.$('.dl[data-state="done"]'), 9000)), 'phone: the end shows by itself');
    ok(await soon(async () => (await B.$eval('.dl', n => /아쉬운 패배/.test(n.textContent)) && await B.$eval('[data-dlclaim]', n => /\+10P/.test(n.textContent)))), 'phone: a loss, 10P to take');
    await B.tap('[data-dlclaim]');
    ok(!!(await until(() => B.$eval('.dl-paid', n => /\+10P/.test(n.textContent)))), 'phone: +10P taken');
    await shot(B, 'd09_phone_lose');

    /* ---------- the rematch: asked on the phone, taken up on the computer ---------- */
    await B.tap('[data-dlre]');
    ok(!!(await until(() => B.$('.dl[data-state="open"]'))), 'phone: a rematch is asked (a new challenge)');
    const re = await B.evaluate(() => DL.cur.code); ok(re && re !== code, 'a new code for the rematch');
    await closeAll(A); await A.evaluate(c => dlOpen(c), code);
    ok(!!(await until(() => A.$eval('[data-dlrejoin]', n => /감성돔러버 님의 재대결 받기/.test(n.textContent)), 8000)), 'the old duel offers the other\'s rematch');
    await A.click('[data-dlrejoin]');
    ok(!!(await until(() => A.$('.dl[data-state="ready"]'), 6000)), 'the rematch is on: the countdown');
    ok(!!(await until(() => B.$('.dl[data-state="ready"]'), 9000)), 'phone: the rematch starts there too');
    const log = await post('/__sb/duels'); ok(log.DUELS[re] && log.DUELS[re].of === code && log.DUELS[re].guest === aId, 'the server knows it is a rematch');
    // the picture of the first duel
    await closeAll(A); await A.evaluate(c => dlOpen(c), code); await until(() => A.$('.dl[data-state="done"]'));
    await A.click('[data-dlimg]'); await A.waitForTimeout(1800);
    ok(await soon(async () => (await A.$eval('.share-card img', n => n.naturalWidth === 1080 && n.naturalHeight === 1350).catch(() => false))), 'the result picture (1080×1350)');
    await shot(A, 'd10_picture_pc');
    await closeAll(A);
    // the home card while the rematch runs
    await go(A, 'home', 1500);
    ok(!!(await until(() => A.$eval('.dl-card', n => /찌릿 듀얼/.test(n.textContent) && /감성돔러버 님과 대결 중/.test(n.textContent)))), 'home: the duel card while it runs');
    await shot(A, 'd11_home_card');
    // the record
    await shift(re, -11 * 60e3);
    await A.evaluate(() => dlLoad(true)); await A.waitForTimeout(800); await closeAll(A);
    await A.evaluate(() => dlHub());
    ok(!!(await until(() => A.$eval('.dl-hub .dl-rec-n', n => /1\s*승/.test(n.textContent) && /1\s*무/.test(n.textContent)))), 'my record: 1 win, 1 draw (the rematch nobody fished)');
    const hist = await A.$$eval('.dl-hist li', ns => ns.map(n => n.textContent.replace(/\s+/g, ' ')));
    ok(hist.length === 2 && hist.some(h => /^승감성돔러버275 : 180/.test(h)) && hist.some(h => /^무감성돔러버0 : 0/.test(h)), 'the last duels with the scores ' + JSON.stringify(hist));
    await closeAll(A);

    /* ---------- English, and a server without 0032 ---------- */
    await B.evaluate(() => { setLang('en'); rerender(); }); await B.waitForTimeout(1500); await closeAll(B);
    await B.evaluate(() => dlHub()); await B.waitForTimeout(600);
    ok(await soon(async () => (await B.$eval('.dl-hub', n => /A 1:1 fishing duel with a friend/.test(n.textContent) && /Make a challenge/.test(n.textContent)))), 'English: the hub');
    await closeAll(B);
    await fetch(SRV + '/__sb/feature?duel=0');
    const D = await mk('D'); await onboard(D, '옛서버');
    ok(await soon(async () => (!!(await toLive(D)))), 'old server: the live map');
    ok(!!(await until(() => D.evaluate(() => DL.off && $('#lv-dl').hidden), 6000)), 'no 0032 on the server: the swords button stays away');
    await fetch(SRV + '/__sb/feature?duel=1');
  } catch (e) { logs.push('CRASH ' + e.stack); fails.push('crash'); }
  await b.close();
  console.log(logs.join('\n'));
  console.log(fails.length ? `FAILED ${fails.length}` : 'ALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
