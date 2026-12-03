/* ===== 찌릿 듀얼 (a 1:1 fishing duel): open a duel (3, 5 or 10 minutes) and send the link. The first friend who taps
   「도전 받기」 joins, both screens count down 3·2·1, and for those minutes everything each of them lands in 찌릿 라이브
   (anywhere, as usual) adds up on a tug-of-war bar that follows them onto the live map. The other's catches pop in as
   they happen; at the end the winner gets a crown, both get a prize (30P / 10P, a draw 15P each; both must land a fish),
   and a rematch is one tap. Anyone with the link can watch. The server (0032) keeps the duel and adds up the points
   from its own catch records; nothing about where anyone stands is involved. Website only. ===== */
const DL = { me: null, at: 0, p: null, off: false, wrap: null, cur: null, skew: 0, poll: 0, tick: 0, want: null, busy: false, mins: 5, seen: new Set(), st: {}, pop: null };
const dlOn = () => window.APP_RT === 'web' && typeof APP_AUTH !== 'undefined' && !!(APP_AUTH && APP_AUTH.duel) && !DL.off;
const dlUrl = code => (SITE_URL || (location.origin + location.pathname)) + '#duel=' + code;
const dlNow = () => nowMs() + DL.skew;
const dlLive = c => !!c && ['open', 'ready', 'on'].includes(c.state);
function dlAng(uid) { if (!uid) return null; if (uid === myId()) return S.me || null; return (typeof anglerOf === 'function' && anglerOf(uid)) || (S.anglers && S.anglers.get(uid)) || null; }
function dlNick(uid) { const a = dlAng(uid); return (a && a.nick) || t('dl_someone'); }
const dlChar = uid => { const a = dlAng(uid); return a ? CH.url(charOf(a, uid), 'body') : ''; };
function dlErr(e) {
  if (e && (e.code === 'need_update' || e.code === 'not_granted')) { DL.off = true; return t('dl_off'); }
  const k = e && (e.err || e.code);
  return t('dl_e_' + k) !== 'dl_e_' + k ? t('dl_e_' + k) : t('tp_e_any');
}
// my side and theirs, whoever I am (a watcher sees the host on the left)
function dlSides(c) {
  const meG = c.me === 'g';
  const L = meG ? { k: 'g', uid: c.guest, x: c.g } : { k: 'h', uid: c.host, x: c.h }, R = meG ? { k: 'h', uid: c.host, x: c.h } : { k: 'g', uid: c.guest, x: c.g };
  // someone opening a challenge sees themselves standing there, faint, until they take it on
  if (c.state === 'open' && c.me !== 'h' && S.me && S.me.nick && !R.uid) { R.uid = myId(); R.pend = true; }
  return [L, R];
}
const dlLeft = c => Math.max(0, (c.state === 'ready' ? c.start : c.end) - dlNow());
const dlClock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* --- keeping up: my duels, and the one on screen --- */
function dlLoad(force) {
  if (!dlOn() || !S.me || !S.me.nick) return Promise.resolve(null);
  if (DL.p) return DL.p;
  if (!force && DL.me && nowMs() - DL.at < 60e3) return Promise.resolve(DL.me);
  DL.p = APP_AUTH.duel.mine().then(r => {
    if (!r || !r.rec) return null;
    DL.me = r; DL.at = nowMs();
    if (r.live) dlTake(r.live); else { dlStrip(); if (S.route === 'home') rerenderSoon(); }
    return r;
  }).catch(e => { if (e && (e.code === 'need_update' || e.code === 'not_granted')) { DL.off = true; dlBtn(); } return null; }).finally(() => { DL.p = null; });
  return DL.p;
}
// a fresh card from the server: what changed is felt (a challenger came, 3·2·1, the start, their fish, the end)
function dlTake(c) {
  if (!c || !c.code) return;
  if (c.now) DL.skew = c.now - nowMs();
  const was = DL.st[c.code], mine = !!c.me;
  DL.st[c.code] = c.state;
  if (DL.cur && DL.cur.code === c.code) DL.cur = c;
  if (mine && DL.me) { DL.me.live = dlLive(c) ? c : (DL.me.live && DL.me.live.code === c.code ? null : DL.me.live); }
  if (mine && was && was !== c.state) {
    if (c.state === 'ready') { LVS.play('bite'); LVS.buzz([30, 40, 30]); toast(t('dl_came', { n: dlNick(c.me === 'h' ? c.guest : c.host) }), 'ok', 4200); if (!DL.wrap) dlView(c); }
    else if (c.state === 'on') { dlGo(); }
    else if (c.state === 'done') { dlLoad(true); if (!DL.wrap) dlView(c); else dlEndFx(c); }
  }
  // the other side's new fish (and mine, when the land result came first) pop on the bar
  for (const f of c.feed || []) {
    const id = c.code + ':' + f.w + ':' + f.at + ':' + f.sp;
    if (DL.seen.has(id)) continue; DL.seen.add(id);
    if (!was || c.state === 'done') continue; // the first look and the end screen: no pops for old fish
    const theirs = c.me && f.w !== c.me;
    if (theirs) { LVS.play('pull'); LVS.buzz([20, 30, 20]); toast(t('dl_their', { n: dlNick(f.w === 'h' ? c.host : c.guest), f: nameOf(f.sp), l: lenFmt(f.cm), s: fmtN(f.score) }), 'info', 3600); }
    DL.pop = { w: f.w, s: f.score, at: nowMs() };
  }
  dlPollPlan(c); dlStrip(); dlBtn();
  if (DL.wrap && DL.cur && DL.cur.code === c.code) dlPaint();
  if (S.route === 'home') rerenderSoon();
}
function dlFetch(code) { return APP_AUTH.duel.get(code).then(r => { if (r && !r.err) dlTake(r); return r; }); }
// ask again every few seconds while a duel of mine (or the one on screen) is still going
function dlPollPlan(c) {
  const watch = (DL.me && DL.me.live) || (DL.wrap && DL.cur && dlLive(DL.cur) ? DL.cur : null);
  clearTimeout(DL.poll); DL.poll = 0;
  if (!watch || document.hidden) return;
  const ms = watch.state === 'open' ? 4000 : watch.state === 'ready' ? 1500 : 2500;
  DL.poll = setTimeout(() => { DL.poll = 0; dlFetch(watch.code).catch(() => null).finally(() => { if (!DL.poll) dlPollPlan(); }); }, ms);
  if (!DL.tick) DL.tick = setInterval(dlSecond, 250);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && dlOn() && DL.me && DL.me.live) dlFetch(DL.me.live.code).catch(() => null); });
