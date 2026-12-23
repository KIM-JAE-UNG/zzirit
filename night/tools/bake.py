# paints the clothes: every spot of the cloth picture knows its place on the body, so bands, prints and scales sit where they should
import json, sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as ndi
from fontTools.ttLib import TTFont
SC = '/tmp/claude-0/-home-claude-zzirit/58e879ed-6561-52ff-894d-0d423eb1ec06/scratchpad'; T = SC + '/pk/x_ara3d-data/package/assets/textures/'; OUT = '/home/claude/zzirit/night/data/tex/'; os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/paint.json')); J = {k: np.array(v) for k, v in D['J'].items()}
fw = SC + '/fonts/node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff'; ttf = SC + '/night/cp700.ttf'
if not os.path.exists(ttf): f = TTFont(fw); f.flavor = None; f.save(ttf)
def raster(part, S):
    m = D['parts'][part]; P = np.array(m['p']).reshape(-1, 3); N = np.array(m['n']).reshape(-1, 3); U = np.array(m['uv']).reshape(-1, 2); A = np.array(m['arm']); I = np.array(m['i']).reshape(-1, 3)
    pos = np.zeros((S, S, 3), np.float32); nor = np.zeros((S, S, 3), np.float32); arm = np.zeros((S, S), np.float32); msk = np.zeros((S, S), bool); X = np.c_[U[:, 0] * S, (1 - U[:, 1]) * S]
    for a, b, c in I:
        q = X[[a, b, c]]; x0, y0 = np.floor(q.min(0) - 1).astype(int); x1, y1 = np.ceil(q.max(0) + 1).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, S); y1 = min(y1, S)
        if x1 <= x0 or y1 <= y0: continue
        d = (q[1, 1] - q[2, 1]) * (q[0, 0] - q[2, 0]) + (q[2, 0] - q[1, 0]) * (q[0, 1] - q[2, 1])
        if abs(d) < 1e-9: continue
        yy, xx = np.mgrid[y0:y1, x0:x1]; xx = xx + .5; yy = yy + .5
        l0 = ((q[1, 1] - q[2, 1]) * (xx - q[2, 0]) + (q[2, 0] - q[1, 0]) * (yy - q[2, 1])) / d; l1 = ((q[2, 1] - q[0, 1]) * (xx - q[2, 0]) + (q[0, 0] - q[2, 0]) * (yy - q[2, 1])) / d; l2 = 1 - l0 - l1
        e = 1e-3; k = (l0 >= -e) & (l1 >= -e) & (l2 >= -e)
        if not k.any(): continue
        w = np.stack([l0[k], l1[k], l2[k]], 1); r, s = yy[k].astype(int), xx[k].astype(int); pos[r, s] = w @ P[[a, b, c]]; nor[r, s] = w @ N[[a, b, c]]; arm[r, s] = w @ A[[a, b, c]]; msk[r, s] = True
    ix = ndi.distance_transform_edt(~msk, return_distances=False, return_indices=True); pos = pos[ix[0], ix[1]]; nor = nor[ix[0], ix[1]]; arm = arm[ix[0], ix[1]]
    nor /= np.linalg.norm(nor, axis=2, keepdims=True) + 1e-9
    return dict(p=pos, n=nor, arm=arm, m=msk, S=S, near=ndi.distance_transform_edt(~msk) < 10)
rs = np.random.RandomState(7); H3 = rs.rand(64, 64, 64).astype(np.float32)
def noise(p):
    i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); g = lambda a, b, c: H3[(i[..., 0] + a) & 63, (i[..., 1] + b) & 63, (i[..., 2] + c) & 63]; x, y, z = f[..., 0], f[..., 1], f[..., 2]; l = lambda a, b, t: a + (b - a) * t
    return l(l(l(g(0, 0, 0), g(1, 0, 0), x), l(g(0, 1, 0), g(1, 1, 0), x), y), l(l(g(0, 0, 1), g(1, 0, 1), x), l(g(0, 1, 1), g(1, 1, 1), x), y), z)
def fbm(p, o=4): s = 0; a = .5; t = 0; 
def fbm(p, o=4):
    s = np.zeros(p.shape[:2], np.float32); a = .5; t = 0
    for k in range(o): s += a * noise(p * (2 ** k) + k * 17.3); t += a; a *= .5
    return s / t
def ridge(p, o=4):
    s = np.zeros(p.shape[:2], np.float32); a = .5; t = 0
    for k in range(o): s += a * (1 - np.abs(noise(p * (2 ** k) + k * 11.7) * 2 - 1)); t += a; a *= .5
    return s / t
band = lambda v, a, b, s=.02: np.clip((v - a) / s + .5, 0, 1) * np.clip((b - v) / s + .5, 0, 1)
mix = lambda a, b, t: a + (b - a) * t[..., None]
def text_mask(draw, w, h): im = Image.new('L', (w, h), 0); draw(ImageDraw.Draw(im), w, h); return np.asarray(im, np.float32) / 255
def sample(img, u, v):  # u right 0..1, v down 0..1
    h, w = img.shape; inside = (u > 0) & (u < 1) & (v > 0) & (v < 1); r = ndi.map_coordinates(img, [np.clip(v, 0, 1) * (h - 1), np.clip(u, 0, 1) * (w - 1)], order=1); return r * inside
