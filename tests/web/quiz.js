// 찌릿 물고기 퀴즈 and the helper's new answers. The quiz: the same ten questions for everyone on a day (and different ones the
// next day), the kinds (shadows, look-alikes, sting or poison, the Korean keep size, the double-point boss), four distinct
// choices whose wrong ones are look-alikes or the same build; the home card (today's first shadow, then my result and the
// streak); playing (the clock, a right answer, a wrong one, running out of time, the combo, the number keys), the end (the
// grade, the dots, the fish I missed open the fish guide, kept once a day, a practice round is not kept), the dare link
// (only the day, the score and the nickname) and a friend on a phone who opens it, plays the same ten and wins, a broken
// link, the picture to share (1080×1350), Escape, the phone (everything on screen), English, calm motion.
// The helper: "can I go tomorrow?" (a storm: stay ashore), the weekend, today, with tiles and a 7-day strip; my own catches
// (the biggest, how many of one kind, none yet). Run with a fresh fake server up (node web/server.js). Shots: tests/out/quiz/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/quiz/'; fs.mkdirSync(OUT, { recursive: true });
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
// the weather for the helper: day 1 (tomorrow) is a storm, the rest calm-ish
const DAYS = [...Array(7)].map((_, i) => new Date(Date.now() + 9 * 3600e3 + i * 864e5).toISOString().slice(0, 10));
const WIND = [3, 14, 5, 3, 1.5, 3, 4], GUST = [5, 21, 8, 5, 3, 5, 6], WAVE = [.4, 3.2, 1.1, .5, .2, .4, .6], RAIN = [10, 90, 30, 10, 0, 10, 20];
const hourly = f => ({ time: DAYS.flatMap(d => [...Array(24)].map((_, h) => `${d}T${String(h).padStart(2, '0')}:00`)), ...f });
const FC = () => ({ utc_offset_seconds: 32400, daily: { time: DAYS, weather_code: [1, 95, 3, 1, 0, 2, 3], temperature_2m_max: DAYS.map(() => 14), temperature_2m_min: DAYS.map(() => 6), sunrise: DAYS.map(d => d + 'T07:10'), sunset: DAYS.map(d => d + 'T17:15') },
  hourly: hourly({ wind_speed_10m: DAYS.flatMap((_, i) => Array(24).fill(WIND[i])), wind_gusts_10m: DAYS.flatMap((_, i) => Array(24).fill(GUST[i])), precipitation_probability: DAYS.flatMap((_, i) => Array(24).fill(RAIN[i])) }),
  current: { temperature_2m: 12, weather_code: 1, wind_speed_10m: 3, wind_direction_10m: 300, wind_gusts_10m: 5 } });
