/* ===== 찌릿 난투전 (a fishing brawl for 3 to 6): open a room (3, 5 or 10 minutes) and send the link. Friends come in from the
   link and stand on the pier with you; once three or more are in, the host taps 「시작!」, every screen counts down 3·2·1 and
   for those minutes everything each of them lands in 찌릿 라이브 (anywhere, as usual) races up a lane board that reorders
   itself as places change. Overtaking is felt (sound, buzz, 「N위로!」), others' fish pop in, and a small strip follows you
   onto the live map. At the end a podium (2·1·3) with a crown and confetti; prizes by place (40P / 25P / 15P / 5P, the
   angler and at least one other must land a fish), a rematch for the whole room in one tap, and a podium picture.
   The server (0033) keeps the room and adds the points from its own catch records; nothing about where anyone stands is
   involved. Website only. ===== */
const BW = { me: null, at: 0, p: null, off: false, wrap: null, cur: null, skew: 0, poll: 0, tick: 0, want: null, busy: false, mins: 5, seen: new Set(), st: {}, pops: {}, rank: {}, tops: null };
const BW_COL = ['#7CC4FF', '#B9A7FF', '#FF6FB5', '#6EE7C8', '#FFE27A', '#A0E36B'];
const bwOn = () => window.APP_RT === 'web' && typeof APP_AUTH !== 'undefined' && !!(APP_AUTH && APP_AUTH.brawl) && !BW.off;
const bwUrl = code => (SITE_URL || (location.origin + location.pathname)) + '#brawl=' + code;
const bwNow = () => nowMs() + BW.skew;
const bwLive = c => !!c && ['open', 'ready', 'on'].includes(c.state);
const bwLeft = c => Math.max(0, (c.state === 'ready' ? c.start : c.end) - bwNow());
// a steady colour for each person: the order they came in
function bwCol(c, uid) { const i = (c.ppl || []).slice().sort((a, b) => a.at - b.at).findIndex(p => p.a === uid); return BW_COL[Math.max(0, i) % BW_COL.length]; }
function bwErr(e) {
  if (e && (e.code === 'need_update' || e.code === 'not_granted')) { BW.off = true; return t('bw_off'); }
  const k = e && (e.err || e.code);
  return t('bw_e_' + k) !== 'bw_e_' + k ? t('bw_e_' + k) : t('dl_e_' + k) !== 'dl_e_' + k ? t('dl_e_' + k) : t('tp_e_any');
}
const bwMe = c => (c.ppl || []).find(p => p.a === myId()) || null;
const bwPlace = n => t('bw_place', { n });

/* --- keeping up: my rooms, and the one on screen --- */
function bwLoad(force) {
  if (!bwOn() || !S.me || !S.me.nick) return Promise.resolve(null);
  if (BW.p) return BW.p;
  if (!force && BW.me && nowMs() - BW.at < 60e3) return Promise.resolve(BW.me);
  BW.p = APP_AUTH.brawl.mine().then(r => {
    if (!r || !r.rec) return null;
    BW.me = r; BW.at = nowMs();
    if (r.live) bwTake(r.live); else { bwStrip(); if (S.route === 'home') rerenderSoon(); }
    bwBtn();
    return r;
  }).catch(e => { if (e && (e.code === 'need_update' || e.code === 'not_granted')) { BW.off = true; bwBtn(); } return null; }).finally(() => { BW.p = null; });
  return BW.p;
}
// a fresh card from the server: what changed is felt (someone came in, 3·2·1, the start, others' fish, overtaking, the end)
function bwTake(c) {
  if (!c || !c.code) return;
  if (c.now) BW.skew = c.now - nowMs();
  const was = BW.st[c.code], mine = !!c.me, oldRank = BW.rank[c.code];
  BW.st[c.code] = c.state;
  if (BW.cur && BW.cur.code === c.code) BW.cur = c;
  if (mine && BW.me) BW.me.live = bwLive(c) ? c : (BW.me.live && BW.me.live.code === c.code ? null : BW.me.live);
  if (!mine && BW.me && BW.me.live && BW.me.live.code === c.code) BW.me.live = null; // I stepped out (or was stepped out)
  if (mine && was) {
    if (was === 'open' && c.state === 'open') {
      const before = BW.n && BW.n[c.code];
      if (before != null && c.ppl.length > before) { const nw = c.ppl[c.ppl.length - 1]; LVS.play('nib'); LVS.buzz(20); toast(t('bw_came', { n: dlNick(nw.a), k: c.ppl.length }), 'ok', 3000); }
    }
    if (was !== c.state) {
      if (c.state === 'ready') { LVS.play('bite'); LVS.buzz([30, 40, 30]); if (!BW.wrap) bwView(c); }
      else if (c.state === 'on') bwGo();
      else if (c.state === 'done') { bwLoad(true); if (!BW.wrap) bwView(c); else bwEndFx(c); }
    }
  }
  BW.n = BW.n || {}; BW.n[c.code] = (c.ppl || []).length;
  // others' new fish pop on their lane
  for (const f of c.feed || []) {
    const id = c.code + ':' + f.a + ':' + f.at + ':' + f.sp;
    if (BW.seen.has(id)) continue; BW.seen.add(id);
    if (!was || c.state === 'done') continue;
    if (c.me && f.a !== myId()) { LVS.play('pull'); LVS.buzz([20, 30, 20]); toast(t('dl_their', { n: dlNick(f.a), f: nameOf(f.sp), l: lenFmt(f.cm), s: fmtN(f.score) }), 'info', 3200); }
    BW.pops[f.a] = { s: f.score, at: nowMs() };
  }
  // my place moved while it runs
  if (mine && c.state === 'on' && c.rank) {
    const anyFish = (c.ppl || []).some(p => p.n > 0);
    if (oldRank && anyFish && c.rank < oldRank) { LVS.play('rare'); LVS.buzz([40, 30, 80]); toast(t('bw_up', { n: c.rank }), 'ok', 3200); }
    else if (oldRank && anyFish && c.rank > oldRank) { LVS.play('miss'); toast(t('bw_down', { n: c.rank }), 'warn', 2600); }
    BW.rank[c.code] = c.rank;
  } else if (c.rank) BW.rank[c.code] = c.rank;
  bwPollPlan(); bwStrip(); bwBtn();
  if (BW.wrap && BW.cur && BW.cur.code === c.code) bwPaint();
  if (S.route === 'home') rerenderSoon();
}
function bwFetch(code) { return APP_AUTH.brawl.get(code).then(r => { if (r && !r.err) bwTake(r); return r; }); }
function bwPollPlan() {
  const watch = (BW.wrap && BW.cur && bwLive(BW.cur) ? BW.cur : null) || (BW.me && BW.me.live);
  clearTimeout(BW.poll); BW.poll = 0;
  if (!watch || document.hidden) return;
  const ms = watch.state === 'open' ? 3000 : watch.state === 'ready' ? 1500 : 2500;
  BW.poll = setTimeout(() => { BW.poll = 0; bwFetch(watch.code).catch(() => null).finally(() => { if (!BW.poll) bwPollPlan(); }); }, ms);
  if (!BW.tick) BW.tick = setInterval(bwSecond, 250);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && bwOn() && BW.me && BW.me.live) bwFetch(BW.me.live.code).catch(() => null); });
