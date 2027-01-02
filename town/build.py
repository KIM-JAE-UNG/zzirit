#!/usr/bin/env python3
"""town/src → a page: python3 town/build.py [out folder]           the page for the site (index.html + town.js)
                     python3 town/build.py --one [file.html]       one file without other people, for a private look"""
import hashlib, os, shutil, sys
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D); S = D + '/src/'
rd = lambda p: open(p, encoding='utf-8').read()
URL, KEY = 'https://tnvzckfssjocgtmlxkii.supabase.co', 'sb_publishable_boTFYfsXMus91z3d6JpNvA_ffnrQvXk'  # both are public
FILES = ('base', 'post', 'fish', 'light', 'far', 'land', 'signs', 'fx', 'view', 'gait', 'who', 'crowd', 'school', 'words', 'town', 'folk', 'quest', 'net', 'stage', 'snd', 'ui', 'ui2', 'main')
def js():
    return '\n'.join([rd(R + '/night/src/gl.js')] + ['\n'.join(l for l in rd(S + f + '.js').split('\n') if not l.startswith("if (typeof module")) for f in FILES])
def main():
    code = js(); h = hashlib.sha256(code.encode()).hexdigest()[:10]
    if len(sys.argv) > 1 and sys.argv[1] == '--one':
        out = sys.argv[2] if len(sys.argv) > 2 else D + '/town.html'
        open(out, 'w', encoding='utf-8').write(rd(S + 'one.html').replace('/*CSS*/', rd(S + 'style.css')).replace('/*JS*/', code.replace('</script', '<\\/script'))); print(out, h, round(os.path.getsize(out) / 1024), 'KB'); return
    out = sys.argv[1] if len(sys.argv) > 1 else D + '/out'; os.makedirs(out, exist_ok=True)
    dh = hashlib.sha256() # a new address whenever the bodies or the pictures change
    for x, _, fs in sorted(os.walk(D + '/data')):
        for f in sorted(fs):
            if f.endswith(('.json', '.gz', '.webp')): dh.update(f.encode()); dh.update(open(x + '/' + f, 'rb').read())
    dh = dh.hexdigest()[:10]
    open(out + '/index.html', 'w', encoding='utf-8').write(rd(S + 'page.html').replace('/*CSS*/', rd(S + 'style.css')).replace('%V%', h).replace('%D%', dh).replace('%URL%', URL).replace('%KEY%', KEY)); open(out + '/town.js', 'w', encoding='utf-8').write(code)
    if os.path.exists(S + 'og.jpg'): shutil.copyfile(S + 'og.jpg', out + '/og.jpg')
    # the people: bodies, and the pictures of their clothes
    for a, _, fs in os.walk(D + '/data'):
        b = out + '/data' + a[len(D + '/data'):]; os.makedirs(b, exist_ok=True)
        for f in fs:
            if not f.endswith(('.json', '.gz', '.webp')): continue
            x, y = a + '/' + f, b + '/' + f
            if not os.path.exists(y) or os.path.getmtime(x) > os.path.getmtime(y) or os.path.getsize(x) != os.path.getsize(y): shutil.copyfile(x, y)
    print(out, h, round(len(code.encode()) / 1024), 'KB')
if __name__ == '__main__': main()
