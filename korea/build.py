#!/usr/bin/env python3
"""korea/ → a folder with the page and its data: python3 korea/build.py [out folder]
The engine, the hero and his clothes come from night/, people, cars and fish from busan/."""
import hashlib, os, shutil, sys
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D); N, B, K = R + '/night/src/', R + '/busan/src/', D + '/src/'
rd = lambda p: open(p, encoding='utf-8').read()
NIGHT = ('gl', 'shade', 'post', 'hero', 'look', 'beast'); BUSAN = ('place', 'town', 'sea'); LATE = ('ride', 'folk', 'fishes', 'giant', 'num', 'snd')
def folk(s):  # people stand on the real ground, which is not flat
    for a, b in (("out(q, q.oy, ", "out(q, q.oy + M.gy(q.x, q.z), "), ("hold(q, q.oy)", "hold(q, q.oy + M.gy(q.x, q.z))"), ("Math.abs(p.y) < 2.4", "Math.abs(p.y - M.gy(p.x, p.z)) < 2.4"), ("p.y < 60, c = f.s", "p.y - M.gy(p.x, p.z) < 60, c = f.s")):
        assert a in s, a
        s = s.replace(a, b)
    return s
def sharp(s):  # the last step also sharpens a little: the phone draws fewer dots than its screen has
    a = "vec3 b=texture(uB,vU).rgb;c+=b*uBk;"
    assert a in s
    return s.replace(a, "{vec2 e=1./vec2(textureSize(uS,0));vec3 n1=texture(uS,vU+vec2(e.x,0.)).rgb,n2=texture(uS,vU-vec2(e.x,0.)).rgb,n3=texture(uS,vU+vec2(0.,e.y)).rgb,n4=texture(uS,vU-vec2(0.,e.y)).rgb;vec3 mn=min(min(n1,n2),min(n3,n4)),mx=max(max(n1,n2),max(n3,n4));c=clamp(c*1.72-(n1+n2+n3+n4)*.18,min(mn,c),max(mx,c));}" + a)
def light(s):  # a second, wide shadow picture for the whole quarter, and the glow of a low sun in every mirror
    a = s.index('float shd('); b = s.index('// what a mirror would see at night')
    s = s[:a] + '''uniform mat4 uSM2;uniform sampler2DShadow uShd2;uniform vec4 uSh2;uniform vec3 uGloC,uGloD;uniform float uDay;
// uSh2: on or off, how deep the wide picture is (m), its dot (m), how much nearer the near one looks (a part of its depth)
float shdF(vec3 P,vec3 N){if(uSh2.x<.5)return 1.;vec4 q=uSM2*vec4(P+N*uSh2.z*1.4,1.);vec3 c=q.xyz*.5+.5;if(c.z>1.||min(c.x,c.y)<.004||max(c.x,c.y)>.996)return 1.;c.z-=uSh2.z*1.2/uSh2.y;float t=1.05/float(textureSize(uShd2,0).x),a=ign()*6.283;vec2 r=vec2(cos(a),sin(a))*t,u=vec2(-r.y,r.x);return (texture(uShd2,vec3(c.xy+r,c.z))+texture(uShd2,vec3(c.xy-r,c.z))+texture(uShd2,vec3(c.xy+u,c.z))+texture(uShd2,vec3(c.xy-u,c.z)))*.25;}
float shd(vec3 P,vec3 N,float s){vec4 q=uSM*vec4(P+N*(.02+.03*s),1.);vec3 c=q.xyz*.5+.5;vec2 e=abs(c.xy-.5);float k=c.z>1.?0.:smoothstep(.496,.45,max(e.x,e.y));if(k<=0.)return shdF(P,N);c.z-=uSh2.w;vec2 t=vec2(1.1/float(textureSize(uShd,0).x));float a=h21(gl_FragCoord.xy)*6.283;vec2 r=vec2(cos(a),sin(a))*t,u=vec2(-r.y,r.x);float n=(texture(uShd,vec3(c.xy+r,c.z))+texture(uShd,vec3(c.xy-r,c.z))+texture(uShd,vec3(c.xy+u*1.7,c.z))+texture(uShd,vec3(c.xy-u*1.7,c.z)))*.25;return k<1.?mix(shdF(P,N),n,k):n;}
''' + s[b:]
    a = "return c+uFl*.35*smoothstep(-.2,.6,y);}\n// what is really around him"
    assert a in s
    return s.replace(a, "{vec2 gd=normalize(uGloD.xz),rh=normalize(R.xz+1e-5);float gw=pow(dot(rh,gd)*.5+.5,4.);c+=uGloC*gw*exp(-abs(y)*mix(5.,2.4,r))*smoothstep(-.25,.02,y);}" + a)
