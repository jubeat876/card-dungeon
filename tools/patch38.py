# 2026-12-09: smaller story text; walking is automatic (no 奥へ進む, no ？/！ encounter); floor intro advances by itself
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
# story panel: title 28px -> 22px, body 24px -> 18px
rep("function story(title,text,choices,ent,sil){return new Promise(res=>{const p=$('panel');p.innerHTML='';popIn(p);\n  p.appendChild(pxText(title,{size:14,scale:2,",
    "function story(title,text,choices,ent,sil){return new Promise(res=>{const p=$('panel');p.innerHTML='';popIn(p);\n  p.appendChild(pxText(title,{size:14,scale:1.6,")
rep("T(st,text,{size:12,scale:2,maxW:640});choices","T(st,text,{size:12,scale:1.5,maxW:640});choices")
rep("T(st,text.slice(0,i),{size:12,scale:2,maxW:640})","T(st,text.slice(0,i),{size:12,scale:1.5,maxW:640})")
rep("pxText('▼ クリックで進む',{size:12,scale:2,color:'#fd8'})","pxText('▼ タップで進む',{size:12,scale:1.4,color:'#fd8'})")
rep("if(l.trim())T(d,l,{size:12,scale:2,maxW:640});else d.style.height='14px'","if(l.trim())T(d,l,{size:12,scale:1.5,maxW:640});else d.style.height='10px'")
# floor intro (choice 進む) closes itself 2.5s after the text has appeared
rep("floatText(p,st,text,res);return}","floatText(p,st,text,res,choices[0]==='進む');return}")
rep("function floatText(p,st,text,res){","function floatText(p,st,text,res,auto){")
rep("const done=()=>{if(fin||ended)return;fin=true;p.appendChild(hint)};",
    "const done=()=>{if(fin||ended)return;fin=true;p.appendChild(hint);if(auto)setTimeout(end,2500)};")
# walk: no message, no ？, no button, no ！ flash/shake
rep("""  say(guard?(boss?'奥から、笑い声がきこえる……':'重い気配がする。この先に、階層の主がいる。'):'暗い道がつづいている。何が待っているかは、わからない。','#cbb');
  ui.appendChild(pxText(guard?'？？？':'？',{size:16,scale:4,color:'#fff',color2:'#88a',shadow:'#000'}));
  const b=document.createElement('button');b.className='play';lbl(b,'▶ 奥へ進む');ui.appendChild(b);
  await new Promise(r=>b.onclick=()=>{SFX.click();r()});ui.innerHTML='';
  const steps=guard?14:9+(Math.random()*6|0);""","""  say('');ui.innerHTML='';
  const steps=guard?12:8+(Math.random()*4|0);""")
rep("""  const bang=pxText(guard?'！！':'！',{size:16,scale:6,color:'#ff4',color2:'#f80',shadow:'#000'});bang.className='bang';ui.appendChild(bang);
  if(guard)BGM.play(boss?'final':'boss');SFX.bang();flash(guard?'rgba(255,40,40,.45)':'rgba(255,255,255,.35)');shake(guard?14:8);await wait(guard?700:480);ui.innerHTML=''}""",
    """  if(guard)BGM.play(boss?'final':'boss');ui.innerHTML=''}""")
open(HTML,'w',encoding='utf-8').write(s);print('ok')
# reward screen icons: ChatGPT art in illustration mode (it_coin / it_buff in AIBG), pixel icons stay in dot mode
s=open(HTML,encoding='utf-8').read()
rep("{n:'カードを強化',d:'運命が選んだ札3つから1つ',node:icon('buff',4)},{n:`コイン ${g}枚`,d:'アイテムショップで使える',node:icon('coin',4),col:'#ffe040'}",
    "{n:'カードを強化',d:'運命が選んだ札3つから1つ',node:imgIcon('it_buff','buff')},{n:`コイン ${g}枚`,d:'アイテムショップで使える',node:imgIcon('it_coin','coin'),col:'#ffe040'}")
open(HTML,'w',encoding='utf-8').write(s);print('ok2')
# choice screens (loot / shop / relic): smaller text, bigger reward icons
s=open(HTML,encoding='utf-8').read()
rep("p.appendChild(pxText(title,{size:14,scale:2,color:'#ffe080',color2:'#ff9a30'}));if(msg)p.appendChild(pxText(msg,{size:12,scale:2,color:'#ddd',maxW:640}));",
    "p.appendChild(pxText(title,{size:14,scale:1.6,color:'#ffe080',color2:'#ff9a30'}));if(msg)p.appendChild(pxText(msg,{size:12,scale:1.4,color:'#ddd',maxW:640}));")
rep("t.appendChild(pxText(it.n,{size:12,scale:2,color:it.col||'#fd8'}));if(it.d)t.appendChild(pxText(it.d,{size:12,scale:1,color:'#ccb',maxW:140}));\n    t.onclick",
    "t.appendChild(pxText(it.n,{size:12,scale:1.6,color:it.col||'#fd8'}));if(it.d)t.appendChild(pxText(it.d,{size:12,scale:1,color:'#ccb',maxW:140}));\n    t.onclick")
rep("node:imgIcon('it_buff','buff')}","node:bigIc(imgIcon('it_buff','buff'))}")
rep("node:imgIcon('it_coin','coin'),","node:bigIc(imgIcon('it_coin','coin')),")
rep("async function lootScreen(n,e){","const bigIc=n=>{if(n.tagName==='IMG')n.style.width=n.style.height='96px';return n};\nasync function lootScreen(n,e){")
open(HTML,'w',encoding='utf-8').write(s);print('ok3')
