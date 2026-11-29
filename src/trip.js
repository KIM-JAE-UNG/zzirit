/* ===== 출조 약속 (fishing trips with friends): pick a day and a place in the week planner, make a trip, send the link.
   Whoever opens it answers 「갈래요」 / 「고민 중」 / 「못 가요」 and their character steps onto the pier with the others.
   The home card counts down to the day; on the day it adds up, live, what everyone going has caught (their catches are
   public already), and afterwards it is the crew's record card to share. The server keeps the trips (0031) and shows a
   trip only to people with its code; the spot is kept to about 10 km, only so everyone sees the same weather.
   Website only. ===== */
const TP = { list: null, at: 0, p: null, off: false, wrap: null, cur: null, n: {}, sel: 'y', want: null, busy: false };
const tpOn = () => window.APP_RT === 'web' && typeof APP_AUTH !== 'undefined' && !!(APP_AUTH && APP_AUTH.trip) && !TP.off;
const tpUrl = code => (SITE_URL || (location.origin + location.pathname)) + '#trip=' + code;
const tpToday = () => new Date(nowMs() + 9 * 3600e3).toISOString().slice(0, 10);
const tpDayOf = ms => new Date((+ms || 0) + 9 * 3600e3).toISOString().slice(0, 10);
const tpD = card => Math.round((Date.parse(card.day + 'T00:00:00Z') - Date.parse(tpToday() + 'T00:00:00Z')) / 864e5);
const tpDayName = day => (typeof plDayName === 'function' ? plDayName(day) : day.slice(5));
function tpDLabel(card) { const d = tpD(card); return d > 0 ? 'D-' + d : d === 0 ? t('tp_today') : t('tp_done'); }
function tpAng(uid) { if (uid === myId()) return S.me || null; return (S.anglers && S.anglers.get(uid)) || null; }
function tpNick(uid) { const a = tpAng(uid); return (a && a.nick) || t('tp_someone'); }
function tpErr(e) {
  if (e && (e.code === 'need_update' || e.code === 'not_granted')) { TP.off = true; return t('tp_off'); }
  const k = e && (e.err || e.code);
  return t('tp_e_' + k) !== 'tp_e_' + k ? t('tp_e_' + k) : t('tp_e_any');
}

/* --- my trips (for the home card) --- */
function tpLoad(force) {
  if (!tpOn() || !S.me || !S.me.nick) return Promise.resolve(null);
  if (TP.p) return TP.p;
  if (!force && TP.list && nowMs() - TP.at < 60e3) return Promise.resolve(TP.list);
  TP.p = APP_AUTH.trip.mine().then(r => {
    if (!r || !Array.isArray(r.trips)) return null;
    const was = JSON.stringify(TP.list); TP.list = r.trips; TP.at = nowMs();
    if (was !== JSON.stringify(TP.list) && S.route === 'home') rerenderSoon();
    return TP.list;
  }).catch(e => { if (e && (e.code === 'need_update' || e.code === 'not_granted')) { TP.off = true; if (S.route === 'home') rerenderSoon(); } return null; }).finally(() => { TP.p = null; });
  return TP.p;
}
function tpKeep(card) {
  if (!card || !card.code) return;
  const l = (TP.list || []).filter(x => x.code !== card.code);
  if (!card.gone && (card.me === 'y' || card.me === 'm') && tpD(card) >= -3) l.push(card);
  l.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  TP.list = l; TP.at = nowMs();
  if (S.route === 'home') rerenderSoon();
}

/* --- what the crew caught on the day (from everyone's public catches; rejected ones left out) --- */
function tpRecord(card) {
  const rows = []; let tot = 0, big = null; const sps = new Set();
  for (const w of card.who || []) {
    if (w.k !== 'y') continue;
    const a = tpAng(w.a), cs = ((a && a.catches) || []).filter(c => c && SPI[c.sp] && catchState(w.a, c) !== 'no' && tpDayOf(c.ts || c.at) === card.day);
    let best = null; for (const c of cs) { sps.add(c.sp); if (c.len && (!best || c.len > best.len)) best = c; if (c.len && (!big || c.len > big.c.len)) big = { c, uid: w.a }; }
    tot += cs.length; rows.push({ uid: w.a, a, n: cs.length, best });
  }
  rows.sort((x, y) => y.n - x.n || ((y.best && y.best.len) || 0) - ((x.best && x.best.len) || 0));
  return { tot, sp: sps.size, big, rows, mvp: rows[0] && rows[0].n ? rows[0].uid : null };
}