def bolt(d, x, y, s, fill=255): pts = [(.58, 0), (.12, .56), (.44, .56), (.34, 1), (.88, .4), (.54, .4), (.76, 0)]; d.polygon([(x + a * s * .72, y + b * s) for a, b in pts], fill=fill)
def logo(d, w, h):
    f = ImageFont.truetype(ttf, int(h * .34)); bolt(d, w * .5 - h * .2, h * .0, h * .56); t = 'ZZIRIT'; b = d.textbbox((0, 0), t, font=f); sp = 1.0; x = w / 2 - (b[2] - b[0]) / 2; d.text((x, h * .58), t, font=f, fill=255)
LOGO = text_mask(logo, 700, 420)
def small(d, w, h): f = ImageFont.truetype(ttf, int(h * .8)); t = 'ZZIRIT'; b = d.textbbox((0, 0), t, font=f); d.text((w / 2 - (b[2] - b[0]) / 2 - b[0], h / 2 - (b[3] + b[1]) / 2), t, font=f, fill=255)
WORD = text_mask(small, 700, 170)
def BOLT(d, w, h): bolt(d, w * .5 - h * .36, 0, h)
BOLTM = text_mask(BOLT, 300, 400)
def load(f, S, L=False): im = Image.open(T + f).convert('L' if L else 'RGB').resize((S, S), Image.LANCZOS); return np.asarray(im, np.float32) / 255
srgb = lambda *c: np.array(c, np.float32) / 255
def finish(name, r, col, hgt, rough, nmap=None, emi=None, strength=1.0, q=90, texel=None):
    S = r['S']; # height (in dm) → slopes; one texel in dm from the place map
    p = r['p']; gx = np.linalg.norm(np.roll(p, -1, 1) - p, axis=2); gy = np.linalg.norm(np.roll(p, -1, 0) - p, axis=2); tx = np.median(gx[r['m'] & (gx < .2) & (gx > 0)]); ty = np.median(gy[r['m'] & (gy < .2) & (gy > 0)])
    h = ndi.gaussian_filter(hgt, .7); dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * tx) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * ty) * strength; nx, ny = -dx, dy
    if nmap is not None: nx = nx + (nmap[..., 0] * 2 - 1) * 1.25; ny = ny + (nmap[..., 1] * 2 - 1) * 1.25
    bad = ~ndi.binary_erosion(r['near'], iterations=3); nx[bad] = 0; ny[bad] = 0; l = np.sqrt(nx * nx + ny * ny + 1); out = np.stack([nx / l * .5 + .5, ny / l * .5 + .5, np.clip(rough, 0, 1)], 2)
    ix = ndi.distance_transform_edt(~r['m'], return_distances=False, return_indices=True); col = col[ix[0], ix[1]]
    Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(OUT + name + '_c.jpg', quality=q, subsampling=0); Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).save(OUT + name + '_n.jpg', quality=q, subsampling=0)
    if emi is not None: e = emi[ix[0], ix[1]]; Image.fromarray((np.clip(e, 0, 1) * 255).astype(np.uint8)).resize((S // 2, S // 2), Image.LANCZOS).save(OUT + name + '_e.jpg', quality=86)
    print(name, S, {k: os.path.getsize(OUT + name + k) for k in ['_c.jpg', '_n.jpg', '_e.jpg'] if os.path.exists(OUT + name + k)})
def armT(p):  # along the sleeve: 0 shoulder, 1 elbow, 2 wrist
    x = np.abs(p[..., 0]); q = np.stack([x, p[..., 1], p[..., 2]], -1); a, b, c = J['sh'], J['el'], J['wr']; u = b - a; v = c - b; t1 = ((q - a) @ u) / (u @ u); t2 = ((q - b) @ v) / (v @ v); return np.where(t1 < 1, t1, 1 + np.clip(t2, 0, 2))
YEL = srgb(250, 200, 20); NAVY = srgb(20, 30, 54); SIL = srgb(206, 214, 222); CY = srgb(60, 214, 255)
def creases(p, k=1.0): w = np.stack([noise(p * 1.1 + 5) - .5, noise(p * 1.1 + 9) - .5, noise(p * 1.1 + 13) - .5], -1); return (ridge((p + w * 1.2) * np.array([1.1, .7, 1.1]), 4) - .5) * .11 * k + (fbm(p * 6, 3) - .5) * .012 * k
def reflective(col, rough, h, m, u, v): g = .93 + .07 * (np.sin(u * 60) * np.sin(v * 60)); c = SIL * g[..., None]; return mix(col, c, m), rough + (.32 - rough) * m, h + .012 * m
def jacketA(S=1024, name='jacketA', main=None, dark=None, band_=None, ink=None, lining=None, rg=.40, stripes=0):
    main = YEL if main is None else main; dark = NAVY if dark is None else dark; ink = dark if ink is None else ink; lining = dark if lining is None else lining; bandc = band_
    r = raster('jacket', S); p, n, arm = r['p'], r['n'], r['arm']; L = load('outfit_male_casualsuit05_dye.jpg', S, True); L = np.clip(L / .84, 0, 1.08); seam = np.clip((.93 - ndi.gaussian_filter(L, .8)) * 5, 0, 1) * (L > .3); nm = load('outfit_male_casualsuit05_normal.jpg', S); A = arm > .5; t = armT(p); X, Y, Z = p[..., 0], p[..., 1], p[..., 2]
    col = main * (L ** .8)[..., None]; lap = (L < .32); col[lap] = lining; g = fbm(p * 1.4, 4); col = col * (.93 + .14 * g)[..., None]; rough = np.full((S, S), rg, np.float32) + (g - .5) * .12; h = creases(p, np.where(A, .9, 1.0)); AS = np.abs(X) > 2.42
    if stripes: # broad bands like a lighthouse
        wb = np.where(A, band(t, .30, .95, .012) * AS + band(t, 1.40, 1.80, .012), band(Y, 4.35, 5.55, .02)) * (~lap); col = mix(col, ink * (L ** .8)[..., None] * (.93 + .14 * g)[..., None], np.clip(wb, 0, 1))
    else:
        b1 = np.where(A, band(t, .52, .72, .012) * AS, band(Y, 4.62, 5.02, .02)) * (~lap)
        if bandc is None: col, rough, h = reflective(col, rough, h, b1, X + Z, Y)
        else: col = mix(col, bandc, b1); rough = rough + (.32 - rough) * b1; h = h + .012 * b1
        e = np.where(A, (band(t, .495, .52, .01) + band(t, .72, .745, .01)) * AS, band(Y, 4.56, 4.62, .02) + band(Y, 5.02, 5.08, .02)) * (~lap); col = mix(col, dark, np.clip(e, 0, 1))
    cuff = A * band(t, 1.86, 2.4, .01); col = mix(col, dark, cuff); h += cuff * .02
    back = (~A) & (n[..., 2] < -.2) & (Z < .3); lg = sample(LOGO, (1.55 - X) / 3.1, (7.02 - Y) / 1.86) * back; col = mix(col, ink, lg) if not stripes else np.where((wb > .5)[..., None], mix(col, main, lg), mix(col, ink, lg)); rough = rough + lg * .1; fr = (~A) & (n[..., 2] > .2); w = sample(WORD, (X - .55) / 1.05, (6.32 - Y) / .255) * fr; col = mix(col, ink, w); col = mix(col, main * .55, seam * .55); h -= seam * .01
    finish(name, r, col, h, rough, nm, strength=1.0)
def tailA(S=512, name='tailA', main=None, dark=None, bandc=None, ink=None, rg=.4, stripes=0):
    main = YEL if main is None else main; dark = NAVY if dark is None else dark; ink = dark if ink is None else ink
    r = raster('tail', S); p = r['p']; U = (np.arange(S) + .5) / S; u, v = np.meshgrid(U, U); v = 1 - v; # v: 0 top … 1 hem in our uv; the picture is upside down
    v = np.broadcast_to(((np.arange(S)[::-1] + .5) / S)[:, None], (S, S)); q = np.stack([u * 9.5, v * 6, np.zeros_like(u)], -1); g = fbm(q * 1.4, 4); col = main * (.92 + .13 * g)[..., None]; rough = rg + (g - .5) * .12; w = noise(q * np.array([1.2, .35, 1]) + 3); h = (ridge((q + w[..., None] * .9) * np.array([1.0, .38, 1]), 4) - .5) * .12 + (fbm(q * 6, 3) - .5) * .012
    b = band(v, .82, .89, .004)
    if stripes: col = mix(col, ink * (.92 + .13 * g)[..., None], np.clip(band(v, .34, .62, .004), 0, 1))
    elif bandc is None: col, rough, h = reflective(col, rough, h, b, u * 9.5, v * 6)
    else: col = mix(col, bandc, b)
    e = band(v, .81, .82, .003) + band(v, .89, .90, .003) + band(v, .982, 1.1, .003); col = mix(col, dark, np.clip(e * (1 - .0) if not stripes else band(v, .982, 1.1, .003), 0, 1)); s = band(np.abs(u - .5), .0, .0035, .002) + band(v, .02, .028, .002); col = mix(col, main * .6, np.clip(s, 0, 1) * .8); h -= s * .02; ed = np.minimum(u, 1 - u); st = band(ed, .018, .022, .002); col = mix(col, main * .62, st * .8); finish(name, r, col, h, rough)
def hoodA(S=256, name='hoodA', main=None, rg=.4):
    main = YEL if main is None else main
    r = raster('hood', S); p = r['p']; g = fbm(p * 1.6, 4); col = main * (.9 + .15 * g)[..., None]; h = creases(p, 1.5); finish(name, r, col, h, np.full((S, S), rg, np.float32))
def pantsA(S=512, name='pantsA', c=srgb(26, 34, 54), k=.62):
    r = raster('pants', S); p = r['p']; L = load('outfit_male_casualsuit05_dye.jpg', S, True); L = np.clip(L / .9, .3, 1.05); nm = load('outfit_male_casualsuit05_normal.jpg', S); g = fbm(p * 2, 3); col = c * (.55 + .5 * L * (.85 + .3 * g))[..., None]; s = band(np.abs(p[..., 0]) - 1.45 - np.clip(-p[..., 1], 0, 8) * .03, .0, 9, .02) * 0; finish(name, r, col, creases(p, .6), np.full((S, S), k, np.float32), nm)
def bootsA(S=512, name='bootsA', c=srgb(18, 27, 48), tr=srgb(250, 200, 20), sole=srgb(96, 106, 120), rg=.3):
    r = raster('boots', S); p = r['p']; Y = p[..., 1] - D['foot']; g = fbm(p * 3, 3); col = c * (.9 + .2 * g)[..., None] * np.ones((S, S, 1)); rough = np.full((S, S), rg, np.float32); so = np.clip((.36 - Y) / .03 + .5, 0, 1); col = mix(col, sole, so); rough += so * .3; ln = band(Y, .36, .44, .02); col = mix(col, tr, ln); up = band(Y, 2.22, 2.42, .02); col = mix(col, tr, up); h = (so * .03 + ln * .02 + up * .02) + (ridge(p * 1.8, 3) - .5) * .03 + band(Y, .55, 1.0, .2) * np.sin(Y * 34) * .004; finish(name, r, col, h, rough)
def beltA(S=256, name='beltA', c=srgb(24, 32, 52), m=srgb(196, 206, 216)):
    U = (np.arange(S) + .5) / S; u, v = np.meshgrid(U, U[::-1]); web = (np.sin(u * 900) * .5 + .5) * (np.sin(v * 420) * .5 + .5); col = c * (.8 + .4 * web)[..., None] * np.ones((S, S, 1)); st = band(v, .15, .165, .004) + band(v, .435, .45, .004); col = mix(col, srgb(120, 134, 150), np.clip(st, 0, 1) * .7); r = raster('belt', S); bk = (v > .55) * (u < .3); col = mix(col, m, bk * 1.0); pk = (v > .55) * (u >= .3); col = mix(col, c * 1.05, pk * 1.0); fl = pk * band(v, .78, .80, .006); col = mix(col, srgb(250, 200, 20) * .8, fl); rough = np.where(bk, .3, .7).astype(np.float32); finish(name, r, col, web * .003, rough)
def glovesA(S=512, name='glovesA', c=srgb(26, 30, 38), k=srgb(60, 214, 255)):
    r = raster('gloves', S); p, n = r['p'], r['n']; w = J['wr']; q = np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1); d = np.linalg.norm(q - w, axis=-1); g = fbm(p * 9, 3); col = c * (.8 + .4 * g)[..., None] * np.ones((S, S, 1)); rough = np.full((S, S), .62, np.float32); up = n[..., 1] > .1; kn = band(d, .82, 1.0, .02) * up; col = mix(col, k * .6, kn * .7); wr = band(d, .0, .3, .03); col = mix(col, c * .6, wr); h = np.sin(p[..., 0] * 90) * np.sin((p[..., 1] + p[..., 2]) * 90) * .002 + kn * .015 + (ridge(p * 5, 3) - .5) * .02; finish(name, r, col, h, rough)
def capA(S=1024, name='capA', c=srgb(22, 34, 64), lc=srgb(240, 246, 252), bc=srgb(250, 200, 20)):
    U = (np.arange(S) + .5) / S; u, v = np.meshgrid(U, U[::-1]); col = np.ones((S, S, 3), np.float32) * c; dome = v > .5; vv = (v - .5) * 2; ang = u * 6.28318; w = (np.sin(u * S * 1.6) * .5 + .5) * (np.sin(v * S * 1.6) * .5 + .5); col = col * (.9 + .16 * w)[..., None]; h = w * .004; seam = np.abs(((u * 6 + .5) % 1) - .5) / 6 * 6.28 * np.maximum(.05, np.cos(vv * 1.57)); sm = dome * np.clip(1 - seam / .02, 0, 1); col = mix(col, c * .55, sm); h = h - sm * .02; st = dome * (band(seam, .035, .045, .004)) * (np.sin(vv * 260) > -.2); col = mix(col, c * 2.2 + .05, st * .6)
    band_ = dome * band(vv, 0, .055, .004); col = mix(col, c * .7, band_); uu = ((u + .5) % 1) - .5; f = dome * sample(BOLTM, (uu * 6.28 * .82 / .52) + .5, (.66 - vv) / .46); col = mix(col, bc, f); h += f * .03; t = dome * sample(WORD, (((u % 1) - .5) * 6.28 * .8 / 1.15) + .5, (.2 - vv) / .14); col = mix(col, lc, t); pk = ~dome; rows = pk * (np.abs(((v / .42) * 7) % 1 - .5) > .46) * (u < .5); col = mix(col, c * 1.9 + .03, rows * .6); h -= rows * .01; un = pk * (u > .5); col = mix(col, srgb(50, 60, 80), un * 1.0)
    r = raster('cap', S); finish(name, r, col, h, np.full((S, S), .78, np.float32), strength=1.0)
def bucketA(S=512, name='bucketA', c=srgb(34, 44, 66), bc=srgb(240, 246, 252)):
    U = (np.arange(S) + .5) / S; u, v = np.meshgrid(U, U[::-1]); w = (np.sin(u * S * 1.6) * .5 + .5) * (np.sin(v * S * 1.6) * .5 + .5); r = raster('bucket', S); p = r['p']; col = c * (.88 + .2 * w)[..., None] * np.ones((S, S, 1)); h = w * .004; st = (np.abs((v / .3 * 6) % 1 - .5) > .45) * (v < .3); col = mix(col, c * 1.7 + .04, st * .55); h = h - st * .01; bd = band(v, .33, .42, .005); col = mix(col, srgb(14, 20, 34), bd); uu = ((u + .5) % 1) - .5; f = sample(BOLTM, uu * 6.28 * .85 / .42 + .5, (.66 - v) / .17); col = mix(col, bc, f); h += f * .02; h += (ridge(p * 1.5, 3) - .5) * .05; finish(name, r, col, h, np.full((S, S), .85, np.float32))
def teeA(S=512):
    r = raster('tee', S); p = r['p']; nm = load('outfit_male_casualsuit02_normal.jpg', S); g = fbm(p * 2, 3); col = srgb(30, 36, 50) * (.9 + .2 * g)[..., None]; finish('teeA', r, col, creases(p, .7), np.full((S, S), .85, np.float32), nm)
def skin(S=1024):  # the face and the hands from the free skin picture, cleaned a little; the face looks the same way round
    im = Image.open(T + 'skin_young_asian_male.jpg').convert('RGB'); a = np.asarray(im, np.float32) / 255; b = np.asarray(im.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255; b2 = np.asarray(im.filter(ImageFilter.GaussianBlur(9)), np.float32) / 255; a = b + (a - b) * .75; a = a * np.array([1.0, .985, .985]); a = np.clip(a, 0, 1); Image.fromarray((a * 255).astype(np.uint8)).resize((S, S), Image.LANCZOS).save(OUT + 'skin.jpg', quality=88, subsampling=0); print('skin', os.path.getsize(OUT + 'skin.jpg'))
    for k, f in (('brow', 'eyebrows_eyebrow009.png'), ('lash', 'eyelashes_eyelashes01.png'), ('eyes', 'eyes_darkbrown.png')): q = Image.open(T + f).convert('RGBA'); s = 256 if k != 'eyes' else 512; q = q.resize((s, int(s * q.height / q.width)), Image.LANCZOS); q.save(OUT + k + '.png', optimize=True); print(k, q.size, os.path.getsize(OUT + k + '.png'))
BLK = srgb(24, 26, 32); CRIM = srgb(206, 24, 52); WHT = srgb(228, 234, 240); RED = srgb(200, 26, 36)
def setC(): # black, with a red inside
    jacketA(1024, 'jacketC', BLK, srgb(10, 11, 14), CRIM, WHT, CRIM * .8, .5); tailA(512, 'tailC', BLK, srgb(10, 11, 14), CRIM, WHT, .5); hoodA(256, 'hoodC', BLK, .5); capA(1024, 'capC', srgb(20, 21, 26), WHT, CRIM); bucketA(512, 'bucketC', srgb(24, 26, 32), CRIM); bootsA(512, 'bootsC', srgb(16, 17, 21), CRIM, srgb(40, 42, 50), .34); pantsA(512, 'pantsC', srgb(20, 22, 28), .6); glovesA(512, 'glovesC', srgb(20, 21, 26), CRIM); beltA(256, 'beltC', srgb(16, 17, 21), srgb(120, 128, 140))
def setD(): # red and white, like the lighthouse
    jacketA(1024, 'jacketD', WHT, NAVY, None, RED, NAVY, .42, 1); tailA(512, 'tailD', WHT, NAVY, None, RED, .42, 1); hoodA(256, 'hoodD', RED, .42); capA(1024, 'capD', srgb(196, 26, 36), WHT, WHT); bucketA(512, 'bucketD', srgb(224, 230, 236), srgb(200, 26, 36)); bootsA(512, 'bootsD', srgb(188, 24, 34), WHT, srgb(214, 220, 228), .3); pantsA(512, 'pantsD', srgb(34, 44, 70), .6); glovesA(512, 'glovesD', srgb(210, 216, 224), RED); beltA(256, 'beltD', srgb(24, 34, 58), srgb(214, 222, 230))
# ---- the sea king's set: scales, pearl edges, lines that glow ----
DEEP = srgb(8, 20, 46); TEAL = srgb(14, 92, 118); PEARL = srgb(214, 232, 240); AQ = np.array([.42, 1., 1.], np.float32)
def scales(u, v, k):  # fish scales, v grows toward the tail: every scale lies over the one behind it. gives height, bright rim, a number for each, distance
    x = u * k; y = v * k * 1.0; h = np.zeros_like(x); e = np.zeros_like(x); rid = np.zeros_like(x); dd = np.ones_like(x); done = np.zeros(x.shape, bool)
    for o in (-1, 0, 1, 2): # rows from the head backwards: the first that covers a spot owns it
        r = np.floor(y * 2) + o; cy = r * .5; sh = .5 * np.mod(r, 2); c = np.floor(x - sh + .5); dx = x - sh - c; dy = y - cy; d = np.hypot(dx * 1.0, dy * .92) / .56; ok = (d < 1) & (dy > -.30) & ~done; dd = np.where(ok, d, dd); q = np.mod(np.sin(c * 127.1 + r * 311.7) * 43758.5453, 1); rid = np.where(ok, q, rid); h = np.where(ok, .30 + .70 * np.clip(d, 0, 1) ** 1.6 * np.clip(.5 + dy * 1.4, 0, 1), h); e = np.where(ok, np.clip((d - .86) / .10, 0, 1) * np.clip(dy * 3 + .4, 0, 1), e); done |= ok
    sh2 = np.clip(1 - dd, 0, 1); return np.clip(h, 0, 1), e, rid, dd
def scoord(r):
    p, arm = r['p'], r['arm']; X, Y, Z = p[..., 0], p[..., 1], p[..., 2]; A = arm > .5; t = armT(p); x = np.abs(X); q = np.stack([x, Y, Z], -1); a, b, c = J['sh'], J['el'], J['wr']; ax = np.where((t < 1)[..., None], (b - a) / np.linalg.norm(b - a), (c - b) / np.linalg.norm(c - b)); o = np.where((t < 1)[..., None], a, b); w = q - o; w = w - (w * ax).sum(-1, keepdims=True) * ax; ang = np.arctan2(w[..., 2], w[..., 1]); u = np.where(A, ang * .62, np.arctan2(X, Z - .1) * 1.55); v = np.where(A, -t * 2.6, Y); return A, t, u, v, X, Y, Z
def jacketB(S=1024):
    r = raster('jacket', S); p, n = r['p'], r['n']; A, t, u, v, X, Y, Z = scoord(r); L = load('outfit_male_casualsuit05_dye.jpg', S, True); L = np.clip(L / .84, 0, 1.08); seam = np.clip((.93 - ndi.gaussian_filter(L, .8)) * 5, 0, 1) * (L > .3); nm = load('outfit_male_casualsuit05_normal.jpg', S); lap = L < .32; h, e, rid, d = scales(u, -v, 3.1); g = fbm(p * 1.1, 3); k = np.clip(np.where(A, (t - .9) * .7, (5.4 - Y) * .28) + (g - .5) * .6, 0, 1); col = mix(DEEP, TEAL, k); col = col * (.55 + .55 * h + .5 * (rid - .5))[..., None]; col = mix(col, PEARL * .9, np.clip(e, 0, 1) * (.35 + .4 * rid)); yoke = (~A) * np.clip((Y - 6.35) / .1, 0, 1) + A * np.clip((.16 - t) / .03, 0, 1); yoke = np.clip(yoke, 0, 1); h2, e2, r2, d2 = scales(u, -v, 1.55); pc = PEARL * (.62 + .30 * h2 + .16 * (r2 - .5))[..., None]; pc = mix(pc, srgb(90, 120, 150), np.clip(e2, 0, 1) * .8); col = mix(col, pc, yoke); lining = srgb(60, 14, 44); col[lap] = lining
    ln = np.where(A, band(t, .165, .195, .006) + band(t, 1.80, 1.84, .006) + band(t, 1.92, 1.95, .006) + band(t, .66, .69, .006) * (np.abs(X) > 2.42), band(Y, 6.27, 6.34, .012) + band(np.abs(X), 1.98, 2.02, .01) * 0); ln = np.clip(ln, 0, 1) * (~lap); cuff = A * band(t, 1.84, 2.4, .01) * (1 - ln); col = mix(col, PEARL * .75, cuff * .9); back = (~A) & (n[..., 2] < -.2) & (Z < .3); lg = sample(BOLTM, (.62 - X) / 1.24, (6.2 - Y) / 1.72) * back; ringd = np.sqrt((X) ** 2 + ((Y - 5.32)) ** 2); ring = back * (band(ringd, 1.12, 1.17, .012) + band(ringd, 1.24, 1.26, .01)); emi = np.clip(ln + lg + ring * .8 + seam * .25 * (~A), 0, 1); col = mix(col, DEEP * .5, np.clip(lg + ring, 0, 1)); hh = (h * (1 - yoke) * .03 + h2 * yoke * .05) + ln * .02 + creases(p, .45); rough = np.where(lap, .7, .30 + .18 * (1 - h) * (1 - yoke)).astype(np.float32); finish('jacketB', r, col, hh, rough, nm, emi=emi, strength=1.0)
def tailB(S=1024):
    r = raster('tail', S); U = (np.arange(S) + .5) / S; u, _ = np.meshgrid(U, U); v = np.broadcast_to(((np.arange(S)[::-1] + .5) / S)[:, None], (S, S)); x = u * 9.0; y = v * 7.0; q = np.stack([x, y, np.zeros_like(u)], -1); g = fbm(q * .8, 3); h, e, rid, d = scales(x, y, 3.1); k = np.clip(v * 1.15 - .1 + (g - .5) * .5, 0, 1); col = mix(DEEP, TEAL, k) * (.55 + .55 * h + .5 * (rid - .5))[..., None]; col = mix(col, PEARL * .9, np.clip(e, 0, 1) * (.30 + .4 * rid) * (1 - v * .4))
    # waves along the hem: rings over rings, drawn in light
    kk = 1.25; X2 = x * kk; Y2 = (y - 4.7) * kk * 1.9; rr = np.floor(Y2); XX = X2 + .5 * np.mod(rr, 2); fx = XX - np.floor(XX) - .5; fy = Y2 - rr; dd = np.sqrt((fx * 2) ** 2 + ((1 - fy) * 1.0) ** 2); rings = sum(band(dd, a, a + .045, .012) for a in (.35, .62, .90)); wz = np.clip((v - .68) / .10, 0, 1); hem = np.clip((v - .955) / .004, 0, 1); emi = np.clip(rings, 0, 1) * wz * .85 * (1 - hem) + band(v, .935, .947, .002) + band(np.minimum(u, 1 - u), .020, .026, .0015) * .9; emi = np.clip(emi, 0, 1); col = mix(col, DEEP * .7, wz * .75); col = mix(col, PEARL * .8, hem); w = noise(q * np.array([1.2, .35, 1]) + 3); hh = h * .03 * (1 - wz) + rings * wz * .02 + (ridge((q + w[..., None] * .9) * np.array([1.0, .38, 1]), 4) - .5) * .08; finish('tailB', r, col, hh, np.full((S, S), .32, np.float32) + .2 * (1 - h) * (1 - wz), emi=emi)
def hoodB(S=256):
    r = raster('hood', S); p = r['p']; h, e, rid, d = scales(np.arctan2(p[..., 0], p[..., 2]) * 1.2, -p[..., 1] - p[..., 2] * .6, 2.6); col = mix(DEEP, TEAL, np.clip(fbm(p, 3), 0, 1)) * (.55 + .55 * h + .4 * (rid - .5))[..., None]; col = mix(col, PEARL * .9, np.clip(e, 0, 1) * .5); finish('hoodB', r, col, h * .03 + creases(p, .8), np.full((S, S), .34, np.float32))
def beltB(): beltA(256, 'beltB', srgb(30, 44, 70), srgb(224, 240, 246))
def pantsB(): pantsA(512, 'pantsB', srgb(14, 26, 48), .5)
def bootsB(): bootsA(512, 'bootsB', srgb(16, 44, 66), srgb(150, 226, 240), srgb(196, 214, 224), .28)
def glovesB(): glovesA(512, 'glovesB', srgb(176, 196, 210), srgb(60, 214, 255))
def crownB(S=512):
    r = raster('crown', S); p = r['p']; U = (np.arange(S) + .5) / S; u, v = np.meshgrid(U, U[::-1]); br = v < .5; g = fbm(p * 5, 3); col = mix(srgb(250, 250, 252), srgb(120, 226, 240), np.clip(v / .47, 0, 1)) * (.8 + .3 * g)[..., None]; band_ = v > .5; col = mix(col, srgb(206, 224, 234), band_ * 1.0); ln = band_ * (band(v, .62, .64, .004) + band(v, .86, .88, .004)); col = mix(col, srgb(40, 70, 100), ln); pearl = (u > .78) * (v < .22); col = mix(col, srgb(246, 250, 255), pearl * 1.0); emi = np.clip(np.clip((v - .16) / .3, 0, 1) ** 1.6 * br * (1 - pearl) * .9 + pearl * .55 + ln * .6, 0, 1); finish('crownB', r, col, (ridge(p * 7, 3) - .5) * .02 * (1 - pearl), np.where(pearl, .08, .32).astype(np.float32), emi=emi)
# ---- coats made of fish: the back of the coat is the fish's back, the front its belly, sleeves and hem are its fins ----
def C3(*c): return np.array(c, np.float32) / 255
FISH = { # back, side, belly, fin, fin edge, what is drawn on it
    'chamdom': dict(b=C3(196, 44, 74), s=C3(236, 122, 130), w=C3(252, 220, 214), f=C3(214, 58, 84), e=C3(96, 200, 255), pat='dots', m=.35),
    'doldom': dict(b=C3(112, 130, 154), s=C3(176, 192, 208), w=C3(222, 230, 236), f=C3(26, 30, 40), e=C3(150, 170, 190), pat='bars', m=.45),
    'godeungeo': dict(b=C3(16, 128, 146), s=C3(52, 176, 182), w=C3(226, 236, 240), f=C3(18, 60, 84), e=C3(160, 224, 230), pat='waves', m=.55),
    'gamseong': dict(b=C3(84, 96, 114), s=C3(142, 154, 170), w=C3(206, 214, 222), f=C3(18, 20, 28), e=C3(120, 150, 190), pat='lines', m=.60)}
def fishpat(kind, x, y, p, top):  # x along the coat's width, y down its length (dm). returns darkness 0…1 and light spots 0…1
    z = np.zeros_like(x)
    if kind == 'dots':
        g = np.stack([x, y], -1) * 2.3; i = np.floor(g); f = g - i - .5; r1 = np.mod(np.sin(i[..., 0] * 127.1 + i[..., 1] * 311.7) * 43758.5, 1); r2 = np.mod(np.sin(i[..., 0] * 269.5 + i[..., 1] * 183.3) * 43758.5, 1); d = np.hypot(f[..., 0] - (r1 - .5) * .5, f[..., 1] - (r2 - .5) * .5); return z, np.clip((.11 + .06 * r1 - d) / .03 + .5, 0, 1) * (r2 > .42) * top
    if kind == 'bars': w = fbm(np.stack([x * .5, y * .5, z], -1), 3) - .5; return np.clip((np.sin(y * 4.1 + w * 1.3) - .12) / .16, 0, 1), z
    if kind == 'waves': w = fbm(np.stack([x * .8, y * .45, z + 3], -1), 3) - .5; q = np.sin(x * 9.5 + np.sin(y * 3.1 + w * 7) * 1.7 + w * 3); return np.clip((q - .25) / .18, 0, 1) * np.clip((top - .42) / .10, 0, 1), z
    w = fbm(np.stack([x * .6, y * .6, z + 7], -1), 3) - .5; return np.clip((np.sin(y * 13 + w * 2.0) - .35) / .3, 0, 1) * .55, z
def rays(x, y, k): return np.clip((np.abs(np.mod(x * k + np.sin(y * 1.7) * .12, 1) - .5) - .36) / .06, 0, 1)
def fishjacket(n, S=1024):
    q = FISH[n]; r = raster('jacket', S); p, nn = r['p'], r['n']; A, t, u, v, X, Y, Z = scoord(r); L = load('outfit_male_casualsuit05_dye.jpg', S, True); L = np.clip(L / .84, 0, 1.08); lap = L < .32; h, e, rid, d = scales(u, -v, 3.1); th = np.abs(np.arctan2(X, -(Z - .1))) / np.pi; top = np.where(A, np.clip(.95 - np.abs(np.arctan2(p[..., 2] - J['sh'][2], p[..., 1] - J['sh'][1] + 2.4 * t)) * .1, 0, 1), 1 - th); k = np.clip(top + (fbm(p * .9, 3) - .5) * .16, 0, 1); col = np.where((k > .5)[..., None], mix(q['s'] * np.ones((S, S, 3)), q['b'], np.clip((k - .5) / .30, 0, 1)), mix(q['w'] * np.ones((S, S, 3)), q['s'], np.clip((k - .12) / .38, 0, 1))); col = col * (.50 + .62 * h + .30 * (rid - .5))[..., None]; dk, lt = fishpat(q['pat'], u * 1.0 + 3, -v + 8, p, k); col = mix(col, q['b'] * .16, dk * .86); col = mix(col, q['w'], np.clip(e, 0, 1) * .34); fin = A * np.clip((t - 1.18) / .30, 0, 1); ry = rays(u, v, 5.2); fc = mix(mix(q['f'] * np.ones((S, S, 3)), q['e'], np.clip((t - 1.72) / .2, 0, 1) * .7), q['f'] * .45, ry); col = mix(col, fc, fin); col = mix(col, q['e'], lt); yk = (~A) * band(Y, 6.30, 6.42, .015); col = mix(col, q['f'] * .5, yk); col[lap] = q['f'] * .35; back = (~A) & (nn[..., 2] < -.2) & (Z < .3); lg = sample(BOLTM, (.42 - X) / .84, (7.35 - Y) / 1.16) * back; col = mix(col, q['w'], lg)
    finish('jacket' + n, r, col, h * .03 * (1 - fin) + ry * fin * .02 + creases(p, .45), np.where(lap, .7, .30 + .16 * (1 - h)).astype(np.float32), load('outfit_male_casualsuit05_normal.jpg', S), emi=np.clip(lt, 0, 1) if q['pat'] == 'dots' else None)
def fishtail(n, S=768):
    q = FISH[n]; r = raster('tail', S); U = (np.arange(S) + .5) / S; u, _ = np.meshgrid(U, U); v = np.broadcast_to(((np.arange(S)[::-1] + .5) / S)[:, None], (S, S)); x = (u - .5) * 9.0; y = v * 7.0; c3 = np.stack([x, y, np.zeros_like(u)], -1); h, e, rid, d = scales(x, y, 3.1); k = np.clip(1 - np.abs(u - .5) * 2.0 + (fbm(c3 * .7, 3) - .5) * .16, 0, 1); col = np.where((k > .5)[..., None], mix(q['s'] * np.ones((S, S, 3)), q['b'], np.clip((k - .5) / .30, 0, 1)), mix(q['w'] * np.ones((S, S, 3)), q['s'], np.clip((k - .06) / .38, 0, 1))); col = col * (.50 + .62 * h + .30 * (rid - .5))[..., None]; dk, lt = fishpat(q['pat'], x + 3, y + 5.2, c3, k); fin = np.clip((v - .60) / .12, 0, 1); col = mix(col, q['b'] * .16, dk * .86); col = mix(col, q['w'], np.clip(e, 0, 1) * .34); ry = rays(x + np.sin(y * .8) * .1, y, 3.6); fc = mix(mix(q['f'] * np.ones((S, S, 3)), q['e'], np.clip((v - .86) / .13, 0, 1) * .75), q['f'] * .42, ry); col = mix(col, fc, fin); col = mix(col, q['e'], lt * (1 - fin)); w = noise(c3 * np.array([1.2, .35, 1]) + 3); finish('tail' + n, r, col, h * .03 * (1 - fin) + ry * fin * .02 + (ridge((c3 + w[..., None] * .9) * np.array([1.0, .38, 1]), 4) - .5) * .08, np.full((S, S), .32, np.float32) + .18 * (1 - h) * (1 - fin))
def fishhood(n, S=256):
    q = FISH[n]; r = raster('hood', S); p = r['p']; x = np.arctan2(p[..., 0], p[..., 2]); ry = rays(x * 1.5, p[..., 1], 5.5); g = fbm(p, 3); col = mix(q['f'] * (.8 + .4 * g)[..., None], q['f'] * .42, ry); finish('hood' + n, r, col, ry * .03 + creases(p, .8), np.full((S, S), .36, np.float32))
def fishset(): # boots, gloves, cap and bucket hat in the same colours
    for n, bt, tr, so in (('chamdom', srgb(150, 24, 48), srgb(96, 200, 255), srgb(236, 214, 214)), ('doldom', srgb(26, 30, 40), srgb(190, 204, 218), srgb(206, 216, 226)), ('godeungeo', srgb(12, 66, 88), srgb(150, 224, 230), srgb(214, 226, 232)), ('gamseong', srgb(34, 40, 52), srgb(140, 160, 184), srgb(120, 132, 148))):
        bootsA(512, 'boots' + n, bt, tr, so, .3); glovesA(512, 'gloves' + n, bt * .8, tr); os.remove(OUT + 'boots' + n + '_n.jpg'); os.remove(OUT + 'gloves' + n + '_n.jpg')
    for n, c, l, b in (('chamdom', srgb(178, 30, 58), srgb(255, 226, 226), srgb(110, 210, 255)), ('godeungeo', srgb(14, 78, 98), srgb(214, 236, 240), srgb(170, 232, 238))): capA(1024, 'cap' + n, c, l, b); os.remove(OUT + 'cap' + n + '_n.jpg'); im = Image.open(OUT + 'cap' + n + '_c.jpg'); im.save(OUT + 'cap' + n + '_c.jpg', quality=82, subsampling=0)
    for n, c, b in (('doldom', srgb(206, 214, 222), srgb(26, 30, 40)), ('gamseong', srgb(70, 80, 96), srgb(214, 224, 234))): bucketA(512, 'bucket' + n, c, b); os.remove(OUT + 'bucket' + n + '_n.jpg')
def setFish():
    for n in FISH: fishjacket(n); fishtail(n); fishhood(n)
if __name__ == '__main__':
    W = sys.argv[1:] or ['skin', 'jacketA', 'tailA', 'hoodA', 'pantsA', 'bootsA', 'glovesA', 'beltA', 'capA', 'bucketA', 'teeA']
    for w in W: globals()[w]()