function bwSecond() {
  const c = (BW.wrap && BW.cur) || (BW.me && BW.me.live);
  if (!c || !bwLive(c)) { if (!(BW.me && BW.me.live)) { clearInterval(BW.tick); BW.tick = 0; } return; }
  const left = bwLeft(c);
  if (c.state === 'ready') {
    const n = Math.ceil(left / 1000);
    if (n !== BW.lastN && n <= 3 && n >= 1 && c.me) { BW.lastN = n; LVS.tone(660, 660, .12, .14, 'triangle'); LVS.buzz(25); }
    if (left <= 0 && BW.st[c.code] === 'ready') { BW.st[c.code] = 'on'; c.state = 'on'; bwGo(); bwPaint(); bwStrip(); return; }
  } else if (c.state === 'on' && left <= 0) { bwFetch(c.code).catch(() => null); }
  $$('[data-bwclock]').forEach(el => { const s = c.state === 'ready' ? String(Math.max(1, Math.ceil(left / 1000))) : dlClock(left); if (el.textContent !== s) el.textContent = s; });
  $$('[data-bwring]').forEach(el => el.style.setProperty('--p', c.state === 'on' ? (left / (c.mins * 60e3)).toFixed(4) : 1));
  if (c.state === 'on' && left < 30e3) $$('.bw-strip').forEach(el => el.classList.add('hurry'));
}
function bwGo() {
  BW.lastN = null; LVS.play('rare'); LVS.buzz([80, 40, 140]);
  const c = BW.cur || (BW.me && BW.me.live); if (!c || !c.me) return;
  $$('.dl-go').forEach(x => x.remove());
  const g = document.createElement('div'); g.className = 'dl-go bw-go'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = `<b>${t('bw_go')}</b>`;
  document.body.appendChild(g); setTimeout(() => g.remove(), 1600);
}
function bwAfterLand(r) {
  const c = BW.me && BW.me.live; if (!c || c.state !== 'on' || !r) return;
  setTimeout(() => bwFetch(c.code).catch(() => null), 400);
}