// four times a second: the clocks, and the countdown beeps
function dlSecond() {
  const c = (DL.wrap && DL.cur) || (DL.me && DL.me.live);
  if (!c || !dlLive(c)) { if (!(DL.me && DL.me.live)) { clearInterval(DL.tick); DL.tick = 0; } return; }
  const left = dlLeft(c);
  if (c.state === 'ready') {
    const n = Math.ceil(left / 1000);
    if (n !== DL.lastN && n <= 3 && n >= 1 && c.me) { DL.lastN = n; LVS.tone(660, 660, .12, .14, 'triangle'); LVS.buzz(25); }
    if (left <= 0 && DL.st[c.code] === 'ready') { DL.st[c.code] = 'on'; c.state = 'on'; dlGo(); dlPaint(); dlStrip(); return; }
  } else if (c.state === 'on' && left <= 0) { dlFetch(c.code).catch(() => null); }
  $$('[data-dlclock]').forEach(el => { const s = c.state === 'ready' ? String(Math.max(1, Math.ceil(left / 1000))) : dlClock(left); if (el.textContent !== s) el.textContent = s; });
  $$('[data-dlring]').forEach(el => el.style.setProperty('--p', c.state === 'on' ? (left / (c.mins * 60e3)).toFixed(4) : 1));
  if (c.state === 'on' && left < 30e3) $$('.dl-strip').forEach(el => el.classList.add('hurry'));
}
// 찌릿! the clock runs
function dlGo() {
  DL.lastN = null; LVS.play('rare'); LVS.buzz([80, 40, 140]);
  const c = DL.cur || (DL.me && DL.me.live); if (!c || !c.me) return;
  $$('.dl-go').forEach(x => x.remove());
  const g = document.createElement('div'); g.className = 'dl-go'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = `<b>${t('dl_go')}</b>`;
  document.body.appendChild(g); setTimeout(() => g.remove(), 1600);
}
// called by 찌릿 라이브 right after a fish lands: the duel adds it up now, not at the next look
function dlAfterLand(r) {
  const c = DL.me && DL.me.live; if (!c || c.state !== 'on' || !r) return;
  setTimeout(() => dlFetch(c.code).catch(() => null), 350);
}

