// 출조 약속: from the planner's day make a trip (day chips with scores, the place, a note; links refused), the trip on the
// pier (the host, D-day, the day's weather score), the invite link, a friend opening the link and answering 「갈래요」 (two on
// the pier, the count, the host's home card), the picture (1080×1350), the calendar file (no coordinates), the trip day: the
// crew's catches add up live on the home card (a cheer), the record (fish, kinds, biggest, MVP), calling it off, the phone,
// English, a server without 0031. Only about 10 km of the spot goes to the server.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/trip/'; fs.mkdirSync(OUT, { recursive: true });
const SRV = 'http://127.0.0.1:8768', BASE = SRV + '/index.html';
const WN = (fs.readFileSync(__dirname + '/../../index.html', 'utf8').match(/WHATS_NEW = '([^']+)'/) || [])[1] || '';
const logs = [], fails = []; const ok = (c, m) => { logs.push((c ? '✓ ' : '✗ ') + m); if (!c) fails.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 6000, step = 80) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); } catch (e) { v = null; } if (v) return v; await sleep(step); } return v; }
// seven days from today (Korean date); day 1 is a storm, day 4 is calm and flat, the rest so-so
const DAYS = [...Array(7)].map((_, i) => new Date(Date.now() + 9 * 3600e3 + i * 864e5).toISOString().slice(0, 10));
const WIND = [6, 14, 5, 6.5, 1.5, 6, 5.5], GUST = [9, 21, 8, 10, 3, 9, 9], WAVE = [1.0, 3.2, 1.1, 1.2, .2, 1.1, 1.0], RAIN = [20, 90, 30, 20, 0, 30, 40];
const hourly = f => ({ time: DAYS.flatMap(d => [...Array(24)].map((_, h) => `${d}T${String(h).padStart(2, '0')}:00`)), ...f });
const FC = () => ({ utc_offset_seconds: 32400, daily: { time: DAYS, weather_code: [2, 95, 3, 2, 0, 61, 3], temperature_2m_max: DAYS.map(() => 14), temperature_2m_min: DAYS.map(() => 6), sunrise: DAYS.map(d => d + 'T07:10'), sunset: DAYS.map(d => d + 'T17:15') },
  hourly: hourly({ wind_speed_10m: DAYS.flatMap((_, i) => Array(24).fill(WIND[i])), wind_gusts_10m: DAYS.flatMap((_, i) => Array(24).fill(GUST[i])), precipitation_probability: DAYS.flatMap((_, i) => Array(24).fill(RAIN[i])) }),
  // the "today" card asks the same server for the current weather
  current: { temperature_2m: 12, weather_code: 2, wind_speed_10m: 4, wind_direction_10m: 300, wind_gusts_10m: 7 } });
