# locked characters (chains) + big animated hero in battle (2026-12-09)
import sys
P=sys.argv[1];s=open(P,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: raise SystemExit(f'count {c} != {n}: {a[:80]}')
    s=s.replace(a,b)
# ---- hero object, placed right before META
HERO=r"""const HERO={el:null,t:0,
  on(){return !!BGPIC[CHARS[SYSK].img]},
  key(p){for(const k of ['mo_'+SYSK+'_'+p,'mo_'+SYSK+'_idle',CHARS[SYSK].img])if(BGPIC[k])return k;return ''},
  mk(){if(this.el&&this.el.isConnected)return this.el;const d=document.createElement('div');d.id='hero';d.innerHTML='<img>';$('stage').appendChild(d);return this.el=d},
  set(p){const d=this.mk(),k=this.key(p);if(k)d.firstChild.src=BGPIC[k].src;d.style.setProperty('--hc',CHARS[SYSK].col);d.className='';void d.offsetWidth;d.className='p-'+p},
  show(){const d=this.mk();clearTimeout(this.t);d.style.display=this.on()?'':'none';this.set('idle');this.layout()},
  pose(p,ms){if(!this.on())return;clearTimeout(this.t);this.set(p);if(ms!==0)this.t=setTimeout(()=>this.set('idle'),ms||(p==='hurt'?650:850))},
  layout(){const L=this.on()?27:0,W=100-L,F=(S.foes||[]).filter(f=>f.dom),n=F.length;F.forEach((f,i)=>{const d=f.dom;if(n>1||L){d.style.left=(L+i*W/n)+'%';d.style.width=(W/n)+'%';d.style.right='auto'}else{d.style.left='';d.style.width='';d.style.right=''}})}};
"""
rep("const META={",HERO+"const META={")
rep("e=list[0];setupFoes(list);","e=list[0];setupFoes(list);HERO.show();")
rep("SFX.hand(ev.lv,nc);speak('atk',true);","SFX.hand(ev.lv,nc);speak('atk',true);HERO.pose(ev.lv>=4?'slash':'cast');")
rep("if(got){aura('hurt',420,$('player'));","if(got){aura('hurt',420,$('player'));HERO.pose('hurt');")
rep("function lose(){BGM.stop();SFX.lose();","function lose(){BGM.stop();SFX.lose();HERO.pose('down',0);")
rep("function artRefresh(){try{drawBg()}catch(e){}","function artRefresh(){try{drawBg()}catch(e){}try{if($('stage'))HERO.show()}catch(e){}")
rep("function setChar(k){SYSK=k;","function setChar(k){HERO.el&&(HERO.el.style.display='none');SYSK=k;")
# ---- locks
rep("world:null,pickK:null,","world:null,pickK:null,locked(k){return k!=='trump'},")
rep("r_home(){const p=document.getElementById('m-home'),cur=this.inRun?SYSK:LS.get('k52_char');",
    "r_home(){const p=document.getElementById('m-home');let cur=this.inRun?SYSK:LS.get('k52_char');if(!CHARS[cur]||this.locked(cur))cur='trump';")
rep("""return `<div class="m-ch${k===cur?' cur':''}" data-k="${k}" style="--c:${C.col};animation-delay:${i*.08}s"><img src="${this.img(C.img)}"><b>${C.n}</b><i>${C.t}</i></div>`""",
    """const L=this.locked(k);return `<div class="m-ch${k===cur?' cur':''}${L?' lock':''}" data-k="${k}" style="--c:${C.col};animation-delay:${i*.08}s"><img src="${this.img(C.img)}">${L?`<img class="m-chain" src="${this.img('ic_chain')}">`:''}<b>${C.n}</b><i>${C.t}</i></div>`""")
rep("p.querySelectorAll('.m-ch').forEach(d=>d.onclick=()=>{this.sfx();this.world=d.dataset.k;this.go('world')});",
    "p.querySelectorAll('.m-ch').forEach(d=>d.onclick=()=>{this.sfx();if(this.locked(d.dataset.k)){d.classList.remove('rattle');void d.offsetWidth;d.classList.add('rattle');return}this.world=d.dataset.k;this.go('world')});")
# ---- css
rep("@media (max-aspect-ratio:1/1){.m-wbox{flex-direction:column}",r""".m-ch.lock>img:first-child{filter:grayscale(1) brightness(.4) drop-shadow(0 6px 10px #000)!important;transform:none!important}
.m-ch.lock b,.m-ch.lock i{opacity:.45}.m-ch.lock::after{opacity:0!important}
.m-ch img.m-chain{position:absolute;top:4%;left:-14%;width:128%;max-width:none;height:auto;transform:none;filter:drop-shadow(0 4px 6px #000);pointer-events:none}
.m-ch.rattle img.m-chain{animation:mRattle .45s}
@keyframes mRattle{20%{transform:translateX(-6px) rotate(-4deg)}50%{transform:translateX(6px) rotate(4deg)}80%{transform:translateX(-2px)}}
#hero{position:absolute;left:.5%;bottom:2px;width:26%;height:95%;z-index:3;pointer-events:none;display:flex;align-items:flex-end;justify-content:center}
#hero::before{content:'';position:absolute;bottom:-4px;left:12%;right:12%;height:24px;border-radius:50%;background:radial-gradient(color-mix(in srgb,var(--hc) 55%,transparent),transparent 70%)}
#hero img{position:relative;max-height:100%;max-width:100%;object-fit:contain;transform-origin:50% 100%;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--hc) 70%,transparent)) drop-shadow(0 6px 6px #000)}
#hero.p-idle img{animation:hIdle 2.6s ease-in-out infinite}
@keyframes hIdle{50%{transform:translateY(-5px) scale(1.01,.99)}}
#hero.p-cast img{animation:hCast .85s ease-out}
@keyframes hCast{0%{transform:translateX(-12px) scale(.98)}22%{transform:translateX(30px) scale(1.07);filter:brightness(1.45) drop-shadow(0 0 20px #fff)}100%{transform:none}}
#hero.p-slash img{animation:hSlash .85s cubic-bezier(.2,.8,.3,1)}
@keyframes hSlash{0%{transform:translateX(-20px) scale(.97)}18%{transform:translateX(80px) scale(1.12);filter:brightness(1.5) drop-shadow(0 0 24px #fff)}55%{transform:translateX(55px) scale(1.08)}100%{transform:none}}
#hero.p-hurt img{animation:hHurt .65s ease-out}
@keyframes hHurt{0%{filter:brightness(2) sepia(1) hue-rotate(-50deg) saturate(4)}15%{transform:translateX(-24px) rotate(-7deg)}35%{transform:translateX(10px) rotate(2deg)}55%{transform:translateX(-6px)}100%{transform:none}}
#hero.p-down img{animation:hDown 1.6s ease-in forwards}
@keyframes hDown{20%{transform:translateX(-20px) rotate(-8deg)}100%{transform:translateY(10px) rotate(-14deg);opacity:.35;filter:grayscale(1) brightness(.5)}}
@media (max-aspect-ratio:1/1){.m-wbox{flex-direction:column}""")
open(P,'w',encoding='utf-8').write(s);print('ok')
