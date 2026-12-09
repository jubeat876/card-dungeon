# 2026-12-09 dot mode: bigger enemy area + sprites, slower pixel bg, pixel HP gauges, all text in DotGothic16
import sys,re
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
# fonts become switchable
rep("const UIF='","let UIF='")
rep("const JPF='","let JPF='")
rep("const NUMF='","let NUMF='")
# canvas text: no fake bold in dot mode
n0=len(re.findall(r"\.font=`(bold|900) ",s))
s=re.sub(r"\.font=`(bold|900) ",lambda m:".font=`${FW('"+m.group(1)+"')}",s)
print('font sites',n0)
rep("let UIF='","function FW(w){return document.body&&document.body.classList.contains('dotmode')?'':w+' '}\nlet UIF='")
# applyArt: swap fonts, load the pixel font for every character the game uses, then redraw
rep("document.body.classList.toggle('dotmode',m==='dot');",
    "document.body.classList.toggle('dotmode',m==='dot');dotFonts(m==='dot');")
rep("function applyArt(m){",
r"""function dotFonts(on){window.__F0=window.__F0||{UIF,JPF,NUMF};const P='"DotGothic16",monospace';
  if(on){UIF=JPF=NUMF=P}else{UIF=__F0.UIF;JPF=__F0.JPF;NUMF=__F0.NUMF}try{for(const k in cardCache)delete cardCache[k]}catch(e){}
  if(on&&document.fonts&&!window.__dotFontP){const l=document.getElementById('dotfont');const css=l&&!l.sheet?new Promise(r=>{l.addEventListener('load',r,{once:true});setTimeout(r,4000)}):Promise.resolve();
    window.__dotFontP=css.then(()=>{const t=[...new Set([...document.scripts].map(x=>x.text.replace(/data:[^"'`]+/g,'')).join('').match(/[^\x00-\x7f]/g)||[])].join('');return document.fonts.load('16px "DotGothic16"',t)})
      .then(()=>{if(!document.body.classList.contains('dotmode'))return;try{for(const k in cardCache)delete cardCache[k]}catch(e){}try{artRefresh()}catch(e){}try{setHelp()}catch(e){}try{renderHand&&renderHand()}catch(e){}},()=>{})}}
function applyArt(m){""")
# make sure the font stylesheet exists even before META.css runs
rep("function dotFonts(on){","function dotFonts(on){if(!document.getElementById('dotfont')){const l=document.createElement('link');l.id='dotfont';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=DotGothic16&display=swap';document.head.appendChild(l)}")
# slower pixel backgrounds
rep("fr=(performance.now()/260|0)%4","fr=(performance.now()/650|0)%4")
rep("const n=(performance.now()/300|0)%4","const n=(performance.now()/700|0)%4")
# CSS for dot mode
css=r"""
<style id="dotModeCSS">
/* enemy area: taller on phones (portrait) in both modes */
@media (max-aspect-ratio:1/1){#stage{height:400px!important}}
/* dot mode: bigger enemies */
body.dotmode .f-spr{width:240px!important;height:240px!important;image-rendering:pixelated}
body.dotmode #stage.multi .f-spr{width:176px!important;height:176px!important}
@media (max-aspect-ratio:1/1){body.dotmode .f-spr{width:300px!important;height:300px!important}body.dotmode #stage.multi .f-spr{width:200px!important;height:200px!important}body.dotmode #stage.multi .f-wrap{bottom:58px}}
/* dot mode: pixel HP gauges */
body.dotmode .bar{height:14px!important;border-radius:0!important;border:2px solid #000!important;border-image:none!important;box-shadow:0 0 0 2px #e8d8a8,0 0 0 4px #000!important;background:#1a0a10!important;overflow:hidden;margin:4px}
body.dotmode .bar>div{border-radius:0!important;transition:width .45s steps(6)!important;image-rendering:pixelated}
body.dotmode .f-hp{background:linear-gradient(180deg,#ffb0a0 0 2px,#f04838 2px 7px,#b01818 7px 10px,#600810 10px)!important}
body.dotmode .f-sh{background:linear-gradient(180deg,#e8f8ff 0 2px,#68b8f0 2px 7px,#2868b0 7px)!important;opacity:.85}
body.dotmode #phpFill{background:linear-gradient(180deg,#c8ffd0 0 2px,#40d060 2px 7px,#1a8030 7px 10px,#0a4018 10px)!important}
body.dotmode .f-info{background:rgba(8,4,16,.82)!important;border-top:2px solid #000;box-shadow:inset 0 2px 0 #3a2a58}
/* dot mode: every DOM text in the pixel font, no fake bold, no smoothing */
body.dotmode,body.dotmode *{font-family:"DotGothic16",monospace!important;font-synthesis:none;-webkit-font-smoothing:none}
</style>
</body>"""
rep("</body>",css)
open(HTML,'w',encoding='utf-8').write(s);print('ok')
# buttons remember their label so they can be redrawn in the new font; bigger dot enemies on phones
s=open(HTML,encoding='utf-8').read()
rep("function lbl(b,t){b.innerHTML='';","function lbl(b,t){b.dataset.lbl=t;b.innerHTML='';")
rep("function artRefresh(){try{drawBg()}catch(e){}","function artRefresh(){try{document.querySelectorAll('[data-lbl]').forEach(b=>{if(b.querySelector('canvas'))lbl(b,b.dataset.lbl)})}catch(e){}try{drawBg()}catch(e){}")
rep("body.dotmode .f-spr{width:300px!important;height:300px!important}body.dotmode #stage.multi .f-spr{width:200px!important;height:200px!important}",
    "body.dotmode .f-spr{width:320px!important;height:320px!important}body.dotmode #stage.multi .f-spr{width:236px!important;height:236px!important}")
open(HTML,'w',encoding='utf-8').write(s);print('ok2')
