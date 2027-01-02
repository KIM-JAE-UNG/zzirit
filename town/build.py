#!/usr/bin/env python3
"""town/src → a page: python3 town/build.py [out folder]           the page for the site (index.html + town.js)
                     python3 town/build.py --one [file.html]       one file without other people, for a private look"""
import hashlib, os, sys
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D); S = D + '/src/'
rd = lambda p: open(p, encoding='utf-8').read()
URL, KEY = 'https://tnvzckfssjocgtmlxkii.supabase.co', 'sb_publishable_boTFYfsXMus91z3d6JpNvA_ffnrQvXk'  # both are public
FILES = ('base', 'post', 'fish', 'light', 'far', 'land', 'signs', 'fx', 'view', 'who', 'crowd', 'school', 'words', 'town', 'folk', 'net', 'stage', 'snd', 'ui', 'main')
def js():
    return '\n'.join([rd(R + '/night/src/gl.js')] + ['\n'.join(l for l in rd(S + f + '.js').split('\n') if not l.startswith("if (typeof module")) for f in FILES])
def main():
    code = js(); h = hashlib.sha256(code.encode()).hexdigest()[:10]
    if len(sys.argv) > 1 and sys.argv[1] == '--one':
        out = sys.argv[2] if len(sys.argv) > 2 else D + '/town.html'
        open(out, 'w', encoding='utf-8').write(rd(S + 'one.html').replace('/*CSS*/', rd(S + 'style.css')).replace('/*JS*/', code.replace('</script', '<\\/script'))); print(out, h, round(os.path.getsize(out) / 1024), 'KB'); return
    out = sys.argv[1] if len(sys.argv) > 1 else D + '/out'; os.makedirs(out, exist_ok=True)
    open(out + '/index.html', 'w', encoding='utf-8').write(rd(S + 'page.html').replace('/*CSS*/', rd(S + 'style.css')).replace('%V%', h).replace('%URL%', URL).replace('%KEY%', KEY)); open(out + '/town.js', 'w', encoding='utf-8').write(code); print(out, h, round(len(code.encode()) / 1024), 'KB')
if __name__ == '__main__': main()
