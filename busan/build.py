#!/usr/bin/env python3
"""busan/ → one page: python3 busan/build.py [out.html] [--split]
--split: the cloth pictures stay outside (data/tex/ beside the page) and are fetched when needed.
The engine, the hero, his clothes, the rod and the serpent come from night/."""
import base64, json, os, sys
D = os.path.dirname(os.path.abspath(__file__)); N = os.path.dirname(D) + '/night'; rd = lambda p: open(p, encoding='utf-8').read()
JS = [N + '/src/' + n for n in ('gl', 'shade', 'post', 'hero', 'look')] + [D + '/src/' + n for n in ('worlds', 'map', 'place', 'town', 'trim', 'sea')] + [N + '/src/' + n for n in ('beast', 'rod')] + [D + '/src/' + n for n in ('words', 'stages', 'ride', 'folk', 'fishes', 'floats', 'giant', 'num', 'view', 'open', 'arms', 'cars', 'imugi', 'boss', 'play', 'snd', 'ui', 'main')]
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
pack = {'hero.json': json.loads(rd(N + '/data/hero.json')), 'hero.bin': b64(N + '/data/hero.bin'), 'crowd.json': json.loads(rd(N + '/data/crowd.json')), 'crowd.bin': b64(N + '/data/crowd.bin')}
split = '--split' in sys.argv; args = [a for a in sys.argv[1:] if not a.startswith('--')]
if not split:
    for f in sorted(os.listdir(N + '/data/tex')): pack['tex/' + f] = b64(N + '/data/tex/' + f)
S = D + '/src/'; h = rd(S + 'page.html').replace('/*CSS*/', rd(S + 'style.css')).replace('/*PACK*/', 'window.PACK=' + json.dumps(pack, ensure_ascii=False, separators=(',', ':'))).replace('/*JS*/', '\n'.join(rd(n + '.js') for n in JS).replace('</script', '<\\/script'))
out = args[0] if args else D + '/busan.html'
open(out, 'w', encoding='utf-8').write(h); print(out, round(len(h.encode()) / 1e6, 2), 'MB')