/* --- the button in 찌릿 라이브, and the strip on the live map --- */
function bwBtn() {
  const b = $('#lv-bw'); if (!b) return;
  b.hidden = !bwOn();
  const d = b.querySelector('[data-bwdot]'), live = BW.me && BW.me.live;
  if (d) { d.hidden = !live; d.textContent = live ? (live.state === 'open' ? String(live.ppl.length) : '!') : ''; }
  b.classList.toggle('on', !!live && live.state !== 'open');
}
function bwStrip() {
  const root = $('#lv'); let el = $('#bw-strip');
  const c = BW.me && BW.me.live;
  if (!root || !c || c.state === 'open') { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('button'); el.className = 'bw-strip'; el.id = 'bw-strip'; el.type = 'button'; root.appendChild(el); }
  el.dataset.bwopen = c.code;
  { const top = $('.lv-top', root), ch = $('#lv-chips', root), dl = $('#dl-strip', root), rr = root.getBoundingClientRect();
    if (top && ch) { let y = Math.max(ch.getBoundingClientRect().bottom, top.getBoundingClientRect().top + 34) - rr.top + 8; if (dl) y = Math.max(y, dl.getBoundingClientRect().bottom - rr.top + 6); el.style.top = Math.round(y) + 'px'; } }
  const me = bwMe(c), lead = c.ppl[0], n = c.ppl.length;
  const pop = BW.pops[myId()] && nowMs() - BW.pops[myId()].at < 2500 ? BW.pops[myId()] : null;
  el.setAttribute('aria-label', t('bw_strip_a', { r: c.rank || 1, n, s: fmtN(me ? me.s : 0) }));
  el.innerHTML = `<span class="bw-s-rank num"${c.state === 'on' ? '' : ' hidden'}><b>${c.rank || 1}</b><small>/${n}</small></span>
    <span class="bw-s-me"><img src="${dlChar(myId())}" alt=""><b class="num">${fmtN(me ? me.s : 0)}</b>${pop ? `<i class="dl-plus num">+${fmtN(pop.s)}</i>` : ''}</span>
    <span class="bw-s-dots" aria-hidden="true">${c.ppl.map(p => `<i style="--c:${bwCol(c, p.a)}" class="${p.a === myId() ? 'me' : ''}"></i>`).join('')}</span>
    <b class="num bw-s-clock" data-bwclock>${c.state === 'ready' ? Math.max(1, Math.ceil(bwLeft(c) / 1000)) : dlClock(bwLeft(c))}</b>
    ${lead && lead.a !== myId() && c.state === 'on' && lead.s > 0 ? `<span class="bw-s-lead"><img src="${dlChar(lead.a)}" alt=""><b class="num">${fmtN(lead.s)}</b></span>` : ''}`;
}

/* --- the home card --- */
function bwCardHTML() {
  if (bwOn() && S.me && S.me.nick && !BW.p && (!BW.me || nowMs() - BW.at > 60e3)) setTimeout(() => bwLoad(), 0);
  const c = BW.me && BW.me.live; if (!bwOn() || !c) return '';
  const open = c.state === 'open', me = bwMe(c);
  return `<section class="bw-card${open ? '' : ' is-on'}" aria-label="${esc(t('bw_title'))}">
    <div class="dl-c-txt"><p class="dl-c-eye">${icon('medal')}${t('bw_title')}${open ? '' : `<span class="dl-c-t num" data-bwclock>${dlClock(bwLeft(c))}</span>`}</p>
      <h2>${open ? t('bw_wait_h', { n: c.ppl.length }) : c.state === 'ready' ? t('dl_st_ready') : `${bwPlace(c.rank || 1)} <small class="num">· ${fmtN(me ? me.s : 0)}</small>`}</h2>
      <p class="dl-c-line">${open ? (c.host === myId() ? t('bw_wait_host', { n: Math.max(0, 3 - c.ppl.length) }) : t('bw_wait_guest', { n: esc(dlNick(c.host)) })) : t('bw_vs', { n: c.ppl.length })}</p>
      <button class="btn btn-light" data-bwopen="${esc(c.code)}">${icon('medal')}${t(open ? 'bw_see_wait' : 'dl_see')}</button></div>
    <div class="bw-c-art" aria-hidden="true">${c.ppl.slice(0, 6).map((p, i) => `<img src="${dlChar(p.a)}" alt="" style="--i:${i}">`).join('')}${open ? Array.from({ length: Math.max(0, 3 - c.ppl.length) }, () => '<span class="dl-ghost">?</span>').join('') : ''}</div>
  </section>`;
}

