/* ===== 찌릿 — what goes on between two casts: small missions, the day's sea (the same for everyone, the same tackle,
   three casts), the fish trap that fills while you are away, and the seas of the world to open. Only sums here, no screen:
   the checks run these with node. G is what the angler owns (deepui.js keeps it). ===== */
const DPM = (() => {
  const KST = 9 * 36e5, dayKey = (ms = Date.now()) => new Date(ms + KST).toISOString().slice(0, 10), nice = n => { if (n < 50) return Math.max(5, Math.round(n / 5) * 5); const q = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / q) * q; };
  const inc = G => Math.max(45, G.inc || 0), level = G => Math.floor((G.g.line + G.g.rod + G.g.reel) / 3);
  /* --- missions: three at a time; each pays about what two rounds pay --- */
  const Q = { // how much is asked at a level, and what a finished round adds
    fish: { n: l => 5 + Math.min(10, l), add: (q, o) => q.have + (o.land ? o.fish.length : 0) },
    chain: { n: (l, G) => Math.max(2, Math.min(8, G.best.n + (l % 2))), add: (q, o) => Math.max(q.have, o.land ? o.n : 0) },
    depth: { n: (l, G) => { const m = DP_LINE[G.g.line], b = Math.min(m, Math.max(25, G.best.d * 1.25)); return nice(b * .92); }, add: (q, o) => Math.max(q.have, Math.round(o.best)) },
    perf: { n: l => 4 + Math.min(8, l >> 1), add: (q, o) => q.have + (o.stat ? o.stat.perfect : 0) },
    coin: { n: l => 40 + Math.min(16, l) * 10, add: (q, o) => q.have + (o.stat ? o.stat.coins : 0) },
    big: { n: (l, G) => nice(Math.min(1200, 30 * Math.pow(1.24, l + 1))), add: (q, o) => Math.max(q.have, o.land ? Math.max(0, ...o.fish.map(f => Math.round(f.cm))) : 0) },
    kinds: { n: l => 4 + Math.min(6, l >> 1), add: (q, o) => { q.l = q.l || []; if (o.land) for (const f of o.fish) if (!q.l.includes(f.sp.id)) q.l.push(f.sp.id); return q.l.length; } },
    deep: { n: l => 1 + Math.min(4, l >> 2), min: 6, add: (q, o) => q.have + (o.land ? o.fish.filter(f => DSPI[f.sp.id]).length : 0) }
  };
  function make(G, R = Math.random) {
    const l = level(G), used = new Set((G.q || []).map(q => q.k)), L = Object.keys(Q).filter(k => !used.has(k) && l >= (Q[k].min || 0) && k !== (G.qLast || '')), k = L[Math.floor(R() * L.length)] || 'fish', n = Q[k].n(l, G);
    if (k === 'depth' && n <= G.best.d && G.g.line < 3) { /* fine: a gentle one at the start */ }
    return { k, n, have: 0, r: nice(inc(G) * (k === 'chain' || k === 'big' || k === 'depth' ? 2.6 : 2)) };
  }
  const fill = (G, R) => { G.q = (G.q || []).filter(q => q && Q[q.k]); while (G.q.length < 3) G.q.push(make(G, R)); return G.q; };
  // a finished round (o.land: brought up) → the missions it completed; the pay is added by the caller
  function score(G, o, R) { fill(G, R); const done = []; for (const q of G.q) { q.have = Math.min(q.n, Q[q.k].add(q, o)); if (q.have >= q.n) done.push(q); } if (done.length) { G.q = G.q.filter(q => !done.includes(q)); G.qLast = done[done.length - 1].k; G.qn = (G.qn || 0) + done.length; fill(G, R); } return done; }

  /* --- the day's sea --- */
  const DAY_GEAR = { line: 9, rod: 8, reel: 8, hook: 5, bait: 6, lamp: 5 }, DAY_SEA = ['KS', 'KE', 'KJ', 'KW', 'JP', 'KS', 'TW', 'KE', 'KJ', 'ST'], TRIES = 3;
  function day(G, ms) { const k = dayKey(ms); if (!G.day || G.day.k !== k) G.day = { k, t: 0, s: 0, d: 0, n: 0 }; const h = dpHash('day', k); return { k, seed: h, rg: DAY_SEA[h % DAY_SEA.length], mo: +k.slice(5, 7) - 1, left: Math.max(0, TRIES - G.day.t), best: G.day }; }
  function dayDone(G, o, ms) { const D = day(G, ms); G.day.t++; const s = Math.round(o.total), rec = s > G.day.s; if (rec) { G.day.s = s; G.day.d = Math.round(o.best); G.day.n = o.land ? o.n : 0; } const pay = nice(inc(G) * (G.day.t === 1 ? 2.2 : .8)); return { rec, pay, left: Math.max(0, TRIES - G.day.t), k: D.k }; }

  /* --- the trap: fills for eight hours, then waits --- */
  const TRAP_H = 8;
  function trap(G, ms = Date.now()) { if (!G.trap) return { n: 0, k: 0 }; const h = Math.max(0, Math.min(TRAP_H, (ms - G.trap) / 36e5)); return { n: h < .12 ? 0 : Math.round(inc(G) * .85 * h), k: h / TRAP_H }; }
  function trapTake(G, ms = Date.now()) { const t = trap(G, ms); G.trap = ms; return t.n; }

  /* --- the seas of the world: [code, cost] --- */
  const SEAS = [['KS', 150], ['KW', 150], ['KE', 400], ['KJ', 900], ['KF', 2500], ['JP', 6000], ['TW', 14000], ['CN', 24000], ['JF', 34000], ['ST', 60000], ['CF', 80000], ['AU', 120000], ['IO', 170000], ['GM', 240000], ['FN', 300000], ['NA', 380000], ['NP', 470000], ['SA', 600000], ['FE', 700000], ['MD', 850000], ['FA', 1000000], ['FS', 1300000], ['FO', 1500000], ['FF', 1700000]];
  const kinds = rg => SP.filter(s => s.ab[rg]), seen = (G, rg) => kinds(rg).filter(s => G.dex[s.id]).length;
  const owns = (G, rg, home) => rg === home || !!(G.own && G.own[rg]);
  function open(G, rg) { const s = SEAS.find(x => x[0] === rg); if (!s || G.coin < s[1]) return false; G.coin -= s[1]; G.own = G.own || {}; G.own[rg] = 1; G.sea = rg; return true; }

  // the running average of what a round brings (missions, the trap and the day pay by it)
  const learn = (G, sum) => { G.inc = Math.round(G.inc ? G.inc * .82 + sum * .18 : sum); };
  return { dayKey, nice, inc, level, make, fill, score, day, dayDone, DAY_GEAR, TRIES, trap, trapTake, TRAP_H, SEAS, kinds, seen, owns, open, learn, Q };
})();
