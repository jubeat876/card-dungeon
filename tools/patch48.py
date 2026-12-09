# 2026-12-09 Shippori Mincho also in dot mode for menus/names/buttons (cards and world map keep the pixel font)
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
SM='"Shippori Mincho B1","Hiragino Mincho ProN","Yu Mincho","YuMincho",serif'
a='<style id="uiFontCSS">button,h1,h2,h3,.gn{font-family:'+SM+'}</style>'
assert s.count(a)==1
b=('<style id="uiFontCSS">button,h1,h2,h3,.gn{font-family:'+SM+'}\n'
   'body.dotmode #meta,body.dotmode #meta *:not(.m-wr):not(.m-wr *),body.dotmode button,body.dotmode button *,body.dotmode .gn,body.dotmode h1,body.dotmode h2,body.dotmode h3'
   '{font-family:'+SM+'!important;-webkit-font-smoothing:antialiased}</style>')
s=s.replace(a,b);open(HTML,'w',encoding='utf-8').write(s);print('ok')