/* --- the hub: open a room, my record --- */
async function bwHub() {
  if (!bwOn()) { toast(t('bw_off'), 'warn'); return; }
  if (!S.me || !S.me.nick) { openOnboarding(() => bwHub()); return; }
  if (!BW.me) await bwLoad(true);
  if ($('.bw-hub')) return;
  const live = BW.me && BW.me.live; if (live) { bwView(live); return; }
  const rec = (BW.me && BW.me.rec) || { n: 0, w: 0, p: 0 }, list = (BW.me && BW.me.list) || [];
  const w = openModal(`<div class="dl-hub bw-hub">
    <div class="bw-hero" aria-hidden="true"><img src="${dlChar(myId())}" alt="" style="--i:0">${[1, 2, 3, 4, 5].map(i => `<span class="dl-ghost" style="--i:${i}">?</span>`).join('')}</div>
    <p class="eyebrow">${icon('medal')} ${t('bw_title')}</p>
    <h2>${t('bw_hub_h')}</h2>
    <p class="lede">${t('bw_hub_p')}</p>
    <div class="dl-mins" role="radiogroup" aria-label="${esc(t('dl_mins'))}">${[3, 5, 10].map(m => `<button type="button" role="radio" class="dl-min" aria-checked="${m === BW.mins}" data-bwmins="${m}"><b class="num">${m}</b><small>${t('dl_min')}</small></button>`).join('')}</div>
    <ul class="dl-rules"><li>${icon('users')}${t('bw_rule1')}</li><li>${icon('fish')}${t('dl_rule1')}</li><li>${icon('coin')}${t('bw_rule3')}</li></ul>
    <p class="tp-msg" id="bw-msg" role="alert" hidden></p>
    <div class="actions"><button class="btn btn-primary btn-lg" id="bw-make">${icon('medal')}${t('bw_make')}</button></div>
    <section class="dl-rec"><h3>${t('dl_rec_h')}</h3>
      <p class="dl-rec-n"><span><b class="num">${rec.n}</b>${t('bw_played')}</span><span><b class="num">${rec.w}</b>${t('bw_wins')}</span><span><b class="num">${rec.p}</b>${t('bw_pods')}</span></p>
      ${list.length ? `<ol class="dl-hist bw-hist">${list.map(x => `<li class="r-${x.rank === 1 ? 'w' : x.rank <= 3 ? 'd' : 'l'}"><b class="dl-hk">${x.rank}</b><span>${t('bw_of', { n: x.of })} · ${esc(t('bw_top', { n: dlNick(x.top) }))}</span><span class="num">${fmtN(x.s)}</span><small class="muted">${t('dl_n_min', { n: x.mins })}</small></li>`).join('')}</ol>` : `<p class="muted">${t('bw_rec_none')}</p>`}
    </section>
  </div>`, { label: t('bw_title'), noFocus: true });
  w.addEventListener('click', e => { const b = e.target.closest('[data-bwmins]'); if (!b) return; BW.mins = +b.dataset.bwmins; $$('[data-bwmins]', w).forEach(x => x.setAttribute('aria-checked', String(x === b))); LVS.buzz(6); LVS.play('nib'); });
  $('#bw-make', w).onclick = async () => {
    const btn = $('#bw-make', w), msg = $('#bw-msg', w); if (btn.disabled) return; btn.disabled = true; msg.hidden = true;
    try {
      const r = await APP_AUTH.brawl.make(BW.mins, null);
      if (!r || r.err) { msg.hidden = false; msg.textContent = bwErr(r); return; }
      closeModal(w); LVS.play('coin'); LVS.buzz(20);
      if (BW.me) BW.me.live = r; else BW.me = { rec, list, live: r };
      BW.st[r.code] = r.state; bwTake(r); bwView(r, { fresh: true });
    } catch (err) { msg.hidden = false; msg.textContent = bwErr(err); }
    finally { btn.disabled = false; }
  };
}

