// Live features with several people at once: the open chat, 1:1 between friends, 찌릿 라이브 (the game on the real map:
// on the spot, floats seen by others, the bite, the fight, the catch, the book, far-away casts on a phone), the operator's
// board tools, comment editing and leaving (회원 탈퇴).
// Run with a fresh fake server up (node web/server.js). Screenshots land in tests/out/live/.
const { chromium } = require('playwright'); const fs = require('fs');
const LIB = p => require.resolve(p, { paths: [require('path').join(__dirname, '..')] });
const FAKE = fs.readFileSync(__dirname + '/fake-supabase.js', 'utf8');
const LEAF = fs.readFileSync(LIB('leaflet/dist/leaflet.js'), 'utf8');
const QRLIB = fs.readFileSync(LIB('qrcode-generator/qrcode.js'), 'utf8');
const OUT = __dirname + '/../out/live/'; fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:8768/index.html';
// the update notes this build would show: marked as seen, so no dialog gets in the way (whatever the current id is)
const WN = (fs.readFileSync(__dirname + '/../../index.html', 'utf8').match(/WHATS_NEW = '([^']+)'/) || [])[1] || '';
const logs = [], fails = [], PAGES = []; const ok = (c, m) => { logs.push((c ? '✓ ' : '✗ ') + m); if (!c) fails.push(m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dump = async () => (await fetch('http://127.0.0.1:8768/__sb/dump')).json();
const feature = q => fetch('http://127.0.0.1:8768/__sb/feature?' + q);
// wait until fn() is truthy (polling), up to ms; returns the last value
async function until(fn, ms = 6000, step = 150) { const t0 = Date.now(); let v; while (Date.now() - t0 < ms) { try { v = await fn(); } catch (e) { v = null; } if (v) return v; await sleep(step); } return v; }

(async () => {
  const b = await chromium.launch();
  try {
    const mk = async (name, opts = {}) => {
      const ctx = await b.newContext(Object.assign({ viewport: { width: 1360, height: 860 }, locale: 'ko-KR' }, opts.ctx || {}));
      await ctx.addInitScript(wn => { try { localStorage.setItem('eosin.welcomed', '1'); localStorage.setItem('eosin.rkMode', '"real"'); localStorage.setItem('eosin.wn', JSON.stringify(wn)); } catch (e) { } }, WN);
      // the live map draws the test tiles (a lakeside town) instead of asking the tile server
      await ctx.addInitScript(() => { window.LIVE_TILES = { tiles: '/tests/fixtures/tiles/{z}/{x}/{y}.pbf', glyphs: '', minzoom: 10 }; });
      await ctx.route('https://cdn.jsdelivr.net/npm/@supabase/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      await ctx.route('https://cdn.jsdelivr.net/npm/qrcode-generator**', r => r.fulfill({ contentType: 'text/javascript', body: QRLIB }));
      await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: LEAF }));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com|open-meteo\.com/, r => r.abort());
      await ctx.route('https://tnvzckfssjocgtmlxkii.supabase.co/functions/v1/**', async r => {
        const req = r.request(); const body = JSON.parse(req.postData() || '{}');
        if (/\/push$/.test(req.url())) { const j = await (await fetch('http://127.0.0.1:8768/__fn/push', { method: 'POST', headers: { 'x-auth': req.headers()['authorization'] || '' }, body: req.postData() || '{}' })).json(); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(j) }); }
        if (/\/review$|\/news$/.test(req.url())) return r.fulfill({ contentType: 'application/json', body: '{}' });
        if (body.mode === 'status') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ai: false, images: false, provider: null }) });
        return r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":{"code":"ai_not_configured"}}' });
      });
      const p = await ctx.newPage();
      p.on('pageerror', e => { logs.push(name + ' PAGEERROR: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')); fails.push(name + ' pageerror ' + e.message); });
      p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) logs.push(name + ' console.error: ' + m.text().slice(0, 220)); });
      await p.goto(BASE + '#home'); await p.waitForTimeout(1500);
      p._ctx = ctx; p._name = name; PAGES.push(p);
      return p;
    };
    const go = async (p, h, w = 900) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(w); };
    const onboard = async (p, nick) => { await go(p, 'home'); await p.click('[data-act="onboard"]:visible'); await p.waitForTimeout(400); await p.fill('#pf-nick', nick); await p.selectOption('#pf-home', 'KS'); if (await p.$('#onb-noid')) await p.click('#onb-noid'); else await p.click('#onb-go'); await p.waitForTimeout(1500); };
    const shot = (p, n, full) => p.screenshot({ path: OUT + n + '.png', fullPage: !!full });
    const closeModals = async p => { for (let i = 0; i < 5; i++) { const xs = await p.$$('.modal-wrap.in .modal-x'); if (!xs.length) break; await xs[xs.length - 1].click(); await p.waitForTimeout(320); } };
    const toasts = p => p.$$eval('.toast', ns => ns.map(n => n.textContent).join(' | '));
    const uidOf = p => p.evaluate(() => S.uid);

    /* ---------- people ---------- */
    const LAKE = { latitude: 47.36655, longitude: 8.54135, accuracy: 12 }; // on the quay, a cast away from the lake
    const A = await mk('A', { ctx: { geolocation: LAKE, permissions: ['geolocation'] } }); await onboard(A, '갯바위왕');
    const B = await mk('B', { ctx: { geolocation: { latitude: 47.36640, longitude: 8.54180, accuracy: 15 }, permissions: ['geolocation'] } }); await onboard(B, '감성돔러버');
    const OP = await mk('OP'); await onboard(OP, '관리테스트');
    await go(OP, 'claim', 600); await OP.fill('#cl-code', 'testcode1234abcd'); await OP.click('#cl-go'); await OP.waitForTimeout(2400); await closeModals(OP);
    ok(await soon(async () => (await OP.evaluate(() => S.isOwner))), 'operator signed in');
    const aId = await uidOf(A), bId = await uidOf(B), opId = await uidOf(OP);
    ok(!!aId && !!bId && aId !== bId, 'two separate accounts');
    // the menu has the live sea right under home; the park and the mini games are gone
    ok(await soon(async () => (await A.$eval('.nav > a[data-route="live"]', n => !n.hidden && /찌릿 라이브/.test(n.textContent)))), 'live in the menu');
    ok(await soon(async () => (!(await A.$('.nav a[data-route="park"], .nav a[data-route="games"]')))), 'no park, no mini games in the menu');
    ok(await soon(async () => (await A.$eval('.nav a[data-route="chat"]', n => !n.hidden))), 'chat in the menu');

    /* ---------- the open chat ---------- */
    await go(A, 'chat', 1200); await go(B, 'chat', 1200); await go(OP, 'chat', 1200);
    ok(await soon(async () => (!!(await A.$('#chat-form')))), 'chat: A can write');
    await A.fill('#chat-text', '안녕하세요 다들 반가워요'); await A.press('#chat-text', 'Enter');
    ok(!!(await until(() => B.$$eval('#chat-log .cm-body', ns => ns.some(n => n.textContent === '안녕하세요 다들 반가워요')))), 'chat: B sees A\'s message live');
    ok(await soon(async () => (await A.$eval('#chat-text', n => n.value === ''))), 'chat: the box empties after sending');
    let d = await dump();
    const m1 = Object.values(d.T.chat).find(r => r.body === '안녕하세요 다들 반가워요');
    ok(!!m1 && m1.uid === aId && m1.nick === '갯바위왕', 'chat: the server wrote who said it');
    await A.fill('#chat-text', '여기 들어와요 www.scam-shop.com'); await A.press('#chat-text', 'Enter'); await A.waitForTimeout(700);
    ok(await soon(async () => (/링크/.test(await toasts(A)))), 'chat: links refused with a reason');
    await A.fill('#chat-text', '연락주세요 010-1234-5678'); await A.press('#chat-text', 'Enter'); await A.waitForTimeout(700);
    ok(await soon(async () => (/전화번호/.test(await toasts(A)))), 'chat: phone numbers refused');
    d = await dump();
    ok(!Object.values(d.T.chat).some(r => /scam|010-/.test(r.body)), 'chat: refused messages were not stored');
    // the profanity mask (shown masked, kept as typed)
    await A.fill('#chat-text', '아 시발 놓쳤다'); await A.press('#chat-text', 'Enter');
    ok(!!(await until(() => B.$$eval('#chat-log .cm-body', ns => ns.some(n => n.textContent === '아 ** 놓쳤다')))), 'chat: bad words masked for readers');
    await shot(B, 'l01_chat_B');
    // B reports A's first message
    const m1sel = `#chat-log [data-cm="${m1.id}"] [data-cmmore]`;
    await B.click(m1sel); await B.waitForTimeout(400);
    ok(await soon(async () => (!!(await B.$('[data-cma="report"]')) && !(await B.$('[data-cmute]')))), 'chat: a member sees report, not the operator tools');
    await B.click('[data-cma="report"]'); await B.waitForTimeout(900);
    d = await dump();
    ok((d.T.suggest[bId] && d.T.suggest[bId].data.items || []).some(s => s.cat === 'report' && s.ref === 'chat:' + m1.id && s.about === aId), 'chat: the report reaches the operator inbox');
    // the operator: hide it, then mute A for 10 minutes, then lift it
    await until(() => OP.$(m1sel)); await OP.click(m1sel); await OP.waitForTimeout(400);
    ok(await soon(async () => (!!(await OP.$('[data-cma="hide"]')) && (await OP.$$('[data-cmute]')).length === 4)), 'chat: the operator gets hide and mute');
    await OP.click('[data-cma="hide"]'); await OP.waitForTimeout(1200);
    d = await dump();
    ok(d.T.chat[m1.id].hidden === true, 'chat: hidden on the server');
    ok(!!(await until(() => B.$$eval('#chat-log .cm-body', ns => !ns.some(n => n.textContent === '안녕하세요 다들 반가워요')))), 'chat: the hidden message disappears for others');
    const m2 = Object.values(d.T.chat).find(r => r.body === '아 시발 놓쳤다');
    await OP.click(`#chat-log [data-cm="${m2.id}"] [data-cmmore]`); await OP.waitForTimeout(400);
    await OP.click('[data-cmute="10"]'); await OP.waitForTimeout(900);
    ok(await soon(async () => (/10|채팅할 수 없어요/.test(await toasts(OP)))), 'chat: mute confirmed to the operator');
    await A.fill('#chat-text', '저 말 좀 할게요'); await A.press('#chat-text', 'Enter'); await A.waitForTimeout(800);
    ok(await soon(async () => (/막았어요/.test(await toasts(A)))), 'chat: a muted person is told until when');
    ok(await soon(async () => (/막았어요/.test(await A.$eval('#chat-note', n => n.textContent).catch(() => '')))), 'chat: the mute note stays under the box');
    await OP.click(`#chat-log [data-cm="${m2.id}"] [data-cmmore]`); await OP.waitForTimeout(400); await OP.click('[data-cmute="0"]'); await OP.waitForTimeout(800);
    await A.fill('#chat-text', '이제 됐다'); await A.press('#chat-text', 'Enter');
    ok(!!(await until(() => B.$$eval('#chat-log .cm-body', ns => ns.some(n => n.textContent === '이제 됐다')))), 'chat: talking again after the mute is lifted');

    /* ---------- 1:1 between friends ---------- */
    await A.evaluate(u => friendAction('req', u), bId); await B.waitForTimeout(1200);
    await until(() => B.evaluate(u => relation(u) === 'in', aId));
    await B.evaluate(u => friendAction('acc', u), aId);
    ok(!!(await until(() => A.evaluate(u => relation(u) === 'friend', bId))), 'friends: A and B are friends');
    await go(B, 'home', 700);
    await go(A, 'chat', 800); await A.click('[data-ctab="dm"]'); await A.waitForTimeout(500);
    ok(await soon(async () => (!!(await A.$(`[data-dmpeer="${bId}"]`)))), 'dm: the friend is in the list');
    await A.click(`[data-dmpeer="${bId}"]`); await A.waitForTimeout(500);
    await A.fill('#dm-text', '내일 새벽에 같이 갈래요?'); await A.press('#dm-text', 'Enter');
    ok(!!(await until(() => B.$eval('.nav [data-dmbadge]', n => !n.hidden && n.textContent === '1'))), 'dm: unread count next to the menu');
    ok(!!(await until(() => B.evaluate(() => notiList().some(x => x.k === 'dm')))), 'dm: a line in the notifications');
    d = await dump();
    const dm1 = Object.values(d.T.dm).find(r => r.body === '내일 새벽에 같이 갈래요?');
    ok(!!dm1 && dm1.sender === aId && [dm1.a, dm1.b].sort().join() === [aId, bId].sort().join(), 'dm: stored for the two of them');
    ok(d.PUSHLOG.some(x => x.kind === 'dm' && x.ref === String(dm1.id)), 'dm: the friend\'s phone is asked to be told');
    await B.click('.noti-btn:visible'); await B.waitForTimeout(500);
    await shot(B, 'l02_noti_dm');
    await B.click('.nt-item.k-dm'); await B.waitForTimeout(900);
    ok(await soon(async () => (await B.evaluate(u => S.route === 'chat' && S.chatTab === 'dm' && S.dmPeer === u, aId))), 'dm: the notification opens the conversation');
    await go(B, 'home', 500); await go(B, 'dm', 700);
    ok(await soon(async () => (await B.evaluate(() => S.route === 'chat' && S.chatTab === 'dm' && !S.dmPeer && location.hash === '#chat'))), 'dm: a phone notice (#dm) opens the conversations');
    await B.click(`[data-dmpeer="${aId}"]`); await B.waitForTimeout(500);
    ok(await soon(async () => (await B.$$eval('#dm-log .cm-body', ns => ns.some(n => n.textContent === '내일 새벽에 같이 갈래요?')))), 'dm: B reads it');
    ok(!!(await until(() => B.$eval('.nav [data-dmbadge]', n => n.hidden))), 'dm: read, the count goes away');
    await B.fill('#dm-text', '좋아요! 5시에 봐요'); await B.press('#dm-text', 'Enter');
    ok(!!(await until(() => A.$$eval('#dm-log .cm-body', ns => ns.some(n => n.textContent === '좋아요! 5시에 봐요')))), 'dm: A sees the reply live');
    await shot(A, 'l03_dm_A');
    // someone who is not a friend can neither write nor read
    const C = await mk('C'); await onboard(C, '지나가는사람');
    const cId = await uidOf(C);
    const cTry = await C.evaluate(async u => { try { await APP_AUTH.dm.send(u, '안녕'); return 'sent'; } catch (e) { return e.code; } }, aId);
    ok(cTry === 'not_friends', 'dm: a stranger cannot write');
    ok(await soon(async () => ((await C.evaluate(() => APP_AUTH.dm.list())).length === 0)), 'dm: a stranger reads nothing');
    const opRead = await OP.evaluate(() => APP_AUTH.dm.list());
    ok(opRead.length === 0, 'dm: not even the operator reads 1:1');

    /* ---------- 찌릿 라이브: two anglers on the same quay ---------- */
    const lvCfg = cfg => fetch('http://127.0.0.1:8768/__sb/live_cfg', { method: 'POST', body: JSON.stringify(cfg) }).then(r => r.json());
    const press = async p => { await p.dispatchEvent('#lv-main', 'pointerdown'); await p.dispatchEvent('#lv-main', 'pointerup'); };
    const ph = p => p.evaluate(() => LV.phase);
    await lvCfg({ cfg: { tier: 4, big: false, u: .5, school: 2, rate: 1.25 } });
    await go(A, 'park', 2500); // an old link to the park lands on the live sea
    ok(await soon(async () => (await A.evaluate(() => location.hash === '#live' && S.route === 'live'))), 'live: old park links open the live sea');
    ok(!!(await until(() => A.$('#lv-cover [data-lv="go-geo"]'), 20000)), 'live: the first visit explains the game and asks about location');
    ok(await soon(async () => (/이 기기에서만/.test(await A.$eval('#lv-cover .lv-priv', n => n.textContent)))), 'live: and says what happens to the location');
    await shot(A, 'l04_live_intro');
    await A.click('[data-lv="go-geo"]');
    ok(!!(await until(() => A.evaluate(() => LV.mode === 'site' && !!LV.stand && LV.site), 20000)), 'live: by the water → fishing on the spot');
    ok(await soon(async () => (await A.evaluate(() => LV.near && LV.near.d > 5 && LV.near.d < 100 && LV.near.kind === 'fresh'))), 'live: the lake is a cast away (fresh water)');
    ok(!!(await until(() => A.evaluate(() => LV.schools.length > 0 && LV.schools.every(s => LMAP.waterAt(LV.water, s.lng, s.lat))), 8000)), 'live: schools show, only on water');
    ok(await soon(async () => (/현장/.test(await A.$eval('#lv-chips', n => n.textContent)) && /캐스팅/.test(await A.$eval('#lv-mtxt', n => n.textContent)))), 'live: the chips say "on the spot", the button says "cast"');
    ok(await soon(async () => (await A.$eval('#lv-fx', n => n.width > 300 && n.height > 300) && (await A.evaluate(() => !!(LV.ang.at && LV.ang.tip && LV.ang.tip.y < LV.h))))), 'live: my angler stands on the map');
    await A.waitForTimeout(600); await shot(A, 'l04b_live_site');
    await go(B, 'live', 2500); await until(() => B.$('#lv-cover [data-lv="go-geo"]'), 20000); await B.click('[data-lv="go-geo"]');
    ok(!!(await until(() => B.evaluate(() => LV.mode === 'site' && !!LV.stand), 20000)), 'live: B is on the quay too');
    // a tap on the water aims there; a tap on land does not
    const aim = await A.evaluate(() => { const t0 = lvAim(); lvTap(LV.stand.lng, LV.stand.lat); const onLand = LV.target; lvTap(t0.lng, t0.lat); return { onLand: !!onLand, d: LMAP.dist(LV.stand, LV.target), kind: LV.target.kind }; });
    ok(!aim.onLand && aim.d > 5 && aim.d <= 60 && aim.kind === 'fresh', 'live: a tap on the water aims within the rod\'s reach — ' + JSON.stringify(aim));
    // A casts: B sees the float (A's fish takes its time, so B can fumble first)
    await lvCfg({ cfg: { waitMin: 7000, waitMax: 7400 } });
    await press(A);
    ok(!!(await until(async () => (await ph(A)) === 'wait', 8000)), 'live: A\'s float is in the water');
    ok(!!(await until(() => B.evaluate(u => { const o = LV.others.get(u); return o && o.f === 'float_basic' && o.n === '갯바위왕' && Math.abs(o.y - 47.366) < .01; }, aId), 8000)), 'live: B sees A\'s float on the same water');
    ok(await soon(async () => (/찌 1개/.test(await B.$eval('#lv-chips', n => n.textContent)))), 'live: B\'s chips count the floats');
    await B.evaluate(u => { const o = LV.others.get(u); if (o) LV.map.jumpTo({ center: [o.x, o.y] }); }, aId); await B.waitForTimeout(500); await shot(B, 'l05a_live_friend_float');
    ok(await soon(async () => (/친구 1/.test(await B.$eval('#lv-chips', n => n.textContent)) && await B.evaluate(u => lvIsFr(u), aId))), 'live: A is B\'s friend: the chips say a friend is on the water (and the float gets a sky-blue tag)');
    // emotes: A waves while waiting; B sees a bubble over A's float (who and which move only, no place)
    await A.click('#lv-emo-b'); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.$$eval('#lv-emo .lv-emob', ns => ns.length === 4 && !ns[0].classList.contains('lock') && ns.slice(1).every(n => n.classList.contains('lock')) && /150P/.test(ns[1].textContent)))), 'emote: the picker — waving free, the rest locked with a price');
    await shot(A, 'l05c_live_emote_pick');
    await A.click('[data-emo-go="wave"]');
    ok(await A.$eval('#lv-emo', n => n.hidden) && !!(await until(() => A.evaluate(() => LV.ang.act === 'wave' && !!LV.emoMe), 2000, 50)), 'emote: my angler waves (and the picker closes)');
    ok(await soon(async () => (await A.evaluate(() => LV.phase === 'wait'))), 'emote: the float stays in the water');
    ok(!!(await until(() => B.evaluate(u => { const m = LV.emos.get(u); return m && m.e === 'wave' && m.n === '갯바위왕'; }, aId), 5000)), 'emote: B sees A wave over A\'s float');
    await B.waitForTimeout(300); await shot(B, 'l05d_live_emote_seen'); await A.waitForTimeout(200); await shot(A, 'l05e_live_emote_wave');
    ok(await soon(async () => (await B.evaluate(() => { const n0 = LV.emos.size; emoGot({ u: 'x1', e: 'nope', n: 'q' }); emoGot({ u: myId(), e: 'wave' }); emoGot({ e: 'wave' }); return LV.emos.size === n0; }))), 'emote: unknown moves, my own echo and nameless ones are ignored');
    ok(await soon(async () => (await B.evaluate(() => { emoGot({ u: 'x2', e: 'dance', n: '<b>z</b>' }); emoGot({ u: 'x2', e: 'bow', n: 'z' }); const ts = $$('.lv-tick.emo'); return ts.length === 1 && !ts[0].querySelector('b b') && /춤을 췄어요/.test(ts[0].textContent) && LV.emos.get('x2').e === 'dance'; }))), 'emote: someone without a float out shows in the ticker once (spaced out, plain-text names)');
    // B strikes too early: the fish is gone
    await lvCfg({ cfg: { waitMin: 1300, waitMax: 1700 } });
    await press(B); await until(async () => (await ph(B)) === 'wait', 8000); await B.waitForTimeout(150); await press(B);
    ok(!!(await until(async () => (await ph(B)) === 'idle', 4000)) && /너무 빨랐어요/.test(await B.$eval('#lv-hint', n => n.textContent)), 'live: striking before the bite loses the fish');
    // A: the bite → strike → fight → land
    ok(!!(await until(async () => (await ph(A)) === 'bite', 14000, 50)), 'live: the bite comes');
    const biteUi = await A.evaluate(() => [$('#lv-banner').textContent, $('#lv-mtxt').textContent]);
    await press(A);
    ok(/찌릿!/.test(biteUi[0]) && /챔질!/.test(biteUi[1]), 'live: "찌릿!" and the button says strike');
    await shot(A, 'l05_live_bite');
    ok(!!(await until(async () => (await ph(A)) === 'fight', 6000)), 'live: a good strike hooks the fish');
    ok(await soon(async () => (await A.evaluate(() => !!LV.k.sp && SPI[LV.k.sp].w !== 'S' && SPI[LV.k.sp].r <= 4 && LV.k.cm > 5))), 'live: a freshwater fish of that region, no higher than the class rolled');
    await A.evaluate(() => { window.__bot = setInterval(() => { if (LV.phase !== 'fight' || !LV.f) return; LV.hold = LV.f.T < 60 ? true : LV.f.T > 76 ? false : LV.hold; }, 30); });
    await A.waitForTimeout(900); ok(await soon(async () => (await A.$eval('#lv-fight', n => !n.hidden && /m|놓으세요|감으세요/.test(n.textContent)))), 'live: the fight shows how far the fish is');
    await shot(A, 'l05b_live_fight');
    ok(!!(await until(async () => (await ph(A)) === 'result', 60000)), 'live: reeled in');
    await A.evaluate(() => clearInterval(window.__bot));
    ok(await soon(async () => (await A.evaluate(() => LV.ang.act === 'result' || LV.ang.act === 'walk'))), 'live: the angler holds the fish up');
    const res = await until(() => A.$eval('#lv-res', n => (n.hidden ? '' : n.textContent)), 5000) || '';
    ok(/cm/.test(res) && /15P/.test(res) && /×1\.25/.test(res) && /도감 첫 등록 \+10P/.test(res) && /현장/.test(res) && /1등/.test(res) && /지금 팔기 \+15P/.test(res), 'live: the catch card — size, today\'s price (12 × 1.25), new in the book, on the spot, first on the board');
    await A.waitForTimeout(700); await shot(A, 'l06_live_catch');
    // the brag card: a story-sized picture, the character holding the fish, no spot in it
    ok(await soon(async () => (await A.$eval('.lv-rshare', n => /자랑하기/.test(n.textContent)).catch(() => false))), 'live: the catch card has a share button');
    const story = await A.evaluate(async () => {
      const b = await lvStoryBlob(LV.res); const u = URL.createObjectURL(b);
      const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = u; });
      const c = document.createElement('canvas'); c.width = 108; c.height = 192; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 108, 192);
      const px = (x, y) => [...g.getImageData(x, y, 1, 1).data];
      window.__story = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      return { type: b.type, size: b.size, w: im.width, h: im.height, mid: px(54, 80), corner: px(2, 190), where: lvWhere(LV.res._to), to: !!LV.res._to };
    });
    try { const d = await A.evaluate(() => window.__story); fs.writeFileSync(OUT + '/l06t_story_card.jpg', Buffer.from(d.split(',')[1], 'base64')); } catch (e) { }
    ok(story.type === 'image/jpeg' && story.w === 1080 && story.h === 1920 && story.size > 40000, 'live: the brag card is a 1080×1920 picture');
    ok(story.corner[0] < 40 && story.corner[2] < 60 && story.mid.some(v => v > 90), 'live: dark navy around, something drawn in the middle');
    ok(story.to && typeof story.where === 'string' && !/\d+\.\d{3}/.test(story.where), 'live: the card names the water area at most (no coordinates)');
    await A.click('.lv-rshare'); await A.waitForTimeout(1500);
    ok(await soon(async () => (await A.$eval('.modal-wrap.in .share-card.tall', n => /자랑 카드/.test(n.textContent) && /스토리 크기/.test(n.textContent) && !!n.querySelector('.sc-img') && !!n.querySelector('#sc-save[download]')).catch(() => false))), 'live: on a computer, "Share" opens the picture with a save button');
    await A.waitForTimeout(500); await shot(A, 'l06s_live_story');
    await A.evaluate(() => { const b = $('.modal-wrap.in [data-close], .modal-wrap.in .modal-x'); if (b) b.click(); else closeModal($('.modal-wrap.in')); }); await A.waitForTimeout(400);
    ok(await soon(async () => (await A.$eval('#lv-res', n => !n.hidden))), 'live: closing the picture leaves the catch card');
    ok(!!(await until(() => B.$$eval('.lv-tick', ns => ns.some(n => /갯바위왕/.test(n.textContent) && /cm/.test(n.textContent))), 8000)), 'live: B\'s ticker tells of A\'s catch');
    // a friend's catch: B claps, A hears it
    ok(await soon(async () => (await B.$eval('.lv-tick.fr .lv-clap', n => /박수/.test(n.textContent) && n.dataset.clap.length > 0).catch(() => false))), 'live: a friend\'s catch in the ticker has a clap button');
    await B.waitForTimeout(400); await shot(B, 'l06c_live_clap_btn');
    await until(() => B.evaluate(() => { const b = document.querySelector('.lv-tick.fr .lv-clap:not([disabled])'); if (!b) return false; b.click(); return true; }), 8000); // the line slides by: no waiting until it stands still
    ok(await soon(async () => (await B.$eval('.lv-clap.done', n => n.disabled && /박수 보냄/.test(n.textContent)).catch(() => false))), 'live: one clap per catch (the button says it was sent)');
    ok(!!(await until(() => A.$$eval('.lv-tick.clapgot', ns => ns.some(n => /감성돔러버님이 박수를 보냈어요/.test(n.textContent))), 6000)), 'live: A sees B\'s clap');
    await A.waitForTimeout(300); await shot(A, 'l06d_live_clap_got');
    ok(await soon(async () => (await A.evaluate(() => { const n0 = $$('.lv-tick.clapgot').length; lvClapGot({ to: myId(), from: 'someone', n: '<b>z</b>' }); lvClapGot({ to: myId(), from: 'someone', n: 'z' }); lvClapGot({ to: 'other', from: 'x2', n: 'q' }); return $$('.lv-tick.clapgot').length === n0 + 1 && !$('.lv-tick.clapgot b'); }))), 'live: claps for someone else are not shown, one person\'s claps are spaced out, names are plain text');
    ok(!!(await until(() => B.evaluate(u => !LV.others.has(u), aId), 8000)), 'live: and A\'s float is gone from B\'s map');
    const stA = await A.evaluate(() => APP_AUTH.live.state());
    ok(stA.dex.length === 1 && stA.me && stA.me.r === 1 && stA.bal === 10 && stA.day.fish === 1 && stA.feed[0].a === aId && stA.net.length === 1 && stA.net[0].p === 15, 'live: the server kept the fish (in the net), the first-catch points and the board');
    ok(await soon(async () => (/10/.test(await A.$eval('#lv-wallet', n => n.textContent)) && (await A.$eval('#lv-nb', n => n.textContent)) === '1')), 'live: the wallet on the map shows the points, the keepnet button counts one fish');
    // sell it straight from the card
    await A.click('[data-lv="sellnow"]');
    ok(!!(await until(() => A.evaluate(() => $('#lv-res').hidden && LV.st.bal === 25 && LV.st.net.length === 0 && LV.st.day.pts === 15), 5000)), 'live: "sell now" pays today\'s price and empties the net');
    ok(await soon(async () => (/25/.test(await A.$eval('#lv-wallet', n => n.textContent)) && /15\/80/.test(await A.$eval('#lv-wallet', n => n.textContent)) && await A.$eval('#lv-nb', n => n.hidden))), 'live: the wallet shows the sale and what was sold today');
    ok((await dump()).ZPS.wal[aId].bal === 25, 'live: the points are on the server');
    // the book: my fish, the board, how it works
    await A.click('#lv-book'); await A.waitForTimeout(700);
    ok(await soon(async () => (await A.$$eval('.lv-book .lv-dx.got', ns => ns.length === 1) && /1/.test(await A.$eval('.lv-book .lv-bsum b', n => n.textContent)))), 'book: one species caught, the rest are shadows');
    await shot(A, 'l06b_live_book');
    await A.click('[data-lvtab="set"]'); await A.waitForTimeout(1200);
    ok(await soon(async () => (await A.evaluate(() => { const sp = LV.st.dex[0].sp, want = LSET.st.sets.filter(x => x.sps.includes(sp)).length; return $$('.ls-set').length === 12 && $$('.ls-set .ls-fish li.got').length === want && LSET.st.sets.every(x => x.have.length === (x.sps.includes(sp) ? 1 : 0)); }))), 'sets: on a computer too, the fish just caught already counts in every set that has it');
    await shot(A, 'l06e_live_sets_pc');
    await A.click('[data-lvtab="wk"]'); await A.waitForTimeout(700);
    ok(await soon(async () => (await A.$$eval('.lv-book .lv-board li.me', ns => ns.length === 1) && /300P/.test(await A.$eval('.lv-book', n => n.textContent)))), 'book: the weekly board with me on it and the prizes');
    await A.click('[data-lvtab="how"]'); await A.waitForTimeout(700);
    await A.click('.lv-book .lv-opt .sw'); await A.waitForTimeout(200);
    ok(await soon(async () => (await A.evaluate(() => LV.anon === true))), 'book: "hide my float" can be switched on');
    await closeModals(A);
    // hidden: A casts again and B sees nothing
    await press(A); await until(async () => (await ph(A)) === 'wait', 8000); await B.waitForTimeout(1500);
    ok(await soon(async () => (await B.evaluate(u => !LV.others.has(u), aId))), 'live: a hidden float does not show on other maps');
    await until(async () => (await ph(A)) === 'bite', 8000); await A.waitForTimeout(1500);
    ok(!!(await until(async () => (await ph(A)) === 'idle', 4000)) && /놓쳤어요/.test(await A.$eval('#lv-hint', n => n.textContent)), 'live: a bite left alone is a missed bite');
    // the real weather (0025): rain over the lake — drops on the map, a tag that says the bite comes a little sooner,
    // and the cast tells the server the weather (a server without it yet gets the plain cast)
    let wxQ = '';
    await A._ctx.route(/api\.open-meteo\.com/, r => { wxQ = r.request().url(); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ utc_offset_seconds: 3600, current: { temperature_2m: 11.4, weather_code: 63, wind_speed_10m: 3.2, wind_direction_10m: 200, wind_gusts_10m: 5 }, hourly: { time: [], precipitation_probability: [] }, daily: { sunrise: ['2026-11-21T07:40'], sunset: ['2026-11-21T16:50'] } }) }); });
    await A.evaluate(() => { localStorage.removeItem('eosin.wx2'); LWX.key = ''; lwxRefresh(); });
    ok(!!(await until(() => A.evaluate(() => LWX.kind === 'rain'), 6000)), 'weather: the live map reads the area\'s weather (rain)');
    ok(/latitude=47\.400&longitude=8\.500/.test(wxQ), 'weather: asked for the area rounded to about 10 km, not the spot — ' + wxQ.split('?')[1].slice(0, 40));
    ok(!!(await until(() => A.$eval('#lv-chips .lv-chip.wx', n => /비/.test(n.textContent) && /11°/.test(n.textContent) && /입질 ▲/.test(n.textContent)).catch(() => false), 3000)), 'weather: the tag says rain, the temperature and that bites come sooner');
    await A.waitForTimeout(600);
    ok(await soon(async () => (await A.evaluate(() => LWX.drops.length > 30))), 'weather: rain falls on the map');
    await A.click('#lv-chips .lv-chip.wx'); await A.waitForTimeout(300);
    ok(await soon(async () => (/먹이가 떠내려와서/.test(await A.$eval('#lv-hint', n => n.textContent)))), 'weather: tapping the tag says why');
    await shot(A, 'l06c_live_rain');
    await press(A); await until(async () => (await ph(A)) === 'wait', 8000);
    const cw = (await lvCfg({})).casts[aId];
    ok(cw && cw.wx === 'rain' && cw.call === 'live_cast_wx', 'weather: the cast tells the server it is raining — ' + JSON.stringify(cw && { wx: cw.wx, call: cw.call }));
    ok(await soon(async () => (/오늘은 입질이 조금 빨라요/.test(await A.$eval('#lv-hint', n => n.textContent)))), 'weather: the first cast in the rain says the bite comes sooner');
    await until(async () => (await ph(A)) === 'idle', 9000);
    await lvCfg({ cfg: { noWx: true } });
    await press(A); await until(async () => (await ph(A)) === 'wait', 8000);
    const cw2 = (await lvCfg({ cfg: { noWx: false } })).casts[aId];
    ok(await soon(async () => (cw2 && cw2.call === 'live_cast' && cw2.wx === null && (await ph(A)) === 'wait')), 'weather: a server without the weather yet still takes the cast');
    await until(async () => (await ph(A)) === 'idle', 9000);
    ok(await soon(async () => (await A.evaluate(() => ['clear', 'cloud', 'fog', 'rain', 'snow', 'storm', 'wind', 'rain'].join() === [{ code: 0 }, { code: 3 }, { code: 45 }, { code: 81 }, { code: 73 }, { code: 95, wind: 20 }, { code: 61, wind: 9 }, { code: 53 }].map(lwxKind).join() && lwxKind(null) === null))), 'weather: the kinds read from the forecast (storm first, then strong wind)');
    // fog: the far side of the view fades; snow drifts; reduced motion keeps only the still tint
    await A.evaluate(() => { LWX.d = { code: 45, wind: 1, t: 6, at: nowMs() }; LWX.kind = 'fog'; LWX.at = nowMs(); lvHud(); });
    await A.waitForTimeout(500); ok(await soon(async () => (/안개/.test(await A.$eval('#lv-chips .lv-chip.wx', n => n.textContent)))), 'weather: fog shows as fog');
    await shot(A, 'l06d_live_fog');
    await A.evaluate(() => { LWX.d = { code: 3, wind: 2, t: 9, at: nowMs() }; LWX.kind = 'cloud'; LWX.at = nowMs(); LWX.key = '47.4,8.5'; LWX.asked = nowMs(); lvHud(); });
    // inviting a friend: a link to this water (rough spot, nickname), and B arriving by it
    await A.click('#lv-inv'); await A.waitForTimeout(500);
    const inv = await A.$eval('#lv-invurl', n => n.value).catch(() => '');
    ok(await soon(async () => (/#live=8\.54\d,47\.36\d,%EA%B0%AF/.test(inv) && /약 100 m/.test(await A.$eval('.lv-inv', n => n.textContent)))), 'invite: the link holds the water\'s rough spot and my nickname, and says so — ' + inv);
    await shot(A, 'l07_live_invite');
    await closeModals(A);
    await B.evaluate(() => { LV.map.jumpTo({ center: [8.53, 47.376], zoom: 15 }); });
    await go(B, inv.split('#')[1], 1500);
    ok(await soon(async () => (await B.evaluate(() => location.hash === '#live' && S.route === 'live' && !!LV.inv && LV.inv.n === '갯바위왕' && LV.mode === 'remote'))), 'invite: the link opens the live sea at the friend\'s water');
    ok(await soon(async () => (/갯바위왕님이 부른 물가/.test(await B.$eval('#lv-hint', n => n.textContent)))), 'invite: and says who called');
    ok(!!(await until(() => B.evaluate(() => { const c = LV.map.getCenter(); return !!LV.stand && LMAP.dist(LV.stand, { lng: 8.541, lat: 47.367 }) < 1600 && Math.abs(c.lat - 47.367) < .01; }), 8000)), 'invite: B stands on that shore, ready to cast');
    ok(await soon(async () => (await B.evaluate(() => { lvGeo(); return !!LV.inv; }))), 'invite: my own location does not pull me away');
    // leaving the page takes the angler off the water
    await go(A, 'home', 800); await go(B, 'home', 600);
    ok(/지금 바다에 찌를/.test(await A.$eval('.lt', n => n.textContent)) && !!(await until(() => A.$$eval('.lt-feed li', ns => ns.length >= 1), 5000)), 'home: the door to the live sea shows the latest catch');
    ok(!!(await until(async () => { d = await dump(); return !Object.values(d.RT).some(keys => keys.length); }, 8000)), 'live: nobody left in the rooms');
    logs.push('  realtime messages sent: ' + d.RTSTATS.sent + ', delivered: ' + d.RTSTATS.delivered);

    /* ---------- the board: my posts, editing a comment, the operator deleting for good ---------- */
    await go(A, 'board', 800); await A.click('#v-board .bd-head [data-bd="write"]'); await A.waitForTimeout(400);
    await A.fill('#pw-title', '감성돔 포인트 질문'); await A.fill('#pw-body', '남해 쪽 갯바위 추천 부탁드려요'); await A.click('#pw-form button[type="submit"]'); await A.waitForTimeout(1200);
    d = await dump();
    const post = (d.T.board[aId].data.posts || []).find(p => p.title === '감성돔 포인트 질문');
    ok(!!post, 'board: A posted');
    const pkey = aId + '|' + post.id;
    await B.evaluate(k => openPost(k), pkey); await B.waitForTimeout(500);
    await B.fill('#pc-body', '거제 쪽 괜찮아요'); await B.click('#pc-form button[type="submit"]'); await B.waitForTimeout(1000);
    d = await dump();
    const cmt = (d.T.board[bId].data.cmts || []).find(c => c.p === pkey);
    ok(!!cmt, 'board: B commented');
    await B.click(`[data-cmtedit="${cmt.id}"]`); await B.waitForTimeout(300);
    ok(await soon(async () => (!!(await B.$('.cmt-edit-ta')))), 'board: editing my comment');
    await B.fill('.cmt-edit-ta', '거제 지세포 쪽 괜찮아요 (수정)'); await B.click('[data-cmteditf] button[type="submit"]'); await B.waitForTimeout(1000);
    d = await dump();
    const cmt2 = d.T.board[bId].data.cmts.find(c => c.id === cmt.id);
    ok(cmt2.body === '거제 지세포 쪽 괜찮아요 (수정)' && cmt2.upd > cmt2.ts, 'board: the comment changed on the server');
    ok(await soon(async () => (/수정됨/.test(await B.$eval('#post-box', n => n.textContent)))), 'board: shown as edited');
    ok(await soon(async () => (!(await B.$('[data-cmtadel]')) && !(await B.$('#pl-adel')))), 'board: members have no operator delete');
    await shot(B, 'l12_cmt_edit');
    await closeModals(B);
    // my posts only
    await go(B, 'board', 600); await B.click('#v-board .bd-head [data-bd="write"]'); await B.waitForTimeout(300); await B.fill('#pw-title', 'B의 조황'); await B.fill('#pw-body', '오늘 꽝이었어요'); await B.click('#pw-form button[type="submit"]'); await B.waitForTimeout(1200);
    await go(A, 'board', 600); await A.click('[data-bdmine]'); await A.waitForTimeout(400);
    const mineTitles = await A.$$eval('#bd-list .bd-title', ns => ns.map(n => n.textContent));
    ok(mineTitles.length === 1 && mineTitles[0] === '감성돔 포인트 질문', 'board: "my posts" shows only mine');
    await A.click('[data-bdmine]'); await A.waitForTimeout(300);
    ok(await soon(async () => ((await A.$$('#bd-list .bd-title')).length >= 2)), 'board: everything again');
    // the operator deletes B's comment and A's post for good (two taps each)
    await go(OP, 'board', 600); await OP.evaluate(k => openPost(k), pkey); await OP.waitForTimeout(600);
    const cdel = await OP.$(`[data-cmtadel="${bId}|${cmt.id}"]`);
    ok(!!cdel, 'board: the operator can delete any comment');
    await cdel.click(); await OP.waitForTimeout(200); await cdel.click(); await OP.waitForTimeout(1200);
    d = await dump();
    ok(!d.T.board[bId].data.cmts.some(c => c.id === cmt.id), 'board: the comment is gone from the server');
    ok(!!(d.T.admin_docs.mod && d.T.admin_docs.mod.data.hc[bId + '|' + cmt.id]), 'board: and kept out of sight');
    const pdel = await OP.$('#pl-adel'); await pdel.click(); await OP.waitForTimeout(200); await pdel.click(); await OP.waitForTimeout(1400);
    d = await dump();
    ok(!d.T.board[aId].data.posts.some(p => p.id === post.id), 'board: the post is gone from the server');
    ok(!!(await until(() => A.evaluate(id => !myBoardDoc().posts.some(p => p.id === id), post.id))), 'board: A\'s own copy follows');
    // A saving the board again (a like) does not bring the post back
    await A.evaluate(k => { myBoardDoc().likes.push(k); return store.saveBoard(); }, bId + '|x'); await A.waitForTimeout(800);
    d = await dump();
    ok(!d.T.board[aId].data.posts.some(p => p.id === post.id), 'board: a later save from A keeps it deleted');

    /* ---------- leaving (회원 탈퇴) ---------- */
    // C (no login ID) is A's friend and has said something in the open chat
    await C.evaluate(u => friendAction('req', u), aId); await A.waitForTimeout(1200);
    await until(() => A.evaluate(u => relation(u) === 'in', cId)); await A.evaluate(u => friendAction('acc', u), cId); await A.waitForTimeout(1200);
    await go(C, 'chat', 900); await C.fill('#chat-text', '저 곧 탈퇴해요'); await C.press('#chat-text', 'Enter'); await C.waitForTimeout(900);
    d = await dump();
    ok(!!d.T.anglers[aId].data.fr[cId] && Object.values(d.T.chat).some(r => r.uid === cId), 'leave: C has a friend and a chat message');
    await go(C, 'prefs', 900);
    ok(await soon(async () => (!!(await C.$('[data-act="withdraw"]')))), 'leave: the button is in Settings');
    await C.click('[data-act="withdraw"]'); await C.waitForTimeout(500);
    ok(await soon(async () => (await C.$eval('#wd-go', n => n.disabled))), 'leave: disabled until the word is typed');
    ok(await soon(async () => (!(await C.$('#wd-pass')))), 'leave: no password asked without a login ID');
    await C.fill('#wd-word', '탈퇴'); await C.waitForTimeout(100);
    ok(await soon(async () => (await C.$eval('#wd-go', n => !n.disabled))), 'leave: enabled after typing 탈퇴');
    await shot(C, 'l13_withdraw');
    await C.click('#wd-go');
    await C.waitForTimeout(3600);
    d = await dump();
    ok(!d.T.anglers[cId], 'leave: C\'s profile is gone');
    ok(!Object.values(d.T.chat).some(r => r.uid === cId), 'leave: C\'s chat messages are gone');
    ok(!d.T.anglers[aId].data.fr[cId], 'leave: removed from A\'s friends');
    const cAfter = await C.evaluate(() => ({ me: localStorage.getItem('eosin.me'), uid: S.uid, nick: S.me && S.me.nick }));
    ok(!cAfter.me && !cAfter.nick && cAfter.uid !== cId, 'leave: this device starts over (new visitor, nothing kept)');
    // D has a login ID: the password is asked, a wrong one refused
    const D = await mk('D'); await onboard(D, '아이디있음');
    const dId = await uidOf(D);
    await D.evaluate(() => APP_AUTH.ids.register('dtest01', 'pass1234')); await D.evaluate(() => { S.loginId = undefined; });
    await go(D, 'prefs', 900); await D.click('[data-act="withdraw"]'); await D.waitForTimeout(600);
    ok(await soon(async () => (!!(await D.$('#wd-pass')))), 'leave: the password is asked with a login ID');
    await D.fill('#wd-pass', 'wrongpass'); await D.fill('#wd-word', '탈퇴'); await D.click('#wd-go'); await D.waitForTimeout(900);
    ok(await soon(async () => (/비밀번호가 맞지 않아요/.test(await D.$eval('#wd-err', n => n.hidden ? '' : n.textContent)))), 'leave: a wrong password is refused');
    d = await dump(); ok(!!d.T.anglers[dId], 'leave: nothing removed after a wrong password');
    await D.fill('#wd-pass', 'pass1234'); await D.click('#wd-go'); await D.waitForTimeout(3600);
    d = await dump();
    ok(!d.T.anglers[dId] && !d.logins.includes('dtest01'), 'leave: D and the login ID are gone');
    // the operator can't leave here; an old server says it is not ready yet
    await go(OP, 'prefs', 800); await OP.click('[data-act="withdraw"]'); await OP.waitForTimeout(500);
    await OP.fill('#wd-word', '탈퇴'); await OP.click('#wd-go'); await OP.waitForTimeout(900);
    ok(await soon(async () => (/운영자 계정/.test(await OP.$eval('#wd-err', n => n.textContent)))), 'leave: the operator account is refused');
    await closeModals(OP);
    await feature('wd=0');
    await go(B, 'prefs', 800); await B.click('[data-act="withdraw"]'); await B.waitForTimeout(500);
    await B.fill('#wd-word', '탈퇴'); await B.click('#wd-go'); await B.waitForTimeout(900);
    ok(await soon(async () => (/준비하는 중/.test(await B.$eval('#wd-err', n => n.textContent)))), 'leave: not on the server yet → says so, nothing lost');
    d = await dump(); ok(!!d.T.anglers[bId], 'leave: B is still there');
    await feature('wd=1');
    await closeModals(B);

    /* ---------- a phone ---------- */
    const P = await mk('P', { ctx: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
    await lvCfg({ cfg: { missions: ['fish3', 'remote', 'sell'], visitPay: true } });
    await onboard(P, '폰낚시꾼'); const pId = await uidOf(P);
    // a phone with no location: far-away casts only, a few a day
    await lvCfg({ cfg: { tier: 2, big: false, u: .4, remote: 2 } });
    await P.evaluate(() => lsSet('liveAt', { lng: 8.53, lat: 47.376 })); // where this phone last looked at the map: in town, a walk from the water
    await P.click('#v-home a[href="#live"]'); await P.waitForTimeout(2500);
    ok(await soon(async () => (await P.evaluate(() => S.route === 'live') && await P.$eval('.tabbar', n => n.getBoundingClientRect().height > 50))), 'phone: from the home page to the live sea, the bar below stays');
    await until(() => P.$('#lv-cover [data-lv="go-look"]'), 20000); await P.click('[data-lv="go-look"]');
    ok(!!(await until(() => P.evaluate(() => LV.mode === 'remote' && !!LV.stand), 25000)), 'phone: without location → a far-away cast, standing at the nearest shore');
    ok(await soon(async () => (await P.$eval('.lv', n => { const r = n.getBoundingClientRect(); return r.width >= 389 && r.height > 600 && r.bottom <= innerHeight - 50; }))), 'phone: the map fills the screen above the tab bar');
    ok(await soon(async () => (/원정 2\/2/.test(await P.$eval('#lv-chips', n => n.textContent)))), 'phone: the chip counts the far-away casts');
    await P.waitForTimeout(800); await shot(P, 'l14_phone_live');
    await P.click('#lv-inv'); await P.waitForTimeout(500);
    ok(await soon(async () => (await P.$eval('.modal-wrap.in .modal', n => { const r = n.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && /친구/.test(n.textContent); }) && await P.$eval('#lv-inv', n => { const r = n.getBoundingClientRect(); return r.width >= 40 && r.right <= innerWidth; }))), 'phone: the invite button and sheet fit the screen');
    await shot(P, 'l14b_phone_invite'); await closeModals(P);
    // a real tap on the map: on water it aims
    const pt = await P.evaluate(() => { const t0 = lvAim(), q = LV.map.project([t0.lng, t0.lat]), r = LV.map.getCanvas().getBoundingClientRect(); return { x: r.left + q.x, y: r.top + q.y }; });
    await P.touchscreen.tap(pt.x, pt.y); await P.waitForTimeout(500);
    ok(await soon(async () => (await P.evaluate(() => !!LV.target && LMAP.dist(LV.stand, LV.target) <= 60))), 'phone: a tap on the water sets the target');
    await press(P); ok(!!(await until(async () => (await ph(P)) === 'bite', 12000, 60)), 'phone: far-away cast → bite');
    await press(P); await until(async () => (await ph(P)) === 'fight', 6000);
    await P.evaluate(() => { window.__bot = setInterval(() => { if (LV.phase !== 'fight' || !LV.f) return; LV.hold = LV.f.T < 60 ? true : LV.f.T > 76 ? false : LV.hold; }, 30); });
    ok(!!(await until(async () => (await ph(P)) === 'result', 60000)), 'phone: landed');
    const resP = await until(() => P.$eval('#lv-res', n => (n.hidden ? '' : n.textContent)), 5000) || '';
    ok(await soon(async () => (/3P/.test(resP) && /살림망에 넣고 한 번 더/.test(resP) && !/현장/.test(await P.$eval('.lv-rtags', n => n.textContent)))), 'phone: a far-away catch is worth half (2 × 1.25 → 3P)');
    ok(await soon(async () => (await P.$$eval('#lv-res .lv-rbtn .btn', ns => ns.every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth - 8 && b.scrollWidth <= b.clientWidth + 1; })))), 'phone: the three buttons fit');
    await P.waitForTimeout(600); await shot(P, 'l14b_phone_catch');
    ok(await soon(async () => (await P.$eval('.lv-rshare', b => { const r = b.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(document.querySelector('.lv-rtier')); const t = rg.getBoundingClientRect(), f = document.querySelector('.lv-rfish').getBoundingClientRect(); return r.right <= innerWidth - 8 && r.height >= 34 && r.left >= t.right && r.bottom <= f.top; }).catch(() => false))), 'phone: the share button fits and covers neither the class nor the fish');
    await P.click('.lv-rshare'); await P.waitForTimeout(1800);
    ok(await soon(async () => (await P.$eval('.modal-wrap.in .share-card.tall .sc-img', n => { const r = n.getBoundingClientRect(); return n.naturalWidth === 1080 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }).catch(() => false))), 'phone: the brag card fits the screen');
    await shot(P, 'l14c_phone_story'); await closeModals(P);
    await P.click('[data-lv="again"]'); await P.waitForTimeout(300);
    // the bell: the dear fish shows up as this morning's news (what the morning phone note says)
    await P.evaluate(() => notiScan());
    ok(await soon(async () => (await P.evaluate(() => notiList().some(x => x.k === 'lvmkt' && x.x === 1.25 && x.p === 3) && /×1\.25/.test(notiText(notiList().find(x => x.k === 'lvmkt')))))), 'bell: a fish that sells dear today is in the notifications');
    ok(await soon(async () => (await P.evaluate(() => { const a = lvTideAt(Date.parse('2026-11-24T03:00:00Z')), b = lvTideAt(Date.parse('2026-11-17T03:00:00Z')); return a >= 0 && a <= 1 && b >= 0 && b <= 1 && typeof lvSpringToday() === 'boolean'; }))), 'the tide-day helper works');
    // the keepnet: the fish is there with its price; let one go needs two taps; selling pays
    await P.click('#lv-net'); await P.waitForTimeout(700);
    ok(await soon(async () => (await P.$$eval('.lv-netl li', ns => ns.length === 1 && /3P/.test(ns[0].textContent) && /×1\.25/.test(ns[0].textContent)) && /모두 팔기 \+3P/.test(await P.$eval('.lv-nall', n => n.textContent)))), 'net: the fish with today\'s price, and "sell all"');
    ok(await soon(async () => (await P.$eval('.lv-book .seg', n => n.getBoundingClientRect().height < 60) && await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth))), 'net: the five tabs fit on one line on a phone');
    await shot(P, 'l14c_phone_net');
    await P.click('.lv-nfree'); await P.waitForTimeout(200);
    ok(await soon(async () => (await P.$eval('.lv-nfree', n => n.classList.contains('armed')) && await P.evaluate(() => LV.st.net.length === 1))), 'net: "let go" asks once more first');
    await P.click('[data-lvsell]');
    ok(!!(await until(() => P.evaluate(() => LV.st.net.length === 0 && LV.st.bal === 18 && !document.querySelector('.lv-netl') && /비어/.test(document.querySelector('#lv-bbody').textContent)), 5000)), 'net: sold — 10 for the new species + 3, and the net is empty');
    await closeModals(P);
    // today's missions: the far-away fish is done, one of three landed, one of three sold; the visit paid 5P
    ok((await dump()).ZPS.led.some(x => x.acct === pId && x.ref === 'visit:' + (new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)) && x.d === 5), 'missions: the first visit of the day paid 5P');
    ok(!!(await until(() => P.evaluate(() => $('#lv-msb') && !$('#lv-msb').hidden && $('#lv-msb').textContent === '1'), 6000)), 'missions: the target button shows one mission ready');
    ok(await soon(async () => (/1일 연속/.test(await P.$eval('#lv-chips', n => n.textContent)))), 'missions: the chips show the streak');
    await P.click('#lv-dm'); await P.waitForTimeout(600);
    const msRows = await P.$$eval('.ms-modal .ms-m', ns => ns.map(n => [n.className, n.textContent.replace(/\s+/g, ' ')]));
    ok(msRows.length === 3 && /고기 3마리 낚기.*1 \/ 3/.test(msRows[0][1]) && /원정 낚시로 1마리/.test(msRows[1][1]) && /is-done/.test(msRows[1][0]) && /1 \/ 3/.test(msRows[2][1]), 'missions: three rows with how far each is — ' + JSON.stringify(msRows));
    ok(await soon(async () => (await P.$eval('.ms-modal', n => /1일 연속/.test(n.textContent) && /6일 더 오면 \+30P/.test(n.textContent)) && await P.$$eval('.ms-modal .ms-week i.on', ns => ns.length === 1))), 'missions: the streak, the week bar and the next prize');
    ok(await soon(async () => (await P.$eval('.modal-wrap.in .modal', n => { const r = n.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) && await P.$$eval('.ms-modal .ms-m', ns => ns.every(n => n.scrollWidth <= n.clientWidth + 1)) && await P.$eval('.ms-modal .ms-claim', b => b.getBoundingClientRect().right <= innerWidth - 8))), 'missions: the rows fit on a phone');
    await shot(P, 'l14d_phone_missions');
    ok(await soon(async () => (await P.$$eval('.ms-modal [data-msclaim="all"]', ns => ns.length === 0))), 'missions: no bonus before all three');
    await P.click('.ms-modal [data-msclaim="remote"]');
    ok(!!(await until(() => P.evaluate(() => LV.st.bal === 28 && /받음/.test($('.ms-modal .ms-m:nth-child(2)').textContent) && $('#lv-msb').hidden), 5000)), 'missions: claiming pays 10P once and the button says it was taken');
    ok(await soon(async () => ((await P.evaluate(() => APP_AUTH.live.claim('remote'))).err === 'already' && (await P.evaluate(() => APP_AUTH.live.claim('sell'))).err === 'not_done')), 'missions: the server pays a mission once, and not before it is done');
    await closeModals(P);
    // fish-book sets: five Korean freshwater fish make the set; the server pays once and the title is worn
    await fetch('http://127.0.0.1:8768/__sb/live_dex', { method: 'POST', body: JSON.stringify({ acct: pId, sps: ['funa', 'koi', 'bass', 'kerguigyo', 'namazu'] }) });
    await P.evaluate(() => lsLoad(true)); await P.waitForTimeout(300);
    await P.tap('#lv-book'); await P.waitForTimeout(700);
    ok(await soon(async () => (await P.$eval('[data-lvtab="set"]', n => /세트/.test(n.textContent) && n.querySelector('i') && !n.querySelector('i').hidden && n.querySelector('i').textContent === '1').catch(() => false))), 'sets: the book has a sets tab that says one set is ready');
    await P.tap('[data-lvtab="set"]'); await P.waitForTimeout(900);
    const lsRows = await P.$$eval('.ls-set', ns => ns.map(n => [n.dataset.lsk, n.className, n.textContent.replace(/\s+/g, ' ')]));
    ok(lsRows.length === 12 && ['spring', 'summer', 'autumn', 'winter'].includes(lsRows[0][0]) && /지금 계절/.test(lsRows[0][2]) && lsRows.filter(r => /지금 계절/.test(r[2])).length === 1, 'sets: twelve sets, the season we are in first — ' + JSON.stringify(lsRows.map(r => r[0])));
    const fr = lsRows.find(r => r[0] === 'fresh') || [];
    ok(/is-done/.test(fr[1]) && /우리 강·저수지/.test(fr[2]) && /5 \/ 5/.test(fr[2]) && /민물 고수/.test(fr[2]) && /받기 \+60P/.test(fr[2]), 'sets: the freshwater set is done, with its title and a claim button');
    ok(await soon(async () => (await P.$$eval('.ls-set[data-lsk="fresh"] .ls-fish li.got', ns => ns.length === 5) && await P.$$eval('.ls-set[data-lsk="rock"] .ls-fish li:not(.got)', ns => ns.length === 3 && ns.every(n => /\?\?\?/.test(n.textContent))))), 'sets: fish I have show, the rest are shadows');
    ok(await soon(async () => (await P.$eval('.modal-wrap.in .modal', n => { const r = n.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) && await P.$$eval('.ls-set', ns => ns.every(n => n.scrollWidth <= n.clientWidth + 1)) && await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth))), 'sets: fits the phone screen');
    await P.$eval('.ls-set[data-lsk="fresh"]', n => n.scrollIntoView({ block: 'center' })); await P.waitForTimeout(300); await shot(P, 'l14s_phone_sets');
    await P.tap('[data-lsclaim="fresh"]');
    ok(!!(await until(() => P.evaluate(() => LV.st.bal === 88 && $('.ls-set[data-lsk="fresh"]').classList.contains('is-wear') && /민물 고수/.test($('.ls-now .ls-chip').textContent)), 5000)), 'sets: claiming pays 60P and the first title is worn at once');
    ok(await soon(async () => ((await P.evaluate(() => APP_AUTH.live.setClaim('fresh'))).err === 'already' && (await P.evaluate(() => APP_AUTH.live.setClaim('rock'))).err === 'not_done' && (await P.evaluate(() => APP_AUTH.live.wear('rock'))).err === 'not_yours')), 'sets: the server pays once, not before it is done, and only my own titles can be worn');
    await P.waitForTimeout(300); await P.$eval('.ls-head', n => n.scrollIntoView({ block: 'start' })); await shot(P, 'l14t_phone_sets_claimed');
    ok(await soon(async () => (await P.evaluate(() => zpWhy({ r: 'prize', ref: 'set:fresh', d: 60 }) === '도감 세트 「우리 강·저수지」 완성' && !zpCelebrate.__x))), 'sets: the points book says where the set points came from');
    await P.tap('[data-lvtab="wk"]'); await P.waitForTimeout(1200);
    ok(await soon(async () => (await P.$eval('.lv-board li.me [data-lvtitle]', n => !n.hidden && n.textContent === '민물 고수').catch(() => false))), 'sets: my title shows next to my name on the weekly board');
    ok(await soon(async () => (await P.$$eval('.lv-board li:not(.me) [data-lvtitle]', ns => ns.every(n => n.hidden)))), 'sets: people without a title show none');
    await shot(P, 'l14u_phone_board_title');
    await closeModals(P);
    await P.evaluate(() => lsWear({ dataset: { lswear: '' }, disabled: false })); await P.waitForTimeout(500);
    ok(await soon(async () => (await P.evaluate(() => LSET.st.title === null && !LSET.titles[myId()]))), 'sets: the title can be taken off');
    await P.evaluate(() => lsWear({ dataset: { lswear: 'fresh' }, disabled: false })); await P.waitForTimeout(500);
    // a server without the update: the sets quietly stay away
    await lvCfg({ cfg: { noSets: true } });
    ok(await soon(async () => (await P.evaluate(async () => { const keep = LSET.st; LSET.st = null; await lsLoad(true); const off = LSET.off; LSET.off = false; LSET.st = keep; return off; }))), 'sets: a server without the update turns the sets off (no error)');
    await lvCfg({ cfg: { noSets: false } });
    await go(P, 'home', 1500);
    ok(await soon(async () => (await P.$$eval('.ms-card .ms-m', ns => ns.length === 3) && await P.$eval('.ms-card', n => /오늘의 미션/.test(n.textContent) && /라이브에서 하기/.test(n.textContent) && n.getBoundingClientRect().right <= innerWidth))), 'missions: the home page shows today\'s missions');
    await P.$eval('.ms-card', n => n.scrollIntoView({ block: 'center' })); await P.waitForTimeout(300); await shot(P, 'l14e_phone_home_missions');
    await go(P, 'live', 2500);
    await press(P); await until(async () => (await ph(P)) === 'wait', 8000); await press(P); await until(async () => (await ph(P)) === 'idle', 5000);
    ok(await soon(async () => (/원정 0\/2/.test(await P.$eval('#lv-chips', n => n.textContent)))), 'phone: two casts used');
    await P.waitForTimeout(2800); await press(P); await P.waitForTimeout(600);
    ok(!!(await until(async () => /다 썼어요/.test(await P.$eval('#lv-hint', n => n.textContent)) && await P.evaluate(() => LV.phase === 'idle'), 4000)), 'phone: no far-away casts left today — ' + await P.evaluate(() => JSON.stringify([LV.phase, $('#lv-hint').textContent, LV.st.day, document.querySelectorAll('.modal-wrap.in').length])));
    // emotes on a phone: the picker fits; a locked one leads to the shop
    await P.waitForTimeout(500); await P.tap('#lv-emo-b'); await P.waitForTimeout(400);
    ok(await soon(async () => (await P.$eval('#lv-emo', n => { const r = n.getBoundingClientRect(); return !n.hidden && r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight - 60; }) && await P.$eval('#lv-emo-b', n => n.getBoundingClientRect().bottom < innerHeight - 160))), 'phone: the emote button and picker fit the screen');
    await shot(P, 'l14f_phone_emotes');
    await P.tap('[data-emo-go="wave"]');
    ok(!!(await until(() => P.evaluate(() => LV.ang.act === 'wave'), 2000, 50)), 'phone: far-away, the angler on the shore waves');
    await P.waitForTimeout(700); await shot(P, 'l14g_phone_wave');
    await P.waitForTimeout(2200); await P.tap('#lv-emo-b'); await P.waitForTimeout(300); await P.tap('[data-emo-go="dance"]'); await P.waitForTimeout(1500);
    ok(await soon(async () => (await P.evaluate(() => S.route === 'lures' && S.shopTab === 'emote' && !!document.querySelector('.modal-wrap.in .emo-detail')))), 'phone: a locked emote opens it in the shop');
    await closeModals(P);
    await go(P, 'chat', 1000); await shot(P, 'l15_phone_chat');
    ok(await soon(async () => (await P.$eval('#chat-text', n => { const r = n.getBoundingClientRect(); return r.bottom < innerHeight - 50; }))), 'phone: the chat box sits above the tab bar');
    await P.click('[data-act="more"]'); await P.waitForTimeout(500);
    ok(await soon(async () => (await P.$$eval('.more a[href="#lures"], .more a[href="#chat"]', ns => ns.length === 2) && !(await P.$('.more a[href="#park"], .more a[href="#games"]')))), 'phone: the tackle shop and chat in the menu sheet, no park');
    await shot(P, 'l16_phone_more');
  } catch (e) { logs.push('CRASH ' + (e.stack || e)); fails.push('crash'); for (const p of PAGES) { try { await p.screenshot({ path: OUT + 'crash_' + p._name + '.png' }); } catch (x) { } } }
  console.log(logs.join('\n'));
  console.log(`\n${fails.length ? 'FAILED: ' + fails.length : 'ALL PASSED'}`);
  await b.close();
  process.exit(fails.length ? 1 : 0);
})();
// a question about the page may need a moment on a slow machine: true at once is true, else it is asked again for a few seconds
async function soon(fn, ms = 6000) { const t0 = Date.now(); for (;;) { let v = null; try { v = await fn(); } catch (e) { if (Date.now() - t0 > ms) throw e; } if (v || Date.now() - t0 > ms) return v; await new Promise(r => setTimeout(r, 120)); } }
