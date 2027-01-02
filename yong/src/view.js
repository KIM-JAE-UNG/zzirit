/* ===== 멸치에서 용까지 — the eye: where it looks, and everything it draws ===== */
function View(cv) {
  const X = GLX(cv); if (!X) return null; const gl = X.gl, V0 = { X }; let W = 0, H = 0, B = null, scale = 1; const nz = noiseTex(X), sky = Sky(X), floor = Floor(X), fish = School(X), post = Post(X), cam = V0.cam = { x: 0, y: -12, w: 12, h: 26, d: 36, sx: 0, sy: 0, sh: 0, rot: 0, punch: 0 }, FOV = .62, TF = Math.tan(FOV / 2);
  V0.fish = fish; V0.floor = floor; V0.st = { storm: 0, fl: [0, 20, 0, 0], ex: 1, sat: 1.2, fade: 1, hit: [0, 0, 0], rift: 0, slow: 0 };
  V0.size = (w, h, s) => { scale = s || scale; W = Math.max(2, Math.round(w * scale)); H = Math.max(2, Math.round(h * scale)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } if (B) B.free(); B = X.fbo(W, H, { depth: true, msaa: 4 }); post.size(W, H); V0.w = W; V0.h = H; };
  /* how big a thing x wide is on the page, and where a place in the sea is on the page */
  V0.asp = () => W / H; V0.px = () => H / cam.h; V0.at = (x, y) => [.5 + near(x, cam.x) / (cam.h * W / H), .5 - (y - cam.y) / cam.h];
  /* yaw of every swimmer turns smoothly, so that it is seen turning round */
  const YW = new WeakMap(), turn = (o, dx, dt, k = 9) => { let y = YW.get(o); if (!y) { y = { a: dx < 0 ? Math.PI : 0, v: 0 }; YW.set(o, y); } const want = dx < 0 ? Math.PI : 0, na = y.a + (want - y.a) * (1 - Math.exp(-k * dt)); y.v += ((na - y.a) / Math.max(.004, dt) * .05 - y.v) * .3; y.a = na; return y; };
  V0.face = (o, dx, dy, dt) => { const y = turn(o, dx, dt), left = Math.cos(y.a) < 0; return [y.a, left ? Math.atan2(-dy, -Math.min(dx, -.12)) : Math.atan2(dy, Math.max(dx, .12)), y.v]; };
  V0.frame = (S, dt, t) => {
    const me = S.me, st = V0.st, asp = W / H; X.frames++; cam.h = cam.w / Math.min(asp, .62); if (asp > .62) cam.h = cam.w / .62 * (1 - .18 * ss(.62, 1.6, asp)); const vh = cam.h, vw = vh * asp; cam.vw = vw; cam.d = vh / 2 / TF; const ex = cam.x + cam.sx, ey = cam.y + cam.sy, eye = [ex, ey, cam.d], VP = M4.mul(M4.persp(FOV, asp, Math.max(1, cam.d * .2), cam.d + 110), M4.look(eye, [ex, ey, 0], [Math.sin(cam.rot), Math.cos(cam.rot), 0])); V0.VP = VP;
    const s = ST[me.st], glow = me.dead ? 0 : 1, U = V0.U = { uVP: VP, uEye: eye, uT: t, uRes: [W, H], uTan: [TF * asp, TF], uNz: nz, uSt: st.storm, uWide: vw, uHk: [ex + near(me.x, ex), me.y, 1.2, 2.6 + me.L * 1.5], uHc: [.20 * glow, .50 * glow, .68 * glow], uFl: st.fl, uOb: [0, 0, 0, 0], uOc: [1, .8, .4], uRift: st.rift }; if (S.orb && !S.orb.gone) { const o = S.orb; U.uOb = [ex + near(o.x, ex), o.y, .6, 5.5 + Math.sin(t * 4) * .5]; U.uOc = [1.9, 1.35, .55]; } if (V0.extraU) V0.extraU(U, S);
    B.bind(); gl.clear(gl.DEPTH_BUFFER_BIT); sky.draw(U); floor.tris = 0; floor.draw(U, { x: ex, y: ey, w: vw, h: vh, d: cam.d });
    fish.begin(); const seen = (x, y, r) => Math.abs(near(x, ex)) < vw * .5 + r && Math.abs(y - ey) < vh * .5 + r, mine = me.L * EAT; for (const q of S.S) { if (!q.f.length || !seen(q.x, q.y, 14)) continue; const p = PREY[q.k], id = p.id === 'fry' ? 'anchovy' : p.id; for (const f of q.f) { if (!seen(f.x, f.y, f.L)) continue; const [yaw, pit, bd] = V0.face(f, f.dx, f.dy, dt), v = Math.hypot(f.vx, f.vy); fish.put(id, ex + near(f.x, ex), f.y, Math.sin(f.ph * 3) * .5, f.L, yaw + .22 * Math.sin(f.ph * 5), pit, f.stun > 0 ? 2.6 : 0, f.ph * 7, f.gold ? 1 : f.L > mine * 1.55 && f.L > me.L ? 0 : 0, f.stun > 0 ? .55 : 0, f.ph, .5 + v / p.sp * .7, clamp(bd, -.6, .6), 1, 1, 0); } }
    if (V0.cast) V0.cast(S, dt, t, { ex, ey, seen }); fish.draw(U); if (V0.after) V0.after(S, dt, t, U, { ex, ey, seen });
    B.done(); post.run(B, { w: W, h: H, t, ex: st.ex, th: 1.05, bk: .15, sat: st.sat, vg: .34, ca: .010 + cam.punch * .05, pw: 1.24, fade: st.fade, hit: st.hit });
  };
  return V0;
}
