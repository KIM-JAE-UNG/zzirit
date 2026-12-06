/* ===== 찌릿 매듭 교실 (the knot school): the four knots every angler needs — the improved clinch, the Palomar, the uni and
   the figure-8 loop — drawn as a line that ties itself on a hook, step by step (play, pause, step back, slow). Then
   「따라 묶기」: tie it yourself by running a finger along the glowing line, step by step, and pull to snug it down: the
   clock runs, the faster the more stars, and a dare link sends a friend the same knot to beat my time. Each knot says how
   strong it stays, what it is for and which line suits it, and the fish in season at home get the knot that fits how they
   are caught. Everything runs on this device; a dare link holds only the knot, the time and the nickname. ===== */
const KN = { el: null, k: null, view: 'menu', mode: 'learn', step: 0, p: 0, hold: 0, tied: 0, play: true, slow: false, raf: 0, last: 0,
  key: null, hide: null, calm: false, segs: [], tr: null, run: null, ch: null, pull: null };
const KN_IDS = ['clinch', 'palomar', 'uni', 'eight'];
// the ring of a hook's eye, seen a little from the side: the left half is behind the line, the right half in front
const KN_EYE = 'M100 114 A7 16 0 0 0 100 146', KN_EYE_F = 'M100 114 A7 16 0 0 1 100 146';
const KN_HOOK = 'M100 146 L100 204 C100 234 86 246 71 246 C55 246 46 234 46 219 L46 205';
// a helix: n turns around a line between yT and yB, starting at x0; one half in front (zf), one behind (zb)
function knCoil(x0, n, dx, yT, yB, zf, zb, up) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = x0 + i * dx, m = x + dx / 2, e = x + dx;
    if (!up) { out.push([`M${x} ${yB} C${x + 1} ${yB - 14} ${x + dx * .3} ${yT + 2} ${m} ${yT}`, zf, 't'], [`M${m} ${yT} C${x + dx * .7} ${yT + 2} ${e - 1} ${yB - 14} ${e} ${yB}`, zb, 't']); }
    else { out.push([`M${x} ${yB} C${x + 1} ${yB - 14} ${x + dx * .3} ${yT + 2} ${m} ${yT}`, zb, 't'], [`M${m} ${yT} C${x + dx * .7} ${yT + 2} ${e - 1} ${yB - 14} ${e} ${yB}`, zf, 't']); }
  }
  return out;
}
// the end that goes through the eye and comes back below the line (over the eye's back half, then under it)
const KN_THRU = [['M100 123 C91 123 85 125 84 130', 2, 't'], ['M84 130 C85 135 91 137 100 137', 0, 't']];
const knBarrel = (x0, x1, n, y = 124) => `<rect class="kn-bar" x="${x0}" y="${y - 11}" width="${x1 - x0}" height="22" rx="10"/>` +
  Array.from({ length: n }, (_, i) => { const x = x0 + 5 + i * (x1 - x0 - 10) / n; return `<path class="kn-bs" d="M${x.toFixed(1)} ${y + 10} L${(x + 7).toFixed(1)} ${y - 10}"/>`; }).join('');
const knLine = (d, k = 'm') => `<path class="kn-c${k === 'd' ? ' dd' : ''}" d="${d}"/><path class="kn-l ${k}${k === 'd' ? ' dd' : ''}" d="${d}"/>${k === 'd' ? `<path class="kn-i" d="${d}"/>` : ''}`;
/* the knots. base: drawn from the start. steps: what each step draws (path, z, kind: m main line, t the tag end, d doubled).
   tied: the finished knot. str: how much of the line's strength it keeps. par: seconds for three stars when tying it. */
const KN_DEF = {
  clinch: { hw: 1, str: '85–95%', par: 14, lines: 'nm', use: ['hook', 'swivel', 'lure'],
    base: [['M400 123 L100 123', 2, 'm']],
    steps: [
      KN_THRU.concat([['M100 137 L150 137', 4, 't']]),
      knCoil(150, 5, 18, 107, 137, 5, 1),
      [['M240 137 C262 142 262 188 212 188 L142 188 C120 188 117 160 120 131', 6, 't'], ['M120 131 C121 118 122 108 126 100', 1, 't']],
      [['M126 100 C134 84 176 84 182 104 C185 114 186 122 186 132', 7, 't'], ['M186 132 C187 160 190 200 196 228', 0, 't']]
    ],
    tied: () => knLine('M400 124 L148 124') + knBarrel(106, 150, 6) + knLine('M148 131 L156 142', 't') },
  palomar: { hw: 1, str: '90–95%', par: 12, lines: 'nmp', use: ['lure', 'swivel', 'hook'],
    base: [['M400 128 L300 128', 2, 'm']],
    steps: [
      [['M300 130 L100 130', 2, 'd'], ['M100 130 L80 130', 2, 'd']],
      [['M80 130 C58 130 52 192 104 194 L168 194 C190 194 200 172 197 152', 4, 'd'], ['M197 152 C195 138 192 128 186 118', 1, 'd'],
        ['M186 118 C178 100 146 98 142 114', 4, 'd'], ['M142 114 C140 124 142 136 146 148', 5, 'd'], ['M146 148 C150 168 156 190 160 204 C164 216 166 224 168 232', 1, 'd']],
      [['M168 232 C150 262 70 262 46 238 C30 220 40 192 62 178 C76 168 88 160 97 152', 2, 'd']]
    ],
    tied: () => knLine('M400 128 L300 128') + knLine('M300 130 L140 130', 'd') + knBarrel(106, 142, 3, 130) + knLine('M112 118 C104 108 92 110 92 120', 'd') + knLine('M140 138 L150 150', 't') },
  uni: { hw: 1, str: '85–90%', par: 13, lines: 'nm', use: ['hook', 'swivel', 'join'],
    base: [['M400 123 L100 123', 2, 'm']],
    steps: [
      KN_THRU.concat([['M100 137 L290 137', 4, 't']]),
      [['M290 137 C322 137 326 74 280 74 L180 74 C150 74 146 96 148 112', 6, 't'], ['M148 112 C149 124 150 136 152 150', 6, 't']],
      knCoil(152, 5, 18, 100, 150, 6, 0, true)
    ],
    tied: () => knLine('M400 123 L146 123') + knBarrel(106, 148, 5) + knLine('M146 132 L156 144', 't') },
  eight: { hw: 0, str: '75–85%', par: 11, lines: 'nm', use: ['loop', 'leader', 'join'],
    base: [['M400 127 L320 127', 2, 'm']],
    steps: [
      [['M320 130 L150 130', 2, 'd']],
      [['M150 130 C112 130 108 192 150 194 L214 194 C246 194 254 160 244 142', 3, 'd'], ['M244 142 C238 130 232 122 222 114', 1, 'd'], ['M222 114 C208 96 180 98 178 116', 3, 'd']],
      [['M178 116 C177 124 178 134 180 146', 4, 'd'], ['M180 146 C182 170 184 186 186 200 C188 216 186 232 182 244', 1, 'd']]
    ],
    tied: () => knLine('M400 127 L320 127') + knLine('M320 130 L236 130', 'd') + knLine('M166 130 C126 100 66 104 66 130 C66 156 126 160 166 130', 'm') +
      knLine('M236 130 C234 113 214 111 204 122 L190 138 C180 148 164 146 164 130 C164 114 180 112 190 122 L204 138 C214 149 234 147 236 130', 'd') }
};
const knName = k => t('kn_' + k);
const knSteps = k => KN_DEF[k].steps.length + 1; // the drawn steps, then pulling it tight
const knCalm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

