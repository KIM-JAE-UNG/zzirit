/* ===== 3D tools (WebGL2, no library): a context, programs, matrices, meshes. Shared by the fish (fish3d.js) and the
   game's sea (deepgl.js). Everything that draws in 3D asks here first: GLX.ok() is false on a device without WebGL2, and
   then the 2D versions are used instead. ===== */
const GLX = (() => {
  let can = null;
  // can this device draw in 3D? (asked once; a software renderer counts as "no" unless a check asks for it)
  function ok() {
    if (can != null) return can;
    try {
      if (window.ZZ_NO3D) return (can = false);
      const c = document.createElement('canvas'), gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: !window.ZZ_SOFT3D });
      can = !!gl; if (gl) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    } catch (e) { can = false; }
    return can;
  }
  function get(canvas, opt) {
    try { return canvas.getContext('webgl2', Object.assign({ alpha: false, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }, opt)); } catch (e) { return null; }
  }
  function shader(gl, type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) { const log = gl.getShaderInfoLog(s); console.error('shader', log, src.split('\n').map((l, i) => (i + 1) + ' ' + l).slice(0, 400).join('\n').slice(0, 1200)); throw new Error('shader: ' + log); }
    return s;
  }
  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
  // attribs: names bound to 0, 1, 2 … so that every mesh fits every program
  function prog(gl, vs, fs, attribs = []) {
    const p = gl.createProgram(); gl.attachShader(p, shader(gl, gl.VERTEX_SHADER, HEAD + vs)); gl.attachShader(p, shader(gl, gl.FRAGMENT_SHADER, HEAD + fs));
    attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  const M = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(o, a, b) { for (let c = 0; c < 4; c++) { const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3]; for (let r = 0; r < 4; r++) M._[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3; } o.set(M._); return o; },
    _: new Float32Array(16),
    persp(o, fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    // a camera at (x, y, z) looking along -z, rolled a little (r) and tipped (p) and turned (w)
    view(o, x, y, z, r = 0, p = 0, w = 0) {
      const cr = Math.cos(-r), sr = Math.sin(-r), cp = Math.cos(-p), sp = Math.sin(-p), cw = Math.cos(-w), sw = Math.sin(-w);
      // R = Rz(-r) * Rx(-p) * Ry(-w)
      const a00 = cr * cw - sr * sp * sw, a01 = -sr * cp, a02 = cr * sw + sr * sp * cw;
      const a10 = sr * cw + cr * sp * sw, a11 = cr * cp, a12 = sr * sw - cr * sp * cw;
      const a20 = -cp * sw, a21 = sp, a22 = cp * cw;
      o[0] = a00; o[1] = a10; o[2] = a20; o[3] = 0; o[4] = a01; o[5] = a11; o[6] = a21; o[7] = 0; o[8] = a02; o[9] = a12; o[10] = a22; o[11] = 0;
      o[12] = -(a00 * x + a01 * y + a02 * z); o[13] = -(a10 * x + a11 * y + a12 * z); o[14] = -(a20 * x + a21 * y + a22 * z); o[15] = 1; return o;
    },
    // move, turn (yaw about y, then pitch about z, then roll about x) and size
    trs(o, x, y, z, yaw, pitch, roll, s, sy = s, sz = s) {
      const cy = Math.cos(yaw), syy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      // Ry * Rz * Rx
      o[0] = cy * cp * s; o[1] = sp * s; o[2] = -syy * cp * s; o[3] = 0;
      o[4] = (-cy * sp * cr + syy * sr) * sy; o[5] = cp * cr * sy; o[6] = (syy * sp * cr + cy * sr) * sy; o[7] = 0;
      o[8] = (cy * sp * sr + syy * cr) * sz; o[9] = -cp * sr * sz; o[10] = (-syy * sp * sr + cy * cr) * sz; o[11] = 0;
      o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
    }
  };
  // a full-screen triangle
  function screenTri(gl) { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { draw() { gl.bindVertexArray(v); gl.drawArrays(gl.TRIANGLES, 0, 3); } }; }
  // interleaved mesh: layout = [3, 3, 2, 4] floats per attribute
  function mesh(gl, verts, idx, layout) {
    const v = gl.createVertexArray(); gl.bindVertexArray(v);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    const st = layout.reduce((a, b) => a + b, 0) * 4; let off = 0;
    layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, off); off += n * 4; });
    gl.bindVertexArray(null);
    const type = idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, n = idx.length;
    return { v, n, draw() { gl.bindVertexArray(v); gl.drawElements(gl.TRIANGLES, n, type, 0); }, free() { gl.deleteVertexArray(v); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
  }
  function texture(gl, src, o = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, o.straight ? false : true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (o.mip !== false) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  }
  return { ok, get, prog, M, screenTri, mesh, texture };
})();
