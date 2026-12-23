#!/usr/bin/env python3
"""night/ → one page: python3 night/build.py [out.html] [--split]
--split: the cloth pictures stay outside (data/tex/ beside the page) and are fetched when needed"""
import base64, json, os, sys
D = os.path.dirname(os.path.abspath(__file__)); S = D + '/src/'; rd = lambda p: open(p, encoding='utf-8').read()
JS = ['gl', 'shade', 'post', 'hero', 'look', 'world', 'sky', 'beast', 'rod', 'scene', 'snd', 'ui', 'game', 'main']
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
pack = {'hero.json': json.loads(rd(D + '/data/hero.json')), 'hero.bin': b64(D + '/data/hero.bin')}
split = '--split' in sys.argv; args = [a for a in sys.argv[1:] if not a.startswith('--')]
if not split:
    for f in sorted(os.listdir(D + '/data/tex')): pack['tex/' + f] = b64(D + '/data/tex/' + f)
h = rd(S + 'page.html').replace('/*CSS*/', rd(S + 'style.css')).replace('/*PACK*/', 'window.PACK=' + json.dumps(pack, ensure_ascii=False, separators=(',', ':'))).replace('/*JS*/', '\n'.join(rd(S + n + '.js') for n in JS).replace('</script', '<\\/script'))
out = args[0] if args else D + '/night.html'
open(out, 'w', encoding='utf-8').write(h); print(out, round(len(h.encode()) / 1e6, 2), 'MB')
