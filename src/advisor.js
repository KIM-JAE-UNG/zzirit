/* ===== 찌릿 낚시 비서 (an on-device fishing assistant): ask in your own words — "지금 뭐 잡혀?", "크릴로 뭐 잡혀?",
   "감성돔 언제 잡아?", "우럭이랑 볼락 차이", "광어 몇 cm부터?", "쏨뱅이 독 있어?" — in Korean, English, Japanese or Chinese.
   The answer comes from the app's own fish guide (season by month, region, baits, lures, methods, Korean rules, toxins,
   look-alikes) and today's tide, so it is free, instant, works offline and sends nothing anywhere. Answers come back as
   chat bubbles with fish cards, a 12-month season bar and follow-up chips; a microphone where the browser can listen.
   On the Claude page the AI coach is still there; this is what the website has instead. ===== */
const AD = { log: [], wrap: null, idx: null, busy: false, rec: null };
const AD_MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// words that point at what someone wants (lower case; Korean, English, Japanese, Chinese)
const AD_KW = {
  when: ['언제', '시즌', '제철', '몇월', '몇 월', '철이', '잘 나와', 'when', 'season', 'いつ', '旬', 'シーズン', '什么时候', '季节', '时节', '几月'],
  how: ['채비', '어떻게', '잡는 법', '잡는법', '잡으려면', '방법', '요령', '팁', ' how', ' rig ', ' rig?', 'tackle', ' tip', '仕掛け', '釣り方', 'コツ', 'どうやって', '怎么', '钓组', '技巧', '方法'],
  bait: ['미끼', '먹이', '루어', 'bait', 'lure', 'エサ', '餌', 'ルアー', '饵', '路亚'],
  legal: ['cm', '센치', '센티', '크기', '금어기', '금지', '방생', '놓아', '규정', '불법', 'legal', 'size', 'limit', 'closed', 'keep', 'release', '禁漁', '体長', 'サイズ', 'リリース', '禁渔', '体长', '尺寸', '规定', '放生', '厘米'],
  tox: ['독', '먹어도', '먹을 수', '먹으면', '위험', '쏘여', '쏘이', '쏘면', '가시에', 'poison', 'toxic', 'venom', ' eat', 'safe to', ' sting', '毒', '食べ', '危険', '有毒', '能吃', '危险', '刺'],
  id: ['구별', '구분', '차이', '닮', '비슷', '생겼', '생김', '알아보', 'difference', 'tell apart', 'look like', 'looks like', 'look-alike', 'lookalike', ' vs', 'identify', 'similar', '見分け', '違い', '似て', '区别', '区分', '长什么样', '像'],
  now: ['지금', '오늘', '요즘', '이번 달', '이번달', '이맘때', '뭐 잡', '뭐가 잡', '뭘 잡', '뭐 낚', '뭐가 낚', '뭐가 나와', ' now', 'today', 'this month', 'right now', 'what can i catch', 'what bites', 'what is biting', '今', '今日', '今月', '何が釣れ', '现在', '今天', '这个月', '能钓', '钓什么'],
  night: ['밤', '야간', 'night', 'dark', '夜', '晚上'],
  fresh: ['민물', '강에', '강에서', '저수지', '호수', '댐', 'freshwater', 'river', 'lake', 'pond', '淡水', '川', '湖', '河', '水库'],
  sea: ['바다', '갯바위', '방파제', '선상', '배낚시', ' sea ', 'saltwater', 'ocean', 'pier', 'boat', '海', '堤防', '磯', '船'],
  season: { 4: ['봄', 'spring', '春'], 7: ['여름', 'summer', '夏'], 9: ['가을', 'autumn', 'fall', '秋'], 0: ['겨울', 'winter', '冬'] },
  region: { KW: ['서해', 'west sea', 'yellow sea', '西海', '黄海'], KS: ['남해', 'south sea', '南海'], KE: ['동해', 'east sea', '東海', '东海'], KJ: ['제주', 'jeju', '済州', '济州'],
    JP: ['일본', 'japan', '日本'], CN: ['중국', 'china', '中国'], TW: ['대만', 'taiwan', '台湾'] }
};
// a few everyday words for baits the guide names more exactly
const AD_SYN = { b: { '갯지렁이': 'lugworm', '청지렁이': 'lugworm', '혼무시': 'ragworm', '지렁이': 'earthworm', 'worm': 'earthworm', '새우': 'shrimp', '크릴새우': 'krill', '빵가루': 'chum', '오징어 미끼': 'squid', '고등어살': 'fishstrip', '생미끼': 'livebait', 'live bait': 'livebait', '떡밥': 'paste' },
  s: { '복어': 'torafugu', 'pufferfish': 'torafugu', 'puffer': 'torafugu', 'blowfish': 'torafugu', 'フグ': 'torafugu', 'ふぐ': 'torafugu', '河豚': 'torafugu', '오징어': 'surumeika', '문어': 'madako', '쭈꾸미': 'iidako', '주꾸미': 'iidako', 'squid': 'surumeika', 'octopus': 'madako' },
  l: { '웜': 'jighead', 'soft plastic': 'jighead', '지그': 'metaljig', 'jig': 'metaljig', '메탈': 'metaljig', '에깅': 'egi', '타이라바': 'tairaba', '미노우': 'minnow', '바이브': 'vibe' } };

