#!/usr/bin/env python3
"""korea/ → a folder with the page and its data: python3 korea/build.py [out folder]
The engine, the hero and his clothes come from night/, people, cars and fish from busan/."""
import hashlib, os, shutil, sys
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D); N, B, K = R + '/night/src/', R + '/busan/src/', D + '/src/'
rd = lambda p: open(p, encoding='utf-8').read()
NIGHT = ('gl', 'shade', 'post', 'hero', 'look'); BUSAN = ('place', 'town', 'sea'); LATE = ('ride', 'folk', 'fishes', 'giant', 'num', 'snd')
def folk(s):  # people stand on the real ground, which is not flat
    for a, b in (("out(q, q.oy, ", "out(q, q.oy + M.gy(q.x, q.z), "), ("hold(q, q.oy)", "hold(q, q.oy + M.gy(q.x, q.z))"), ("Math.abs(p.y) < 2.4", "Math.abs(p.y - M.gy(p.x, p.z)) < 2.4"), ("p.y < 60, c = f.s", "p.y - M.gy(p.x, p.z) < 60, c = f.s")):
        assert a in s, a
        s = s.replace(a, b)
    return s
def sharp(s):  # the last step also sharpens a little: the phone draws fewer dots than its screen has
    a = "vec3 b=texture(uB,vU).rgb;c+=b*uBk;"
    assert a in s
    return s.replace(a, "{vec2 e=1./vec2(textureSize(uS,0));vec3 n1=texture(uS,vU+vec2(e.x,0.)).rgb,n2=texture(uS,vU-vec2(e.x,0.)).rgb,n3=texture(uS,vU+vec2(0.,e.y)).rgb,n4=texture(uS,vU-vec2(0.,e.y)).rgb;vec3 mn=min(min(n1,n2),min(n3,n4)),mx=max(max(n1,n2),max(n3,n4));c=clamp(c*1.72-(n1+n2+n3+n4)*.18,min(mn,c),max(mx,c));}" + a)
def js():
    P = [(sharp if n == 'post' else str)(rd(N + n + '.js').replace('abs(b)>1e-4?', 'abs(b*l)>.002?')) for n in NIGHT] + [rd(D + '/lib/earcut.js'), rd(K + 'kit.js'), rd(K + 'base.js')]
    P += [rd(B + n + '.js').replace('const SEA = -4.3;', 'const SEA = 0;') for n in BUSAN] + [rd(N + 'rod.js')] + [folk(rd(B + n + '.js')) if n == 'folk' else rd(B + n + '.js') for n in LATE]
    mine = [n for n in rd(D + '/files.txt').split() if n]
    return '\n'.join(P + [rd(K + n + '.js') for n in mine])
def main():
    out = sys.argv[1] if len(sys.argv) > 1 else R + '/play'
    os.makedirs(out + '/data/tex', exist_ok=True)
    code = js(); h = hashlib.sha256(code.encode()).hexdigest()[:10]
    page = rd(K + 'page.html').replace('/*CSS*/', rd(K + 'style.css')).replace('%V%', h)
    open(out + '/index.html', 'w', encoding='utf-8').write(page); open(out + '/play.js', 'w', encoding='utf-8').write(code)
    for f in ('hero.json', 'hero.bin', 'crowd.json', 'crowd.bin'): shutil.copyfile(R + '/night/data/' + f, out + '/data/' + f)
    for f in os.listdir(R + '/night/data/tex'):
        if f.startswith('d_'): continue  # (pictures of the older game's dungeons)
        shutil.copyfile(R + '/night/data/tex/' + f, out + '/data/tex/' + f)
    print(out, round((len(page.encode()) + len(code.encode())) / 1e6, 2), 'MB', h)
main()