/* --- the strip on the live map, and the swords button beside it --- */
function dlBtn() {
  const b = $('#lv-dl'); if (!b) return;
  b.hidden = !dlOn();
  const d = b.querySelector('[data-dldot]'), live = DL.me && DL.me.live;
  if (d) { d.hidden = !live; d.textContent = live ? (live.state === 'open' ? '…' : '!') : ''; }
  b.classList.toggle('on', !!live && live.state !== 'open');
}
function dlStrip() {
  const root = $('#lv'); let el = $('#dl-strip');
  const c = DL.me && DL.me.live;
  if (!root || !c || c.state === 'open') { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('button'); el.className = 'dl-strip'; el.id = 'dl-strip'; el.type = 'button'; el.setAttribute('data-dlopen', c.code); root.appendChild(el); }
  el.dataset.dlopen = c.code;
  // just under the chips (one or two rows), whatever they hold today
  { const top = $('.lv-top', root), ch = $('#lv-chips', root), rr = root.getBoundingClientRect();
    if (top && ch) { const y = Math.max(ch.getBoundingClientRect().bottom, top.getBoundingClientRect().top + 34) - rr.top + 8; el.style.top = Math.round(y) + 'px'; } }
  const [L, R] = dlSides(c), a = L.x.s, b = R.x.s, f = a + b ? a / (a + b) : .5;
  const pop = DL.pop && nowMs() - DL.pop.at < 2500 ? DL.pop : null;
  el.setAttribute('aria-label', t('dl_strip_a', { a: fmtN(a), b: fmtN(b), n: dlNick(R.uid) }));
  el.innerHTML = `<span class="dl-s-me"><img src="${dlChar(L.uid)}" alt=""><b class="num">${fmtN(a)}</b>${pop && pop.w === L.k ? `<i class="dl-plus num">+${fmtN(pop.s)}</i>` : ''}</span>
    <span class="dl-s-mid"><span class="dl-s-bar" style="--f:${f.toFixed(3)}"><i></i></span><b class="num" data-dlclock>${c.state === 'ready' ? Math.max(1, Math.ceil(dlLeft(c) / 1000)) : dlClock(dlLeft(c))}</b></span>
    <span class="dl-s-them">${pop && pop.w === R.k ? `<i class="dl-plus num">+${fmtN(pop.s)}</i>` : ''}<b class="num">${fmtN(b)}</b><img src="${dlChar(R.uid)}" alt=""></span>`;
}

/* --- the home card: the duel I am in --- */
function dlCardHTML() {
  if (dlOn() && S.me && S.me.nick && !DL.p && (!DL.me || nowMs() - DL.at > 60e3)) setTimeout(() => dlLoad(), 0);
  const c = DL.me && DL.me.live; if (!dlOn() || !c) return '';
  const [L, R] = dlSides(c), open = c.state === 'open';
  return `<section class="dl-card${open ? '' : ' is-on'}" aria-label="${esc(t('dl_title'))}">
    <div class="dl-c-txt"><p class="dl-c-eye">${icon('swords')}${t('dl_title')}${open ? '' : `<span class="dl-c-t num" data-dlclock>${dlClock(dlLeft(c))}</span>`}</p>
      <h2>${open ? t('dl_wait_h') : `<span class="num">${fmtN(L.x.s)}</span> : <span class="num">${fmtN(R.x.s)}</span>`}</h2>
      <p class="dl-c-line">${open ? t('dl_wait_p') : t('dl_vs', { n: esc(dlNick(R.uid)) })}</p>
      <button class="btn btn-light" data-dlopen="${esc(c.code)}">${icon('swords')}${t(open ? 'dl_see_wait' : 'dl_see')}</button></div>
    <div class="dl-c-art" aria-hidden="true"><img src="${dlChar(L.uid)}" alt=""><b>VS</b>${R.uid ? `<img src="${dlChar(R.uid)}" alt="">` : '<span class="dl-ghost">?</span>'}</div>
  </section>`;
}

