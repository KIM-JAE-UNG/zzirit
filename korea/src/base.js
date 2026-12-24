/* ===== 찌릿 — tools every part of the world uses: painted things, thin lines, lights, many copies of one shape ===== */
let WD = { id: 'kr', br: { kind: 'none' } };
const RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt), wrap = a => { a %= 6.283185307; return a > Math.PI ? a - 6.283185307 : a < -Math.PI ? a + 6.283185307 : a; };
const spr2 = (a, b, k, dt) => ease(a, b, k, dt), angd = (a, b) => wrap(b - a), cl3 = clamp; // (names the older parts use)
function Base(X) {
  const gl = X.gl, W = {}; W.P = { solid: X.prog('solid', SOLID_VS, SOLID_FS), depth: X.prog('depth', SHADOW_VS, SHADOW_FS), line: X.prog('line', LINE_VS, LINE_FS), spark: X.prog('spark', SPARK_VS, SPARK_FS) };
  W.quad = () => { const g = new Geo(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.v([x, y, 0], [0, 0, 1]); g.quad(0, 1, 2, 3); return g; }; W.strip = () => { const g = new Geo(); for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) g.v([x, y, 0], [0, 0, 1]); g.quad(0, 1, 2, 3); return g; };
  // four rows of four numbers for every copy; the list may grow
  W.free = (geo, L) => { const n = Array.isArray(L) ? L.length : L, m = X.mesh(geo), a = new Float32Array(Math.max(1, n) * 16); if (Array.isArray(L)) L.forEach((l, i) => a.set(l, i * 16)); const b = gl.createBuffer(); let cap = a.length; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(4 + k, 1); } gl.bindVertexArray(null); m.inst = n; m.re = q => { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (q.length > cap) { cap = Math.ceil(q.length * 1.4 / 16) * 16; gl.bufferData(gl.ARRAY_BUFFER, cap * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, q); }; return m; };
  W.herd = (m, L, ex) => { m.many(L, ex); return m; }; W.cull = () => { }; W.lamps = []; W.bLamps = []; W.house = [0, -999, 0]; W.props = []; return W;
}
