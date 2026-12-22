// 찌릿 아쿠아리움: every kind I have caught swims in one tank. On a computer: the home card and the card on 내 조과
// (statistics tab) and the button at the top, the tank (sea and fresh, one swimmer per kind and up to three, refused catches
// left out, the live fish book merged in, brackish fish in both tanks), the level and the counts, tapping a fish (its card:
// my best, how many, the first day, where it came from), tapping the water (a ripple, the fish dart away), feeding (pellets,
// the fish eat them, the daily streak), shadows of fish in season that I have never caught (the helper says how to catch
// them), new kinds splash in with a banner, day and night, the picture to share (1080×1350), the arrow keys and Escape,
// the 찌릿 라이브 result card's button for a new kind. On a phone: everything fits and can be pressed. English. Calm motion.
// Run with a fresh fake server up (node web/server.js). Screenshots land in tests/out/aquarium/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/aquarium/'; fs.mkdirSync(OUT, { recursive: true });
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
const Y = new Date().getFullYear();
// three black porgies (the best 41.5), a rockfish, a striped beakfish, a crucian carp (fresh), a grey mullet (brackish: both tanks),
// one refused (left out)
const CATCHES = [
  { id: 'q1', sp: 'kurodai', len: 32, ts: Date.parse(`${Y}-03-14T06:10:00+09:00`), st: 'ok' },
  { id: 'q2', sp: 'kurodai', len: 41.5, ts: Date.parse(`${Y}-04-02T05:40:00+09:00`), st: 'ok' },
  { id: 'q3', sp: 'kurodai', len: 38, ts: Date.parse(`${Y}-10-30T16:20:00+09:00`), st: 'ok' },
  { id: 'q4', sp: 'mebaru', len: 22, ts: Date.parse(`${Y}-05-20T20:30:00+09:00`), st: 'ok' },
  { id: 'q5', sp: 'ishidai', len: 48, ts: Date.parse(`${Y}-08-09T07:00:00+09:00`), st: 'ok' },
  { id: 'q6', sp: 'funa', len: 25, ts: Date.parse(`${Y}-06-01T09:00:00+09:00`), st: 'ok' },
  { id: 'q7', sp: 'bora', len: 50, ts: Date.parse(`${Y}-07-01T09:00:00+09:00`), st: 'ok' },
  { id: 'q8', sp: 'mejina', len: 99, ts: Date.parse(`${Y}-07-02T09:00:00+09:00`), st: 'no' }
];
(async () => {
  const b = await chromium.launch();
  const mk = async (name, phone, locale = 'ko-KR', extra = {}) => {
    const ctx = await b.newContext(Object.assign(phone ? { userAgent: IOS, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale } : { viewport: { width: 1360, height: 900 }, locale }, extra));
    await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); localStorage.setItem('eosin.liveSnd', 'false'); } catch (e) { } }, WN);
    await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
    await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
    await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com/, r => r.abort());
    await ctx.route('https://tnvzckfssjocgtmlxkii.supabase.co/functions/v1/**', r => r.fulfill({ contentType: 'application/json', body: '{}' }));
    const p = await ctx.newPage();
    p.on('pageerror', e => { logs.push(name + ' PAGEERROR: ' + e.message); fails.push(name + ' pageerror ' + e.message); });
    await p.goto('http://127.0.0.1:8768/index.html#home'); await p.waitForTimeout(1600);
    return p;
  };
  const shot = (p, n) => p.screenshot({ path: OUT + n + '.png' });
  const onboard = async (p, nick, tap) => {
    const c = p.locator('[data-act="onboard"]:visible').first(); if (tap) await c.tap(); else await c.click(); await p.waitForTimeout(500);
    await p.fill('#pf-nick', nick); const n = (await p.$('#onb-noid')) ? '#onb-noid' : '#onb-go'; if (tap) await p.locator(n).tap(); else await p.click(n); await p.waitForTimeout(1500);
  };
  const give = (p, cs) => p.evaluate(cs => { S.me.catches = (S.me.catches || []).filter(c => !/^q\d/.test(c.id)).concat(cs); location.hash = 'log'; setTimeout(() => { location.hash = 'home'; }, 60); }, cs);
  // where a swimmer of this kind is on the screen right now
  const fishAt = (p, id) => p.evaluate(id => { const f = AQ.sw.find(s => s.id === id && !s.shadow && !s.drop); return f && { x: f.x, y: f.y }; }, id);
  try {
    // ---------- a computer ----------
    const A = await mk('pc', false);
    await onboard(A, '수족관주인');
    // the card on home before any fish
    ok(await until(() => A.$eval('.aq-card', n => /첫 고기를 낚으면/.test(n.textContent) && /빈 어항/.test(n.textContent))), 'home: the aquarium card, empty (빈 어항)');
    await give(A, CATCHES); await A.waitForTimeout(900);
    ok(await until(() => A.$eval('.aq-card', n => /5종이 헤엄치는/.test(n.textContent) && /거실 수조/.test(n.textContent) && n.querySelectorAll('.aq-c-art img').length === 4)), 'home: 5 kinds swimming, level 거실 수조, four fish in the picture');
    await A.$eval('.aq-card', n => n.scrollIntoView({ block: 'center' })); await shot(A, 'a01_home_card');
    // the numbers, worked out
    const d = await A.evaluate(() => { const d = aqData(null); return { kinds: d.kinds, fish: d.fish, lv: d.lv, need: d.need, sea: d.tanks.sea.map(e => e.id).sort(), fresh: d.tanks.fresh.map(e => e.id).sort(), porgy: d.all.find(e => e.id === 'kurodai'), rare: d.rare && d.rare.id }; });
    ok(d.kinds === 5 && d.fish === 7 && d.lv === 2 && d.need === 7, 'counts: 5 kinds, 7 fish (the refused one left out), level 2, 7 more kinds to the next ' + JSON.stringify([d.kinds, d.fish, d.lv, d.need]));
    ok(JSON.stringify(d.sea) === JSON.stringify(['bora', 'ishidai', 'kurodai', 'mebaru']) && JSON.stringify(d.fresh) === JSON.stringify(['bora', 'funa']), 'sea tank and fresh tank (the brackish mullet in both) ' + JSON.stringify([d.sea, d.fresh]));
    ok(d.porgy.n === 3 && d.porgy.best === 41.5 && d.porgy.first === CATCHES[0].ts && d.porgy.src.photo, 'black porgy: 3 caught, best 41.5 cm, first day, from photos');
    const lv = await A.evaluate(() => { const d = aqData({ dex: [{ sp: 'madai', best: 55, n: 2 }, { sp: 'kurodai', best: 50, n: 4 }, { sp: 'nope', best: 1, n: 1 }] }); const k = d.all.find(e => e.id === 'kurodai'), m = d.all.find(e => e.id === 'madai'); return { kinds: d.kinds, k: [k.n, k.best, !!k.src.live, !!k.src.photo], m: [m.n, m.best, !!m.src.live, !!m.src.photo] }; });
    ok(lv.kinds === 6 && JSON.stringify(lv.k) === '[7,50,true,true]' && JSON.stringify(lv.m) === '[2,55,true,false]', 'the live fish book adds to the tank (counts added, the bigger best kept, unknown kinds skipped) ' + JSON.stringify(lv));
    // 내 조과: the button at the top and the card in the statistics tab
    await A.evaluate(() => { location.hash = 'log'; }); await A.waitForTimeout(700);
    ok(await soon(async () => (!!(await A.$('.page-head [data-aqopen]')))), '내 조과: the aquarium button at the top');
    await A.click('[data-logtab="stats"]'); await A.waitForTimeout(500);
    ok(await soon(async () => (!!(await A.$('.aq-card.in-log [data-aqopen]')))), '내 조과 statistics: the aquarium card');
    // first visit: no NEW splash (everything is met at once)
    await A.click('.aq-card.in-log [data-aqopen]');
    ok(await until(() => A.evaluate(() => !!AQ.el && AQ.sw.length > 0 && AQ.raf)), 'the aquarium opens and the fish swim');
    const t0 = await A.evaluate(() => ({ tank: AQ.tank, sw: AQ.sw.filter(s => !s.shadow).map(s => s.id), sh: AQ.sw.filter(s => s.shadow).map(s => s.id), newQ: AQ.newQ.length, lvname: document.querySelector('#aq-lvname').textContent, kinds: document.querySelector('#aq-kinds').textContent, fish: document.querySelector('#aq-fish').textContent, nSea: document.querySelector('[data-aqn="sea"]').textContent, nFresh: document.querySelector('[data-aqn="fresh"]').textContent, next: document.querySelector('#aq-lvnext').textContent }));
    ok(t0.tank === 'sea' && t0.sw.filter(x => x === 'kurodai').length === 3 && t0.sw.length === 6 && !t0.sw.includes('mejina') && !t0.sw.includes('funa'), 'sea tank: three porgies (caught 3 times), one of each other kind, no refused or river fish ' + JSON.stringify(t0.sw));
    ok(t0.newQ === 0, 'the very first visit has no NEW splash');
    ok(t0.lvname === '거실 수조' && t0.kinds === '4' && t0.fish === '6' && t0.nSea === '4' && t0.nFresh === '2' && /아쿠아리움.*7종/.test(t0.next), 'header and bar: level, kinds and fish in this tank, the tank counts, what the next level needs ' + JSON.stringify(t0));
    ok(t0.sh.every(id => !['kurodai', 'mebaru', 'ishidai', 'bora', 'funa'].includes(id)) && t0.sh.length <= 3, 'shadows are fish in season I have never caught ' + JSON.stringify(t0.sh));
    await A.waitForTimeout(1200); await shot(A, 'a02_tank_pc');
    // the fish really move
    const m0 = await A.evaluate(() => AQ.sw.filter(s => !s.shadow).map(s => [s.x, s.y])); await A.waitForTimeout(1500);
    const m1 = await A.evaluate(() => AQ.sw.filter(s => !s.shadow).map(s => [s.x, s.y]));
    ok(m0.some((p, i) => Math.hypot(p[0] - m1[i][0], p[1] - m1[i][1]) > 3), 'the fish swim around');
    // tap a fish: its card
    let at = await fishAt(A, 'ishidai'); await A.mouse.click(at.x, at.y);
    ok(await until(() => A.evaluate(() => { const p = document.querySelector('#aq-pop'); return !p.hidden && /돌돔/.test(p.textContent) && /48/.test(p.textContent) && /사진 등록/.test(p.textContent) && AQ.sel && AQ.sel.id === 'ishidai'; })), 'tap a fish: it stops and shows its card (name, best 48 cm, from a photo)');
    ok(await soon(async () => (await A.evaluate(() => AQ.fx.some(x => x.k === 'heart')))), 'little hearts rise from the fish');
    await A.waitForTimeout(300); await shot(A, 'a03_fish_card_pc');
    await A.click('#aq-pop [data-aqdex]');
    ok(await until(() => A.$('.modal-wrap.in')), 'the card opens the fish guide over the tank');
    await A.keyboard.press('Escape'); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.evaluate(() => !!AQ.el && !document.querySelector('.modal-wrap.in')))), 'Escape closes the guide, the tank stays');
    await A.keyboard.press('Escape'); await A.waitForTimeout(200);
    ok(await soon(async () => (await A.evaluate(() => !!AQ.el && !AQ.sel && document.querySelector('#aq-pop').hidden))), 'Escape then closes the fish card first');
    await A.keyboard.press('ArrowRight'); await A.waitForTimeout(200);
    ok(await soon(async () => (await A.evaluate(() => !!AQ.sel && !document.querySelector('#aq-pop').hidden))), 'the arrow keys pick fish one by one');
    await A.keyboard.press('Escape'); await A.waitForTimeout(200);
    // tap the water: a ripple and the fish near it dart away
    at = await fishAt(A, 'mebaru');
    const before = await A.evaluate(() => AQ.sw.filter(s => s.boost > 0).length);
    // a spot in open water near it (a tap on another fish would pick that fish instead)
    const spot = await A.evaluate(() => { const f = AQ.sw.find(s => s.id === 'mebaru' && !s.shadow && !s.drop);
      for (const [dx, dy] of [[120, 0], [-120, 0], [0, 90], [0, -90], [150, 60], [-150, -60], [90, -90], [-90, 90], [60, 0], [-60, 0]]) { const x = f.x + dx, y = f.y + dy; if (x > 10 && x < AQ.W - 10 && y > 130 && y < AQ.H - 130 && !aqHit(x, y) && !aqHit(x + 8, y) && !aqHit(x - 8, y)) return { x, y }; }
      return { x: Math.min(1300, f.x + 120), y: f.y }; });
    await A.mouse.click(spot.x, spot.y);
    const tap = await A.evaluate(() => ({ rip: AQ.rip.length, boost: AQ.sw.filter(s => s.boost > 0).length }));
    ok(tap.rip >= 1 && tap.boost > before, 'tap the water: a ripple, the fish nearby dart away ' + JSON.stringify(tap));
    // feed: pellets fall, the fish eat them, the streak counts
    await A.evaluate(() => lsSet('aqFeed', { day: aqDay(nowMs() - 864e5), n: 4 }));
    await A.click('[data-aqfeed]');
    const fd = await A.evaluate(() => ({ food: AQ.food.length, streak: document.querySelector('#aq-streak').textContent, done: document.querySelector('[data-aqfeed]').classList.contains('done'), st: lsGet('aqFeed') }));
    ok(fd.food === 12 && fd.streak === '5일째' && fd.done && fd.st.n === 5, 'feed: 12 pellets fall, the streak goes on (day 5) ' + JSON.stringify(fd));
    await A.waitForTimeout(700); await shot(A, 'a04_feeding_pc');
    ok(await until(() => A.evaluate(() => AQ.food.length < 12 && AQ.fedN > 0), 9000), 'the fish race to the pellets and eat them');
    ok(await until(() => A.evaluate(() => AQ.food.length === 0 && /맛있게/.test(document.querySelector('#aq-new').textContent)), 25000), 'all eaten: 「모두 맛있게 먹었어요!」');
    await A.click('[data-aqfeed]');
    ok(await soon(async () => (await A.evaluate(() => lsGet('aqFeed').n === 5))), 'feeding again the same day does not add to the streak');
    // a shadow: the helper tells how to catch it
    const sh = await A.evaluate(() => { const f = AQ.sw.find(s => s.shadow); if (!f) return null; f.wait = 99; f.tx = f.x; f.ty = f.y; f.vx = f.vy = 0; return { x: f.x, y: f.y, id: f.id }; });
    if (sh) {
      // move the real fish out of the way so the tap lands on the shadow
      await A.evaluate(() => { for (const s of AQ.sw) if (!s.shadow) { s.x = 40; s.y = 200; s.tx = 40; s.ty = 200; s.wait = 5; } });
      await A.mouse.click(sh.x, sh.y);
      ok(await until(() => A.evaluate(() => /아직 못 만났어요/.test(document.querySelector('#aq-pop').textContent) && !!document.querySelector('#aq-pop [data-aqask]'))), 'a shadow: in season, not caught yet, with 「어떻게 잡아요?」');
      await shot(A, 'a05_shadow_pc');
      await A.click('#aq-pop [data-aqask]');
      ok(await until(() => A.evaluate(id => !!document.querySelector('.ad') && document.querySelector('.ad-log').textContent.includes(spName(SPI[id])), sh.id)), 'the fishing helper opens and answers how to catch it');
      await A.keyboard.press('Escape'); await A.waitForTimeout(400);
    } else ok(true, '(no fish in season to show as a shadow this month)');
    // day and night
    const n0 = await A.evaluate(() => AQ.night); await A.click('[data-aqnight]');
    ok(await soon(async () => (await A.evaluate(n0 => AQ.night === !n0 && document.querySelector('[data-aqnight]').getAttribute('aria-pressed') === String(!n0), n0))), 'the light button switches day and night');
    if (!(await A.evaluate(() => AQ.night))) await A.click('[data-aqnight]');
    await A.waitForTimeout(500); await shot(A, 'a06_night_pc');
    // the fresh tank
    await A.click('[data-aqtank="fresh"]'); await A.waitForTimeout(300);
    ok(await soon(async () => (await A.evaluate(() => AQ.tank === 'fresh' && JSON.stringify(AQ.sw.filter(s => !s.shadow).map(s => s.id).sort()) === '["bora","funa"]' && document.querySelector('#aq-kinds').textContent === '2'))), 'the fresh tank: the carp and the mullet');
    await A.click('[data-aqtank="sea"]'); await A.waitForTimeout(200);
    // the picture to share
    const pic = await A.evaluate(async () => { const b = await aqBlob(AQ.d, AQ.tank); const bm = await createImageBitmap(b); return { w: bm.width, h: bm.height, type: b.type, size: b.size }; });
    ok(pic.w === 1080 && pic.h === 1350 && pic.type === 'image/jpeg' && pic.size > 30000, 'the picture to share: 1080×1350 ' + JSON.stringify(pic));
    await A.click('[data-aqshare]');
    ok(await until(() => A.evaluate(() => { const m = document.querySelector('.modal-wrap.in .share-card'); return m && /수족관 자랑/.test(m.textContent) && /자리는 들어 있지 않아요/.test(m.textContent); })), 'share on a computer: the picture card over the tank (no places in it)');
    await shot(A, 'a07_share_pc');
    await A.keyboard.press('Escape'); await A.waitForTimeout(400);
    // close: what is in the tank now counts as met
    await A.click('[data-aqclose]'); await A.waitForTimeout(300);
    ok(await soon(async () => (await A.evaluate(() => !AQ.el && !document.querySelector('.aq') && JSON.stringify(lsGet('aqSeen').slice().sort()) === JSON.stringify(['bora', 'funa', 'ishidai', 'kurodai', 'mebaru'])))), 'closing keeps the kinds I have met');
    // a new kind since the last visit splashes in
    await A.evaluate(() => { S.me.catches.push({ id: 'q9', sp: 'madai', len: 52, ts: Date.now(), st: 'ok' }); });
    await A.evaluate(() => aqOpen());
    ok(await until(() => A.evaluate(() => AQ.newQ.length === 1 && AQ.newQ[0].id === 'madai')), 'a new kind since last time waits to splash in');
    ok(await until(() => A.evaluate(() => /참돔.*수족관에 들어왔어요/.test(document.querySelector('#aq-new').textContent))), 'the banner: 「참돔이(가) 수족관에 들어왔어요!」');
    await A.waitForTimeout(250); await shot(A, 'a08_new_arrival_pc');
    ok(await until(() => A.evaluate(() => { const f = AQ.sw.find(s => s.id === 'madai'); return f && f.drop === 0 && f.isNew; }), 4000), 'it falls in and swims with a NEW tag');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    ok(await soon(async () => (await A.evaluate(() => !AQ.el))), 'Escape closes the aquarium');
    await A.evaluate(() => aqOpen()); await A.waitForTimeout(300);
    ok(await soon(async () => (await A.evaluate(() => AQ.newQ.length === 0))), 'next time it is not new any more');
    await A.evaluate(() => aqClose());
    // the 찌릿 라이브 result card: a new kind gets a button to the tank, which opens on that fish
    const res = await A.evaluate(() => { const el = document.createElement('div'); el.id = 'lv-res'; document.body.appendChild(el); lvResult({ sp: 'kurodai', first: true, tier: 3, cm: 40, pts: 5, score: 12, wk: { s: 12, r: 0 } }); const h = !!el.querySelector('.lv-aqnew[data-aqopen="kurodai"]'); lvResult({ sp: 'kurodai', first: false, tier: 3, cm: 40, pts: 5, score: 12, wk: { s: 12, r: 0 } }); const h2 = !!el.querySelector('.lv-aqnew'); lvResult({ sp: 'kurodai', first: true, tier: 3, cm: 40, pts: 5, score: 12, wk: { s: 12, r: 0 } }); return [h, h2]; });
    ok(res[0] && !res[1], 'live result: 「수족관에 새 친구!」 only for a first catch of a kind');
    await A.click('.lv-aqnew');
    ok(await until(() => A.evaluate(() => !!AQ.el && AQ.sel && AQ.sel.id === 'kurodai' && !document.querySelector('#aq-pop').hidden)), 'it opens the tank on that fish with its card');
    await A.evaluate(() => { aqClose(); document.getElementById('lv-res').remove(); });

    // ---------- a phone ----------
    const B = await mk('phone', true);
    await onboard(B, '폰수족관', true);
    await give(B, CATCHES); await B.waitForTimeout(900);
    await B.locator('.aq-card [data-aqopen]').tap();
    ok(await until(() => B.evaluate(() => !!AQ.el && AQ.sw.length > 0)), 'phone: the aquarium opens');
    await B.waitForTimeout(900);
    for (const s of ['.aq-x', '[data-aqfeed]', '[data-aqtank="fresh"]', '[data-aqnight]', '[data-aqshare]']) { const r = await reachable(B, s); ok(r === 'ok', 'phone: ' + s + ' can be pressed (' + r + ')'); }
    ok(await soon(async () => (await B.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.aq-top, .aq-bar')].every(n => n.getBoundingClientRect().right <= innerWidth + 1)))), 'phone: nothing sticks out sideways');
    if (await B.evaluate(() => AQ.night)) { await B.locator('[data-aqnight]').tap(); await B.waitForTimeout(600); }
    ok(await soon(async () => (await B.evaluate(() => !AQ.night))), 'phone: daylight tank');
    await shot(B, 'p00_day_phone');
    await B.locator('[data-aqnight]').tap(); await B.waitForTimeout(400);
    await shot(B, 'p01_tank_phone');
    at = await fishAt(B, 'kurodai'); await B.touchscreen.tap(at.x, at.y);
    ok(await until(() => B.evaluate(() => { const p = document.querySelector('#aq-pop'); if (p.hidden) return false; const r = p.getBoundingClientRect(), bar = document.querySelector('.aq-bar').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= bar.top + 2 && /감성돔/.test(p.textContent); })), 'phone: tapping a fish shows its card above the bar');
    await B.waitForTimeout(300); await shot(B, 'p02_card_phone');
    await B.locator('[data-aqpopx]').tap(); await B.waitForTimeout(200);
    await B.locator('[data-aqfeed]').tap(); await B.waitForTimeout(900); await shot(B, 'p03_feed_phone');
    ok(await soon(async () => (await B.evaluate(() => lsGet('aqFeed').n === 1 && /1일째/.test(document.querySelector('#aq-streak').textContent)))), 'phone: feeding starts a streak (day 1)');
    await B.locator('[data-aqtank="fresh"]').tap(); await B.waitForTimeout(300);
    ok(await soon(async () => (await B.evaluate(() => AQ.tank === 'fresh'))), 'phone: the fresh tank');
    await B.locator('.aq-x').tap(); await B.waitForTimeout(300);
    ok(await soon(async () => (await B.evaluate(() => !AQ.el))), 'phone: closing');
    // a phone with no fish yet: an empty tank with the way to fill it
    const C = await mk('empty', true);
    await onboard(C, '빈어항', true);
    await C.evaluate(() => aqOpen()); await C.waitForTimeout(500);
    ok(await soon(async () => (await C.evaluate(() => { const e = document.querySelector('#aq-empty'); return !e.hidden && /비었어요/.test(e.textContent) && !!e.querySelector('a[href="#scan"]'); }))), 'no fish yet: the empty tank says how to fill it');
    ok(await soon(async () => (await C.evaluate(() => AQ.d.lv === 0 && document.querySelector('#aq-lvname').textContent === '빈 어항'))), 'no fish yet: 빈 어항');
    await shot(C, 'p04_empty_phone');
    await C.locator('#aq-empty a[href="#scan"]').tap(); await C.waitForTimeout(400);
    ok(await soon(async () => (await C.evaluate(() => !AQ.el && location.hash === '#scan'))), 'its button closes the tank and goes to the photo screen');

    // ---------- English, calm motion ----------
    const E = await mk('en', false, 'en-US', { reducedMotion: 'reduce' });
    await onboard(E, 'TankKeeper');
    await give(E, CATCHES); await E.waitForTimeout(900);
    ok(await until(() => E.$eval('.aq-card', n => /5 kinds swimming/.test(n.textContent) && /Living-room tank/.test(n.textContent))), 'English: the home card');
    await E.click('.aq-card [data-aqopen]'); await E.waitForTimeout(500);
    ok(await soon(async () => (await E.evaluate(() => AQ.calm && /My aquarium/.test(document.querySelector('.aq-top').textContent) && /Feed/.test(document.querySelector('[data-aqfeed]').textContent)))), 'English, calm motion: the words and the slow tank');
    await shot(E, 'e01_en');
  } catch (e) { logs.push('CRASH ' + (e && e.stack || e)); fails.push('crash'); }
  await b.close();
  console.log(logs.join('\n'));
  console.log(fails.length ? `\nFAILED ${fails.length}: ${fails.join(' | ')}` : '\nALL PASSED');
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
