# 2026-12-09 font: Shippori Mincho B1 for UI (menus, headings, names, buttons). Loaded from Google Fonts at runtime.
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
SM='"Shippori Mincho B1","Hiragino Mincho ProN","Yu Mincho","YuMincho",serif'
rep("""let UIF='"Hiragino Mincho ProN","Yu Mincho","YuMincho",serif';""","let UIF='"+SM+"';")
rep('.gn{font-size:21px!important;font-family:"Hiragino Mincho ProN","Yu Mincho","YuMincho",serif;','.gn{font-size:21px!important;font-family:'+SM+';')
# buttons everywhere use the same font (dot mode still wins with its !important rule)
rep('<style id="homeCarCSS">','<style id="uiFontCSS">button,h1,h2,h3,.gn{font-family:'+SM+'}</style>\n<style id="homeCarCSS">')
# loader: fetch the font, then redraw canvas text that was cached with the fallback font
loader=r"""<script id="uiFontJS">(function(){const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Shippori+Mincho+B1:wght@500;700;800&display=swap';
const css=new Promise(r=>{l.addEventListener('load',r,{once:true});l.addEventListener('error',r,{once:true});setTimeout(r,5000)});document.head.appendChild(l);
css.then(()=>{if(!document.fonts)return;const t=[...new Set([...document.scripts].map(x=>x.text.replace(/data:[^"'`]+/g,'')).join('').match(/[^\x00-\x7f]/g)||[])].join('')+'0123456789+-%';
return Promise.all(['500','700','800'].map(w=>document.fonts.load(w+' 16px "Shippori Mincho B1"',t)))}).then(()=>{if(document.body.classList.contains('dotmode'))return;
try{for(const k in cardCache)delete cardCache[k]}catch(e){}try{artRefresh()}catch(e){}try{setHelp()}catch(e){}try{renderHand&&renderHand()}catch(e){}},()=>{})})();</script>
</body>"""
i=s.rindex('</body>');s=s[:i]+loader+s[i+7:]
open(HTML,'w',encoding='utf-8').write(s);print('ok')
