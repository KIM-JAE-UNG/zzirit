# one page with only the action game: python3 preview/rush.py out.html [lab]   (lab: fonts inside, for pictures here)
import sys, base64, os
HERE=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(os.path.dirname(HERE),'src','')
SC=os.environ.get('FONTS',''); rd=lambda f: open(R+f,encoding='utf8').read()
js=[open(HERE+'/shim.js',encoding='utf8').read(), rd('i18n-rush.js'), rd('fishdb.js'), rd('fishdraw.js'), rd('gl.js'), rd('fish3d.js'), rd('toon.js'), rd('city.js'), rd('rushgl.js'), rd('rush.js'), rd('rushview.js'), rd('rushsnd.js'), rd('rushui.js'), 'window.PG = ZZ.mount(document.getElementById("app"), window.ZZ_OPT || {});']
lab=len(sys.argv)>2; font=''
if lab:
  F=SC+'/fonts/node_modules/@fontsource/'
  for d,fam,fs in [('chakra-petch','Chakra Petch',[('chakra-petch-latin-700-normal',700,'normal'),('chakra-petch-latin-700-italic',700,'italic')]),('ibm-plex-sans-kr','IBM Plex Sans KR',[(f'ibm-plex-sans-kr-{s}-{w}-normal',w,'normal') for w in (400,700) for s in ('korean','latin')])]:
    for f,w,st in fs:
      p=F+d+'/files/'+f+'.woff2'
      if os.path.exists(p): font+=f'@font-face{{font-family:"{fam}";font-weight:{w};font-style:{st};src:url(data:font/woff2;base64,{base64.b64encode(open(p,"rb").read()).decode()}) format("woff2")}}\n'
link='' if lab else '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:ital,wght@0,700;1,700&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap">'
html=f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>찌릿</title><meta name="theme-color" content="#050815"><meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">{link}
<style>{font}
html,body{{margin:0;height:100%;overflow:hidden;background:#050815;overscroll-behavior:none;position:fixed;inset:0;width:100%}} #app{{position:fixed;inset:0}} :root{{--f-body:"IBM Plex Sans KR",system-ui,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;--f-disp:"Chakra Petch","IBM Plex Sans KR",system-ui,sans-serif}}
{rd('styles-rush.css')}</style></head><body><div id="app"></div><script>
{chr(10).join(js).replace('</script','<\\/script')}
</script></body></html>'''
open(sys.argv[1],'w',encoding='utf8').write(html); print(len(html)//1024,'KB')
