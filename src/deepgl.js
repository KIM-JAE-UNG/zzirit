/* ===== 찌릿 — the game's sea in 3D (WebGL2, own engine). It only draws: deepui.js says what is where.
   The picture is a cut through the sea, like looking into an aquarium: above the water line sky, clouds, islands and the
   sea running to the horizon; below it the water itself, from bright shallows with sun rays down to the black deep where
   only the lamp on the lure and living lights shine. The far picture is drawn at half size (it is soft anyway) and the
   fish, the line and the sparks on top at full size. Lengths in units (u), y up, the surface at 0. ===== */
const DGL = (() => {
  const M = GLX.M, TAN = Math.tan(19 * Math.PI / 180); // half the camera's opening, top to bottom
  /* --- noise: a tile that repeats, four kinds in one picture --- */
  function noiseTile(N = 256) {
    const R = dpRngGL(7), out = new Uint8Array(N * N * 4);
    const octave = (f, ph) => { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = R(); return (x, y) => { const u = x * f / N, v = y * f / N, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10), q = (i, j) => g[(j % f) * f + i % f]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; };
    const A = [4, 8, 16, 32, 64].map(f => octave(f)), B = [6, 12, 24, 48, 96].map(f => octave(f)), C = [5, 10, 20, 40, 80].map(f => octave(f));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, f = O => { let s = 0, a = .5; for (const o of O) { s += o(x, y) * a; a *= .5; } return s / .97; }; let r = 0, a = .55; for (const o of C) { r += (1 - Math.abs(o(x, y) * 2 - 1)) * a; a *= .5; }
      out[k] = Math.max(0, Math.min(255, ((f(A) - .5) * 1.7 + .5) * 255)); out[k + 1] = Math.max(0, Math.min(255, ((f(B) - .5) * 1.7 + .5) * 255)); out[k + 2] = Math.max(0, Math.min(255, (r / 1.07) * 255)); out[k + 3] = R() * 255;
    }
    return { N, d: out };
  }
  function dpRngGL(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  const SCREEN = 'in vec2 aP; out vec2 vP; void main() { vP = aP; gl_Position = vec4(aP, 0., 1.); }';
  /* --- the far picture --- */
  const BG = `
in vec2 vP; out vec4 o;
uniform vec3 uCam; uniform vec2 uHalf; uniform float uRoll, uT, uWave, uTurb, uNight, uCloud, uWall, uGlow, uDay, uZone; uniform sampler2D uN;
uniform vec3 uPal[8]; uniform float uStop[8]; uniform vec3 uSkyT, uSkyH, uSunC, uSun, uRock, uGrow; uniform vec4 uLamp; uniform vec3 uLampC; uniform vec4 uBolt;
float N(vec2 p) { return texture(uN, p).r; } float Nb(vec2 p) { return texture(uN, p).g; } float Nr(vec2 p) { return texture(uN, p).b; }
float wave(float x) { return uWave * (sin(x * .55 + uT * 1.0) * .5 + sin(x * 1.25 - uT * 1.55) * .27 + sin(x * 2.7 + uT * 2.2) * .1); }
vec3 water(float y) { float d = max(-y, 0.); vec3 c = uPal[0]; for (int i = 1; i < 8; i++) c = mix(c, uPal[i], smoothstep(uStop[i - 1], uStop[i], d)); return c; }
vec3 sky(vec3 r) {
  float h = max(r.y, 0.), k = pow(clamp(h * 2.5, 0., 1.), .62); vec3 c = mix(uSkyH, uSkyT, k);
  vec3 S = normalize(uSun); float sd = max(dot(normalize(r), S), 0.);
  float disc = smoothstep(.99952, .99968, sd) * (1. - uNight), sw = pow(sd, 700.) * .5 + pow(sd, 90.) * .24 + pow(sd, 9.) * .11; c = mix(c, mix(vec3(1.), uSunC, .35), clamp(sw, 0., 1.));
  if (uNight > .02) { // the moon and the stars
    float md = length(r.xy / max(-r.z, .1) - S.xy / max(-S.z, .1)); c += vec3(.85, .92, 1.) * uNight * (smoothstep(.034, .031, md) * (.75 + .25 * Nb(r.xy * 6.)) + .10 / (1. + md * md * 260.));
    vec2 q = r.xy * 88.; vec2 i = floor(q), f = fract(q) - .5; vec4 z = texture(uN, (i + .5) / 256.); f += (z.rg - .5) * .7; float tw = .6 + .4 * sin(uT * (1. + z.a * 3.) + z.a * 90.); c += mix(vec3(.75, .86, 1.), vec3(1., .93, .86), z.b) * uNight * step(.90, z.a) * smoothstep(.17, .0, length(f)) * tw * smoothstep(.0, .12, h) * (.25 + (z.a - .9) * 9.);
  }
  // clouds: soft heaps, lit from the sun's side
  vec2 q = vec2(r.x * .42 / (h + .34), 1. / (h + .34) * .42) + vec2(uT * .0016, 0.); float d = N(q) * .62 + Nb(q * 2.3 + .3) * .3 + N(q * 5.1) * .1, e = smoothstep(.72 - uCloud * .42, .95 - uCloud * .34, d), l = clamp((d - (N(q + vec2(.012, -.02)) * .62 + Nb(q * 2.3 + .3 + vec2(.02, -.03)) * .3 + N(q * 5.1) * .1)) * 5. + .55, 0., 1.);
  vec3 cc = mix(mix(uSkyH, uSkyT, .45) * .82, uSkyH * .55 + uSunC * .52 + .1 * (1. - uNight), l); c = mix(c, cc, e * smoothstep(.0, .05, h) * .85); c = mix(c, mix(vec3(1.25), uSunC * 1.2, .22), disc * (1. - e * .55));
  // islands on the horizon, two rows
  float x = r.x / max(-r.z, .1), a1 = (N(vec2(x * .16 + .11, .31)) - .46) * .16, a2 = (Nb(vec2(x * .23 + .57, .72)) - .5) * .11;
  vec3 hz = mix(uSkyH, uSkyT, .1); c = mix(c, mix(hz, uPal[3] * .6 + uSkyT * .25, .38), smoothstep(a1, a1 - .0035, r.y) * step(.0, a1)); c = mix(c, mix(hz, uPal[4] * .5 + uSkyT * .12, .62), smoothstep(a2, a2 - .003, r.y) * step(.0, a2));
  return c;
}
// sun rays: thin sheets fanning out from where the sun stands over the water
float rays(vec2 p, float z) { float a = (p.x - uSun.x * 16. - z * .4) / (26. - p.y * .8); float n = N(vec2(a * .55 + uT * .0042 + z * .017, uT * .0061 + z * .03)) * .6 + Nb(vec2(a * 1.5 - uT * .0067, .4 + uT * .008 + z * .05)) * .4; return smoothstep(.5, .84, n); }
// one sheet of rock at one distance: x mask, y grain, z how much it faces the light above, w how far inside
vec4 rock(vec3 q, float seed, float w0) {
  float s = q.x < 0. ? 0. : .5, y = q.y, e = w0 + (N(vec2(y * .0105 + seed, s + seed * .7)) - .5) * 11. + (Nb(vec2(y * .043 + seed * 3.1, s + .2)) - .5) * 4.6 + (Nr(vec2(y * .15 + seed, abs(q.x) * .035 + s)) - .5) * 1.6;
  e += smoothstep(-7., -.4, y) * smoothstep(-7., -.4, y) * 9.; float inn = abs(q.x) - e; if (inn < -.35) return vec4(0.);
  vec2 g = q.xy * vec2(.043, .066) + seed; vec2 g1 = g * 2.7 + .2, g2 = g * 7.3; float a = Nr(g), b = N(g1), c = Nb(g2), dn = (Nr(g + vec2(.003, .014)) - a) * 2.1 + (N(g1 + vec2(.006, .034)) - b) * 1.9 + (Nb(g2 + vec2(.01, .055)) - c) * 1.15;
  float st = Nb(vec2(q.x * .02 + seed, y * .36 + a * .5)), cr = smoothstep(.0, .05, abs(N(g * 1.55 + .63) - .5)) * .45 + .55;
  return vec4(smoothstep(-.10, .10, inn), clamp((a * .34 + b * .26 + c * .16 + st * .3) * cr, 0., 1.), clamp(.42 - dn * 1.9 + (st - .5) * .5, 0., 1.6) * cr, clamp(inn, 0., 9.));
}
void main() {
  float cr = cos(uRoll), sr = sin(uRoll); vec2 s = vec2(vP.x * uHalf.x, vP.y * uHalf.y); s = mat2(cr, sr, -sr, cr) * s; vec3 rd = vec3(s, -1.); vec3 p0 = uCam + rd * uCam.z; float hh = wave(p0.x), px = uCam.z * uHalf.y * .004; vec3 c;
  if (p0.y > hh) {
    if (rd.y >= -.0006) c = sky(normalize(rd));
    else { // the sea running away to the horizon
      float t = uCam.y / -rd.y; vec3 q = uCam + rd * t; float far = clamp(-q.z / 260., 0., 1.); vec2 u = q.xz * vec2(.040, .075); vec2 g = vec2(N(u + uT * .006) - N(u + vec2(.02, 0.) + uT * .006) + (Nb(u * 3.1 + uT * .012) - Nb(u * 3.1 + vec2(.03, 0.) + uT * .012)) * .5, Nb(u * 1.7 - uT * .009) - Nb(u * 1.7 + vec2(0., .02) - uT * .009) + (N(u * 3.7 - uT * .014) - N(u * 3.7 + vec2(0., .03) - uT * .014)) * .5) * mix(2.3, .28, sqrt(far)) * (.5 + uWave);
      vec3 n = normalize(vec3(g.x, 1., g.y)), v = normalize(rd), r = reflect(v, n); r.y = abs(r.y); float fr = .03 + .97 * pow(1. - max(dot(-v, n), 0.), 5.); vec3 S = normalize(uSun);
      c = mix(mix(uPal[1], uPal[0], .35 + g.y * 1.4), mix(uSkyH, uSkyT, clamp(r.y * 1.6, 0., 1.)), clamp(fr * 1.15, 0., 1.)); c += uSunC * pow(max(dot(r, S), 0.), 240.) * 2.6 * (1. - uNight * .6); c += vec3(.9, .97, 1.) * smoothstep(.71, .86, Nb(u * vec2(3.1, 5.) + uT * .012)) * .13 * (1. - far) * uWave * (uDay + .15); c = mix(c, uSkyH, smoothstep(.35, 1., far) * .75);
    }
  } else {
    float dep = hh - p0.y; vec3 v = normalize(rd); float yy = p0.y + rd.y * 16.; c = water(yy * .55 + p0.y * .45); float lightK = exp(-dep / 15.) * uDay;
    c *= 1. + .22 * vP.y * exp(-dep / 60.);
    // the ceiling: the skin of the water seen from below
    if (rd.y > .0005) {
      float t = -p0.y / rd.y; vec2 q = vec2(p0.x + rd.x * t, -t); float fo = exp(-t * (.028 + .03 * uTurb)); vec2 u = q * vec2(.052, .034); float w1 = N(u + vec2(uT * .009, uT * .004)), w2 = Nb(u * 1.35 - vec2(uT * .007, uT * .01)), web = pow(clamp(1. - abs(w1 - w2) * 4.4, 0., 1.), 3.);
      c = mix(c, mix(uPal[0], uSkyH, .4) * (.62 + .5 * w1) + uSunC * web * .55 * (.25 + uDay), fo * .92);
    }
    // rays in three depths of water
    if (lightK > .004) { float r = 0.; for (int i = 0; i < 3; i++) { float z = float(i) * 9.; vec2 q = p0.xy + rd.xy * z; r += rays(q, z) * exp(min(q.y, 0.) / (16. + z * .25)) * (1. - float(i) * .22); } c += (uSunC * .5 + uPal[0] * .6) * r * .42 * uDay * smoothstep(0., 2.5, dep + 1.2); }
    // far lights of the deep: slow points, and clouds of them
    float dk = smoothstep(70., 130., -yy) * uGlow; if (dk > .01) { vec2 q = (p0.xy + rd.xy * 26.) * .42; vec2 i = floor(q), f = fract(q) - .5; vec4 z = texture(uN, (i + .5) / 256.); f += (vec2(z.r, z.g) - .5) * .7; float on = pow(.5 + .5 * sin(uT * (.4 + z.a) + z.a * 70.), 3.); c += mix(vec3(.15, .85, 1.), z.b > .5 ? vec3(.75, .4, 1.) : vec3(.3, 1., .7), z.r) * dk * step(.8, z.a) * on * exp(-dot(f, f) * 90.) * .55; c += mix(vec3(.02, .10, .16), vec3(.09, .03, .15), uZone) * dk * pow(N(p0.xy * .012 + rd.xy * .2 + uT * .002), 3.) * .8; }
    // the rocks, far to near
    for (int i = 0; i < 3; i++) {
      float z = i == 0 ? 34. : i == 1 ? 19. : 9.; vec3 q = p0 + rd * z; if (q.y > -.2) continue; float sd = float(i) * .37 + .13; vec4 k = rock(q, sd, uWall + (i == 0 ? 4.6 : i == 1 ? 2.2 : 1.2)); if (k.x <= 0.) continue;
      float fog = exp(-z * (.030 + .03 * uTurb)); float dq = max(-q.y, 0.), day = exp(-dq / 26.) * uDay; vec3 wl = water(q.y + 6.); vec3 lit = mix(wl, vec3(dot(wl, vec3(.3, .5, .2))), .28) * (.22 + 1.35 * k.z) + uSunC * day * k.z * k.z * .62;
      vec3 base = mix(uRock * .34, uRock * 1.5, k.y); float up = smoothstep(.62, 1.0, k.z), gr = smoothstep(46., 6., dq); // weed and coral on the ledges
      base = mix(base, uGrow * (.6 + .8 * k.y), up * gr * .85); vec2 cq = q.xy * 1.25; vec2 ci = floor(cq); vec4 cz = texture(uN, (ci + sd * 37. + .5) / 256.); vec2 cf = fract(cq) - .5 + (cz.rg - .5) * .5; float cd = length(cf); base = mix(base, mix(vec3(.86, .34, .52), mix(vec3(.55, .42, .9), vec3(.95, .82, .5), step(.5, cz.b)), step(.33, cz.b)), step(.74, cz.a) * smoothstep(.36, .2, cd + (k.y - .5) * .3) * gr * smoothstep(-.02, .3, k.w) * .8);
      vec3 col = base * lit * (1.25 + .5 * uDay) * mix(.30, 1., exp(-k.w * .16)); float ld = length(vec3(q.xy, -z) - uLamp.xyz), la = pow(clamp(1. - ld / (uLamp.w * 1.9), 0., 1.), 2.); col += base * uLampC * la * (.5 + k.z) * 1.6;
      col += mix(vec3(.1, .9, 1.), vec3(.85, .35, 1.), step(.5, cz.r)) * step(.86, cz.a) * smoothstep(.16, .0, cd) * dk * (.55 + .45 * sin(uT * 1.3 + cz.g * 40.)) * smoothstep(.1, .5, k.w); // living dots
      col += uBolt.rgb * uBolt.a * k.z * .7; col *= mix(.45, 1., smoothstep(0., .9, k.w) * .4 + .6); c = mix(c, mix(water(q.y * .6 + yy * .4), col, fog), k.x);
    }
    // light hanging in the water round the lamp, and a lightning flash
    { vec2 d = p0.xy - uLamp.xy; float r2 = dot(d, d) / (uLamp.w * uLamp.w); c += uLampC * (.24 / (1. + r2 * 26.) + .075 / (1. + r2 * 4.)) * (.22 + .78 * smoothstep(8., 70., dep + 60. * (1. - uDay))); c += uBolt.rgb * uBolt.a * (.10 + .8 / (1. + r2 * 10.)); }
    c += (uPal[0] * .8 + uSunC * .25) * exp(-dep * 1.1) * .22 * (.2 + uDay); // the bright rim under the water line
  }
  o = vec4(c, 1.);
}`;
  const COPY = `
in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform float uSeed; uniform vec4 uTint; uniform float uSat;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() { vec3 c = texture(uTex, vP * .5 + .5).rgb; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, uSat); c = c / (1. + c * .18) * 1.16; o = vec4(c + (h(gl_FragCoord.xy + uSeed) - .5) / 180., 1.); }`;

  /* --- small things: one quad each, many at once. type: 0 glow 1 bubble 2 scale 3 star 4 ring 5 streak 6 jellyfish 7 drop 8 picture 9 arc gauge 10 minnow 11 weed 12 smoke 13 strike ring --- */
  const SVS = `
in vec2 aP; in vec3 iP; in vec2 iS; in vec2 iR; in vec4 iC; in vec4 iE; uniform mat4 uVP; uniform float uT; out vec2 v; flat out float ty; out vec4 col, ex; out float vy;
void main() { float c = cos(iR.x), s = sin(iR.x); vec2 q = aP * iS; if (iR.y == 11.) q.x += sin(uT * 1.1 + iE.x + (aP.y + 1.) * 1.6) * (aP.y + 1.) * (aP.y + 1.) * .11 * iS.y * .5; q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); v = aP; ty = iR.y; col = iC; ex = iE; vy = iP.y + q.y; gl_Position = uVP * vec4(iP + vec3(q, 0.), 1.); }`;
  const SFS = `
in vec2 v; flat in float ty; in vec4 col, ex; in float vy; out vec4 o; uniform float uT; uniform sampler2D uTex, uN;
const float PI = 3.14159265;
vec4 add(vec3 c, float a) { return vec4(c * a, 0.); } vec4 over(vec3 c, float a) { return vec4(c * a, a); }
void main() {
  int T = int(ty + .5); float r = length(v), aa = fwidth(r) * 1.2; vec3 c = col.rgb; float A = col.a;
  if (T == 0) { float k = max(0., 1. - r); o = add(c, A * k * k * (1. + 2. * exp(-r * r * 22.))); }
  else if (T == 1) { float ring = smoothstep(1., 1. - aa * 1.5 - .02, r) * (smoothstep(.62, .97, r) * .75 + .1); vec2 h = v - vec2(-.38, .42); float hl = exp(-dot(h, h) * 26.) + .35 * exp(-dot(v + vec2(-.34, .5), v + vec2(-.34, .5)) * 16.); o = vec4(c * A * (ring + hl), A * ring * .35); }
  else if (T == 2) { // a fish scale: round below, a little point above, ridges, a sweep of light
    float tw = ex.x; vec2 p = v; float d = max(length(p + vec2(0., .10)) - .84, dot(vec2(abs(p.x), p.y), vec2(.64, .768)) - .60); float a = smoothstep(aa + .03, -aa, d); if (a < .01) discard;
    float rd = length(p - vec2(0., .95)), rid = .5 + .5 * sin(rd * 21.), edge = smoothstep(-.22, -.02, d), sw = exp(-pow((p.x * .8 + p.y * .5 - tw * 1.5) * 2.4, 2.));
    vec3 k = mix(c * .62, c * 1.12, smoothstep(-1., .8, p.y + p.x * .25)); k *= .86 + .2 * rid * (1. - edge); k += (.5 + .5 * cos(6.283 * (p.y * .5 + tw * .5 + vec3(0., .33, .67)))) * .14; k = mix(k, vec3(1.), sw * .75); k += edge * .35; o = over(k, a * A); }
  else if (T == 3) { vec2 p = abs(v); float s = max(0., 1. - p.x * 9.) * max(0., 1. - p.y) + max(0., 1. - p.y * 9.) * max(0., 1. - p.x) + exp(-r * r * 34.) * 1.2; o = add(c, A * s); }
  else if (T == 4) { float w = ex.y, d = abs(r - ex.x); o = add(c, A * (smoothstep(w + aa, w * .3, d) + .28 * exp(-d * d * 60.))); }
  else if (T == 5) { float k = max(0., 1. - abs(v.x)), e = smoothstep(1., .3, abs(v.y)); o = add(c, A * k * k * e); }
  else if (T == 6) { // a jellyfish: the bell breathes, frills and threads trail behind
    float ph = ex.x + uT * 2.1, b = sin(ph), wd = .62 + .1 * b, hg = .46 - .07 * b; vec2 p = v - vec2(0., .42); vec3 k = vec3(0.); float a = 0.;
    float x = p.x / wd, dome = p.y > 0. ? length(vec2(x, p.y / hg)) : max(abs(x), 1. - (p.y + .16) * 6.25 * .0); float skirt = -.10 - .035 * cos(x * 16. + ph) ; bool inb = (p.y > 0. && dome < 1.) || (p.y <= 0. && p.y > skirt && abs(x) < 1. - p.y * p.y * 4.);
    if (inb) { float e = p.y > 0. ? dome : abs(x); a = .26 + .55 * pow(e, 5.) + .16 * smoothstep(.5, 1., abs(sin(x * 9.))) * (1. - e * .5); k = c * (.8 + .7 * pow(e, 4.)) + .55 * exp(-dot(p - vec2(-.2, .22), p - vec2(-.2, .22)) * 30.); float g = exp(-pow((length((p - vec2(0., .1)) * vec2(1., 1.4)) - .17) * 15., 2.)); k += c * g * .7; a += g * .35; }
    else if (p.y < 0.) { float y = -p.y; for (int i = 0; i < 7; i++) { float fi = float(i) - 3., q = fi * .17 * wd + sin(y * 5.5 - ph * .9 + fi * 1.3) * .055 * (1. + y * 1.3); float L = 1.25 - abs(fi) * .1; float t = smoothstep(.022 + .02 * (1. - y), .0, abs(p.x - q)) * smoothstep(L, L * .3, y); a += t * .34; k += c * t * .6; } for (int i = 0; i < 3; i++) { float fi = float(i) - 1., q = fi * .12 + sin(y * 4. - ph + fi * 2.) * .07 * y; float t = smoothstep(.10 * (1. - y * .9), .0, abs(p.x - q)) * smoothstep(.85, .1, y); a += t * .3; k += (c * .8 + .2) * t * .5; } }
    a = clamp(a, 0., 1.) * A; o = vec4(k * a + c * a * .25, a * .55); }
  else if (T == 7) { float k = smoothstep(1., .55, r); vec2 h = v - vec2(-.25, .35); o = over(c + .5 * exp(-dot(h, h) * 9.), A * k * .9); }
  else if (T == 8) { vec2 uv = mix(ex.xy, ex.zw, vec2(v.x * .5 + .5, .5 - v.y * .5)); vec4 t = texture(uTex, uv); o = vec4(t.rgb * c, t.a) * A; }
  else if (T == 9) { // the line's strain round the lure: an arc open at the bottom. ex: value, low, high, how close to snapping
    float a = atan(v.x, v.y) / PI, w = .055, d = abs(r - .86); if (abs(a) > .80 || d > .13) discard; float k = (a + .80) / 1.60, on = smoothstep(.004, -.004, k - ex.x), zone = step(ex.y, k) * step(k, ex.z), hot = smoothstep(ex.z - .04, 1., k);
    vec3 b = mix(vec3(.12, .24, .4), vec3(.20, .52, .8), zone); b = mix(b, vec3(.62, .10, .26), step(ex.z, k) * .85); vec3 f = mix(vec3(.55, .85, 1.), vec3(1., .22, .42), hot); f = mix(f, vec3(.72, 1., .98), zone * step(ex.y, ex.x) * step(ex.x, ex.z) * .7);
    float al = smoothstep(w + aa, w - aa, d), head = exp(-pow((k - ex.x) * 62., 2.)) * smoothstep(.11, .06, d); vec3 k3 = mix(b, f * (1. + .5 * ex.w * (.5 + .5 * sin(uT * 50.))), on); o = vec4((k3 * al * mix(.5, 1., on) + vec3(1.) * head) * A, (al * mix(.5, .95, on) + head * .5) * A); }
  else if (T == 10) { vec2 p = v; p.y += sin(p.x * 3. + uT * 9. + ex.x) * .12 * (.6 - p.x); float b = length(vec2((p.x - .12) / .7, p.y / .42)) - 1., tl = max(abs(p.y) - (-.42 - p.x) * 1.1 - .06, max(p.x + .42, -.95 - p.x)); float a = smoothstep(.12, -.05, min(b, tl * 2.)); vec3 k = mix(c * .45, c * 1.35, smoothstep(-.3, .45, -p.y + .1)); k += .4 * smoothstep(.12, 0., abs(p.y + .06)) * c; o = over(k, a * A); }
  else if (T == 11) { float y = v.y * .5 + .5, x = v.x + sin(y * 5. + uT * .9 + ex.x) * .10 * y; float st = smoothstep(.07, .02, abs(x)) * .9, lf = 0., sh = 0.; for (int i = 0; i < 2; i++) { float sd = i == 0 ? 1. : -1., k = y * 6. + (i == 0 ? 0. : .5) + ex.x, q = fract(k) - .5, u = x * sd / (.95 - .35 * y); if (u > 0. && u < 1.) { float c0 = u * .62 - .34 + .06 * sin(uT * 1.3 + floor(k) * 2.), th = .20 * pow(sin(PI * min(1., u * .94 + .06)), .7), e = (q - c0) / th; float a2 = smoothstep(1.08, .82, abs(e)); lf = max(lf, a2); sh = max(sh, a2 * (.5 + .5 * e) * (.7 + .5 * u) - .25 * smoothstep(.10, .0, abs(e)) * a2); } } float a = max(st, lf) * smoothstep(1., .86, y); o = over(c * (.38 + .75 * y) * (.55 + .85 * max(sh, st * .5)), a * A); }
  else if (T == 12) { float n = texture(uN, v * .19 + ex.xy + uT * .01).r * .6 + texture(uN, v * .5 - ex.yx - uT * .02).g * .4; float k = smoothstep(1., .1, r + (n - .5) * .9); o = vec4(c * k * A, k * A * ex.z); }
  else if (T == 13) { // the strike: a wide ring that closes on a fixed one. ex: closing radius, target radius, perfect half width, good half width
    float dr = abs(r - ex.y), g = smoothstep(ex.w + aa, ex.w - aa, dr), p = smoothstep(ex.z + aa, ex.z - aa, dr), m = smoothstep(.020 + aa, .012, abs(r - ex.x)), gl2 = exp(-pow((r - ex.x) * 16., 2.)); o = vec4((c * g * .30 + vec3(.80, .97, 1.) * p * .75 + vec3(1.) * m + c * gl2 * .55) * A, (g * .22 + p * .55 + m) * A); }
  else discard;
}`;
  /* --- drifting snow of the sea: placed by the graphics chip itself --- */
  const NVS = `
in vec2 aP; uniform mat4 uVP; uniform vec3 uCam, uDrift; uniform float uT, uStretch, uDeep; uniform vec4 uLamp; uniform vec3 uTint, uLampC; out vec2 v; out vec4 col;
float h(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() { float i = float(gl_InstanceID); vec3 r = vec3(h(i + .1), h(i + 7.7), h(i + 3.3)), box = vec3(26., 21., 26.); vec3 b = r * box + uDrift * (.5 + r.zxy) + vec3(sin(uT * .3 + i), cos(uT * .23 + i * 1.7), 0.) * .5; vec3 p = mod(b - uCam, box) - box * .5; p += uCam; p.z = r.z * 26. - 16.; float sz = (.012 + .035 * r.x * r.x) * (p.z > 4. ? 2.6 : 1.); v = aP; vec2 q = aP * vec2(sz, sz * (1. + uStretch * (.5 + r.y))); float dl = length(p - uLamp.xyz) / uLamp.w, la = pow(clamp(1. - dl, 0., 1.), 1.4); vec3 c = uTint * (.35 + .65 * r.y) + uLampC * la * 1.2; float gl2 = uDeep * step(.90, r.x) * (.5 + .5 * sin(uT * (1. + r.y * 2.) + i)); c += mix(vec3(.2, .9, 1.), vec3(.8, .45, 1.), step(.5, r.y)) * gl2 * 1.5; col = vec4(c, (.22 + .5 * r.z) * (p.z > 4. ? .35 : 1.) * step(p.y, -.3)); if (p.y > -.2) q = vec2(0.); gl_Position = uVP * vec4(p + vec3(q, 0.), 1.); }`;
  const NFS = 'in vec2 v; in vec4 col; out vec4 o; void main() { float r = length(v), k = max(0., 1. - r); o = vec4(col.rgb * col.a * k * (.6 + k), 0.); }';
  /* --- ribbons: the line, lightning --- */
  const RVS = 'in vec3 aP; in vec2 aS; in vec4 aC; uniform mat4 uVP; out vec2 s; out vec4 c; void main() { s = aS; c = aC; gl_Position = uVP * vec4(aP, 1.); }';
  const RFS = 'in vec2 s; in vec4 c; out vec4 o; void main() { float d = abs(s.x), core = smoothstep(1., .35, d), g = (1. - d) * (1. - d); float k = mix(core, g, s.y); o = vec4(c.rgb * c.a * k, c.a * k * (1. - s.y)); }';
  /* --- the near face of the water line --- */
  const WVS = 'in vec2 aP; uniform mat4 uVP; uniform float uX, uW, uT, uWave; out vec2 q; float wave(float x) { return uWave * (sin(x * .55 + uT * 1.0) * .5 + sin(x * 1.25 - uT * 1.55) * .27 + sin(x * 2.7 + uT * 2.2) * .1); } void main() { float x = uX + aP.x * uW, y = wave(x) + mix(-2.6, .16, aP.y); q = vec2(x, wave(x) - y); gl_Position = uVP * vec4(x, y, .02, 1.); }';
  const WFS = `in vec2 q; out vec4 o; uniform float uT, uDay; uniform vec3 uC, uSunC; uniform sampler2D uN;
void main() { float d = q.y, aa = fwidth(d) * 1.4; float n = texture(uN, vec2(q.x * .09 + uT * .012, d * .11 - uT * .01)).g, l = smoothstep(.045 + aa, .0, abs(d - .01)), under = exp(-max(d, 0.) * 2.6) * step(0., d), foam = smoothstep(.60, .80, n + .22 * exp(-max(d, 0.) * 5.)) * exp(-max(d, 0.) * 4.) * step(-.03, d);
  vec3 c = uC * under * (.30 + .3 * n) + vec3(.92, .98, 1.) * (l * (.5 + .4 * uDay) + foam * .34 * (.35 + uDay * .65)); o = vec4(c, clamp(l * .5 + under * .10 + foam * .2, 0., 1.)); }`;
  /* --- over everything: darker corners, flashes, speed lines, a red breath when the line is about to go --- */
  const OFS = `in vec2 vP; out vec4 o; uniform float uVig, uT, uSpeed, uDanger, uAsp; uniform vec4 uFlash; uniform sampler2D uN;
void main() { float r = length(vP * vec2(min(1., uAsp * 1.25), 1.)); float v = smoothstep(.55, 1.5, r) * uVig; vec4 c = vec4(0., .004, .015, 1.) * v; vec2 q = vP * vec2(uAsp, 1.);
  if (uSpeed > .01) { float a = q.x * 9., i = floor(a), f = fract(a) - .5; float h = fract(sin(i * 127.1) * 43758.5453), y = fract(vP.y * .35 + h * 7. - uT * (1.6 + h * 1.4)); float s = smoothstep(.5, .0, abs(f) * 9.) * smoothstep(0., .5, y) * smoothstep(1., .6, y) * step(.55, h) * smoothstep(.25, .9, abs(vP.x)); c += vec4(.55, .8, 1., 0.) * s * uSpeed * .30; }
  if (uDanger > .01) { float e = smoothstep(.62, 1.25, r) * uDanger * (.62 + .38 * sin(uT * 16.)); c = c * (1. - e * .5) + vec4(.95, .10, .30, .35) * e * .62; }
  c = c * (1. - uFlash.a) + vec4(uFlash.rgb, 1.) * uFlash.a; o = c; }`;

  const F = 16; // floats per small thing: place 3, size 2, turn + type 2, colour 4, extra 4, spare 1
  class Batch {
    constructor(max) { this.a = new Float32Array(max * F); this.n = 0; this.max = max; }
    clear() { this.n = 0; }
    // add one: x, y, z, half width, half height, turn, type, r, g, b, alpha, extras
    put(x, y, z, w, h, rot, type, r, g, b, a, e0 = 0, e1 = 0, e2 = 0, e3 = 0) { if (this.n >= this.max) return; const k = this.n++ * F, d = this.a; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = w; d[k + 4] = h; d[k + 5] = rot; d[k + 6] = type; d[k + 7] = r; d[k + 8] = g; d[k + 9] = b; d[k + 10] = a; d[k + 11] = e0; d[k + 12] = e1; d[k + 13] = e2; d[k + 14] = e3; }
  }
  class Ribbon { // a strip through points, facing the camera; soft: 0 solid thread, 1 glow
    constructor(max) { this.a = new Float32Array(max * 9); this.n = 0; this.max = max; }
    clear() { this.n = 0; }
    v(x, y, z, s, soft, r, g, b, a) { if (this.n >= this.max) return; const k = this.n++ * 9, d = this.a; d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = s; d[k + 4] = soft; d[k + 5] = r; d[k + 6] = g; d[k + 7] = b; d[k + 8] = a; }
    path(P, w, soft, col, a, z = 0) { // P: [[x, y], …]; w, a: numbers or functions of 0 … 1
      const n = P.length - 1; if (n < 1) return; let px, py, pw, pa; for (let i = 0; i <= n; i++) { const A = P[Math.max(0, i - 1)], B = P[Math.min(n, i + 1)], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, t = i / n, W = typeof w === 'function' ? w(t) : w, al = typeof a === 'function' ? a(t) : a, nx = -dy / l * W, ny = dx / l * W, x = P[i][0], y = P[i][1]; const cur = [x + nx, y + ny, x - nx, y - ny, al]; if (i) { const p = this.p; for (const q of [[p[0], p[1], 1, p[4]], [p[2], p[3], -1, p[4]], [cur[0], cur[1], 1, al], [cur[0], cur[1], 1, al], [p[2], p[3], -1, p[4]], [cur[2], cur[3], -1, al]]) this.v(q[0], q[1], z, q[2], soft, col[0], col[1], col[2], q[3]); } this.p = cur; }
    }
  }

  /* --- the drawer --- */
  function create(canvas, o = {}) {
    const gl = GLX.get(canvas, { antialias: true, alpha: false }); if (!gl) return null;
    let P = {}, tri, N, FB, VP = M.id(), Pm = M.id(), Vm = M.id(), W = 1, H = 1, dpr = 1, bw = 0, bh = 0, fish, atlas = null, extra = new Map(), dead = false;
    const back = new Batch(700), front = new Batch(900), rib = new Ribbon(4200); let quad, bufs;
    function init() {
      fish = F3.on(gl); tri = GLX.screenTri(gl);
      P.bg = GLX.prog(gl, SCREEN, BG, ['aP']); P.cp = GLX.prog(gl, SCREEN, COPY, ['aP']); P.ov = GLX.prog(gl, SCREEN, OFS, ['aP']); P.sp = GLX.prog(gl, SVS, SFS, ['aP', 'iP', 'iS', 'iR', 'iC', 'iE']); P.sn = GLX.prog(gl, NVS, NFS, ['aP']); P.rb = GLX.prog(gl, RVS, RFS, ['aP', 'aS', 'aC']); P.wl = GLX.prog(gl, WVS, WFS, ['aP']);
      const n = noiseTile(); N = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, N); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n.N, n.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, n.d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
      bufs = {}; for (const [k, b] of [['back', back], ['front', front]]) { const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.a.byteLength, gl.DYNAMIC_DRAW); let off = 0; [3, 2, 2, 4, 4].forEach((n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, F * 4, off * 4); gl.vertexAttribDivisor(i + 1, 1); off += n; }); gl.bindVertexArray(null); bufs[k] = { vao, vb, b }; }
      { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); bufs.snow = vao; }
      { const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, rib.a.byteLength, gl.DYNAMIC_DRAW); let off = 0; [3, 2, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, off * 4); off += n; }); gl.bindVertexArray(null); bufs.rib = { vao, vb }; }
      { const vao = gl.createVertexArray(), vb = gl.createBuffer(), n = 64, a = []; for (let i = 0; i < n; i++) { const x0 = i / n * 2 - 1, x1 = (i + 1) / n * 2 - 1; a.push(x0, 0, x1, 0, x1, 1, x0, 0, x1, 1, x0, 1); } gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); bufs.wl = { vao, n: a.length / 2 }; }
      FB = null;
    }
    function size(w, h, d) { // CSS size and sharpness
      dpr = d; W = Math.max(1, Math.round(w * d)); H = Math.max(1, Math.round(h * d)); canvas.width = W; canvas.height = H; const k = o.bg || (d > 1.4 ? .42 : .6); bw = Math.max(2, Math.round(W * k)); bh = Math.max(2, Math.round(H * k));
      if (FB) { gl.deleteFramebuffer(FB.f); gl.deleteTexture(FB.t); } const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, bw, bh, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); FB = { f, t };
    }
    const tex = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    function sprites(k, src) { const b = bufs[k]; if (!b.b.n) return; gl.useProgram(P.sp.p); gl.uniformMatrix4fv(P.sp.u.uVP, false, VP); gl.uniform1f(P.sp.u.uT, src.t); gl.uniform1i(P.sp.u.uTex, 0); gl.uniform1i(P.sp.u.uN, 1); tex(0, atlas || N); tex(1, N); gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.b.a, 0, b.b.n * F); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, b.b.n); }
    // s: { t, cam: {x, y, h (view height), roll}, env, lamp: [x, y, z, radius], lampC, fish: [{sp, …}], drift, stretch, wave, flash, danger, speed, vig, bolt }
    function draw(s) {
      if (dead || gl.isContextLost()) return; const E = s.env, D = s.cam.h / 2 / TAN, asp = W / H, cam = [s.cam.x, s.cam.y, D], lamp = s.lamp || [0, 0, 0, .01], lc = s.lampC || [.7, .9, 1];
      M.persp(Pm, 2 * Math.atan(TAN), asp, .3, 160); M.view(Vm, cam[0], cam[1], cam[2], s.cam.roll || 0); M.mul(VP, Pm, Vm);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      // 1 the far picture, small
      gl.bindFramebuffer(gl.FRAMEBUFFER, FB.f); gl.viewport(0, 0, bw, bh); gl.useProgram(P.bg.p); const u = P.bg.u; tex(0, N); gl.uniform1i(u.uN, 0);
      gl.uniform3fv(u.uCam, cam); gl.uniform2f(u.uHalf, TAN * asp, TAN); gl.uniform1f(u.uRoll, s.cam.roll || 0); gl.uniform1f(u.uT, s.t); gl.uniform1f(u.uWave, E.wave); gl.uniform1f(u.uTurb, E.turb); gl.uniform1f(u.uNight, E.night); gl.uniform1f(u.uDay, E.day); gl.uniform1f(u.uCloud, E.cloud); gl.uniform1f(u.uWall, E.wall); gl.uniform1f(u.uGlow, 1); gl.uniform1f(u.uZone, E.zone || 0);
      gl.uniform3fv(u.uPal, E.pal); gl.uniform1fv(u.uStop, E.stop); gl.uniform3fv(u.uSkyT, E.skyT); gl.uniform3fv(u.uSkyH, E.skyH); gl.uniform3fv(u.uSunC, E.sunC); gl.uniform3fv(u.uSun, E.sun); gl.uniform3fv(u.uRock, E.rock); gl.uniform3fv(u.uGrow, E.grow); gl.uniform4fv(u.uLamp, lamp); gl.uniform3fv(u.uLampC, lc); gl.uniform4fv(u.uBolt, s.bolt || [0, 0, 0, 0]); tri.draw();
      // 2 the full picture
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.cp.p); tex(0, FB.t); gl.uniform1i(P.cp.u.uTex, 0); gl.uniform1f(P.cp.u.uSeed, (s.t * 61) % 97); gl.uniform1f(P.cp.u.uSat, s.sat == null ? 1.08 : s.sat); tri.draw();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      sprites('back', s);
      // the snow of the sea
      { const q = P.sn.u; gl.useProgram(P.sn.p); gl.uniformMatrix4fv(q.uVP, false, VP); gl.uniform3fv(q.uCam, [cam[0], cam[1], 0]); gl.uniform3fv(q.uDrift, s.drift || [0, 0, 0]); gl.uniform1f(q.uT, s.t); gl.uniform1f(q.uStretch, s.stretch || 0); gl.uniform1f(q.uDeep, E.deep || 0); gl.uniform4fv(q.uLamp, lamp); gl.uniform3fv(q.uTint, E.snow); gl.uniform3fv(q.uLampC, lc); gl.bindVertexArray(bufs.snow); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, s.snowN || 170); }
      // fish, far ones first
      if (s.fish && s.fish.length) { const L = s.fish.slice().sort((a, b) => (a.z || 0) - (b.z || 0)); fish.begin(VP, Object.assign({ cam, lamp, lampC: lc }, E.fish), s.t); for (const f of L) fish.fish(f.sp, f, f.q || 512); gl.disable(gl.DEPTH_TEST); }
      if (rib.n) { gl.useProgram(P.rb.p); gl.uniformMatrix4fv(P.rb.u.uVP, false, VP); gl.bindVertexArray(bufs.rib.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bufs.rib.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rib.a, 0, rib.n * 9); gl.drawArrays(gl.TRIANGLES, 0, rib.n); }
      sprites('front', s);
      if (cam[1] + s.cam.h / 2 > -4) { const q = P.wl.u; gl.useProgram(P.wl.p); gl.uniformMatrix4fv(q.uVP, false, VP); gl.uniform1f(q.uX, cam[0]); gl.uniform1f(q.uW, s.cam.h * asp * .62 + 1); gl.uniform1f(q.uT, s.t); gl.uniform1f(q.uWave, E.wave); gl.uniform1f(q.uDay, E.day); gl.uniform3f(q.uC, E.pal[0], E.pal[1], E.pal[2]); gl.uniform3fv(q.uSunC, E.sunC); tex(0, N); gl.uniform1i(q.uN, 0); gl.bindVertexArray(bufs.wl.vao); gl.drawArrays(gl.TRIANGLES, 0, bufs.wl.n); }
      if (s.top) s.top();
      { const q = P.ov.u; gl.useProgram(P.ov.p); gl.uniform1f(q.uVig, s.vig == null ? .5 : s.vig); gl.uniform1f(q.uT, s.t); gl.uniform1f(q.uSpeed, s.speed || 0); gl.uniform1f(q.uDanger, s.danger || 0); gl.uniform1f(q.uAsp, asp); gl.uniform4fv(q.uFlash, s.flash || [0, 0, 0, 0]); tex(0, N); gl.uniform1i(q.uN, 0); tri.draw(); }
      gl.bindVertexArray(null);
    }
    init();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; if (o.lost) o.lost(); });
    return {
      gl, back, front, rib, draw, size, fish, get w() { return W; }, get h() { return H; }, get dpr() { return dpr; },
      setAtlas(cv) { if (atlas) gl.deleteTexture(atlas); atlas = GLX.texture(gl, cv); },
      // a point of the sea → the page (in CSS px), and back (on the plane z = 0)
      toScreen(s, x, y, z = 0) { const D = s.cam.h / 2 / TAN, k = 1 / ((D - z) * TAN), cw = W / dpr, ch = H / dpr, dx = x - s.cam.x, dy = y - s.cam.y, r = -(s.cam.roll || 0), c = Math.cos(r), q = Math.sin(r), X = dx * c - dy * q, Y = dx * q + dy * c; return [(X * k / (cw / ch) + 1) / 2 * cw, (1 - Y * k) / 2 * ch]; },
      toWorld(s, px, py) { const cw = W / dpr, ch = H / dpr; return [s.cam.x + (px / cw * 2 - 1) * s.cam.h / 2 * (cw / ch), s.cam.y + (1 - py / ch * 2) * s.cam.h / 2]; },
      free() { dead = true; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
    };
  }

  /* --- what the water and the sky look like: by region, hour and depth --- */
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), mul = (a, k) => a.map(v => v * k);
  const STOP = [0, 7, 22, 48, 88, 150, 270, 480]; // u
  const SEAS = { // from the surface down (the last ones are the same everywhere: there is no light there)
    south: { pal: ['#4fd0dc', '#2299c4', '#14699f', '#0c4377', '#07264b'], rock: '#6d7a80', grow: '#4f8a52', turb: .25 },
    east: { pal: ['#52c4ee', '#2283cf', '#155aa8', '#0d3b7c', '#072350'], rock: '#66717f', grow: '#4a7f5c', turb: .05 },
    west: { pal: ['#8fc9b4', '#539c93', '#337679', '#20525f', '#0f2d40'], rock: '#7b776a', grow: '#6b7d3f', turb: .8 },
    jeju: { pal: ['#66ead8', '#25b4c6', '#1480ab', '#0d5285', '#082d57'], rock: '#565d68', grow: '#4b9a60', turb: .1 },
    tropic: { pal: ['#6ff2e2', '#25c3d6', '#1290c0', '#0c5c96', '#083463'], rock: '#8a8378', grow: '#58a878', turb: 0 },
    cold: { pal: ['#7cc9c9', '#3f93a8', '#286a8a', '#194766', '#0c2742'], rock: '#6a7274', grow: '#58743f', turb: .35 },
    fresh: { pal: ['#9ed0a6', '#5da085', '#38776e', '#224f56', '#112c3a'], rock: '#7a776c', grow: '#5f8a3f', turb: .7 }
  };
  const DEEP = ['#030f24', '#01060f', '#02030b'], SEAOF = { KW: 'west', KS: 'south', KE: 'east', KJ: 'jeju', KF: 'fresh', JP: 'east', CN: 'west', TW: 'tropic' };
  // k: { sea, alt (sun height −1 … 1), az (−1 … 1 across the sky), cloud 0–1, wave }
  function env(k, depth) {
    const S = SEAS[k.sea] || SEAS.south, a = k.alt, day = Math.max(0, Math.min(1, (a + .10) / .34)), night = Math.max(0, Math.min(1, (-a - .02) / .16)), dusk = Math.max(0, 1 - Math.abs(a - .02) / .2), c = k.cloud || 0;
    const T = hex('#2a7fd4'), Th = hex('#b9e2f6'), Dt = hex('#3a4f9a'), Dh = hex('#f3b7c6'), Nt = hex('#050d24'), Nh = hex('#142b52'); let skyT = mix3(mix3(T, hex('#7f97ab'), c * .75), Dt, dusk), skyH = mix3(mix3(Th, hex('#c3d0d9'), c * .7), Dh, dusk); skyT = mix3(skyT, Nt, night); skyH = mix3(skyH, Nh, night);
    const sunC = mix3(mix3(mul([1, .97, .9], 1 - c * .6), [1, .72, .78], dusk), [.32, .42, .62], night), lum = .13 + .87 * day; // how much light goes into the water
    const cool = mix3([1, 1, 1], [.55, .78, 1.15], night), pal = S.pal.map(hex).map((p, i) => p.map((v, j) => v * (lum + (1 - lum) * Math.min(1, i / 5)) * (i < 4 ? cool[j] : 1))).concat(DEEP.map(hex)), flat = new Float32Array(24); pal.forEach((p, i) => flat.set(p, i * 3));
    const at = d => { let q = pal[0]; for (let i = 1; i < 8; i++) { const t = Math.max(0, Math.min(1, (d - STOP[i - 1]) / (STOP[i] - STOP[i - 1]))); q = mix3(q, pal[i], t * t * (3 - 2 * t)); } return q; };
    const w = at(depth), up = at(Math.max(0, depth - 9)), dn = at(depth + 9), li = Math.exp(-depth / 24) * (.12 + .88 * day), dk = Math.max(0, Math.min(1, (depth - 60) / 70)), alt = Math.max(.12, Math.abs(a)), sun = [k.az || .25, .10 + .5 * Math.max(0, night > .5 ? .3 : a), -1];
    const wh = mix3([1, 1, 1], [.45, .58, .85], night), airF = { sun: [(k.az || .25) * .8, .85, .55], sunC: mul(mix3(sunC, wh, .5), .55 + .55 * day), top: mul(mix3(mix3(skyH, wh, .55), wh, .3), .78), bot: mul(mix3(pal[0], wh, .35), .42), fog: skyH, fogD: 0, caus: .12, rim: .22 };
    return { pal: flat, stop: STOP, skyT, skyH, air: airF, sunC, sun, rock: hex(S.rock), grow: hex(S.grow), turb: S.turb, wave: k.wave == null ? .5 : k.wave, day, night, cloud: c, wall: k.wall || 6.2, deep: dk, zone: Math.max(0, Math.min(1, (depth - 250) / 130)), light: li, water: w,
      snow: mix3(mix3(w, [1, 1, 1], .35), [.16, .22, .32], dk), fish: { sun: [(k.az || .25) * .8, .9, .42], sunC: mul(mix3(sunC, [1, 1, 1], .25), li * 1.1), top: mix3(mul(up, 1.5), [.05, .08, .13], dk), bot: mix3(mul(dn, .8), [.012, .02, .036], dk), fog: w, fogD: .010 + S.turb * .008, caus: Math.exp(-depth / 9) * day, rim: .28 + .5 * dk } };
  }
  // how far the nearest rock (9 u behind the play) reaches in at height y; the same sum as in the shader
  let tile = null;
  function tx(u, v, c) { if (!tile) tile = noiseTile(); const N = tile.N, x = ((u % 1 + 1) % 1) * N - .5, y = ((v % 1 + 1) % 1) * N - .5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (i, j) => tile.d[(((j + N) % N) * N + (i + N) % N) * 4 + c] / 255; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }
  function edge(y, side, wall) { const seed = .87, s = side < 0 ? 0 : .5, w0 = wall + 1.2, k = x => w0 + (tx(y * .0105 + seed, s + seed * .7, 0) - .5) * 11 + (tx(y * .043 + seed * 3.1, s + .2, 1) - .5) * 4.6 + (tx(y * .15 + seed, x * .035 + s, 2) - .5) * 1.6 + Math.pow((t => t * t * (3 - 2 * t))(Math.max(0, Math.min(1, (y + 7) / 6.6))), 2) * 9; return k(k(8)); }
  return { create, env, edge, SEAOF, TAN, hex, mix3 };
})();
