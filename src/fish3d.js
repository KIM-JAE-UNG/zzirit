/* ===== 찌릿 3D 물고기: every fish of the guide as a real solid body that swims, turns and shines. No downloaded models:
   the same painter that draws the guide (fishdraw.js) paints a skin without light, and the body is built from the species'
   own proportions — rings along the back and belly line, eyes that bulge, breast fins that beat, thin fins that let light
   through. Squid, cuttlefish and octopus get tubes for arms; flatfish and rays a soft disc. A skin can also be silver,
   gold, glowing, aurora or 찌릿 (lightning), or just a shadow. Used by the game's sea, the fish guide and the cards. ===== */
const F3 = (() => {
  const K = () => FD.kit, LAY = [3, 3, 2, 4]; // position, normal, texture spot, (part, along 0 head … 1 tail, extra, phase)
  // how thick a body is for its height (from the front a sea bream is a leaf, a catfish is flat and wide)
  const THICK = { porgy: .36, perch: .52, bass: .6, torpedo: .74, tuna: .8, jack: .42, dorado: .34, cod: .7, carp: .56, trout: .6, mullet: .74, needle: .85, goby: .88, catfish: 1.08, snakehead: .92, pike: .74, flathead: 1.5, scorpion: .76, marlin: .62, sail: .6, ribbon: .26, eel: .92, puffer: .98, file: .3 };
  const SILVER = { torpedo: .8, tuna: .75, jack: .8, ribbon: 1.2, mullet: .7, trout: .5, needle: .8, dorado: .6, sail: .5, marlin: .5, perch: .32, porgy: .42, bass: .25, carp: .4, cod: .2, pike: .3 };
  const clamp01 = v => Math.max(0, Math.min(1, v)), mixN = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  class Mesh {
    constructor() { this.v = []; this.i = []; }
    get n() { return this.v.length / 12; }
    p(x, y, z, nx, ny, nz, u, v, a, b, c, d) { this.v.push(x, y, z, nx, ny, nz, u, v, a, b, c, d); return this.n - 1; }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    // a grid of points f(i, j) → [x, y, z, u, v, a, b, c, d]; normals are worked out from the neighbours
    grid(nu, nv, f, o = {}) {
      const P = [], base = this.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv, i, j));
      const at = (i, j) => P[(o.wrapV ? (j + nv) % nv : Math.max(0, Math.min(nv, j))) * (nu + 1) + Math.max(0, Math.min(nu, i))];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = P[j * (nu + 1) + i]; let nx, ny, nz;
        if (o.normal) [nx, ny, nz] = o.normal(q, i, j);
        else { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (o.flip) { nx = -nx; ny = -ny; nz = -nz; } }
        this.p(q[0], q[1], q[2], nx, ny, nz, q[3], q[4], q[5], q[6], q[7], q[8]);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; if (o.flip) this.quad(a, a + 1, a + nu + 2, a + nu + 1); else this.quad(a, a + nu + 1, a + nu + 2, a + 1); }
    }
    // a tube along a path pts [[x, y, z, r], …]; part 3 waves in the water, more toward its tip (ph: its own rhythm)
    tube(pts, sides, uv, o = {}) {
      const n = pts.length - 1, part = o.part == null ? 3 : o.part, ph = o.ph || 0, fl = o.fl || 0;
      const T = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map(x => x / l); };
      this.grid(n, sides, (u, v, i, j) => {
        const p = pts[i], t = T(i), up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
        let sx = t[1] * up[2] - t[2] * up[1], sy = t[2] * up[0] - t[0] * up[2], sz = t[0] * up[1] - t[1] * up[0]; const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
        const bx = sy * t[2] - sz * t[1], by = sz * t[0] - sx * t[2], bz = sx * t[1] - sy * t[0], a = j / sides * Math.PI * 2, c = Math.cos(a) * p[3], s = Math.sin(a) * p[3];
        const [tu, tv] = uv(u, v); return [p[0] + sx * c + bx * s, p[1] + sy * c + by * s, p[2] + sz * c + bz * s, tu, tv, part, o.s == null ? u : o.s, fl * u, ph];
      }, { wrapV: true, flip: o.flip });
    }
    // a ball (or half of one) for eyes and lamps
    ball(cx, cy, cz, rx, ry, rz, uv, o = {}) {
      const m = o.n || 7;
      this.grid(m * 2, m, (u, v) => { const a = u * Math.PI * 2, b = (o.half ? v * .5 : v) * Math.PI, sx = Math.sin(b) * Math.cos(a), sy = Math.sin(b) * Math.sin(a), sz = Math.cos(b) * (o.dir || 1); const [tu, tv] = uv(sx, sy, sz); return [cx + sx * rx, cy + sy * ry, cz + sz * rz, tu, tv, o.part || 0, o.s || 0, o.extra == null ? 1 : o.extra, o.ph || 0, sx, sy, sz]; },
        { normal: q => [q[9], q[10], q[11]], flip: (o.dir || 1) < 0 });
    }
    pack() { return { v: new Float32Array(this.v), i: this.n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) }; }
  }

  /* --- a body from rings: top and bottom line, thickness, the whole picture as a thin sheet for the fins --- */
  function ringBody(m, line, thick, T, o = {}) {
    // line(u) → [x, yTop, yBot] with u 0 at the tail stalk and 1 at the snout (y up); T(x, y) → texture spot
    const N = o.n || 30, S = o.m || 16, x0 = line(0)[0], x1 = line(1)[0], sOf = x => clamp01((o.x1 - x) / (o.x1 - o.x0)); // 0 at the snout, 1 at the tail's end
    const half = u => { const [, a, b] = line(u), h = Math.max(.0008, (a - b) / 2); return h; };
    const wide = u => half(u) * thick * (o.wf ? o.wf(u) : mixN(.55, 1, smooth(0, .34, u)) * mixN(1, 1.06, smooth(.6, .85, u)) * (u > .97 ? mixN(1, .86, (u - .97) / .03) : 1));
    m.grid(N, S, (t, v) => {
      const u = 1 - Math.pow(1 - t, 1.3), [x, a, b] = line(u), c = (a + b) / 2, h = half(u), w = wide(u), ang = v * Math.PI * 2, cy = Math.cos(ang), sz = Math.sin(ang);
      const y = c + h * cy, z = w * sz * (.88 + .12 * Math.abs(sz)); const [tu, tv] = T(Math.min(x, x1 - .012), c + h * cy * .93); return [x, y, z, tu, tv, 0, sOf(x), 0, 0];
    }, { wrapV: true, flip: true });
    // the snout: a small rounded cap
    { const [x, a, b] = line(1), c = (a + b) / 2, h = half(1), w = wide(1), R = 4; m.grid(R, S, (t, v) => { const k = Math.cos(t * Math.PI / 2), ang = v * Math.PI * 2, bul = Math.sin(t * Math.PI / 2) * Math.min(h, .02) * (o.snout == null ? .9 : o.snout), y = c + h * Math.cos(ang) * k; const [tu, tv] = T(x - .014, c + h * Math.cos(ang) * k * .82); return [x + bul, y, w * Math.sin(ang) * k, tu, tv, 0, sOf(x), 0, 0]; }, { wrapV: true, flip: true }); }
    return { half, wide, sOf, x0, x1 };
  }
  function sheet(m, box, T, sOf, o = {}) { // the painted picture itself, standing in the middle: only what reaches past the body is seen (the fins)
    const [X0, Y0, X1, Y1] = box; // y up, Y0 low
    m.grid(o.n || 26, o.m || 8, (u, v) => { const x = mixN(X0, X1, u), y = mixN(Y0, Y1, v), [tu, tv] = T(x, y); return [x, y, 0, tu, tv, 1, sOf(x), Math.abs(y - (o.mid || 0)) * 2, x * 9]; }, { normal: () => [0, 0, 1] });
  }
  function fins2(m, hinge, len, wid, uv, o = {}) { // a pair of breast fins, one on each side, that beat
    for (const side of [1, -1]) m.grid(6, 4, (u, v) => {
      const out = .16 + u * .86, sw = (o.sweep == null ? .8 : o.sweep), y = hinge[1] + (v - .5) * wid * mixN(.5, 1.5, u) - u * len * (o.drop == null ? .28 : o.drop), x = hinge[0] - u * len * sw, z = side * (hinge[2] + out * len * (o.out == null ? .62 : o.out)); const [tu, tv] = uv(u, v); return [x, y, z, tu, tv, 2, o.s || .3, u, side];
    }, { flip: side < 0 });
  }

  /* --- skins --- */
  function finPicture(ctx, x, y, w, h, col, body) { // a clear fan with rays, hinge on the left
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(w * .02, h * .4); ctx.quadraticCurveTo(w * .5, -h * .02, w * .96, h * .22); ctx.quadraticCurveTo(w * 1.0, h * .6, w * .82, h * .92); ctx.quadraticCurveTo(w * .4, h * .92, w * .02, h * .6); ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, FD.rgba(FD.mix(col, body, .6), .96)); g.addColorStop(.5, FD.rgba(col, .8)); g.addColorStop(1, FD.rgba(FD.shade(col, .15), .5)); ctx.fillStyle = g; ctx.fill(); ctx.clip();
    ctx.strokeStyle = FD.rgba(FD.shade(col, -.5), .5); ctx.lineWidth = Math.max(.7, w * .01); for (let i = 0; i <= 12; i++) { ctx.beginPath(); ctx.moveTo(0, h * .5); ctx.lineTo(w * 1.02, h * (-.02 + i / 12 * 1.0)); ctx.stroke(); }
    ctx.restore();
  }
  const boxes = new Map();
  function boxOf(id, painter) { // how far a painter's picture reaches around its centre, in lengths
    let b = boxes.get(id); if (b) return b;
    const L = 120, W = 260, H = 240, cv = K().mkCanvas(W, H), g = cv.getContext('2d'); g.translate(W / 2, H / 2); painter(g, L);
    const d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    b = [(x0 - W / 2 - 1) / L, (y0 - H / 2 - 1) / L, (x1 - W / 2 + 2) / L, (y1 - H / 2 + 2) / L]; boxes.set(id, b); return b;
  }
  function side(sp, q, pad = .17, painter = null) { // the side picture and a strip below it for the breast fins
    const b = painter ? boxOf(sp.id, painter) : K().box(sp), k = (q - 4) / (b[2] - b[0]), hs = Math.ceil((b[3] - b[1]) * k + 4), strip = Math.ceil(q * pad), cv = K().mkCanvas(q, hs + strip), ctx = cv.getContext('2d');
    ctx.save(); ctx.translate(-b[0] * k + 2, -b[1] * k + 2); if (painter) painter(ctx, k); else K().skin(ctx, sp, k); ctx.restore();
    const T = (x, y) => [((x - b[0]) * k + 2) / q, ((-y - b[1]) * k + 2) / cv.height];
    finPicture(ctx, 2, hs + 2, strip * 1.5, strip - 6, sp.c[3], sp.c[1]);
    const uvFin = (u, v) => [(2 + u * strip * 1.5) / q, (hs + 2 + v * (strip - 6)) / cv.height];
    // a square of plain colour in the strip, for lamps and lines (they need one colour, not a place on the picture)
    let nsw = 0; const swatch = col => { const x = q - 14 * (++nsw), y = hs + 2; ctx.fillStyle = col; ctx.fillRect(x, y, 12, 12); return () => [(x + 6) / q, (y + 6) / cv.height]; };
    return { cv, ctx, T, uvFin, swatch, b, k, box: [b[0], -b[3], b[2], -b[1]], hs, strip };
  }

  /* --- an ordinary fish (and the lionfish: the same body with its long spines on the sheet) --- */
  function ordinary(sp, q, p, scale = 1) {
    const s = side(sp, q), g = K().geom(scale, p), at = K().at, m = new Mesh();
    const line = u => { const a = at(g.top, u), b = at(g.bot, u); return [a[0], -a[1], -b[1]]; };
    const X0 = s.box[0], X1 = s.box[2], B = ringBody(m, line, THICK[sp.sh === 'lion' ? 'scorpion' : sp.sh] || .55, s.T, { x0: X0, x1: X1, snout: p.blunt ? .6 : .9 });
    // eyes: the same place and size as the painter's
    const span = g.xs - g.xp, uAt = x => clamp01((x - g.xp) / span);
    const zAt = (x, y) => { const u = uAt(x), [, a, b] = line(u), c = (a + b) / 2, h = B.half(u), t = Math.max(-.98, Math.min(.98, (y - c) / h)); return B.wide(u) * Math.sqrt(1 - t * t); };
    const ue = at(g.top, p.eyeU), ub = at(g.bot, p.eyeU), er = p.eye * scale * .52, ey = -(ue[1] + (ub[1] - ue[1]) * (sp.sh === 'catfish' || sp.sh === 'flathead' ? .26 : .36));
    for (const d of [1, -1]) m.ball(ue[0], ey, d * (zAt(ue[0], ey) - er * .38), er * 1.06, er * 1.06, er * .92, (x, y) => s.T(ue[0] + x * er, ey + y * er), { half: true, dir: d, s: B.sOf(ue[0]), n: 10 });
    sheet(m, s.box, s.T, B.sOf);
    // breast fins behind the gill cover
    const ug = 1 - p.head * scale / span, gt = at(g.top, ug), gb = at(g.bot, ug), gh = gb[1] - gt[1], px = gt[0] - .018 * scale, py = -(gt[1] + gh * .64), sick = !!p.sickle, big = sp.sh === 'scorpion' || sp.sh === 'lion';
    fins2(m, [px, py, zAt(px, py) * .8], scale * (big ? .2 : sick ? .2 : .145), g.D * (big ? .34 : sick ? .12 : .2), s.uvFin, { s: B.sOf(px), sweep: sick ? 1 : .82, drop: big ? .1 : .3, out: big ? .8 : .55 });
    return { m, cv: s.cv, box: s.box, sc: (p.sc || 0) * scale * (sp.pat === 'scales' ? 1.25 : 1), gill: gt[0], ph: 1 };
  }
  /* --- bodies read off the picture itself (hairtail, eel, puffer, filefish): the solid part of each column --- */
  function fromPicture(sp, q, o = {}) {
    const s = side(sp, q, .17, o.paint), w = s.cv.width, d = s.ctx.getImageData(0, 0, w, s.hs).data, col = [], m = new Mesh();
    for (let x = 0; x < w; x++) { let best = null, a = -1; for (let y = 0; y <= s.hs; y++) { const solid = y < s.hs && d[(y * w + x) * 4 + 3] > 250; if (solid && a < 0) a = y; if (!solid && a >= 0) { if (!best || y - a > best[1] - best[0]) best = [a, y]; a = -1; } } col.push(best && best[1] - best[0] > 1 ? best : null); }
    let i0 = col.findIndex(Boolean), i1 = w - 1; while (i1 > 0 && !col[i1]) i1--;
    if (o.from != null) i0 = Math.max(i0, Math.round((o.from - s.b[0]) * s.k + 2)); if (o.to != null) i1 = Math.min(i1, Math.round((o.to - s.b[0]) * s.k + 2));
    const get = x => { let k = 0; while (k < 12 && !col[Math.max(i0, Math.min(i1, x + k))] && !col[Math.max(i0, Math.min(i1, x - k))]) k++; return col[Math.max(i0, Math.min(i1, x + k))] || col[Math.max(i0, Math.min(i1, x - k))] || [s.hs / 2 - 1, s.hs / 2 + 1]; };
    // smoothed a little, so painted edges do not show as ridges
    const L = []; for (let i = 0; i <= 60; i++) { const x = i0 + (i1 - i0) * i / 60; let a = 0, b = 0, n = 0; for (let k = -3; k <= 3; k++) { const g = get(Math.round(x + k * w * .005)); a += g[0]; b += g[1]; n++; } L.push([(x - 2) / s.k + s.b[0], -((a / n - 2) / s.k + s.b[1]), -((b / n - 2) / s.k + s.b[1])]); }
    const line = u => { const f = clamp01(u) * 60, i = Math.min(59, Math.floor(f)), t = f - i; return [0, 1, 2].map(k => mixN(L[i][k], L[i + 1][k], t)); };
    const B = ringBody(m, line, o.thick || THICK[sp.sh] || .8, s.T, { x0: s.box[0], x1: s.box[2], n: 40, wf: o.wf, snout: o.snout });
    const zAt = (x, y) => { const u = clamp01((x - line(0)[0]) / (line(1)[0] - line(0)[0])), [, a, b] = line(u), c = (a + b) / 2, h = B.half(u), t = Math.max(-.98, Math.min(.98, (y - c) / h)); return B.wide(u) * Math.sqrt(1 - t * t); };
    if (o.eye) { const [ex, eyU, er] = o.eye(line); for (const dd of [1, -1]) m.ball(ex, eyU, dd * (zAt(ex, eyU) - er * .38), er * 1.06, er * 1.06, er * .9, (x, y) => s.T(ex + x * er, eyU + y * er), { half: true, dir: dd, s: B.sOf(ex), n: 10 }); }
    sheet(m, s.box, s.T, B.sOf, { n: 32 });
    if (o.fin) { const [fx, fy, fl, fw, fo] = o.fin; fins2(m, [fx, fy, zAt(fx, fy) * .85], fl, fw, s.uvFin, Object.assign({ s: B.sOf(fx), out: .8, sweep: .5, drop: .05 }, fo)); }
    if (o.more) o.more(m, s, B, zAt, line);
    return { m, cv: s.cv, hs: s.hs, box: s.box, sc: o.sc || 0, gill: o.gill == null ? 9 : o.gill, ph: o.wave || 1, silver: o.silver, glow: o.glow };
  }
  /* --- flat ones (flounder, halibut, ray): a soft disc puffed up from its outline, seen from above --- */
  function disc(sp, q, thick, o = {}) {
    const s = side(sp, q, .06), w = s.cv.width, h = s.hs, d = s.ctx.getImageData(0, 0, w, h).data, m = new Mesh(), NX = 56, NY = 40, dist = new Float32Array((NX + 1) * (NY + 1)), inside = (i, j) => { const x = Math.min(w - 1, Math.round(i / NX * (w - 1))), y = Math.min(h - 1, Math.round(j / NY * (h - 1))); return d[(y * w + x) * 4 + 3] > 150; };
    // steps to the outline (a chamfer pass each way)
    const W = NX + 1; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) dist[j * W + i] = inside(i, j) ? 99 : 0;
    for (let j = 1; j <= NY; j++) for (let i = 1; i < NX; i++) { const k = j * W + i; dist[k] = Math.min(dist[k], dist[k - 1] + 1, dist[k - W] + 1, dist[k - W - 1] + 1.4, dist[k - W + 1] + 1.4); }
    for (let j = NY - 1; j >= 0; j--) for (let i = NX - 1; i > 0; i--) { const k = j * W + i; dist[k] = Math.min(dist[k], dist[k + 1] + 1, dist[k + W] + 1, dist[k + W + 1] + 1.4, dist[k + W - 1] + 1.4); }
    const mx = Math.max(...dist), zz = (i, j) => { const t = clamp01(dist[j * W + i] / mx); return thick * Math.pow(t, .55) * (o.spine ? .55 + .45 * Math.exp(-Math.pow((j / NY - .5) * 7, 2)) : 1); }, sOf = x => clamp01((s.box[2] - x) / (s.box[2] - s.box[0]));
    for (const dd of [1, -1]) m.grid(NX, NY, (u, v, i, j) => { const x = mixN(s.box[0], s.box[2], u), y = mixN(s.box[3], s.box[1], v), [tu, tv] = s.T(x, y); return [x, y, dd * zz(i, j) * (dd > 0 ? 1 : .4), tu, tv, 1, sOf(x), 0, dd > 0 ? (o.wing ? 5 : 4) : (o.wing ? -5 : -4)]; }, { flip: dd > 0 });
    return { m, cv: s.cv, box: s.box, sc: 0, gill: 9, ph: 1, lay: true };
  }
  /* --- soft bodies: a skin of small spots, and tubes --- */
  function softSkin(sp, q = 256) {
    const cv = K().mkCanvas(q, q), g = cv.getContext('2d'), c = sp.c, R = FD.seeded(FD.hashStr(sp.id)), gr = g.createLinearGradient(0, 0, 0, q);
    gr.addColorStop(0, FD.shade(c[0], -.1)); gr.addColorStop(.45, c[1]); gr.addColorStop(1, c[2]); g.fillStyle = gr; g.fillRect(0, 0, q, q);
    for (let i = 0; i < 90; i++) K().blot(g, R() * q, R() * q * .75, q * .05 * (.4 + R()), q * .04 * (.4 + R()), R() * 3, c[4] || FD.shade(c[0], -.3), .35);
    for (let i = 0; i < 900; i++) { g.fillStyle = FD.rgba(FD.shade(c[0], -.45), .2 + R() * .45); K().circle(g, R() * q, R() * q * .8, q * .006 * (.4 + R())); g.fill(); }
    for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(255,255,255,.2)'; K().circle(g, R() * q, R() * q, q * .004); g.fill(); }
    if (sp.pat === 'ring') for (let i = 0; i < 16; i++) { const x = R() * q, y = R() * q * .6; g.strokeStyle = FD.rgba(c[4], .95); g.lineWidth = q * .008; K().circle(g, x, y, q * .02); g.stroke(); g.fillStyle = FD.rgba(FD.shade(c[0], -.35), .7); K().circle(g, x, y, q * .012); g.fill(); }
    // an eye in the corner
    K().eye(g, q * .93, q * .93, q * .055, '#c9a94a', q); g.fillStyle = '#06080b'; g.fillRect(q * .895, q * .922, q * .07, q * .016);
    return { cv, uv: (u, v) => [.02 + (u % 1) * .82, .03 + v * .8], eye: (x, y) => [.93 + x * .052, .93 - y * .052] };
  }
  function octopus(sp) {
    const m = new Mesh(), k = softSkin(sp);
    // the mantle leans back, eyes on the shoulders, eight arms spread in a ring and curl
    m.ball(-.13, .17, 0, .2, .225, .17, (x, y, z) => k.uv(x * .5 + .5, .45 - y * .42), { n: 14, extra: 0, s: .2 });
    m.ball(.02, .02, 0, .13, .1, .125, (x, y, z) => k.uv(x * .5 + .5, .5 - y * .3), { n: 10, extra: 0, s: .2 });
    for (const d of [1, -1]) { m.ball(.06, .085, d * .08, .034, .034, .034, (x, y) => k.uv(.3 + x * .1, .4 - y * .1), { n: 6, extra: 0, s: .2 }); m.ball(.07, .09, d * .098, .022, .02, .02, (x, y) => k.eye(x, y), { half: true, dir: d, n: 6, s: .2 }); }
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) / 8 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), len = .5 + (i % 3) * .05, pts = [];
      for (let j = 0; j <= 16; j++) { const t = j / 16, r = .07 + len * Math.pow(t, .9) * (1 - .18 * t), curl = Math.sin(t * 3.4 + i) * .05 * t; pts.push([.02 + ca * r + curl, -.05 - Math.sin(t * 1.9) * .16 + t * t * .1, sa * r * .82, .04 * Math.pow(1 - t, .85) + .004]); }
      m.tube(pts, 8, (u, v) => k.uv(u * 1.4 + i * .13, .25 + Math.abs(v - .5) * 1.4), { ph: i * 1.7, fl: 1 });
    }
    return { m, cv: k.cv, box: [-.5, -.3, .55, .42], sc: 0, gill: 9, ph: .2, soft: 1 };
  }
  function squid(sp, o = {}) {
    const m = new Mesh(), k = softSkin(sp), cut = o.cuttle, R = cut ? .12 : .07, W = cut ? .17 : .075, x0 = -.5, x1 = cut ? .1 : .14, sOf = x => clamp01((.5 - x));
    const prof = t => cut ? Math.pow(Math.sin(Math.PI * Math.min(1, t * .86 + .1)), .7) : Math.min(1, Math.pow(t * 2.1, .8)) * (1 - .08 * t);
    m.grid(26, 16, (u, v) => { const x = mixN(x0, x1, u), r = prof(u), a = v * Math.PI * 2; const [tu, tv] = k.uv(u * .9, .42 - Math.cos(a) * .4); return [x, Math.cos(a) * R * r, Math.sin(a) * W * r, tu, tv, 0, sOf(x), 0, 0]; }, { wrapV: true, flip: true });
    m.ball(x1 + .045, 0, 0, .062, R * .82, W * .86, (x, y) => k.uv(.4 + x * .2, .45 - y * .3), { n: 10, extra: 0, s: .35 });
    for (const d of [1, -1]) m.ball(x1 + .05, R * .1, d * W * .74, .03, .03, .022, (x, y) => k.eye(x, y), { half: true, dir: d, n: 7, s: .35 });
    // the fin: wide along the mantle (bigfin reef squid, cuttlefish) or a spearhead at the tip
    const fa = cut || sp.id === 'aoriika' ? [-.47, .1, .1] : [-.5, -.16, .15];
    for (const d of [1, -1]) m.grid(18, 4, (u, v) => { const x = mixN(fa[0], fa[1], u), r = prof(clamp01((x - x0) / (x1 - x0))) * W, bump = Math.pow(Math.sin(Math.PI * Math.min(1, u * .96 + .03)), cut ? .5 : .8) * fa[2] * (cut ? .55 : 1); const [tu, tv] = k.uv(u, .5 + v * .4); return [x, .004, d * (r * .85 + v * bump), tu, tv, 1, sOf(x), v * 1.6, x * 14 + (d > 0 ? 0 : 2)]; }, { flip: d < 0 });
    for (let i = 0; i < 10; i++) {
      const long = i >= 8, a = (i % 8 + .5) / 8 * Math.PI * 2, len = long ? .42 : .2 + (i % 2) * .035, pts = [];
      for (let j = 0; j <= 12; j++) { const t = j / 12, sp2 = long ? .02 : .034 + .05 * Math.sin(t * 2.2), fat = long ? .008 + (t > .82 ? .014 * Math.sin((t - .82) / .18 * Math.PI) : 0) : .0155 * Math.pow(1 - t, .7) + .002; pts.push([x1 + .09 + t * len, Math.cos(a) * sp2, Math.sin(long ? (i === 8 ? 1.57 : -1.57) : a) * sp2, fat]); }
      m.tube(pts, 6, (u, v) => k.uv(u + i * .1, .4 + Math.abs(v - .5)), { ph: i * 2.1, fl: .55 });
    }
    return { m, cv: k.cv, box: [-.52, -.2, .6, .2], sc: 0, gill: 9, ph: .25, soft: 1 };
  }

  const EXTRA = {}; // deep-sea creatures add their own builders here (deepfish.js)
  const cpu = new Map();
  // the solid fish for a species: its mesh (numbers) and skin (a canvas). q: how fine the skin is
  function model(sp, q = 512) {
    const key = sp.id + ':' + q; let r = cpu.get(key); if (r) { cpu.delete(key); cpu.set(key, r); return r; }
    try {
      if (EXTRA[sp.sh]) r = EXTRA[sp.sh](sp, q, { Mesh, ringBody, sheet, fins2, side, softSkin, finPicture, squid, octopus, ordinary, fromPicture, mixN, clamp01, smooth });
      else switch (sp.sh) {
        case 'octopus': r = octopus(sp); break;
        case 'squid': r = squid(sp); break;
        case 'cuttle': r = squid(sp, { cuttle: true }); break;
        case 'flat': r = disc(sp, q, .05); break;
        case 'ray': r = disc(sp, q, .065, { wing: true, spine: true }); break;
        case 'ribbon': r = fromPicture(sp, q, { wave: 2, eye: l => [.5 - .055, .058 * .3, .058 * .3], wf: u => mixN(.7, 1.2, smooth(.6, 1, u)) }); break;
        case 'eel': r = fromPicture(sp, q, { wave: 2.2, wf: () => 1, eye: l => { const [x, a, b] = l(.955), D = (sp.id === 'arapaima' ? .13 : .062); return [x + .006, a - (a - b) * .3, D * .2]; } }); break;
        case 'puffer': r = fromPicture(sp, q, { from: -.27, wf: u => mixN(.7, 1, smooth(0, .2, u)), snout: 1.4, eye: () => [.3 * .66, .3 * .26, .3 * .12], fin: [.02, .01, .12, .12] }); break;
        case 'file': r = fromPicture(sp, q, { from: -.24, wf: u => 1, eye: () => [.22, .1, .024], fin: [.1, -.03, .08, .07] }); break;
        case 'lion': r = ordinary(sp, q, Object.assign({}, FD.SH.scorpion, { dors: 'small', d: .31, warts: 0 }), .82); break;
        default: r = ordinary(sp, q, FD.SH[sp.sh] || FD.SH.perch);
      }
    } catch (e) { console.warn('3d', sp.id, e); r = ordinary(sp, q, FD.SH.perch); }
    const g = r.m.pack(); r = { v: g.v, i: g.i, cv: r.cv, box: r.box, sc: r.sc || 0, gill: r.gill, wave: r.ph || 1, lay: !!r.lay, soft: r.soft || 0, hs: r.hs || 0, silver: r.silver != null ? r.silver : SILVER[sp.sh] || .12, glow: r.glow || 0 };
    cpu.set(key, r); if (cpu.size > 48) cpu.delete(cpu.keys().next().value);
    return r;
  }

  /* --- the shader --- */
  const VS = `
in vec3 aP; in vec3 aN; in vec2 aUV; in vec4 aA;
uniform mat4 uVP, uM; uniform float uT; uniform vec4 uSwim; uniform vec2 uFlap;
out vec3 vN, vW, vO; out vec2 vUV; out vec4 vA;
void main() {
  vec3 p = aP, n = aN; float s = aA.y, part = aA.x;
  if (part > 2.5) { // arms: a slow wave that grows toward the tip
    float f = aA.z, w = uT * 2.3 + aA.w, k = f * f;
    p += k * vec3(.02 * sin(w * .7 - f * 3.), .09 * sin(w - f * 4.2), .08 * cos(w * .83 - f * 3.6));
  } else if (part > 1.5) { // breast fins beat about their hinge
    float b = sin(uT * uFlap.y + s * 3.) * uFlap.x, f = aA.z; p.y += f * b * .16; p.x -= f * abs(b) * .03; p.z += aA.w * f * b * .05; n = normalize(n + vec3(0., -b * .5, 0.));
  } else if (part > .5) {
    if (abs(aA.w) > 4.5) { p.z += sin(uT * 3.1 + p.x * 5.) * pow(abs(p.y) * 2., 1.7) * .13; } // a ray's wings
    else if (abs(aA.w) > 3.5) { p.z += sin(uT * 4.4 - s * 5.) * .02 * smoothstep(.1, .34, abs(p.y)); }
    else p.z += sin(uT * 7. + aA.w - p.x * 11.) * .006 * aA.z;
  }
  // the body's own wave: the head hardly moves, the tail swings widest; uSwim.w bends the whole fish into a turn
  float amp = uSwim.x * (.06 + .94 * s * s), ph = uSwim.y * s - uSwim.z, b = s - .3;
  float dz = amp * sin(ph) + uSwim.w * b * b * sign(b);
  float dd = uSwim.x * 1.88 * s * sin(ph) + amp * uSwim.y * cos(ph) + 2. * uSwim.w * abs(b);
  p.z += dz; n = normalize(vec3(n.x + dd * n.z, n.y, n.z - dd * n.x));
  vec4 w = uM * vec4(p, 1.); vW = w.xyz; vO = aP; vUV = aUV; vA = aA; vN = mat3(uM) * n; gl_Position = uVP * w;
}`;
  const FS = `
in vec3 vN, vW, vO; in vec2 vUV; in vec4 vA; out vec4 o;
uniform sampler2D uTex; uniform mat4 uM; uniform vec3 uCam, uSun, uSunC, uTop, uBot, uFog; uniform vec4 uLamp; uniform vec3 uLampC;
uniform float uT, uFogD, uSil, uFade, uShade, uHit, uCaus, uRim, uGlow, uSeed; uniform vec3 uSc; uniform int uVar;
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float caus(vec2 p) { float c = 0.; for (int i = 0; i < 2; i++) { p = mat2(.8, .6, -.6, .8) * p * 1.25 + vec2(uT * .23, -uT * .17); c += pow(1. - abs(sin(p.x + 1.3 * sin(p.y * 1.4 + uT * .5))), 5.); } return c; }
vec3 rainbow(float t) { return .5 + .5 * cos(6.2832 * (t + vec3(0., .33, .67))); }
void main() {
  vec4 tx = texture(uTex, vUV); float part = vA.x, body = step(part, .5), tube = step(2.5, part), eye = body * step(.5, vA.z);
  float a = mix(tx.a, 1., max(body, tube)); if (a < .06) discard;
  vec3 alb = tx.rgb / max(tx.a, .05), N = normalize(vN), V = normalize(uCam - vW); if (dot(N, V) < 0.) N = -N;
  float fw = max(fwidth(vO.x), 1e-5), lum = dot(alb, vec3(.3, .59, .11));
  // scales: small tilted plates that each catch the light
  float pit = 0.;
  if (uSc.x > 0. && body > .5 && eye < .5) {
    float s = uSc.x, k = smoothstep(.55, .18, fw / s) * smoothstep(uSc.y + .015, uSc.y - .03, vO.x);
    if (k > 0.) { vec2 q = vO.xy / s; float r = floor(q.y / .78); q.x += mod(r, 2.) * .5; vec2 d = vec2(fract(q.x) - .5, fract(q.y / .78) - .5); vec3 tx3 = normalize(uM[0].xyz), ty = normalize(uM[1].xyz); N = normalize(N - (tx3 * d.x * 1.0 + ty * d.y * .55) * .55 * k); pit = k * smoothstep(.28, .5, length(vec2(d.x + .1, d.y * .9))); alb *= 1. - pit * .22; }
  }
  float ndv = max(dot(N, V), 0.), ndl = dot(N, uSun), wrap = clamp(ndl * .62 + .38, 0., 1.), fin = 1. - max(body, tube);
  vec3 sunC = uSunC * (1. + uCaus * (caus(vW.xy * .9 + vW.z) * 1.5 - .35) * smoothstep(-.2, .7, N.y + .3));
  vec3 amb = mix(uBot, uTop, N.y * .5 + .5), R = reflect(-V, N), H = normalize(uSun + V);
  vec3 env = mix(uBot * .7, uTop * 1.5 + uSunC * .35, smoothstep(-.35, .75, R.y)); env += uSunC * .7 * smoothstep(.55, .62, R.y) * smoothstep(.86, .7, R.y);
  float gloss = mix(46., 260., eye), spec = pow(max(dot(N, H), 0.), gloss) * mix(.55, 2.2, eye), fres = pow(1. - ndv, 4.);
  float sil = uSil * body * (1. - eye) * smoothstep(.34, .8, lum);
  int V0 = uVar; vec3 em = vec3(0.);
  if (V0 == 1) { alb = mix(alb, vec3(lum * .9 + .16) * vec3(.93, 1., 1.12), .86); sil = max(sil, .95 * (1. - eye)); spec *= 1.8; }
  else if (V0 == 2) { float g = clamp(lum * 1.15 + .08, 0., 1.); alb = mix(alb, mix(vec3(.4, .27, .03), vec3(1., .86, .36), g), .92 * (1. - eye * .7)); env *= vec3(1.25, 1.02, .5); sil = max(sil, .85 * (1. - eye)); spec *= 2.2; vec2 q = vO.xy * 26., c0 = floor(q), f = fract(q) - .5; float h = h1(c0 + uSeed), tw = pow(.5 + .5 * sin(uT * 4. + h * 60.), 14.); f += (vec2(h1(c0 + 3.1), h1(c0 + 7.7)) - .5) * .6; float st = max(0., 1. - length(f) * 9.) + max(0., 1. - abs(f.x) * 34.) * max(0., 1. - abs(f.y) * 3.4) + max(0., 1. - abs(f.y) * 34.) * max(0., 1. - abs(f.x) * 3.4); em += vec3(1., .95, .7) * st * tw * step(.55, h) * 1.6; }
  else if (V0 == 3) { vec2 px = vec2(.0045, 0.); float e = (abs(dot(texture(uTex, vUV + px).rgb - texture(uTex, vUV - px).rgb, vec3(.33))) + abs(dot(texture(uTex, vUV + px.yx).rgb - texture(uTex, vUV - px.yx).rgb, vec3(.33)))) * 2.6 + pit * .35 + pow(1. - ndv, 2.2) * .95 + fin * .5 * tx.a; alb *= vec3(.2, .3, .34); em += vec3(.25, 1., .82) * e * (1.05 + .35 * sin(uT * 2.6 + vO.x * 9.)); }
  else if (V0 == 4) { vec3 rb = rainbow(vO.x * .9 - vO.y * .7 + ndv * .6 - uT * .16); alb = mix(alb * .6, rb, .5); em += rb * (.24 + .7 * pow(1. - ndv, 2.)); sil = max(sil, .5); }
  else if (V0 == 5) { alb *= vec3(.24, .3, .5); vec2 q = vO.xy * vec2(7., 11.) + uSeed; float n1 = ns(q + vec2(uT * 1.7, 0.)) - ns(q * 1.7 - vec2(uT * 1.3, uT * .4)), z = pow(1. - clamp(abs(n1) * 3.6, 0., 1.), 7.) * (.55 + .8 * step(.35, fract(uT * 3.1 + ns(vec2(uT * 9.))))); em += vec3(.62, .86, 1.) * (z * 2.4 + pow(1. - ndv, 2.4) * 1.2); }
  vec3 c = alb * (amb + sunC * wrap); c = mix(c, env * mix(vec3(1.), alb * 1.6, .75), clamp(sil * .55, 0., .8)); c += env * fres * .34 * mix(.25, 1., clamp(N.y * .7 + .5, 0., 1.)) + (sunC * .9 + uTop * .2) * spec;
  c += rainbow(ndv * 1.3 + vO.x * .6 - vO.y) * sil * .09 * (amb.g + .2);
  if (fin > .5) { float solid = smoothstep(.9, .95, tx.a); c = c * mix(1., .7, solid) + alb * sunC * clamp(-ndl * .5 + .5, 0., 1.) * .55 * (1. - solid); a = mix(a, 1., solid); } // light through the thin fins (thick ones stay solid)
  // the lamp on the lure
  { vec3 L = uLamp.xyz - vW; float d = length(L); if (uLamp.w > 0.) { float k = pow(clamp(1. - d / uLamp.w, 0., 1.), 1.6), nl = clamp(dot(N, L / d) * .7 + .3, 0., 1.); c += alb * uLampC * k * nl * 1.7 + uLampC * k * pow(max(dot(N, normalize(L / d + V)), 0.), 40.) * .6; } }
  c += uRim * pow(1. - ndv, 2.6) * (uTop * .9 + vec3(.05, .09, .14));
  c = mix(c, vec3(.004, .016, .034) + uTop * .05 * pow(1. - ndv, 2.) , uShade); em *= 1. - uShade * .75;
  if (part > 3.5) { em += alb * (1.7 + .5 * sin(uT * 3.)); }
  float fog = 1. - exp(-uFogD * length(uCam - vW)); c = mix(c, uFog, clamp(fog, 0., 1.)); c += em * (1. - clamp(fog, 0., 1.) * .6) + uGlow * alb;
  c = mix(c, vec3(1.), uHit); a *= uFade;
  o = vec4(c * a, a);
}`;
  /* --- drawing: one kit per 3D picture (context) --- */
  const kits = new WeakMap();
  const ENV = () => ({ cam: [0, 0, 5], sun: [.25, .9, .35], sunC: [1.05, 1.0, .92], top: [.42, .58, .74], bot: [.06, .12, .2], fog: [.02, .08, .16], fogD: 0, lamp: [0, 0, 0, 0], lampC: [.7, .9, 1], caus: 0, rim: .25 });
  function on(gl) {
    let k = kits.get(gl); if (k) return k;
    const P = GLX.prog(gl, VS, FS, ['aP', 'aN', 'aUV', 'aA']), u = P.u, meshes = new Map(), Mx = GLX.M.id(), MAX = 40;
    function get(sp, q) {
      const key = sp.id + ':' + q; let e = meshes.get(key); if (e) { meshes.delete(key); meshes.set(key, e); return e; }
      const r = model(sp, q); e = { mesh: GLX.mesh(gl, r.v, r.i, LAY), tex: GLX.texture(gl, r.cv), r }; meshes.set(key, e);
      if (meshes.size > MAX) { const old = meshes.keys().next().value, x = meshes.get(old); x.mesh.free(); gl.deleteTexture(x.tex); meshes.delete(old); }
      return e;
    }
    k = {
      gl, has: (sp, q = 512) => meshes.has(sp.id + ':' + q), load: (sp, q = 512) => get(sp, q),
      begin(VP, env, t) {
        const e = Object.assign(ENV(), env); gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uT, t); gl.uniform1i(u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
        gl.uniform3fv(u.uCam, e.cam); const l = Math.hypot(...e.sun); gl.uniform3f(u.uSun, e.sun[0] / l, e.sun[1] / l, e.sun[2] / l); gl.uniform3fv(u.uSunC, e.sunC); gl.uniform3fv(u.uTop, e.top); gl.uniform3fv(u.uBot, e.bot); gl.uniform3fv(u.uFog, e.fog); gl.uniform1f(u.uFogD, e.fogD); gl.uniform4fv(u.uLamp, e.lamp); gl.uniform3fv(u.uLampC, e.lampC); gl.uniform1f(u.uCaus, e.caus); this.rim = e.rim;
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      },
      // f: { x, y, z, yaw, pitch, roll, s, amp, freq, ph, bend, v (variant), fade, shade, hit, glow, flap, seed, tilt }
      fish(sp, f, q = 512) {
        const e = get(sp, q), r = e.r, sc = f.s || 1;
        GLX.M.trs(Mx, f.x || 0, f.y || 0, f.z || 0, f.yaw || 0, f.pitch || 0, (f.roll || 0) + (r.lay ? (f.tilt == null ? -1.05 : f.tilt) : 0), sc);
        gl.uniformMatrix4fv(u.uM, false, Mx); const wv = r.wave;
        gl.uniform4f(u.uSwim, (f.amp == null ? .055 : f.amp) * (r.lay || r.soft ? .25 : wv > 1.5 ? .8 : 1), (f.freq || 4.2) * wv, f.ph || 0, f.bend || 0); gl.uniform2f(u.uFlap, f.flap == null ? .7 : f.flap, f.flapF || 5);
        gl.uniform3f(u.uSc, r.sc, r.gill, 0); gl.uniform1f(u.uSil, r.silver); gl.uniform1i(u.uVar, f.v || 0); gl.uniform1f(u.uFade, f.fade == null ? 1 : f.fade); gl.uniform1f(u.uShade, f.shade || 0); gl.uniform1f(u.uHit, f.hit || 0); gl.uniform1f(u.uRim, f.rim == null ? this.rim : f.rim); gl.uniform1f(u.uGlow, (f.glow || 0) + r.glow); gl.uniform1f(u.uSeed, f.seed || 0);
        gl.bindTexture(gl.TEXTURE_2D, e.tex); e.mesh.draw();
      }
    };
    kits.set(gl, k); return k;
  }

  /* --- a still picture of a 3D fish (cards, lists): drawn once in a shared hidden canvas --- */
  let SH = null; const stills = new Map();
  function still(sp, w, h, o = {}) {
    const key = [sp.id, w, h, o.v || 0, o.yaw == null ? '' : o.yaw, o.pitch || 0, o.shade || 0].join(':'); if (stills.has(key)) return stills.get(key);
    if (!GLX.ok()) return null;
    try {
      if (!SH || SH.gl.isContextLost()) { const c = document.createElement('canvas'), gl = GLX.get(c, { alpha: true, preserveDrawingBuffer: true }); if (!gl) return null; SH = { c, gl, VP: GLX.M.id(), P: GLX.M.id(), V: GLX.M.id() }; }
      const { c, gl } = SH, dpr = Math.min(2, window.devicePixelRatio || 1), k = on(gl); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const r = model(sp, 512), b = r.box, bw = b[2] - b[0], bh = r.lay ? (b[3] - b[1]) * .62 : b[3] - b[1], yaw = o.yaw == null ? -.42 : o.yaw, need = Math.max(bw * (Math.abs(Math.cos(yaw)) * .96 + .1) / (w / h), bh * 1.06), D = need / 2 / Math.tan(.24) + .3;
      GLX.M.persp(SH.P, .48, w / h, .1, 20); GLX.M.view(SH.V, 0, 0, D); GLX.M.mul(SH.VP, SH.P, SH.V);
      k.begin(SH.VP, Object.assign({ cam: [0, 0, D], sun: [-.35, .85, .5], top: [.55, .68, .82], bot: [.12, .17, .24], rim: .35 }, o.env), 1.3);
      const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; k.fish(sp, { x: -cx * Math.cos(yaw), y: r.lay ? 0 : -cy, z: cx * Math.sin(yaw), yaw, pitch: o.pitch || 0, amp: .03, ph: 1, v: o.v, shade: o.shade });
      const url = c.toDataURL('image/png'); stills.set(key, url); if (stills.size > 260) stills.delete(stills.keys().next().value); return url;
    } catch (e) { console.warn('still', e); return null; }
  }
  // the flat side picture of a fish (without the strip of fins below it): for small pictures of the game-only creatures
  const pics = new Map();
  function pic(sp, q = 256) { const k = sp.id + ':' + q; if (pics.has(k)) return pics.get(k); const r = model(sp, q); if (!r.hs) { const u = still(sp, q, Math.round(q * .6)); if (!u) return null; const im = new Image(); im.src = u; pics.set(k, im); return im; } const c = K().mkCanvas(r.cv.width, r.hs); c.getContext('2d').drawImage(r.cv, 0, 0); pics.set(k, c); return c; }
  return { model, on, still, pic, EXTRA, Mesh, ENV, tools: { squid, octopus, fromPicture, ordinary, softSkin, side } };
})();