const MC = () => ({ utc_offset_seconds: 32400, hourly: hourly({ wave_height: DAYS.flatMap((_, i) => Array(24).fill(WAVE[i])) }), current: { wave_height: .8, sea_surface_temperature: 16 } });
(async () => {
  const b = await chromium.launch();
  const asked = [];
  try {
    const mk = async (name, opts = {}, wx = true) => {
      const touch = !!opts.isMobile;
      const ctx = await b.newContext(Object.assign({ viewport: { width: 1360, height: 900 }, locale: 'ko-KR', acceptDownloads: true }, opts));
      if (touch) await ctx.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /hover: hover|pointer: fine/.test(q) ? { matches: false, media: q, onchange: null, addEventListener() { }, removeEventListener() { }, addListener() { }, removeListener() { }, dispatchEvent() { return false; } } : mm(q); });
      await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); } catch (e) { } }, WN);
      await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
      await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      await ctx.route('https://api.open-meteo.com/**', r => { asked.push(r.request().url()); return wx ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(FC()) }) : r.abort(); });
      await ctx.route('https://marine-api.open-meteo.com/**', r => { asked.push(r.request().url()); return wx ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(MC()) }) : r.abort(); });
      await ctx.route('https://tnvzckfssjocgtmlxkii.supabase.co/functions/v1/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
      const p = await ctx.newPage();
      p.on('pageerror', e => { logs.push(name + ' PAGEERROR: ' + e.message); fails.push(name + ' pageerror ' + e.message); });
      await p.goto(BASE + '#home'); await p.waitForTimeout(1400);
      return p;
    };
    const go = async (p, h, w = 900) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(w); };
    const onboard = async (p, nick) => { await go(p, 'home'); await p.click('[data-act="onboard"]:visible'); await p.waitForTimeout(400); await p.fill('#pf-nick', nick); await p.selectOption('#pf-home', 'KS'); if (await p.$('#onb-noid')) await p.click('#onb-noid'); else await p.click('#onb-go'); await p.waitForTimeout(1500); };
    const shot = (p, n, full) => p.screenshot({ path: OUT + n + '.png', fullPage: !!full });
    const srv = (path, q) => A0.evaluate(([p, x]) => fetch(p, { method: 'POST', body: JSON.stringify(x) }).then(r => r.json()), [path, q]);
    let A0;
    const A = await mk('A'); A0 = A; await onboard(A, '출조왕');
    await A.evaluate(() => { S.points.set('pt1', { id: 'pt1', name: '오륙도 방파제', lat: 35.0987, lon: 129.1234, kind: 'breakwater', _owner: S.uid, upd: Date.now() }); });
    await go(A, 'home', 1500);
    ok(await soon(async () => (!(await A.$('.tp-card')))), 'no trips yet: no trip card on home');
    await A.click('#wx-card .pl-peek'); await A.waitForTimeout(1500);
    await until(() => A.$$eval('.pl-grid tbody tr', rs => rs.length === 2 && rs.every(r => r.querySelectorAll('.pl-c:not(.pl-c-wait)').length === 7)));
    // the calm day at my point
    await A.click('.pl-grid tbody tr:nth-child(2) td:nth-child(6) .pl-c'); await A.waitForTimeout(500);
    ok(await soon(async () => (await A.$eval('.pl-det [data-tpnew]', n => /친구와 출조 약속/.test(n.textContent)).catch(() => false))), 'the planner\'s day offers 「친구와 출조 약속」');
    await A.click('.pl-det [data-tpnew]'); await A.waitForTimeout(600);
    ok(await soon(async () => (await A.$eval('.tp-new', (n, d4) => n.querySelectorAll('[data-tpday]').length === 14 && n.querySelector('[data-tpday][aria-checked="true"]').dataset.tpday === d4 && /\d/.test(n.querySelector('[data-tpday][aria-checked="true"] i').textContent), DAYS[4]).catch(() => false))), 'the form: 14 days, the planner\'s day picked, with its score');
    ok(await soon(async () => (await A.$eval('#tp-place', n => n.value === '오륙도 방파제'))), 'the place is the point\'s name');
    await shot(A, 't01_new_pc');
    await A.fill('#tp-note', '연락은 010-1234-5678'); await A.click('#tp-make'); await A.waitForTimeout(700);
    ok(await soon(async () => (await A.$eval('#tp-msg', n => !n.hidden && /전화번호/.test(n.textContent)).catch(() => false))), 'a phone number in the note is refused');
    await A.fill('#tp-note', '새벽 6시 주차장에서 만나요'); await A.click('#tp-make'); await A.waitForTimeout(1500);
    ok(await until(() => A.$eval('.tp', n => /출조 약속을 만들었어요|약속을 만들었어요/.test(n.textContent) && /오륙도 방파제/.test(n.textContent) && /D-4/.test(n.textContent) && /새벽 6시/.test(n.textContent))), 'the trip: made, the place, D-4, the note');
    ok(await soon(async () => (await A.$$eval('.tp-mate', ns => ns.length === 1 && ns[0].classList.contains('host') && ns[0].classList.contains('me') && /출조왕/.test(ns[0].textContent)))), 'the host stands on the pier');
    ok(await soon(async () => (!(await A.$('.tp-ans')))), 'the host does not answer (always going)');
    ok(await until(() => A.$eval('[data-tpwx]', n => /\d+점/.test(n.textContent))), 'the day\'s weather score shows');
    const log = (await srv('/__sb/trips', {})).TRIPLOG;
    const a0 = log[log.length - 1].args;
    ok(a0.p_day === DAYS[4] && a0.p_lat === 35.1 && a0.p_lon === 129.1 && a0.p_place === '오륙도 방파제', 'only about 10 km of the spot went to the server ' + JSON.stringify(a0));
    await shot(A, 't02_trip_pc');
    // the invite
    await A.click('[data-tpinv]'); await A.waitForTimeout(500);
    const url = await A.$eval('#tp-invurl', n => n.value);
    ok(/#trip=[A-Z2-9]{7}$/.test(url) && !/35\.|129\./.test(url), 'the invite link carries only the code: ' + url);
    const code = url.split('#trip=')[1];
    await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    // the calendar file
    const [dl] = await Promise.all([A.waitForEvent('download'), A.click('[data-tpics]')]);
    const ics = fs.readFileSync(await dl.path(), 'utf8');
    ok(/DTSTART;VALUE=DATE:\d{8}/.test(ics) && /오륙도 방파제/.test(ics) && /#trip=/.test(ics) && !/35\.|129\./.test(ics), 'the calendar file: the day, the place, the link, no coordinates');
    // the picture
    await A.click('[data-tpimg]'); await A.waitForTimeout(1800);
    ok(await soon(async () => (await A.$eval('.share-card img', n => n.naturalWidth === 1080 && n.naturalHeight === 1350).catch(() => false))), 'the trip picture (1080×1350)');
    await shot(A, 't03_picture_pc');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300); await A.keyboard.press('Escape'); await A.waitForTimeout(400);
    await go(A, 'home', 1200);
    ok(await until(() => A.$eval('.tp-card', n => /D-4/.test(n.textContent) && /오륙도 방파제/.test(n.textContent) && /1\s*명이 같이 가요/.test(n.textContent))), 'home: the trip card with D-4 and 1 going');

    /* ---------- a friend opens the link (on a phone) ---------- */
    const B = await mk('B', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await onboard(B, '바다친구');
    await B.evaluate(c => { location.hash = 'trip=' + c; }, code); await B.waitForTimeout(2500);
    ok(await until(() => B.$eval('.tp', n => /오륙도 방파제/.test(n.textContent) && /출조왕/.test(n.textContent))), 'the friend sees the trip with the host on the pier');
    ok(await soon(async () => (await B.$$eval('.tp-a', ns => ns.length === 3 && ns.every(n => n.getAttribute('aria-pressed') === 'false')))), 'three answers to choose from');
    ok(await soon(async () => (await B.evaluate(() => !/trip=/.test(location.hash)))), 'the code leaves the address bar');
    await shot(B, 't04_invite_phone');
    await B.click('.tp-a-y'); await B.waitForTimeout(900);
    ok(await until(() => B.$$eval('.tp-mate', ns => ns.length === 2 && ns[1].classList.contains('me') && /바다친구/.test(ns[1].textContent))), 'going: the friend steps onto the pier');
    ok(await soon(async () => (await B.$eval('.tp-a-y', n => n.getAttribute('aria-pressed') === 'true') && await B.$eval('.tp-count', n => /2\s*명 갈래요/.test(n.textContent)))), '2 going');
    ok(await soon(async () => (await B.evaluate(() => document.documentElement.scrollWidth <= 390))), 'phone: nothing sticks out sideways');
    ok(await soon(async () => (await B.$eval('.tp-ans', n => { const r = n.getBoundingClientRect(); return r.right <= 390 && r.left >= 0; }))), 'phone: the answers fit');
    await shot(B, 't05_going_phone');
    await B.click('.tp-a-m'); await B.waitForTimeout(700);
    ok(await soon(async () => (await B.$$eval('.tp-mate.maybe', ns => ns.length === 1) && await B.$eval('.tp-count', n => /1\s*명 갈래요/.test(n.textContent) && /1\s*명 고민 중/.test(n.textContent)))), 'maybe: faded with a question mark, counted apart');
    await B.click('.tp-a-y'); await B.waitForTimeout(700);
    await B.evaluate(() => closeModal()); await B.waitForTimeout(300);
    await go(B, 'home', 1500);
    ok(await until(() => B.$eval('.tp-card', n => /2\s*명이 같이 가요/.test(n.textContent))), 'the friend\'s home has the trip card too');
    await B.$eval('.tp-card', n => n.scrollIntoView({ block: 'center' })); await B.waitForTimeout(300);
    ok(await soon(async () => (await B.$eval('.tp-card', n => n.getBoundingClientRect().right <= 390 + 1))), 'phone: the card fits');
    await shot(B, 't06_card_phone');
    // A's home learns the second one
    await A.evaluate(() => tpLoad(true)); await A.waitForTimeout(800);
    ok(await until(() => A.$eval('.tp-card', n => /2\s*명이 같이 가요/.test(n.textContent))), 'the host\'s home: 2 going');

    /* ---------- the day: the crew's catches add up live ---------- */
    await srv('/__sb/trips', { shift: -4, code });
    await A.evaluate(() => tpLoad(true)); await B.evaluate(() => tpLoad(true)); await A.waitForTimeout(900);
    ok(await until(() => A.$eval('.tp-card', n => n.classList.contains('is-today') && /오늘 출조/.test(n.textContent) && /0\s*마리/.test(n.textContent))), 'trip day: the card says 오늘 출조, 0 fish so far');
    const addFish = (p, sp, len) => p.evaluate(([sp, len]) => { S.me.catches = S.me.catches || []; S.me.catches.push({ id: 'tp' + Math.random().toString(36).slice(2, 8), sp, len, ts: Date.now(), at: Date.now(), st: 'ok', sc: 30 }); return store.saveMe(); }, [sp, len]);
    await addFish(B, 'kurodai', 41.5); await A.waitForTimeout(2500);
    ok(await until(() => A.$eval('.tp-card', n => /1\s*마리/.test(n.textContent))), 'B\'s fish shows on A\'s card');
    await addFish(B, 'mejina', 33); await A.waitForTimeout(400);
    ok(await until(() => A.$eval('#toast-root', n => /오늘 함께 2마리/.test(n.textContent)), 6000, 60), 'a cheer when the crew lands another (2 today)');
    await addFish(A, 'kurodai', 38);
    // an old catch and a rejected one don't count
    await B.evaluate(() => { S.me.catches.push({ id: 'old1', sp: 'suzuki', len: 70, ts: Date.now() - 6 * 864e5, at: Date.now(), st: 'ok' }, { id: 'no1', sp: 'suzuki', len: 90, ts: Date.now(), at: Date.now(), st: 'no' }); return store.saveMe(); });
    await A.waitForTimeout(1500);
    await A.click('.tp-card [data-tpopen]'); await A.waitForTimeout(1500);
    ok(await until(() => A.$eval('.tp-rec', n => /지금까지/.test(n.textContent) && n.querySelector('[data-tprec]').textContent === '3')), 'the record so far: 3 fish (an old and a rejected catch left out)');
    ok(await soon(async () => (await A.$eval('.tp-rec', n => /2\s*종/.test(n.textContent.replace(/\s+/g, ' ')) || n.querySelectorAll('.tp-rec-big b')[1].textContent === '2'))), '2 kinds');
    ok(await soon(async () => (await A.$eval('.tp-rec', n => /바다친구님의 감성돔 41\.5/.test(n.textContent) && n.querySelector('li.mvp') && /바다친구/.test(n.querySelector('li.mvp').textContent)))), 'the biggest (B\'s 감성돔 41.5 cm) and the MVP (B, 2 fish)');
    ok(await soon(async () => (await A.$eval('.tp-dock', n => n.classList.contains('live')))), 'the pier glows on the day');
    await shot(A, 't07_day_pc');
    await A.click('[data-tpimg]'); await A.waitForTimeout(1800);
    ok(await soon(async () => (await A.$eval('.share-card img', n => n.naturalWidth === 1080 && n.naturalHeight === 1350).catch(() => false))), 'the record card picture (1080×1350)');
    await shot(A, 't08_record_card');
    await A.keyboard.press('Escape'); await A.waitForTimeout(300); await A.keyboard.press('Escape'); await A.waitForTimeout(300);
    // after the day: no more answers, the record stays
    await srv('/__sb/trips', { shift: -1, code });
    await B.evaluate(c => tpOpen(c), code); await B.waitForTimeout(1200);
    ok(await until(() => B.$eval('.tp', n => /지난 약속/.test(n.textContent) && /함께 낚은 기록/.test(n.textContent) && !n.querySelector('.tp-ans') && !n.querySelector('[data-tpinv]'))), 'the day after: the record, no answers, no invite');
    await B.evaluate(() => closeModal()); await B.waitForTimeout(300);

    /* ---------- calling one off ---------- */
    await A.evaluate(() => { location.hash = 'home'; }); await A.waitForTimeout(500);
    await A.click('#wx-card .pl-peek'); await A.waitForTimeout(1200);
    await A.click('.pl-det [data-tpnew]'); await A.waitForTimeout(500);
    await A.fill('#tp-place', 'abc.com 앞'); await A.click('#tp-make'); await A.waitForTimeout(600);
    ok(await soon(async () => (await A.$eval('#tp-msg', n => !n.hidden && /인터넷 주소/.test(n.textContent)).catch(() => false))), 'a web address in the place is refused');
    await A.fill('#tp-place', '송정 해변'); await A.click('#tp-make'); await A.waitForTimeout(1300);
    await A.click('[data-tpcancel]'); await A.waitForTimeout(300);
    ok(await soon(async () => (await A.$eval('[data-tpcancel]', n => /한 번 더/.test(n.textContent)))), 'calling off asks for a second tap');
    await A.click('[data-tpcancel]'); await A.waitForTimeout(900);
    ok(await until(() => A.$eval('.tp', n => /취소했어요/.test(n.textContent) && n.querySelector('.tp-tix.gone'))), 'called off: the ticket greys out and says so');

    /* ---------- English, a server without 0031 ---------- */
    await B.evaluate(() => { setLang('en'); rerender(); }); await B.waitForTimeout(1500);
    await B.evaluate(c => tpOpen(c), code); await B.waitForTimeout(1200);
    ok(await until(() => B.$eval('.tp', n => /Fishing trip/.test(n.textContent) && /The crew record/.test(n.textContent))), 'English: the trip');
    await B.evaluate(() => closeModal());
    await srv('/__sb/feature?trip=0', {});
    const N = await mk('N'); await onboard(N, '구서버');
    await N.evaluate(() => fetch('/__sb/feature?trip=0')); await N.evaluate(() => tpLoad(true)); await N.waitForTimeout(600);
    await go(N, 'home', 1200);
    await N.click('#wx-card .pl-peek'); await N.waitForTimeout(1500);
    ok(await soon(async () => (!(await N.$('.pl-det [data-tpnew]')) && !(await N.$('.tp-card')))), 'a server without trips: no trip button, no card');
    await N.evaluate(() => fetch('/__sb/feature?trip=1'));
  } catch (e) { logs.push('CRASH ' + (e.stack || e)); fails.push('crash'); }
  finally {
    await b.close();
    console.log(logs.join('\n'));
    console.log(fails.length ? `FAILED: ${fails.length}` : 'ALL PASSED');
    process.exit(fails.length ? 1 : 0);
  }
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
