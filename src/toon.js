/* ===== 찌릿 — the fighters: fish drawn like an animated film. Two hard steps of light, an ink line around everything, two
   coloured edges of neon light, eyes that glow, and a line of lightning along the side (a fish really has such a line: it
   feels electricity with it). Any fish of the guide can be drawn this way; the heroes and bosses have bodies of their own:
   blades for fins, a sail, spikes, arms, jaws. Many fish of one kind are drawn in one go (instances).
   TOON.on(gl) → { begin(VP, look), put(kind, f), flush() } ===== */
const TOON = (() => {
  const LAY = [3, 3, 2, 4], IN = 24, lerp = (a, b, t) => a + (b - a) * t, cl = v => Math.max(0, Math.min(1, v)), TAU = Math.PI * 2;
  const mk = (w, h) => FD.kit.mkCanvas(w, h);

  /* --- paper: the side picture of a body in its own measures (x to the snout, y up) + what glows, + spots of plain colour --- */
  function paper(x0, y0, x1, y1, q, strip = .09) {
    const k = q / (x1 - x0), h0 = Math.ceil((y1 - y0) * k), hs = Math.ceil(q * strip), H = h0 + hs, cv = mk(q, H), em = mk(q, H), g = cv.getContext('2d'), e = em.getContext('2d'); e.fillStyle = '#000'; e.fillRect(0, 0, q, H);
    for (const c of [g, e]) { c.lineJoin = 'round'; c.lineCap = 'round'; c.setTransform(k, 0, 0, -k, -x0 * k, y1 * k); }
    let n = 0; const raw = (c, f) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); f(c); c.restore(); };
    const P = { cv, em, g, e, k, q, H, x0, y0, x1, y1, T: (x, y) => [(x - x0) * k / q, (y1 - y) * k / H],
      sw(col, glow) { const x = 6 + 26 * n++, y = h0 + 4; raw(g, c => { c.fillStyle = col; c.fillRect(x, y, 22, hs - 8); }); if (glow) raw(e, c => { c.fillStyle = glow; c.fillRect(x, y, 22, hs - 8); }); const p = [(x + 11) / q, (y + (hs - 8) / 2) / H]; return () => p; },
      fill(c, col) { c.fillStyle = col; c.fillRect(x0, y0, x1 - x0, y1 - y0); },
      poly(c, pts, col, close = true) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); c.fillStyle = col; c.fill(); },
      line(c, pts, w, col) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w; c.stroke(); },
      grad(c, ya, yb, stops) { const G = c.createLinearGradient(0, ya, 0, yb); stops.forEach(([p, s]) => G.addColorStop(p, s)); return G; } }; return P;
  }
  // rows of numbers through a smooth curve
  function spline(K, n) { const out = []; for (let i = 0; i <= n; i++) { const f = i / n * (K.length - 1), j = Math.min(K.length - 2, Math.floor(f)), t = f - j, a = K[Math.max(0, j - 1)], b = K[j], c = K[j + 1], d = K[Math.min(K.length - 1, j + 2)]; out.push(b.map((_, q) => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } return out; }
  // a body from [x, top, bottom, half width] tail → snout
  function body(m, keys, P, o = {}) {
    const R = spline(keys, o.n || 40), n = R.length - 1, S = o.m || 22, xa = o.x0 == null ? R[0][0] : o.x0, xb = o.x1 == null ? R[n][0] : o.x1, sOf = x => cl((xb - x) / (xb - xa)), pw = o.sq || .92, keel = o.keel || 0, part = o.part || 0;
    m.grid(n, S, (u, v, i) => { const [x, a, b, w] = R[i], c = (a + b) / 2, h = Math.max(.0006, (a - b) / 2), A = v * TAU, ca = Math.cos(A), sa = Math.sin(A), y = c + h * Math.sign(ca) * Math.pow(Math.abs(ca), pw), z = Math.max(.0006, w) * Math.sign(sa) * Math.pow(Math.abs(sa), pw) * (1 - keel * Math.max(0, ca) * Math.max(0, ca)), [tu, tv] = P.T(x, lerp(c, y, .97)); return [x, y, z, tu, tv, part, o.s == null ? sOf(x) : o.s, 0, 0]; }, { wrapV: true, flip: true });
    const at = x => { let i = 0; while (i < n - 1 && R[i + 1][0] < x) i++; const t = cl((x - R[i][0]) / ((R[i + 1][0] - R[i][0]) || 1)); return R[i].map((q, j) => lerp(q, R[i + 1][j], t)); };
    return { R, sOf, at, z: (x, y) => { const [, a, b, w] = at(x), t = Math.max(-.97, Math.min(.97, (y - (a + b) / 2) / ((a - b) / 2 || 1))); return w * Math.sqrt(1 - t * t); } };
  }
  const qb = (a, b, c, t) => [0, 1, 2].map(i => (1 - t) * (1 - t) * a[i] + 2 * (1 - t) * t * b[i] + t * t * c[i]), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  /* a blade: from its root (a … b) to its tip c, both edges bowed (ca, cb), with a ridge so that the light breaks on it like on a
     sword; an ink line runs along both edges. col(t, face): the spot of colour of a facet (face 0 front half, 1 back half, 2 the edge) */
  function blade(m, o) {
    const { a, b, c } = o, th = o.th == null ? .014 : o.th, n = o.n || 8, part = o.part == null ? 1 : o.part, rd = o.ridge == null ? .42 : o.ridge, ed = o.edge || 0, s = o.s == null ? .5 : o.s, ph = o.ph || 0, mid = (p, w) => [0, 1, 2].map(i => (p[i] + c[i]) / 2 + (w ? w[i] : 0)), A = mid(a, o.ca), B = mid(b, o.cb), nr = o.nrm || nz(crs(sub(b, a), sub(c, a))), sf = typeof s === 'function' ? s : () => s;
    const L = t => qb(a, A, c, t), R = t => qb(b, B, c, t), P = (t, v, h) => { const l = L(t), r = R(t), q = h * th * Math.pow(1 - t, .55); return [0, 1, 2].map(i => lerp(l[i], r[i], v) + nr[i] * q); }, hAt = v => v <= rd ? v / rd : (1 - v) / (1 - rd);
    const strips = ed ? [[0, rd, 0], [rd, 1 - ed, 1], [1 - ed, 1, 2]] : [[0, rd, 0], [rd, 1, 1]];
    for (const sd of [1, -1]) for (const [v0, v1, face] of strips) for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, p0 = P(t0, v0, hAt(v0) * sd), q0 = P(t0, v1, hAt(v1) * sd), p1 = P(t1, v0, hAt(v0) * sd), q1 = P(t1, v1, hAt(v1) * sd), al = sub([0, 1, 2].map(j => p1[j] + q1[j]), [0, 1, 2].map(j => p0[j] + q0[j])); let N = nz(crs(al, sub(q0, p0))); if (dt3(N, nr) * sd < 0) N = N.map(x => -x); const uv = o.col((t0 + t1) / 2, face)(), base = m.n; for (const [w, t] of [[p0, t0], [q0, t0], [q1, t1], [p1, t1]]) m.p(w[0], w[1], w[2], N[0], N[1], N[2], uv[0], uv[1], part, sf(w[0]), t, ph); m.quad(base, base + 1, base + 2, base + 3);
    }
    if (o.ink) { const w = o.line == null ? .011 : o.line, iv = o.ink(); for (const [E, O] of [[L, R], [R, L]]) { const base = m.n; for (let i = 0; i <= n; i++) { const t = i / n, p = E(t), q = O(t); let d = sub(p, q); if (t > .97) d = sub(c, E(.9)); d = nz(d); const W = w * (1 - .25 * t) * (t > .97 ? 2.2 : 1); for (const f of [0, 1]) m.p(p[0] + d[0] * W * f, p[1] + d[1] * W * f, p[2] + d[2] * W * f, nr[0], nr[1], nr[2], iv[0], iv[1], part, sf(p[0]), t, ph); } for (let i = 0; i < n; i++) { const k = base + i * 2; m.quad(k, k + 1, k + 3, k + 2); } } }
  }
  /* a sail: ribs with skin between them, folded like a fan (every fold catches the light another way) and torn at the edge */
  function sail(m, o) {
    const N = o.ribs * 2, part = o.part == null ? 7 : o.part, nv = 3, pl = o.pleat == null ? .012 : o.pleat, col = []; for (let i = 0; i <= N; i++) { const u = i / N, rib = i % 2 === 0, b = o.base(u), t0 = o.tip(u), nt = rib ? 1 : 1 - (typeof o.notch === 'function' ? o.notch(u) : o.notch == null ? .16 : o.notch), t = [0, 1, 2].map(j => lerp(b[j], t0[j], nt)), r = []; for (let v = 0; v <= nv; v++) { const f = v / nv; r.push([lerp(b[0], t[0], f), lerp(b[1], t[1], f), lerp(b[2], t[2], f) + (rib ? 1 : -1) * pl * (.35 + .65 * f), f, b]); } col.push(r); }
    for (const sd of [1, -1]) for (let i = 0; i < N; i++) { const base = m.n, A = col[i], B = col[i + 1]; let Nn = nz(crs(sub(B[1], A[1]), sub(A[nv], A[0]))); if (Nn[2] * sd < 0) Nn = Nn.map(x => -x); for (let v = 0; v <= nv; v++) for (const c of [A, B]) { const p = c[v], [tu, tv] = o.uv(p[0], p[1], v / nv); m.p(p[0], p[1], p[2] + sd * .0012, Nn[0], Nn[1], Nn[2], tu, tv, part, o.s ? o.s(p[0]) : .3, p[3], p[1] - p[4][1]); } for (let v = 0; v < nv; v++) { const k = base + v * 2; m.quad(k, k + 1, k + 3, k + 2); } }
    if (o.ink) { const w = o.line == null ? .012 : o.line, iv = o.ink(), E = [col[0][0]].concat(col[0].slice(1, nv), col.map(c => c[nv]), col[N].slice(0, nv).reverse()), base = m.n; let cx = 0, cy = 0; E.forEach(p => { cx += p[0] / E.length; cy += p[1] / E.length; }); E.forEach((p, i) => { const a = E[Math.max(0, i - 1)], b = E[Math.min(E.length - 1, i + 1)]; let dx = b[1] - a[1], dy = a[0] - b[0]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (dx * (p[0] - cx) + dy * (p[1] - cy) < 0) { dx = -dx; dy = -dy; } for (const f of [0, 1]) m.p(p[0] + dx * w * f, p[1] + dy * w * f, p[2], 0, 0, 1, iv[0], iv[1], part, o.s ? o.s(p[0]) : .3, p[3], p[1] - p[4][1]); }); for (let i = 0; i < E.length - 1; i++) { const k = base + i * 2; m.quad(k, k + 1, k + 3, k + 2); } }
  }
  function cone(m, p, d, len, r, col, o = {}) { // a spike with flat sides; col(0): the lower part, col(1): its tip
    d = nz(d); const n = o.n || 5, a = nz(crs(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), b = crs(d, a), part = o.part == null ? 5 : o.part, cut = o.cut == null ? .55 : o.cut, at = (f, t) => { const R = r * (1 - f); return [0, 1, 2].map(j => p[j] + d[j] * len * f + (a[j] * Math.cos(t) + b[j] * Math.sin(t)) * R); };
    for (let i = 0; i < n; i++) { const A = i / n * TAU, B = (i + 1) / n * TAU, mid = [0, 1, 2].map(j => a[j] * Math.cos((A + B) / 2) + b[j] * Math.sin((A + B) / 2)), N = nz([0, 1, 2].map(j => mid[j] + d[j] * r / len)); for (const [f0, f1, k] of [[0, cut, 0], [cut, 1, 1]]) { const uv = col(k)(), base = m.n; for (const [f, t] of [[f0, A], [f0, B], [f1, B], [f1, A]]) { const w = at(f, t); m.p(w[0], w[1], w[2], N[0], N[1], N[2], uv[0], uv[1], part, o.s || 0, f, len); } m.quad(base, base + 1, base + 2, base + 3); } }
  }
  // an eye: half a ball; the shader paints the angry look on it (extra = 1)
  function eyes(m, x, y, z, r, P, s = .2, flat = .7) { for (const d of [1, -1]) m.ball(x, y, d * z, r, r, r * flat, () => P.T(x, y), { half: true, dir: d, n: 10, s, extra: 1 }); }
  const zig = (x0, x1, y, h, n, k = 0) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([lerp(x0, x1, t), (typeof y === 'function' ? y(lerp(x0, x1, t)) : y) + (i % 2 ? h : -h) * (1 - k * t)]); } return p; };

  /* ===== heroes ===== */
  const turn = (m, from, a, x, y, sc = 1) => { const c = Math.cos(a), q = Math.sin(a); for (let i = from * 12; i < m.v.length; i += 12) { const v = m.v, X = v[i] * sc, Y = v[i + 1] * sc, N = v[i + 3], O = v[i + 4]; v[i] = x + X * c - Y * q; v[i + 1] = y + X * q + Y * c; v[i + 2] *= sc; v[i + 3] = N * c - O * q; v[i + 4] = N * q + O * c; } };
  const HERO = {
    // 번개칼: a sailfish. A bill like a sword, a sail like a war banner
    blade() {
      const m = new F3.Mesh(), P = paper(-.90, -.44, 1.10, .66, 1280), { g, e, T } = P, INK = '#0B0D22';
      const K = [[-.50, .028, -.028, .018], [-.44, .036, -.036, .024], [-.34, .062, -.064, .038], [-.2, .104, -.106, .06], [-.02, .142, -.140, .084], [.14, .160, -.146, .096], [.27, .152, -.126, .092], [.36, .116, -.092, .075], [.44, .066, -.054, .05], [.5, .034, -.028, .03], [.54, .016, -.012, .014]];
      P.fill(g, '#1C2170'); g.fillStyle = P.grad(g, .16, -.16, [[0, '#12144A'], [.34, '#232C9A'], [.5, '#3E6BFF'], [.52, '#DCE8FF'], [1, '#F7FAFF']]); g.fillRect(-.6, -.2, 1.2, .4);
      P.poly(g, zig(-.5, .5, x => -.012 - .05 * Math.max(0, x + .1), .026, 13).concat([[.6, -.3], [-.6, -.3]]), '#EAF1FF'); P.poly(g, zig(-.5, .5, x => -.075 - .03 * x, .018, 13).concat([[.6, -.3], [-.6, -.3]]), '#C3D2F5');
      for (let i = 0; i < 7; i++) { const x = -.36 + i * .085; P.poly(g, [[x, .2], [x + .03, .2], [x + .012, .02], [x - .012, .035]], '#0E1140'); }
      // the mask: ink from the snout past the eye to the gill
      P.poly(g, [[.56, .035], [.42, .098], [.3, .128], [.20, .085], [.135, .118], [.158, .03], [.115, -.03], [.23, -.018], [.36, -.006], [.56, -.006]], INK);
      P.line(g, [[.155, .145], [.118, .06], [.126, -.04], [.165, -.13]], .014, INK); for (let i = 0; i < 3; i++) { const L = [[.098 - i * .032, .055 - i * .004], [.087 - i * .032, .0], [.098 - i * .032, -.05 + i * .006]]; P.line(e, L, .009, '#4FEAFF'); P.line(g, L, .016, INK); P.line(g, L, .008, '#BFF8FF'); }
      const bolt = zig(-.48, .02, x => .006 - .02 * x, .024, 9); P.line(g, bolt, .022, '#0A1A5C'); P.line(e, bolt, .012, '#36E6FF'); P.line(g, bolt, .010, '#D8FBFF');
      const ink = P.sw('#080A1C'), steel = P.sw('#39446E'), edge = P.sw('#CFFBFF', '#3BE0FF'), deep = P.sw('#1A2070'), mid = P.sw('#2F45E0'), dark = P.sw('#10154C'), wht = P.sw('#EAF1FF');
      const B = body(m, K, P, { x0: -.78, x1: .54, keel: .35 }), sOf = B.sOf;
      const sx = u => lerp(.23, -.37, u), hgt = u => .37 * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + u * .84)), .62) * (1 - .25 * u) + .05, base = u => [sx(u), B.at(sx(u))[1] - .012, 0], tip = u => [sx(u) - .13 - .17 * u, B.at(sx(u))[1] + hgt(u), 0];
      { const G = g.createLinearGradient(.1, .1, -.3, .58); G.addColorStop(0, '#1A1F78'); G.addColorStop(.5, '#4B36E0'); G.addColorStop(1, '#C04DFF'); g.fillStyle = G; g.beginPath(); g.moveTo(.3, .1); for (let i = 0; i <= 20; i++) { const p = tip(i / 20); g.lineTo(p[0] + .02, p[1] + .05); } g.lineTo(-.5, .03); g.closePath(); g.fill();
        for (let i = 0; i <= 11; i++) { const a = base(i / 11), b = tip(i / 11); P.line(g, [a, b], .012, '#0D103F'); P.line(e, [[lerp(a[0], b[0], .55), lerp(a[1], b[1], .55)], b], .006, '#2FD9FF'); }
        const R = FD.seeded(7); for (let i = 0; i < 60; i++) { const u = .04 + R() * .92, a = base(u), b = tip(u), f = .25 + R() * .6; g.fillStyle = '#0D103F'; g.beginPath(); g.arc(lerp(a[0], b[0], f), lerp(a[1], b[1], f), .006 + R() * .006, 0, TAU); g.fill(); } }
      sail(m, { ribs: 11, base, tip, notch: .17, pleat: .013, uv: (x, y) => T(x, y), ink, s: sOf });
      const F = (a, b, c, ca, cb, c0, c1, o = {}) => blade(m, Object.assign({ a, b, c, ca, cb, th: .02, edge: .16, nrm: [0, 0, 1], col: (t, f) => f === 2 ? edge : f ? c1 : c0, ink, s: sOf }, o));
      // tail: two long blades, wide at the root
      F([-.43, .04, 0], [-.56, -.004, 0], [-.86, .42, 0], [-.05, -.02, 0], [.09, -.03, 0], mid, deep, { n: 10, th: .026 }); F([-.43, -.04, 0], [-.56, .004, 0], [-.82, -.37, 0], [-.045, .02, 0], [.085, .03, 0], mid, deep, { n: 10, th: .026 });
      F([-.35, .06, 0], [-.44, .038, 0], [-.55, .15, 0], [0, .02, 0], [.02, 0, 0], mid, deep, { th: .012, edge: 0 }); F([-.20, -.095, 0], [-.36, -.058, 0], [-.45, -.27, 0], [.01, -.03, 0], [.05, 0, 0], mid, deep, { th: .016 }); F([.12, -.138, 0], [.05, -.138, 0], [-.18, -.40, 0], [.02, -.02, 0], [.035, 0, 0], edge, wht, { th: .01, edge: 0 });
      for (const d of [1, -1]) blade(m, { a: [.12, -.05, d * .082], b: [.0, -.07, d * .074], c: [-.30, -.17, d * .30], ca: [.02, .0, d * .05], cb: [.03, -.01, 0], th: .014, edge: .16, part: 2, ph: d, col: (t, f) => f === 2 ? edge : f ? dark : mid, ink, s: sOf });
      // the bill: a long sword, dark above, light below
      blade(m, { a: [.47, .042, 0], b: [.47, -.034, 0], c: [1.07, .004, 0], ca: [0, .004, 0], cb: [0, -.004, 0], th: .024, nrm: [0, 0, 1], ridge: .56, part: 0, s: 0, line: .010, ink, n: 6, col: (t, f) => f ? edge : steel });
      blade(m, { a: [.40, .072, 0], b: [.44, -.046, 0], c: [.64, .014, 0], ca: [0, .016, 0], cb: [0, -.016, 0], th: .05, nrm: [0, 0, 1], ridge: .5, part: 0, s: 0, line: .004, ink, n: 6, col: (t, f) => f ? dark : deep });
      eyes(m, .285, .056, B.z(.285, .056) - .012, .052, P, B.sOf(.285), .5);
      return { m, cv: P.cv, em: P.em, box: [-.88, -.42, 1.08, .58], glow: [.27, .92, 1], eye: [.62, .97, 1], len: 1.3, face: [.28, .03] };
    },
    // 가시폭탄: a puffer. A ball of anger
    bomb() {
      const m = new F3.Mesh(), P = paper(-.72, -.56, .66, .66, 1024), { g, e, T } = P, INK = '#160818', R = .40;
      P.fill(g, '#FF3E8E'); g.fillStyle = P.grad(g, .42, -.42, [[0, '#C81468'], [.3, '#FF3E8E'], [.62, '#FF6FA8'], [.63, '#FFF3F6'], [1, '#FFFFFF']]); g.fillRect(-.6, -.5, 1.2, 1);
      P.poly(g, zig(-.5, .5, x => -.09 - .05 * Math.cos(x * 3), .03, 12).concat([[.6, -.6], [-.6, -.6]]), '#FFF4F7'); P.poly(g, zig(-.5, .5, x => -.24 - .03 * Math.cos(x * 3), .022, 12).concat([[.6, -.6], [-.6, -.6]]), '#F3CFE0');
      for (const [x, w, y0] of [[-.30, .07, -.02], [-.16, .085, .04], [-.015, .085, .1]]) P.poly(g, [[x, .5], [x + w, .5], [x + w * .55, .27], [x + w * .95, .25], [x + w * .3, y0], [x + w * .38, .16], [x - .02, .19]], INK);
      const bolt = zig(-.42, -.06, -.04, .03, 5); P.line(g, bolt, .032, '#7A0E45'); P.line(e, bolt, .015, '#FF5FA8'); P.line(g, bolt, .012, '#FFE3F0');
      // the face: a dark brow over the eye, a scar, a wide mouth full of teeth
      P.poly(g, [[.42, .15], [.33, .245], [.13, .275], [.045, .175], [.11, .075], [.24, .035], [.37, .065]], INK); P.line(g, [[.115, .045], [.065, -.035]], .012, '#7A0E45'); P.line(g, [[.127, -.01], [.055, .012]], .008, '#7A0E45');
      P.poly(g, [[.44, -.02], [.30, -.045], [.155, -.015], [.115, .012], [.125, -.05], [.20, -.125], [.31, -.15], [.44, -.13]], INK); { const up = [], dn = []; for (let i = 0; i < 6; i++) { const x = .165 + i * .045; up.push([[x, -.028 - .012 * Math.sin(i)], [x + .043, -.036], [x + .021, -.082]]); dn.push([[x + .02, -.128 - .006 * i], [x + .062, -.134], [x + .041, -.088]]); } for (const q of up.concat(dn)) P.poly(g, q, '#FFFFFF'); }
      const ink = P.sw('#12061A'), pink = P.sw('#FF3E8E'), plum = P.sw('#4A1240'), edge = P.sw('#FFD3E6', '#FF4C9C'), wht = P.sw('#FFFFFF'), dark = P.sw('#8E1452');
      const K = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12), x = Math.cos(a) * R * .98, r = Math.pow(Math.sin(a), .92) * R; K.push([x, r * .97 + .005, -r * 1.0, r * .96]); } const B = body(m, K, P, { x0: -.62, x1: .42, n: 34, m: 28, sq: 1 }), sOf = B.sOf;
      const n = 84, gold = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, r = Math.sqrt(1 - y * y), a = i * gold, d = [Math.cos(a) * r, y, Math.sin(a) * r]; if (d[0] > .55 || (d[0] > .12 && d[1] > -.42 && d[1] < .74 && Math.abs(d[2]) > .3) || (Math.abs(d[2]) < .22 && d[0] < -.75) || (Math.abs(d[2]) < .3 && d[1] > .55)) continue; const up = Math.max(0, d[1]), len = .13 + .09 * up + .02 * Math.sin(i * 5), p = d.map(v => v * R * .97); cone(m, p, [d[0] - .35, d[1], d[2]], len, .032 + .008 * up, k => k ? edge : (d[1] < -.3 ? pink : plum), { s: sOf(p[0]) }); }
      // a crest of big spikes
      for (let i = 0; i < 6; i++) { const a = .98 + i * .29, p = [Math.cos(a) * R * .95, Math.sin(a) * R * .95, 0]; blade(m, { a: [p[0] + .062, p[1] - .02, 0], b: [p[0] - .066, p[1] - .02, 0], c: [p[0] - .13 - i * .014, p[1] + .235 - Math.abs(i - 2) * .026, 0], ca: [.016, .02, 0], cb: [.03, 0, 0], th: .034, nrm: [0, 0, 1], part: 1, line: .010, ink, col: (t, f) => t > .6 ? edge : f ? dark : pink, s: sOf(p[0]) }); }
      for (const [y, c] of [[.05, [-.70, .21, 0]], [0, [-.75, 0, 0]], [-.05, [-.70, -.21, 0]]]) blade(m, { a: [-.36, y + .06, 0], b: [-.36, y - .06, 0], c, th: .02, nrm: [0, 0, 1], line: .010, ink, col: (t, f) => t > .7 ? edge : f ? dark : pink, s: sOf });
      for (const d of [1, -1]) for (const [q, c] of [[.045, [-.20, .05, d * .50]], [0, [-.235, -.05, d * .52]], [-.045, [-.20, -.15, d * .49]]]) blade(m, { a: [.0, -.08 + q + .034, d * R * .95], b: [-.03, -.08 + q - .034, d * R * .95], c, th: .012, part: 2, ph: d, line: .009, ink, col: (t, f) => t > .66 ? edge : f ? dark : pink, s: .4 });
      eyes(m, .235, .155, .255, .105, P, .2, .5);
      return { m, cv: P.cv, em: P.em, box: [-.72, -.46, .5, .66], glow: [1, .3, .62], eye: [1, .93, .52], len: 1.0, swell: .34, face: [.2, .1] };
    },
    // 팔방주먹: an octopus with a head band. Only the head and the shoulders are here; its eight arms are tubes that the stage moves
    fists() {
      const m = new F3.Mesh(), P = paper(-.72, -.40, .52, .56, 1024), { g, e, T } = P, INK = '#0E0722';
      // drawn lying (x forward), then leaned back
      const K = [[-.60, .02, -.02, .02], [-.585, .12, -.12, .11], [-.52, .225, -.215, .195], [-.40, .295, -.275, .255], [-.26, .315, -.285, .270], [-.11, .29, -.255, .245], [.02, .225, -.205, .20], [.11, .175, -.19, .168], [.20, .165, -.20, .165], [.29, .125, -.18, .14], [.345, .05, -.11, .085], [.36, -.02, -.05, .02]];
      P.fill(g, '#6B2BFF'); g.fillStyle = P.grad(g, .32, -.30, [[0, '#4312B8'], [.35, '#6B2BFF'], [.72, '#9A62FF'], [1, '#D8C2FF']]); g.fillRect(-.8, -.5, 1.4, 1);
      const RR = FD.seeded(11); for (let i = 0; i < 24; i++) { const x = -.56 + RR() * .5, y = -.02 + RR() * .28, r = .014 + RR() * .026; P.poly(g, [[x - r, y], [x, y + r * 1.5], [x + r, y], [x, y - r * 1.5]], '#3A0FA0'); }
      const ink = P.sw('#0A0518'), vio = P.sw('#6B2BFF'), lil = P.sw('#B892FF'), lime = P.sw('#EEFFC2', '#C6FF3A'), dark = P.sw('#2A0C78'), blk = P.sw('#1B1738');
      // the head band across the brow, with the sign of lightning
      P.poly(g, [[.085, .30], [.20, .26], [.165, .06], [.175, -.10], [.13, -.30], [.02, -.30], [.055, -.10], [.045, .06]], '#14112C'); P.line(g, [[.20, .26], [.168, .06], [.178, -.10], [.135, -.30]], .012, '#E8FFB0'); P.line(e, [[.20, .26], [.168, .06], [.178, -.10], [.135, -.30]], .010, '#B6FF2E'); P.line(g, [[.085, .30], [.045, .06], [.055, -.10], [.02, -.30]], .008, '#8FCB1E');
      const bz = [[.150, .20], [.075, .085], [.112, .092], [.078, -.01], [.158, .115], [.118, .108]]; P.poly(e, bz, '#C6FF3A'); P.poly(g, bz, '#F4FFD8');
      // brow round the eye, the line of lightning on the mantle
      P.poly(g, [[.35, .075], [.30, .13], [.215, .135], [.19, .03], [.205, -.075], [.29, -.095], [.35, -.05]], INK); const bolt = zig(-.55, -.02, x => .02 - .1 * (x + .3), .034, 7); P.line(g, bolt, .034, '#2A0C78'); P.line(e, bolt, .016, '#B7FF2E'); P.line(g, bolt, .013, '#F2FFD0');
      body(m, K, P, { x0: -.9, x1: .36, n: 40, m: 28, sq: 1 });
      eyes(m, .275, .012, .128, .078, P, .2, .55);
      turn(m, 0, -.62, .0, .20, 1);
      // the shoulders: a soft ring from which the arms come
      m.ball(.10, -.045, 0, .19, .13, .18, (x, y) => y < -.35 ? lil() : vio(), { n: 12, extra: 0, s: .2 });
      return { m, pp: { vio, lil, lime }, cv: P.cv, em: P.em, box: [-.70, -.4, .6, .78], glow: [.72, 1, .2], eye: [.86, 1, .45], len: 1.1, arms: 8, hip: [.10, -.06], armC: { c: [.42, .17, 1], d: [.20, .06, .55], l: [.80, .62, 1], g: [.72, 1, .2] }, face: [.18, .1] };
    }
  };

  HERO.fists2 = () => {
    const r = HERO.fists(), m = r.m, P = r.pp, vio = P.vio, lil = P.lil, lime = P.lime; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, ca = Math.cos(a), sa = Math.sin(a), pts = []; for (let j = 0; j <= 16; j++) { const t = j / 16, R = .10 + .42 * Math.pow(t, .8), w = Math.sin(t * 4.4 + i * 1.9) * .05 * t; pts.push([.10 + ca * R + w, -.08 - .34 * Math.sin(t * 1.7) + .16 * t * t * (i % 2 ? 1.5 : .6), sa * R * .8, lerp(.064, .030, t) + (t > .84 ? .036 * Math.sin((t - .84) / .16 * Math.PI * .72) : 0)]); } m.tube(pts, 10, (u, v) => (v > .32 && v < .62 && u < .8 ? lil : vio)(), { part: 3, ph: i * 1.7, fl: .5, s: .4 }); const e = pts[16]; m.ball(e[0], e[1], e[2], .062, .058, .062, () => vio(), { n: 7, part: 3, s: .5, ph: i * 1.7, extra: .5 }); }
    r.box = [-.70, -.52, .72, .78]; return r;
  };

  /* ===== big ones ===== */
  const BOSS = {
    // 네온 이빨: a white shark with neon in its gums, full of old scars and broken harpoons
    shark() {
      const m = new F3.Mesh(), P = paper(-1.02, -.5, .66, .52, 1536), { g, e, T } = P, INK = '#080A14';
      const K = [[-.70, .032, -.03, .02], [-.62, .04, -.036, .03], [-.5, .066, -.06, .042], [-.34, .112, -.108, .078], [-.14, .162, -.158, .118], [.06, .188, -.176, .14], [.22, .182, -.150, .142], [.34, .160, -.090, .130], [.44, .126, -.035, .108], [.52, .086, .0, .078], [.585, .046, .008, .044], [.615, .026, .014, .012]];
      P.fill(g, '#2B3550'); g.fillStyle = P.grad(g, .2, -.2, [[0, '#141B30'], [.3, '#2B3856'], [.52, '#4A5E88'], [1, '#6D82AC']]); g.fillRect(-1.1, -.4, 1.8, .8);
      P.poly(g, zig(-.75, .62, x => -.035 + .03 * Math.max(0, x), .017, 19).concat([[.8, -.5], [-.9, -.5]]), '#E9EEFB'); P.poly(g, zig(-.75, .5, x => -.105, .013, 17).concat([[.7, -.5], [-.9, -.5]]), '#BECBE8');
      for (let i = 0; i < 5; i++) { const x = .19 - i * .034, L = [[x + .012, .055], [x - .008, -.02], [x + .004, -.095]]; P.line(g, L, .017, INK); P.line(e, L, .008, '#FF2E63'); }
      for (const L of [[[-.1, .15], [-.03, .07], [-.05, .02]], [[-.05, .155], [.02, .085]], [[-.36, .06], [-.28, .01], [-.31, -.03]], [[.33, .14], [.40, .10]], [[.37, .138], [.43, .105]]]) { P.line(g, L, .02, '#0B0F1E'); P.line(e, L, .007, '#FF2E63'); P.line(g, L, .006, '#FFC4D4'); }
      const R = FD.seeded(5); for (let i = 0; i < 40; i++) { const x = -.6 + R() * 1.1, y = .02 + R() * .13; P.line(g, [[x, y], [x - .02 - R() * .03, y + .008]], .004, 'rgba(10,14,28,.55)'); }
      P.poly(g, [[.50, .068], [.44, .10], [.36, .108], [.325, .07], [.335, .03], [.42, .028]], INK);
      const bolt = zig(-.66, .08, x => .02, .018, 13); P.line(g, bolt, .018, '#0B0F1E'); P.line(e, bolt, .009, '#FF2E63'); P.line(g, bolt, .007, '#FFD0DC');
      const ink = P.sw('#05060C'), slate = P.sw('#3E5080'), dark = P.sw('#1A2238'), neon = P.sw('#FFD9E3', '#FF3A6E'), tooth = P.sw('#FFFFFF', '#5A2032'), gum = P.sw('#3B0616', '#5A0418'), wht = P.sw('#DCE5F7'), rust = P.sw('#6A7690'), throat = P.sw('#12020A');
      const B = body(m, K, P, { x0: -.95, x1: .62, n: 46, m: 26, keel: .22 }), sOf = B.sOf;
      // the mouth: a hollow under the snout, a lower jaw that swings (part 6) and two rows of neon teeth
      const jw = x => .098 * Math.sqrt(cl(1 - Math.pow((x - .22) / .30, 2))), upY = x => -.085 + .30 * Math.max(0, x - .30);
      m.grid(10, 8, (u, v) => { const x = lerp(.235, .50, u), z = (v * 2 - 1) * jw(x) * .96; return [x, upY(x) - .004 + .03 * (1 - Math.pow(v * 2 - 1, 2)), z, ...throat(), 0, sOf(x), 0, 0]; }, { flip: false });
      const JK = [[.17, -.10, -.165, .115], [.24, -.098, -.168, .112], [.32, -.092, -.152, .098], [.40, -.078, -.122, .074], [.455, -.064, -.094, .046], [.485, -.056, -.07, .012]]; body(m, JK, { T: (x, y) => y > -.099 ? gum() : wht() }, { part: 6, s: sOf(.3), n: 14, m: 14, sq: .8 });
      for (let i = 0; i < 11; i++) for (const d of [1, -1]) { const t = i / 10, x = lerp(.25, .492, t), z = jw(x) * .9 * d; if (Math.abs(z) < .006 && d < 0) continue; cone(m, [x, upY(x) + .006, z], [.12, -1, d * .12], .056 - .014 * Math.abs(t - .6), .0135, k => k ? tooth : neon, { n: 4, part: 0, s: sOf(x), cut: .3 }); const x2 = lerp(.255, .47, t), z2 = d * lerp(.098, .02, Math.pow(t, 2)); cone(m, [x2, -.088 + .034 * t, z2], [.05, 1, -d * .1], .046, .012, k => k ? tooth : neon, { n: 4, part: 6, s: sOf(.3), cut: .3 }); }
      const F = (a, b, c, ca, cb, th = .022, o = {}) => blade(m, Object.assign({ a, b, c, ca, cb, th, nrm: [0, 0, 1], line: .009, ink, col: (t, f) => f ? dark : slate, s: sOf, n: 10 }, o));
      F([.10, .172, 0], [-.12, .160, 0], [-.155, .45, 0], [.03, .02, 0], [.065, -.02, 0], .036); F([-.40, .085, 0], [-.47, .06, 0], [-.52, .13, 0], [0, .01, 0], [.015, 0, 0], .012); F([-.36, -.10, 0], [-.45, -.07, 0], [-.52, -.16, 0], [0, -.01, 0], [.015, 0, 0], .012);
      F([-.62, .046, 0], [-.755, -.006, 0], [-1.0, .39, 0], [-.045, -.02, 0], [.09, -.03, 0], .03); F([-.62, -.044, 0], [-.755, .006, 0], [-.90, -.30, 0], [-.03, .015, 0], [.06, .02, 0], .028);
      for (const d of [1, -1]) blade(m, { a: [.13, -.10, d * .125], b: [-.07, -.115, d * .12], c: [-.22, -.27, d * .52], ca: [.04, .01, d * .05], cb: [.035, -.005, 0], th: .024, part: 2, ph: d, line: .010, ink, col: (t, f) => t > .78 ? dark : f ? wht : slate, s: sOf });
      m.tube([[-.17, .10, .03, .008], [-.24, .24, .06, .008], [-.33, .42, .10, .008]], 6, () => rust(), { part: 0, s: sOf(-.2) }); cone(m, [-.33, .42, .10], [-.5, 1, .2], .06, .02, () => neon, { part: 0, s: sOf(-.2), n: 4 });
      eyes(m, .395, .066, B.z(.395, .066) - .014, .040, P, sOf(.395), .55);
      return { m, cv: P.cv, em: P.em, box: [-1.0, -.42, .64, .46], glow: [1, .18, .39], eye: [1, .3, .48], len: 1.5, hinge: [.20, -.085], face: [.36, .02] };
    }
  };

  /* ===== the picture ===== */
  const VS = `
in vec3 aP; in vec3 aN; in vec2 aUV; in vec4 aA; in vec4 i0; in vec4 i1; in vec4 i2; in vec4 i3; in vec4 i4; in vec4 i5;
uniform mat4 uVP; uniform float uT, uOut, uSwell, uSoft; uniform vec2 uHinge;
out vec3 vN, vW, vO, vL; out vec2 vUV; out vec4 vA; flat out vec4 vI4, vI5;
void main() {
  vec3 p = aP, n = aN; float part = aA.x, s = aA.y, k = aA.z, amp = i2.x, bend = i2.z, pose = i2.w, puff = i3.z, seed = i5.w;
  if (part > 6.5) { p.y -= aA.w * (1. - pose); p.z += sin(uT * 7. + p.x * 11. + seed) * .022 * k; }
  else if (part > 5.5) { float a = -pose * .62, c = cos(a), q = sin(a); vec2 d = p.xy - uHinge; p.xy = uHinge + vec2(d.x * c - d.y * q, d.x * q + d.y * c); n.xy = vec2(n.x * c - n.y * q, n.x * q + n.y * c); }
  else if (part > 4.5) { p -= normalize(p) * aA.w * k * (1. - mix(.42, 1.25, puff)); }
  else if (part > 2.5) { float w = uT * 2.6 + aA.w + seed, f = k * k; p += f * vec3(.02 * sin(w * .7 - k * 3.), .09 * sin(w - k * 4.2), .08 * cos(w * .83 - k * 3.6)); }
  else if (part > 1.5) { float b = sin(uT * 5.5 + i3.w + seed) * .55 + i3.w * .0; p.y += k * b * .15; p.z += aA.w * k * b * .05; }
  else if (part > .5) { if (abs(aA.w) > 4.5) p.z += sin(uT * 3.6 + p.x * 5. + seed) * pow(abs(p.y) * 2., 1.7) * .16; else if (abs(aA.w) > 3.5) p.z += sin(uT * 4.4 - s * 5.) * .02 * smoothstep(.1, .34, abs(p.y)); else p.z += sin(uT * 7. + aA.w - p.x * 11. + seed) * .014 * k; }
  p *= 1. + puff * uSwell;
  float am = amp * (.06 + .94 * s * s) * uSoft, ph = i2.y * s - i1.w, b = s - .3, dz = am * sin(ph) + bend * b * b * sign(b), dd = amp * uSoft * 1.88 * s * sin(ph) + am * i2.y * cos(ph) + 2. * bend * abs(b);
  p.z += dz; n = normalize(vec3(n.x + dd * n.z, n.y, n.z - dd * n.x));
  p *= vec3(i3.x, i3.y, i3.y); vL = aN; vO = aP;
  float cy = cos(i1.x), sy = sin(i1.x), cp = cos(i1.y), sp = sin(i1.y), cr = cos(i1.z), sr = sin(i1.z);
  mat3 R = mat3(cy * cp, sp, -sy * cp, -cy * sp * cr + sy * sr, cp * cr, sy * sp * cr + cy * sr, cy * sp * sr + sy * cr, -cp * sr, -sy * sp * sr + cy * cr);
  vN = R * n; vW = i0.xyz + R * p * i0.w + normalize(vN) * uOut; vUV = aUV; vA = aA; vI4 = i4; vI5 = i5; gl_Position = uVP * vec4(vW, 1.);
}`;
  const FS = `
in vec3 vN, vW, vO, vL; in vec2 vUV; in vec4 vA; flat in vec4 vI4, vI5; out vec4 o;
uniform sampler2D uTex, uEm; uniform vec3 uCam, uKey, uKeyC, uShade, uRimA, uRimB, uFog, uEye, uGlow, uInk; uniform vec4 uFogD; uniform float uT, uOut, uBoost, uAuto, uDot, uK, uCute, uAw, uGold;
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float crack(vec2 p) { vec2 n = floor(p), f = fract(p), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + vec2(h1(n + g), h1(n + g + 17.3)) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } } md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + vec2(h1(n + g), h1(n + g + 17.3)) - f; if (dot(mr - r, mr - r) > .00001) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }
void main() {
  float part = vA.x, seed = vI5.w, fade = vI5.x, dis = vI5.y; vec3 N = normalize(vN), V = normalize(uCam - vW), em = vec3(0.); float edge = 0.;
  if (dis > 0.) { float q = ns(vO.xy * 15. + seed * 7.) * .75 + ns(vO.xy * 40.) * .25; if (q < dis) discard; edge = smoothstep(.11, .0, q - dis); }
  if (uOut > 0.) { // the ink line: the same body a little bigger, only its far side
    if (part > .5 && part < 1.5 || part > 6.5 || dot(N, V) > 0.) discard; vec3 c = mix(uInk, vI4.rgb * .9, vI5.z > 1.5 ? 1. : 0.); o = vec4(c * fade * uK, fade); return;
  }
  vec4 tx = texture(uTex, vUV); float a = tx.a, sheet = step(.5, part) * step(part, 1.5), line = 0.;
  if (sheet > .5 || (part > 1.5 && part < 2.5)) { vec2 d = fwidth(vUV) * 1.7; float m = min(min(texture(uTex, vUV + vec2(d.x, 0.)).a, texture(uTex, vUV - vec2(d.x, 0.)).a), min(texture(uTex, vUV + vec2(0., d.y)).a, texture(uTex, vUV - vec2(0., d.y)).a)); if (a < .2) discard; line = (1. - smoothstep(.12, .3, m)) * sheet; }
  vec3 alb = tx.rgb / max(a, .05); if (dot(N, V) < 0.) N = -N; float ndv = max(dot(N, V), 0.), lum = dot(alb, vec3(.3, .59, .11));
  alb = mix(alb, clamp((alb - lum) * 1.7 + lum * 1.18 + .03, 0., 1.), uBoost); // the guide's soft paint → clear film colours
  bool eye = part < .5 && vA.z > .5;
  float nl = dot(N, uKey), lit = smoothstep(-.03, .05, nl), deep = smoothstep(-.62, -.55, nl), hb = pow(max(dot(N, normalize(uKey + V)), 0.), 60.);
  float dt = 0.; if (uDot > 0.) { vec2 q = mat2(.707, -.707, .707, .707) * gl_FragCoord.xy / uDot; vec2 f = fract(q) - .5; dt = smoothstep(.04, -.04, length(f) - .62 * smoothstep(-.02, .42, nl)) * step(nl, .42) * step(-.02, nl); lit = max(lit * smoothstep(.38, .44, nl), dt * lit); }
  vec3 sh = alb * uShade * mix(.62, 1., deep), c = mix(sh, alb * uKeyC, lit);
  c += smoothstep(.42, .5, hb) * (.06 + .62 * lum) * lit;
  float ra = smoothstep(.40, .47, (1. - ndv) * smoothstep(-.35, .75, dot(N, normalize(vec3(.72, .42, -.35))))), rb = smoothstep(.40, .47, (1. - ndv) * smoothstep(-.35, .75, dot(N, normalize(vec3(-.8, -.38, -.35))))); if (sheet > .5) { ra *= .35; rb *= .35; }
  c = mix(c, uRimA, ra * .92); c = mix(c, uRimB, rb * .85);
  em += texture(uEm, vUV).rgb * 2.3 * (.82 + .18 * sin(uT * 9. + vO.x * 14.)) * (1. + vI5.z * .8);
  if (uAuto > .5 && part < .5 && !eye) { // a line of lightning for every fish of the guide
    float x = vO.x * 13., y = (abs(fract(x * .5) * 2. - 1.) - .5) * .034, w = abs(vO.y - .004 - y), on = smoothstep(.30, .20, vO.x) * smoothstep(-.42, -.34, vO.x) * step(abs(vN.y), .94); c = mix(c, uInk, smoothstep(.017, .012, w) * on * .75); em += uGlow * smoothstep(.008, .004, w) * on * (1.1 + 1.4 * smoothstep(.75, 1., sin(vO.x * 6. + uT * 7. + seed))); }
  if (uGold > 1.5) { // the same body in the colours of another sea: ice, black and blood, steel, thunder
    float l2 = dot(c, vec3(.3, .59, .11)); vec3 a1 = vec3(.05, .10, .30), b1 = vec3(.86, 1.10, 1.34), g1 = vec3(.45, .95, 1.35); if (uGold > 4.5) { a1 = vec3(.07, .03, .20); b1 = vec3(.62, .40, 1.25); g1 = vec3(1.5, 1.3, .30); } else if (uGold > 3.5) { a1 = vec3(.03, .06, .10); b1 = vec3(.56, .70, .86); g1 = vec3(.70, 1.5, .22); } else if (uGold > 2.5) { a1 = vec3(.035, .004, .020); b1 = vec3(.92, .10, .24); g1 = vec3(1.6, .16, .42); }
    c = mix(c, mix(a1, b1, smoothstep(.03, .70, l2)) + step(.62, l2) * .16, .90); em = g1 * dot(em, vec3(.62)); }
  else if (uGold > .5) { float l2 = dot(c, vec3(.3, .59, .11)); vec3 gd = l2 < .22 ? mix(vec3(.10, .08, .10), vec3(.62, .50, .08), l2 / .22) : mix(vec3(.62, .50, .08), vec3(1.25, 1.15, .42), min(1., (l2 - .22) / .55)); c = mix(c, gd, .92) + step(.93, sin(vO.x * 9. - vO.y * 6. - uT * 3.2)) * vec3(.9, .85, .5) * .6; em = vec3(1., .95, .4) * dot(em, vec3(.6)); }
  if (uAw > .5 && !eye) { // awakened: a black body, veins of lightning, burning edges
    float w1 = smoothstep(.060, .014, crack(vO.xy * 6.5 + seed)), w2 = smoothstep(.045, .012, crack(vO.xy * 13. - seed + 3.7)) * .5; float run = .45 + .75 * smoothstep(.55, 1., sin(vO.x * 7. + vO.y * 5. - uT * 5. + seed)); vec3 bk = vec3(.012, .014, .045) + lum * vec3(.055, .065, .17); c = mix(c, bk * (.6 + .7 * lit) + uRimA * ra * .6 + uRimB * rb * .6, sheet > .5 ? .50 : .90); em = em * 1.3 + uGlow * max(w1, w2) * run * (sheet > .5 ? .30 : 1.5) + uGlow * smoothstep(.50, .12, ndv) * .8 * (1. - sheet); }
  if (eye && uCute > .5) { // a young eye: round, dark and wet
    vec2 q = vL.xy; float r2 = length(q), wh = smoothstep(1., .94, r2), ir = smoothstep(.80, .76, length(q - vec2(.10, 0.))), hl = smoothstep(.27, .22, length(q - vec2(.02, .38))) + smoothstep(.13, .09, length(q - vec2(.36, -.18))); c = mix(vec3(.93, .97, 1.) * (lit > .5 ? 1.05 : .82), mix(uEye, vec3(.16, .34, .72), smoothstep(-.1, -.7, q.y) * .8), ir); c = mix(uInk, c, wh); c += hl * wh * 1.2; em = vec3(0.); }
  else if (eye) { // an angry eye: a slanted lid, light inside, a slit
    vec2 q = vL.xy; float lid = .34 - .62 * q.x, in1 = smoothstep(.05, -.02, q.y - lid) * smoothstep(1., .93, length(q)) * smoothstep(-.62, -.55, q.y + .12 * q.x), pu = smoothstep(.2, .14, length((q - vec2(.16, -.08)) * vec2(1.25, .72))); c = mix(uInk, uEye * .95, in1); em = uEye * in1 * (1. - pu) * (.75 + .25 * sin(uT * 5. + seed)); c = mix(c, uInk, pu * in1); }
  c = mix(c, uInk, line); em *= 1. - line; em += vI4.rgb * max(vI5.z - 1., 0.) * ra;
  c += em; float hit = vI4.a; c = mix(c, vec3(1.7), hit);
  c += edge * uGlow * 3.;
  float fg = clamp((uFogD.x - vW.z) * uFogD.y, 0., 1.); c = mix(c, uFog, fg);
  if (vI5.z < -.5) { float g = .25 + .75 * smoothstep(.25, .8, 1. - ndv) + sheet * .3; o = vec4(vI4.rgb * g * fade * uK, 0.); return; } // an after-image: only light
  o = vec4(c * fade * uK, fade);
}`;

  const kits = new WeakMap(), cache = new Map(); let form = null;
  // the model of a kind: a hero, a boss, or any fish of the guide (as { sp })
  function model(id, q = 512) {
    const key = id + ':' + q; if (cache.has(key)) { const r = cache.get(key); cache.delete(key); cache.set(key, r); return r; } let r; const at = id.indexOf('@');
    if (at > 0 && form) { r = form(id.slice(0, at), +id.slice(at + 1), q); cache.set(key, r); if (cache.size > 90) cache.delete(cache.keys().next().value); return r; }
    if (HERO[id] || BOSS[id]) { const h = (HERO[id] || BOSS[id])(), g = h.m.pack(); r = Object.assign(h, { v: g.v, i: g.i, own: 1 }); }
    else { const sp = SPI[id] || (typeof DSPI !== 'undefined' && DSPI[id]), f = F3.model(sp, q), v = new Float32Array(f.v); // bigger eyes: they carry the anger
      for (const sd of [1, -1]) { let n = 0, x = 0, y = 0, z = 0; for (let i = 0; i < v.length; i += 12) if (v[i + 8] < .5 && v[i + 10] > .5 && v[i + 2] * sd > 0) { x += v[i]; y += v[i + 1]; z += v[i + 2]; n++; } if (n) { x /= n; y /= n; z /= n; for (let i = 0; i < v.length; i += 12) if (v[i + 8] < .5 && v[i + 10] > .5 && v[i + 2] * sd > 0) { v[i] = x + (v[i] - x) * 1.75; v[i + 1] = y + (v[i + 1] - y) * 1.75; v[i + 2] = z + (v[i + 2] - z) * 1.3; } } }
      r = { v, i: f.i, cv: f.cv, em: null, box: f.box, glow: [1, .24, .52], eye: [1, .42, .62], len: f.box[2] - f.box[0], lay: f.lay, soft: f.soft, wave: f.wave, auto: !f.soft && !f.lay }; }
    cache.set(key, r); return r;
  }
  function on(gl, max = 80) {
    let k = kits.get(gl); if (k) return k; const P = GLX.prog(gl, VS, FS, ['aP', 'aN', 'aUV', 'aA', 'i0', 'i1', 'i2', 'i3', 'i4', 'i5']), u = P.u, sets = new Map(); let dark = null, look = null, VP = null, order = 0;
    function get(id, q) {
      const key = id + ':' + (q || 512); let e = sets.get(key); if (e) { sets.delete(key); sets.set(key, e); return e; } const r = model(id, q || 512), M = GLX.mesh(gl, r.v, r.i, LAY), ib = gl.createBuffer(); gl.bindVertexArray(M.v); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, max * IN * 4, gl.DYNAMIC_DRAW); for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, IN * 4, i * 16); gl.vertexAttribDivisor(4 + i, 1); } gl.bindVertexArray(null);
      if (!dark) { dark = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dark); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); }
      e = { r, M, ib, n: 0, a: new Float32Array(max * IN), tex: GLX.texture(gl, r.cv), em: r.em ? GLX.texture(gl, r.em) : dark, type: r.i instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, ord: order++ }; sets.set(key, e); return e;
    }
    k = {
      gl, model: get, has: (id, q) => sets.has(id + ':' + (q || 512)),
      // only the last n bodies stay on the graphics chip; whoever comes back is put there again
      trim(n) { for (const [key, e] of sets) { if (sets.size <= n) break; e.M.free(); gl.deleteBuffer(e.ib); gl.deleteTexture(e.tex); if (e.em !== dark) gl.deleteTexture(e.em); sets.delete(key); } },
      // look: { cam, key, keyC, shade, rimA, rimB, fog, fogD: [z where it starts, how fast], ink, line, dot, t }
      begin(vp, l) { VP = vp; look = l; for (const e of sets.values()) e.n = 0; },
      /* one fish. f: x y z s (size of its length 1) yaw pitch roll ph amp freq bend pose (sail 0–1, jaw 0–1) sx sy (stretch) puff fl tint[3] hit fade dis glow (−1: after-image, >1: aura) seed */
      put(id, f, q) { const e = get(id, q); if (e.n >= max) return; const a = e.a, j = e.n++ * IN, r = e.r, T = f.tint; a[j] = f.x; a[j + 1] = f.y; a[j + 2] = f.z || 0; a[j + 3] = f.s; a[j + 4] = f.yaw || 0; a[j + 5] = f.pitch || 0; a[j + 6] = (f.roll || 0) + (r.lay ? -1.05 : r.tilt || 0); a[j + 7] = f.ph || 0; a[j + 8] = (f.amp == null ? .06 : f.amp) * (r.lay || r.soft ? .25 : r.wave > 1.5 ? .8 : 1); a[j + 9] = (f.freq || 4.2) * (r.own ? 1 : r.wave || 1); a[j + 10] = f.bend || 0; a[j + 11] = f.pose == null ? 1 : f.pose; a[j + 12] = f.sx || 1; a[j + 13] = f.sy || 1; a[j + 14] = f.puff || 0; a[j + 15] = f.fl || 0; a[j + 16] = T ? T[0] : 1; a[j + 17] = T ? T[1] : 1; a[j + 18] = T ? T[2] : 1; a[j + 19] = f.hit || 0; a[j + 20] = f.fade == null ? 1 : f.fade; a[j + 21] = f.dis || 0; a[j + 22] = f.glow || 0; a[j + 23] = f.seed || 0; },
      flush() {
        const L = look; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uT, L.t); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uEm, 1); gl.uniform3fv(u.uCam, L.cam); const kk = nz(L.key || [-.35, .8, .55]); gl.uniform3fv(u.uKey, kk); gl.uniform3fv(u.uKeyC, L.keyC || [1.06, 1.05, 1.1]); gl.uniform3fv(u.uShade, L.shade || [.36, .34, .66]); gl.uniform3fv(u.uRimA, L.rimA || [.25, 1.3, 1.6]); gl.uniform3fv(u.uRimB, L.rimB || [1.6, .3, .8]); gl.uniform3fv(u.uFog, L.fog || [.02, .05, .12]); gl.uniform4f(u.uFogD, (L.fogD || [-3, 0])[0], (L.fogD || [-3, 0])[1], 0, 0); gl.uniform3fv(u.uInk, L.ink || [.018, .02, .05]); gl.uniform1f(u.uDot, L.dot || 0); gl.uniform1f(u.uK, L.k || 1);
        if (L.ghost) { gl.disable(gl.DEPTH_TEST); gl.depthMask(false); } else { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); const E = [...sets.values()].filter(e => e.n).sort((a, b) => a.ord - b.ord);
        for (const e of E) { const r = e.r; gl.bindVertexArray(e.M.v); gl.bindBuffer(gl.ARRAY_BUFFER, e.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, e.a, 0, e.n * IN); gl.uniform1f(u.uSwell, r.swell || 0); gl.uniform1f(u.uSoft, 1); gl.uniform2fv(u.uHinge, r.hinge || [0, 0]); gl.uniform3fv(u.uEye, r.eye); gl.uniform3fv(u.uGlow, r.glow); gl.uniform1f(u.uBoost, r.own ? 0 : 1); gl.uniform1f(u.uAuto, r.auto ? 1 : 0); gl.uniform1f(u.uCute, r.cute ? 1 : 0); gl.uniform1f(u.uAw, r.aw ? 1 : 0); gl.uniform1f(u.uGold, r.dye || (r.gold ? 1 : 0)); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, e.em); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.tex);
          if (!L.ghost) { gl.uniform1f(u.uOut, L.line || .03); gl.drawElementsInstanced(gl.TRIANGLES, r.i.length, e.type, 0, e.n); } gl.uniform1f(u.uOut, 0); gl.drawElementsInstanced(gl.TRIANGLES, r.i.length, e.type, 0, e.n); }
        gl.bindVertexArray(null);
      }
    }; kits.set(gl, k); return k;
  }
  let SH = null; const stills = new Map();
  // o: { yaw, pitch, zoom (1 = whole body), at: [x, y] of the body in the middle, pose, puff }
  function still(id, w, h, o = {}) {
    const key = [id, w, h, o.yaw || 0, o.zoom || 1, (o.at || []).join('/'), o.puff || 0, o.look || ''].join(':'); if (stills.has(key)) return stills.get(key); if (!GLX.ok()) return '';
    try {
      if (!SH || SH.gl.isContextLost()) { const c = document.createElement('canvas'), gl = GLX.get(c, { alpha: true, preserveDrawingBuffer: true }); if (!gl) return ''; SH = { c, gl, P: GLX.M.id(), V: GLX.M.id(), VP: GLX.M.id() }; }
      const { c, gl } = SH, d = Math.min(2, window.devicePixelRatio || 1), k = on(gl); c.width = Math.round(w * d); c.height = Math.round(h * d); gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const r = k.model(id, o.q).r, b = r.box, yaw = o.yaw == null ? -.42 : o.yaw, need = Math.max((b[2] - b[0]) * (Math.abs(Math.cos(yaw)) + .06) / (w / h), (b[3] - b[1]) * 1.05) / (o.zoom || 1), D = need / 2 / Math.tan(.2) + .2; GLX.M.persp(SH.P, .4, w / h, .1, 30); GLX.M.view(SH.V, 0, 0, D); GLX.M.mul(SH.VP, SH.P, SH.V);
      const cx = o.at ? o.at[0] : (b[0] + b[2]) / 2, cy = o.at ? o.at[1] : (b[1] + b[3]) / 2, m = o.mood || CITY.MOOD.night; k.begin(SH.VP, { cam: [0, 0, D], t: 1.1, line: .012 * need, rimA: m.rimA, rimB: m.rimB, shade: m.shade, key: m.key }); k.put(id, { x: -cx * Math.cos(yaw), y: -cy, z: cx * Math.sin(yaw), s: 1, yaw, pitch: o.pitch || 0, amp: .03, ph: 1.2, pose: o.pose == null ? 1 : o.pose, puff: o.puff || 0 }, o.q); k.flush(); const u = c.toDataURL('image/png'); k.trim(12); if (w * h < 3e5) stills.set(key, u); if (stills.size > 240) stills.delete(stills.keys().next().value); return u;
    } catch (e) { console.warn('still', e); return ''; }
  }
  return { on, model, still, setForm(f) { form = f; }, HERO, BOSS, paper, body, blade, sail, cone, eyes, zig, spline };
})();
