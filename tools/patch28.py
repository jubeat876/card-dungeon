import re, sys
P = sys.argv[1]
h = open(P, encoding='utf-8').read()

def R(a, b, n=1):
    global h
    c = h.count(a)
    assert c == n, (a[:80], c)
    h = h.replace(a, b)

ROLES = [('enemyWrap', 'f-wrap'), ('eshadow', 'f-shadow'), ('enemyAct', 'f-act'), ('enemySprite', 'f-spr'),
         ('intent', 'f-intent'), ('eStatus', 'f-stat'), ('weak', 'f-weak'), ('enemyInfo', 'f-info'),
         ('enemyName', 'f-name'), ('ehpFill', 'f-hp'), ('eshFill', 'f-sh'), ('ehpText', 'f-hpt')]

# ---- HTML: wrap foe elements, add role classes
old_html = '''    <div id="enemyWrap"><div id="eshadow"></div><div id="enemyAct"><canvas id="enemySprite" width="64" height="64"></canvas></div></div>
    <div id="walkUI"></div><div id="intent"></div><div id="eStatus"></div><div id="weak"></div>
    <div id="enemyInfo"><span id="enemyName"></span><div class="bar"><div id="ehpFill"></div><div id="eshFill"></div></div><span id="ehpText"></span></div>'''
new_html = '''    <div class="foe" id="foe0"><div id="enemyWrap" class="f-wrap"><div id="eshadow" class="f-shadow"></div><div id="enemyAct" class="f-act"><canvas id="enemySprite" class="f-spr" width="64" height="64"></canvas></div></div>
    <div id="intent" class="f-intent"></div><div id="eStatus" class="f-stat"></div><div id="weak" class="f-weak"></div>
    <div id="enemyInfo" class="f-info"><span id="enemyName" class="f-name"></span><div class="bar"><div id="ehpFill" class="f-hp"></div><div id="eshFill" class="f-sh"></div></div><span id="ehpText" class="f-hpt"></span></div></div>
    <div id="walkUI"></div>'''
R(old_html, new_html)

# ---- CSS: id selectors -> class selectors (style block + JS-generated css)
st_end = h.index('<script>')
css, rest = h[:st_end], h[st_end:]
for i, c in ROLES:
    css = re.sub(r'#' + i + r'\b', '.' + c, css)
h = css + rest
R("${sel} .bar{", "${sel} .bar{")  # sanity (gaugeCSS exists)
R("return one('#enemyInfo','gauge_fe'", "return one('.f-info','gauge_fe'")
R("`\\n#eshFill{z-index:2!important;", "`\\n.f-sh{z-index:2!important;")
R("closest('.relic,#enemySprite,.dex>div')", "closest('.relic,.f-spr,.dex>div')")

# ---- extra CSS for multi foes
R("#walkUI{pointer-events:none}", """.foe{position:absolute;inset:0}
#stage.multi .foe{right:auto;cursor:pointer}
#stage.multi .f-spr{width:138px!important;height:138px!important}
#stage.multi .f-wrap{bottom:70px}
#stage.multi .f-shadow{width:96px;margin-left:-48px}
#stage.multi .f-info{left:4px;right:4px;flex-wrap:wrap;gap:0 6px;padding:2px 6px;justify-content:space-between;background:linear-gradient(0deg,rgba(8,4,16,.85),rgba(8,4,16,.3))}
#stage.multi .f-info .bar{order:3;flex-basis:100%;min-width:0!important}
#stage.multi .gn{font-size:16px!important}
#stage.multi .gnum b{font-size:18px}
#stage.multi .f-intent{top:4px}
#stage.multi .f-weak,#stage.multi .f-stat{top:40px}
#stage.multi .foe.dead{pointer-events:none}
#stage.multi .foe.dead .f-info,#stage.multi .foe.dead .f-intent,#stage.multi .foe.dead .f-stat,#stage.multi .foe.dead .f-weak,#stage.multi .foe.dead .f-shadow{visibility:hidden}
#stage.multi .foe.target .f-shadow{background:radial-gradient(ellipse,rgba(255,215,90,.85),rgba(255,150,40,.35) 55%,transparent 72%);animation:tgt 1.2s ease-in-out infinite}
@keyframes tgt{50%{opacity:.55}}
#stage.multi .foe.target .f-wrap::before{content:'▼';position:absolute;left:50%;top:-30px;transform:translateX(-50%);color:#ffd84a;font-size:22px;text-shadow:0 0 8px #ff9a20,0 2px 2px #000;animation:tgta 1s ease-in-out infinite;z-index:4}
@keyframes tgta{50%{top:-22px}}
#stage.multi .foe:not(.target):not(.dead):hover .f-spr{filter:brightness(1.25) drop-shadow(0 0 8px rgba(255,220,120,.6))}
#walkUI{pointer-events:none}""")