/* --- the hub: open a duel, my record --- */
async function dlHub() {
  if (!dlOn()) { toast(t('dl_off'), 'warn'); return; }
  if (!S.me || !S.me.nick) { openOnboarding(() => dlHub()); return; }
  if (!DL.me) await dlLoad(true);
  if ($('.dl-hub')) return;
  const live = DL.me && DL.me.live; if (live) { dlView(live); return; }
  const rec = (DL.me && DL.me.rec) || { w: 0, l: 0, d: 0 }, list = (DL.me && DL.me.list) || [];
  const w = openModal(`<div class="dl-hub">
    <div class="dl-hero" aria-hidden="true"><img src="${dlChar(myId())}" alt=""><b>VS</b><span class="dl-ghost">?</span></div>
    <p class="eyebrow">${icon('swords')} ${t('dl_title')}</p>
    <h2>${t('dl_hub_h')}</h2>
    <p class="lede">${t('dl_hub_p')}</p>
    <div class="dl-mins" role="radiogroup" aria-label="${esc(t('dl_mins'))}">${[3, 5, 10].map(m => `<button type="button" role="radio" class="dl-min" aria-checked="${m === DL.mins}" data-dlmins="${m}"><b class="num">${m}</b><small>${t('dl_min')}</small></button>`).join('')}</div>
    <ul class="dl-rules"><li>${icon('fish')}${t('dl_rule1')}</li><li>${icon('trophy')}${t('dl_rule2')}</li><li>${icon('coin')}${t('dl_rule3')}</li></ul>
    <p class="tp-msg" id="dl-msg" role="alert" hidden></p>
    <div class="actions"><button class="btn btn-primary btn-lg" id="dl-make">${icon('swords')}${t('dl_make')}</button></div>
    ${typeof bwOn === 'function' && bwOn() ? `<button class="bw-cross" data-bwhubopen>${icon('users')}<span><b>${t('bw_cross_h')}</b><small>${t('bw_cross_p')}</small></span>${icon('chev')}</button>` : ''}
    <section class="dl-rec"><h3>${t('dl_rec_h')}</h3>
      <p class="dl-rec-n"><span><b class="num">${rec.w}</b>${t('dl_w')}</span><span><b class="num">${rec.l}</b>${t('dl_l')}</span><span><b class="num">${rec.d}</b>${t('dl_d')}</span></p>
      ${list.length ? `<ol class="dl-hist">${list.map(x => { const k = x.win === 'd' ? 'd' : x.win === x.me ? 'w' : 'l'; return `<li class="r-${k}"><b class="dl-hk">${t('dl_' + k)}</b><span>${esc(dlNick(x.opp))}</span><span class="num">${fmtN(x.my)} : ${fmtN(x.their)}</span><small class="muted">${t('dl_n_min', { n: x.mins })}</small></li>`; }).join('')}</ol>` : `<p class="muted">${t('dl_rec_none')}</p>`}
    </section>
  </div>`, { label: t('dl_title'), noFocus: true });
  w.addEventListener('click', e => { const b = e.target.closest('[data-dlmins]'); if (!b) return; DL.mins = +b.dataset.dlmins; $$('[data-dlmins]', w).forEach(x => x.setAttribute('aria-checked', String(x === b))); LVS.buzz(6); LVS.play('nib'); });
  $('#dl-make', w).onclick = async () => {
    const btn = $('#dl-make', w), msg = $('#dl-msg', w); if (btn.disabled) return; btn.disabled = true; msg.hidden = true;
    try {
      const r = await APP_AUTH.duel.make(DL.mins, null);
      if (!r || r.err) { msg.hidden = false; msg.textContent = dlErr(r); return; }
      closeModal(w); LVS.play('coin'); LVS.buzz(20);
      if (DL.me) DL.me.live = r; else DL.me = { rec, list, live: r };
      DL.st[r.code] = r.state; dlTake(r); dlView(r, { fresh: true });
    } catch (err) { msg.hidden = false; msg.textContent = dlErr(err); }
    finally { btn.disabled = false; }
  };
}

