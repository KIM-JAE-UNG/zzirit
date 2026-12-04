/* ===== 찌릿 아쿠아리움 (my aquarium): every kind of fish I have ever caught swims in one living tank.
   The photo log (catches that were not refused) and, on the website, the 찌릿 라이브 fish book fill it: one swimmer per
   kind (up to three when I caught it three times or more), as big as my own best, sea fish in the sea tank and river fish
   in the fresh one (brackish fish in both). Bottom fish keep to the sand, fast fish cruise, the rare ones glow at night.
   Tap a fish: it stops, turns to me and shows its card (my best, how many, the first day, from a photo or live).
   Tap the water: a ripple, the fish nearby dart away. Feed: pellets sink and the fish race for them (a daily streak).
   Fish that came since my last visit splash in from the top with a NEW tag. Fish in season this month that I have never
   caught swim at the back as shadows: tap one and the fishing helper says how to catch it.
   The tank grows with the number of kinds (a small bowl → a legendary aquarium). Everything is drawn on this device from
   my own records; the picture to share is the tank, the kinds and the counts, never a place. ===== */
const AQ = { el: null, cv: null, g: null, raf: 0, W: 0, H: 0, dpr: 1, T: 0, last: 0, tank: 'sea', night: false, sw: [], food: [], fx: [], bub: [], rip: [],
  sel: null, d: null, key: null, live: null, calm: false, hide: null, fedN: 0, ask: null, newQ: [] };
const AQ_LV = [0, 1, 5, 12, 25, 50];
const AQ_BOTTOM = { flat: 1, ray: 1, flathead: 1, goby: 1, catfish: 1, scorpion: 1, octopus: 1, eel: 1 };
const AQ_FAST = { torpedo: 1.6, tuna: 1.8, jack: 1.5, marlin: 1.9, sail: 1.9, dorado: 1.7, needle: 1.4, mullet: 1.2, trout: 1.2 };
const aqCalm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
const aqDay = (ms = nowMs()) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const aqTankOf = sp => (sp.w === 'F' ? ['fresh'] : sp.w === 'B' ? ['sea', 'fresh'] : ['sea']);

/* --- what is in the tank: my photo catches and the live fish book, by kind --- */
function aqData(live) {
  const by = {};
  const add = (id, n, best, ts, src) => {
    const sp = SPI[id]; if (!sp) return;
    const e = by[id] || (by[id] = { id, sp, n: 0, best: 0, first: 0, src: {} });
    e.n += n; if (best > e.best) e.best = best; if (ts && (!e.first || ts < e.first)) e.first = ts; e.src[src] = 1;
  };
  for (const c of (typeof statCatches === 'function' ? statCatches() : myCatches())) if (c && SPI[c.sp]) add(c.sp, 1, +c.len || 0, +(c.ts || c.at || 0), 'photo');
  for (const x of ((live && live.dex) || [])) add(x.sp, Math.max(1, +x.n || 1), +x.best || 0, 0, 'live');
  const all = Object.values(by).sort((a, b) => b.sp.r - a.sp.r || b.best - a.best);
  const kinds = all.length, fish = all.reduce((s, e) => s + e.n, 0);
  let lv = 0; AQ_LV.forEach((k, i) => { if (kinds >= k) lv = i; });
  const next = AQ_LV[lv + 1];
  const tanks = { sea: all.filter(e => aqTankOf(e.sp).includes('sea')), fresh: all.filter(e => aqTankOf(e.sp).includes('fresh')) };
  const rare = all[0] || null;
  return { all, kinds, fish, lv, next: next || null, need: next ? next - kinds : 0, prog: next ? (kinds - AQ_LV[lv]) / (next - AQ_LV[lv]) : 1, tanks, rare };
}
// the live fish book (website): asked once, never waited on for long
function aqLive(fresh) {
  if (!(typeof lvOn === 'function' && lvOn() && S.me && S.me.nick)) return Promise.resolve(null);
  if (fresh && typeof lvLoad === 'function') return Promise.race([lvLoad(true).then(s => (AQ.live = s || AQ.live)), new Promise(r => setTimeout(() => r(AQ.live), 2500))]).catch(() => AQ.live);
  if (typeof LV !== 'undefined' && LV.st && LV.st.dex) return Promise.resolve(AQ.live = LV.st);
  return Promise.race([APP_AUTH.live.state().then(s => (AQ.live = s && typeof s === 'object' ? s : null)), new Promise(r => setTimeout(() => r(null), 2500))]).catch(() => null);
}
// kinds already met in the tank on this device (the rest splash in as NEW)
function aqSeen() { const v = lsGet('aqSeen', null); return Array.isArray(v) ? v : null; }
// fish in season this month near home that I have never caught (shadows at the back)
function aqShadows(tank, have) {
  try {
    const rg = typeof homeRegion === 'function' ? homeRegion() : 'KS', m = new Date(nowMs()).getMonth();
    return inSeasonTop(rg, m, 12).map(x => SPI[x.id]).filter(sp => sp && !have.has(sp.id) && aqTankOf(sp).includes(tank)).slice(0, 3);
  } catch (e) { return []; }
}
// the daily feeding streak (this device)
function aqFeedState() { const v = lsGet('aqFeed', null); return v && typeof v === 'object' ? v : { day: '', n: 0 }; }
function aqFeedToday() {
  const st = aqFeedState(), today = aqDay(), y = aqDay(nowMs() - 864e5);
  if (st.day === today) return st;
  const n = st.day === y ? st.n + 1 : 1, nx = { day: today, n }; lsSet('aqFeed', nx); return nx;
}