/* --- the home card: the next trip (or today's, with the live count) --- */
function tpCardHTML() {
  if (tpOn() && S.me && S.me.nick && !TP.p && (!TP.list || nowMs() - TP.at > 60e3)) setTimeout(() => tpLoad(), 0);
  if (!tpOn() || !TP.list || !TP.list.length) return '';
  const list = TP.list.filter(x => !x.gone && tpD(x) >= -3);
  if (!list.length) return '';
  const now = list.find(x => tpD(x) === 0) || list.find(x => tpD(x) > 0) || list[list.length - 1];
  const d = tpD(now), rec = d <= 0 ? tpRecord(now) : null, going = (now.who || []).filter(w => w.k === 'y');
  // a fish landed by the crew today: a cheer (once per new fish)
  if (rec && d === 0) { const was = TP.n[now.code]; TP.n[now.code] = rec.tot; if (was != null && rec.tot > was) setTimeout(() => tpCheer(now, rec), 300); }
  const more = list.length - 1;
  const lineMain = d > 0 ? t('tp_card_going', { n: now.y }) : d === 0 ? t('tp_card_live', { n: rec.tot }) : t('tp_card_rec', { n: rec.tot, s: rec.sp });
  return `<section class="tp-card${d === 0 ? ' is-today' : ''}" aria-label="${esc(t('tp_title'))}">
    <div class="tp-c-txt">
      <p class="tp-c-eye">${icon('users')}${t('tp_title')}<span class="tp-c-d num">${esc(tpDLabel(now))}</span></p>
      <h2>${esc(tpDayName(now.day))}</h2>
      <p class="tp-c-place">${icon('pin')}<span>${esc(now.place)}</span></p>
      <p class="tp-c-line" data-tpline>${lineMain}</p>
      <div class="tp-c-acts"><button class="btn btn-light" data-tpopen="${esc(now.code)}">${icon('users')}${t('tp_see')}</button>${more > 0 ? `<span class="tp-c-more">${t('tp_more', { n: more })}</span>` : ''}</div>
    </div>
    <div class="tp-c-art" aria-hidden="true">${going.slice(0, 5).map((w, i) => { const a = tpAng(w.a); return a ? `<img style="--i:${i}" src="${CH.url(charOf(a, w.a), 'body')}" alt="">` : ''; }).join('')}${d === 0 ? `<b class="tp-c-n num">${rec.tot}</b>` : ''}</div>
  </section>`;
}
function tpCheer(card, rec) {
  if (typeof LVS !== 'undefined') { LVS.play('land'); LVS.buzz([20, 40, 20]); }
  const last = rec.rows.find(r => r.n) || null;
  toast(t('tp_cheer', { n: rec.tot }), 'ok', 4200);
  $$('.tp-card .tp-c-n').forEach(b => { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
  if (TP.wrap && TP.cur && TP.cur.code === card.code) tpPaint();
  return last;
}

/* --- making a trip (from the planner's day) --- */
function tpNewOpen(c) {
  if (!tpOn()) { toast(t('tp_off'), 'warn'); return; }
  if (!S.me || !S.me.nick) { openOnboarding(() => tpNewOpen(c)); return; }
  const days = []; for (let i = 0; i < 14; i++) days.push(new Date(Date.parse(tpToday() + 'T00:00:00Z') + i * 864e5).toISOString().slice(0, 10));
  const p = (c && c.p) || (typeof wxPlaces === 'function' ? wxPlaces()[0] : null) || { name: '' };
  let day = c && c.dd && days.includes(c.dd.day) ? c.dd.day : days[1];
  const w = openModal(`<form class="tp-new" id="tp-new" novalidate>
    <p class="eyebrow">${icon('users')} ${t('tp_title')}</p>
    <h2>${t('tp_new_h')}</h2>
    <p class="lede">${t('tp_new_p')}</p>
    <div class="field"><span class="lbl">${t('tp_day')}</span><div class="tp-days" role="radiogroup" aria-label="${esc(t('tp_day'))}">${days.map(d => {
      const cell = c && typeof plCells === 'function' ? plCells().find(x => x.p === p && x.dd.day === d) : null;
      return `<button type="button" class="tp-day${plWeekend(d) ? ' we' : ''}" role="radio" aria-checked="${d === day}" data-tpday="${d}"><small>${d === tpToday() ? t('pl_today') : esc(plWd(d))}</small><b class="num">${esc(plDay(d, { day: 'numeric' }).replace(/[^0-9]/g, ''))}</b>${cell && cell.s.total != null ? `<i class="lvl-${cell.s.level}">${cell.s.total}</i>` : ''}</button>`;
    }).join('')}</div></div>
    <label class="field"><span class="lbl">${t('tp_place')}</span><input id="tp-place" maxlength="30" value="${esc(p.name || '')}" placeholder="${esc(t('tp_place_ph'))}" autocomplete="off"></label>
    <label class="field"><span class="lbl">${t('tp_note')} <small class="muted">${t('tp_opt')}</small></span><input id="tp-note" maxlength="80" placeholder="${esc(t('tp_note_ph'))}" autocomplete="off"></label>
    <p class="lv-priv">${icon('lock')}<span>${t('tp_priv')}</span></p>
    <p class="tp-msg" id="tp-msg" role="alert" hidden></p>
    <div class="actions"><button class="btn btn-primary" type="submit" id="tp-make">${icon('send')}${t('tp_make_go')}</button></div>
  </form>`, { label: t('tp_new_h'), noFocus: true });
  w.addEventListener('click', e => { const b = e.target.closest('[data-tpday]'); if (!b) return; day = b.dataset.tpday; $$('[data-tpday]', w).forEach(x => x.setAttribute('aria-checked', String(x === b))); if (typeof LVS !== 'undefined') LVS.buzz(6); });
  $('#tp-new', w).onsubmit = async e => {
    e.preventDefault();
    const btn = $('#tp-make', w), msg = $('#tp-msg', w); if (btn.disabled) return;
    const place = $('#tp-place', w).value.trim(), note = $('#tp-note', w).value.trim();
    if (!place) { msg.hidden = false; msg.textContent = t('tp_e_bad_place'); $('#tp-place', w).focus(); return; }
    btn.disabled = true; msg.hidden = true;
    try {
      const geo = p && p.lat != null ? { lat: Math.round(p.lat * 10) / 10, lon: Math.round(p.lon * 10) / 10 } : { lat: null, lon: null }; // about 10 km, for the weather only
      const r = await APP_AUTH.trip.make(day, place, geo.lat, geo.lon, !!p.fresh, p.rg || homeRegion(), note);
      if (!r || r.err) { msg.hidden = false; msg.textContent = tpErr(r); return; }
      closeModal(w); if (PL.wrap) closeModal(PL.wrap);
      tpKeep(r); TP.n[r.code] = undefined;
      if (typeof LVS !== 'undefined') { LVS.play('coin'); LVS.buzz(20); }
      tpView(r, { fresh: true });
    } catch (err) { msg.hidden = false; msg.textContent = tpErr(err); }
    finally { btn.disabled = false; }
  };
  setTimeout(() => { const i = $('#tp-place', w); if (i && !i.value) i.focus(); }, 80);
}

/* --- one trip --- */
async function tpOpen(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
  if (!code) return;
  if (!tpOn()) { toast(t('tp_off'), 'warn'); return; }
  try {
    const r = await APP_AUTH.trip.get(code);
    if (!r || r.err) { toast(tpErr(r), 'warn'); return; }
    tpKeep(r); tpView(r);
  } catch (e) { toast(tpErr(e), 'warn'); }
}
function tpView(card, opt = {}) {
  TP.cur = card;
  if (TP.wrap) { tpPaint(); return; }
  TP.wrap = openModal(`<div class="tp" data-tp></div>`, { wide: true, label: t('tp_title'), noFocus: true, onClose: () => { TP.wrap = null; TP.cur = null; } });
  tpPaint(opt);
  tpWx(card);
}
function tpPaint(opt = {}) {
  const el = TP.wrap && $('[data-tp]', TP.wrap), c = TP.cur; if (!el || !c) return;
  el.innerHTML = tpHTML(c, opt);
  if (TP.wx && TP.wx.code === c.code) tpWxPaint();
}
function tpHTML(c, opt) {
  const d = tpD(c), past = d < 0, who = c.who || [], going = who.filter(w => w.k === 'y'), maybe = who.filter(w => w.k === 'm');
  const crew = [...going, ...maybe].slice(0, 12), extra = going.length + maybe.length - crew.length;
  const mate = (w, i) => { const a = tpAng(w.a); const host = w.a === c.host; return `<figure class="tp-mate${host ? ' host' : ''}${w.k === 'm' ? ' maybe' : ''}${w.a === myId() ? ' me' : ''}" style="--i:${i}">
      ${w.k === 'm' ? '<span class="tp-q" aria-hidden="true">?</span>' : ''}${host ? `<span class="tp-flag" aria-hidden="true">${icon('flag')}</span>` : ''}
      ${a ? `<img src="${CH.url(charOf(a, w.a), 'body')}" alt="">` : `<span class="tp-ghost"></span>`}
      <figcaption>${esc(tpNick(w.a))}</figcaption></figure>`; };
  const ans = !c.mine && !past && !c.gone ? `<div class="tp-ans" role="group" aria-label="${esc(t('tp_ans_h'))}">${[['y', 'check', 'tp_a_y'], ['m', 'dots', 'tp_a_m'], ['n', 'x', 'tp_a_n']].map(([k, ic, lk]) =>
      `<button class="tp-a tp-a-${k}" data-tpans="${k}" aria-pressed="${c.me === k}">${icon(ic)}${t(lk)}</button>`).join('')}</div>` : '';
  const rec = d <= 0 ? tpRecord(c) : null;
  const recHTML = rec ? `<section class="tp-rec" aria-live="polite">
      <h3>${icon('fish')}${t(d === 0 ? 'tp_rec_live' : 'tp_rec_h')}</h3>
      <div class="tp-rec-big"><div><b class="num" data-tprec>${rec.tot}</b><span>${t('tp_rec_fish')}</span></div><div><b class="num">${rec.sp}</b><span>${t('tp_rec_sp')}</span></div><div><b class="num">${rec.big ? lenFmt(rec.big.c.len) : '—'}</b><span>${t('tp_rec_bigl')}</span></div></div>
      ${rec.big ? `<p class="tp-rec-top"><img src="${FD.thumb(SPI[rec.big.c.sp], 150, 84)}" alt=""><span>${t('tp_rec_bigw', { n: esc(tpNick(rec.big.uid)), f: esc(nameOf(rec.big.c.sp)), l: lenFmt(rec.big.c.len) })}</span></p>` : `<p class="muted">${t(d === 0 ? 'tp_rec_wait' : 'tp_rec_none')}</p>`}
      <ol class="tp-rows">${rec.rows.map(r => `<li class="${r.uid === rec.mvp ? 'mvp' : ''}">${avatar(r.a ? Object.assign({ _uid: r.uid }, r.a) : null, 30)}<b>${esc(tpNick(r.uid))}</b>${r.uid === rec.mvp ? `<span class="chip tp-mvp">${icon('trophy')}MVP</span>` : ''}<span class="num">${t('tp_rec_n', { n: r.n })}</span>${r.best ? `<small class="muted">${esc(nameOf(r.best.sp))} ${lenFmt(r.best.len)}</small>` : ''}</li>`).join('')}</ol>
      ${d === 0 ? `<p class="hint">${t('tp_rec_how')}</p>` : ''}
    </section>` : '';
  return `<header class="tp-tix${c.gone ? ' gone' : ''}">
      <div class="tp-tix-l"><p class="tp-eye">${icon('users')}${t('tp_title')}</p><h2>${esc(tpDayName(c.day))}</h2><p class="tp-place">${icon('pin')}<b>${esc(c.place)}</b></p>${c.note ? `<p class="tp-note">“${esc(c.note)}”</p>` : ''}</div>
      <div class="tp-tix-r"><b class="tp-dd num">${esc(c.gone ? t('tp_gone') : tpDLabel(c))}</b><span data-tpwx class="tp-wx"></span></div>
    </header>
    ${opt.fresh ? `<p class="tp-fresh">${icon('sparkle')}${t('tp_made')}</p>` : ''}
    <div class="tp-dock${d === 0 ? ' live' : ''}" aria-label="${esc(t('tp_crew', { n: going.length }))}">
      <div class="tp-crew">${crew.map(mate).join('')}${extra > 0 ? `<span class="tp-extra">+${extra}</span>` : ''}</div>
      <div class="tp-pier" aria-hidden="true"></div><div class="tp-sea" aria-hidden="true"><i></i><i></i></div>
    </div>
    <p class="tp-count"><span><b class="num">${going.length}</b>${t('tp_n_y')}</span>${maybe.length ? `<span><b class="num">${maybe.length}</b>${t('tp_n_m')}</span>` : ''}</p>
    ${c.gone ? `<p class="tp-msg">${t('tp_gone_p')}</p>` : ans}
    ${recHTML}
    ${c.gone ? '' : `<div class="actions tp-acts">
      ${past ? '' : `<button class="btn btn-primary" data-tpinv>${icon('user-plus')}${t('tp_inv')}</button>`}
      <button class="btn btn-line" data-tpimg>${icon('share')}${t(rec && rec.tot ? 'tp_img_rec' : 'tp_img')}</button>
      ${past ? '' : `<button class="btn btn-line" data-tpics>${icon('clock')}${t('pl_ics')}</button>`}
      ${c.mine && !past ? `<button class="btn btn-ghost tp-x" data-tpcancel>${t('tp_cancel')}</button>` : ''}
    </div>`}
    <p class="lv-priv">${icon('lock')}<span>${t('tp_priv2')}</span></p>`;
}
// the day's weather at the trip's area (about 10 km): the same score as the planner
function tpWx(c) {
  TP.wx = null;
  const d = tpD(c); if (c.lat == null || c.lon == null || d < 0 || d > 6 || typeof plFetch !== 'function' || !wxOn()) return;
  const place = { id: 'trip', name: c.place, lat: +c.lat, lon: +c.lon, fresh: !!c.fresh, rg: c.rg || homeRegion() };
  plFetch(place).then(r => { const dd = r && r.days.find(x => x.day === c.day); if (!dd) return; TP.wx = { code: c.code, s: plScore(dd, place) }; tpWxPaint(); });
}
function tpWxPaint() { const el = TP.wrap && $('[data-tpwx]', TP.wrap); if (!el || !TP.wx || !TP.wx.s || TP.wx.s.total == null) return; const s = TP.wx.s; el.className = 'tp-wx lvl-' + (s.level || 'none'); el.innerHTML = `<span>${icon('sun')}<b class="num">${s.total}</b>${esc(t('fs_pts'))}</span><small>${esc(t('fs_' + (s.level || 'ok')))}</small>`; }

async function tpAnswer(k, btn) {
  const c = TP.cur; if (!c || TP.busy) return;
  if (!S.me || !S.me.nick) { openOnboarding(() => tpAnswer(k)); return; }
  TP.busy = true; if (btn) btn.disabled = true;
  try {
    const r = await APP_AUTH.trip.answer(c.code, k);
    if (!r || r.err) { toast(tpErr(r), 'warn'); return; }
    const was = c.me; TP.cur = r; tpKeep(r); tpPaint();
    if (k === 'y' && was !== 'y') {
      if (typeof LVS !== 'undefined') { LVS.play('land'); LVS.buzz([15, 30, 15]); }
      const me = TP.wrap && $('.tp-mate.me', TP.wrap); if (me) me.classList.add('jump');
      toast(t('tp_ok_y'), 'ok');
    } else toast(t(k === 'm' ? 'tp_ok_m' : 'tp_ok_n'), 'info');
  } catch (e) { toast(tpErr(e), 'warn'); }
  finally { TP.busy = false; if (btn) btn.disabled = false; }
}
function tpInvite() {
  const c = TP.cur; if (!c) return;
  const url = tpUrl(c.code), msg = t('tp_inv_msg', { n: (S.me && S.me.nick) || t('tp_someone'), day: tpDayName(c.day), place: c.place });
  const w = openModal(`<div class="lv-inv">
    <h2>${icon('user-plus')} ${t('tp_inv')}</h2>
    <p class="lede">${t('tp_inv_p')}</p>
    <div class="field lv-invlink"><input class="mono" id="tp-invurl" readonly value="${esc(url)}" aria-label="${esc(t('lv_inv_copy'))}"></div>
    <div class="actions">${navigator.share ? `<button class="btn btn-primary" id="tp-invsend">${icon('share')}${t('lv_inv_share')}</button>` : ''}<button class="btn ${navigator.share ? 'btn-line' : 'btn-primary'}" data-copy="${esc(url)}">${icon('copy')}${t('lv_inv_copy')}</button></div>
  </div>`, { label: t('tp_inv') });
  const s = $('#tp-invsend', w); if (s) s.onclick = () => navigator.share({ title: t('tp_title'), text: msg, url }).catch(() => null);
  const i = $('#tp-invurl', w); if (i) i.onclick = () => i.select();
}
async function tpCancel(btn) {
  const c = TP.cur; if (!c || !c.mine) return;
  if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = t('tp_cancel_sure'); setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = t('tp_cancel'); } }, 4000); return; }
  try {
    const r = await APP_AUTH.trip.cancel(c.code);
    if (!r || r.err) { toast(tpErr(r), 'warn'); return; }
    c.gone = true; TP.list = (TP.list || []).filter(x => x.code !== c.code); tpPaint(); toast(t('tp_gone_ok'), 'info'); if (S.route === 'home') rerenderSoon();
  } catch (e) { toast(tpErr(e), 'warn'); }
}
function tpIcsSave() {
  const c = TP.cur; if (!c) return;
  const ymd = c.day.replace(/-/g, ''), nx = new Date(Date.parse(c.day + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  const e2 = v => String(v).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ZZIRIT//trip//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:zzirit-trip-${c.code}@zzirit`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd}`, `DTEND;VALUE=DATE:${nx}`, `SUMMARY:${e2(t('pl_cal', { place: c.place }))}`, `DESCRIPTION:${e2([c.note, tpUrl(c.code)].filter(Boolean).join('\n'))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  const url = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = `zzirit-trip-${c.day}.ics`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000); toast(t('pl_ics_ok'), 'ok');
}

/* --- the picture: the crew on the pier (1080×1350), and the day's record once there is one. No spot, only the words. --- */
const tpImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
async function tpBlob(c) {
  const W = 1080, H = 1350, P = 72, d = tpD(c), rec = d <= 0 ? tpRecord(c) : null;
  const SANS = '"IBM Plex Sans KR", "IBM Plex Sans JP", "Noto Sans SC", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif', DISP = '"Chakra Petch", ' + SANS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#2B6CD4'); bg.addColorStop(.45, '#10285E'); bg.addColorStop(1, '#050A13'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W - 200, 260, 0, W - 200, 260, 420); glow.addColorStop(0, 'rgba(227,243,255,.45)'); glow.addColorStop(1, 'rgba(124,196,255,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.textAlign = 'left'; g.fillStyle = '#7CC4FF'; g.font = `700 40px ${DISP}`; g.fillText(rec && rec.tot ? 'CREW RECORD' : 'FISHING TRIP', P, 140);
  g.fillStyle = '#FFFFFF'; g.font = `800 88px ${SANS}`; g.fillText(fitText(g, tpDayName(c.day), W - P * 2 - 240), P, 250);
  g.fillStyle = '#C9D3E0'; g.font = `600 48px ${SANS}`; g.fillText(fitText(g, c.place, W - P * 2 - 240), P, 326);
  if (c.note) { g.fillStyle = '#A9BBCF'; g.font = `500 34px ${SANS}`; g.fillText(fitText(g, '“' + c.note + '”', W - P * 2), P, 392); }
  // the D-day ring
  g.save(); g.translate(W - P - 110, 240); g.beginPath(); g.arc(0, 0, 110, 0, 6.3); g.fillStyle = 'rgba(124,196,255,.18)'; g.fill(); g.lineWidth = 7; g.strokeStyle = '#7CC4FF'; g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#FFFFFF'; g.font = `italic 700 ${d > 0 ? 76 : 50}px ${DISP}`; g.fillText(fitText(g, rec && rec.tot ? String(rec.tot) : tpDLabel(c), 190), 0, d > 0 || (rec && rec.tot) ? 26 : 16);
  if (rec && rec.tot) { g.font = `600 28px ${SANS}`; g.fillStyle = '#A9BBCF'; g.fillText(t('tp_rec_fish'), 0, 70); }
  g.restore();
  // the pier and the crew
  const going = (c.who || []).filter(w => w.k === 'y').slice(0, 8), n = Math.max(1, going.length), y0 = rec && rec.tot ? 990 : 860;
  g.fillStyle = 'rgba(57,137,210,.35)'; g.fillRect(0, y0 + 40, W, H - y0 - 40);
  g.strokeStyle = 'rgba(227,243,255,.22)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); for (let x = 0; x <= W; x += 20) g.lineTo(x, y0 + 80 + i * 34 + Math.sin(x / 60 + i) * 7); g.stroke(); }
  g.fillStyle = '#4A3A2A'; g.fillRect(P - 20, y0, W - P * 2 + 40, 34); g.fillStyle = '#6B533B'; g.fillRect(P - 20, y0, W - P * 2 + 40, 12);
  for (let x = P; x < W - P; x += 120) { g.fillStyle = '#3A2C20'; g.fillRect(x, y0 + 34, 18, 90); }
  const sz = Math.min(rec && rec.tot ? 200 : 250, (W - P * 2) / n * 1.1), gap = (W - P * 2) / n;
  const ims = await Promise.all(going.map(w => { const a = tpAng(w.a); return a ? tpImg(CH.url(charOf(a, w.a), 'body')) : null; }));
  going.forEach((w, i) => {
    const cx = P + gap * (i + .5), im = ims[i];
    if (im) g.drawImage(im, cx - sz / 2, y0 - sz * 1.02, sz, sz);
    g.textAlign = 'center'; g.font = `700 ${n > 5 ? 26 : 32}px ${SANS}`;
    const nm = fitText(g, tpNick(w.a), gap - 12), tw = g.measureText(nm).width + 28;
    g.fillStyle = w.a === c.host ? '#7CC4FF' : 'rgba(5,10,19,.72)'; g.beginPath(); g.roundRect ? g.roundRect(cx - tw / 2, y0 + 50, tw, 48, 24) : g.rect(cx - tw / 2, y0 + 50, tw, 48); g.fill();
    g.fillStyle = w.a === c.host ? '#050A13' : '#FFFFFF'; g.fillText(nm, cx, y0 + 84);
  });
  // the record
  if (rec && rec.tot) {
    const tiles = [[String(rec.tot), t('tp_rec_fish')], [String(rec.sp), t('tp_rec_sp')], [rec.big ? lenFmt(rec.big.c.len) : '—', t('tp_rec_bigl')]], tw = (W - P * 2 - 48) / 3;
    tiles.forEach(([v, k], i) => { const x = P + i * (tw + 24), y = 430; g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect ? g.roundRect(x, y, tw, 160, 26) : g.rect(x, y, tw, 160); g.fill(); g.textAlign = 'left'; g.fillStyle = '#FFFFFF'; g.font = `italic 700 66px ${DISP}`; g.fillText(fitText(g, v, tw - 40), x + 24, y + 86); g.fillStyle = '#A9BBCF'; g.font = `600 28px ${SANS}`; g.fillText(fitText(g, k, tw - 40), x + 24, y + 132); });
    if (rec.big && SPI[rec.big.c.sp]) { try { FD.draw(g, SPI[rec.big.c.sp], W / 2, 665, 300, { still: true }); } catch (e) { } g.textAlign = 'center'; g.fillStyle = '#E3F3FF'; g.font = `600 32px ${SANS}`; g.fillText(fitText(g, t('tp_rec_bigw', { n: tpNick(rec.big.uid), f: nameOf(rec.big.c.sp), l: lenFmt(rec.big.c.len) }).replace(/<[^>]+>/g, ''), W - P * 2), W / 2, 755); }
  } else {
    g.textAlign = 'left'; g.fillStyle = '#E3F3FF'; g.font = `700 50px ${SANS}`; g.fillText(fitText(g, t('tp_img_join', { n: going.length }), W - P * 2), P, 560);
    g.fillStyle = '#A9BBCF'; g.font = `500 34px ${SANS}`; g.fillText(fitText(g, t('tp_img_sub'), W - P * 2), P, 620);
  }
  g.textAlign = 'left'; g.fillStyle = '#FFFFFF'; g.font = `800 36px ${SANS}`; g.fillText(`${APP_NAME[0]} ${APP_NAME[1]} · ${t('tp_title')}`, P, H - 56);
  g.textAlign = 'right'; g.fillStyle = '#9FB3C8'; g.font = `500 28px ${SANS}`; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - P, H - 56);
  return new Promise(res => cv.toBlob(b => res(b), 'image/jpeg', .9));
}
async function tpShare(btn) {
  const c = TP.cur; if (!c) return;
  if (btn) { if (btn.disabled) return; btn.disabled = true; }
  try { const blob = await tpBlob(c); await shareImage(blob, `zzirit-trip-${c.day}.jpg`, t('tp_inv_msg', { n: (S.me && S.me.nick) || '', day: tpDayName(c.day), place: c.place }), { title: 'tp_img', sub: 'tp_img_p' }); }
  catch (e) { console.warn(e); toast(t('share_fail'), 'warn'); }
  finally { if (btn) btn.disabled = false; }
}

/* --- opened from a link: #trip=CODE (waits until the app and the sign-in are ready) --- */
function tpFromLink(tries = 0) {
  const code = TP.want; if (!code) return;
  if (!S.ready || !window.APP_AUTH || ($('.modal-wrap.in') && tries < 20)) { if (tries < 40) setTimeout(() => tpFromLink(tries + 1), 600); return; }
  TP.want = null; tpOpen(code);
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-tpopen]'); if (o) { e.preventDefault(); const c = (TP.list || []).find(x => x.code === o.dataset.tpopen); if (c) { tpView(c); tpOpen(c.code); } else tpOpen(o.dataset.tpopen); return; }
  const n = e.target.closest('[data-tpnew]'); if (n) { e.preventDefault(); tpNewOpen(typeof plSelCell === 'function' && PL.wrap ? plSelCell() : null); return; }
  if (!TP.wrap || !TP.wrap.contains(e.target)) return;
  const a = e.target.closest('[data-tpans]'); if (a) { tpAnswer(a.dataset.tpans, a); return; }
  if (e.target.closest('[data-tpinv]')) { tpInvite(); return; }
  const s = e.target.closest('[data-tpimg]'); if (s) { tpShare(s); return; }
  if (e.target.closest('[data-tpics]')) { tpIcsSave(); return; }
  const x = e.target.closest('[data-tpcancel]'); if (x) tpCancel(x);
});