/* --- one duel on screen --- */
async function dlOpen(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (!code) return;
  if (!dlOn()) { toast(t('dl_off'), 'warn'); return; }
  const known = DL.me && DL.me.live && DL.me.live.code === code ? DL.me.live : null; if (known) dlView(known);
  try { const r = await APP_AUTH.duel.get(code); if (!r || r.err) { toast(dlErr(r), 'warn'); return; } if (!DL.wrap) dlView(r); dlTake(r); }
  catch (e) { toast(dlErr(e), 'warn'); }
}
function dlView(c, opt = {}) {
  DL.cur = c; DL.opt = opt;
  if (DL.wrap) { dlPaint(); return; }
  DL.wrap = openModal(`<div class="dl" data-dl></div>`, { wide: true, label: t('dl_title'), noFocus: true, onClose: () => { DL.wrap = null; DL.cur = null; dlPollPlan(); } });
  DL.wrap.classList.add('dl-wrap');
  dlPaint(); dlPollPlan(c);
  if (c.state === 'done') setTimeout(() => dlEndFx(c), 250);
}
function dlPaint() {
  const el = DL.wrap && $('[data-dl]', DL.wrap), c = DL.cur; if (!el || !c) return;
  const keep = el.querySelector('.dl-confetti');
  el.innerHTML = dlHTML(c, DL.opt || {});
  if (keep) el.prepend(keep);
  el.dataset.state = c.state;
}
function dlSideHTML(c, s, right) {
  const win = c.state === 'done' && c.win === s.k, lose = c.state === 'done' && c.win && c.win !== 'd' && c.win !== s.k;
  const b = s.x && s.x.best, empty = !s.uid, open = c.state === 'open';
  return `<div class="dl-side${right ? ' r' : ''}${win ? ' win' : ''}${lose ? ' lose' : ''}${s.uid === myId() ? ' me' : ''}${s.pend ? ' pend' : ''}">
    ${win ? `<span class="dl-crown" aria-hidden="true">${icon('trophy')}</span>` : ''}
    <div class="dl-fig">${empty ? `<span class="dl-ghost big">?</span>` : `<img src="${dlChar(s.uid)}" alt="">`}</div>
    <p class="dl-nm">${empty ? t('dl_who') : esc(dlNick(s.uid))}${s.uid === myId() ? ` <small>${t('dl_me')}</small>` : ''}</p>
    ${empty || open ? '' : `<b class="dl-sc num" data-dlsc="${s.k}">${fmtN(s.x.s)}</b><p class="dl-fn">${t('dl_fish_n', { n: s.x.n })}</p>
    ${b ? `<p class="dl-best"><img src="${FD.thumb(SPI[b.sp], 96, 54)}" alt=""><span>${esc(nameOf(b.sp))} <b class="num">${lenFmt(b.cm)}</b></span></p>` : ''}`}
  </div>`;
}
function dlHTML(c, opt) {
  const [L, R] = dlSides(c), a = L.x.s, b = R.x.s, f = a + b ? a / (a + b) : .5, st = c.state, me = c.me;
  const head = `<header class="dl-top"><p class="dl-eye">${icon('swords')}${t('dl_title')} · ${t('dl_n_min', { n: c.mins })}</p>
    <span class="dl-badge s-${st}">${t('dl_st_' + st)}</span></header>`;
  const arena = `<div class="dl-arena${st === 'ready' ? ' count' : ''}">
      ${dlSideHTML(c, L, false)}
      <div class="dl-mid">${st === 'ready' ? `<b class="dl-cd num" data-dlclock>${Math.max(1, Math.ceil(dlLeft(c) / 1000))}</b><small>${t('dl_ready')}</small>`
        : st === 'on' ? `<div class="dl-ring" data-dlring style="--p:${(dlLeft(c) / (c.mins * 60e3)).toFixed(4)}"><b class="num" data-dlclock>${dlClock(dlLeft(c))}</b></div>`
        : `<b class="dl-vs">VS</b>`}</div>
      ${dlSideHTML(c, R, true)}
    </div>
    ${R.uid && st !== 'open' ? `<div class="dl-bar" style="--f:${f.toFixed(3)}" role="img" aria-label="${esc(t('dl_strip_a', { a: fmtN(a), b: fmtN(b), n: dlNick(R.uid) }))}"><i></i><span class="dl-knot"></span></div>` : ''}`;
  let body = '';
  if (st === 'open') {
    if (me === 'h') body = `${opt.fresh ? `<p class="tp-fresh">${icon('sparkle')}${t('dl_made')}</p>` : ''}
      <p class="dl-say">${t('dl_open_p')}</p>
      <div class="field lv-invlink"><input class="mono" id="dl-url" readonly value="${esc(dlUrl(c.code))}" aria-label="${esc(t('lv_inv_copy'))}"></div>
      <div class="actions">${navigator.share ? `<button class="btn btn-primary" data-dlsend>${icon('share')}${t('lv_inv_share')}</button>` : ''}<button class="btn ${navigator.share ? 'btn-line' : 'btn-primary'}" data-copy="${esc(dlUrl(c.code))}">${icon('copy')}${t('lv_inv_copy')}</button>
      <button class="btn btn-ghost tp-x" data-dlcancel>${t('dl_cancel')}</button></div>`;
    else body = `<p class="dl-say">${t('dl_join_p', { n: esc(dlNick(c.host)), m: c.mins })}</p>
      <div class="actions"><button class="btn btn-primary btn-lg" data-dljoin>${icon('swords')}${t('dl_join')}</button></div>`;
  } else if (st === 'ready' || st === 'on') {
    body = `${me ? `<div class="actions"><button class="btn btn-primary btn-lg" data-dlfish>${icon('live')}${t('dl_fish')}</button></div><p class="hint">${t('dl_fish_p')}</p>` : `<p class="dl-say">${icon('eye')}${t('dl_watching')}</p>`}
      ${dlFeedHTML(c)}`;
  } else if (st === 'done') {
    const res = !me ? (c.win === 'd' ? t('dl_res_d') : t('dl_res_who', { n: esc(dlNick(c.win === 'h' ? c.host : c.guest)) })) : c.win === 'd' ? t('dl_res_d') : c.win === me ? t('dl_res_w') : t('dl_res_l');
    const nextMine = c.next && c.nextBy === myId(), nextTheirs = c.next && c.nextBy && c.nextBy !== myId();
    body = `<p class="dl-res ${!me ? '' : c.win === 'd' ? 'd' : c.win === me ? 'w' : 'l'}">${res}</p>
      ${me ? (c.got ? `<p class="dl-paid">${icon('check')}${t('dl_paid', { n: c.pay })}</p>` : c.pay > 0 ? `<div class="actions"><button class="btn btn-primary btn-lg" data-dlclaim>${icon('coin')}${t('dl_claim', { n: c.pay })}</button></div>` : `<p class="muted dl-nopay">${t('dl_nopay')}</p>`) : ''}
      <div class="actions dl-acts">
        ${me ? (nextTheirs ? `<button class="btn btn-primary" data-dlopen="${esc(c.next)}" data-dlrejoin>${icon('swords')}${t('dl_re_take', { n: esc(dlNick(c.nextBy)) })}</button>` : nextMine ? `<button class="btn btn-line" data-dlopen="${esc(c.next)}">${icon('clock')}${t('dl_re_wait')}</button>` : `<button class="btn btn-line" data-dlre>${icon('refresh')}${t('dl_re')}</button>`) : ''}
        <button class="btn btn-line" data-dlimg>${icon('share')}${t('dl_img')}</button>
      </div>
      ${dlFeedHTML(c)}`;
  } else {
    body = `<p class="dl-say">${t(st === 'gone' ? 'dl_gone' : 'dl_expired')}</p><div class="actions"><button class="btn btn-primary" data-dlhub>${icon('swords')}${t('dl_new')}</button></div>`;
  }
  return head + arena + body + `<p class="lv-priv">${icon('lock')}<span>${t('dl_priv')}</span></p>`;
}
function dlFeedHTML(c) {
  const feed = c.feed || []; if (!feed.length) return c.state === 'on' ? `<p class="muted dl-feed-none">${t('dl_feed_none')}</p>` : '';
  return `<ol class="dl-feed" aria-label="${esc(t('dl_feed'))}">${feed.slice(0, 8).map(f => { const uid = f.w === 'h' ? c.host : c.guest; return `<li class="${uid === myId() ? 'me' : ''}"><img src="${FD.thumb(SPI[f.sp], 84, 46)}" alt=""><span><b>${esc(dlNick(uid))}</b> ${esc(nameOf(f.sp))} ${lenFmt(f.cm)}</span><b class="num">+${fmtN(f.score)}</b></li>`; }).join('')}</ol>`;
}
// the end: a crown, confetti for the winner, a sound
function dlEndFx(c) {
  if (!DL.wrap || !c || c.state !== 'done' || DL.endShown === c.code) return;
  DL.endShown = c.code;
  const won = c.me && c.win === c.me, el = $('[data-dl]', DL.wrap);
  if (c.me) { LVS.play(won ? 'rare' : c.win === 'd' ? 'land' : 'miss'); LVS.buzz(won ? [60, 40, 60, 40, 200] : [40]); }
  if (won && el && !wmCalmMotion()) {
    const box = document.createElement('div'); box.className = 'dl-confetti'; box.setAttribute('aria-hidden', 'true');
    const cols = ['#7CC4FF', '#E3F3FF', '#B9A7FF', '#FF6FB5', '#3989D2', '#FFFFFF'];
    box.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * .9).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${cols[i % cols.length]};--s:${(1.6 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
    el.prepend(box); setTimeout(() => box.remove(), 4200);
  }
}

/* --- actions --- */
async function dlJoin(btn) {
  const c = DL.cur; if (!c || DL.busy) return;
  if (!S.me || !S.me.nick) { openOnboarding(() => dlJoin()); return; }
  DL.busy = true; if (btn) btn.disabled = true;
  try {
    const r = await APP_AUTH.duel.join(c.code);
    if (!r || r.err) { toast(dlErr(r), 'warn'); if (r && r.err) dlFetch(c.code).catch(() => null); return; }
    if (DL.me) DL.me.live = r; else DL.me = { rec: { w: 0, l: 0, d: 0 }, list: [], live: r };
    DL.st[r.code] = r.state; LVS.play('bite'); LVS.buzz([30, 40, 30]); DL.opt = {}; dlTake(r); DL.cur = r; dlPaint();
  } catch (e) { toast(dlErr(e), 'warn'); }
  finally { DL.busy = false; if (btn) btn.disabled = false; }
}
async function dlClaim(btn) {
  const c = DL.cur; if (!c || btn.disabled) return; btn.disabled = true;
  try {
    const r = await APP_AUTH.duel.claim(c.code);
    if (!r || r.err) { toast(dlErr(r), 'warn'); return; }
    c.got = true; LVS.play('coin'); LVS.buzz([20, 30, 20]); toast(t('dl_paid', { n: r.pts }), 'ok');
    if (typeof ZP !== 'undefined' && ZP.st && r.bal != null) ZP.st.bal = r.bal;
    if (typeof LV !== 'undefined' && LV.st && r.bal != null) { LV.st.bal = r.bal; lvHud(); }
    dlPaint();
  } catch (e) { toast(dlErr(e), 'warn'); }
  finally { if (btn.isConnected) btn.disabled = false; }
}
async function dlRematch(btn) {
  const c = DL.cur; if (!c || btn.disabled) return; btn.disabled = true;
  try {
    const r = await APP_AUTH.duel.make(c.mins, c.code);
    if (!r || r.err) { toast(dlErr(r), 'warn'); return; }
    LVS.play('coin'); LVS.buzz(20);
    if (DL.me) DL.me.live = r; DL.st[r.code] = r.state; DL.opt = { fresh: true }; DL.cur = r; dlTake(r); dlPaint();
    toast(t('dl_re_sent'), 'ok');
  } catch (e) { toast(dlErr(e), 'warn'); }
  finally { if (btn.isConnected) btn.disabled = false; }
}
async function dlCancel(btn) {
  const c = DL.cur; if (!c) return;
  if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = t('tp_cancel_sure'); setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = t('dl_cancel'); } }, 4000); return; }
  try {
    const r = await APP_AUTH.duel.cancel(c.code);
    if (!r || r.err) { toast(dlErr(r), 'warn'); return; }
    if (DL.me && DL.me.live && DL.me.live.code === c.code) DL.me.live = null;
    c.state = 'gone'; DL.st[c.code] = 'gone'; dlPaint(); dlStrip(); dlBtn(); toast(t('dl_gone_ok'), 'info'); if (S.route === 'home') rerenderSoon();
  } catch (e) { toast(dlErr(e), 'warn'); }
}