/* --- the home card and the card on 내 조과 --- */
function aqCardHTML(where) {
  if (!S.me || !S.me.nick) return '';
  const d = aqData(typeof LV !== 'undefined' && LV.st ? LV.st : AQ.live), pick = d.all.slice(0, 4);
  return `<section class="aq-card${where === 'log' ? ' in-log' : ''}" aria-label="${esc(t('aq_title'))}">
    <div class="aq-c-txt"><p class="aq-c-eye">${icon('fish')}${t('aq_eye')}</p><h2>${d.kinds ? t('aq_card_h', { n: fmtN(d.kinds) }) : t('aq_title')}</h2>
      <p class="aq-c-sub">${d.kinds ? t('aq_card_p') : t('aq_card_empty')}</p>
      <div class="aq-c-lv"><b>${t('aq_lv' + d.lv)}</b><span><i style="width:${Math.round(d.prog * 100)}%"></i></span></div>
      <button class="btn btn-light" data-aqopen>${icon('play')}${t('aq_open')}</button></div>
    <div class="aq-c-art" aria-hidden="true"><span class="aq-c-bub"></span>${pick.length ? pick.map((e, i) => `<img class="f${i}" src="${FD.thumb(e.sp, 180, 100)}" alt="">`).join('') : `<img class="f0 ghost" src="${FD.thumb(SPI.kurodai, 180, 100)}" alt="">`}</div>
  </section>`;
}

/* --- open, close --- */
async function aqOpen(focus) {
  if (AQ.el) { if (focus) aqFocus(focus); return; }
  AQ.arrived = new Set();
  const el = document.createElement('div'); el.className = 'aq'; el.id = 'aq';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('aq_title'));
  const h = new Date(nowMs()).getHours(); AQ.night = h >= 19 || h < 6; AQ.calm = aqCalm();
  el.innerHTML = `<canvas class="aq-cv" id="aq-cv" aria-hidden="true"></canvas>
    <header class="aq-top"><div class="aq-ttl"><p class="aq-eye">${icon('fish')}${t('aq_eye')}</p><h2>${t('aq_title')}</h2>
      <div class="aq-lv"><b id="aq-lvname"></b><span class="aq-lvbar"><i id="aq-lvbar"></i></span><small id="aq-lvnext"></small></div></div>
      <div class="aq-tbtn"><button class="aq-ib" data-aqnight aria-label="${esc(t('aq_light'))}" aria-pressed="${AQ.night}">${icon(AQ.night ? 'moon' : 'sun')}</button>
        <button class="aq-ib" data-aqshare aria-label="${esc(t('aq_share'))}">${icon('share')}</button>
        <button class="aq-ib aq-x" data-aqclose aria-label="${esc(t('close'))}">${icon('x')}</button></div></header>
    <p class="aq-tip" id="aq-tip">${t('aq_tip')}</p>
    <div class="aq-new" id="aq-new" aria-live="polite"></div>
    <div class="aq-pop" id="aq-pop" hidden></div>
    <div class="aq-empty" id="aq-empty" hidden></div>
    <footer class="aq-bar"><div class="seg aq-seg" role="tablist" aria-label="${esc(t('aq_title'))}">${['sea', 'fresh'].map(k => `<button role="tab" data-aqtank="${k}" aria-selected="${k === AQ.tank}">${icon(k === 'sea' ? 'wave' : 'fish')}<span>${t('aq_' + k)}</span> <i class="num" data-aqn="${k}">0</i></button>`).join('')}</div>
      <div class="aq-sum"><b class="num" id="aq-kinds">0</b><span>${t('aq_kinds_l')}</span><b class="num" id="aq-fish">0</b><span>${t('aq_fish_l')}</span></div>
      <button class="btn btn-primary aq-feed" data-aqfeed>${icon('sparkle')}<span>${t('aq_feed')}</span><small id="aq-streak"></small></button></footer>`;
  document.body.appendChild(el); document.body.classList.add('has-modal'); AQ.el = el;
  AQ.cv = $('#aq-cv', el); AQ.g = AQ.cv.getContext('2d');
  el.addEventListener('click', e => {
    const tg = e.target;
    if (tg.closest('[data-aqclose]')) { aqClose(); return; }
    if (tg.closest('[data-aqnight]')) { AQ.night = !AQ.night; const b = tg.closest('[data-aqnight]'); b.setAttribute('aria-pressed', AQ.night); b.innerHTML = icon(AQ.night ? 'moon' : 'sun'); aqBlip('light'); return; }
    if (tg.closest('[data-aqshare]')) { aqShare(tg.closest('[data-aqshare]')); return; }
    if (tg.closest('[data-aqfeed]')) { aqFeed(); return; }
    const tk = tg.closest('[data-aqtank]'); if (tk) { if (tk.dataset.aqtank !== AQ.tank) { AQ.tank = tk.dataset.aqtank; aqFill(); } return; }
    if (tg.closest('[data-aqdex]')) { const id = tg.closest('[data-aqdex]').dataset.aqdex; openSpecies(id); return; }
    if (tg.closest('[data-aqask]')) { const n = tg.closest('[data-aqask]').dataset.aqask; if (typeof adOpen === 'function') adOpen(t('ad_c_how', { n })); return; }
    if (tg.closest('[data-aqpopx]')) { aqUnsel(); return; }
    if (tg.closest('[data-aqgo]')) { aqClose(); return; }
  });
  AQ.cv.addEventListener('pointerdown', aqTap);
  AQ.key = e => {
    if (!AQ.el || $('.modal-wrap.in')) return;
    if (e.key === 'Escape') { e.preventDefault(); if (AQ.sel) aqUnsel(); else aqClose(); }
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !e.target.closest('input')) { e.preventDefault(); aqCycle(e.key === 'ArrowRight' ? 1 : -1); }
    else if ((e.key === 'f' || e.key === 'F') && !e.target.closest('input,button')) aqFeed();
  };
  document.addEventListener('keydown', AQ.key);
  AQ.hide = () => { if (!AQ.el) return; if (document.hidden) { cancelAnimationFrame(AQ.raf); AQ.raf = 0; } else if (!AQ.raf) { AQ.last = performance.now(); AQ.raf = requestAnimationFrame(aqFrame); } };
  document.addEventListener('visibilitychange', AQ.hide);
  addEventListener('resize', aqSize);
  aqSize();
  setTimeout(() => { const b = $('.aq-x', el); if (b) b.focus({ preventScroll: true }); }, 50);
  AQ.d = aqData(AQ.live || (typeof LV !== 'undefined' && LV.st));
  // the tank I have more fish in, unless I came for a fish
  const fid = focus && SPI[focus] ? focus : null;
  AQ.tank = fid ? aqTankOf(SPI[fid])[0] : AQ.d.tanks.fresh.length > AQ.d.tanks.sea.length ? 'fresh' : 'sea';
  aqFill(fid);
  AQ.last = performance.now(); AQ.raf = requestAnimationFrame(aqFrame);
  aqBlip('open');
  // the live fish book can add fish after a moment
  aqLive(!!fid).then(st => {
    if (!AQ.el || !st) return; const d = aqData(st);
    if (d.kinds !== AQ.d.kinds || d.fish !== AQ.d.fish) { AQ.d = d; aqFill(fid); }
  });
  setTimeout(() => { const tp = AQ.el && $('#aq-tip', AQ.el); if (tp) tp.classList.add('gone'); }, 5200);
}
function aqClose() {
  if (!AQ.el) return;
  cancelAnimationFrame(AQ.raf); AQ.raf = 0;
  document.removeEventListener('keydown', AQ.key); document.removeEventListener('visibilitychange', AQ.hide); removeEventListener('resize', aqSize);
  // everything now in the tank has been met
  if (AQ.d) lsSet('aqSeen', AQ.d.all.map(e => e.id));
  AQ.el.remove(); AQ.el = null; AQ.sw = []; AQ.food = []; AQ.fx = []; AQ.rip = []; AQ.sel = null; AQ.newQ = [];
  if (!$('.modal-wrap.in') && !$('.jn') && !$('.rc')) document.body.classList.remove('has-modal');
  if (S.route === 'home' || viewOf(S.route) === 'log') rerenderSoon();
}
function aqSize() {
  if (!AQ.el) return;
  const r = AQ.el.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const ow = AQ.W, oh = AQ.H;
  AQ.W = Math.max(1, r.width); AQ.H = Math.max(1, r.height); AQ.dpr = dpr;
  AQ.cv.width = Math.round(AQ.W * dpr); AQ.cv.height = Math.round(AQ.H * dpr);
  if (ow && oh) for (const f of AQ.sw) { f.x *= AQ.W / ow; f.y *= AQ.H / oh; f.tx *= AQ.W / ow; f.ty *= AQ.H / oh; f.L = aqLen(f.sp, f.best) * f.z; }
}

