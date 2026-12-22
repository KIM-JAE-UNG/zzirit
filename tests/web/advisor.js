// 찌릿 낚시 비서: the home card (three questions to tap, a box to type), the chat (a hello and starter chips, a question,
// the typing dots, the answer with fish cards and a 12-month season bar where this month is marked), what someone asks:
// now / a bait / when / how / two fish side by side / the size rule / toxins / closed seasons / a month and a sea /
// freshwater / something it does not know; follow-up chips that ask again; a fish card opens the guide; the tackle page
// offers it on the website; nothing goes out over the network while asking; English, Japanese and Chinese; the phone.
// Run with a fresh fake server up (node web/server.js). Screenshots land in tests/out/advisor/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/advisor/'; fs.mkdirSync(OUT, { recursive: true });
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
    const net = []; A.on('request', r => { let x = r.url() + ' ' + (r.postData() || ''); try { x = decodeURIComponent(x); } catch (e) { } net.push(x); });
    const ask = async (p, q) => { await p.fill('#ad-q', q); await p.press('#ad-q', 'Enter'); await until(() => p.evaluate(() => !$('#ad-typing') && !AD.busy), 4000); await p.waitForTimeout(150);
      return p.evaluate(() => { const m = [...document.querySelectorAll('.ad-msg.a')].pop(); return { text: m.querySelector('.ad-body > p').textContent, fish: [...m.querySelectorAll('[data-adsp]')].map(n => n.dataset.adsp), cmp: !!m.querySelector('.ad-cmp'), html: m.innerHTML, chips: [...document.querySelectorAll('#ad-chips [data-adq]')].map(n => n.dataset.adq) }; }); };

    /* ---------- the home card ---------- */
    await go(A, 'home', 1200);
    ok(await soon(async () => (!!(await A.$('.ad-card')))), 'home: the helper card');
    ok(await soon(async () => (await A.$$eval('.ad-card .ad-bub', ns => ns.length === 3 && ns[0].textContent === '지금 뭐 잡혀?' && ns.some(n => /크릴로 뭐 잡혀/.test(n.textContent))))), 'three questions to tap');
    await A.$eval('.ad-card', n => n.scrollIntoView({ block: 'center' })); await A.waitForTimeout(300);
    await shot(A, 'a01_home_card_pc');
    net.length = 0;
    await A.click('.ad-card .ad-bub');
    ok(!!(await until(() => A.$('.ad-wrap .ad'))), 'tapping a question opens the helper');
    ok(!!(await until(() => A.$('#ad-typing'), 1500)), 'the typing dots first');
    await until(() => A.evaluate(() => !$('#ad-typing')), 4000);
    let r = await A.evaluate(() => { const m = [...document.querySelectorAll('.ad-msg.a')]; return { hello: /안녕하세요, 갯바위왕/.test(m[0].textContent), last: m.pop().textContent, fish: document.querySelectorAll('.ad-msg.a:last-child [data-adsp]').length, bar: document.querySelectorAll('.ad-msg.a:last-child .ad-bar i.now').length }; });
    ok(r.hello, 'a hello with my name');
    ok(/지금 남해에서 잘 잡히는 고기예요/.test(r.last) && /오늘 물때는/.test(r.last) && r.fish >= 4 && r.fish <= 6, 'now: the fish biting around my home sea, with today\'s tide');
    ok(r.bar === r.fish, 'each fish card has a season bar with this month marked');
    ok(await soon(async () => (await A.$$eval('#ad-chips [data-adq]', ns => ns.length >= 2 && ns.some(n => /채비 알려줘/.test(n.textContent))))), 'follow-up chips');
    await A.waitForTimeout(500); await shot(A, 'a02_now_pc');

    /* ---------- what someone asks ---------- */
    r = await ask(A, '크릴로 뭐 잡혀?');
    ok(await soon(async () => (/크릴로 잘 잡히는 고기예요/.test(r.text) && r.fish.length >= 3 && (await A.evaluate(ids => ids.every(id => SPI[id].b.includes('krill')), r.fish)))), 'a bait: only fish that take krill (' + r.fish.join(',') + ')');
    r = await ask(A, '감성돔 언제 잡혀?');
    ok(/감성돔은 .*가장 잘 잡혀요/.test(r.text) && r.fish[0] === 'kurodai', 'when: the best months, with the right particle (' + r.text + ')');
    r = await ask(A, '참돔 채비 알려줘');
    ok(/참돔 잡는 법/.test(r.text) && /타이라바/.test(r.html) && /금지체장|포획 금지|규정/.test(r.html) && /data-adtk="madai"/.test(r.html), 'how: baits, lures, methods, the rule, a link to the tackle guide');
    r = await ask(A, '우럭이랑 볼락 차이?');
    ok(r.cmp && r.fish.includes('kurosoi') && r.fish.includes('mebaru') && /이렇게 달라요/.test(r.text), 'two fish side by side');
    r = await ask(A, '광어 몇 cm부터?');
    ok(/35cm 이하 포획 금지/.test(r.text), 'the size rule: 35 cm');
    r = await ask(A, '복어 먹어도 돼?');
    ok(/독/.test(r.text) && r.fish[0] === 'torafugu' && /ad-note/.test(r.html), 'toxins: the pufferfish warning and first aid (' + r.text.slice(0, 60) + ')');
    r = await ask(A, '금어기인 고기');
    ok(/금어기/.test(r.text), 'closed seasons now');
    r = await ask(A, '3월에 제주에서 뭐 잡혀?');
    ok(/3월 제주에서/.test(r.text) && r.fish.length >= 3, 'a month and a sea');
    r = await ask(A, '민물에서 지렁이로 뭐 잡혀');
    ok(await soon(async () => (/한국 민물에서 지렁이로/.test(r.text) && (await A.evaluate(ids => ids.every(id => SPI[id].w !== 'S'), r.fish)))), 'freshwater: the freshwater region, no sea fish');
    r = await ask(A, '아무말 대잔치');
    ok(/잘 모르겠어요/.test(r.text) && r.chips.length >= 4, 'something it does not know: examples to tap');
    // a follow-up chip asks again
    const n0 = await A.$$eval('.ad-msg.u', ns => ns.length);
    await A.click('#ad-chips [data-adq]'); await until(() => A.evaluate(() => !$('#ad-typing') && !AD.busy), 4000);
    ok(await soon(async () => (await A.$$eval('.ad-msg.u', (ns, n) => ns.length === n + 1, n0))), 'a chip asks again');
    const leak = net.filter(x => /크릴|감성돔|참돔|우럭|복어|금어기|제주|지렁이|아무말/.test(x));
    ok(net.length > 0 && leak.length === 0, 'no question ever leaves the device (' + leak.slice(0, 2).join(' ') + ')');
    await A.waitForTimeout(400); await shot(A, 'a03_chat_pc');
    // a fish card opens the guide
    await A.click('.ad-msg.a:last-child [data-adsp]');
    ok(!!(await until(() => A.$('.modal-wrap.in .sps'), 3000)), 'a fish card opens its page in the guide');
    await closeAll(A);

    /* ---------- the tackle page on the website ---------- */
    await go(A, 'tackle', 1200);
    ok(await soon(async () => (!!(await A.$('.coach [data-adopen]')))), 'the tackle page offers the helper on the website');
    await A.click('.coach [data-adopen]');
    ok(!!(await until(() => A.$('.ad-wrap'))) && !!(await until(() => A.evaluate(() => /잡는 법/.test([...document.querySelectorAll('.ad-msg.a')].pop().textContent)), 4000)), 'it asks about the fish on the page');
    await closeAll(A);

    /* ---------- the phone ---------- */
    const B = await mk('B', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await onboard(B, '바다소년');
    await go(B, 'home', 1200);
    await B.$eval('.ad-card', n => n.scrollIntoView({ block: 'center' })); await B.waitForTimeout(300);
    ok(await soon(async () => (await B.evaluate(() => { const r = $('.ad-card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth + 1; }))), 'phone: the card fits');
    await shot(B, 'a04_phone_card');
    await B.tap('.ad-card .ad-c-ask');
    ok(!!(await until(() => B.$('.ad-wrap #ad-q'))), 'phone: the box opens the helper');
    ok(await soon(async () => ((await reachable(B, '#ad-q')) === 'ok' && (await reachable(B, '.ad-send')) === 'ok')), 'phone: the box and send can be reached');
    r = await ask(B, '감성돔 채비 알려줘');
    ok(/감성돔 잡는 법/.test(r.text), 'phone: an answer');
    ok(await soon(async () => (await B.evaluate(() => { const m = [...document.querySelectorAll('.ad-msg.a')].pop().getBoundingClientRect(); return m.right <= innerWidth && document.querySelector('.ad').getBoundingClientRect().bottom <= innerHeight + 1; }))), 'phone: the answer and the box stay on screen');
    await B.waitForTimeout(400); await shot(B, 'a05_phone_chat');
    await closeAll(B);

    /* ---------- other languages ---------- */
    for (const [lg, q, re] of [['en', 'What bites on krill?', /What bites on Krill/], ['ja', 'クロダイはいつ釣れる？', /クロダイは.*よく釣れます/], ['zh', '哪些鱼有毒？', /需要小心的鱼/]]) {
      await A.evaluate(l => { setLang(l); rerender(); }, lg); await A.waitForTimeout(1500); await closeAll(A);
      await A.evaluate(() => { AD.log = []; adOpen(''); }); await until(() => A.$('#ad-q'));
      r = await ask(A, q); ok(re.test(r.text), lg + ': ' + r.text.slice(0, 60));
      await closeAll(A);
    }
  } catch (e) { logs.push('CRASH ' + e.stack); fails.push('crash'); }
  await b.close();
  console.log(logs.join('\n'));
  console.log(fails.length ? `FAILED ${fails.length}` : 'ALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