/* --- the drawing: the eye and hook, the line in z order, the finished knot on top (faded in at the end) --- */
function knSVG(k, o = {}) {
  const D = KN_DEF[k], all = D.base.map((s, j) => s.concat(['b', j])).concat(...D.steps.map((st, i) => st.map((s, j) => s.concat([i, j]))));
  const items = all.map(s => ({ z: s[1], h: `<g class="kn-s" data-st="${s[3]}" data-j="${s[4]}">${knLine(s[0], s[2])}${o.guide && s[3] !== 'b' ? `<path class="kn-g" d="${s[0]}"/>` : ''}</g>` }));
  if (D.hw) items.push({ z: .5, h: `<path class="kn-hw-c" d="${KN_EYE}"/><path class="kn-hw" d="${KN_EYE}"/>` }, { z: 2.5, h: `<path class="kn-hw-c" d="${KN_HOOK}"/><path class="kn-hw" d="${KN_HOOK}"/><path class="kn-hw" d="M46 205 L55 214"/>` },
    { z: 3, h: `<path class="kn-hw-c" d="${KN_EYE_F}"/><path class="kn-hw" d="${KN_EYE_F}"/>` });
  items.sort((a, b) => a.z - b.z);
  const tiedHW = D.hw ? `<path class="kn-hw-c" d="${KN_HOOK}"/><path class="kn-hw" d="${KN_HOOK}"/><path class="kn-hw" d="M46 205 L55 214"/><path class="kn-hw-c" d="M100 114 A7 16 0 0 0 100 146 A7 16 0 0 0 100 114"/><path class="kn-hw" d="M100 114 A7 16 0 0 0 100 146 A7 16 0 0 0 100 114"/>` : '';
  return `<svg class="kn-svg${o.cls ? ' ' + o.cls : ''}" viewBox="24 56 376 212" ${o.label ? `role="img" aria-label="${esc(o.label)}"` : 'aria-hidden="true"'}>
    <g class="kn-live">${items.map(x => x.h).join('')}</g>
    <g class="kn-tied">${tiedHW}${D.tied()}</g>
    <circle class="kn-head" r="7" cx="-20" cy="-20"/><circle class="kn-head2" r="15" cx="-20" cy="-20"/></svg>`;
}
// a small finished knot, for cards and lists
const knMini = (k, cls = '') => `<svg class="kn-svg kn-mini ${cls}" viewBox="28 70 372 184" aria-hidden="true"><g class="kn-tied" style="opacity:1">${KN_DEF[k].hw ? `<path class="kn-hw-c" d="${KN_HOOK}"/><path class="kn-hw" d="${KN_HOOK}"/><path class="kn-hw-c" d="M100 114 A7 16 0 0 0 100 146 A7 16 0 0 0 100 114"/><path class="kn-hw" d="M100 114 A7 16 0 0 0 100 146 A7 16 0 0 0 100 114"/>` : ''}${KN_DEF[k].tied()}</g></svg>`;

/* --- on this device: best times and the knots I have tied myself --- */
function knBest(k) { const b = lsGet('knBest', {}) || {}; return k ? +b[k] || 0 : b; }
function knStars(k, ms) { const par = KN_DEF[k].par * 1000; return ms <= par ? 3 : ms <= par * 1.7 ? 2 : 1; }
function knSave(k, ms) {
  const b = Object.assign({}, knBest()), was = +b[k] || 0, best = !was || ms < was;
  if (best) { b[k] = ms; lsSet('knBest', b); }
  return { best, was };
}
const knMastered = () => KN_IDS.filter(k => knBest(k) > 0).length;
// the knot that fits how a fish is caught: lures want the Palomar, floats and drifting the uni, the rest the clinch
function knFor(sp) {
  // the way it is caught most (the first method in the fish guide)
  const m = ((sp && sp.me) || [])[0];
  if (['lure', 'eging', 'jigging', 'shorejig', 'rock', 'troll'].includes(m)) return 'palomar';
  if (['float', 'drift', 'pole'].includes(m)) return 'uni';
  return 'clinch';
}