/* --- the swimmers --- */
// the area fish swim in (under the header, over the sand and the bar)
function aqBox(W = AQ.W, H = AQ.H, sp) {
  const top = Math.min(150, H * .2), sand = H - Math.min(140, H * .17), bottom = sp && AQ_BOTTOM[sp.sh];
  return { x0: 24, x1: W - 24, y0: bottom ? sand - H * .16 : top, y1: bottom ? sand - 8 : sand - H * .08 };
}
// how long a fish is drawn: my best (or the usual length) on a gentle curve, scaled to the screen
function aqLen(sp, best, W = AQ.W, H = AQ.H) {
  const cm = best || sp.L || 30, k = Math.max(.75, Math.min(1.7, Math.min(W, H * 1.2) / 460));
  return Math.max(34, Math.min(Math.min(W, H) * .34, (26 + Math.sqrt(cm) * 9.5) * k));
}
function aqSwimmer(e, i, W, H, rnd, shadow) {
  const sp = e.sp, z = shadow ? .55 : .7 + rnd() * .3, b = aqBox(W, H, sp);
  const x = b.x0 + rnd() * (b.x1 - b.x0), y = b.y0 + rnd() * (b.y1 - b.y0);
  return { id: sp.id, sp, e, best: e.best, z, L: aqLen(sp, e.best, W, H) * z, x, y, tx: x, ty: y, vx: 0, vy: 0, face: rnd() < .5 ? -1 : 1, sp0: (AQ_FAST[sp.sh] || 1) * (.8 + rnd() * .4),
    ph: rnd() * 10, k: i, shadow: !!shadow, wait: rnd() * 2, boost: 0, happy: 0, isNew: false, drop: 0, glow: sp.r >= 4 };
}
function aqFill(focus) {
  if (!AQ.el) return;
  const d = AQ.d, list = d.tanks[AQ.tank], rnd = FD.seeded(FD.hashStr(AQ.tank + list.length + aqDay()));
  const seen = aqSeen(), seenSet = new Set(seen || []);
  AQ.sw = []; AQ.food = []; AQ.sel = null; AQ.newQ = []; $('#aq-pop', AQ.el).hidden = true;
  // one per kind, up to three when caught three times or more, at most 42 in the tank
  const per = list.length > 24 ? 1 : list.length > 12 ? 2 : 3;
  list.forEach((e, i) => {
    const n = Math.min(per, e.n >= 3 ? 3 : e.n >= 2 ? 2 : 1);
    for (let j = 0; j < n && AQ.sw.length < 42; j++) {
      const f = aqSwimmer(e, i, AQ.W, AQ.H, rnd); if (j) { f.z *= .9; f.L *= .82; }
      // a kind I have not met here before (and not my very first visit) splashes in from the top
      if (seen && !seenSet.has(e.id) && j === 0) f.isNew = true;
      if (f.isNew && !AQ.arrived.has(e.id)) { AQ.arrived.add(e.id); f.drop = 1; f.y = -f.L; f.ty = aqBox(AQ.W, AQ.H, e.sp).y0 + 40 + rnd() * 80; f.tx = f.x; AQ.newQ.push(f); }
      AQ.sw.push(f);
    }
  });
  for (const sp of aqShadows(AQ.tank, new Set(d.all.map(e => e.id)))) AQ.sw.push(aqSwimmer({ sp, n: 0, best: 0, first: 0, src: {} }, 99, AQ.W, AQ.H, rnd, true));
  AQ.sw.sort((a, b) => a.z - b.z);
  // the numbers
  const lvn = $('#aq-lvname', AQ.el); lvn.textContent = t('aq_lv' + d.lv);
  $('#aq-lvbar', AQ.el).style.width = Math.round(d.prog * 100) + '%';
  $('#aq-lvnext', AQ.el).textContent = d.next ? t('aq_next', { lv: t('aq_lv' + (d.lv + 1)), n: d.need }) : t('aq_max');
  $('#aq-kinds', AQ.el).textContent = fmtN(list.length); $('#aq-fish', AQ.el).textContent = fmtN(list.reduce((s, e) => s + e.n, 0));
  for (const k of ['sea', 'fresh']) { const n = $(`[data-aqn="${k}"]`, AQ.el); if (n) n.textContent = d.tanks[k].length; const b = $(`[data-aqtank="${k}"]`, AQ.el); if (b) b.setAttribute('aria-selected', k === AQ.tank); }
  const fs = aqFeedState(); $('#aq-streak', AQ.el).textContent = fs.day && (fs.day === aqDay() || fs.day === aqDay(nowMs() - 864e5)) ? t('aq_streak', { n: fs.n }) : '';
  $('[data-aqfeed]', AQ.el).classList.toggle('done', fs.day === aqDay());
  const em = $('#aq-empty', AQ.el);
  if (!list.length) {
    em.hidden = false;
    em.innerHTML = `<p class="aq-e-ic">${icon('fish')}</p><h3>${t('aq_empty_h')}</h3><p>${t(AQ.tank === 'sea' ? 'aq_empty_p' : 'aq_empty_pf')}</p>
      <div class="actions"><a class="btn btn-light" href="#scan" data-aqgo>${icon('camera')}${t('cta_scan')}</a>${typeof lvOn === 'function' && lvOn() ? `<a class="btn btn-glass" href="#live" data-aqgo>${icon('live')}${t('dm_go')}</a>` : ''}</div>`;
  } else em.hidden = true;
  // new arrivals: one by one with a banner
  if (AQ.newQ.length) aqArrive(0);
  if (focus) setTimeout(() => aqFocus(focus), AQ.newQ.length ? 900 : 200);
}
function aqArrive(i) {
  const f = AQ.newQ[i]; if (!f || !AQ.el) return;
  const bn = $('#aq-new', AQ.el);
  setTimeout(() => {
    if (!AQ.el) return;
    f.drop = 2; // falling
    bn.innerHTML = `<div class="aq-nb"><b>${t('aq_new')}</b><span>${t('aq_new_fr', { f: esc(spName(f.sp)) })}</span></div>`;
    bn.classList.remove('on'); void bn.offsetWidth; bn.classList.add('on');
    aqBlip(f.sp.r >= 4 ? 'rare' : 'new');
    if (i + 1 < AQ.newQ.length) aqArrive(i + 1); else setTimeout(() => { if (AQ.el) bn.classList.remove('on'); }, 2600);
  }, i ? 1500 : 500);
}
function aqFocus(id) {
  const f = AQ.sw.find(s => s.id === id && !s.shadow); if (f) aqSelect(f);
}
function aqCycle(dir) {
  const list = AQ.sw.filter(s => !s.shadow && s === AQ.sw.find(x => x.id === s.id)); if (!list.length) return;
  const i = AQ.sel ? list.indexOf(AQ.sel) : -1; aqSelect(list[(i + dir + list.length) % list.length]);
}