/* --- the picture: VS card (1080×1350), names and points only --- */
async function dlBlob(c) {
  const W = 1080, H = 1350, P = 72;
  const SANS = '"IBM Plex Sans KR", "IBM Plex Sans JP", "Noto Sans SC", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif', DISP = '"Chakra Petch", ' + SANS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#123A7A'); bg.addColorStop(.5, '#0B1730'); bg.addColorStop(1, '#050A13'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // the split: sky on the left, lavender on the right, a lightning seam
  g.save(); g.globalAlpha = .22; g.fillStyle = '#7CC4FF'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * .58, 0); g.lineTo(W * .42, H); g.lineTo(0, H); g.fill();
  g.fillStyle = '#B9A7FF'; g.beginPath(); g.moveTo(W * .58, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W * .42, H); g.fill(); g.restore();
  g.strokeStyle = '#E3F3FF'; g.lineWidth = 6; g.beginPath(); g.moveTo(W * .58, 0); g.lineTo(W * .49, H * .45); g.lineTo(W * .53, H * .5); g.lineTo(W * .42, H); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#7CC4FF'; g.font = `700 40px ${DISP}`; g.fillText('ZZIRIT DUEL · ' + t('dl_n_min', { n: c.mins }), W / 2, 120);
  const [L, R] = dlSides(c), sides = [[L, W * .27, '#7CC4FF'], [R, W * .73, '#B9A7FF']];
  const ims = await Promise.all(sides.map(([s]) => s.uid ? tpImg(dlChar(s.uid)) : null));
  sides.forEach(([s, cx, col], i) => {
    const win = c.state === 'done' && c.win === s.k;
    if (ims[i]) g.drawImage(ims[i], cx - 190, 230, 380, 380);
    if (win) { g.fillStyle = '#E3F3FF'; g.font = `800 46px ${DISP}`; g.fillText('WINNER', cx, 215); }
    g.fillStyle = '#FFFFFF'; g.font = `800 46px ${SANS}`; g.fillText(fitText(g, s.uid ? dlNick(s.uid) : '?', W / 2 - 70), cx, 680);
    g.fillStyle = col; g.font = `italic 700 ${win ? 150 : 128}px ${DISP}`; g.fillText(fmtN(s.x.s), cx, 840);
    g.fillStyle = '#C9D3E0'; g.font = `600 34px ${SANS}`; g.fillText(t('dl_fish_n', { n: s.x.n }), cx, 900);
    const b = s.x.best; if (b && SPI[b.sp]) { try { FD.draw(g, SPI[b.sp], cx, 1010, 260, { still: true }); } catch (e) { } g.fillStyle = '#E3F3FF'; g.font = `600 32px ${SANS}`; g.fillText(fitText(g, nameOf(b.sp) + ' ' + lenFmt(b.cm), W / 2 - 80), cx, 1100); }
  });
  g.fillStyle = '#FFFFFF'; g.font = `italic 800 96px ${DISP}`; g.fillText('VS', W / 2, 520);
  const res = c.state !== 'done' ? t('dl_st_' + c.state) : c.win === 'd' ? t('dl_res_d') : t('dl_res_who', { n: dlNick(c.win === 'h' ? c.host : c.guest) });
  g.fillStyle = '#E3F3FF'; g.font = `800 52px ${SANS}`; g.fillText(fitText(g, res.replace(/<[^>]+>/g, ''), W - P * 2), W / 2, 1200);
  g.textAlign = 'left'; g.fillStyle = '#FFFFFF'; g.font = `800 34px ${SANS}`; g.fillText(`${APP_NAME[0]} ${APP_NAME[1]} · ${t('dl_title')}`, P, H - 50);
  g.textAlign = 'right'; g.fillStyle = '#9FB3C8'; g.font = `500 28px ${SANS}`; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - P, H - 50);
  return new Promise(res2 => cv.toBlob(b => res2(b), 'image/jpeg', .9));
}
async function dlShare(btn) {
  const c = DL.cur; if (!c) return;
  if (btn) { if (btn.disabled) return; btn.disabled = true; }
  try { const blob = await dlBlob(c); await shareImage(blob, `zzirit-duel-${c.code}.jpg`, t('dl_img_msg'), { title: 'dl_img', sub: 'dl_img_p' }); }
  catch (e) { console.warn(e); toast(t('share_fail'), 'warn'); }
  finally { if (btn) btn.disabled = false; }
}

