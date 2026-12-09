# Phone width fixes (2026-12-09): pixel-text canvases were wider than a 375px screen
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
# 1) wrap width never exceeds the screen
rep("const lines=wrapLines(text,size,o.maxW?o.maxW/scale:0);",
    "const mW=o.maxW?Math.min(o.maxW,Math.max(180,innerWidth-(o.maxW>=400?112:40))):0;const lines=wrapLines(text,size,mW?mW/scale:0);")
# 2) battle help text wraps to the screen
rep("アイコンにマウスを乗せると説明が出ます',{size:12,scale:1,color:'#998'})",
    "アイコンにマウスを乗せると説明が出ます',{size:12,scale:1,color:'#998',maxW:Math.min(900,innerWidth-30)})")
# 3) safety net: no pixel-text canvas may overflow its box
rep(".story{cursor:pointer;", "#help canvas,.story canvas,.panel>canvas{max-width:100%;height:auto!important} .story{cursor:pointer;")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
# 4) battle message line wraps to the screen (fit: maxW already sized to the screen)
s=open(HTML,encoding='utf-8').read()
rep("const mW=o.maxW?Math.min(","const mW=o.maxW?o.fit?o.maxW:Math.min(")
rep("maxW:Math.min(900,innerWidth-30)})","maxW:Math.min(900,innerWidth-30),fit:1})")
rep("function say(t,col='#cbb'){T($('log'),t,{size:12,scale:2,color:col})}",
    "function say(t,col='#cbb'){T($('log'),t,{size:12,scale:2,color:col,maxW:Math.min(1400,innerWidth-24),fit:1})}")
open(HTML,'w',encoding='utf-8').write(s);print('ok2')