/* --- one room on screen --- */
async function bwOpen(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (!code) return;
  if (!bwOn()) { toast(t('bw_off'), 'warn'); return; }
  const known = BW.me && BW.me.live && BW.me.live.code === code ? BW.me.live : null; if (known) bwView(known);
  try { const r = await APP_AUTH.brawl.get(code); if (!r || r.err) { toast(bwErr(r), 'warn'); return; } if (!BW.wrap) bwView(r); bwTake(r); }
  catch (e) { toast(bwErr(e), 'warn'); }
}
function bwView(c, opt = {}) {
  BW.cur = c; BW.opt = opt;
  if (BW.wrap) { bwPaint(); return; }
  BW.tops = null;
  BW.wrap = openModal(`<div class="dl bw" data-bw></div>`, { wide: true, label: t('bw_title'), noFocus: true, onClose: () => { BW.wrap = null; BW.cur = null; bwPollPlan(); } });
  BW.wrap.classList.add('dl-wrap', 'bw-wrap');
  bwPaint(); bwPollPlan();
  if (c.state === 'done') setTimeout(() => bwEndFx(c), 250);
}
function bwPaint() {
  const el = BW.wrap && $('[data-bw]', BW.wrap), c = BW.cur; if (!el || !c) return;
  // the lanes slide to their new places (FLIP): remember where each one was
  const before = {}; $$('.bw-lane', el).forEach(n => { before[n.dataset.a] = n.getBoundingClientRect().top; });
  const keep = el.querySelector('.dl-confetti');
  el.innerHTML = bwHTML(c, BW.opt || {});
  if (keep) el.prepend(keep);
  el.dataset.state = c.state;
  if (!wmCalmMotion()) $$('.bw-lane', el).forEach(n => {
    const y0 = before[n.dataset.a]; if (y0 == null) return;
    const dy = y0 - n.getBoundingClientRect().top; if (Math.abs(dy) < 2) return;
    n.style.transform = `translateY(${dy}px)`; n.style.transition = 'none';
    requestAnimationFrame(() => { n.style.transition = 'transform .55s cubic-bezier(.3,1.3,.5,1)'; n.style.transform = ''; if (dy > 0) n.classList.add('rise'); });
  });
}
function bwHTML(c, opt) {
  const st = c.state, me = c.me, host = c.host === myId();
  const head = `<header class="dl-top"><p class="dl-eye">${icon('medal')}${t('bw_title')} · ${t('dl_n_min', { n: c.mins })}</p>
    <span class="dl-badge s-${st}">${st === 'open' ? t('bw_st_open') : t('dl_st_' + st)}</span></header>`;
  let body = '';
  if (st === 'open') {
    const need = Math.max(0, 3 - c.ppl.length);
    body = `<div class="bw-pier" role="list" aria-label="${esc(t('bw_people', { n: c.ppl.length }))}">
        ${Array.from({ length: 6 }, (_, i) => { const p = c.ppl[i]; return p ? `<div class="bw-slot in${p.a === myId() ? ' me' : ''}" role="listitem" style="--c:${bwCol(c, p.a)};--i:${i}"><img src="${dlChar(p.a)}" alt=""><b>${esc(dlNick(p.a))}</b>${p.a === c.host ? `<small>${t('bw_host')}</small>` : p.a === myId() ? `<small>${t('dl_me')}</small>` : ''}</div>`
          : `<div class="bw-slot" role="listitem" style="--i:${i}"><span class="dl-ghost">?</span><b class="muted">${i < 3 ? t('bw_need') : t('bw_free')}</b></div>`; }).join('')}
        <i class="bw-water" aria-hidden="true"></i></div>
      <p class="bw-count"><b class="num">${c.ppl.length}</b>/6 · ${need ? t('bw_need_n', { n: need }) : t('bw_can_start')}</p>`;
    if (me) {
      body += `${opt.fresh ? `<p class="tp-fresh">${icon('sparkle')}${t('bw_made')}</p>` : ''}
        <p class="dl-say">${host ? t('bw_open_p') : t('bw_in_p', { n: esc(dlNick(c.host)) })}</p>
        <div class="field lv-invlink"><input class="mono" id="bw-url" readonly value="${esc(bwUrl(c.code))}" aria-label="${esc(t('lv_inv_copy'))}"></div>
        <div class="actions">${host ? `<button class="btn btn-primary btn-lg" data-bwstart ${need ? 'disabled' : ''}>${icon('bolt')}${t('bw_start')}</button>` : ''}
          ${navigator.share ? `<button class="btn ${host ? 'btn-line' : 'btn-primary'}" data-bwsend>${icon('share')}${t('lv_inv_share')}</button>` : ''}<button class="btn ${navigator.share || host ? 'btn-line' : 'btn-primary'}" data-copy="${esc(bwUrl(c.code))}">${icon('copy')}${t('lv_inv_copy')}</button>
          <button class="btn btn-ghost tp-x" ${host ? 'data-bwcancel' : 'data-bwleave'}>${t(host ? 'bw_cancel' : 'bw_leave')}</button></div>`;
    } else if (c.ppl.length >= 6) body += `<p class="dl-say">${t('bw_e_full')}</p>`;
    else body += `<p class="dl-say">${t('bw_join_p', { n: esc(dlNick(c.host)), m: c.mins })}</p>
        <div class="actions"><button class="btn btn-primary btn-lg" data-bwjoin>${icon('users')}${t('bw_join')}</button></div>`;
  } else if (st === 'ready' || st === 'on') {
    body = `<div class="bw-clockrow">${st === 'ready' ? `<b class="dl-cd num" data-bwclock>${Math.max(1, Math.ceil(bwLeft(c) / 1000))}</b><small>${t('dl_ready')}</small>`
        : `<div class="dl-ring bw-ring" data-bwring style="--p:${(bwLeft(c) / (c.mins * 60e3)).toFixed(4)}"><b class="num" data-bwclock>${dlClock(bwLeft(c))}</b></div>${me && c.rank ? `<p class="bw-myrank"><b class="num">${c.rank}</b><small>${t('bw_rank_of', { n: c.ppl.length })}</small></p>` : ''}`}</div>
      ${bwLanesHTML(c)}
      ${me ? `<div class="actions"><button class="btn btn-primary btn-lg" data-bwfish>${icon('live')}${t('dl_fish')}</button></div><p class="hint">${t('bw_fish_p')}</p>` : `<p class="dl-say">${icon('eye')}${t('dl_watching')}</p>`}
      ${bwFeedHTML(c)}`;
  } else if (st === 'done') {
    const nextMine = c.next && c.nextBy === myId(), nextTheirs = c.next && c.nextBy && c.nextBy !== myId();
    const fishers = c.ppl.filter(p => p.n > 0).length;
    body = `${bwPodiumHTML(c)}
      <p class="dl-res ${me ? (c.rank === 1 ? 'w' : c.rank <= 3 ? 'd' : 'l') : ''}">${me ? (c.rank === 1 ? t('bw_res_1') : c.rank <= 3 ? t('bw_res_pod', { n: c.rank }) : t('bw_res_n', { n: c.rank })) : t('dl_res_who', { n: esc(dlNick(c.ppl[0].a)) })}</p>
      ${me ? (c.got ? `<p class="dl-paid">${icon('check')}${t('dl_paid', { n: c.pay })}</p>` : c.pay > 0 ? `<div class="actions"><button class="btn btn-primary btn-lg" data-bwclaim>${icon('coin')}${t('dl_claim', { n: c.pay })}</button></div>` : `<p class="muted dl-nopay">${fishers < 2 ? t('bw_nopay2') : t('bw_nopay')}</p>`) : ''}
      <div class="actions dl-acts">
        ${me ? (nextTheirs ? `<button class="btn btn-primary" data-bwopen="${esc(c.next)}" data-bwrejoin>${icon('users')}${t('bw_re_take', { n: esc(dlNick(c.nextBy)) })}</button>` : nextMine ? `<button class="btn btn-line" data-bwopen="${esc(c.next)}">${icon('clock')}${t('bw_re_wait')}</button>` : `<button class="btn btn-line" data-bwre>${icon('refresh')}${t('bw_re')}</button>`) : ''}
        <button class="btn btn-line" data-bwimg>${icon('share')}${t('dl_img')}</button>
      </div>
      ${bwLanesHTML(c, true)}`;
  } else {
    body = `<p class="dl-say">${t(st === 'gone' ? 'bw_gone' : 'bw_expired')}</p><div class="actions"><button class="btn btn-primary" data-bwhub>${icon('medal')}${t('bw_new')}</button></div>`;
  }
  return head + body + `<p class="lv-priv">${icon('lock')}<span>${t('dl_priv')}</span></p>`;
}
// the race: one lane each, in place order; the fish swims along by points
function bwLanesHTML(c, done) {
  const top = Math.max(1, ...c.ppl.map(p => p.s));
  return `<ol class="bw-lanes${done ? ' done' : ''}" aria-label="${esc(t('bw_board'))}">${c.ppl.map(p => {
    const pop = BW.pops[p.a] && nowMs() - BW.pops[p.a].at < 2500 ? BW.pops[p.a] : null, f = p.s / top;
    return `<li class="bw-lane${p.a === myId() ? ' me' : ''}${p.rank === 1 && p.s > 0 ? ' lead' : ''}" data-a="${esc(p.a)}" style="--c:${bwCol(c, p.a)};--f:${f.toFixed(3)}">
      <b class="bw-rk num">${c.state === 'ready' ? '·' : p.rank}</b>
      <img class="bw-av" src="${dlChar(p.a)}" alt="">
      <span class="bw-who"><b>${esc(dlNick(p.a))}${p.a === myId() ? ` <small>${t('dl_me')}</small>` : ''}</b><span class="bw-track"><i></i><img src="${FD.thumb(SPI[(p.best && p.best.sp) || 'kurodai'], 60, 34)}" alt=""></span></span>
      <span class="bw-pts"><b class="num">${fmtN(p.s)}</b><small>${t('dl_fish_n', { n: p.n })}</small>${pop ? `<i class="dl-plus num">+${fmtN(pop.s)}</i>` : ''}</span>
    </li>`; }).join('')}</ol>`;
}
function bwPodiumHTML(c) {
  const at = r => c.ppl.filter(p => p.rank === r);
  const steps = [[2, at(2)], [1, at(1)], [3, at(3)]].filter(([, l]) => l.length);
  return `<div class="bw-podium" aria-hidden="true">${steps.map(([r, l]) => `<div class="bw-step r${r}">
      <div class="bw-figs">${l.slice(0, 3).map(p => `<span class="bw-fig${p.a === myId() ? ' me' : ''}">${r === 1 ? `<span class="dl-crown">${icon('trophy')}</span>` : ''}<img src="${dlChar(p.a)}" alt=""><b>${esc(dlNick(p.a))}</b><small class="num">${fmtN(p.s)}</small></span>`).join('')}</div>
      <div class="bw-block"><b class="num">${r}</b></div></div>`).join('')}</div>`;
}
function bwFeedHTML(c) {
  const feed = c.feed || []; if (!feed.length) return c.state === 'on' ? `<p class="muted dl-feed-none">${t('dl_feed_none')}</p>` : '';
  return `<ol class="dl-feed" aria-label="${esc(t('dl_feed'))}">${feed.slice(0, 8).map(f => `<li class="${f.a === myId() ? 'me' : ''}" style="--c:${bwCol(c, f.a)}"><img src="${FD.thumb(SPI[f.sp], 84, 46)}" alt=""><span><b>${esc(dlNick(f.a))}</b> ${esc(nameOf(f.sp))} ${lenFmt(f.cm)}</span><b class="num">+${fmtN(f.score)}</b></li>`).join('')}</ol>`;
}
function bwEndFx(c) {
  if (!BW.wrap || !c || c.state !== 'done' || BW.endShown === c.code) return;
  BW.endShown = c.code;
  const pod = c.me && c.rank && c.rank <= 3, el = $('[data-bw]', BW.wrap);
  if (c.me) { LVS.play(c.rank === 1 ? 'rare' : pod ? 'land' : 'miss'); LVS.buzz(c.rank === 1 ? [60, 40, 60, 40, 200] : [40]); }
  if (el && !wmCalmMotion()) {
    const box = document.createElement('div'); box.className = 'dl-confetti'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = Array.from({ length: pod ? 56 : 24 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * .9).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${BW_COL[i % BW_COL.length]};--s:${(1.6 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
    el.prepend(box); setTimeout(() => box.remove(), 4200);
  }
}

/* --- actions --- */
async function bwAct(btn, fn, after) {
  const c = BW.cur; if (!c || BW.busy) return;
  BW.busy = true; if (btn) btn.disabled = true;
  try {
    const r = await fn(c);
    if (!r || r.err) { toast(bwErr(r), 'warn'); bwFetch(c.code).catch(() => null); return; }
    after(r, c);
  } catch (e) { toast(bwErr(e), 'warn'); }
  finally { BW.busy = false; if (btn && btn.isConnected) btn.disabled = false; }
}
function bwJoin(btn) {
  if (!S.me || !S.me.nick) { openOnboarding(() => bwJoin()); return; }
  return bwAct(btn, c => APP_AUTH.brawl.join(c.code), r => {
    if (BW.me) BW.me.live = r; else BW.me = { rec: { n: 0, w: 0, p: 0 }, list: [], live: r };
    BW.st[r.code] = r.state; LVS.play('bite'); LVS.buzz([30, 40, 30]); BW.opt = {}; bwTake(r); BW.cur = r; bwPaint();
    toast(t('bw_joined'), 'ok');
  });
}
const bwStart = btn => bwAct(btn, c => APP_AUTH.brawl.start(c.code), r => { BW.cur = r; bwTake(r); LVS.play('bite'); LVS.buzz([30, 40, 30]); });
const bwClaim = btn => bwAct(btn, c => APP_AUTH.brawl.claim(c.code), (r, c) => {
  c.got = true; LVS.play('coin'); LVS.buzz([20, 30, 20]); toast(t('dl_paid', { n: r.pts }), 'ok');
  if (typeof ZP !== 'undefined' && ZP.st && r.bal != null) ZP.st.bal = r.bal;
  if (typeof LV !== 'undefined' && LV.st && r.bal != null) { LV.st.bal = r.bal; lvHud(); }
  bwPaint();
});
const bwRematch = btn => bwAct(btn, c => APP_AUTH.brawl.make(c.mins, c.code), r => {
  LVS.play('coin'); LVS.buzz(20);
  if (BW.me) BW.me.live = r; BW.st[r.code] = r.state; BW.opt = { fresh: true }; BW.cur = r; bwTake(r); bwPaint();
  toast(t('bw_re_sent'), 'ok');
});
function bwTwice(btn, key, fn) {
  if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = t('tp_cancel_sure'); setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.textContent = t(key); } }, 4000); return; }
  fn();
}
const bwOut = (btn, k) => bwTwice(btn, k === 'cancel' ? 'bw_cancel' : 'bw_leave', () => bwAct(null, c => k === 'cancel' ? APP_AUTH.brawl.cancel(c.code) : APP_AUTH.brawl.leave(c.code), (r, c) => {
  if (BW.me && BW.me.live && BW.me.live.code === c.code) BW.me.live = null;
  if (k === 'cancel') { c.state = 'gone'; BW.st[c.code] = 'gone'; bwPaint(); toast(t('bw_gone_ok'), 'info'); }
  else { closeModal(BW.wrap); toast(t('bw_left_ok'), 'info'); }
  bwStrip(); bwBtn(); bwPollPlan(); if (S.route === 'home') rerenderSoon();
}));