/* --- opened from a link: #duel=CODE (waits until the app and the sign-in are ready) --- */
function dlFromLink(tries = 0) {
  const code = DL.want; if (!code) return;
  if (!S.ready || !window.APP_AUTH || ($('.modal-wrap.in') && tries < 20)) { if (tries < 40) setTimeout(() => dlFromLink(tries + 1), 600); return; }
  DL.want = null; dlOpen(code);
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-dlopen]'); if (o) { e.preventDefault(); if (o.hasAttribute('data-dlrejoin') && DL.cur) { DL.cur = { code: o.dataset.dlopen, state: 'open', host: DL.cur.nextBy, mins: DL.cur.mins, h: { s: 0, n: 0 }, g: { s: 0, n: 0 } }; dlJoin(o); return; } if (DL.wrap && DL.cur && DL.cur.code === o.dataset.dlopen) return; if (DL.wrap) closeModal(DL.wrap); dlOpen(o.dataset.dlopen); return; }
  if (e.target.closest('#lv-dl')) { e.preventDefault(); dlHub(); return; }
  if (!DL.wrap || !DL.wrap.contains(e.target)) return;
  const j = e.target.closest('[data-dljoin]'); if (j) { dlJoin(j); return; }
  if (e.target.closest('[data-dlfish]')) { closeModal(DL.wrap); if (S.route !== 'live') location.hash = 'live'; return; }
  if (e.target.closest('[data-dlsend]')) { const c = DL.cur; navigator.share({ title: t('dl_title'), text: t('dl_inv_msg', { n: (S.me && S.me.nick) || '', m: c.mins }), url: dlUrl(c.code) }).catch(() => null); return; }
  const cl = e.target.closest('[data-dlclaim]'); if (cl) { dlClaim(cl); return; }
  const re = e.target.closest('[data-dlre]'); if (re) { dlRematch(re); return; }
  const im = e.target.closest('[data-dlimg]'); if (im) { dlShare(im); return; }
  const x = e.target.closest('[data-dlcancel]'); if (x) { dlCancel(x); return; }
  if (e.target.closest('[data-dlhub]')) { closeModal(DL.wrap); dlHub(); }
});
