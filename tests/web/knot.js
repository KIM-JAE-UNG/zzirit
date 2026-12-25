// 찌릿 매듭 교실: the home card (a knot tying itself, the knot for a fish in season, 0/4 tied), the list (four knots, the
// fish of this month with their knot), watching (the steps play by themselves, pause, next, back, a step tapped, the arrow
// keys, the tied knot at the end), tying it yourself (the clock starts only at the glowing dot, a finger that wanders off
// does not move on, each traced step moves on, pull to snug: the button or a swipe, the time, the stars, the best kept on
// this device), the keyboard (hold the right arrow, Enter pulls), the dare link (only the knot, the time and the nickname),
// a friend on a phone who opens it and wins, a broken link, the picture (1080×1350), Escape, the phone (all on screen, no
// sideways scroll), English, calm motion. The helper: "감성돔 매듭은?", a knot by name, all knots, and the knot line in a
// how-to answer. Run with a fresh fake server up (node web/server.js). Shots: tests/out/knot/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/knot/'; fs.mkdirSync(OUT, { recursive: true });
const WN = (fs.readFileSync(__dirname + '/../../index.html', 'utf8').match(/WHATS_NEW = '([^']+)'/) || [])[1] || '';
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const logs = [], fails = []; const ok = (c, m) => { logs.push((c ? '✓ ' : '✗ ') + m); if (!c) fails.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
    const mk = async (name, phone, locale = 'ko-KR', extra = {}, hash = '#home') => {
      const ctx = await b.newContext(Object.assign(phone ? { userAgent: IOS, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale } : { viewport: { width: 1360, height: 900 }, locale }, extra));
      await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); localStorage.setItem('eosin.liveSnd', 'false'); } catch (e) { } }, WN);
      await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
      await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      await ctx.route(/open-meteo\.com/, r => r.abort());
      await ctx.route('https://tnvzckfssjocgtmlxkii.supabase.co/functions/v1/**', r => r.fulfill({ contentType: 'application/json', body: '{}' }));
      const p = await ctx.newPage();
      p.on('pageerror', e => { logs.push(name + ' PAGEERROR: ' + e.message); fails.push(name + ' pageerror ' + e.message); });
      await p.goto('http://127.0.0.1:8768/index.html' + hash); await p.waitForTimeout(1600);
      return p;
    };
    const shot = (p, n) => p.screenshot({ path: OUT + n + '.png' });
    const onboard = async (p, nick, tap) => {
      const c = p.locator('[data-act="onboard"]:visible').first(); if (tap) await c.tap(); else await c.click(); await p.waitForTimeout(500);
      await p.fill('#pf-nick', nick); const n = (await p.$('#onb-noid')) ? '#onb-noid' : '#onb-go'; if (tap) await p.locator(n).tap(); else await p.click(n); await p.waitForTimeout(1500);
    };
    const go = async (p, h, w = 900) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(w); };
    // trace the current step's line with the mouse (every other point), from its start
    const traceStep = async (p, every = 2) => {
      const pts = await p.evaluate(e => { if (!KN.tr || KN.tr.pullReady || KN.tr.done) return null; const m = KN.svg.getScreenCTM(); return KN.tr.pts.slice(KN.tr.i).filter((_, i, a) => i % e === 0 || i === a.length - 1).map(q => ({ x: q.x * m.a + m.e, y: q.y * m.d + m.f })); }, every);
      if (!pts) return false;
      await p.mouse.move(pts[0].x, pts[0].y); await p.mouse.down();
      for (const q of pts) await p.mouse.move(q.x, q.y);
      await p.mouse.up(); await p.waitForTimeout(60); return true;
    };
    const traceAll = async p => { for (let g = 0; g < 8; g++) if (!(await traceStep(p))) break; };

    /* ---------- the home card ---------- */
    const A = await mk('A');
    await onboard(A, '매듭왕');
    await go(A, 'home', 1200);
    let r = await A.evaluate(() => { const c = document.querySelector('.kn-card'); if (!c) return null; const top = inSeasonTop(homeRegion(), new Date().getMonth(), 1)[0];
      return { h: /매듭 교실/.test(c.textContent), m: /매듭 0\/4 완성/.test(c.textContent), anim: !!c.querySelector('.kn-loop .kn-live'), k: c.querySelector('[data-knopen]').dataset.knopen, want: top ? knFor(SPI[top.id]) : 'clinch', fish: top ? c.textContent.includes(spName(SPI[top.id])) : true }; });
    ok(r && r.h && r.m && r.anim && r.k === r.want && r.fish, 'home: the knot card (a knot tying itself, 0/4, the knot for the fish in season)');
    await A.$eval('.kn-card', n => n.scrollIntoView({ block: 'center' })); await A.waitForTimeout(2500); await shot(A, 'a01_card_pc');
    r = await A.evaluate(() => ({ lure: knFor(SPI.suzuki), float: knFor(SPI.kurodai), def: knFor({ me: ['surf'] }) }));
    ok(r.lure === 'palomar' && r.float === 'uni' && r.def === 'clinch', 'the knot for a fish: lures → Palomar, floats → uni, the rest → clinch');

    /* ---------- the list ---------- */
    await A.click('.kn-card [data-knopen=""]');
    ok(!!(await until(() => A.$('#kn .kn-menu'))), 'all knots: the knot school opens on the list');
    r = await A.evaluate(() => ({ tiles: document.querySelectorAll('.kn-tile').length, mini: document.querySelectorAll('.kn-tile .kn-mini').length, str: /85–95%/.test(document.querySelector('.kn-grid').textContent), sf: document.querySelectorAll('.kn-sf').length, priv: /매듭·시간·닉네임만/.test(document.querySelector('.kn-priv').textContent), names: ['개량 클린치 매듭', '팔로마 매듭', '유니 매듭', '8자 고리 매듭'].every(n => document.querySelector('.kn-grid').textContent.includes(n)) }));
    ok(r.tiles === 4 && r.mini === 4 && r.str && r.names, 'four knots, each with its finished picture, what it is for and its strength');
    ok(r.sf >= 1 && r.priv, 'this month\'s fish with their knots; what stays on the device');
    await shot(A, 'a02_menu_pc');

    /* ---------- watching ---------- */
    await A.click('[data-knk="clinch"]');
    ok(!!(await until(() => A.$('.kn-knot.m-learn'))), 'a knot opens in watch mode');
    r = await A.evaluate(() => ({ steps: document.querySelectorAll('#kn-steps li').length, on: document.querySelector('#kn-steps li.on b').textContent, segs: KN.segs.length, info: document.querySelectorAll('.kn-info li').length, tip: /침으로 적셔야/.test(document.querySelector('.kn-tip').textContent), sn: document.querySelector('#kn-sn').textContent }));
    ok(r.steps === 5 && r.on === '1' && r.segs > 10 && r.info === 3 && r.tip && r.sn === '1 / 5', `the steps (5), the drawing (${r.segs} pieces), strength / use / lines and a tip`);
    const p0 = await A.evaluate(() => KN.p); await A.waitForTimeout(500); const p1 = await A.evaluate(() => KN.p);
    ok(p1 > p0, 'the line draws itself');
    ok(await soon(async () => (await A.evaluate(() => { const s = KN.segs.find(x => x.st === 0); return s && s.ls[0].style.visibility === 'visible' && KN.head.style.visibility === 'visible'; }))), 'the drawn line shows, with a glowing head');
    await A.waitForTimeout(900); await shot(A, 'a03_watch_pc');
    ok(!!(await until(() => A.evaluate(() => KN.step >= 1), 6000)), 'it moves on to the next step by itself');
    ok(await soon(async () => (await A.evaluate(() => document.querySelector('#kn-steps li.on b').textContent === String(KN.step + 1) && document.querySelector('#kn-steps li.done') !== null))), 'the step list follows');
    await A.click('[data-knplay]'); const s1 = await A.evaluate(() => [KN.step, KN.p]); await A.waitForTimeout(700);
    ok(await soon(async () => (await A.evaluate(s => !KN.play && KN.step === s[0] && KN.p === s[1], s1))), 'pause stops it');
    await A.click('[data-knnext]'); ok(await soon(async () => (await A.evaluate(s => KN.step === s + 1 && KN.p === 0, s1[0]))), 'next: one step on');
    await A.click('[data-knprev]'); ok(await soon(async () => (await A.evaluate(s => KN.step === s, s1[0]))), 'back: one step back');
    await A.keyboard.press('ArrowRight'); ok(await soon(async () => (await A.evaluate(s => KN.step === s + 1, s1[0]))), 'the right arrow: next step');
    await A.keyboard.press('ArrowLeft'); ok(await soon(async () => (await A.evaluate(s => KN.step === s, s1[0]))), 'the left arrow: back');
    await A.click('[data-knstep="4"]'); await A.waitForTimeout(800);
    r = await A.evaluate(() => ({ st: KN.step, tied: KN.tied, live: +KN.live.style.opacity, tg: +KN.tiedG.style.opacity }));
    ok(r.st === 4 && r.tied === 1 && r.live === 0 && r.tg === 1, 'the last step: the line squeezes into the finished knot');
    await shot(A, 'a04_tied_pc');
    await A.click('[data-knstep="1"]'); ok(await soon(async () => (await A.evaluate(() => KN.step === 1 && KN.tied === 0 && +KN.live.style.opacity === 1))), 'a step tapped: back to that step');
    await A.click('[data-knslow]'); ok(await soon(async () => (await A.$eval('[data-knslow]', n => n.getAttribute('aria-pressed') === 'true') && await A.evaluate(() => KN.slow))), 'slow');
    // the other knots draw too
    for (const k of ['palomar', 'uni', 'eight']) {
      await A.evaluate(x => knShow(x, 'learn'), k); await A.waitForTimeout(200);
      r = await A.evaluate(() => ({ n: document.querySelectorAll('#kn-steps li').length, segs: KN.segs.filter(s => s.st >= 0).length, len: KN.segs.every(s => s.len > 5) }));
      ok(r.n >= 4 && r.segs >= 3 && r.len, `${k}: steps and a drawing`);
    }
    await A.evaluate(() => knShow('palomar', 'learn')); await A.click('[data-knstep="1"]'); await A.waitForTimeout(400); await shot(A, 'a05_palomar_pc');

    /* ---------- tying it yourself ---------- */
    await A.evaluate(() => knShow('clinch', 'learn')); await A.waitForTimeout(200);
    await A.click('.kn-tabs [data-knmode="trace"]');
    ok(!!(await until(() => A.$('.kn-knot.m-trace'))), 'the tab: tie it');
    r = await A.evaluate(() => ({ g: KN.segs.filter(s => s.st === 0 && s.guide && s.guide.style.visibility === 'visible').length, g1: KN.segs.filter(s => s.st === 1 && s.guide && s.guide.style.visibility === 'visible').length, hint: /빛나는 점/.test(document.querySelector('.kn-hint').textContent), step: /1\/5/.test(document.querySelector('.kn-tstep').textContent), time: document.querySelector('#kn-time').hidden }));
    ok(r.g > 0 && r.g1 === 0 && r.hint && r.step && r.time, 'step 1: only its line is dotted, the hint, no clock yet');
    await shot(A, 'a06_trace_pc');
    // pressing far from the dot does not start
    const box = await A.$eval('#kn-stage', n => { const r = n.getBoundingClientRect(); return { x: r.right - 30, y: r.bottom - 30 }; });
    await A.mouse.move(box.x, box.y); await A.mouse.down(); await A.mouse.move(box.x - 40, box.y - 10); await A.mouse.up();
    ok(await soon(async () => (await A.evaluate(() => !KN.tr.started && KN.tr.i === 0))), 'pressing away from the glowing dot does not start the clock');
    // the first stretch only, then wander off: no further
    const pts = await A.evaluate(() => { const m = KN.svg.getScreenCTM(); return KN.tr.pts.slice(0, 6).map(q => ({ x: q.x * m.a + m.e, y: q.y * m.d + m.f })); });
    await A.mouse.move(pts[0].x, pts[0].y); await A.mouse.down(); for (const q of pts) await A.mouse.move(q.x, q.y);
    const i1 = await A.evaluate(() => KN.tr.i);
    await A.mouse.move(pts[5].x - 200, pts[5].y - 150, { steps: 4 }); await A.mouse.up();
    ok(await soon(async () => (await A.evaluate(i => KN.tr.started && KN.tr.i === i && i > 0 && !document.querySelector('#kn-time').hidden, i1))), 'following the line moves on and starts the clock; wandering off does not');
    await A.waitForTimeout(300);
    await traceStep(A);
    r = await A.evaluate(() => ({ s: KN.step, i: KN.tr.i, t: document.querySelector('.kn-tstep').textContent }));
    ok(r.s === 1 && r.i < 20 && /2\/5/.test(r.t), 'one step traced: the next one (the finger can go straight on) ' + JSON.stringify(r));
    await traceStep(A); await A.waitForTimeout(200); await shot(A, 'a07_trace2_pc');
    await traceAll(A);
    r = await A.evaluate(() => ({ pull: KN.tr.pullReady, btn: !!document.querySelector('[data-knpull]'), done: KN.tr.done }));
    ok(r.pull && r.btn && !r.done, 'all steps traced: pull it tight');
    await shot(A, 'a08_pull_pc');
    await A.click('[data-knpull]');
    ok(!!(await until(() => A.$('.kn-res'), 3000)), 'pulled: the result');
    r = await A.evaluate(() => ({ t: document.querySelector('.kn-res-t b').textContent, ms: KN.run.ms, st: document.querySelectorAll('.kn-res-st .kn-stars i.y').length, best: knBest('clinch'), first: /첫 매듭/.test(document.querySelector('.kn-res').textContent), tied: KN.tied > 0 }));
    ok(+r.t > 0 && r.best === r.ms && r.st >= 1 && r.st <= 3 && r.first && r.tied, `the time (${r.t}s), ${r.st} stars, kept as my best`);
    await A.waitForTimeout(800); await shot(A, 'a09_result_pc');
    ok(await soon(async () => (await A.evaluate(() => knStars('clinch', 13000) === 3 && knStars('clinch', 20000) === 2 && knStars('clinch', 40000) === 1))), 'stars: under the par 3, a bit over 2, slow 1');
    ok(await soon(async () => (await A.evaluate(() => { const a = knSave('uni', 20000), b2 = knSave('uni', 25000), c = knSave('uni', 15000); return a.best && !b2.best && c.best && c.was === 20000 && knBest('uni') === 15000; }))), 'a slower time does not replace the best; a faster one does');
    // the dare link
    await A.click('[data-knsend]');
    const link = await until(() => A.$eval('.qz-sendbox code', n => n.textContent).catch(() => null), 3000);
    ok(!!link && new RegExp('#knot=clinch-\\d+-' + encodeURIComponent('매듭왕').replace(/%/g, '%') + '$').test(link), 'the dare link: only the knot, the time and the nickname (' + link + ')');
    await until(() => A.$('.modal-wrap.in'), 3000); // (the box listens for Escape once it has come in; a finger is never that quick)
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    ok(await soon(async () => (!!(await A.$('#kn .kn-res')) && !(await A.$('.modal-wrap.in')))), 'Escape closes the link box first');
    // the picture
    r = await A.evaluate(async () => { const bl = await knBlob(KN.run); const im = await createImageBitmap(bl); return { w: im.width, h: im.height, size: bl.size }; });
    ok(r.w === 1080 && r.h === 1350 && r.size > 20000, `the picture to share is 1080×1350 (${r.size} bytes)`);
    // the keyboard: hold the right arrow, Enter pulls; the swipe pulls too
    await A.click('.kn-res [data-knmode="trace"]'); await A.waitForTimeout(200);
    await A.focus('#kn-stage'); await A.keyboard.down('ArrowRight');
    await until(() => A.evaluate(() => KN.tr.pullReady), 20000); await A.keyboard.up('ArrowRight');
    ok(await soon(async () => (await A.evaluate(() => KN.tr.pullReady && KN.tr.started))), 'holding the right arrow runs along every step');
    await A.keyboard.press('Enter');
    ok(!!(await until(() => A.$('.kn-res'), 3000)), 'Enter pulls it tight');
    await A.evaluate(() => knShow('eight', 'trace')); await A.waitForTimeout(150);
    await traceAll(A);
    const sb = await A.$eval('#kn-stage', n => { const r = n.getBoundingClientRect(); return { x: r.left + r.width * .3, y: r.top + r.height * .5 }; });
    await A.mouse.move(sb.x, sb.y); await A.mouse.down(); await A.mouse.move(sb.x + 150, sb.y, { steps: 6 }); await A.mouse.up();
    ok(!!(await until(() => A.$('.kn-res'), 3000)), 'a swipe to the right pulls it tight (the figure-8 loop by mouse)');
    ok(await soon(async () => (await A.evaluate(() => knMastered() === 3))), 'three knots tied (clinch, uni kept above, figure-8)');
    // Escape: the knot → the list → closed
    await A.keyboard.press('Escape'); await A.waitForTimeout(200);
    ok(await soon(async () => (!!(await A.$('.kn-menu')))), 'Escape: back to the list');
    ok(await soon(async () => (await A.evaluate(() => /매듭 3\/4 완성/.test(document.querySelector('.kn-mbar').textContent) && document.querySelectorAll('.kn-tile .best').length === 3))), 'the list shows 3/4 and my best times');
    await A.keyboard.press('Escape'); await A.waitForTimeout(400);
    ok(await soon(async () => (!(await A.$('#kn')))), 'Escape again: closed');
    ok(await soon(async () => (await A.evaluate(() => /매듭 3\/4 완성/.test(document.querySelector('.kn-card').textContent) && document.querySelectorAll('.kn-card .kn-c-m i.y').length === 3))), 'the home card counts the knots I can tie');

    /* ---------- the helper ---------- */
    await A.click('.ad-c-ask'); await until(() => A.$('#ad-q'));
    const ask = async (p, q) => { await p.fill('#ad-q', q); await p.press('#ad-q', 'Enter'); await until(() => p.evaluate(() => !$('#ad-typing') && !AD.busy), 6000); await p.waitForTimeout(150);
      return p.evaluate(() => { const m = [...document.querySelectorAll('.ad-msg.a')].pop(); return { text: m.querySelector('.ad-body > p').textContent, kn: [...m.querySelectorAll('[data-knopen]')].map(n => n.dataset.knopen) }; }); };
    r = await ask(A, '감성돔 매듭은?');
    ok(/감성돔에는 유니 매듭/.test(r.text) && r.kn.join() === 'uni', 'helper: "감성돔 매듭은?" → the uni knot card');
    r = await ask(A, '팔로마 매듭 알려줘');
    ok(/팔로마 매듭/.test(r.text) && /90–95%/.test(r.text) && r.kn.join() === 'palomar', 'helper: a knot by name');
    r = await ask(A, '매듭 묶는 법');
    ok(r.kn.length === 4, 'helper: all four knots');
    r = await ask(A, 'which knot for japanese sea bass');
    ok(r.kn.join() === 'palomar', 'helper in English words: a knot for sea bass (lures) → Palomar');
    r = await ask(A, '감성돔 채비 알려줘');
    ok(await soon(async () => (await A.evaluate(() => { const m = [...document.querySelectorAll('.ad-msg.a')].pop(); const b2 = m.querySelector('.ad-knlink'); return b2 && b2.dataset.knopen === 'uni' && /추천 매듭/.test(m.textContent); }))), 'a how-to answer names the knot to use');
    await shot(A, 'a10_helper_pc');
    await A.click('.ad-msg.a:last-child .ad-knlink');
    ok(!!(await until(() => A.$('#kn .kn-knot.m-learn'))) && !(await A.$('.ad-wrap.in')) && await A.evaluate(() => KN.k === 'uni'), 'the knot opens from the helper (the helper closes)');
    await A.keyboard.press('Escape'); await A.keyboard.press('Escape'); await A.waitForTimeout(300);

    // the fish guide and the tackle page name the knot too
    await A.evaluate(() => openSpecies('kurodai')); await until(() => A.$('.modal-wrap.in .kn-rec'));
    ok(await soon(async () => (await A.$eval('.modal-wrap.in .kn-rec', n => n.dataset.knopen === 'uni' && /유니 매듭/.test(n.textContent)).catch(() => false))), 'the fish guide: the knot to use for black porgy');
    await A.click('.modal-wrap.in .kn-rec');
    ok(!!(await until(() => A.$('#kn .kn-knot'))) && await A.evaluate(() => KN.k === 'uni' && !document.querySelector('.modal-wrap.in')), 'it opens the knot (the fish guide closes)');
    await A.evaluate(() => knClose()); await A.waitForTimeout(300);
    await A.evaluate(() => { S.tackleSp = 'suzuki'; }); await go(A, 'tackle', 1200);
    ok(await soon(async () => (await A.$eval('.tk-res .kn-rec', n => n.dataset.knopen === 'palomar').catch(() => false))), 'the tackle page: the Palomar for sea bass');
    await A.$eval('.tk-res .kn-rec', n => n.scrollIntoView({ block: 'center' })); await shot(A, 'a11_tackle_pc');

    /* ---------- a friend on a phone opens the dare and wins ---------- */
    const F = await mk('F', true, 'ko-KR', {}, '#knot=palomar-60000-' + encodeURIComponent('매듭왕'));
    ok(!!(await until(() => F.$('#kn .kn-chb'))), 'the dare link opens the knot with the dare');
    r = await F.evaluate(() => ({ t: document.querySelector('.kn-chb').textContent, k: KN.k, tied: KN.tied, hash: location.hash }));
    ok(/매듭왕 님의 매듭 도전장/.test(r.t) && /팔로마 매듭 · 600\.0초/.test(r.t) && r.k === 'palomar' && r.tied === 1 && r.hash === '#home', 'the dare: who, which knot, their time, the finished knot shown');
    await shot(F, 'b01_dare_phone');
    ok(await soon(async () => (await reachable(F, '.kn-acts .btn-primary') === 'ok')), 'the phone: the take-the-dare button can be pressed');
    await F.locator('.kn-acts .btn-primary').tap();
    ok(!!(await until(() => F.$('.kn-knot.m-trace'))) && /600\.0초를 넘어/.test(await F.$eval('.kn-chline', n => n.textContent)), 'tying it, with the time to beat');
    r = await F.evaluate(() => { const s = document.querySelector('#kn-stage').getBoundingClientRect(); return { top: s.top, bot: s.bottom, w: s.width, sx: document.documentElement.scrollWidth <= innerWidth + 1 }; });
    ok(r.top >= 0 && r.bot <= 844 && r.w > 340 && r.sx, 'the phone: the picture fits the screen, no sideways scroll');
    await shot(F, 'b02_trace_phone');
    await traceStep(F); await F.waitForTimeout(200); await shot(F, 'b03_trace2_phone');
    await traceAll(F);
    ok(await soon(async () => (await reachable(F, '[data-knpull]') === 'ok')), 'the phone: the pull button can be pressed');
    await F.locator('[data-knpull]').tap();
    ok(!!(await until(() => F.$('.kn-vs.win'), 3000)), 'faster than the friend: a win');
    await F.waitForTimeout(900); await shot(F, 'b04_win_phone');
    ok(await soon(async () => (await reachable(F, '.kn-res [data-knsend]') === 'ok')), 'the phone: send a dare back can be pressed');
    // a slow time loses
    await F.evaluate(() => { KN.ch = { k: 'uni', ms: 1500, n: '번개' }; knShow('uni', 'trace'); }); await F.waitForTimeout(150);
    await traceAll(F); await F.locator('[data-knpull]').tap();
    ok(!!(await until(() => F.$('.kn-vs.lose'), 3000)) && /번개 님보다/.test(await F.$eval('.kn-vs', n => n.textContent)), 'slower than the friend: a loss');
    // the list on the phone
    await F.evaluate(() => { KN.ch = null; knMenu(); }); await F.waitForTimeout(200);
    r = await F.evaluate(() => ({ sx: document.documentElement.scrollWidth <= innerWidth + 1, cols: getComputedStyle(document.querySelector('.kn-grid')).gridTemplateColumns.split(' ').length }));
    ok(r.sx && r.cols === 2, 'the phone: the list in two columns, no sideways scroll');
    await shot(F, 'b05_menu_phone');
    await F.evaluate(() => knShow('clinch', 'learn')); await F.waitForTimeout(1200); await shot(F, 'b06_watch_phone');
    ok(await soon(async () => (await reachable(F, '[data-knplay]') === 'ok' && await reachable(F, '[data-knnext]') === 'ok')), 'the phone: play and next can be pressed');
    await F.evaluate(() => knClose()); await go(F, 'home', 800);
    await F.$eval('.kn-card', n => n.scrollIntoView({ block: 'center' })); await F.waitForTimeout(2600); await shot(F, 'b07_card_phone');
    ok(await soon(async () => (await reachable(F, '.kn-card [data-knopen]') === 'ok')), 'the phone: the home card button can be pressed');
    // a broken link
    const X = await mk('X', true, 'ko-KR', {}, '#knot=nope-12');
    ok(!!(await until(() => X.$('#kn .kn-menu'))) && !!(await until(() => X.evaluate(() => /도전장 링크가 맞지 않아요/.test(document.body.textContent)))), 'a broken link: a note, and the list');
    ok(await soon(async () => (await X.evaluate(() => knParse('clinch-10') === null && knParse('clinch-99999999') === null && knParse('fly-500') === null && knParse('uni-500-%3Cb%3E').n === 'b'))), 'the link is checked (too fast, too long, unknown knot, odd names)');

    /* ---------- English, calm motion ---------- */
    const E = await mk('E', false, 'en-US', { reducedMotion: 'reduce' });
    await E.evaluate(() => { if (S.li !== 1) { setLang('en'); rerenderSoon(); } }); await E.waitForTimeout(800);
    await E.evaluate(() => knOpen('palomar')); await E.waitForTimeout(600);
    r = await E.evaluate(() => ({ t: document.querySelector('.kn-knot').textContent, play: KN.play, p: KN.p }));
    ok(/Pass the loop over the whole hook/.test(r.t) && /Strength kept/.test(r.t), 'English: the steps and the facts');
    await E.waitForTimeout(500);
    ok(await soon(async () => (await E.evaluate(p0 => !KN.play && KN.p === p0, r.p))), 'calm motion: nothing plays by itself');
    await E.click('[data-knnext]'); await E.click('[data-knnext]'); await E.click('[data-knnext]');
    ok(await soon(async () => (await E.evaluate(() => KN.step === 3 && KN.tied === 1))), 'calm motion: the finished knot shows at once');
    await shot(E, 'c01_english_pc');
  } catch (e) { fails.push('CRASH ' + e.stack); logs.push('CRASH ' + e.stack); }
  await b.close();
  console.log(logs.join('\n'));
  console.log(fails.length ? `\nFAILED ${fails.length}` : '\nALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