/* --- the picture: a podium (1080×1350), names and points only --- */
async function bwBlob(c) {
  const W = 1080, H = 1350, P = 72;
  const SANS = '"IBM Plex Sans KR", "IBM Plex Sans JP", "Noto Sans SC", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif', DISP = '"Chakra Petch", ' + SANS;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#123A7A'); bg.addColorStop(.55, '#0B1730'); bg.addColorStop(1, '#050A13'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // spotlights
  g.save(); g.globalCompositeOperation = 'lighter';
  [[W * .5, '#7CC4FF'], [W * .2, '#B9A7FF'], [W * .8, '#6EE7C8']].forEach(([x, col]) => { const gr = g.createRadialGradient(x, 120, 10, x, 520, 420); gr.addColorStop(0, col + '55'); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, W, H); });
  g.restore();
  g.textAlign = 'center'; g.fillStyle = '#7CC4FF'; g.font = `700 40px ${DISP}`; g.fillText('ZZIRIT BRAWL · ' + t('dl_n_min', { n: c.mins }) + ' · ' + t('bw_of', { n: c.ppl.length }), W / 2, 110);
  const pod = [[2, W * .2, 300], [1, W * .5, 400], [3, W * .8, 230]];
  const firsts = pod.map(([r]) => c.ppl.find(p => p.rank === r));
  const ims = await Promise.all(firsts.map(p => p ? tpImg(dlChar(p.a)) : null));
  const baseY = 1040;
  pod.forEach(([r, cx, h], i) => {
    const p = firsts[i]; if (!p) return;
    const col = bwCol(c, p.a);
    const gr = g.createLinearGradient(0, baseY - h, 0, baseY); gr.addColorStop(0, col); gr.addColorStop(1, '#0B1730');
    g.fillStyle = gr; g.fillRect(cx - 150, baseY - h, 300, h);
    g.fillStyle = '#050A13'; g.font = `italic 800 130px ${DISP}`; g.fillText(String(r), cx, baseY - h + 130);
    if (ims[i]) g.drawImage(ims[i], cx - 140, baseY - h - 290, 280, 280);
    if (r === 1) { g.fillStyle = '#E3F3FF'; g.font = `800 44px ${DISP}`; g.fillText('WINNER', cx, baseY - h - 300); }
    g.fillStyle = '#FFFFFF'; g.font = `800 40px ${SANS}`; g.fillText(fitText(g, dlNick(p.a), 300), cx, baseY + 60);
    g.fillStyle = col; g.font = `italic 700 64px ${DISP}`; g.fillText(fmtN(p.s), cx, baseY + 130);
  });
  const rest = c.ppl.filter(p => p.rank > 3).slice(0, 3);
  g.fillStyle = '#A9BBCF'; g.font = `600 30px ${SANS}`;
  if (rest.length) g.fillText(fitText(g, rest.map(p => `${p.rank}. ${dlNick(p.a)} ${fmtN(p.s)}`).join('   '), W - P * 2), W / 2, 1230);
  g.textAlign = 'left'; g.fillStyle = '#FFFFFF'; g.font = `800 34px ${SANS}`; g.fillText(`${APP_NAME[0]} ${APP_NAME[1]} · ${t('bw_title')}`, P, H - 50);
  g.textAlign = 'right'; g.fillStyle = '#9FB3C8'; g.font = `500 28px ${SANS}`; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - P, H - 50);
  return new Promise(res2 => cv.toBlob(b => res2(b), 'image/jpeg', .9));
}
async function bwShare(btn) {
  const c = BW.cur; if (!c) return;
  if (btn) { if (btn.disabled) return; btn.disabled = true; }
  try { const blob = await bwBlob(c); await shareImage(blob, `zzirit-brawl-${c.code}.jpg`, t('bw_img_msg'), { title: 'dl_img', sub: 'dl_img_p' }); }
  catch (e) { console.warn(e); toast(t('share_fail'), 'warn'); }
  finally { if (btn) btn.disabled = false; }
}

