// Robots that play the game: a whole person (fights, trains, wears gear, evolves), a single fight, a duel.
const L = require('./load.cjs'), { rng } = L; const DT = 1 / 60;
const team = Z => { const { ZG } = L, B = ZG.sum(Z); return [Z.team.map(id => ZG.fighter(Z, id, B)), { fx: B.fx, mod: { crit: B.crit, cdmg: B.cdmg, spd: B.spd, skill: B.skill, gold: B.gold, boss: B.boss, regen: B.regen } }]; };
// a person with a given level, form and team
function person(lv, f, ids, n1 = 1) { const { ZG } = L, Z = ZG.fresh(); Z.lv = lv; Z.n1 = n1; Z.tr = { atk: lv, hp: lv }; Z.team = ids; Z.c = {}; for (const id of ids) Z.c[id] = { s: 1, n: 0, f }; return Z; }
/* --- plays for so many minutes; o.each(state) is called every step --- */
function life(min, skill, seed, o = {}) {
  const { ZG, ZD, Rush, RushBot } = L, R = rng(seed), Z = ZG.fresh(); let T = 0, n = 1, G, bot, last = 0, bt = 0, wait = 0; const at = {}, cnt = {}, mark = k => { if (at[k] == null) at[k] = T / 60; }, bad = [];
  const start = () => { const [t, m] = team(Z); G = new Rush(Object.assign({ team: t, rooms: ZG.rest(n), seed: Math.floor(R() * 1e9), loot: (k, l, r) => r() < ZG.DROP[l] ? ZG.item(k, l, r) : null, back: k => ZG.block(ZG.back(k)), next: () => ZG.block(n) }, m)); bot = new RushBot(G, skill, R); }, again = x => { const [t, m] = team(Z); G.restat(t, Object.assign(m, x)); };
  const buy = () => { let ch = false; for (let i = 0; i < 300; i++) { let best = null, bs = 0; const p0 = ZG.power(Z); for (const k of ['atk', 'hp', 'crit', 'cdmg', 'gold', 'spd', 'regen']) { const l = ZG.trOf(Z, k); if (Z.n1 < ZG.TR[k].at || l >= ZG.TR[k].max) continue; const c = ZG.trCost(k, l); if (c > Z.p) continue; Z.tr[k] = l + 1; const d = (ZG.power(Z) - p0 + (k === 'gold' || k === 'regen' ? p0 * .006 : 0)) / c; Z.tr[k] = l; if (d > bs) { bs = d; best = k; } } if (!best) break; Z.p -= ZG.trCost(best, ZG.trOf(Z, best)); Z.tr[best] = ZG.trOf(Z, best) + 1; ch = true; cnt.train = (cnt.train || 0) + 1; }
    for (let i = 0; i < 40; i++) { const s = ZG.SLOT[Math.floor(R() * 6)], u = Z.su[s] || 0; if (Z.eq[s] && Z.dust >= ZG.upCost(u)) { Z.dust -= ZG.upCost(u); Z.su[s] = u + 1; ch = true; } } for (const id of Z.team) if (ZG.canEvolve(Z, id)) { const c = Z.c[id], f = (c.f || 1) + 1; Z.volt -= ZG.EV[f].v; c.f = f; mark('form' + f); ch = true; } if (ch) again({}); };
  start(); while (T < min * 60) {
    bot.step(DT); G.step(DT); T += DT; if (T - last > 3) { last = T; buy(); } if (G.farm && !G.down && T > wait && ZG.power(Z) > bt * 1.22) G.onward();
    if (!(isFinite(G.h.x) && isFinite(G.h.y) && isFinite(G.h.hp)) && bad.length < 3) bad.push('hero ' + G.h.x + ' ' + G.h.y + ' ' + G.h.hp + ' at ' + T.toFixed(1)); for (const e of G.E) if (!(isFinite(e.x) && isFinite(e.y)) && bad.length < 3) bad.push('foe ' + e.id + ' at ' + T.toFixed(1));
    for (const e of G.ev) { cnt[e.k] = (cnt[e.k] || 0) + 1; if (e.k === 'exp') { if (ZG.gain(Z, e.v)) again({ heal: .3 }); } else if (e.k === 'pearl') Z.p += e.v; else if (e.k === 'gear') { if (ZG.itemScore(Z, e.it) > 0) { if (Z.eq[e.it.s]) Z.dust += ZG.dust(Z.eq[e.it.s]); Z.eq[e.it.s] = e.it; cnt.worn = (cnt.worn || 0) + 1; } else Z.dust += ZG.dust(e.it); } else if (e.k === 'block') { const b = ZG.block(e.n); Z.volt += b.boss ? 10 + ZG.chap(e.n) * 10 : b.b === 5 ? 5 : .4; if (!e.farm) { mark('b' + e.n); n = e.n + 1; Z.n1 = Math.max(Z.n1, n); if (n === 5 && Z.team.length < 2) { Z.c.torafugu = { s: 1, n: 0, f: 1 }; Z.team.push('torafugu'); again({}); } if (n === 11 && Z.team.length < 3) { Z.c.mizudako = { s: 1, n: 0, f: 1 }; Z.team.push('mizudako'); } } } else if (e.k === 'fail') { bt = ZG.power(Z); wait = T + 20; } else if (e.k === 'chapter') start(); }
    G.ev.length = 0; if (o.each) o.each({ Z, G, T });
  } return { Z, n, at, cnt, bad, G };
}
/* --- one fight in one room --- */
function fight(Z, room, opt = {}) {
  const { Rush, RushBot } = L, R = rng(opt.seed || 5), [t, m] = team(Z), G = new Rush(Object.assign({ team: t, rooms: [room], seed: opt.seed || 5, once: 1 }, m, opt.o)), bot = new RushBot(G, opt.skill == null ? .6 : opt.skill, R), ev = {}; let T = 0; while (T < (opt.max || 130)) { bot.step(DT); G.step(DT); T += DT; for (const e of G.ev) { ev[e.k] = (ev[e.k] || 0) + 1; if (e.k === 'fail') return { win: 0, T, ev, G, why: e.why }; if (e.k === 'block' && !(opt.o && opt.o.after)) return { win: 1, T, ev, G }; } G.ev.length = 0; } return { win: 0, T, ev, G, why: 'long' };
}
const duel = (A, B, skill, wit, seed) => { const { ZG } = L, b = ZG.sum(B); return fight(A, { n: 1, waves: [[['rival', 1, 'r']]], boss: true, u: { hp: 1, dmg: 1, exp: 0, pearl: 0, fury: .5 }, time: 120 }, { seed, skill, o: { rival: B.team.map(i => ZG.fighter(B, i, b)), wit } }); };
module.exports = { life, fight, duel, person, team };