# ---- JS helpers
R("function render(){const e=S.enemy;if(!e)return;", """const FROLES=""" + str(ROLES).replace("(", "[").replace(")", "]") + """;
function foeEl(f,c){return f.dom.querySelector('.'+c)}
function focusFoe(f){if(!f||!f.dom)return;document.querySelectorAll('#stage .foe').forEach(d=>{const on=d===f.dom;FROLES.forEach(([id,c])=>{const el=d.querySelector('.'+c);if(el)el.id=on?id:''});d.id=on?'foe0':''})}
function living(){return(S.foes||[]).filter(f=>!f._dead)}
function setupFoes(list){const st=$('stage');st.querySelectorAll('.foe').forEach((d,i)=>{if(i>0)d.remove()});const base=st.querySelector('.foe');base.className='foe';FROLES.forEach(([id,c])=>{const el=base.querySelector('.'+c);if(el)el.id=id});base.id='foe0';base.style.left='';base.style.width='';
  const n=list.length;st.classList.toggle('multi',n>1);
  list.forEach((f,i)=>{let d=base;if(i>0){d=base.cloneNode(true);d.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));d.id='';base.after(d)}f.dom=d;f._dead=false;
    if(n>1){d.style.left=(i*100/n)+'%';d.style.width=(100/n)+'%'}
    d.onclick=()=>{if(S.busy||f._dead||S.foes.length<2||S.enemy===f)return;S.enemy=f;SFX.click();markTarget();focusFoe(f);render()}});
  S.foes=list;S.enemy=list[0];markTarget()}
function markTarget(){(S.foes||[]).forEach(f=>f.dom&&f.dom.classList.toggle('target',f===S.enemy&&S.foes.length>1))}
async function reap(){for(const f of living()){if(f.curhp>0)continue;focusFoe(f);S.enemy=f;
    if(living().length>1){await deathAnim(f);f._dead=true;f.dom.classList.add('dead');resetAct();say(`${f.name} をたおした！`,'#fd8');await wait(400)}else return true}
  const lv=living();if(!lv.length)return true;if(!lv.includes(S.enemy)||S.enemy._dead)S.enemy=lv[0];markTarget();focusFoe(S.enemy);render();return false}
function render(){const e=S.enemy;if(!e)return;
  {const cur=S.enemy;for(const f of(S.foes||[cur])){if(f===cur||f._dead||!f.dom)continue;focusFoe(f);renderFoe(f)}if(cur.dom)focusFoe(cur);renderFoe(cur)}
  renderRest()}
function renderFoe(e){""")

# split render body: enemy part -> renderFoe, rest -> renderRest
R("""  S.relics.forEach(id=>{const r=RELICS.find(x=>x.id===id);""", """  S.relics.forEach(id=>{const r=RELICS.find(x=>x.id===id);""")
i = h.index("function renderFoe(e){")
j = h.index("\n  gtxt($('enemyName')", i)
# move floorInfo & relics lines into renderRest: take text between renderFoe start and gtxt
pre = h[i + len("function renderFoe(e){"):j]
h = h[:i + len("function renderFoe(e){")] + h[j:]
k = h.index("  statusRow($('eStatus'),e.st);statusRow($('pStatus'),S.st);", i)
h = h[:k] + "  statusRow($('eStatus'),e.st)}\nfunction renderRest(){const e=S.enemy;" + pre + "\n  statusRow($('pStatus'),S.st);" + h[k + len("  statusRow($('eStatus'),e.st);statusRow($('pStatus'),S.st);"):]

# ---- tip mouseover target for multiple sprites: tip set per foe in startBattle
R("function startBattle(e){S.enemy=e;{const sp=$('enemySprite');const t=(FAMNAME[e.fam]||'')+(ELEM[e.el]?'・'+ELEM[e.el].n+'属性':'');tip(sp,e.name+(t?'　〈'+t+'〉':''),monInfo(e))}markSeen(e.id);",
  "function startBattle(e){const list=Array.isArray(e)?e:[e];e=list[0];setupFoes(list);list.forEach(f=>{const sp=foeEl(f,'f-spr');const t=(FAMNAME[f.fam]||'')+(ELEM[f.el]?'・'+ELEM[f.el].n+'属性':'');tip(sp,f.name+(t?'　〈'+t+'〉':''),monInfo(f));markSeen(f.id)});")