/* --- opened from a link: #brawl=CODE --- */
function bwFromLink(tries = 0) {
  const code = BW.want; if (!code) return;
  if (!S.ready || !window.APP_AUTH || ($('.modal-wrap.in') && tries < 20)) { if (tries < 40) setTimeout(() => bwFromLink(tries + 1), 600); return; }
  BW.want = null; bwOpen(code);
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-bwopen]');
  if (o) {
    e.preventDefault();
    if (o.hasAttribute('data-bwrejoin') && BW.cur) { BW.cur = { code: o.dataset.bwopen, state: 'open', host: BW.cur.nextBy, mins: BW.cur.mins, ppl: [] }; bwJoin(o); return; }
    if (BW.wrap && BW.cur && BW.cur.code === o.dataset.bwopen) return;
    if (BW.wrap) closeModal(BW.wrap); bwOpen(o.dataset.bwopen); return;
  }
  if (e.target.closest('#lv-bw, [data-bwhubopen]')) { e.preventDefault(); const m = e.target.closest('.modal-wrap'); if (m && !m.classList.contains('bw-wrap')) closeModal(m); bwHub(); return; }
  if (!BW.wrap || !BW.wrap.contains(e.target)) return;
  const j = e.target.closest('[data-bwjoin]'); if (j) { bwJoin(j); return; }
  const s = e.target.closest('[data-bwstart]'); if (s) { bwStart(s); return; }
  if (e.target.closest('[data-bwfish]')) { closeModal(BW.wrap); if (S.route !== 'live') location.hash = 'live'; return; }
  if (e.target.closest('[data-bwsend]')) { const c = BW.cur; navigator.share({ title: t('bw_title'), text: t('bw_inv_msg', { n: (S.me && S.me.nick) || '', m: c.mins }), url: bwUrl(c.code) }).catch(() => null); return; }
  const cl = e.target.closest('[data-bwclaim]'); if (cl) { bwClaim(cl); return; }
  const re = e.target.closest('[data-bwre]'); if (re) { bwRematch(re); return; }
  const im = e.target.closest('[data-bwimg]'); if (im) { bwShare(im); return; }
  const x = e.target.closest('[data-bwcancel]'); if (x) { bwOut(x, 'cancel'); return; }
  const l = e.target.closest('[data-bwleave]'); if (l) { bwOut(l, 'leave'); return; }
  if (e.target.closest('[data-bwhub]')) { closeModal(BW.wrap); bwHub(); }
});
