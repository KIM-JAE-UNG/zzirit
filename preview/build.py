# one page with only the game: python3 build.py out.html [lab]   (lab: fonts inside, for pictures here)
import sys, re, base64, os
HERE=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(os.path.dirname(HERE),'src','')
SC=os.environ.get('FONTS','')
rd=lambda f: open(R+f,encoding='utf8').read()
ch=rd('char.js'); i=ch.index('const CH = (() => {'); ch=ch[i:ch.index('\n})();',i)+6]
rg=' '.join(re.findall(r"rg_\w+: \[[^\]]*\],?", rd('i18n.js')))
js=[open(HERE+'/shim.js',encoding='utf8').read(), 'Object.assign(T, {'+rg.rstrip(',')+'}); const regionName = r => dict(T["rg_"+r]) || r;', rd('i18n-game.js'), rd('fishdb.js'), rd('fishdraw.js'), ch, rd('gl.js'), rd('fish3d.js'), rd('deepfish.js'), rd('deep.js'), rd('deepmeta.js'), rd('deepgl.js'), rd('deepart.js'), rd('deepsnd.js')]
if os.path.exists(R+'deep2d.js'): js.append(rd('deep2d.js'))
js+=[rd('deepui.js'), open(HERE+'/boot.js',encoding='utf8').read()]
lab=len(sys.argv)>2
font=''
if lab:
  F=SC+'/fonts/node_modules/@fontsource/'
  for d,fam,fs in [('chakra-petch','Chakra Petch',[('chakra-petch-latin-600-normal',600,'normal'),('chakra-petch-latin-700-normal',700,'normal'),('chakra-petch-latin-700-italic',700,'italic')]),('ibm-plex-sans-kr','IBM Plex Sans KR',[(f'ibm-plex-sans-kr-{s}-{w}-normal',w,'normal') for w in (400,600,700) for s in ('korean','latin')])]:
    for f,w,st in fs:
      p=F+d+'/files/'+f+'.woff2'
      if os.path.exists(p): font+=f'@font-face{{font-family:"{fam}";font-weight:{w};font-style:{st};src:url(data:font/woff2;base64,{base64.b64encode(open(p,"rb").read()).decode()}) format("woff2")}}\n'
link='' if lab else '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:ital,wght@0,600;0,700;1,700&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap">'
html=f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>찌릿 게임 시험판</title><meta name="theme-color" content="#061226"><meta name="robots" content="noindex">{link}
<style>{font}
html,body{{margin:0;height:100%;overflow:hidden;background:#061226;overscroll-behavior:none}} #app{{position:fixed;inset:0}} :root{{--f-body:"IBM Plex Sans KR",system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;--f-disp:"Chakra Petch","IBM Plex Sans KR",system-ui,sans-serif}} *{{box-sizing:border-box}} [hidden]{{display:none!important}}
{rd('styles-game.css')}</style></head><body><div id="app"></div><script>
{chr(10).join(js).replace('</script','<\\/script')}
</script></body></html>'''
open(sys.argv[1],'w',encoding='utf8').write(html); print(len(html)//1024,'KB')