R("{resetAct();const sp=$('enemySprite');drawSprite(sp,e);sp.style.visibility='';sp.className='m-'+(MOTION[e.fam]||'breathe')+(e.guard?' boss':'');idleVary(sp);aura('enter',1900)}",
  "list.forEach((f,i)=>{focusFoe(f);resetAct();const sp=$('enemySprite');drawSprite(sp,f);sp.style.visibility='';sp.className='f-spr m-'+(MOTION[f.fam]||'breathe')+(f.guard?' boss':'');idleVary(sp);const act=$('enemyAct');act.style.opacity='0';setTimeout(()=>{act.style.opacity='';aura('enter',1900,act)},i*450)});focusFoe(e);")
R("setTimeout(()=>speak('in',true),1500)}", "setTimeout(()=>speak('in',true),1500+(list.length-1)*450)}")
R("drawSprite($('enemySprite'),K);$('enemySprite').cla", "drawSprite($('enemySprite'),K);$('enemySprite').cla")

# phase2 className must keep f-spr ; find className assignment in phase2
m = re.search(r"\$\('enemySprite'\)\.className='([^']*)'", h)
if m and 'f-spr' not in m.group(1):
    h = h.replace(m.group(0), "$('enemySprite').className='f-spr " + m.group(1) + "'")

# walk: reset to single foe
R("async function walk(guard,boss){S.enemy=null;", "async function walk(guard,boss){S.enemy=null;if(S.foes){setupFoes([{}]);S.foes=null;S.enemy=null}")

# ---- play flow
R("await orderCheck(ev,played);if(e.curhp<=0){S.discard.push(...played.filter(c=>!c.joker&&!c._broke));render();await wait(500);return win()}",
  "await orderCheck(ev,played);if(e.curhp<=0){S.discard.push(...played.filter(c=>!c.joker&&!c._broke));render();await wait(500);if(await reap())return win();S.busy=false;clearCenter();els.forEach(el=>el.remove());render();return}")
R("""  await wait(800);
  if(e.curhp<=0)return win();
  if(e.boss&&e.phase===1&&e.curhp<=e.hp/2)await phase2();
  await tick(e,true);if(e.curhp<=0)return win();
  await enemyAct();render();await wait(500);if(e.curhp<=0)return win();if(S.hp<=0)return lose();""",
"""  await wait(800);
  if(await reap())return win();
  if(e.boss&&e.phase===1&&e.curhp<=e.hp/2)await phase2();
  const tgt=S.enemy;
  for(const f of living()){focusFoe(f);S.enemy=f;await tick(f,true)}S.enemy=tgt;focusFoe(tgt);if(await reap())return win();
  for(const f of living()){focusFoe(f);S.enemy=f;markTarget();await enemyAct();render();await wait(living().length>1?350:500);if(S.hp<=0)break}
  S.enemy=living().includes(tgt)?tgt:(living()[0]||tgt);markTarget();focusFoe(S.enemy);
  if(await reap())return win();if(S.hp<=0)return lose();""")

# win: skip deathAnim if already dead-animated (not needed: last foe dies via win)
R("async function win(){S.busy=true;", "async function win(){S.busy=true;focusFoe(S.enemy);")
R("await story(`${e.name} をたおした！`,", "await story(`${(S.foes&&S.foes.length>1)?S.foes.map(f=>f.name).join('と'):e.name} をたおした！`,")

# ---- nextBattle: groups on normal battles
R("const ent=boss?BOSSES.joker:guard?S.gpick:pickEnemy(f,false);if(guard&&!boss)S.used.add(ent.id);const e=makeEnemy(ent,f,guard,boss);",
  """const ent=boss?BOSSES.joker:guard?S.gpick:pickEnemy(f,false);if(guard&&!boss)S.used.add(ent.id);let e=makeEnemy(ent,f,guard,boss);
  if(!guard&&!boss){const r=Math.random();const n=f===0?(r<.5?1:2):(r<.25?1:r<.7?2:3);if(n>1){const hm=n===2?.6:.45,am=n===2?.65:.5;const grp=[e];for(let i=1;i<n;i++)grp.push(makeEnemy(pickEnemy(f,false),f,false,false));
    grp.forEach(g=>{g.hp=g.curhp=Math.max(1,Math.round(g.hp*hm));g.pattern=g.pattern.map(a=>a.v?{...a,v:Math.max(1,Math.round(a.v*am))}:a)});e=grp}}""")

open(P, 'w', encoding='utf-8').write(h)
print('ok')
