/* ===== 찌릿 물고기 퀴즈 (the daily fish quiz): ten quick questions a day, the same ten for everyone that day.
   Most show only a fish's shadow: pick its name from four (the wrong ones are its look-alikes, so it is real practice for
   telling fish apart at the water). Some show the fish in colour next to a twin, one asks whether it stings or is poisonous,
   one asks the Korean keep size, and the last is a rare "boss" fish worth double. Ten seconds each; the faster, the more
   points, and right answers in a row build a combo. At the end: a grade, the fish I missed (tap one for the fish guide),
   a picture to share and a challenge link — a friend who opens it plays the very same ten and sees who won.
   Everything runs on this device; the link carries only the day, the score and the nickname. ===== */
const QZ = { el: null, cv: null, g: null, raf: 0, W: 0, H: 0, dpr: 1, T: 0, last: 0, key: null, hide: null, calm: false,
  run: null, ch: null, view: 'intro', fx: [], shade: new Map(), busy: false };
const QZ_N = 10, QZ_SEC = 10, QZ_EPOCH = Date.parse('2026-12-06T00:00:00+09:00');
const QZ_KINDS = ['sil', 'sil', 'pic', 'sil', 'tox', 'sil', 'pic', 'legal', 'sil', 'boss'];
const QZ_GRADES = [[10, 5], [8, 4], [6, 3], [4, 2], [0, 1]];
const qzToday = (ms = nowMs()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const qzNo = day => Math.max(1, Math.round((Date.parse(day + 'T00:00:00+09:00') - QZ_EPOCH) / 864e5) + 1);
const qzGrade = c => QZ_GRADES.find(g => c >= g[0])[1];
const qzCalm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
let QZ_POOL = null;
// the fish of Korean waters (sea and fresh): the same list on every device, so the same day gives the same quiz
function qzPool() { return QZ_POOL || (QZ_POOL = SP.filter(sp => ['KW', 'KS', 'KE', 'KJ', 'KF'].some(r => sp.ab[r]))); }

/* --- the ten questions of a day (or of a practice round): all from one seed --- */
function qzMake(seed) {
  const R = FD.seeded(FD.hashStr('qz:' + seed)), pool = qzPool(), used = new Set();
  const pick = list => list[Math.floor(R() * list.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const take = f => { const c = pool.filter(sp => !used.has(sp.id) && f(sp)); const sp = c.length ? pick(c) : pick(pool.filter(s => !used.has(s.id))); used.add(sp.id); return sp; };
  // three wrong names: its look-alikes first, then fish of the same build, then any
  const wrong = sp => {
    const out = [], add = s => { if (s && s.id !== sp.id && !out.includes(s.id) && out.length < 3) out.push(s.id); };
    shuffle((sp.lk || []).map(id => SPI[id]).filter(Boolean)).forEach(add);
    for (const s of shuffle(SP.filter(s => s.id !== sp.id && (s.lk || []).includes(sp.id)))) add(s);
    for (const s of shuffle(pool.filter(s => s.sh === sp.sh))) add(s);
    for (const s of shuffle(pool.slice())) add(s);
    return out;
  };
  return QZ_KINDS.map(k => {
    if (k === 'tox') {
      const bad = R() < .5, sp = take(s => (bad ? s.tox > 0 : !s.tox) && s.r <= 4);
      return { k, id: sp.id, ch: ['yes', 'no'], a: sp.tox > 0 ? 0 : 1 };
    }
    if (k === 'legal') {
      const sp = take(s => s.lg && s.lg.min >= 10);
      const m = sp.lg.min, alt = shuffle([m - 10, m - 5, m + 5, m + 10, m + 15].filter(v => v >= 5)).slice(0, 3);
      const ch = shuffle([m, ...alt]);
      return { k, id: sp.id, ch: ch.map(String), a: ch.indexOf(m) };
    }
    const sp = take(k === 'boss' ? s => s.r >= 4 : k === 'pic' ? s => (s.lk || []).some(id => SPI[id]) && s.r <= 4 : s => s.r <= 4);
    const ch = shuffle([sp.id, ...wrong(sp)]);
    return { k, id: sp.id, ch, a: ch.indexOf(sp.id) };
  });
}

/* --- on this device: today's result, the daily streak --- */
function qzRec() { const v = lsGet('qzRec', null); return v && typeof v === 'object' && v.day ? v : null; }
function qzRecToday() { const r = qzRec(); return r && r.day === qzToday() ? r : null; }
function qzStreak() {
  const v = lsGet('qzStreak', null); if (!v || !v.day) return 0;
  return v.day === qzToday() || v.day === qzToday(nowMs() - 864e5) ? v.n : 0;
}
function qzSave(run) {
  const day = qzToday(), rec = { day, s: run.score, c: run.right, m: run.marks.join('') };
  lsSet('qzRec', rec);
  const v = lsGet('qzStreak', null), y = qzToday(nowMs() - 864e5);
  if (!v || v.day !== day) lsSet('qzStreak', { day, n: v && v.day === y ? v.n + 1 : 1 });
  const best = lsGet('qzBest', 0); if (run.score > best) lsSet('qzBest', run.score);
}

/* --- the challenge link: #quiz=YYYYMMDD-score-right-nick --- */
function qzCode(day, s, c, nick) {
  let n = ''; try { n = encodeURIComponent(String(nick || '').slice(0, 16)); } catch (e) { }
  return day.replace(/-/g, '') + '-' + s + '-' + c + (n ? '-' + n : '');
}
function qzParse(code) {
  const m = /^(\d{8})-(\d{1,5})-(\d{1,2})(?:-(.+))?$/.exec(String(code || '').trim()); if (!m) return null;
  const day = m[1].slice(0, 4) + '-' + m[1].slice(4, 6) + '-' + m[1].slice(6), s = +m[2], c = +m[3];
  if (isNaN(Date.parse(day)) || c > QZ_N || s > 99999 || day < '2026-12-01' || day > qzToday(nowMs() + 864e5)) return null;
  let n = ''; try { n = decodeURIComponent(m[4] || ''); } catch (e) { }
  return { day, s, c, n: n.replace(/[<>&"'\n\r\u0000-\u001f]/g, '').slice(0, 16) };
}
const qzLink = code => SITE_URL + '#quiz=' + code;

/* --- the home card: today's first shadow, the streak, today's result --- */
function qzCardHTML() {
  const day = qzToday(), q = qzMake(day)[0], sp = SPI[q.id], rec = qzRecToday(), st = qzStreak();
  return `<section class="qz-card" aria-label="${esc(t('qz_title'))}">
    <div class="qz-c-txt"><p class="qz-c-eye">${icon('target')}${t('qz_eye')} <b class="num">#${qzNo(day)}</b></p>
      <h2>${rec ? t('qz_card_done', { c: rec.c, n: QZ_N }) : t('qz_card_h')}</h2>
      <p class="qz-c-sub">${rec ? t('qz_card_done_p', { s: fmtN(rec.s), g: t('qz_g' + qzGrade(rec.c)) }) : t('qz_card_p')}</p>
      <div class="qz-c-row">${st ? `<span class="qz-c-st">${icon('flame')}${t('qz_streak', { n: st })}</span>` : ''}${rec ? `<span class="qz-c-dots" aria-hidden="true">${[...rec.m].map(x => `<i class="${x === '1' ? 'y' : 'n'}"></i>`).join('')}</span>` : ''}</div>
      <button class="btn btn-light" data-qzopen>${icon(rec ? 'swords' : 'play')}${t(rec ? 'qz_card_again' : 'qz_card_go')}</button></div>
    <div class="qz-c-art" aria-hidden="true"><span class="qz-c-ring"></span><span class="qz-c-ring r2"></span>${sp ? `<img class="${rec ? '' : 'sil'}" src="${FD.thumb(sp, 220, 120)}" alt="">` : ''}<b class="qz-c-q">${rec ? '' : '?'}</b></div>
  </section>`;
}

/* --- open, close --- */
function qzOpen(opt = {}) {
  if (QZ.el) { if (opt.ch) { QZ.ch = opt.ch; qzIntro(); } return; }
  QZ.ch = opt.ch || null; QZ.run = null; QZ.calm = qzCalm(); QZ.fx = [];
  const el = document.createElement('div'); el.className = 'qz'; el.id = 'qz';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('qz_title'));
  el.innerHTML = `<canvas class="qz-cv" id="qz-cv" aria-hidden="true"></canvas>
    <header class="qz-top"><div class="qz-hud" id="qz-hud"></div><button class="qz-ib qz-x" data-qzclose aria-label="${esc(t('close'))}">${icon('x')}</button></header>
    <div class="qz-timer" id="qz-timer" aria-hidden="true"><i></i></div>
    <div class="qz-combo" id="qz-combo" aria-live="polite"></div>
    <main class="qz-panel" id="qz-panel"></main>`;
  document.body.appendChild(el); document.body.classList.add('has-modal'); QZ.el = el;
  QZ.cv = $('#qz-cv', el); QZ.g = QZ.cv.getContext('2d');
  el.addEventListener('click', qzClick);
  QZ.key = e => {
    if (!QZ.el || $('.modal-wrap.in')) return;
    if (e.key === 'Escape') { e.preventDefault(); qzClose(); return; }
    if (QZ.view === 'q' && /^[1-4]$/.test(e.key)) { const b = $$('.qz-ch button', QZ.el)[+e.key - 1]; if (b) { e.preventDefault(); b.click(); } }
    else if (QZ.view === 'q' && QZ.run && QZ.run.q[QZ.run.i].ch.length === 2 && /^[yYoOnNxX]$/.test(e.key)) { const b = $$('.qz-ch button', QZ.el)[/[yYoO]/.test(e.key) ? 0 : 1]; if (b) b.click(); }
  };
  document.addEventListener('keydown', QZ.key);
  QZ.hide = () => { if (!QZ.el) return; if (document.hidden) { cancelAnimationFrame(QZ.raf); QZ.raf = 0; } else if (!QZ.raf) { QZ.last = performance.now(); QZ.raf = requestAnimationFrame(qzFrame); } };
  document.addEventListener('visibilitychange', QZ.hide);
  addEventListener('resize', qzSize);
  qzSize(); qzIntro();
  QZ.last = performance.now(); QZ.raf = requestAnimationFrame(qzFrame);
}
function qzClose() {
  if (!QZ.el) return;
  cancelAnimationFrame(QZ.raf); QZ.raf = 0;
  document.removeEventListener('keydown', QZ.key); document.removeEventListener('visibilitychange', QZ.hide); removeEventListener('resize', qzSize);
  QZ.el.remove(); QZ.el = null; QZ.run = null; QZ.ch = null;
  if (!$('.modal-wrap.in')) document.body.classList.remove('has-modal');
  if (viewOf(S.route) === 'home') rerenderSoon();
}
function qzSize() {
  if (!QZ.el) return;
  QZ.dpr = Math.min(2, window.devicePixelRatio || 1); QZ.W = innerWidth; QZ.H = innerHeight;
  QZ.cv.width = Math.round(QZ.W * QZ.dpr); QZ.cv.height = Math.round(QZ.H * QZ.dpr);
}
function qzClick(e) {
  const tg = e.target;
  if (tg.closest('[data-qzclose]')) { qzClose(); return; }
  if (tg.closest('[data-qzgo]')) { qzStart(tg.closest('[data-qzgo]').dataset.qzgo); return; }
  const c = tg.closest('[data-qzch]'); if (c && !c.disabled) { qzAnswer(+c.dataset.qzch); return; }
  if (tg.closest('[data-qzsend]')) { qzSend(tg.closest('[data-qzsend]')); return; }
  if (tg.closest('[data-qzpic]')) { qzSharePic(tg.closest('[data-qzpic]')); return; }
  if (tg.closest('[data-qzintro]')) { qzIntro(); return; }
  const sp = tg.closest('[data-qzsp]'); if (sp) { openSpecies(sp.dataset.qzsp); return; }
}

/* --- the screens --- */
function qzHud(html) { const h = QZ.el && $('#qz-hud', QZ.el); if (h) h.innerHTML = html || ''; }
function qzIntro() {
  QZ.view = 'intro'; QZ.run = null; qzTimer(null);
  const day = qzToday(), rec = qzRecToday(), st = qzStreak(), ch = QZ.ch, chDay = ch && ch.day;
  const chOld = ch && chDay !== day, chMine = ch && !chOld && rec;
  QZ.stage = { sp: SPI[qzMake(chDay || day)[0].id], sil: true, rev: 0 };
  qzHud(`<p class="qz-eye">${icon('target')}${t('qz_eye')}</p>`);
  $('#qz-panel', QZ.el).innerHTML = `<div class="qz-intro">
    ${ch ? `<div class="qz-chb">${icon('swords')}<div><b>${t('qz_ch_from', { n: esc(ch.n || t('qz_friend')) })}</b><span>${t('qz_ch_score', { s: fmtN(ch.s), c: ch.c, n: QZ_N })}${chOld ? ' · ' + esc(qzDayName(chDay)) : ''}</span></div></div>` : ''}
    <h1>${t('qz_title')} <span class="num">#${qzNo(chDay || day)}</span></h1>
    <p class="qz-lede">${t('qz_lede', { n: QZ_N, s: QZ_SEC })}</p>
    <ul class="qz-rules"><li>${icon('eye')}<span>${t('qz_r1')}</span></li><li>${icon('bolt')}<span>${t('qz_r2')}</span></li><li>${icon('swords')}<span>${t('qz_r3')}</span></li></ul>
    ${rec && !ch ? `<p class="qz-done">${icon('check')}${t('qz_done_today', { c: rec.c, n: QZ_N, s: fmtN(rec.s) })}</p>` : ''}
    ${st ? `<p class="qz-st">${icon('flame')}${t('qz_streak', { n: st })}</p>` : ''}
    <div class="qz-acts">${ch && !chMine ? `<button class="btn btn-primary btn-lg" data-qzgo="${chOld ? 'ch:' + chDay : 'day'}">${icon('swords')}${t('qz_take')}</button>`
      : !rec ? `<button class="btn btn-primary btn-lg" data-qzgo="day">${icon('play')}${t('qz_start')}</button>`
      : `<button class="btn btn-primary btn-lg" data-qzgo="p">${icon('refresh')}${t('qz_practice')}</button>`}
      ${chMine ? `<p class="qz-cmp-old">${qzVs(rec.s, rec.c, ch)}</p>` : ''}</div>
    <p class="qz-priv">${icon('lock')}<span>${t('qz_priv')}</span></p>
  </div>`;
  setTimeout(() => { const b = QZ.el && $('.qz-acts .btn', QZ.el); if (b) b.focus({ preventScroll: true }); }, 60);
}
function qzDayName(day) { try { return new Date(day + 'T12:00:00+09:00').toLocaleDateString(locale(), { month: 'short', day: 'numeric', timeZone: 'Asia/Seoul' }); } catch (e) { return day.slice(5); } }
function qzVs(s, c, ch) {
  const r = s > ch.s ? 'win' : s < ch.s ? 'lose' : 'draw';
  return `<span class="qz-vs ${r}">${icon(r === 'win' ? 'trophy' : r === 'lose' ? 'swords' : 'users')}${t('qz_vs_' + r, { n: esc(ch.n || t('qz_friend')), d: fmtN(Math.abs(s - ch.s)) })}</span>`;
}

// mode: 'day' (today's, kept), 'ch:YYYY-MM-DD' (that day's for a challenge, not kept), 'p' (a practice round)
function qzStart(mode) {
  const today = qzToday(), rec = qzRecToday();
  let seed = today, kind = 'day';
  if (mode && mode.startsWith('ch:')) { seed = mode.slice(3); kind = seed === today && !rec ? 'day' : 'old'; }
  else if (mode === 'p' || (mode === 'day' && rec)) { seed = 'p' + nowMs().toString(36) + Math.random().toString(36).slice(2, 6); kind = 'p'; }
  QZ.run = { seed, kind, q: qzMake(seed), i: -1, score: 0, right: 0, combo: 0, best: 0, marks: [], miss: [], t0: 0, lock: false };
  LVS.play('cast'); LVS.buzz(10);
  qzNext();
}
function qzNext() {
  const r = QZ.run; if (!r) return;
  r.i++; r.lock = false;
  if (r.i >= QZ_N) { qzEnd(); return; }
  QZ.view = 'q';
  const q = r.q[r.i], sp = SPI[q.id], boss = q.k === 'boss';
  QZ.stage = { sp, sil: q.k === 'sil' || boss, rev: 0, boss, born: QZ.T, shake: 0, bad: false };
  const ask = q.k === 'tox' ? t('qz_q_tox', { n: esc(spName(sp)) }) : q.k === 'legal' ? t('qz_q_legal', { n: esc(spName(sp)) }) : q.k === 'pic' ? t('qz_q_pic') : boss ? t('qz_q_boss') : t('qz_q_sil');
  const lab = (c, i) => q.k === 'tox' ? t(c === 'yes' ? 'qz_yes' : 'qz_no') : q.k === 'legal' ? `${c}cm` : esc(nameOf(c));
  qzHud(`<p class="qz-n"><b class="num">${r.i + 1}</b>/${QZ_N}${boss ? ` <span class="qz-boss">${icon('star')}${t('qz_boss')} ×2</span>` : ''}</p><p class="qz-sc"><b class="num" id="qz-score">${fmtN(r.score)}</b><span>${t('qz_pts')}</span></p>`);
  $('#qz-panel', QZ.el).innerHTML = `<div class="qz-q">
    <p class="qz-ask">${ask}</p>
    <div class="qz-ch${q.ch.length === 2 ? ' two' : ''}" role="group" aria-label="${esc(t('qz_pick'))}">${q.ch.map((c, i) => `<button type="button" data-qzch="${i}"><kbd>${q.ch.length === 2 ? (i ? 'N' : 'Y') : i + 1}</kbd><span>${lab(c, i)}</span></button>`).join('')}</div>
    <p class="qz-tip" id="qz-tip" hidden></p>
  </div>`;
  r.t0 = performance.now(); qzTimer(r.t0);
  qzFx('ring', QZ.W / 2, qzFishY(), 0);
}
function qzAnswer(pick) {
  const r = QZ.run; if (!r || r.lock || QZ.view !== 'q') return;
  r.lock = true; qzTimer(null);
  const q = r.q[r.i], sp = SPI[q.id], left = Math.max(0, QZ_SEC - (performance.now() - r.t0) / 1000), good = pick === q.a;
  const btns = $$('.qz-ch button', QZ.el); btns.forEach((b, i) => { b.disabled = true; if (i === q.a) b.classList.add('ok'); else if (i === pick) b.classList.add('bad'); });
  QZ.stage.rev = .001; QZ.stage.revAt = QZ.T;
  let gain = 0;
  if (good) {
    r.combo++; r.right++; r.best = Math.max(r.best, r.combo);
    gain = Math.round((100 + left / QZ_SEC * 100) * (1 + .1 * Math.min(5, r.combo - 1)) * (q.k === 'boss' ? 2 : 1));
    r.score += gain; r.marks.push(1);
    LVS.play(r.combo >= 3 || q.k === 'boss' ? 'rare' : 'land'); LVS.buzz(r.combo >= 3 ? [30, 40, 30, 40, 60] : [30, 30, 30]);
    for (let i = 0; i < (QZ.calm ? 0 : 14); i++) qzFx('spark', QZ.W / 2, qzFishY(), i);
    qzFx('gain', QZ.W / 2, qzFishY() - 60, 0, '+' + fmtN(gain));
  } else {
    r.combo = 0; r.marks.push(0); r.miss.push(q.id);
    QZ.stage.shake = 1; QZ.stage.bad = true;
    LVS.play('miss'); LVS.buzz([80]);
  }
  qzCount($('#qz-score', QZ.el), r.score - gain, r.score);
  const cb = $('#qz-combo', QZ.el);
  if (good && r.combo >= 2) { cb.innerHTML = `<b class="num">×${r.combo}</b><span>${t('qz_combo')}</span>`; cb.classList.remove('on'); void cb.offsetWidth; cb.classList.add('on'); }
  else cb.classList.remove('on');
  // the answer, and one line that teaches something
  const tip = $('#qz-tip', QZ.el);
  const head = pick < 0 ? t('qz_timeout') : good ? t(r.combo >= 3 ? 'qz_great' : 'qz_right') : t('qz_wrong');
  const learn = q.k === 'tox' ? (sp.tox ? `${t('tox_' + ['', 'poison', 'sting', 'cig', 'caution'][sp.tox])} — ${t('toxd_' + sp.tox)}` : t('qz_tox_none')) :
    q.k === 'legal' ? t('qz_legal_is', { n: esc(spName(sp)), m: sp.lg.min }) : esc(dict(sp.idt) || '');
  tip.innerHTML = `<b class="${good ? 'y' : 'n'}">${icon(good ? 'check' : 'x')}${head}</b> <span class="qz-name">${esc(spName(sp))}</span><span class="qz-learn">${learn}</span>`;
  tip.hidden = false;
  setTimeout(qzNext, QZ.calm ? 1500 : good ? 1900 : 2900);
}
function qzEnd() {
  const r = QZ.run; QZ.view = 'end'; qzTimer(null);
  const ch = QZ.ch, g = qzGrade(r.right), kept = r.kind === 'day';
  if (kept) qzSave(r);
  QZ.stage = null;
  qzHud(`<p class="qz-eye">${icon('target')}${t('qz_eye')}</p>`);
  const cb = $('#qz-combo', QZ.el); cb.classList.remove('on');
  const vs = ch && r.seed === ch.day;
  $('#qz-panel', QZ.el).innerHTML = `<div class="qz-end g${g}">
    <p class="qz-grade-eye">${r.kind === 'p' ? t('qz_practice_l') : t('qz_title') + ' #' + qzNo(r.seed)}</p>
    <div class="qz-medal" aria-hidden="true">${icon(g >= 4 ? 'trophy' : g >= 3 ? 'medal' : 'fish')}</div>
    <h1 class="qz-grade">${t('qz_g' + g)}</h1>
    <p class="qz-big"><b class="num" id="qz-final">0</b><span>${t('qz_pts')}</span></p>
    <div class="qz-dots" aria-label="${esc(t('qz_right_of', { c: r.right, n: QZ_N }))}">${r.marks.map(x => `<i class="${x ? 'y' : 'n'}"></i>`).join('')}</div>
    <p class="qz-sub">${t('qz_right_of', { c: r.right, n: QZ_N })}${r.best >= 2 ? ' · ' + t('qz_best_combo', { n: r.best }) : ''}</p>
    ${vs ? `<p class="qz-cmp">${qzVs(r.score, r.right, ch)}</p>` : ''}
    ${r.miss.length ? `<div class="qz-miss"><p>${t('qz_miss_h')}</p><div>${[...new Set(r.miss)].map(id => `<button type="button" data-qzsp="${id}"><img src="${FD.thumb(SPI[id], 120, 70)}" alt=""><span>${esc(nameOf(id))}</span></button>`).join('')}</div></div>` : `<p class="qz-perfect">${icon('sparkle')}${t('qz_perfect')}</p>`}
    <div class="qz-acts">
      ${r.kind !== 'p' ? `<button class="btn btn-primary btn-lg" data-qzsend>${icon('swords')}${t('qz_send')}</button>` : ''}
      <button class="btn btn-light" data-qzpic>${icon('share')}${t('qz_pic')}</button>
      <button class="btn btn-line" data-qzgo="p">${icon('refresh')}${t('qz_practice')}</button>
    </div>
    ${kept ? `<p class="qz-st">${icon('flame')}${t('qz_streak', { n: qzStreak() })} · ${t('qz_tomorrow')}</p>` : r.kind === 'p' ? `<p class="qz-st muted">${t('qz_practice_note')}</p>` : ''}
  </div>`;
  qzCount($('#qz-final', QZ.el), 0, r.score, 1200);
  const won = vs && r.score > ch.s;
  LVS.play(g >= 4 || won ? 'rare' : 'land'); LVS.buzz(g >= 4 || won ? [60, 40, 60, 40, 200] : [40, 30, 40]);
  if ((g >= 4 || won) && !QZ.calm) {
    const box = document.createElement('div'); box.className = 'dl-confetti qz-conf'; box.setAttribute('aria-hidden', 'true');
    const cols = ['#7CC4FF', '#E3F3FF', '#B9A7FF', '#FF6FB5', '#3989D2', '#FFFFFF'];
    box.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * .9).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${cols[i % cols.length]};--s:${(1.6 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
    QZ.el.appendChild(box); setTimeout(() => box.remove(), 4200);
  }
  setTimeout(() => { const b = QZ.el && $('.qz-acts .btn', QZ.el); if (b) b.focus({ preventScroll: true }); }, 80);
}
function qzCount(el, a, b, ms = 450) {
  if (!el) return; if (QZ.calm || a === b) { el.textContent = fmtN(b); return; }
  const t0 = performance.now(); const step = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtN(Math.round(a + (b - a) * e)); if (k < 1 && el.isConnected) requestAnimationFrame(step); }; requestAnimationFrame(step);
}

/* --- the clock: a bar that drains in ten seconds; the last three tick --- */
function qzTimer(t0) {
  const el = QZ.el && $('#qz-timer', QZ.el); if (!el) return;
  QZ.tick = -1;
  if (t0 == null) { el.classList.remove('on', 'low'); return; }
  el.classList.add('on'); el.classList.remove('low');
}
function qzTimeStep() {
  const r = QZ.run; if (!r || QZ.view !== 'q' || r.lock) return;
  const left = QZ_SEC - (performance.now() - r.t0) / 1000, el = $('#qz-timer', QZ.el);
  if (el) { el.firstElementChild.style.transform = `scaleX(${Math.max(0, left / QZ_SEC)})`; el.classList.toggle('low', left <= 3); }
  const s = Math.ceil(left); if (s <= 3 && s > 0 && s !== QZ.tick) { QZ.tick = s; LVS.play('nib'); LVS.buzz(6); }
  if (left <= 0) qzAnswer(-1);
}

/* --- the stage: deep water, a sonar sweep, the fish (a shadow until answered) --- */
const qzFishY = () => QZ.H * (QZ.W < 700 ? .3 : .33);
function qzFx(k, x, y, i, txt) { QZ.fx.push({ k, x, y, a: 0, i, txt, vx: (Math.cos(i * 2.4) * (60 + (i % 4) * 40)), vy: (Math.sin(i * 2.4) * (60 + (i % 3) * 40)) - 40 }); }
function qzShade(sp, L) {
  const Lq = Math.max(40, Math.round(L / 10) * 10), key = sp.id + ':' + Lq; let s = QZ.shade.get(key); if (s) return s;
  const W = Math.ceil(Lq * 1.6), H = Math.ceil(Lq * 1.2), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); FD.draw(c, sp, W / 2, H / 2, Lq, { still: true });
  c.globalCompositeOperation = 'source-in'; c.fillStyle = '#020814'; c.fillRect(0, 0, W, H);
  s = { cv, ox: W / 2 * L / Lq, oy: H / 2 * L / Lq, w: W * L / Lq, h: H * L / Lq }; QZ.shade.set(key, s); if (QZ.shade.size > 30) QZ.shade.delete(QZ.shade.keys().next().value); return s;
}
function qzFrame(now) {
  if (!QZ.el) return;
  const dt = Math.min(.05, (now - QZ.last) / 1000); QZ.last = now; QZ.T += dt;
  qzTimeStep();
  const g = QZ.g, W = QZ.W, H = QZ.H, T = QZ.T; g.setTransform(QZ.dpr, 0, 0, QZ.dpr, 0, 0);
  // water
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0E2A5C'); bg.addColorStop(.5, '#081733'); bg.addColorStop(1, '#040B19');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = qzFishY(), st = QZ.stage;
  // the spotlight
  const sl = g.createRadialGradient(cx, cy, 10, cx, cy, Math.min(W, H) * .55); sl.addColorStop(0, st && st.boss ? 'rgba(185,167,255,.32)' : 'rgba(124,196,255,.28)'); sl.addColorStop(1, 'rgba(124,196,255,0)');
  g.fillStyle = sl; g.fillRect(0, 0, W, H);
  // sonar rings and a sweep
  g.save(); g.strokeStyle = 'rgba(124,196,255,.16)'; g.lineWidth = 1;
  for (let i = 1; i <= 4; i++) { g.beginPath(); g.arc(cx, cy, i * Math.min(W, H) * .11, 0, 6.283); g.stroke(); }
  if (!QZ.calm) { const a = T * 1.4; const sw = g.createConicGradient ? g.createConicGradient(a, cx, cy) : null; if (sw) { sw.addColorStop(0, 'rgba(124,196,255,.22)'); sw.addColorStop(.12, 'rgba(124,196,255,0)'); sw.addColorStop(1, 'rgba(124,196,255,0)'); g.fillStyle = sw; g.beginPath(); g.arc(cx, cy, Math.min(W, H) * .44, 0, 6.283); g.fill(); } }
  g.restore();
  // drifting specks
  if (!QZ.calm) { const r2 = FD.seeded(9); g.fillStyle = 'rgba(227,243,255,.35)'; for (let i = 0; i < 40; i++) { const x = (r2() * W + T * 8 * (r2() + .2)) % W, y = (r2() * H - T * 14 * (r2() + .3) % H + H) % H; g.beginPath(); g.arc(x, y, .6 + r2() * 1.4, 0, 6.283); g.fill(); } }
  if (st && st.sp) {
    const L = Math.min(W * .62, H * .42, 380) * (st.boss ? 1.08 : 1), age = T - (st.born || 0), inK = QZ.calm ? 1 : Math.min(1, age / .45);
    const shake = st.shake > 0 ? Math.sin(T * 60) * 10 * st.shake : 0; if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 2.2);
    if (st.rev > 0 && st.rev < 1) st.rev = Math.min(1, st.rev + dt * 2.6);
    const bob = QZ.calm ? 0 : Math.sin(T * 1.6) * 6, x = cx + shake + (1 - inK) * -W * .4, y = cy + bob;
    g.save(); g.globalAlpha = inK;
    if (st.sil && st.rev < 1) { const s = qzShade(st.sp, L); g.save(); g.translate(x, y); g.rotate(QZ.calm ? 0 : Math.sin(T * 1.1) * .04);
      g.shadowColor = st.boss ? 'rgba(185,167,255,.9)' : 'rgba(124,196,255,.85)'; g.shadowBlur = 22; g.globalAlpha *= 1 - st.rev; g.drawImage(s.cv, -s.ox, -s.oy, s.w, s.h); g.restore(); }
    if (!st.sil || st.rev > 0) { g.save(); g.globalAlpha *= st.sil ? st.rev : 1; if (st.rev >= 1 && !st.bad) { g.shadowColor = 'rgba(124,196,255,.7)'; g.shadowBlur = 30; }
      try { FD.draw(g, st.sp, x, y, L, { t: QZ.calm ? 0 : T * 1.2, still: QZ.calm }); } catch (e) { } g.restore(); }
    if (st.sil && !st.rev) { g.font = `700 ${Math.round(L * .2)}px "Chakra Petch", sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgba(227,243,255,.75)'; g.fillText('?', x, y + L * .07); }
    g.restore();
  }
  // sparks, rings and the points that float up
  for (const f of QZ.fx) {
    f.a += dt * (f.k === 'gain' ? .7 : 1.3);
    g.save(); g.globalAlpha = Math.max(0, 1 - f.a);
    if (f.k === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 160 * dt; g.fillStyle = f.i % 3 ? '#7CC4FF' : '#E3F3FF'; g.beginPath(); g.arc(f.x, f.y, 3.2, 0, 6.283); g.fill(); }
    else if (f.k === 'ring') { g.strokeStyle = '#7CC4FF'; g.lineWidth = 2; g.beginPath(); g.arc(f.x, f.y, 20 + f.a * Math.min(W, H) * .4, 0, 6.283); g.stroke(); }
    else if (f.k === 'gain') { g.font = `italic 700 34px "Chakra Petch", sans-serif`; g.textAlign = 'center'; g.fillStyle = '#E3F3FF'; g.shadowColor = '#7CC4FF'; g.shadowBlur = 16; g.fillText(f.txt, f.x, f.y - f.a * 50); }
    g.restore();
  }
  QZ.fx = QZ.fx.filter(f => f.a < 1);
  QZ.raf = requestAnimationFrame(qzFrame);
}

/* --- sending: the challenge link and the picture (1080×1350; the day, the score, the grade, the dots; no places) --- */
async function qzSend(btn) {
  const r = QZ.run; if (!r || btn.disabled) return;
  const day = r.kind === 'day' ? qzToday() : r.seed;
  const url = qzLink(qzCode(day, r.score, r.right, S.me && S.me.nick)), text = t('qz_send_text', { s: fmtN(r.score), c: r.right, n: QZ_N, no: qzNo(day) });
  if (touchDevice() && navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const w = openModal(`<div class="qz-sendbox"><h2>${icon('swords')} ${t('qz_send')}</h2><p class="lede">${t('qz_send_sub')}</p>
    <div class="qz-link" data-copybox><code class="copy-src">${esc(url)}</code></div>
    <div class="actions"><button class="btn btn-primary" data-copy="${esc(text + ' ' + url)}">${icon('copy')}${t('share_copy')}</button></div></div>`, { label: t('qz_send') });
  QZ.sendBox = w;
}
async function qzBlob(r) {
  const W = 1080, H = 1350, P = 72, g0 = qzGrade(r.right);
  const SANS = '"IBM Plex Sans KR", "IBM Plex Sans JP", "Noto Sans SC", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif', DISP = '"Chakra Petch", ' + SANS;
  try { await Promise.race([document.fonts.load(`italic 700 120px ${DISP}`, '0123456789'), new Promise(res => setTimeout(res, 2000))]); } catch (e) { }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#16407F'); bg.addColorStop(.55, '#081733'); bg.addColorStop(1, '#040B19'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // sonar rings behind three shadows of the day
  const cx = W / 2, cy = 600; g.strokeStyle = 'rgba(124,196,255,.18)'; g.lineWidth = 2; for (let i = 1; i <= 5; i++) { g.beginPath(); g.arc(cx, cy, i * 82, 0, 6.283); g.stroke(); }
  const sl = g.createRadialGradient(cx, cy, 10, cx, cy, 460); sl.addColorStop(0, 'rgba(124,196,255,.3)'); sl.addColorStop(1, 'rgba(124,196,255,0)'); g.fillStyle = sl; g.fillRect(0, 0, W, H);
  const ids = r.q.filter(q => q.k === 'sil' || q.k === 'boss').slice(0, 3).map(q => q.id);
  ids.forEach((id, i) => { const L = i === 0 ? 470 : 300, x = i === 0 ? cx : i === 1 ? 250 : W - 250, y = i === 0 ? cy - 20 : cy + 190; const s = qzShade(SPI[id], L); g.save(); g.shadowColor = 'rgba(124,196,255,.8)'; g.shadowBlur = 30; g.globalAlpha = i ? .75 : 1; g.drawImage(s.cv, x - s.ox, y - s.oy, s.w, s.h); g.restore(); });
  g.textAlign = 'center'; g.fillStyle = 'rgba(227,243,255,.9)'; g.font = `700 120px ${DISP}`; g.fillText('?', cx, cy + 20);
  // words
  g.textAlign = 'left'; g.fillStyle = '#7CC4FF'; g.font = `700 40px ${DISP}`; g.fillText(r.kind === 'p' ? 'FISH QUIZ' : 'FISH QUIZ #' + qzNo(r.kind === 'day' ? qzToday() : r.seed), P, 118);
  g.fillStyle = '#FFFFFF'; g.font = `800 66px ${SANS}`; g.fillText(fitText(g, t('qz_g' + g0), W - P * 2), P, 200);
  g.fillStyle = '#BFE4FF'; g.font = `500 36px ${SANS}`; g.fillText(fitText(g, (S.me && S.me.nick) || '', W - P * 2), P, 254);
  const bot = g.createLinearGradient(0, H - 420, 0, H); bot.addColorStop(0, 'rgba(4,11,25,0)'); bot.addColorStop(.4, 'rgba(4,11,25,.85)'); bot.addColorStop(1, 'rgba(4,11,25,.98)'); g.fillStyle = bot; g.fillRect(0, H - 420, W, 420);
  g.textAlign = 'center'; g.fillStyle = '#7CC4FF'; g.font = `italic 700 150px ${DISP}`; g.fillText(fmtN(r.score), cx, H - 230);
  g.fillStyle = '#E3F3FF'; g.font = `600 34px ${SANS}`; g.fillText(fitText(g, t('qz_right_of', { c: r.right, n: QZ_N }) + ' · ' + t('qz_pts'), W - P * 2), cx, H - 178);
  const dw = 54, gap = 14, x0 = cx - (QZ_N * dw + (QZ_N - 1) * gap) / 2;
  r.marks.forEach((m, i) => { g.fillStyle = m ? '#7CC4FF' : 'rgba(227,243,255,.18)'; g.beginPath(); g.roundRect ? g.roundRect(x0 + i * (dw + gap), H - 150, dw, 18, 9) : g.rect(x0 + i * (dw + gap), H - 150, dw, 18); g.fill(); });
  g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(P, H - 86, W - P * 2, 2);
  g.fillStyle = '#FFFFFF'; g.font = `800 34px ${SANS}`; g.fillText(`${APP_NAME[0]} ${APP_NAME[1]}`, P, H - 36);
  g.textAlign = 'right'; g.fillStyle = '#8E9BB0'; g.font = `500 26px ${SANS}`; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - P, H - 36);
  return new Promise(res => cv.toBlob(b => res(b), 'image/jpeg', .9));
}
async function qzSharePic(btn) {
  const r = QZ.run; if (!r || btn.disabled) return; btn.disabled = true;
  try { const b = await qzBlob(r); await shareImage(b, 'zzirit-fish-quiz.jpg', t('qz_send_text', { s: fmtN(r.score), c: r.right, n: QZ_N, no: qzNo(r.kind === 'day' ? qzToday() : r.seed) }), { title: 'qz_pic', sub: 'qz_pic_sub' }); }
  catch (e) { console.warn(e); toast(t('share_fail'), 'warn'); }
  finally { btn.disabled = false; }
}
function qzFromLink(code) { const ch = qzParse(code); if (!ch) { toast(t('qz_bad_link'), 'warn'); return; } qzOpen({ ch }); }
document.addEventListener('click', e => { const b = e.target.closest('[data-qzopen]'); if (b) { e.preventDefault(); qzOpen(); } });