/* --- touching the tank --- */
function aqHit(x, y) {
  let best = null, bd = 1e9;
  for (let i = AQ.sw.length - 1; i >= 0; i--) {
    const f = AQ.sw[i], dx = (x - f.x) / (f.L * .62), dy = (y - f.y) / Math.max(18, f.L * .32), d = dx * dx + dy * dy;
    if (d < 1 && d < bd) { best = f; bd = d; if (!f.shadow) break; }
  }
  return best;
}
function aqTap(e) {
  const r = AQ.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  const f = aqHit(x, y);
  if (f) { aqSelect(f); return; }
  if (AQ.sel) aqUnsel();
  // a ripple; the fish nearby dart away
  AQ.rip.push({ x, y, a: 0 });
  let n = 0;
  for (const s of AQ.sw) {
    const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy); if (d > 200 || s.drop === 2) continue;
    const k = 1 / Math.max(.2, d / 200), b = aqBox(AQ.W, AQ.H, s.sp);
    s.tx = Math.max(b.x0, Math.min(b.x1, s.x + dx / (d || 1) * 220 * k)); s.ty = Math.max(b.y0, Math.min(b.y1, s.y + dy / (d || 1) * 140 * k)); s.boost = 1.2; s.wait = 0; n++;
  }
  aqBlip('tap'); if (n && typeof LVS !== 'undefined') LVS.buzz(12);
}
function aqSelect(f) {
  AQ.sel = f; f.wait = 2.5; f.happy = 1.4; f.tx = f.x; f.ty = f.y;
  for (let i = 0; i < 6; i++) AQ.fx.push({ k: 'heart', x: f.x + (Math.random() - .5) * f.L * .5, y: f.y - f.L * .2, vx: (Math.random() - .5) * 20, vy: -30 - Math.random() * 30, a: 0, life: 1.4 });
  const pop = $('#aq-pop', AQ.el), sp = f.sp, e = f.e;
  if (f.shadow) {
    pop.innerHTML = `<button class="aq-px" data-aqpopx aria-label="${esc(t('close'))}">${icon('x')}</button>
      <div class="aq-p-fish shadow"><img src="${FD.thumb(sp, 260, 130)}" alt=""></div>
      <p class="aq-p-eye">${t('aq_shadow_h')}</p><h3>${esc(spName(sp))}</h3><p class="aq-p-sub">${t('aq_shadow_p')}</p>
      <div class="aq-p-act">${typeof adOpen === 'function' ? `<button class="btn btn-primary btn-sm" data-aqask="${esc(spName(sp))}">${icon('sparkle')}${t('aq_ask')}</button>` : ''}<button class="btn btn-line btn-sm" data-aqdex="${sp.id}">${icon('book')}${t('aq_dex')}</button></div>`;
  } else {
    const src = [e.src.photo && t('aq_src_photo'), e.src.live && t('aq_src_live')].filter(Boolean).map(s => `<span class="chip">${s}</span>`).join('');
    pop.innerHTML = `<button class="aq-px" data-aqpopx aria-label="${esc(t('close'))}">${icon('x')}</button>
      <div class="aq-p-fish"><img src="${FD.thumb(sp, 260, 130)}" alt=""></div>
      <p class="aq-p-eye">${t(typeof LV_TIERS !== 'undefined' && LV_TIERS[sp.r] ? LV_TIERS[sp.r] : 'aq_title')}${f.isNew ? ` · <b class="aq-p-new">${t('aq_new')}</b>` : ''}</p><h3>${esc(spName(sp))}</h3>
      <dl class="aq-p-st"><div><dt>${t('aq_best')}</dt><dd class="num">${e.best ? fmtN(e.best, 1) + '<small>cm</small>' : '—'}</dd></div>
        <div><dt>${t('aq_count')}</dt><dd class="num">${fmtN(e.n)}</dd></div>
        <div><dt>${t('aq_first')}</dt><dd class="num">${e.first ? fmtDate(e.first, { year: '2-digit', month: 'numeric', day: 'numeric' }) : '—'}</dd></div></dl>
      <p class="aq-p-src">${src}</p>
      <div class="aq-p-act"><button class="btn btn-line btn-sm" data-aqdex="${sp.id}">${icon('book')}${t('aq_dex')}</button></div>`;
  }
  pop.hidden = false; pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on');
  aqBlip(f.shadow ? 'shadow' : 'pick'); if (typeof LVS !== 'undefined') LVS.buzz(f.shadow ? 8 : [10, 40, 14]);
}
function aqUnsel() { AQ.sel = null; const p = AQ.el && $('#aq-pop', AQ.el); if (p) p.hidden = true; }
function aqFeed() {
  if (!AQ.el) return;
  const real = AQ.sw.filter(s => !s.shadow); if (!real.length) { aqBlip('tap'); return; }
  const cx = AQ.W * (.3 + Math.random() * .4), n = AQ.calm ? 6 : 12;
  for (let i = 0; i < n; i++) AQ.food.push({ x: cx + (Math.random() - .5) * AQ.W * .3, y: Math.min(150, AQ.H * .2) - 10 - Math.random() * 30, vy: 18 + Math.random() * 16, ph: Math.random() * 6, eaten: false });
  AQ.fedN = 0;
  const st = aqFeedToday(); $('#aq-streak', AQ.el).textContent = t('aq_streak', { n: st.n }); $('[data-aqfeed]', AQ.el).classList.add('done');
  aqBlip('feed'); if (typeof LVS !== 'undefined') LVS.buzz(10);
}
// small sounds (the live sea's sound switch decides)
function aqBlip(k) {
  if (typeof LVS === 'undefined') return;
  if (k === 'open') { LVS.tone(300, 620, .35, .06, 'sine'); LVS.tone(500, 900, .25, .04, 'sine', .12); }
  else if (k === 'tap') { LVS.tone(700, 260, .16, .07); LVS.noise(.1, .03, 1200); }
  else if (k === 'pick') { LVS.tone(880, 1320, .12, .08, 'triangle'); LVS.tone(1320, 1760, .16, .06, 'triangle', .08); }
  else if (k === 'shadow') LVS.tone(330, 300, .3, .06, 'sine');
  else if (k === 'feed') { for (let i = 0; i < 5; i++) LVS.tone(1600 + i * 120, 1400, .04, .03, 'triangle', i * .05); }
  else if (k === 'eat') LVS.tone(1250, 900, .06, .05, 'triangle');
  else if (k === 'new') { LVS.play('plop'); LVS.tone(988, 1319, .18, .08, 'triangle', .15); }
  else if (k === 'rare') { LVS.play('plop'); LVS.play('rare'); }
  else if (k === 'light') LVS.tone(AQ.night ? 520 : 780, AQ.night ? 390 : 1040, .14, .05, 'triangle');
}