def sea(s):
    a = 'vec3 deep=mix(vec3(.0028,.0125,.0215),vec3(.0035,.0125,.018),uStorm);'
    assert a in s
    b = 'vec2 co=texture(uCo,(q-uCoA.xy)*uCoA.zw).rg;'
    assert b in s and 'Math.pow(2700 / r0' in s
    s = s.replace(b, 'vec2 cu=(q-uCoA.xy)*uCoA.zw,co=mix(texture(uCo,cu).rg,vec2(1.),smoothstep(.45,.5,max(abs(cu.x-.5),abs(cu.y-.5))));').replace('Math.pow(2700 / r0', 'Math.pow(6000 / r0')
    return s.replace(a, 'vec3 deep=mix(mix(vec3(.0028,.0125,.0215),vec3(.0035,.0125,.018),uStorm),vec3(.012,.062,.098),uDay);').replace('const SEA = -4.3;', 'const SEA = 0;')
def lamps(s):  # lamps are lit by night; by day they are only things
    a = 'float I=aI1.w;vec3 c=aI1.rgb;float k=aI2.x;'
    assert a in s
    return s.replace(a, a + 'if(k<.5||k>3.5)I*=uDim;')
def cars(s):
    a = 'G.la[z + 12] = c[0]; G.la[z + 13] = c[1]; G.la[z + 14] = c[2];'
    assert a in s
    return s.replace(a, 'const lm = o.lamp ?? 1; G.la[z + 12] = c[0] * lm; G.la[z + 13] = c[1] * lm; G.la[z + 14] = c[2] * lm;')
def beast(s):  # where he stands on the serpent's neck there is no fin, and the long plumes are short
    for a, b in (('uniform float uT,uLen;out vec3 vP,vN;out vec3 vS;', 'uniform float uT,uLen,uSit;out vec3 vP,vN;out vec3 vS;'), ('*r*1.02;float w=', '*r*1.02*(uSit<0.?1.:smoothstep(.012,.055,abs(aP.x-uSit)));float w='), ('uniform vec3 uEye,uDrag;uniform float uT;', 'uniform vec3 uEye,uDrag;uniform float uT,uSit;'), ('float L=aI0.w;', 'float L=aI0.w*(uSit<0.?1.:.32);'), ('uGrowl: 0,', 'uGrowl: 0, uSit: B.st.sit ?? -1,')):
        assert a in s, a
        s = s.replace(a, b)
    return s
def js():
    P = [{'post': sharp, 'shade': light, 'beast': beast}.get(n, str)(rd(N + n + '.js').replace('abs(b)>1e-4?', 'abs(b*l)>.002?')) for n in NIGHT] + [rd(D + '/lib/earcut.js'), rd(K + 'kit.js'), rd(K + 'base.js')]
    P += [{'sea': sea, 'place': lamps}.get(n, str)(rd(B + n + '.js')).replace('const SEA = -4.3;', 'const SEA = 0;') for n in BUSAN] + [rd(N + 'rod.js')] + [{'folk': folk, 'ride': cars}.get(n, str)(rd(B + n + '.js')) for n in LATE]
    mine = [n for n in rd(D + '/files.txt').split() if n]
    return '\n'.join(P + [rd(K + n + '.js') for n in mine])
def main():
    out = sys.argv[1] if len(sys.argv) > 1 else R + '/play'
    os.makedirs(out + '/data/tex', exist_ok=True); os.makedirs(out + '/art', exist_ok=True)
    code = js(); h = hashlib.sha256(code.encode()).hexdigest()[:10]
    page = rd(K + 'page.html').replace('/*CSS*/', rd(K + 'style.css')).replace('%V%', h)
    open(out + '/index.html', 'w', encoding='utf-8').write(page); open(out + '/play.js', 'w', encoding='utf-8').write(code)
    for f in ('hero.json', 'hero.bin', 'crowd.json', 'crowd.bin'): shutil.copyfile(R + '/night/data/' + f, out + '/data/' + f)
    for f in os.listdir(R + '/night/data/tex'):
        if f.startswith('d_'): continue  # (pictures of the older game's dungeons)
        shutil.copyfile(R + '/night/data/tex/' + f, out + '/data/tex/' + f)
    for f in ('key.webp', 'key_w.webp'): shutil.copyfile(D + '/art/' + f, out + '/art/' + f)
    shutil.copyfile(D + '/art/og.jpg', out + '/og.jpg')
    print(out, round((len(page.encode()) + len(code.encode())) / 1e6, 2), 'MB', h)
main()
