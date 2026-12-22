/* ===== 찌릿 — growing: levels, training, gear, evolution, what each block of the street gives and asks, what piles up while one is
   away. Only sums here; robots check that a person gets stronger all the time and that the next goal is always near.
   One block of the street = n (1-1 is 1, 1-10 is 10, 2-1 is 11 …). ===== */
const ZG = (() => {
  const PER = 10, chap = n => Math.floor((n - 1) / PER), blk = n => (n - 1) % PER + 1, name = n => `${chap(n) + 1}-${blk(n)}`;
  /* --- what a block is like. hp: life of a foe of strength 1; dmg: what a full blow (1.0) takes; exp, pearl: for a foe of weight 1 --- */
  const G1 = 1.205, unit = n => { const s = n <= 60 ? Math.pow(G1, n - 1) : Math.pow(G1, 59) * Math.pow(1.22, n - 60); return { n, hp: 11 * s, dmg: 330 * Math.pow(1.165, Math.min(n, 60) - 1) * (n > 60 ? Math.pow(1.185, n - 60) : 1), exp: 1.0 * Math.pow(1.118, n - 1), pearl: 1.35 * Math.pow(1.112, n - 1), fury: Math.min(1.5, (n - 1) / 40) }; };
  /* --- level: everybody in the team grows with it --- */
  const need = l => Math.round(13 * Math.pow(1.128, l - 1) * (1 + .05 * l)), lvAtk = l => 10 * Math.pow(1.052, l - 1) * (1 + .03 * (l - 1)), lvHp = l => 110 * Math.pow(1.050, l - 1) * (1 + .03 * (l - 1));
  /* --- training: bought with pearls, hold the button --- */
  const TR = { atk: { c: 6, g: 1.066, v: .05, max: 9999, at: 1 }, hp: { c: 6, g: 1.066, v: .05, max: 9999, at: 1 }, crit: { c: 40, g: 1.10, v: .004, max: 100, at: 4 }, cdmg: { c: 45, g: 1.088, v: .02, max: 400, at: 6 }, regen: { c: 25, g: 1.09, v: .0009, max: 60, at: 8 }, gold: { c: 60, g: 1.105, v: .02, max: 200, at: 12 }, spd: { c: 160, g: 1.17, v: .006, max: 60, at: 16 } };
  const trCost = (k, l) => Math.round(TR[k].c * Math.pow(TR[k].g, l) * (1 + l * .012)), trOf = (Z, k) => (Z.tr && Z.tr[k]) || 0;
  /* --- gear: six places. main: what it gives; q: 1 plain … 6 myth --- */
  const SLOT = ['fang', 'scale', 'fin', 'eye', 'core', 'charm'], MAIN = { fang: 'atk', scale: 'hp', fin: 'spd', eye: 'cdmg', core: 'skill', charm: 'gold' }, QM = [0, 1, 1.35, 1.85, 2.55, 3.6, 5.2], QC = ['', '#A9B8D6', '#4FE3B0', '#4C9BFF', '#B06BFF', '#FFF04A', '#FF8AD8'], OPT = { atk: .05, hp: .06, crit: .012, cdmg: .09, skill: .06, boss: .07, gold: .06, exp: .05 }, FXS = ['bolt', 'pop', 'wave', 'echo', 'leech', 'dashb', 'homing', 'big', 'cool', 'ult', 'dash3', 'fever', 'tagx', 'storm', 'twice', 'time', 'hunter', 'again'];
  const mainV = (s, il, q) => s === 'fang' || s === 'scale' ? .16 * QM[q] * Math.pow(1.047, il) : s === 'fin' ? .018 * QM[q] * (1 + il * .006) : s === 'eye' ? .10 * QM[q] * (1 + il * .02) : s === 'core' ? .08 * QM[q] * (1 + il * .02) : .10 * QM[q] * (1 + il * .015);
  // luck: 0 a common foe, 1 a chief, 2 a big one, 3 treasure
  const DROP = [.013, .5, 1, 1], QR = [[.60, .27, .10, .026, .0038, .0002], [.30, .38, .22, .08, .018, .002], [.0, .40, .36, .18, .052, .008], [.0, .12, .42, .32, .12, .02]];
  function item(n, luck, R, min = 1) { let r = R(), q = 1; const T = QR[luck]; for (let i = 0; i < 6; i++) { r -= T[i]; if (r <= 0) { q = i + 1; break; } } q = Math.max(min, Math.min(q, n < 6 ? 3 : n < 16 ? 4 : n < 36 ? 5 : 6)); if (min > q) q = min; const s = SLOT[Math.floor(R() * 6)], il = Math.max(1, n + Math.floor(R() * 3) - 1), o = [], K = Object.keys(OPT); for (let i = 1; i < q; i++) { const k = K[Math.floor(R() * K.length)]; o.push([k, Math.round(OPT[k] * (.7 + .6 * R()) * (1 + .22 * (q - 2)) * 1000) / 1000]); } const it = { s, q, il, v: Math.round(mainV(s, il, q) * (.94 + .12 * R()) * 10000) / 10000, o }; if (q >= 5) it.fx = FXS[Math.floor(R() * FXS.length)]; return it; }
  const slotUp = u => 1 + .08 * u, upCost = u => Math.round(5 * Math.pow(1.19, u) * (1 + u * .15)), dust = it => Math.max(1, Math.round([0, 1, 2, 5, 14, 45, 160][it.q] * (1 + it.il * .03)));
  // everything a person has, added up → shares: atk, hp … (0.10 = ten in a hundred more)
  function sum(Z) {
    const B = { atk: 0, hp: 0, crit: 0, cdmg: 0, regen: 0, gold: 0, spd: 0, skill: 0, boss: 0, exp: 0, fx: {} }; for (const k in TR) B[k] = (B[k] || 0) + TR[k].v * trOf(Z, k); const gm = { atk: 1, hp: 1 };
    for (const s of SLOT) { const it = Z.eq && Z.eq[s]; if (!it) continue; const m = MAIN[s], v = it.v * slotUp((Z.su && Z.su[s]) || 0); if (m === 'atk' || m === 'hp') gm[m] += v; else B[m] += v; for (const [k, x] of it.o) if (k === 'atk' || k === 'hp') gm[k] += x; else B[k] += x; if (it.fx) B.fx[it.fx] = (B.fx[it.fx] || 0) + 1; }
    let dex = 0; for (const id in Z.c) { const c = Z.c[id]; dex += [0, .004, .006, .010, .018, .035, .08][ZD.tier(id)] * (1 + .5 * ((c.s || 1) - 1)); } B.dex = dex; B.mAtk = (1 + B.atk) * gm.atk * (1 + dex); B.mHp = (1 + B.hp) * gm.hp * (1 + dex); return B;
  }
  /* --- evolution: 1 young, 2 neon, 3 its true body, 4 awakened --- */
  const FORM = [0, 1, 1.7, 3.2, 6.5], EV = [null, null, { lv: 8, v: 5 }, { lv: 20, v: 25 }, { lv: 60, v: 260 }], canEvolve = (Z, id) => { const c = Z.c[id], f = (c && c.f) || 1, e = EV[f + 1]; return !!(c && e && Z.lv >= e.lv && (Z.volt || 0) >= e.v); };
  const starM = s => 1 + .16 * ((s || 1) - 1);
  // one of my fish, ready to fight
  function fighter(Z, id, B = sum(Z)) { const c = Z.c[id] || { s: 1 }, k = ZD.kit(id), b = RU_HERO[k], f = c.f || 1, m = FORM[f] * starM(c.s) * ZD.TM[ZD.tier(id)] * (c.real ? 1.1 : 1); return { id: k, sp: id, look: look(id, f), f, form: f, size: [0, .74, .90, 1, 1.12][f], atk: lvAtk(Z.lv) * B.mAtk * m * b.atk / 1000, hp: lvHp(Z.lv) * B.mHp * m * b.hp / 10000, can: { q: 1, w: f >= 2 ? 1 : 0, r: f >= 3 ? 1 : 0 } }; }
  const look = (id, f) => f >= 3 ? (ZD.LEG[id] || id + '@3') : id + '@' + f, power = Z => { const B = sum(Z); return Math.round(Z.team.reduce((a, id) => { const q = fighter(Z, id, B); return a + q.atk * 3.2 * (1 + B.crit * 1.2) * (1 + B.cdmg * .3) * (1 + B.spd) * (1 + B.skill * .35) + q.hp * .30; }, 0)); };
  const itemScore = (Z, it) => { const Y = Object.assign({}, Z, { eq: Object.assign({}, Z.eq, { [it.s]: it }) }); return power(Y) - power(Z); };
  /* --- the street itself --- */
  const CH = [{ id: 'gwangalli', mood: 'night', boss: 'shark' }, { id: 'jagalchi', mood: 'blood', boss: 'squid' }, { id: 'jeju', mood: 'abyss', boss: 'imugi' }, { id: 'yonggung', mood: 'dawn', boss: 'kraken' }], FO = [[['maaji', 'iwashi', 'saba'], ['mebaru', 'aoriika', 'kusafugu'], ['ishidai']], [['iwashi', 'saba', 'kusafugu'], ['aoriika', 'mebaru', 'tachiuo'], ['ishidai']], [['iwashi', 'maaji', 'tachiuo'], ['aoriika', 'kusafugu', 'mebaru'], ['d_angler', 'ishidai']], [['maaji', 'saba', 'tachiuo'], ['kusafugu', 'aoriika', 'mebaru'], ['d_angler', 'ishidai']]];
  function block(n) {
    const c = chap(n) % CH.length, b = blk(n), F = FO[c], a = F[0], m = F[1], e = F[2], u = unit(n), q = 1 + .05 * b, N = x => Math.max(1, Math.round(x * q)); let waves, boss = null; if (b === 10) { boss = CH[c].boss; waves = [[[boss, 1, 'r']]]; } else if (b === 5) waves = [[['iwashi', N(10), 'b']], [[e[0], 1, 'r', { elite: 1, hp: 1.5 }], [a[0], N(6), 'b', { wait: .8 }]]]; else if (n === 1) waves = [[['iwashi', 6, 'r']], [['iwashi', 8, 'b']]]; else if (n === 2) waves = [[['iwashi', 8, 'b']], [['maaji', 6, 'b']]]; else waves = [[[a[b % 3], N(8), 'b']], b % 2 ? [[m[b % 3], N(2), 'r'], [a[(b + 1) % 3], N(7), 'b', { wait: .3 }]] : [['iwashi', N(13), 'b'], [m[(b + 1) % 3], N(1.6), 'l']]]; if (b === 8 || b === 9) waves.push([['iwashi', N(16), 'b'], [e[b % e.length], 1, 'r']]);
    return { n, waves, boss: !!boss, bossId: boss, u, time: b === 10 ? 80 : b === 5 ? 60 : 0, c, b };
  }
  // after a defeat: the last plain block before n (no chiefs, no big ones)
  const back = n => { let k = Math.max(1, n - 1); while (k > 1 && (blk(k) === 5 || blk(k) === 10)) k--; return k; };
  // the rest of a chapter, from block n on
  const rest = n => { const L = []; for (let i = n; i <= (chap(n) + 1) * PER; i++) L.push(block(i)); return L; };
  /* --- while away: a share of what the last block gives in the same time --- */
  const perMin = n => { const u = unit(Math.max(1, n)); return { p: u.pearl * 62, e: u.exp * 62 }; }, away = (Z, ms) => { const min = Math.min(480, ms / 6e4); if (min < 3) return null; const r = perMin(Z.n0 || 1), k = .35 * (1 + .0 * min); return { min: Math.round(min), p: Math.round(r.p * min * k * (1 + sum(Z).gold)), e: Math.round(r.e * min * k), items: Math.min(12, Math.floor(min / 30)) }; };
  // take experience; → how many levels up
  function gain(Z, x) { let k = 0; Z.exp += x; while (Z.exp >= need(Z.lv) && Z.lv < 300) { Z.exp -= need(Z.lv); Z.lv++; k++; } return k; }
  return { PER, chap, blk, name, unit, need, lvAtk, lvHp, TR, trCost, trOf, SLOT, MAIN, QM, QC, OPT, FXS, DROP, item, slotUp, upCost, dust, sum, FORM, EV, canEvolve, fighter, look, power, itemScore, CH, block, back, rest, perMin, away, gain, starM };
})();