/* --- each frame --- */
function aqStep(dt) {
  const W = AQ.W, H = AQ.H, calm = AQ.calm, live = AQ.food.filter(p => !p.eaten);
  for (const f of AQ.sw) {
    const b = aqBox(W, H, f.sp);
    if (f.drop === 1) continue; // waiting for its turn to splash in
    if (f.drop === 2) { // falling in: fast, then it swims
      f.vy = Math.min(f.vy + 900 * dt, 520); f.y += f.vy * dt;
      if (f.y >= f.ty) { f.drop = 0; f.vy = 0; f.happy = 2; AQ.rip.push({ x: f.x, y: Math.min(150, H * .2), a: 0, big: 1 }); for (let i = 0; i < 14; i++) AQ.bub.push({ x: f.x + (Math.random() - .5) * f.L, y: f.y, r: 2 + Math.random() * 4, v: 40 + Math.random() * 60, ph: Math.random() * 6 }); }
      continue;
    }
    if (f === AQ.sel) { f.vx *= .9; f.vy *= .9; f.x += f.vx * dt; f.y += f.vy * dt; f.face += ((f.face >= 0 ? 1 : -1) - f.face) * .1; continue; }
    // food: the nearest pellet pulls hungry fish (not shadows)
    let goal = null;
    if (!f.shadow && live.length) { let bd = 1e9; for (const p of live) { const d = Math.hypot(p.x - f.x, p.y - f.y); if (d < bd) { bd = d; goal = p; } } if (bd > Math.max(W, H)) goal = null; }
    if (goal) { f.tx = goal.x; f.ty = Math.max(b.y0 - 60, goal.y); f.wait = 0; if (Math.hypot(goal.x - f.x - f.face * f.L * .4, goal.y - f.y) < Math.max(14, f.L * .25)) { goal.eaten = true; AQ.fedN++; f.happy = 1.2; AQ.fx.push({ k: 'pop', x: goal.x, y: goal.y, a: 0, life: .5 }); aqBlip('eat'); if (!AQ.food.some(p => !p.eaten)) aqFedAll(); } }
    else if (f.wait > 0) f.wait -= dt;
    else if (Math.hypot(f.tx - f.x, f.ty - f.y) < 12) { f.wait = calm ? 3 + Math.random() * 4 : .4 + Math.random() * 2.4; const rr = Math.random; f.tx = b.x0 + rr() * (b.x1 - b.x0); f.ty = b.y0 + rr() * (b.y1 - b.y0); if (f.shadow) f.ty = b.y0 + (b.y1 - b.y0) * (.2 + rr() * .5); }
    const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1;
    const max = (calm ? 16 : 34 + f.L * .32) * f.sp0 * (goal ? 2.1 : 1) * (1 + f.boost * 1.8) * (f.shadow ? .55 : 1);
    const want = f.wait > 0 && !goal ? 0 : Math.min(max, d * 1.4);
    f.vx += (dx / d * want - f.vx) * Math.min(1, dt * 2.2); f.vy += (dy / d * want * .7 - f.vy) * Math.min(1, dt * 2.2);
    f.x += f.vx * dt; f.y += f.vy * dt;
    f.x = Math.max(b.x0 - 30, Math.min(b.x1 + 30, f.x)); f.y = Math.max(b.y0 - 80, Math.min(b.y1 + 10, f.y));
    if (Math.abs(f.vx) > 4) f.face += ((f.vx > 0 ? 1 : -1) - f.face) * Math.min(1, dt * 5);
    f.boost = Math.max(0, f.boost - dt); f.happy = Math.max(0, f.happy - dt);
  }
  for (const p of AQ.food) if (!p.eaten) { p.y += p.vy * dt; p.x += Math.sin(AQ.T * 2 + p.ph) * 8 * dt; if (p.y > H - Math.min(140, H * .17) - 4) { p.y = H - Math.min(140, H * .17) - 4; p.vy = 0; } }
  AQ.food = AQ.food.filter(p => !p.eaten);
  for (const x of AQ.fx) { x.a += dt / x.life; if (x.vx != null) { x.x += x.vx * dt; x.y += x.vy * dt; } }
  AQ.fx = AQ.fx.filter(x => x.a < 1);
  for (const r of AQ.rip) r.a += dt / (r.big ? 1.1 : .8);
  AQ.rip = AQ.rip.filter(r => r.a < 1);
  // bubbles from the stone in the corner
  if (!calm && Math.random() < dt * 5) AQ.bub.push({ x: W * .88 + (Math.random() - .5) * 14, y: H - Math.min(140, H * .17) + 6, r: 1.5 + Math.random() * 3.5, v: 50 + Math.random() * 50, ph: Math.random() * 6 });
  for (const b of AQ.bub) { b.y -= b.v * dt; b.x += Math.sin(AQ.T * 3 + b.ph) * 14 * dt; }
  AQ.bub = AQ.bub.filter(b => b.y > Math.min(150, H * .2) - 30).slice(-90);
}
function aqFedAll() {
  if (!AQ.el) return;
  const bn = $('#aq-new', AQ.el); bn.innerHTML = `<div class="aq-nb fed"><b>${icon('sparkle')}</b><span>${t('aq_fed')}</span></div>`;
  bn.classList.remove('on'); void bn.offsetWidth; bn.classList.add('on'); setTimeout(() => { if (AQ.el) bn.classList.remove('on'); }, 2200);
  if (typeof LVS !== 'undefined') { LVS.play('coin'); LVS.buzz([12, 60, 12]); }
}
function aqFrame(now) {
  if (!AQ.el) return;
  const dt = Math.min(.05, (now - AQ.last) / 1000); AQ.last = now; AQ.T += dt;
  aqStep(dt);
  const g = AQ.g; g.setTransform(AQ.dpr, 0, 0, AQ.dpr, 0, 0);
  aqScene(g, AQ.W, AQ.H, AQ.T, AQ.sw, { night: AQ.night, calm: AQ.calm, sel: AQ.sel, food: AQ.food, fx: AQ.fx, bub: AQ.bub, rip: AQ.rip, lv: AQ.d ? AQ.d.lv : 0 });
  AQ.raf = requestAnimationFrame(aqFrame);
}

