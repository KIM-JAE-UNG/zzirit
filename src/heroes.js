/* ===== 찌릿 — four more bodies of their own (the first three are in toon.js):
   train  은빛 열차, a bluefin tuna built like a bullet train      guard  철갑 기사, a barred knifejaw in armour
   volt   번개왕, a stingray with thunder on its wings             jaws   심야 등불, an anglerfish, all mouth ===== */
(() => {
  const { paper, body, blade, sail, cone, eyes, zig } = TOON, H = TOON.HERO, TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, cl = v => Math.max(0, Math.min(1, v));
  H.train = () => {
    const m = new F3.Mesh(), P = paper(-.80, -.42, .74, .46, 1280), { g, e, T } = P, INK = '#0A0F22';
    const K = [[-.50, .024, -.024, .020], [-.45, .032, -.032, .034], [-.36, .066, -.066, .05], [-.22, .122, -.120, .088], [-.04, .168, -.160, .126], [.14, .180, -.168, .140], [.30, .160, -.146, .130], [.42, .118, -.104, .100], [.52, .068, -.056, .064], [.585, .030, -.020, .032], [.60, .010, -.002, .012]];
    P.fill(g, '#1B2F66'); g.fillStyle = P.grad(g, .19, -.19, [[0, '#0E1A44'], [.30, '#1F3F8E'], [.47, '#4F86E6'], [.48, '#E4EDFB'], [.75, '#FFFFFF'], [1, '#B9C9E6']]); g.fillRect(-.7, -.25, 1.4, .5);
    // the line of the train: a band from the snout to the tail, windows with light in them
    P.poly(g, [[.60, .036], [.36, .052], [-.30, .046], [-.47, .012], [-.47, -.010], [-.30, -.012], [.36, -.014], [.60, .0]], INK); for (let i = 0; i < 9; i++) { const x = .235 - i * .060, w = .021; const q = [[x - w, .038], [x + w, .040], [x + w - .006, .002], [x - w - .006, .002]]; P.poly(e, q, '#BFE4FF'); P.poly(g, q, '#F4FBFF'); }
    P.poly(g, zig(-.48, .56, x => -.062 - .02 * x, .014, 15).concat([[.7, -.3], [-.7, -.3]]), '#D3DFF2'); P.line(g, [[.60, .005], [.45, -.034], [.30, -.05], [.10, -.055]], .011, '#2E6BFF');
    P.line(g, [[.225, .16], [.185, .07], [.19, -.03], [.225, -.13]], .014, INK); P.line(g, [[.205, .165], [.165, .07], [.17, -.03], [.205, -.135]], .008, '#6FB7FF');
    P.poly(g, [[.50, .070], [.40, .118], [.29, .125], [.255, .075], [.30, .042], [.42, .040]], INK); for (let i = 0; i < 4; i++) P.line(g, [[.10 - i * .07, .172 - i * .012], [.07 - i * .07, .105 - i * .006]], .016, '#0A1436');
    const ink = P.sw('#060918'), blue = P.sw('#2E5BD8'), deep = P.sw('#142456'), steel = P.sw('#C6D6F0'), edge = P.sw('#EAF6FF', '#8FCBFF'), lamp = P.sw('#FFFFFF', '#FFFFFF'), dark = P.sw('#0C1430');
    const B = body(m, K, P, { x0: -.80, x1: .60, keel: .25, n: 44, m: 24 }), sOf = B.sOf, F = (a, b, c, ca, cb, c0, c1, o = {}) => blade(m, Object.assign({ a, b, c, ca, cb, th: .02, edge: .14, nrm: [0, 0, 1], col: (t, f) => f === 2 ? edge : f ? c1 : c0, ink, s: sOf }, o));
    F([-.44, .036, 0], [-.55, -.004, 0], [-.76, .40, 0], [-.03, -.03, 0], [.09, -.05, 0], blue, deep, { n: 10, th: .026 }); F([-.44, -.036, 0], [-.55, .004, 0], [-.74, -.37, 0], [-.03, .03, 0], [.085, .05, 0], blue, deep, { n: 10, th: .026 });
    F([.12, .178, 0], [-.02, .170, 0], [-.10, .36, 0], [.03, .03, 0], [.035, -.03, 0], blue, deep, { th: .022 }); F([-.12, .146, 0], [-.23, .112, 0], [-.42, .42, 0], [.02, -.02, 0], [.07, -.05, 0], steel, blue, { th: .018 }); F([-.14, -.140, 0], [-.24, -.108, 0], [-.42, -.40, 0], [.02, .02, 0], [.07, .05, 0], steel, blue, { th: .018 });
    for (let i = 0; i < 5; i++) for (const q of [1, -1]) { const x = -.275 - i * .036, y = q * (.096 - i * .013); F([x + .013, y, 0], [x - .013, y - q * .004, 0], [x - .036, y + q * .036, 0], null, null, edge, edge, { th: .006, edge: 0, line: .006, n: 3 }); }
    for (const d of [1, -1]) blade(m, { a: [.15, -.045, d * .128], b: [.03, -.062, d * .124], c: [-.32, -.13, d * .36], ca: [.03, 0, d * .05], cb: [.03, -.01, 0], th: .014, edge: .16, part: 2, ph: d, col: (t, f) => f === 2 ? edge : f ? deep : blue, ink, s: sOf });
    // the lamp on the snout
    m.ball(.572, .006, 0, .034, .030, .038, () => lamp(), { n: 8, s: 0, extra: 0, part: 0 });
    eyes(m, .355, .076, B.z(.355, .076) - .014, .046, P, sOf(.355), .5);
    return { m, cv: P.cv, em: P.em, box: [-.78, -.41, .62, .44], glow: [.62, .82, 1], eye: [.86, .96, 1], len: 1.25, face: [.34, .03] };
  };
  H.guard = () => {
    const m = new F3.Mesh(), P = paper(-.76, -.50, .60, .66, 1152), { g, e, T } = P, INK = '#0D0B20';
    const K = [[-.46, .050, -.050, .030], [-.40, .066, -.066, .040], [-.30, .150, -.140, .066], [-.16, .256, -.232, .100], [.0, .312, -.278, .126], [.14, .296, -.264, .134], [.26, .234, -.206, .122], [.36, .152, -.128, .096], [.43, .082, -.070, .066], [.475, .036, -.034, .034], [.485, .010, -.012, .012]];
    P.fill(g, '#C9CFE4'); g.fillStyle = P.grad(g, .31, -.28, [[0, '#7E87AE'], [.35, '#C4CCE6'], [.7, '#F1F4FF'], [1, '#A9B1D2']]); g.fillRect(-.7, -.4, 1.3, .8);
    for (const [x, w, k] of [[-.40, .040, 0], [-.285, .052, .01], [-.155, .058, .02], [-.02, .058, .02], [.115, .052, .02]]) P.poly(g, [[x - w * .4, .36], [x + w * .75, .36], [x + w * .5, .06], [x + w * .82, .05], [x + w * .25, -.34], [x - w * .55, -.34], [x - w * .15, .02], [x - w * .5, .035]], '#15132E');
    const bolt = zig(-.42, .10, x => .012, .036, 7); P.line(g, bolt, .034, '#2A1766'); P.line(e, bolt, .015, '#9C5BFF'); P.line(g, bolt, .012, '#EBDCFF');
    // helmet: plates of steel over the head, a visor for the eye
    P.poly(g, [[.50, .035], [.40, .16], [.27, .26], [.17, .285], [.19, .10], [.165, -.06], [.21, -.235], [.33, -.17], [.44, -.085], [.50, -.03]], '#5C6592'); P.poly(g, [[.50, .035], [.40, .16], [.27, .26], [.21, .275], [.235, .12], [.33, .10], [.50, .015]], '#8B95C6'); P.line(g, [[.17, .285], [.19, .10], [.165, -.06], [.21, -.235]], .017, INK); P.line(e, [[.198, .27], [.214, .10], [.190, -.05], [.232, -.215]], .007, '#9C5BFF'); P.line(g, [[.198, .27], [.214, .10], [.190, -.05], [.232, -.215]], .007, '#D9C2FF');
    P.poly(g, [[.485, .040], [.385, .128], [.27, .150], [.245, .062], [.31, .010], [.44, .006]], INK); for (const [x, y] of [[.245, .215], [.33, .165], [.225, -.10], [.30, -.12], [.38, -.075]]) { g.fillStyle = INK; g.beginPath(); g.arc(x, y, .0125, 0, TAU); g.fill(); g.fillStyle = '#D5DBF2'; g.beginPath(); g.arc(x - .003, y + .003, .006, 0, TAU); g.fill(); }
    P.line(g, [[.475, -.036], [.41, -.050], [.35, -.040]], .013, INK);
    const ink = P.sw('#080616'), stl = P.sw('#8B95C6'), dst = P.sw('#4A527C'), edge = P.sw('#EBDCFF', '#A86BFF'), drk = P.sw('#15132E'), lgt = P.sw('#DDE3F7'), wht = P.sw('#FFFFFF');
    const B = body(m, K, P, { x0: -.74, x1: .485, keel: .12, n: 40, m: 26 }), sOf = B.sOf, F = (a, b, c, ca, cb, c0, c1, o = {}) => blade(m, Object.assign({ a, b, c, ca, cb, th: .024, edge: .16, nrm: [0, 0, 1], col: (t, f) => f === 2 ? edge : f ? c1 : c0, ink, s: sOf }, o));
    // a row of swords along the back, a fan behind
    for (let i = 0; i < 7; i++) { const x = .19 - i * .062, y = B.at(x)[1] - .012, h = .20 + .05 * Math.sin((i + .6) / 7 * Math.PI); F([x + .026, y, 0], [x - .032, y - .006, 0], [x - .10 - i * .008, y + h, 0], [.01, .01, 0], [.012, 0, 0], stl, dst, { th: .022, line: .009, n: 6 }); }
    F([-.24, .20, 0], [-.35, .11, 0], [-.46, .33, 0], [.01, .04, 0], [.05, 0, 0], drk, dst, { th: .018 }); F([-.16, -.226, 0], [-.31, -.13, 0], [-.38, -.38, 0], [.0, -.05, 0], [.05, 0, 0], drk, dst, { th: .02 }); F([.08, -.27, 0], [-.01, -.275, 0], [-.10, -.47, 0], [.02, -.02, 0], [.03, 0, 0], stl, dst, { th: .018 });
    F([-.41, .066, 0], [-.50, .0, 0], [-.72, .27, 0], [-.02, .0, 0], [.07, -.02, 0], drk, dst, { n: 9 }); F([-.41, -.066, 0], [-.50, .0, 0], [-.71, -.25, 0], [-.02, .0, 0], [.07, .02, 0], drk, dst, { n: 9 });
    // the shields: a big plate on each side
    for (const d of [1, -1]) { const z = .150 * d; blade(m, { a: [.155, .13, z * .86], b: [.150, -.175, z * .84], c: [-.20, -.03, d * .33], ca: [-.02, .10, d * .05], cb: [-.02, -.10, d * .05], th: .026, ridge: .5, edge: .14, part: 2, ph: d * .2, line: .012, col: (t, f) => f === 2 ? edge : f ? dst : stl, ink, s: sOf, n: 9 }); m.ball(.075, -.022, d * .205, .035, .035, .02, () => edge(), { n: 6, s: .4, extra: 0, part: 0, half: true, dir: d }); }
    // a beak
    for (const [y, q] of [[-.006, 1], [-.054, -1]]) cone(m, [.435, y, 0], [1, q * .05, 0], .092, .036, () => wht, { n: 6, part: 0, s: 0 });
    eyes(m, .325, .076, B.z(.325, .076) - .012, .052, P, sOf(.325), .5);
    return { m, cv: P.cv, em: P.em, box: [-.74, -.49, .54, .62], glow: [.66, .42, 1], eye: [.90, .82, 1], len: 1.05, face: [.26, .05] };
  };
  H.volt = () => {
    const m = new F3.Mesh(), P = paper(-1.16, -.66, .56, .66, 1280), { g, e, T } = P, INK = '#141005';
    // seen from above: x to the nose, y is the span of the wings; the picture is the same on both sides
    const W = x => { const t = cl((.40 - x) / .80); return .60 * Math.pow(Math.sin(Math.PI * Math.pow(t, .80)), .82); }; P.fill(g, '#1D1B34'); g.fillStyle = P.grad(g, .6, -.6, [[0, '#0F0E20'], [.28, '#2A2750'], [.5, '#4A447E'], [.72, '#2A2750'], [1, '#0F0E20']]); g.fillRect(-.6, -.7, 1.1, 1.4);
    for (const s of [1, -1]) { for (const L of [[[.24, .07], [.10, .17], [.16, .24], [-.02, .36], [.02, .43], [-.10, .53]], [[.05, .10], [-.06, .19], [-.02, .24], [-.16, .34], [-.13, .40], [-.22, .46]], [[-.12, .06], [-.21, .13], [-.17, .17], [-.29, .24]]]) { const q = L.map(p => [p[0], p[1] * s]); P.line(g, q, .034, '#0B0A18'); P.line(e, q, .017, '#FFE93A'); P.line(g, q, .014, '#FFFBD0'); } P.poly(g, [[.37, .03 * s], [.30, .12 * s], [.20, .145 * s], [.165, .06 * s], [.23, .02 * s]], INK); }
    P.line(g, [[.30, 0], [-.42, 0]], .05, '#0F0E20'); for (let i = 0; i < 9; i++) { const x = .16 - i * .062; P.poly(g, [[x + .02, 0], [x, .018], [x - .02, 0], [x, -.018]], '#FFF36B'); P.poly(e, [[x + .02, 0], [x, .018], [x - .02, 0], [x, -.018]], '#C9B820'); }
    const ink = P.sw('#0A0914'), wing = P.sw('#2A2750'), edge = P.sw('#FFFBD0', '#FFE93A'), dark = P.sw('#12112A'), mid = P.sw('#4A447E'), sOf = x => cl((.40 - x) / 1.5);
    for (const d of [1, -1]) m.grid(30, 22, (u, v) => { const x = lerp(.40, -.40, Math.pow(u, .92)), w = Math.max(.002, W(x)), y = (v * 2 - 1) * w, h = .105 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y) / .30, 1.5)), .8) * Math.pow(Math.sin(Math.PI * cl(u * .94 + .03)), .6) + .010 * (1 - Math.abs(v * 2 - 1)), [tu, tv] = T(x, y * .985); return [x, y, d * h, tu, tv, 1, sOf(x), 0, 5]; }, { flip: d < 0 });
    // the rim of the wings: an ink line and a glowing blade at the back
    for (const s of [1, -1]) { const N = 26, base = m.n, iv = ink(); for (let i = 0; i <= N; i++) { const x = lerp(.40, -.40, i / N), w = Math.max(.002, W(x)), x2 = lerp(.40, -.40, Math.min(1, (i + 1) / N)), dx = x2 - x || -.01, dy = W(x2) - W(x); let nx = -dy * -1, ny = -dx; const l = Math.hypot(nx, ny) || 1; nx = -(dy) / l * -1 * -1; ny = Math.abs(dx) / l; for (const f of [0, 1]) m.p(x + (dy > 0 ? .5 : -.5) * f * .02 * (Math.abs(dy) / l), s * (w + ny * f * .018), 0, 0, 0, 1, iv[0], iv[1], 1, sOf(x), 0, 5); } for (let i = 0; i < N; i++) { const k = base + i * 2; m.quad(k, k + 1, k + 3, k + 2); } blade(m, { a: [-.08, s * .555, 0], b: [-.26, s * .43, 0], c: [-.36, s * .66, 0], ca: [.02, s * .03, 0], cb: [.03, 0, 0], th: .012, nrm: [0, 0, 1], ph: 5, col: (t, f) => f ? dark : edge, ink, s: sOf }); blade(m, { a: [.37, s * .055, 0], b: [.31, s * .115, 0], c: [.52, s * .115, 0], ca: [0, s * .02, 0], cb: [0, s * .02, 0], th: .018, nrm: [0, 0, 1], ph: 0, col: (t, f) => f ? mid : wing, ink, s: 0, line: .009 }); }
    // the whip
    { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([-.38 - t * .66, .05 * Math.sin(t * 5), 0, .026 * (1 - t) + .008]); } m.tube(pts, 7, u => (Math.floor(u * 11) % 2 ? wing : dark)(), { part: 3, fl: .55, ph: 1, s: .9 }); blade(m, { a: [-1.00, .03, 0], b: [-1.00, -.07, 0], c: [-1.15, -.02, 0], th: .012, nrm: [0, 0, 1], part: 3, ph: 1, col: () => edge, ink, s: 1, line: .008, n: 4 }); }
    // eyes on top, both sides of the sheet
    for (const s of [1, -1]) for (const d of [1, -1]) m.ball(.245, s * .082, d * .075, .042, .034, .036, () => T(.245, s * .082), { half: true, dir: d, n: 7, s: .1, extra: 1 });
    return { m, cv: P.cv, em: P.em, box: [-1.1, -.52, .52, .52], glow: [1, .92, .25], eye: [1, .95, .45], len: 1.2, tilt: -1.0, face: [.12, 0] };
  };
  H.jaws = () => {
    const m = new F3.Mesh(), P = paper(-.72, -.52, .60, .60, 1152), { g, e, T } = P, INK = '#04130F';
    const K = [[-.46, .050, -.050, .036], [-.40, .072, -.080, .050], [-.29, .180, -.170, .118], [-.13, .300, -.262, .205], [.04, .350, -.290, .250], [.17, .322, -.120, .250], [.27, .262, .000, .220], [.36, .180, .055, .165], [.42, .128, .080, .110], [.455, .108, .092, .040]];
    P.fill(g, '#123A3A'); g.fillStyle = P.grad(g, .35, -.35, [[0, '#0A2226'], [.35, '#155050'], [.7, '#1F7468'], [1, '#2C9C84']]); g.fillRect(-.8, -.6, 1.5, 1.3); const R = FD.seeded(23); for (let i = 0; i < 70; i++) { const x = -.42 + R() * .8, y = -.26 + R() * .6, r = .008 + R() * .022; g.fillStyle = i % 3 ? '#0B2A2C' : '#46C9A6'; g.beginPath(); g.arc(x, y, r * (i % 3 ? 1 : .5), 0, TAU); g.fill(); }
    const bolt = zig(-.42, .02, x => .05, .036, 7); P.line(g, bolt, .034, '#052020'); P.line(e, bolt, .016, '#35F5AE'); P.line(g, bolt, .012, '#DFFFF2'); for (let i = 0; i < 6; i++) { const x = -.30 + i * .085; g.fillStyle = INK; g.beginPath(); g.arc(x, -.13, .019, 0, TAU); g.fill(); g.fillStyle = '#C8FFE8'; g.beginPath(); g.arc(x, -.13, .011, 0, TAU); g.fill(); e.fillStyle = '#35F5AE'; e.beginPath(); e.arc(x, -.13, .012, 0, TAU); e.fill(); }
    P.poly(g, [[.40, .165], [.30, .262], [.13, .312], [.055, .215], [.12, .125], [.27, .105], [.38, .125]], INK);
    const ink = P.sw('#03100D'), teal = P.sw('#1F7468'), deep = P.sw('#0B2A2C'), edge = P.sw('#DFFFF2', '#35F5AE'), tooth = P.sw('#FFFFFF', '#2B6B58'), gum = P.sw('#5A0F3C', '#40062A'), thr = P.sw('#0A0210'), lamp = P.sw('#FFFFFF', '#CFFFE9'), mid = P.sw('#2C9C84');
    const B = body(m, K, P, { x0: -.70, x1: .455, n: 42, m: 28, sq: 1 }), sOf = B.sOf;
    // the mouth: a hollow, a great lower jaw that hangs (part 6), teeth like needles
    const jw = x => .235 * Math.sqrt(cl(1 - Math.pow((x - .06) / .42, 2))), up = x => x < .17 ? -.12 + (x - .17) * 1.0 : lerp(-.12, .08, cl((x - .17) / .25)); m.grid(12, 9, (u, v) => { const x = lerp(.08, .45, u), z = (v * 2 - 1) * jw(x) * .93; return [x, up(x) + .012 + .05 * (1 - Math.pow(v * 2 - 1, 2)), z, ...(v > .2 && v < .8 && u < .8 ? thr() : gum()), 0, sOf(x), 0, 0]; }, { flip: false });
    const JK = [[-.02, -.16, -.29, .232], [.08, -.165, -.325, .238], [.20, -.150, -.318, .220], [.32, -.110, -.272, .175], [.41, -.062, -.205, .118], [.465, -.030, -.130, .060], [.485, -.045, -.085, .015]]; body(m, JK, { T: (x, y) => y > -.155 ? gum() : T(-.1 + x * .4, -.2) }, { part: 6, s: sOf(.2), n: 16, m: 18, sq: .85 });
    for (let i = 0; i < 9; i++) for (const d of [1, -1]) { const t = i / 8, x = lerp(.13, .44, t), z = jw(x) * .90 * d, L = .075 + .05 * Math.abs(Math.sin(i * 2.3 + 1)); if (Math.abs(z) < .012 && d < 0) continue; cone(m, [x, up(x) + .02, z], [.10, -1, d * .06], L, .0155, k => k ? tooth : edge, { n: 5, part: 0, s: sOf(x), cut: .2 }); const x2 = lerp(.12, .45, t), z2 = d * .215 * Math.sqrt(cl(1 - Math.pow((x2 - .08) / .40, 2))); cone(m, [x2, lerp(-.155, -.045, t * t), z2], [.02, 1, -d * .06], L * 1.15, .0155, k => k ? tooth : edge, { n: 5, part: 6, s: sOf(.2), cut: .2 }); }
    const F = (a, b, c, ca, cb, c0, c1, o = {}) => blade(m, Object.assign({ a, b, c, ca, cb, th: .022, edge: .16, nrm: [0, 0, 1], col: (t, f) => f === 2 ? edge : f ? c1 : c0, ink, s: sOf }, o));
    for (let i = 0; i < 4; i++) { const x = -.02 - i * .085, y = B.at(x)[1] - .014; F([x + .035, y, 0], [x - .04, y - .02, 0], [x - .13, y + .17 - i * .018, 0], [.01, .02, 0], [.02, 0, 0], teal, deep, { n: 6 }); } F([-.41, .07, 0], [-.50, 0, 0], [-.70, .23, 0], [-.01, 0, 0], [.07, -.02, 0], teal, deep, { n: 8 }); F([-.41, -.07, 0], [-.50, 0, 0], [-.69, -.22, 0], [-.01, 0, 0], [.07, .02, 0], teal, deep, { n: 8 }); F([-.16, -.25, 0], [-.30, -.16, 0], [-.36, -.36, 0], [0, -.03, 0], [.04, 0, 0], teal, deep);
    for (const d of [1, -1]) blade(m, { a: [-.02, -.06, d * .235], b: [-.12, -.15, d * .20], c: [-.33, -.17, d * .42], ca: [0, .04, d * .06], cb: [.02, -.02, 0], th: .014, edge: .18, part: 2, ph: d, col: (t, f) => f === 2 ? edge : f ? deep : mid, ink, s: sOf });
    // the lamp on its rod
    { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([.10 + .40 * t + .04 * Math.sin(t * 3), .33 + .24 * Math.sin(t * 2.35), 0, .017 - .007 * t]); } m.tube(pts, 6, () => deep(), { part: 3, fl: .28, ph: 2, s: .1 }); const q = pts[12]; m.ball(q[0] + .02, q[1] - .02, 0, .055, .055, .055, () => lamp(), { n: 8, s: .1, extra: .28, part: 3, ph: 2 }); }
    eyes(m, .245, .200, .185, .082, P, .15, .5);
    return { m, cv: P.cv, em: P.em, box: [-.70, -.46, .58, .62], glow: [.24, 1, .69], eye: [.72, 1, .86], len: 1.05, hinge: [.02, -.16], face: [.2, .06] };
  };
})();
