#!/usr/bin/env python3
"""===== 찌릿 마을 — real steps: walking and running recorded from people → town/src/gait.js
The data is from mocap.cs.cmu.edu (created with funding from NSF EIA-0196217; free to use), found as text inside the npm package ara3d 0.34.0.
Angles are turned into the town's own: arms and legs hang straight when everything is zero.   python3 -I town/tools/motion.py <index.js>"""
import re, base64, json, sys, os, numpy as np
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/claude-0/-home-claude-zzirit/58e879ed-6561-52ff-894d-0d423eb1ec06/scratchpad/pk/x_ara3d/package/dist/index.js'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/gait.js'); s = open(SRC, encoding='utf-8').read()
def clip(name):
    m = re.search(r'(?<![a-z_])' + name + r':\{duration:([0-9.]+),loop:!([01])((?:,travel:\[[^\]]*\])?),frames:(\d+),bones:\[([^\]]*)\],rot:`([^`]*)`,hips:`([^`]*)`,dir:\{([^}]*)\},bias:\{([^}]*)\}', s); d, l, tr, f, b, r, h, di, bi = m.groups(); f = int(f); b = [x.strip('`') for x in b.split(',')]; P = lambda t: {k: np.array([float(x) for x in v.split(',')]) for k, v in re.findall(r'(\w+):\[([^\]]*)\]', t)}
    return dict(dur=float(d), travel=[float(x) for x in re.findall(r'-?[0-9.]+', tr)], f=f, b=b, q=(np.frombuffer(base64.b64decode(r), '<i2').astype(float) / 32767).reshape(f, len(b), 4), h=np.frombuffer(base64.b64decode(h), '<i2').astype(float).reshape(f, 3) / 1e4, dir=P(di), bias=P(bi))
def R(q): x, y, z, w = q / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]])
def to(a, b): a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b; K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]]); return np.eye(3) + K + K @ K / (1 + d)
PAR = dict(Hips=None, Spine='Hips', Spine1='Spine', Spine2='Spine1', Neck='Spine2', Head='Neck', LeftShoulder='Spine2', RightShoulder='Spine2', LeftArm='LeftShoulder', RightArm='RightShoulder', LeftForeArm='LeftArm', RightForeArm='RightArm', LeftHand='LeftForeArm', RightHand='RightForeArm', LeftUpLeg='Hips', RightUpLeg='Hips', LeftLeg='LeftUpLeg', RightLeg='RightUpLeg', LeftFoot='LeftLeg', RightFoot='RightLeg')
ZERO = {} # where each limb points when the town's angles are zero (the same as in people.cjs)
for s1, k in (('Left', 1), ('Right', -1)): ZERO[s1 + 'Arm'] = [k * .13, -1, -.02]; ZERO[s1 + 'ForeArm'] = [k * .02, -1, .13]; ZERO[s1 + 'Hand'] = [k * .02, -1, .13]; ZERO[s1 + 'UpLeg'] = [k * .045, -1, .02]; ZERO[s1 + 'Leg'] = [k * .02, -1, -.05]
MINE = [('Hips', 0), ('Spine1', 1), ('Spine2', 16), ('Neck', 17), ('Head', 2), ('LeftArm', 3), ('LeftForeArm', 4), ('LeftHand', 5), ('RightArm', 6), ('RightForeArm', 7), ('RightHand', 8), ('LeftUpLeg', 9), ('LeftLeg', 10), ('LeftFoot', 11), ('RightUpLeg', 12), ('RightLeg', 13), ('RightFoot', 14)]; MP = dict(Hips=None, Spine1='Hips', Spine2='Spine1', Neck='Spine2', Head='Neck', LeftArm='Spine2', RightArm='Spine2', LeftForeArm='LeftArm', RightForeArm='RightArm', LeftHand='LeftForeArm', RightHand='RightForeArm', LeftUpLeg='Hips', RightUpLeg='Hips', LeftLeg='LeftUpLeg', RightLeg='RightUpLeg', LeftFoot='LeftLeg', RightFoot='RightLeg')
def quat(M):
    t = np.trace(M)
    if t > 0: r = np.sqrt(1 + t) * 2; q = [(M[2, 1] - M[1, 2]) / r, (M[0, 2] - M[2, 0]) / r, (M[1, 0] - M[0, 1]) / r, r / 4]
    else:
        i = int(np.argmax(np.diag(M))); j, k = (i + 1) % 3, (i + 2) % 3; r = np.sqrt(max(1e-9, 1 + M[i, i] - M[j, j] - M[k, k])) * 2; q = [0, 0, 0, 0]; q[i] = r / 4; q[j] = (M[j, i] + M[i, j]) / r; q[k] = (M[k, i] + M[i, k]) / r; q[3] = (M[k, j] - M[j, k]) / r
    q = np.array(q); return q if q[3] >= 0 else -q
def table(c, N=32):
    W = []
    for i in range(c['f']):
        w = {}
        for j, b in enumerate(c['b']):
            M = R(c['q'][i, j])
            if b in c['bias']: M = M @ R(c['bias'][b])
            if b in ZERO: M = M @ to(np.array(ZERO[b], float), c['dir'][b] if b in c['dir'] else np.array(ZERO[b], float))
            w[b] = M
        W.append(w)
    Q = np.array([[quat(W[i][b] if MP[b] is None else W[i][MP[b]].T @ W[i][b]) for b, _ in MINE] for i in range(c['f'])])
    # where the left heel comes down: the foot is furthest ahead
    def foot(i, s1): a = W[i][s1 + 'UpLeg'] @ np.array(ZERO[s1 + 'UpLeg']); b = W[i][s1 + 'Leg'] @ np.array(ZERO[s1 + 'Leg']); return (a * .44 + b * .43)[2]
    fz = [foot(i, 'Left') for i in range(c['f'] - 1)]; i0 = int(np.argmax(fz)); n = c['f'] - 1; T = np.zeros((N, len(MINE), 4)); H = np.zeros((N, 2)); hy = c['h'][:n, 1]; hx = c['h'][:n, 0]
    for t in range(N):
        u = (i0 + t / N * n) % n; a = int(u); f = u - a; b = (a + 1) % n; qb = Q[b] * np.sign((Q[a] * Q[b]).sum(1, keepdims=True) + 1e-12); q = Q[a] * (1 - f) + qb * f; T[t] = q / np.linalg.norm(q, axis=1, keepdims=True); H[t] = [(hy[a] * (1 - f) + hy[b] * f) - hy.mean(), (hx[a] * (1 - f) + hx[b] * f) - hx.mean()]
    return T, H, hy.mean()
out = {}
for n in ('walk', 'run'):
    c = clip(n); T, H, hm = table(c); tr = float(np.hypot(c['travel'][0], c['travel'][2])); out[n] = dict(s=round(tr, 4), v=round(tr / c['dur'], 3), hip=round(float(hm), 4), a=[int(round(v)) for v in (T * 9999).ravel()], h=[int(round(v)) for v in (H * 10000).ravel()]); print(n, out[n]['s'], out[n]['v'], 'hips', out[n]['hip'])
open(OUT, 'w').write('/* ===== 찌릿 마을 — real steps, recorded from people. Made by tools/motion.py: the data used in this project was obtained from mocap.cs.cmu.edu, created with funding from NSF EIA-0196217. ===== */\nconst GAIT = ' + json.dumps(dict(bones=[i for _, i in MINE], n=32, **out), separators=(',', ':')) + ';\n'); print(os.path.getsize(OUT))