/* --- the index: every name of every fish, bait, lure and method, longest first --- */
function adIndex() {
  if (AD.idx) return AD.idx;
  const out = [], add = (w, k, id) => { w = String(w || '').toLowerCase().trim(); if (w.length >= 2 && !/^\d+$/.test(w)) out.push([w, k, id]); };
  const parts = s => { const o = [s]; const m = /^(.*?)\s*[(（](.*?)[)）]\s*$/.exec(s); if (m) { o.push(m[1], m[2]); } s.split(/[·・/,，]/).forEach(x => o.push(x)); return o; };
  for (const sp of SP) for (const n of sp.n) for (const p of parts(n)) add(p, 's', sp.id);
  for (const [k, D] of [['b', BAIT], ['l', LURE], ['m', METHOD]]) for (const id in D) for (const n of D[id]) for (const p of parts(n)) add(p, k, id);
  for (const k in AD_SYN) for (const w in AD_SYN[k]) if (k !== 's' || SPI[AD_SYN[k][w]]) add(w, k, AD_SYN[k][w]);
  // a fish name wins over a bait of the same word only when it is longer; equal words: the fish (people ask about fish)
  out.sort((a, b) => b[0].length - a[0].length || (a[1] === 's' ? -1 : 1));
  return (AD.idx = out);
}
// what the question is about
function adParse(raw) {
  let q = ' ' + String(raw || '').toLowerCase().replace(/[?？!！.。,，~]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const has = list => list.some(w => q.includes(w));
  const P = { sp: [], b: [], l: [], m: [], raw };
  for (const [w, k, id] of adIndex()) {
    if (!q.includes(w)) continue;
    // a single latin word must stand on its own ("eel" is not in "steel")
    if (/^[a-z]+$/.test(w) && !new RegExp('(^|[^a-z])' + w + '([^a-z]|$)').test(q)) continue;
    const key = k === 's' ? 'sp' : k; if (!P[key].includes(id)) P[key].push(id);
    q = q.split(w).join(' · ');
  }
  for (const k of ['when', 'how', 'bait', 'legal', 'tox', 'id', 'now', 'night', 'fresh', 'sea']) P[k] = has(AD_KW[k]);
  // a month: "3월", "3月", "march"; a season; "지금" is this month
  const mm = /(\d{1,2})\s*(월|月|がつ)/.exec(q); let mo = mm && +mm[1] >= 1 && +mm[1] <= 12 ? +mm[1] - 1 : null;
  if (mo == null) AD_MON.forEach((n, i) => { if (mo == null && new RegExp('(^|[^a-z])(' + n + '|' + n.slice(0, 3) + ')([^a-z]|$)').test(q)) mo = i; });
  if (mo == null) for (const k in AD_KW.season) if (AD_KW.season[k].some(w => q.includes(w))) mo = +k;
  P.month = mo;
  for (const r in AD_KW.region) if (AD_KW.region[r].some(w => q.includes(w))) P.rg = r;
  return P;
}

/* --- small pieces of an answer --- */
// the Korean particle that fits the word's last letter (other languages ignore it)
function adJ(w, withF, noF) {
  const s = String(w || '').replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim(), c = s.charCodeAt(s.length - 1);
  if (!(c >= 0xAC00 && c <= 0xD7A3)) return /[13678]$|[lmnr]$/i.test(s) ? withF : noF;
  const f = (c - 0xAC00) % 28; if (noF === '로' && f === 8) return '로'; return f ? withF : noF;
}
const adM = m => monthName(m);
// "10~12월, 3~4월": the months at the top of the season, as runs
function adPeak(sp, min = 3) {
  const on = [...sp.mo].map(v => +v >= min); if (!on.some(Boolean)) return min > 2 ? adPeak(sp, 2) : '';
  if (on.every(Boolean)) return t('ad_all_year');
  const runs = []; let i0 = on.findIndex((v, i) => v && !on[(i + 11) % 12]); if (i0 < 0) i0 = 0;
  for (let k = 0; k < 12; k++) { const i = (i0 + k) % 12; if (on[i] && !on[(i + 11) % 12]) runs.push([i, i]); else if (on[i] && runs.length) runs[runs.length - 1][1] = i; }
  return runs.map(([a, b]) => a === b ? adM(a) : t('ad_range', { a: adM(a), b: adM(b) })).join(', ');
}
function adBar(sp, m, rg) {
  const lat = (GEO.HOME[rg] || [0, 36])[1];
  return `<div class="ad-bar" role="img" aria-label="${esc(t('ad_bar_a', { n: spName(sp), p: adPeak(sp) }))}">${Array.from({ length: 12 }, (_, i) => { const v = GEO.seasonVal(sp, i, lat); return `<i class="v${Math.round(v)}${i === m ? ' now' : ''}" style="--v:${(v / 3).toFixed(2)}"><b>${i + 1}</b></i>`; }).join('')}</div>`;
}
function adFish(id, note, m, rg) {
  const sp = SPI[id]; if (!sp) return '';
  const lat = (GEO.HOME[rg] || [0, 36])[1], v = GEO.seasonVal(sp, m, lat);
  return `<button class="ad-fish" data-adsp="${id}"><img src="${FD.thumb(sp, 150, 84)}" alt=""><span class="ad-f-t"><b>${esc(spName(sp))}</b>${v >= 2.5 ? `<em class="ad-hot">${t('in_season')}</em>` : ''}${sp.tox ? `<em class="ad-tox">${icon('warn')}${t('ad_tox_s')}</em>` : ''}${isClosed(sp) ? `<em class="ad-tox">${icon('lock')}${t('closed_now')}</em>` : ''}</span>${note ? `<small>${note}</small>` : ''}${adBar(sp, m, rg)}</button>`;
}
const adList = (D, ids, n = 4) => ids.slice(0, n).map(x => esc(dict(D[x]))).join(' · ');
const adFishList = (ids, m, rg, note) => `<div class="ad-fishes">${ids.map(id => adFish(id, note ? note(id) : '', m, rg)).join('')}</div>`;
function adLegal(sp) {
  const L = sp.lg || {}, bits = [];
  if (L.min) bits.push(t('lg_min', { n: L.min }));
  if (L.cl) bits.push(t('lg_closed', { d: closedText(sp) }) + (isClosed(sp) ? ' — ' + t('ad_closed_now') : ''));
  return bits.length ? bits.join(' · ') : t('lg_none');
}
const adTox = sp => sp.tox ? `<b>${t('tox_' + ['', 'poison', 'sting', 'cig', 'caution'][sp.tox])}</b> — ${t('toxd_' + sp.tox)}` : t('ad_tox_none', { n: esc(spName(sp)), j: adJ(spName(sp), '은', '는') });
// where: the place asked about, else home; the fish that live there
const AD_FRESH = { KW: 'KF', KS: 'KF', KE: 'KF', KJ: 'KF', JP: 'JF', CN: 'CF', NA: 'FN', NP: 'FN', GM: 'FN', MD: 'FE' };
function adWhere(P) { let rg = P.rg || homeRegion(); if (P.fresh && !P.sea && AD_FRESH[rg] && GEO.HOME[AD_FRESH[rg]]) rg = AD_FRESH[rg]; return { rg, m: P.month != null ? P.month : new Date().getMonth(), now: P.month == null }; }
function adLives(sp, rg) { return !!(sp.ab[rg]); }

/* --- the answers --- */
function adAnswer(raw) {
  const P = adParse(raw), W = adWhere(P), { rg, m } = W;
  const sp = P.sp.map(id => SPI[id]).filter(Boolean);
  const chipsFor = s => [t('ad_c_when', { n: spName(s) }), t('ad_c_how', { n: spName(s) }), t('ad_c_legal', { n: spName(s) }), t('ad_c_id', { n: spName(s) })];
  // two fish and a "difference": side by side
  if (sp.length >= 2 && (P.id || P.when || !(P.how || P.legal || P.tox))) {
    const [a, b] = sp;
    return { text: t('ad_cmp', { a: esc(spName(a)), b: esc(spName(b)), ja: adJ(spName(a), '과', '와'), jb: adJ(spName(b), '은', '는') }),
      html: `<div class="ad-cmp">${[a, b].map(s => `<div class="ad-cmp-c">${adFish(s.id, '', m, rg)}<p>${icon('eye')}${esc(dict(s.idt) || '')}</p><p class="muted small">${icon('clock')}${t('ad_peak', { p: adPeak(s) })} · ${esc(adList(BAIT, s.b, 2) || adList(LURE, s.lu, 2))}</p></div>`).join('')}</div>`,
      chips: [t('ad_c_how', { n: spName(a) }), t('ad_c_how', { n: spName(b) }), t('ad_c_now')] };
  }
  if (sp.length) {
    const s = sp[0], lat = (GEO.HOME[rg] || [0, 36])[1], v = GEO.seasonVal(s, m, lat), here = adLives(s, rg);
    const chips = chipsFor(s);
    if (P.tox) return { text: adTox(s), html: adFish(s.id, '', m, rg) + (s.tox === 2 ? `<p class="ad-note">${icon('warn')}<span><b>${t('first_aid')}</b> ${t('aid_sting')}</span></p>` : s.tox === 1 ? `<p class="ad-note">${icon('warn')}<span><b>${t('first_aid')}</b> ${t('aid_eat')}</span></p>` : ''), chips: chips.filter((_, i) => i !== 0).concat(t('ad_c_now')) };
    if (P.legal) return { text: t('ad_legal', { n: esc(spName(s)), r: adLegal(s) }), html: adFish(s.id, '', m, rg) + `<p class="ad-note">${icon('info')}<span>${t('ad_legal_note')}</span></p>`, chips: chips.filter((_, i) => i !== 2) };
    if (P.id) {
      const lk = (s.lk || []).filter(id => SPI[id]);
      return { text: `${esc(dict(s.idt) || t('ad_noid'))}`, html: adFish(s.id, '', m, rg) + (lk.length ? `<p class="ad-sub">${t('ad_lk')}</p><div class="ad-cmp">${lk.slice(0, 2).map(id => `<div class="ad-cmp-c">${adFish(id, '', m, rg)}<p>${icon('eye')}${esc(dict(SPI[id].idt) || '')}</p></div>`).join('')}</div>` : ''), chips: chips.filter((_, i) => i !== 3) };
    }
    if (P.when && !P.how && !P.bait) {
      const line = v >= 2.5 ? t('ad_when_now', { n: esc(spName(s)), m: adM(m) }) : v >= 1.5 ? t('ad_when_ok', { n: esc(spName(s)), m: adM(m) }) : t('ad_when_off', { n: esc(spName(s)), m: adM(m) });
      return { text: `${t('ad_when', { n: esc(spName(s)), p: adPeak(s), j: adJ(spName(s), '은', '는') })} ${line}${here ? '' : ' ' + t('ad_not_here', { r: esc(regionName(rg)) })}`, html: adFish(s.id, '', m, rg), chips: chips.filter((_, i) => i !== 0) };
    }
    // how to catch it (also what someone gets by naming just the fish)
    const night = s.me.includes('night');
    return { text: t('ad_how', { n: esc(spName(s)) }) + (v < 1.5 ? ' ' + t('ad_when_off', { n: esc(spName(s)), m: adM(m) }) : ''),
      html: adFish(s.id, '', m, rg) + `<dl class="ad-dl">
        ${s.b.length ? `<dt>${icon('fish')}${t('rec_baits')}</dt><dd>${adList(BAIT, s.b)}</dd>` : ''}
        ${s.lu.length ? `<dt>${icon('lure')}${t('rec_lures')}</dt><dd>${adList(LURE, s.lu)}</dd>` : ''}
        <dt>${icon('target')}${t('rec_methods')}</dt><dd>${adList(METHOD, s.me)}</dd>
        <dt>${icon('clock')}${t('ad_season')}</dt><dd>${t('ad_peak', { p: adPeak(s) })}${night ? ' · ' + t('ad_night') : ''}</dd>
        <dt>${icon('lock')}${t('legal_kr')}</dt><dd>${adLegal(s)}</dd></dl>
        ${s.t ? `<p class="ad-tip">${icon('sparkle')}<span>${esc(dict(s.t))}</span></p>` : ''}${s.tox ? `<p class="ad-note">${icon('warn')}<span>${adTox(s)}</span></p>` : ''}`,
      chips: chips.filter((_, i) => i !== 1).concat(t('ad_c_tackle', { n: spName(s) })), tackle: s.id };
  }
  // a bait, lure or method: what bites on it here, this month
  if (P.b.length || P.l.length || P.m.length) {
    const want = sp => (P.b.length && P.b.some(x => sp.b.includes(x))) || (P.l.length && P.l.some(x => sp.lu.includes(x))) || (P.m.length && P.m.some(x => sp.me.includes(x)));
    const ids = adRank(rg, m, sp2 => want(sp2) && adWater(P, sp2));
    const what = [...P.b.map(x => dict(BAIT[x])), ...P.l.map(x => dict(LURE[x])), ...P.m.map(x => dict(METHOD[x]))].slice(0, 2).map(esc).join(' · ');
    if (!ids.length) return { text: t('ad_bait_none', { w: what, j: adJ(what, '으로', '로') }), chips: [t('ad_c_now'), t('ad_c_krill')] };
    return { text: t('ad_bait', { w: what, r: esc(regionName(rg)), m: adM(m), j: adJ(what, '으로', '로') }), html: adFishList(ids.slice(0, 6), m, rg), chips: ids.slice(0, 2).map(id => t('ad_c_how', { n: nameOf(id) })).concat(t('ad_c_now')) };
  }
  // nothing named: the toxic ones here, the closed ones now, or what bites now
  if (P.tox) { const ids = adRank(rg, m, s2 => s2.tox > 0 && adWater(P, s2), true); return { text: t('ad_tox_list', { r: esc(regionName(rg)) }), html: adFishList(ids.slice(0, 6), m, rg, id => t('tox_' + ['', 'poison', 'sting', 'cig', 'caution'][SPI[id].tox])), chips: [t('ad_c_now')] }; }
  if (P.legal) {
    const ids = SP.filter(s2 => isClosed(s2)).map(s2 => s2.id);
    return ids.length ? { text: t('ad_closed_list'), html: adFishList(ids.slice(0, 8), m, rg, id => t('lg_closed', { d: closedText(SPI[id]) })), chips: [t('ad_c_now')] } : { text: t('ad_closed_none'), chips: [t('ad_c_now')] };
  }
  if (P.now || P.when || P.night || P.fresh || P.sea || P.month != null || P.rg) {
    const ids = adRank(rg, m, s2 => adWater(P, s2) && (!P.night || s2.me.includes('night')));
    const ti = tideInfo(rg), tide = W.now && ti.kr ? ' ' + t('ad_tide', { mul: ti.label }) : '';
    if (!ids.length) return { text: t('ad_none_here'), chips: [t('ad_c_now')] };
    return { text: t(P.night ? 'ad_now_night' : W.now ? 'ad_now' : 'ad_month', { r: esc(regionName(rg)), m: adM(m) }) + tide, html: adFishList(ids.slice(0, 6), m, rg, id => esc(adList(BAIT, SPI[id].b, 2) || adList(LURE, SPI[id].lu, 2))), chips: ids.slice(0, 2).map(id => t('ad_c_how', { n: nameOf(id) })).concat(t('ad_c_night')) };
  }
  return { text: t('ad_dunno'), chips: adStarters() };
}
const adWater = (P, sp) => P.fresh && !P.sea ? sp.w !== 'S' : P.sea && !P.fresh ? sp.w !== 'F' : true;
// the fish that fit, best for this place and month first (fish that do not live here only when nothing here fits)
function adRank(rg, m, ok, any) {
  const lat = (GEO.HOME[rg] || [0, 36])[1];
  const score = sp => GEO.seasonVal(sp, m, lat) * 2 + (sp.ab[rg] || 0) * 1.5 - sp.r * .3;
  let list = SP.filter(sp => ok(sp) && sp.ab[rg] && (any || GEO.seasonVal(sp, m, lat) >= 1.5));
  if (list.length < 3) list = SP.filter(sp => ok(sp) && sp.ab[rg]);
  if (list.length < 3) list = SP.filter(ok);
  return list.sort((a, b) => score(b) - score(a)).map(sp => sp.id);
}
function adStarters() {
  const rg = homeRegion(), top = inSeasonTop(rg, new Date().getMonth(), 2).map(x => nameOf(x.id));
  return [t('ad_c_now'), top[0] ? t('ad_c_when', { n: top[0] }) : t('ad_c_krill'), t('ad_c_krill'), top[1] ? t('ad_c_how', { n: top[1] }) : t('ad_c_night'), t('ad_c_tox'), t('ad_c_cmp')];
}

/* --- the chat --- */
function adOpen(q) {
  if (AD.wrap) { if (q) adAsk(q); return; }
  AD.wrap = openModal(`<div class="ad" data-ad>
    <header class="ad-top"><span class="ad-orb" aria-hidden="true">${icon('sparkle')}</span><div><h2>${t('ad_title')}</h2><p>${t('ad_sub')}</p></div></header>
    <div class="ad-log" id="ad-log" aria-live="polite"></div>
    <div class="ad-chips" id="ad-chips"></div>
    <form class="ad-in" id="ad-form"><input id="ad-q" maxlength="120" autocomplete="off" enterkeyhint="send" placeholder="${esc(t('ad_ph'))}" aria-label="${esc(t('ad_ph'))}">
      ${adCanHear() ? `<button type="button" class="ad-mic" id="ad-mic" aria-label="${esc(t('ad_mic'))}" aria-pressed="false">${adMicSVG()}</button>` : ''}
      <button class="btn btn-primary ad-send" aria-label="${esc(t('ad_send'))}">${icon('send')}</button></form>
    <p class="ad-priv">${icon('lock')}<span>${t('ad_priv')}</span></p>
  </div>`, { wide: true, label: t('ad_title'), noFocus: true, onClose: () => { AD.wrap = null; if (AD.rec) try { AD.rec.abort(); } catch (e) { } } });
  AD.wrap.classList.add('ad-wrap');
  const log = $('#ad-log', AD.wrap);
  if (!AD.log.length) AD.log.push({ who: 'a', text: t('ad_hello', { n: S.me && S.me.nick ? esc(S.me.nick) : t('ad_you') }), chips: adStarters() });
  log.innerHTML = AD.log.map(adMsgHTML).join('');
  adChips(AD.log[AD.log.length - 1].chips || adStarters());
  log.scrollTop = log.scrollHeight;
  $('#ad-form', AD.wrap).onsubmit = e => { e.preventDefault(); const v = $('#ad-q', AD.wrap).value.trim(); if (v) adAsk(v); };
  const mic = $('#ad-mic', AD.wrap); if (mic) mic.onclick = adHear;
  if (q) adAsk(q); else if (matchMedia('(hover: hover)').matches) setTimeout(() => { const i = AD.wrap && $('#ad-q', AD.wrap); if (i) i.focus(); }, 60);
}
function adMsgHTML(x) {
  if (x.who === 'u') return `<div class="ad-msg u"><p>${esc(x.text)}</p></div>`;
  return `<div class="ad-msg a"><span class="ad-av" aria-hidden="true">${icon('sparkle')}</span><div class="ad-body"><p>${x.text}</p>${x.html || ''}${x.tackle ? `<a class="ad-more" href="#tackle" data-adtk="${x.tackle}">${icon('lure')}${t('ad_tk_more')}</a>` : ''}</div></div>`;
}
function adChips(list) { const el = AD.wrap && $('#ad-chips', AD.wrap); if (el) el.innerHTML = (list || []).slice(0, 6).map(c => `<button type="button" class="chip ad-chip" data-adq="${esc(c)}">${esc(c)}</button>`).join(''); }
function adAsk(q) {
  if (!AD.wrap || AD.busy) return;
  q = String(q).slice(0, 120);
  const log = $('#ad-log', AD.wrap), inp = $('#ad-q', AD.wrap); inp.value = '';
  AD.log.push({ who: 'u', text: q }); log.insertAdjacentHTML('beforeend', adMsgHTML({ who: 'u', text: q }));
  log.insertAdjacentHTML('beforeend', `<div class="ad-msg a typing" id="ad-typing"><span class="ad-av" aria-hidden="true">${icon('sparkle')}</span><div class="ad-body"><span class="ad-dots"><i></i><i></i><i></i></span></div></div>`);
  log.scrollTop = log.scrollHeight; adChips([]);
  AD.busy = true; LVS.play('nib'); LVS.buzz(8);
  let a; try { a = adAnswer(q); } catch (e) { console.warn(e); a = { text: t('ad_dunno'), chips: adStarters() }; }
  setTimeout(() => {
    AD.busy = false; if (!AD.wrap) return;
    const tp = $('#ad-typing', AD.wrap); if (tp) tp.remove();
    AD.log.push(Object.assign({ who: 'a' }, a)); if (AD.log.length > 40) AD.log.splice(1, AD.log.length - 40);
    log.insertAdjacentHTML('beforeend', adMsgHTML(Object.assign({ who: 'a' }, a)));
    const last = log.lastElementChild; if (last) { last.classList.add('in'); last.scrollIntoView({ block: 'nearest', behavior: wmCalmMotion() ? 'auto' : 'smooth' }); }
    log.scrollTop = log.scrollHeight;
    adChips(a.chips); LVS.play('pull'); LVS.buzz([10, 30, 10]);
  }, wmCalmMotion() ? 60 : 520 + Math.min(500, q.length * 12));
}

/* --- listening: the browser's own speech recognition, where there is one --- */
const adCanHear = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
const adMicSVG = () => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
function adHear() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, mic = AD.wrap && $('#ad-mic', AD.wrap); if (!R || !mic) return;
  if (AD.rec) { try { AD.rec.stop(); } catch (e) { } return; }
  const r = new R(); AD.rec = r;
  r.lang = { 0: 'ko-KR', 1: 'en-US', 2: 'ja-JP', 3: 'zh-CN' }[S.li] || 'ko-KR'; r.interimResults = true; r.maxAlternatives = 1;
  mic.setAttribute('aria-pressed', 'true'); LVS.buzz(12);
  let said = '';
  r.onresult = e => { said = Array.from(e.results).map(x => x[0].transcript).join(''); const i = AD.wrap && $('#ad-q', AD.wrap); if (i) i.value = said; };
  r.onerror = e => { if (e && e.error !== 'aborted' && e.error !== 'no-speech') toast(t('ad_mic_fail'), 'warn'); };
  r.onend = () => { AD.rec = null; if (mic.isConnected) mic.setAttribute('aria-pressed', 'false'); if (said.trim()) adAsk(said.trim()); };
  try { r.start(); } catch (e) { AD.rec = null; mic.setAttribute('aria-pressed', 'false'); toast(t('ad_mic_fail'), 'warn'); }
}