// a fish in season I have not caught: its outline only, one dark shape (kept per kind and size)
const AQ_SHADE = new Map();
function aqShade(sp, L) {
  const Lq = Math.max(24, Math.round(L / 8) * 8), key = sp.id + ':' + Lq; let s = AQ_SHADE.get(key); if (s) return s;
  const W = Math.ceil(Lq * 1.6), H = Math.ceil(Lq * 1.2), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); FD.draw(c, sp, W / 2, H / 2, Lq, { still: true });
  c.globalCompositeOperation = 'source-in'; c.fillStyle = '#6F93C4'; c.fillRect(0, 0, W, H);
  s = { cv, ox: W / 2 * L / Lq, oy: H / 2 * L / Lq, w: W * L / Lq, h: H * L / Lq }; AQ_SHADE.set(key, s); if (AQ_SHADE.size > 40) AQ_SHADE.delete(AQ_SHADE.keys().next().value); return s;
}

/* --- drawing the tank (the screen and the picture to share use the same painter) --- */
function aqScene(g, W, H, T, sw, o) {
  const night = o.night, calm = o.calm, top = Math.min(150, H * .2), sand = H - Math.min(140, H * .17);
  // water
  const bg = g.createLinearGradient(0, 0, 0, H);
  if (night) { bg.addColorStop(0, '#0B1B3A'); bg.addColorStop(.45, '#071226'); bg.addColorStop(1, '#030710'); }
  else { bg.addColorStop(0, '#3989D2'); bg.addColorStop(.35, '#1E5FB0'); bg.addColorStop(.75, '#10306A'); bg.addColorStop(1, '#081733'); }
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // the surface line with a soft shimmer
  g.save(); g.globalAlpha = night ? .18 : .35; g.strokeStyle = '#E3F3FF'; g.lineWidth = 2; g.beginPath();
  for (let x = 0; x <= W; x += 12) { const y = top - 34 + Math.sin(x * .03 + T * 1.6) * 3 + Math.sin(x * .011 - T) * 2; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore();
  // light rays from above
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = W * (.08 + i * .18) + Math.sin(T * .25 + i * 1.7) * W * .04, w = W * (.05 + (i % 3) * .025), a = (night ? .035 : .07) * (.6 + .4 * Math.sin(T * .6 + i * 2.1));
    const gr = g.createLinearGradient(0, top - 40, 0, sand); gr.addColorStop(0, `rgba(227,243,255,${a})`); gr.addColorStop(1, 'rgba(227,243,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w * .3, top - 40); g.lineTo(x + w * .3, top - 40); g.lineTo(x + w * 1.6 + W * .05, sand); g.lineTo(x - w * .4 + W * .05, sand); g.closePath(); g.fill();
  }
  g.restore();
  // the back wall: rocks and weed silhouettes far away
  g.save(); g.fillStyle = night ? 'rgba(8,20,44,.9)' : 'rgba(10,36,82,.55)'; g.beginPath(); g.moveTo(0, sand);
  for (let x = 0; x <= W; x += W / 14) g.lineTo(x, sand - H * (.05 + .05 * Math.abs(Math.sin(x * .013 + 1.3))));
  g.lineTo(W, sand); g.closePath(); g.fill(); g.restore();
  // weed that sways
  const weed = (x, h, c, k) => { g.save(); g.strokeStyle = c; g.lineCap = 'round'; for (let j = 0; j < 4; j++) { g.lineWidth = 5 - j; g.beginPath(); g.moveTo(x + j * 7, sand + 4); const sw2 = calm ? 0 : Math.sin(T * 1.1 + x * .05 + j) * 14 * k; g.bezierCurveTo(x + j * 7 + sw2 * .3, sand - h * .35, x + j * 7 - sw2 * .5, sand - h * .7, x + j * 7 + sw2, sand - h * (.85 + j * .05)); g.stroke(); } g.restore(); };
  for (let i = 0; i < 5; i++) weed(W * (.06 + i * .21 + (i % 2) * .03), H * (.12 + (i % 3) * .05), night ? 'rgba(46,120,150,.55)' : 'rgba(78,190,170,.55)', 1);
  // the fish, far ones first
  const sel = o.sel;
  for (const f of sw) {
    if (f.drop === 1) continue;
    const bob = calm ? 0 : Math.sin(T * 1.3 + f.ph) * 3, x = f.x, y = f.y + bob;
    g.save(); g.translate(x, y);
    const tilt = Math.max(-.35, Math.min(.35, (f.vy || 0) / 160)) * Math.sign(f.face || 1);
    g.rotate(tilt);
    const fc = f.face, sx = Math.sign(fc || 1) * Math.max(.12, Math.abs(fc));
    g.scale(sx, 1);
    // farther fish are bluer and dimmer
    const a = f.shadow ? (night ? .32 : .3) + Math.sin(T * 1.2 + f.ph) * .06 : .55 + (f.z - .55) * 1.4;
    if (!f.shadow && night && f.glow) { g.shadowColor = f.sp.r >= 5 ? '#B9A7FF' : '#7CC4FF'; g.shadowBlur = 24 + Math.sin(T * 2 + f.ph) * 8; }
    if (f === sel) { g.shadowColor = '#E3F3FF'; g.shadowBlur = 26; }
    const sp = (calm ? .3 : 1) * (1 + (f.happy > 0 ? 1.6 : 0) + f.boost * 1.5);
    try {
      if (f.shadow) { const s = aqShade(f.sp, f.L); g.globalAlpha *= a; g.drawImage(s.cv, -s.ox, -s.oy, s.w, s.h); }
      else FD.draw(g, f.sp, 0, 0, f.L, { t: calm ? 0 : T * sp * .55 + f.ph, still: calm, alpha: Math.min(1, a) });
    } catch (e) { }
    g.restore();
    if (f.shadow) { g.save(); g.font = `700 ${Math.max(14, f.L * .22)}px "Chakra Petch", sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgba(227,243,255,.55)'; g.fillText('?', x, y + 6); g.restore(); }
    if (f.isNew && f.drop === 0) { g.save(); g.font = '700 11px "Chakra Petch", sans-serif'; const tw = g.measureText('NEW').width + 12; g.fillStyle = '#7CC4FF'; g.beginPath(); g.roundRect ? g.roundRect(x - tw / 2, y - f.L * .38 - 18, tw, 16, 8) : g.rect(x - tw / 2, y - f.L * .38 - 18, tw, 16); g.fill(); g.fillStyle = '#04101F'; g.textAlign = 'center'; g.fillText('NEW', x, y - f.L * .38 - 6); g.restore(); }
    if (f === sel) { g.save(); g.strokeStyle = 'rgba(227,243,255,.7)'; g.setLineDash([5, 6]); g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, f.L * .62, Math.max(20, f.L * .32), 0, 0, 6.283); g.stroke(); g.restore(); }
  }
  // the sand
  const sd = g.createLinearGradient(0, sand - 10, 0, H); sd.addColorStop(0, night ? '#1A2740' : '#C9D3E0'); sd.addColorStop(.25, night ? '#111B2D' : '#8E9BB0'); sd.addColorStop(1, night ? '#050A13' : '#3B485D');
  g.fillStyle = sd; g.beginPath(); g.moveTo(0, H); g.lineTo(0, sand + 6);
  for (let x = 0; x <= W; x += 20) g.lineTo(x, sand + Math.sin(x * .02) * 5 + Math.sin(x * .007 + 2) * 6); g.lineTo(W, H); g.closePath(); g.fill();
  // pebbles and the bubble stone
  const pr = FD.seeded(77); g.save(); for (let i = 0; i < 40; i++) { const x = pr() * W, y = sand + 12 + pr() * (H - sand - 12); g.fillStyle = night ? `rgba(124,196,255,${.05 + pr() * .08})` : `rgba(255,255,255,${.1 + pr() * .2})`; g.beginPath(); g.ellipse(x, y, 2 + pr() * 6, 1.5 + pr() * 3, 0, 0, 6.283); g.fill(); } g.restore();
  g.fillStyle = night ? '#15294B' : '#627087'; g.beginPath(); g.ellipse(W * .88, sand + 8, 22, 10, 0, 0, 6.283); g.fill();
  // food
  for (const p of o.food || []) { g.fillStyle = '#E3F3FF'; g.beginPath(); g.arc(p.x, p.y, 3.2, 0, 6.283); g.fill(); g.fillStyle = 'rgba(124,196,255,.5)'; g.beginPath(); g.arc(p.x, p.y, 6, 0, 6.283); g.fill(); }
  // bubbles
  g.save(); g.strokeStyle = 'rgba(227,243,255,.65)'; g.lineWidth = 1.2; for (const b of o.bub || []) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.stroke(); } g.restore();
  // ripples
  for (const r of o.rip || []) { g.save(); g.strokeStyle = `rgba(227,243,255,${(1 - r.a) * .7})`; g.lineWidth = 2; g.beginPath(); g.ellipse(r.x, r.y, 10 + r.a * (r.big ? 120 : 70), 4 + r.a * (r.big ? 30 : 26), 0, 0, 6.283); g.stroke(); g.restore(); }
  // hearts and pops
  for (const x of o.fx || []) {
    g.save(); g.globalAlpha = 1 - x.a;
    if (x.k === 'heart') { g.fillStyle = '#E3F3FF'; g.translate(x.x, x.y); g.scale(.8 + x.a * .5, .8 + x.a * .5); g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(-8, -3, -4, -9, 0, -4); g.bezierCurveTo(4, -9, 8, -3, 0, 4); g.fill(); }
    else { g.strokeStyle = '#7CC4FF'; g.lineWidth = 2; g.beginPath(); g.arc(x.x, x.y, 4 + x.a * 16, 0, 6.283); g.stroke(); }
    g.restore();
  }
  // night: plankton sparkles
  if (night && !calm) { g.save(); g.globalCompositeOperation = 'lighter'; const r2 = FD.seeded(5); for (let i = 0; i < 50; i++) { const x = (r2() * W + T * 6 * (r2() + .2)) % W, y = top + r2() * (sand - top), a = .15 + .35 * Math.max(0, Math.sin(T * (1 + r2() * 2) + i)); g.fillStyle = `rgba(124,196,255,${a})`; g.beginPath(); g.arc(x, y, 1.2, 0, 6.283); g.fill(); } g.restore(); }
  // the glass: a faint frame and a vignette
  const vg = g.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .3, W / 2, H * .45, Math.max(W, H) * .8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, night ? 'rgba(0,0,0,.55)' : 'rgba(4,10,20,.35)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

/* --- the picture to share (1080×1350): the tank with every kind once, the level and the counts; no places --- */
async function aqBlob(d, tank) {
  const W = 1080, H = 1350, P = 72;
  const SANS = '"IBM Plex Sans KR", "IBM Plex Sans JP", "Noto Sans SC", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif', DISP = '"Chakra Petch", ' + SANS;
  try { await Promise.race([document.fonts.load(`italic 700 120px ${DISP}`, '0123456789'), new Promise(r => setTimeout(r, 2000))]); } catch (e) { }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const list = (tank && d.tanks[tank] && d.tanks[tank].length ? d.tanks[tank] : d.all).slice(0, 18), rnd = FD.seeded(FD.hashStr('aq' + list.length + d.fish));
  // the fish laid out in loose rows so none hides another
  const sw = [], rows = Math.max(1, Math.ceil(list.length / 3)), y0 = 420, y1 = 1120;
  list.forEach((e, i) => {
    const f = aqSwimmer(e, i, W, H, rnd), row = Math.floor(i / 3), col = i % 3, inRow = Math.min(3, list.length - row * 3);
    f.L = Math.min(aqLen(e.sp, e.best, W, H) * 2.1, W / (inRow + .3) * .92, (y1 - y0) / rows * 1.5);
    if (AQ_BOTTOM[e.sp.sh] && row === rows - 1) f.L *= .9;
    f.x = W * ((col + .5) / inRow) + (rnd() - .5) * 60; f.y = y0 + (y1 - y0) * ((row + .5) / rows) + (rnd() - .5) * 30; f.face = rnd() < .5 ? -1 : 1; f.z = 1; f.vy = 0; f.isNew = false;
    sw.push(f);
  });
  aqScene(g, W, H, 2.3, sw, { night: AQ.night, calm: true, food: [], fx: [], bub: [], rip: [] });
  // a few still bubbles
  g.strokeStyle = 'rgba(227,243,255,.6)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { g.beginPath(); g.arc(W * .88 + (rnd() - .5) * 40, 1180 - i * 46, 3 + rnd() * 6, 0, 6.283); g.stroke(); }
  // the words on top, over a dark band
  const top = g.createLinearGradient(0, 0, 0, 380); top.addColorStop(0, 'rgba(5,10,19,.85)'); top.addColorStop(1, 'rgba(5,10,19,0)'); g.fillStyle = top; g.fillRect(0, 0, W, 380);
  g.textAlign = 'left'; g.fillStyle = '#7CC4FF'; g.font = `700 40px ${DISP}`; g.fillText('MY AQUARIUM', P, 118);
  g.fillStyle = '#FFFFFF'; g.font = `800 64px ${SANS}`; g.fillText(fitText(g, t('aq_lv' + d.lv), W - P * 2), P, 196);
  g.fillStyle = '#BFE4FF'; g.font = `500 36px ${SANS}`; g.fillText(fitText(g, (S.me && S.me.nick) || '', W - P * 2), P, 250);
  // the numbers at the bottom
  const bot = g.createLinearGradient(0, H - 300, 0, H); bot.addColorStop(0, 'rgba(5,10,19,0)'); bot.addColorStop(.45, 'rgba(5,10,19,.8)'); bot.addColorStop(1, 'rgba(5,10,19,.95)'); g.fillStyle = bot; g.fillRect(0, H - 300, W, 300);
  const cells = [[fmtN(d.kinds), t('aq_kinds_l')], [fmtN(d.fish), t('aq_fish_l')], [d.rare ? spName(d.rare.sp) : '—', t('aq_rare')]], cw = (W - P * 2) / 3;
  g.textAlign = 'center';
  cells.forEach(([v, u], i) => { const x = P + cw * i + cw / 2; g.fillStyle = '#7CC4FF'; g.font = i < 2 ? `italic 700 84px ${DISP}` : `800 44px ${SANS}`; g.fillText(fitText(g, v, cw - 16), x, H - 150); g.fillStyle = '#E3F3FF'; g.font = `600 30px ${SANS}`; g.fillText(fitText(g, u, cw - 16), x, H - 104); });
  g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(P, H - 76, W - P * 2, 2);
  g.fillStyle = '#FFFFFF'; g.font = `800 34px ${SANS}`; g.fillText(`${APP_NAME[0]} ${APP_NAME[1]}`, P, H - 30);
  g.textAlign = 'right'; g.fillStyle = '#8E9BB0'; g.font = `500 26px ${SANS}`; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - P, H - 30);
  return new Promise(res => cv.toBlob(b => res(b), 'image/jpeg', .9));
}
async function aqShare(btn) {
  if (!AQ.d || btn.disabled) return; btn.disabled = true;
  try { const b = await aqBlob(AQ.d, AQ.tank); await shareImage(b, 'zzirit-aquarium.jpg', t('aq_share_text', { n: AQ.d.kinds, m: AQ.d.fish }), { title: 'aq_share_h', sub: 'aq_share_sub' }); }
  catch (e) { console.warn(e); toast(t('share_fail'), 'warn'); }
  finally { btn.disabled = false; }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-aqopen]'); if (b) { e.preventDefault(); aqOpen(b.dataset.aqopen || null); } });