const MC = () => ({ utc_offset_seconds: 32400, hourly: hourly({ wave_height: DAYS.flatMap((_, i) => Array(24).fill(WAVE[i])) }), current: { wave_height: .4, sea_surface_temperature: 16 } });
const Y = new Date().getFullYear();
const CATCHES = [
  { id: 'q1', sp: 'kurodai', len: 32, ts: Date.parse(`${Y}-03-14T06:10:00+09:00`), st: 'ok' },
  { id: 'q2', sp: 'kurodai', len: 41.5, ts: Date.parse(`${Y}-04-02T05:40:00+09:00`), st: 'ok' },
  { id: 'q3', sp: 'kurodai', len: 38, ts: Date.parse(`${Y}-04-20T16:20:00+09:00`), st: 'ok' },
  { id: 'q4', sp: 'mebaru', len: 22, ts: Date.parse(`${Y}-05-20T20:30:00+09:00`), st: 'ok' },
  { id: 'q5', sp: 'ishidai', len: 48, ts: Date.parse(`${Y}-08-09T07:00:00+09:00`), st: 'ok' }
];
(async () => {
  const b = await chromium.launch();
  try {
    const asked = [];
    const mk = async (name, phone, locale = 'ko-KR', extra = {}, hash = '#home') => {
      const ctx = await b.newContext(Object.assign(phone ? { userAgent: IOS, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale } : { viewport: { width: 1360, height: 900 }, locale }, extra));
      await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); localStorage.setItem('eosin.liveSnd', 'false'); } catch (e) { } }, WN);
      await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
      await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      await ctx.route('https://api.open-meteo.com/**', r => { asked.push(r.request().url()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(FC()) }); });
      await ctx.route('https://marine-api.open-meteo.com/**', r => { asked.push(r.request().url()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(MC()) }); });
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
    // answer the current question: right, wrong or by a key; then wait for the next one
    const answer = async (p, how = 'right', tap) => {
      const i0 = await p.evaluate(() => QZ.run.i);
      const pick = await p.evaluate(h => { const q = QZ.run.q[QZ.run.i]; return h === 'right' ? q.a : (q.a + 1) % q.ch.length; }, how);
      if (tap) await p.locator(`[data-qzch="${pick}"]`).tap(); else await p.click(`[data-qzch="${pick}"]`);
      await until(() => p.evaluate(i => !QZ.run || QZ.run.i > i || QZ.view === 'end', i0), 5000);
      await p.waitForTimeout(150);
    };

    /* ---------- the questions: the same for a day, different the next ---------- */
    const A = await mk('A');
    let r = await A.evaluate(() => {
      const a = qzMake('2026-12-06'), b2 = qzMake('2026-12-06'), c = qzMake('2026-12-07');
      const okCh = a.every(q => new Set(q.ch).size === q.ch.length && q.a >= 0 && q.a < q.ch.length);
      const kinds = a.map(q => q.k).join(',');
      const ids = new Set(a.map(q => q.id));
      const sil = a.filter(q => ['sil', 'pic', 'boss'].includes(q.k));
      const near = sil.every(q => q.ch.filter(id => id !== q.id).some(id => (SPI[q.id].lk || []).includes(id) || SPI[id].sh === SPI[q.id].sh || (SPI[id].lk || []).includes(q.id)));
      const tox = a.find(q => q.k === 'tox'), lg = a.find(q => q.k === 'legal'), boss = a.find(q => q.k === 'boss');
      // over many days the poison question is sometimes yes and sometimes no
      const ys = [...Array(20)].map((_, i) => qzMake('2027-01-' + String(i + 1).padStart(2, '0')).find(q => q.k === 'tox').a);
      return { same: JSON.stringify(a) === JSON.stringify(b2), diff: JSON.stringify(a) !== JSON.stringify(c), n: a.length, okCh, kinds, uniq: ids.size === 10, near,
        tox: tox.ch.join() === 'yes,no' && tox.a === (SPI[tox.id].tox > 0 ? 0 : 1), legal: lg.ch.length === 4 && +lg.ch[lg.a] === SPI[lg.id].lg.min && lg.ch.every(v => +v >= 5),
        boss: SPI[boss.id].r >= 4, korean: a.every(q => ['KW', 'KS', 'KE', 'KJ', 'KF'].some(k => SPI[q.id].ab[k])), both: ys.includes(0) && ys.includes(1) };
    });
    ok(r.same && r.diff && r.n === 10, 'the same ten questions for a day, different ones the next day');
    ok(r.okCh && r.uniq, 'four (or two) distinct choices, ten different fish');
    ok(r.kinds === 'sil,sil,pic,sil,tox,sil,pic,legal,sil,boss', 'the kinds: shadows, look-alikes, sting or poison, the keep size, the boss last');
    ok(r.near, 'the wrong names are look-alikes or fish of the same build');
    ok(r.tox && r.both, 'the sting-or-poison question: yes/no from the fish guide (both answers happen)');
    ok(r.legal && r.boss && r.korean, 'the keep size is the Korean rule, the boss is a rare fish, all fish of Korean waters');

    /* ---------- the home card ---------- */
    await onboard(A, '퀴즈왕');
    await go(A, 'home', 1200);
    r = await A.evaluate(() => { const c = document.querySelector('.qz-card'); return c && { no: /#\d+/.test(c.textContent), sil: !!c.querySelector('img.sil'), h: /이 그림자는 누구일까요/.test(c.textContent), q: c.querySelector('.qz-c-q').textContent === '?' }; });
    ok(r && r.no && r.sil && r.h && r.q, 'home: the quiz card with today\'s number and today\'s first shadow');
    await A.$eval('.qz-card', n => n.scrollIntoView({ block: 'center' })); await A.waitForTimeout(300); await shot(A, 'a01_card_pc');
    ok(await soon(async () => (await A.evaluate(() => { const s = SPI[qzMake(qzToday())[0].id]; return document.querySelector('.qz-card img').src === FD.thumb(s, 220, 120); }))), 'the shadow on the card is the first question of today');

    /* ---------- playing ---------- */
    await A.click('.qz-card [data-qzopen]');
    ok(!!(await until(() => A.$('#qz .qz-intro'))), 'the card opens the quiz (an intro first)');
    ok(await soon(async () => (await A.$eval('.qz-intro', n => /오늘의 물고기 퀴즈/.test(n.textContent) && /10문제/.test(n.textContent) && n.querySelectorAll('.qz-rules li').length === 3 && /날짜·점수·닉네임만/.test(n.textContent)))), 'the intro: the rules and what a dare link holds');
    await shot(A, 'a02_intro_pc');
    await A.click('[data-qzgo="day"]');
    ok(!!(await until(() => A.$('.qz-q'))), 'start: the first question');
    r = await A.evaluate(() => ({ n: document.querySelector('.qz-n').textContent, btn: document.querySelectorAll('.qz-ch button').length, t: document.querySelector('#qz-timer').classList.contains('on'), ask: document.querySelector('.qz-ask').textContent, sil: QZ.stage.sil, kind: QZ.run.kind, seed: QZ.run.seed === qzToday() }));
    ok(/1\/10/.test(r.n) && r.btn === 4 && r.t && /그림자/.test(r.ask) && r.sil && r.kind === 'day' && r.seed, 'question 1: a shadow, four names, the clock runs');
    await A.waitForTimeout(700); await shot(A, 'a03_question_pc');
    // the clock drains
    const w1 = await A.$eval('#qz-timer i', n => n.getBoundingClientRect().width); await A.waitForTimeout(800);
    const w2 = await A.$eval('#qz-timer i', n => n.getBoundingClientRect().width);
    ok(w2 < w1, 'the clock bar gets shorter');
    // right
    const pick0 = await A.evaluate(() => QZ.run.q[0].a);
    await A.click(`[data-qzch="${pick0}"]`); await A.waitForTimeout(500);
    r = await A.evaluate(() => ({ ok: document.querySelectorAll('.qz-ch button.ok').length, dis: [...document.querySelectorAll('.qz-ch button')].every(b => b.disabled), tip: !document.querySelector('#qz-tip').hidden && /맞았어요/.test(document.querySelector('#qz-tip').textContent), score: QZ.run.score, rev: QZ.stage.rev > 0 }));
    ok(r.ok === 1 && r.dis && r.tip && r.score >= 100 && r.score <= 200 && r.rev, `a right answer: lit, the shadow turns into the fish, points (${r.score})`);
    await shot(A, 'a04_right_pc');
    await until(() => A.evaluate(() => QZ.run.i === 1), 4000);
    // right again: a combo
    await A.waitForTimeout(300);
    await answer(A, 'right');
    ok(await soon(async () => (await A.evaluate(() => QZ.run.combo === 2 && QZ.run.right === 2))), 'two in a row: combo ×2');
    // wrong
    await A.waitForTimeout(200);
    const before = await A.evaluate(() => QZ.run.score);
    const wrongPick = await A.evaluate(() => { const q = QZ.run.q[QZ.run.i]; return (q.a + 1) % q.ch.length; });
    await A.click(`[data-qzch="${wrongPick}"]`); await A.waitForTimeout(450);
    r = await A.evaluate(() => ({ bad: document.querySelectorAll('.qz-ch button.bad').length, ok: document.querySelectorAll('.qz-ch button.ok').length, tip: /아쉬워요/.test(document.querySelector('#qz-tip').textContent), learn: document.querySelector('.qz-learn').textContent.length > 5, combo: QZ.run.combo, score: QZ.run.score }));
    ok(r.bad === 1 && r.ok === 1 && r.tip && r.learn && r.combo === 0 && r.score === before, 'a wrong answer: marked, the right one shown with a line to learn, no points, the combo ends');
    await shot(A, 'a05_wrong_pc');
    await until(() => A.evaluate(() => QZ.run.i === 3), 5000);
    // the number keys
    await A.waitForTimeout(300);
    const k = await A.evaluate(() => QZ.run.q[QZ.run.i].a + 1);
    await A.keyboard.press(String(k)); await A.waitForTimeout(300);
    ok(await soon(async () => (await A.evaluate(() => QZ.run.right === 3 && QZ.run.marks.length === 4))), 'a number key answers');
    await until(() => A.evaluate(() => QZ.run.i === 4), 5000);
    // the poison question (two choices, Y/N)
    ok(await soon(async () => (await A.evaluate(() => QZ.run.q[4].k === 'tox' && document.querySelectorAll('.qz-ch.two button').length === 2 && /독이나 쏘는 가시/.test(document.querySelector('.qz-ask').textContent) && !QZ.stage.sil))), 'the poison question: the fish in colour, yes or no');
    await shot(A, 'a06_tox_pc');
    // running out of time
    await A.evaluate(() => { QZ.run.t0 -= 9700; });
    await A.waitForTimeout(800);
    ok(await soon(async () => (await A.evaluate(() => /시간 끝/.test(document.querySelector('#qz-tip').textContent) && QZ.run.marks[4] === 0))), 'out of time: counted as a miss');
    await until(() => A.evaluate(() => QZ.run.i === 5), 5000);
    for (let i = 5; i < 10; i++) {
      if (i === 7) ok(await soon(async () => (await A.evaluate(() => /몇 cm부터/.test(document.querySelector('.qz-ask').textContent) && [...document.querySelectorAll('.qz-ch button')].every(b => /cm/.test(b.textContent))))), 'the keep-size question: four sizes');
      if (i === 9) { ok(await soon(async () => (await A.evaluate(() => /보스/.test(document.querySelector('.qz-hud').textContent) && /×2/.test(document.querySelector('.qz-hud').textContent)))), 'the last one is the boss (double points)'); await shot(A, 'a07_boss_pc'); }
      await answer(A, 'right');
    }
    ok(!!(await until(() => A.$('.qz-end'), 3000)), 'after ten: the end');
    await A.waitForTimeout(1400);
    r = await A.evaluate(() => ({ grade: document.querySelector('.qz-grade').textContent, dots: document.querySelectorAll('.qz-dots i').length, y: document.querySelectorAll('.qz-dots i.y').length, score: +document.querySelector('#qz-final').textContent.replace(/\D/g, ''), run: QZ.run.score, miss: document.querySelectorAll('.qz-miss [data-qzsp]').length, rec: lsGet('qzRec', null), st: lsGet('qzStreak', null) }));
    ok(r.dots === 10 && r.y === 8 && r.grade === '물고기 박사', `the end: ten dots, 8 right, the grade (${r.grade})`);
    ok(r.score === r.run && r.run > 800, `the score counts up to the total (${r.score})`);
    ok(r.miss === 2, 'the two fish I missed are listed');
    ok(await soon(async () => (r.rec && r.rec.day === (await A.evaluate(() => qzToday())) && r.rec.c === 8 && r.rec.s === r.run && r.rec.m.length === 10 && r.st && r.st.n === 1)), 'today\'s result and a 1-day streak kept on this device');
    await shot(A, 'a08_end_pc');
    // a missed fish opens the guide
    const missId = await A.$eval('.qz-miss [data-qzsp]', n => n.dataset.qzsp);
    await A.click('.qz-miss [data-qzsp]'); await A.waitForTimeout(700);
    ok(await soon(async () => (await A.evaluate(id => !!document.querySelector('.modal-wrap.in') && document.querySelector('.modal-wrap.in').textContent.includes(nameOf(id)), missId))), 'a missed fish opens the fish guide');
    await A.keyboard.press('Escape'); await A.waitForTimeout(400);
    ok(await soon(async () => (!!(await A.$('#qz .qz-end')))), 'Escape closes the guide first, the quiz stays');
    // the dare link
    await A.click('[data-qzsend]'); await A.waitForTimeout(500);
    const link = await A.$eval('.qz-sendbox code', n => n.textContent);
    const run = await A.evaluate(() => ({ s: QZ.run.score, day: qzToday().replace(/-/g, '') }));
    ok(link.includes('#quiz=' + run.day + '-' + run.s + '-8-') && /%ED%80%B4%EC%A6%88%EC%99%95$/.test(link) && !/lat|lng|\d+\.\d{3}/.test(link), 'the dare link holds only the day, the score, the count and the nickname');
    await shot(A, 'a09_send_pc');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    // the picture
    await A.click('[data-qzpic]');
    ok(!!(await until(() => A.$('.share-card img'), 5000)), 'the picture to share opens (computer)');
    await A.waitForTimeout(400);
    const pic = await A.$eval('.share-card img', n => [n.naturalWidth, n.naturalHeight]);
    ok(pic[0] === 1080 && pic[1] === 1350, 'the picture is 1080×1350');
    await shot(A, 'a10_picture_pc');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    // a practice round is not kept
    await A.click('.qz-end [data-qzgo="p"]'); await A.waitForTimeout(300);
    r = await A.evaluate(() => ({ kind: QZ.run.kind, other: QZ.run.q[0].id !== qzMake(qzToday())[0].id || QZ.run.q[1].id !== qzMake(qzToday())[1].id }));
    ok(r.kind === 'p' && r.other, 'a practice round has other questions');
    for (let i = 0; i < 10; i++) await answer(A, 'wrong');
    await until(() => A.$('.qz-end'), 3000);
    ok(await soon(async () => (await A.evaluate(() => lsGet('qzRec', null).c === 8 && /연습/.test(document.querySelector('.qz-end').textContent) && !document.querySelector('[data-qzsend]')))), 'a practice score is not kept (and has no dare link)');
    await A.keyboard.press('Escape'); await A.waitForTimeout(500);
    ok(await soon(async () => (!(await A.$('#qz')))), 'Escape closes the quiz');
    await go(A, 'home', 900);
    r = await A.evaluate(() => { const c = document.querySelector('.qz-card'); return { h: /오늘 8\/10 맞혔어요/.test(c.textContent), dots: c.querySelectorAll('.qz-c-dots i.y').length, st: /1일 연속/.test(c.textContent), sil: !!c.querySelector('img.sil') }; });
    ok(r.h && r.dots === 8 && r.st && !r.sil, 'the home card: today\'s result, the dots and the streak (the fish shown in colour)');
    await A.$eval('.qz-card', n => n.scrollIntoView({ block: 'center' })); await A.waitForTimeout(300); await shot(A, 'a11_card_done_pc');
    // opening again after today's: the button offers practice
    await A.click('.qz-card [data-qzopen]'); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.evaluate(() => !!document.querySelector('.qz-intro [data-qzgo="p"]') && /오늘은 8\/10/.test(document.querySelector('.qz-intro').textContent)))), 'after today\'s quiz the intro offers a practice round');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);

    /* ---------- a friend on a phone opens the dare ---------- */
    const hash = link.slice(link.indexOf('#'));
    const P = await mk('P', true, 'ko-KR', {}, hash);
    ok(!!(await until(() => P.$('#qz .qz-chb'), 5000)), 'the dare link opens the quiz with the dare (no sign-up needed)');
    ok(await soon(async () => (await P.$eval('.qz-chb', (n, s) => /퀴즈왕 님의 도전장/.test(n.textContent) && n.textContent.replace(/\D/g, '').includes(String(s)), run.s))), 'the dare shows the name and the score to beat');
    ok(await soon(async () => (await P.evaluate(() => location.hash === '#home'))), 'the address goes back to home');
    for (const sel of ['[data-qzgo]', '[data-qzclose]']) { const v = await reachable(P, sel); ok(v === 'ok', 'phone: ' + sel + ' can be pressed (' + v + ')'); }
    await shot(P, 'p01_dare_phone');
    await P.locator('[data-qzgo]').tap(); await P.waitForTimeout(500);
    ok(await soon(async () => (await P.evaluate(() => JSON.stringify(QZ.run.q) === JSON.stringify(qzMake(qzToday())) && QZ.run.kind === 'day'))), 'the friend plays the very same ten (and it is their today\'s)');
    for (const i of [0, 1, 2, 3]) { const v = await reachable(P, `[data-qzch="${i}"]`); ok(v === 'ok', 'phone: answer ' + (i + 1) + ' can be pressed (' + v + ')'); }
    ok(await soon(async () => (await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('.qz-panel').getBoundingClientRect().bottom <= innerHeight + 1))), 'phone: nothing spills sideways or off the bottom');
    await P.waitForTimeout(500); await shot(P, 'p02_question_phone');
    await answer(P, 'right', true);
    await P.waitForTimeout(200); await shot(P, 'p03_after_phone');
    for (let i = 1; i < 10; i++) await answer(P, 'right', true);
    await until(() => P.$('.qz-end'), 3000); await P.waitForTimeout(1400);
    r = await P.evaluate(() => ({ vs: (document.querySelector('.qz-cmp') || {}).textContent || '', conf: !!document.querySelector('.qz-conf'), g: document.querySelector('.qz-grade').textContent }));
    ok(/퀴즈왕 님을 .*점 차로 이겼어요/.test(r.vs) && r.g === '전설의 눈', 'all ten right: the friend beat the dare, «전설의 눈»');
    await shot(P, 'p04_win_phone');
    ok(await soon(async () => (await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))), 'phone: the end fits sideways');
    const v2 = await reachable(P, '.qz-end [data-qzpic]'); ok(v2 === 'ok' || /off screen/.test(v2), 'phone: the end buttons are there (' + v2 + ')');
    // a broken link
    await P.evaluate(() => { location.hash = 'quiz=nonsense'; }); await P.waitForTimeout(800);
    ok(await soon(async () => (await P.evaluate(() => [...document.querySelectorAll('.toast')].some(n => /도전장 링크가 이상해요/.test(n.textContent))))), 'a broken dare link says so');

    /* ---------- the helper: the weather and my own catches ---------- */
    await A.evaluate(cs => { S.me.catches = (S.me.catches || []).concat(cs); }, CATCHES);
    await go(A, 'home', 900);
    await A.click('.ad-card .ad-c-ask'); await A.waitForTimeout(500);
    ok(await soon(async () => (await A.$$eval('#ad-chips [data-adq]', ns => ns.some(n => n.textContent === '내일 나가도 돼?') && ns.some(n => n.textContent === '내 최고 기록은?')))), 'the helper offers "can I go tomorrow?" and "my best?"');
    const ask = async (p, q) => { await p.fill('#ad-q', q); await p.press('#ad-q', 'Enter'); await until(() => p.evaluate(() => !$('#ad-typing') && !AD.busy), 6000); await p.waitForTimeout(150);
      return p.evaluate(() => { const m = [...document.querySelectorAll('.ad-msg.a')].pop(); return { text: m.querySelector('.ad-body > p').textContent, html: m.innerHTML, on: (m.querySelector('.ad-strip li.on b') || {}).textContent || '', strip: m.querySelectorAll('.ad-strip li').length, tiles: m.querySelectorAll('.ad-wt').length }; }); };
    r = await ask(A, '내일 나가도 돼?');
    ok(/내일 .*나가지 마세요/.test(r.text) && /v-stay/.test(r.html) && r.strip === 7 && r.tiles === 4, 'tomorrow is a storm: stay ashore, with four tiles and a 7-day strip');
    ok(/가장 좋아요/.test(r.text), 'and it names the best day this week');
    ok(asked.length > 0 && asked.every(u => /latitude=-?\d+\.\d{1,3}&longitude=-?\d+\.\d{1,3}&/.test(u)), 'the weather is asked for the home sea only, rounded ' + asked.slice(0, 2).join(' | '));
    await A.waitForTimeout(500); await shot(A, 'h01_tomorrow_pc');
    r = await ask(A, '오늘 날씨 어때?');
    ok(/오늘 .*나가기 좋아요/.test(r.text) && /v-go/.test(r.html) && /해 뜨는 07:10/.test(r.text), 'today is calm: a good day, around sunrise');
    r = await ask(A, '이번 주말 어때?');
    const wk2 = await A.evaluate(days => { const m = [...document.querySelectorAll('.ad-msg.a')].pop(); const lis = [...m.querySelectorAll('.ad-strip li')]; const i = lis.findIndex(l => l.classList.contains('on')); return i >= 0 && plWeekend(days[i]); }, DAYS);
    ok(wk2 && /ad-wx/.test(r.html), 'the weekend: a Saturday or Sunday is picked');
    r = await ask(A, '내 최고 기록은?');
    ok(/지금까지 5마리, 3종/.test(r.text) && /감성돔/.test(r.text) && /ad-me/.test(r.html) && /내 최고 48/.test(r.html), 'my best: the biggest (48 cm), 5 fish of 3 kinds, my buddy fish');
    await A.waitForTimeout(400); await shot(A, 'h02_mine_pc');
    r = await ask(A, '감성돔 몇 마리 잡았어?');
    ok(/감성돔: 지금까지 3마리, 가장 큰 건 41.5 cm/.test(r.text) && /4월/.test(r.text), 'one kind: how many, the biggest, the best month ' + r.text);
    r = await ask(A, '내가 잡은 쏘가리 기록은?');
    ok(/쏘가리는 아직 잡은 기록이 없어요/.test(r.text), 'a kind I never caught: none yet');
    r = await ask(A, '감성돔 언제 잡혀?');
    ok(!/ad-me|ad-wx/.test(r.html) && /감성돔/.test(r.text), 'the old questions still get the old answers');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);

    /* ---------- English, calm motion ---------- */
    const E = await mk('E', false, 'en-US', { reducedMotion: 'reduce' });
    await go(E, 'home', 900);
    ok(await until(() => E.$eval('.qz-card', n => /Whose shadow is this/.test(n.textContent))), 'English: the home card');
    await E.click('.qz-card [data-qzopen]'); await E.waitForTimeout(300);
    await E.click('[data-qzgo]'); await E.waitForTimeout(300);
    ok(await soon(async () => (await E.evaluate(() => /Which fish casts this shadow/.test(document.querySelector('.qz-ask').textContent) && QZ.calm))), 'English question, calm motion on');
    await answer(E, 'right');
    ok(await soon(async () => (await E.evaluate(() => QZ.run.i === 1))), 'calm motion: the game still goes on');
  } catch (e) { logs.push('CRASH ' + (e && e.stack || e)); fails.push('crash'); }
  await b.close();
  console.log(logs.join('\n'));
  console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