/* --- the dare link: #knot=clinch-12345-nick (the knot, the time in hundredths, the nickname) --- */
function knCode(k, ms, nick) { let n = ''; try { n = encodeURIComponent(String(nick || '').slice(0, 16)); } catch (e) { } return k + '-' + Math.round(ms / 10) + (n ? '-' + n : ''); }
function knParse(code) {
  const m = /^([a-z]+)-(\d{1,6})(?:-(.+))?$/.exec(String(code || '').trim()); if (!m || !KN_DEF[m[1]]) return null;
  const ms = +m[2] * 10; if (ms < 1500 || ms > 600000) return null;
  let n = ''; try { n = decodeURIComponent(m[3] || ''); } catch (e) { }
  return { k: m[1], ms, n: n.replace(/[<>&"'\n\r\u0000-\u001f]/g, '').slice(0, 16) };
}
const knLink = code => SITE_URL + '#knot=' + code;
const knSec = ms => (ms / 1000).toFixed(1);

// the knot to use, as a card for the fish guide and the tackle page
const knRecHTML = sp => { const k = knFor(sp); return `<button type="button" class="kn-rec" data-knopen="${k}">${knMini(k)}<span><small>${t('ad_kn_rec')}</small><b>${esc(knName(k))}</b><em>${icon('play')}${t('kn_rec_go')}</em></span></button>`; };

/* --- the home card: a knot tying itself, how many I can tie --- */
function knCardHTML() {
  const n = knMastered(), rg = homeRegion(), top = inSeasonTop(rg, new Date().getMonth(), 1)[0], sp = top && SPI[top.id], k = sp ? knFor(sp) : 'clinch';
  return `<section class="kn-card" aria-label="${esc(t('kn_title'))}">
    <div class="kn-c-txt"><p class="kn-c-eye">${icon('knot')}${t('kn_eye')}</p>
      <h2>${t('kn_card_h')}</h2>
      <p class="kn-c-sub">${sp ? t('kn_card_for', { f: esc(spName(sp)), k: esc(knName(k)) }) : t('kn_card_p')}</p>
      <div class="kn-c-row"><span class="kn-c-m" aria-label="${esc(t('kn_master', { n, m: KN_IDS.length }))}">${KN_IDS.map(x => `<i class="${knBest(x) ? 'y' : ''}"></i>`).join('')}<b>${t('kn_master', { n, m: KN_IDS.length })}</b></span></div>
      <div class="kn-c-acts"><button class="btn btn-light" data-knopen="${k}">${icon('play')}${t('kn_card_go', { k: esc(knName(k)) })}</button><button class="btn btn-ghost-w" data-knopen="">${icon('book')}${t('kn_card_all')}</button></div></div>
    <div class="kn-c-art" aria-hidden="true">${knSVG(k, { cls: 'kn-loop' })}</div>
  </section>`;
}

/* --- open, close --- */
function knOpen(k, opt = {}) {
  if (!KN.el) {
    KN.calm = knCalm(); KN.ch = null;
    const el = document.createElement('div'); el.className = 'kn'; el.id = 'kn';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', t('kn_title'));
    el.innerHTML = `<header class="kn-top"><button class="kn-ib" data-knback aria-label="${esc(t('kn_back'))}">${icon('chev-l')}</button><div class="kn-hud" id="kn-hud"></div><button class="kn-ib" data-knclose aria-label="${esc(t('close'))}">${icon('x')}</button></header>
      <main class="kn-main" id="kn-main"></main>`;
    document.body.appendChild(el); document.body.classList.add('has-modal'); KN.el = el;
    el.addEventListener('click', knClick);
    KN.key = knKey; document.addEventListener('keydown', KN.key); document.addEventListener('keyup', knKeyUp);
    KN.hide = () => { if (!KN.el) return; if (document.hidden) { cancelAnimationFrame(KN.raf); KN.raf = 0; } else if (!KN.raf) { KN.last = performance.now(); KN.raf = requestAnimationFrame(knFrame); } };
    document.addEventListener('visibilitychange', KN.hide);
    KN.last = performance.now(); KN.raf = requestAnimationFrame(knFrame);
  }
  if (opt.ch) KN.ch = opt.ch;
  if (k && KN_DEF[k]) knShow(k, opt.mode || (opt.ch ? 'intro' : 'learn')); else knMenu();
}
function knClose() {
  if (!KN.el) return;
  cancelAnimationFrame(KN.raf); KN.raf = 0;
  document.removeEventListener('keydown', KN.key); document.removeEventListener('keyup', knKeyUp); document.removeEventListener('visibilitychange', KN.hide);
  KN.el.remove(); KN.el = null; KN.run = null; KN.ch = null; KN.tr = null; KN.k = null;
  if (!$('.modal-wrap.in')) document.body.classList.remove('has-modal');
  if (viewOf(S.route) === 'home') rerenderSoon();
}
function knKey(e) {
  if (!KN.el || $('.modal-wrap.in')) return;
  if (e.key === 'Escape') { e.preventDefault(); if (KN.view === 'knot' && !KN.ch) knMenu(); else knClose(); return; }
  if (KN.view !== 'knot') return;
  if (KN.mode === 'learn') {
    if (e.key === 'ArrowRight') { e.preventDefault(); knGo(KN.step + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); knGo(KN.step - 1); }
    else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); knPlay(!KN.play); }
  } else if (KN.mode === 'trace' && KN.tr) {
    // holding the right arrow (or space) runs along the line, for people who tie with the keyboard
    if ((e.key === 'ArrowRight' || e.key === ' ') && !e.target.closest('button:not(.kn-stage)')) { e.preventDefault(); KN.tr.keyRun = true; knTraceStart(); }
    else if (e.key === 'Enter' && KN.tr.pullReady) { e.preventDefault(); knTighten(); }
  }
}
function knKeyUp(e) { if (KN.tr && (e.key === 'ArrowRight' || e.key === ' ')) KN.tr.keyRun = false; }
function knClick(e) {
  const tg = e.target;
  if (tg.closest('[data-knclose]')) { knClose(); return; }
  if (tg.closest('[data-knback]')) { if (KN.view === 'knot' && !KN.ch) knMenu(); else knClose(); return; }
  const o = tg.closest('[data-knk]'); if (o) { knShow(o.dataset.knk, o.dataset.knm || 'learn'); return; }
  const md = tg.closest('[data-knmode]'); if (md) { knShow(KN.k, md.dataset.knmode); return; }
  const st = tg.closest('[data-knstep]'); if (st) { knGo(+st.dataset.knstep); knPlay(false); return; }
  if (tg.closest('[data-knplay]')) { knPlay(!KN.play); return; }
  if (tg.closest('[data-knprev]')) { knGo(KN.step - 1); knPlay(false); return; }
  if (tg.closest('[data-knnext]')) { knGo(KN.step + 1); knPlay(false); return; }
  if (tg.closest('[data-knslow]')) { KN.slow = !KN.slow; const b = tg.closest('[data-knslow]'); b.setAttribute('aria-pressed', String(KN.slow)); return; }
  if (tg.closest('[data-knpull]')) { knTighten(); return; }
  if (tg.closest('[data-knsend]')) { knSend(tg.closest('[data-knsend]')); return; }
  if (tg.closest('[data-knpic]')) { knSharePic(tg.closest('[data-knpic]')); return; }
  const sp = tg.closest('[data-knsp]'); if (sp) { openSpecies(sp.dataset.knsp); return; }
}
function knHud(html) { const h = KN.el && $('#kn-hud', KN.el); if (h) h.innerHTML = html || ''; }

/* --- the list of knots --- */
function knMenu() {
  KN.view = 'menu'; KN.k = null; KN.tr = null; KN.run = null; KN.segs = [];
  const n = knMastered(), rg = homeRegion(), top = inSeasonTop(rg, new Date().getMonth(), 4).map(x => SPI[x.id]).filter(Boolean);
  knHud(`<p class="kn-eye">${icon('knot')}${t('kn_title')}</p>`);
  $('#kn-main', KN.el).innerHTML = `<div class="kn-menu">
    <h1>${t('kn_title')}</h1><p class="kn-lede">${t('kn_lede')}</p>
    <div class="kn-mbar" aria-label="${esc(t('kn_master', { n, m: KN_IDS.length }))}"><span>${KN_IDS.map(x => `<i class="${knBest(x) ? 'y' : ''}"></i>`).join('')}</span><b>${t('kn_master', { n, m: KN_IDS.length })}</b>${n === KN_IDS.length ? `<em>${icon('sparkle')}${t('kn_master_all')}</em>` : ''}</div>
    <div class="kn-grid">${KN_IDS.map(k => { const b = knBest(k); return `<button type="button" class="kn-tile" data-knk="${k}">
      ${knMini(k)}<span class="kn-t-txt"><b>${esc(knName(k))}</b><small>${esc(t('kn_' + k + '_use'))}</small></span>
      <span class="kn-t-meta"><em>${icon('bolt')}${KN_DEF[k].str}</em>${b ? `<em class="best">${knStarsHTML(knStars(k, b))} ${knSec(b)}${t('kn_s')}</em>` : `<em class="new">${t('kn_new')}</em>`}</span></button>`; }).join('')}</div>
    ${top.length ? `<div class="kn-season"><p>${icon('fish')}${t('kn_season_h')}</p><div>${top.map(sp => `<button type="button" class="kn-sf" data-knk="${knFor(sp)}"><img src="${FD.thumb(sp, 120, 66)}" alt=""><span><b>${esc(spName(sp))}</b><small>${esc(knName(knFor(sp)))}</small></span></button>`).join('')}</div></div>` : ''}
    <p class="kn-priv">${icon('lock')}<span>${t('kn_priv')}</span></p>
  </div>`;
}
const knStarsHTML = n => `<span class="kn-stars" aria-label="${n}/3">${[0, 1, 2].map(i => `<i class="${i < n ? 'y' : ''}">${icon('star')}</i>`).join('')}</span>`;

/* --- one knot: watch it (learn), tie it (trace), or a friend's dare (intro) --- */
function knShow(k, mode) {
  KN.view = 'knot'; KN.k = k; KN.mode = mode === 'trace' ? 'trace' : mode === 'intro' ? 'intro' : 'learn';
  KN.step = 0; KN.p = 0; KN.hold = 0; KN.tied = 0; KN.play = !KN.calm || KN.mode !== 'learn'; KN.tr = null; KN.run = null;
  const D = KN_DEF[k], n = knSteps(k), ch = KN.ch && KN.ch.k === k ? KN.ch : null, b = knBest(k);
  knHud(`<p class="kn-eye">${icon('knot')}${esc(knName(k))}</p>`);
  const tabs = `<div class="kn-tabs" role="tablist"><button role="tab" aria-selected="${KN.mode === 'learn'}" data-knmode="learn">${icon('eye')}${t('kn_watch')}</button><button role="tab" aria-selected="${KN.mode !== 'learn'}" data-knmode="trace">${icon('target')}${t('kn_tie')}</button></div>`;
  const info = `<ul class="kn-info"><li>${icon('bolt')}<span>${t('kn_str')}</span><b>${D.str}</b></li><li>${icon('knot')}<span>${t('kn_use')}</span><b>${esc(t('kn_' + k + '_use'))}</b></li><li>${icon('layers')}<span>${t('kn_lines')}</span><b>${[...D.lines].map(x => t('kn_line_' + x)).join(' · ')}</b></li></ul>
    <p class="kn-tip">${icon('sparkle')}<span>${t('kn_' + k + '_tip')}</span></p>`;
  let panel;
  if (KN.mode === 'learn') panel = `${tabs}<div class="kn-ctl"><button class="kn-ib sm" data-knprev aria-label="${esc(t('kn_prev'))}">${icon('chev-l')}</button><button class="kn-ib sm" data-knplay aria-label="${esc(t('kn_pause'))}" id="kn-play">${icon('pause')}</button><button class="kn-ib sm" data-knnext aria-label="${esc(t('kn_next'))}">${icon('chev-r')}</button>
      <button class="kn-slow" data-knslow aria-pressed="${KN.slow}">${t('kn_slow')}</button><span class="kn-sn num" id="kn-sn"></span></div>
    <ol class="kn-steps" id="kn-steps">${Array.from({ length: n }, (_, i) => `<li><button type="button" data-knstep="${i}"><b class="num">${i + 1}</b><span>${t('kn_' + k + '_s' + i)}</span></button></li>`).join('')}</ol>
    ${info}<div class="kn-acts"><button class="btn btn-primary btn-lg" data-knmode="trace">${icon('target')}${t('kn_try')}</button></div>`;
  else if (KN.mode === 'intro') panel = `<div class="kn-chb">${icon('swords')}<div><b>${t('kn_ch_from', { n: esc((ch && ch.n) || t('qz_friend')) })}</b><span>${t('kn_ch_time', { k: esc(knName(k)), s: ch ? knSec(ch.ms) : '—' })}</span></div></div>
    <p class="kn-lede">${t('kn_ch_lede')}</p>${tabs}<div class="kn-acts"><button class="btn btn-primary btn-lg" data-knmode="trace">${icon('swords')}${t('qz_take')}</button><button class="btn btn-line" data-knmode="learn">${icon('eye')}${t('kn_watch_first')}</button></div>${info}`;
  else panel = `${tabs}<div class="kn-trbox" id="kn-trbox"></div>${ch ? `<p class="kn-chline">${icon('swords')}${t('kn_ch_beat', { n: esc(ch.n || t('qz_friend')), s: knSec(ch.ms) })}</p>` : b ? `<p class="kn-chline">${icon('trophy')}${t('kn_best_is', { s: knSec(b) })}</p>` : ''}${info}`;
  $('#kn-main', KN.el).innerHTML = `<div class="kn-knot m-${KN.mode}">
    <div class="kn-stage" id="kn-stage">${knSVG(k, { guide: KN.mode === 'trace', label: t('kn_draw_a', { k: knName(k) }) })}
      <div class="kn-banner" id="kn-banner" aria-live="polite"></div><div class="kn-time num" id="kn-time" hidden></div></div>
    <div class="kn-panel">${panel}</div></div>`;
  knMeasure();
  if (KN.mode === 'trace') knTraceInit(); else knDraw();
  knStepUI();
  if (KN.mode === 'intro') { knGo(knSteps(k) - 1); KN.tied = 1; knDraw(); }
  setTimeout(() => { const f = KN.el && $(KN.mode === 'learn' ? '[data-knplay]' : '.kn-acts .btn, [data-knmode="trace"]', KN.el); if (f && KN.mode !== 'trace') f.focus({ preventScroll: true }); }, 60);
}
// every drawn piece of line: its step, its length and where it starts within its step
function knMeasure() {
  const svg = $('.kn-svg', KN.el), segs = [], per = {};
  for (const g of $$('.kn-s', svg)) {
    const st = g.dataset.st, ls = $$('.kn-l, .kn-c, .kn-i', g), p = $('.kn-l', g); let len = 200; try { len = p.getTotalLength(); } catch (e) { }
    const s = { st: st === 'b' ? -1 : +st, j: +g.dataset.j, g, ls, p, len, guide: $('.kn-g', g) };
    ls.forEach(x => { x.style.strokeDasharray = len + ' ' + (len + 40); });
    if (s.guide) s.guide.style.strokeDasharray = '';
    segs.push(s);
  }
  segs.sort((a, b) => a.st - b.st || a.j - b.j);
  for (const s of segs) { per[s.st] = per[s.st] || 0; s.off = per[s.st]; per[s.st] += s.len; }
  for (const s of segs) s.tot = per[s.st];
  KN.segs = segs; KN.live = $('.kn-live', svg); KN.tiedG = $('.kn-tied', svg); KN.head = $('.kn-head', svg); KN.head2 = $('.kn-head2', svg); KN.svg = svg;
}
// show the line up to the current step at progress p (0..1 of that step's length)
function knDraw() {
  if (!KN.svg) return;
  const cur = KN.step, p = KN.p, last = KN_DEF[KN.k].steps.length; let head = null;
  for (const s of KN.segs) {
    let vis = s.st < 0 || s.st < cur ? s.len : s.st > cur ? 0 : Math.max(0, Math.min(s.len, p * s.tot - s.off));
    if (cur >= last) vis = s.len;
    s.ls.forEach(x => { x.style.strokeDashoffset = String(s.len - vis); x.style.visibility = vis > .5 ? 'visible' : 'hidden'; });
    if (s.guide) s.guide.style.visibility = KN.mode === 'trace' && s.st === cur && cur < last ? 'visible' : 'hidden';
    s.g.classList.toggle('now', s.st === cur);
    if (s.st === cur && vis > .5 && vis < s.len - .5) { try { head = s.p.getPointAtLength(vis); } catch (e) { } }
    else if (s.st === cur && vis >= s.len - .5 && p * s.tot >= s.off + s.len - .5 && !head) { try { head = s.p.getPointAtLength(s.len); } catch (e) { } }
  }
  const tied = KN.tied, k = 1 - tied;
  KN.live.style.opacity = String(Math.max(0, k)); KN.tiedG.style.opacity = String(tied);
  KN.tiedG.style.transform = `scale(${1 + (1 - tied) * .08})`;
  const hp = KN.mode === 'trace' && KN.tr && !KN.tr.done ? knTrPt() : head;
  for (const h of [KN.head, KN.head2]) { if (hp && cur < last) { h.setAttribute('cx', hp.x.toFixed(1)); h.setAttribute('cy', hp.y.toFixed(1)); h.style.visibility = 'visible'; } else h.style.visibility = 'hidden'; }
}
function knStepUI() {
  if (!KN.el || KN.view !== 'knot') return;
  const n = knSteps(KN.k), sn = $('#kn-sn', KN.el); if (sn) sn.textContent = `${KN.step + 1} / ${n}`;
  $$('#kn-steps li', KN.el).forEach((li, i) => { li.classList.toggle('on', i === KN.step); li.classList.toggle('done', i < KN.step); });
  const on = $('#kn-steps li.on', KN.el); if (on && KN.mode === 'learn') { const box = on.parentElement; if (box.scrollHeight > box.clientHeight) box.scrollTop = on.offsetTop - box.offsetTop - 8; }
  const pb = $('#kn-play', KN.el); if (pb) { pb.innerHTML = icon(KN.play ? 'pause' : 'play'); pb.setAttribute('aria-label', t(KN.play ? 'kn_pause' : 'kn_play')); }
}
function knGo(i) {
  const n = knSteps(KN.k); i = Math.max(0, Math.min(n - 1, i));
  KN.step = i; KN.p = i >= n - 1 ? 1 : 0; KN.hold = 0; KN.tied = i >= n - 1 ? (KN.calm ? 1 : .001) : 0;
  knDraw(); knStepUI();
}
function knPlay(on) { KN.play = !!on; if (on && KN.step >= knSteps(KN.k) - 1 && KN.tied >= 1) knGo(0); knStepUI(); }

/* --- the clock of the page: the watched knot plays itself; the tied one settles in --- */
function knFrame(now) {
  if (!KN.el) return;
  const dt = Math.min(.05, (now - KN.last) / 1000); KN.last = now;
  if (KN.view === 'knot' && KN.svg) {
    const last = KN_DEF[KN.k].steps.length;
    if (KN.mode === 'learn' && KN.play) {
      const sp = KN.slow ? .45 : 1;
      if (KN.step < last) {
        const tot = (KN.segs.find(s => s.st === KN.step) || {}).tot || 200;
        if (KN.p < 1) { KN.p = Math.min(1, KN.p + dt * sp * (KN.calm ? 99 : 170 / Math.max(120, tot) * .9)); if (KN.p >= 1) { LVS.play('nib'); } }
        else if ((KN.hold += dt * sp) > (KN.calm ? 2.6 : 1.1)) { KN.step++; KN.p = 0; KN.hold = 0; if (KN.step === last) { KN.tied = .001; knSnap(); } knStepUI(); }
      } else if (KN.tied >= 1 && (KN.hold += dt * sp) > 2.8) { KN.step = 0; KN.p = 0; KN.hold = 0; KN.tied = 0; knStepUI(); }
    }
    if (KN.tied > 0 && KN.tied < 1) KN.tied = Math.min(1, KN.tied + dt * 2.2);
    if (KN.mode === 'trace' && KN.tr) knTraceStep(dt);
    knDraw();
  }
  KN.raf = requestAnimationFrame(knFrame);
}
function knSnap() {
  LVS.play('snap'); LVS.buzz([20, 30, 60]);
  const b = KN.el && $('#kn-banner', KN.el); if (b) { b.innerHTML = `<b>${t('kn_snug')}</b>`; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
}

/* --- tie it yourself: run a finger (or the mouse, or the right arrow) along the glowing line, then pull --- */
function knTraceInit() {
  KN.tr = { pts: [], i: 0, t0: 0, ms: 0, started: false, done: false, pullReady: false, keyRun: false, off: 0 };
  KN.p = 0; KN.step = 0;
  knTracePts(); knTrBox();
  const st = $('#kn-stage', KN.el);
  st.addEventListener('pointerdown', knPtr); st.addEventListener('pointermove', knPtr); st.addEventListener('pointerup', knPtrUp); st.addEventListener('pointercancel', knPtrUp);
  st.tabIndex = 0;
  knDraw();
}
// the points along this step's line, every few units, in drawing order
function knTracePts() {
  const tr = KN.tr, segs = KN.segs.filter(s => s.st === KN.step); tr.pts = []; tr.i = 0;
  for (const s of segs) for (let l = 0; l <= s.len; l += 4) { let p; try { p = s.p.getPointAtLength(Math.min(l, s.len)); } catch (e) { continue; } tr.pts.push({ x: p.x, y: p.y, c: s.off + Math.min(l, s.len) }); }
  tr.tot = segs.length ? segs[0].tot : 1;
}
const knTrPt = () => { const tr = KN.tr; return tr && tr.pts[tr.i]; };
function knTrBox() {
  const tr = KN.tr, box = KN.el && $('#kn-trbox', KN.el); if (!box || !tr) return;
  const last = KN_DEF[KN.k].steps.length, n = knSteps(KN.k);
  if (tr.done) return;
  if (tr.pullReady) { box.innerHTML = `<p class="kn-tstep"><b class="num">${n}/${n}</b>${t('kn_' + KN.k + '_s' + last)}</p><button class="btn btn-primary btn-lg kn-pull" data-knpull>${icon('bolt')}${t('kn_pull')}</button><p class="kn-hint">${t('kn_pull_hint')}</p>`; return; }
  box.innerHTML = `<p class="kn-tstep"><b class="num">${KN.step + 1}/${n}</b>${t('kn_' + KN.k + '_s' + KN.step)}</p>
    <div class="kn-tbar"><i id="kn-tbar" style="transform:scaleX(${(KN.step / n).toFixed(3)})"></i></div><p class="kn-hint">${t(tr.started ? 'kn_trace_go' : 'kn_trace_hint')}</p>`;
}
function knSvgPt(e) {
  const svg = KN.svg; if (!svg) return null; const m = svg.getScreenCTM(); if (!m) return null;
  const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(m.inverse());
  return { x: q.x, y: q.y, s: m.a || 1 };
}
function knTraceStart() {
  const tr = KN.tr; if (!tr || tr.started) return;
  tr.started = true; tr.t0 = performance.now(); LVS.play('cast'); LVS.buzz(10); knTrBox();
  const tm = $('#kn-time', KN.el); if (tm) tm.hidden = false;
}
function knPtr(e) {
  const tr = KN.tr; if (!tr || tr.done) return;
  if (tr.pullReady) { // pull: drag the line to the right
    if (e.type === 'pointerdown') KN.pull = { x: e.clientX }; else if (KN.pull && e.buttons !== 0 && e.clientX - KN.pull.x > 70) { KN.pull = null; knTighten(); }
    return;
  }
  if (e.type === 'pointermove' && e.pointerType === 'mouse' && !(e.buttons & 1)) return;
  const q = knSvgPt(e); if (!q) return;
  const tol = Math.max(16, 30 / q.s), cur = tr.pts[tr.i]; if (!cur) return;
  if (e.type === 'pointerdown') { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { } if (Math.hypot(q.x - cur.x, q.y - cur.y) > tol * 1.8) { knOff(); return; } knTraceStart(); }
  if (!tr.started) return;
  e.preventDefault();
  let best = tr.i;
  for (let j = tr.i; j < Math.min(tr.pts.length, tr.i + 14); j++) if (Math.hypot(q.x - tr.pts[j].x, q.y - tr.pts[j].y) < tol) best = j;
  if (best > tr.i) knAdvance(best); else if (Math.hypot(q.x - cur.x, q.y - cur.y) > tol * 2.4) knOff();
}
function knPtrUp() { KN.pull = null; }
function knOff() { const tr = KN.tr; if (!tr || performance.now() - tr.off < 700) return; tr.off = performance.now(); const st = $('#kn-stage', KN.el); if (st) { st.classList.remove('off'); void st.offsetWidth; st.classList.add('off'); } LVS.buzz(14); }
function knAdvance(j) {
  const tr = KN.tr; tr.i = Math.min(j, tr.pts.length - 1); KN.p = tr.pts[tr.i].c / tr.tot;
  if (Math.random() < .25) LVS.play('reel');
  const n = knSteps(KN.k), bar = $('#kn-tbar', KN.el); if (bar) bar.style.transform = `scaleX(${((KN.step + KN.p) / n).toFixed(3)})`;
  if (tr.i >= tr.pts.length - 2) { // this step is done
    KN.p = 1; LVS.play('nib'); LVS.buzz([12, 20, 12]);
    const last = KN_DEF[KN.k].steps.length;
    if (KN.step + 1 >= last) { KN.step = last - 1; tr.pullReady = true; KN.p = 1; knTrBox(); knStepUI(); return; }
    KN.step++; KN.p = 0; knTracePts(); knTrBox(); knStepUI();
  }
}
function knTraceStep(dt) {
  const tr = KN.tr;
  if (tr.keyRun && !tr.done && !tr.pullReady) knAdvance(tr.i + Math.max(1, Math.round(dt * 60 * 2)));
  if (tr.started && !tr.done) { const tm = $('#kn-time', KN.el); if (tm) tm.textContent = knSec(performance.now() - tr.t0) + t('kn_s'); }
}
// snug it down: the clock stops, the line squeezes into the finished knot
function knTighten() {
  const tr = KN.tr; if (!tr || !tr.pullReady || tr.done) return;
  tr.done = true; tr.ms = Math.max(1500, Math.round(performance.now() - tr.t0));
  KN.step = KN_DEF[KN.k].steps.length; KN.tied = KN.calm ? 1 : .001; knSnap(); knStepUI();
  setTimeout(() => knResult(tr.ms), KN.calm ? 200 : 750);
}
function knResult(ms) {
  if (!KN.el || KN.view !== 'knot') return;
  const k = KN.k, stars = knStars(k, ms), sv = knSave(k, ms), ch = KN.ch && KN.ch.k === k ? KN.ch : null, won = ch && ms < ch.ms;
  KN.run = { k, ms, stars };
  const tm = $('#kn-time', KN.el); if (tm) tm.hidden = true;
  const box = $('#kn-trbox', KN.el);
  box.innerHTML = `<div class="kn-res">
    <p class="kn-res-eye">${icon('check')}${t('kn_done', { k: esc(knName(k)) })}</p>
    <p class="kn-res-t"><b class="num">${knSec(ms)}</b><span>${t('kn_s')}</span></p>
    <div class="kn-res-st">${knStarsHTML(stars)}</div>
    <p class="kn-res-sub">${sv.best && sv.was ? `<em>${icon('trophy')}${t('kn_new_best', { d: knSec(sv.was - ms) })}</em>` : sv.best ? t('kn_first') : t('kn_best_is', { s: knSec(knBest(k)) })}${stars < 3 ? ' · ' + t('kn_par', { s: KN_DEF[k].par }) : ''}</p>
    ${ch ? `<p class="kn-vs ${won ? 'win' : ms > ch.ms ? 'lose' : 'draw'}">${icon(won ? 'trophy' : 'swords')}${t(won ? 'kn_vs_win' : ms > ch.ms ? 'kn_vs_lose' : 'qz_vs_draw', { n: esc(ch.n || t('qz_friend')), d: knSec(Math.abs(ms - ch.ms)) })}</p>` : ''}
    <div class="kn-acts"><button class="btn btn-primary" data-knsend>${icon('swords')}${t('kn_send')}</button><button class="btn btn-light" data-knpic>${icon('share')}${t('qz_pic')}</button>
      <button class="btn btn-line" data-knmode="trace">${icon('refresh')}${t('kn_again')}</button>${!KN.ch ? `<button class="btn btn-line" data-knback>${icon('book')}${t('kn_other')}</button>` : ''}</div></div>`;
  LVS.play(stars >= 3 || won ? 'rare' : 'land'); LVS.buzz(stars >= 3 || won ? [60, 40, 60, 40, 200] : [40, 30, 40]);
  if ((stars >= 3 || won || (sv.best && sv.was)) && !KN.calm) {
    const c = document.createElement('div'); c.className = 'dl-confetti qz-conf'; c.setAttribute('aria-hidden', 'true');
    const cols = ['#7CC4FF', '#E3F3FF', '#B9A7FF', '#3989D2', '#FFFFFF'];
    c.innerHTML = Array.from({ length: 40 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(Math.random() * .8).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--c:${cols[i % cols.length]};--s:${(1.6 + Math.random() * 1.4).toFixed(2)}s"></i>`).join('');
    KN.el.appendChild(c); setTimeout(() => c.remove(), 4200);
  }
  setTimeout(() => { const b = KN.el && $('.kn-res .btn', KN.el); if (b) b.focus({ preventScroll: true }); }, 80);
}

/* --- sending: the dare link and a picture (1080×1350: the knot, the time, the stars; nothing else) --- */
async function knSend(btn) {
  const r = KN.run; if (!r || btn.disabled) return;
  const url = knLink(knCode(r.k, r.ms, S.me && S.me.nick)), text = t('kn_send_text', { k: knName(r.k), s: knSec(r.ms) });
  if (touchDevice() && navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  openModal(`<div class="qz-sendbox"><h2>${icon('swords')} ${t('kn_send')}</h2><p class="lede">${t('kn_send_sub')}</p>
    <div class="qz-link" data-copybox><code class="copy-src">${esc(url)}</code></div>
    <div class="actions"><button class="btn btn-primary" data-copy="${esc(text + ' ' + url)}">${icon('copy')}${t('share_copy')}</button></div></div>`, { label: t('kn_send') });
}
async function knBlob(r) {
  const W = 1080, H = 1350, P = 72;
  const SANS = '"IBM Plex Sans KR", "IBM Plex Sans JP", "Noto Sans SC", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif', DISP = '"Chakra Petch", ' + SANS;
  try { await Promise.race([document.fonts.load(`italic 700 120px ${DISP}`, '0123456789'), new Promise(res => setTimeout(res, 2000))]); } catch (e) { }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#16407F'); bg.addColorStop(.55, '#081733'); bg.addColorStop(1, '#040B19'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const sl = g.createRadialGradient(W / 2, 600, 20, W / 2, 600, 520); sl.addColorStop(0, 'rgba(124,196,255,.3)'); sl.addColorStop(1, 'rgba(124,196,255,0)'); g.fillStyle = sl; g.fillRect(0, 0, W, H);
  // the finished knot, drawn from the same picture as on screen
  const css = `.kn-c{fill:none;stroke:#04101F;stroke-width:7.5;stroke-linecap:round;stroke-linejoin:round}.kn-c.dd{stroke-width:12.5}.kn-l{fill:none;stroke:#E3F3FF;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.kn-l.t{stroke:#7CC4FF}.kn-l.dd{stroke-width:9.5}.kn-i{fill:none;stroke:#04101F;stroke-width:2.4;stroke-linecap:round}.kn-hw-c{fill:none;stroke:#04101F;stroke-width:8;stroke-linecap:round}.kn-hw{fill:none;stroke:#C9D3E0;stroke-width:4.5;stroke-linecap:round}.kn-bar{fill:#BFE4FF;stroke:#04101F;stroke-width:2.6}.kn-bs{stroke:#3989D2;stroke-width:2.4;stroke-linecap:round}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 60 380 200" width="1520" height="800"><style>${css}</style>${KN_DEF[r.k].hw ? `<path class="kn-hw-c" d="${KN_HOOK}"/><path class="kn-hw" d="${KN_HOOK}"/><path class="kn-hw" d="M46 205 L55 214"/><path class="kn-hw-c" d="M100 114 A7 16 0 0 0 100 146 A7 16 0 0 0 100 114"/><path class="kn-hw" d="M100 114 A7 16 0 0 0 100 146 A7 16 0 0 0 100 114"/>` : ''}${KN_DEF[r.k].tied()}</svg>`;
  await new Promise(res => { const im = new Image(); im.onload = () => { g.save(); g.shadowColor = 'rgba(124,196,255,.7)'; g.shadowBlur = 40; g.drawImage(im, -120, 260, 1520, 800); g.restore(); res(); }; im.onerror = res; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  g.textAlign = 'left'; g.fillStyle = '#7CC4FF'; g.font = `700 40px ${DISP}`; g.fillText('KNOT SCHOOL', P, 118);
  g.fillStyle = '#FFFFFF'; g.font = `800 66px ${SANS}`; g.fillText(fitText(g, knName(r.k), W - P * 2), P, 200);
  g.fillStyle = '#BFE4FF'; g.font = `500 36px ${SANS}`; g.fillText(fitText(g, (S.me && S.me.nick) || '', W - P * 2), P, 254);
  const bot = g.createLinearGradient(0, H - 420, 0, H); bot.addColorStop(0, 'rgba(4,11,25,0)'); bot.addColorStop(.4, 'rgba(4,11,25,.85)'); bot.addColorStop(1, 'rgba(4,11,25,.98)'); g.fillStyle = bot; g.fillRect(0, H - 420, W, 420);
  g.textAlign = 'center'; g.fillStyle = '#7CC4FF'; g.font = `italic 700 150px ${DISP}`; g.fillText(knSec(r.ms) + 's', W / 2, H - 220);
  for (let i = 0; i < 3; i++) { const x = W / 2 + (i - 1) * 74, y = H - 160, on = i < r.stars; g.fillStyle = on ? '#E3F3FF' : 'rgba(227,243,255,.18)'; g.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? 12 : 28; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(P, H - 86, W - P * 2, 2);
  g.fillStyle = '#FFFFFF'; g.font = `800 34px ${SANS}`; g.fillText(`${APP_NAME[0]} ${APP_NAME[1]}`, P, H - 36);
  g.textAlign = 'right'; g.fillStyle = '#8E9BB0'; g.font = `500 26px ${SANS}`; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), W - P, H - 36);
  return new Promise(res => cv.toBlob(b => res(b), 'image/jpeg', .9));
}
async function knSharePic(btn) {
  const r = KN.run; if (!r || btn.disabled) return; btn.disabled = true;
  try { const b = await knBlob(r); await shareImage(b, 'zzirit-knot.jpg', t('kn_send_text', { k: knName(r.k), s: knSec(r.ms) }), { title: 'qz_pic', sub: 'kn_pic_sub' }); }
  catch (e) { console.warn(e); toast(t('share_fail'), 'warn'); }
  finally { btn.disabled = false; }
}
function knFromLink(code) {
  if (KN_DEF[code]) { knOpen(code); return; }
  const ch = knParse(code); if (!ch) { toast(t('kn_bad_link'), 'warn'); knOpen(); return; }
  knOpen(ch.k, { ch });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-knopen]'); if (b) { e.preventDefault(); if (typeof closeModal === 'function') { const w = b.closest('.modal-wrap'); if (w) closeModal(w); } knOpen(b.dataset.knopen || null); } });