/* --- the home card: a question to tap --- */
function adCardHTML() {
  const rg = homeRegion(), top = inSeasonTop(rg, new Date().getMonth(), 3);
  const qs = [t('ad_c_now'), top[0] ? t('ad_c_how', { n: nameOf(top[0].id) }) : t('ad_c_krill'), t('ad_c_krill')];
  return `<section class="ad-card" aria-label="${esc(t('ad_title'))}">
    <div class="ad-c-head"><span class="ad-orb sm" aria-hidden="true">${icon('sparkle')}</span><div><p class="eyebrow">${t('ad_title')}</p><h2>${t('ad_card_h')}</h2></div></div>
    <div class="ad-c-q">${qs.map(q => `<button type="button" class="ad-bub" data-adopen="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <button type="button" class="ad-c-ask" data-adopen="">${icon('chat')}<span>${t('ad_ph')}</span>${icon('send')}</button>
    <div class="ad-c-fish" aria-hidden="true">${top.slice(0, 3).map((x, i) => `<img src="${FD.thumb(SPI[x.id], 150, 84)}" alt="" style="--i:${i}">`).join('')}</div>
  </section>`;
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-adopen]'); if (o) { e.preventDefault(); adOpen(o.dataset.adopen || ''); return; }
  if (!AD.wrap || !AD.wrap.contains(e.target)) return;
  const c = e.target.closest('[data-adq]'); if (c) { adAsk(c.dataset.adq); return; }
  const f = e.target.closest('[data-adsp]'); if (f) { openSpecies(f.dataset.adsp); return; }
  const k = e.target.closest('[data-adtk]'); if (k) { S.tackleSp = k.dataset.adtk; closeModal(AD.wrap); }
});
