# Dot mode uses the ChatGPT pixel monsters (idle/attack/death frames) and animated pixel backgrounds (2026-12-09)
import sys
HTML=sys.argv[1]
s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    assert c==n,(c,a[:80])
    s=s.replace(a,b)

# 1) loader + helpers right after the DOTPX block
DOTJS=r"""
const DOTIMG={m:{},b:{}};
(function(){for(const t of['m','b'])for(const k in DOTPX[t]){const im=new Image();im.decoding='async';im.src=DOTPX[t][k];DOTIMG[t][k]=im}})();
function dotOK(im){return!!(im&&im.complete&&im.naturalWidth>0)}
function dotSheet(e){return DOTIMG.m[String(e&&e.name||'').replace(/[ ★♛（(].*$/,'')]||null}
function dotLive(e){return!!e&&!AIPIC[AIKEY(e)]&&dotOK(dotSheet(e))}
function dotDraw(cv,im,f,sil){const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);if(!dotOK(im))return;x.imageSmoothingEnabled=false;
  x.drawImage(im,(f%4)*128,(f>>2)*128,128,128,0,0,cv.width,cv.height);
  if(sil){x.globalCompositeOperation='source-in';x.fillStyle='#140e20';x.fillRect(0,0,cv.width,cv.height);x.globalCompositeOperation='source-over'}}
/* frames: 0-3 idle loop / 4-11 attack / 12-15 death */
function dotFrame(f,now){const a=f._da;if(a&&a.m==='atk'){const i=(now-a.t0)/85|0;if(i<8)return 4+i;f._da=null}
  if(a&&a.m==='die')return 12+Math.min(3,(now-a.t0)/170|0);
  if(f._dph===undefined)f._dph=Math.random()*760;return((now+f._dph)/190|0)%4}
setInterval(()=>{try{if(!S||!S.foes)return;const now=performance.now();
  for(const f of S.foes){if(!f.dom||(f._dead&&!(f._da&&f._da.m==='die')))continue;if(!dotLive(f))continue;
    const cv=f.dom.querySelector('.f-spr');if(!cv||cv.style.visibility==='hidden')continue;dotDraw(cv,dotSheet(f),dotFrame(f,now),false)}}catch(e){}},60);
function dotBg(c,W,H,im){const fw=im.width/4,fh=im.height,fr=(performance.now()/260|0)%4;const walking=$('stage').classList.contains('walking');
  const z=1.02+(walking?.025*Math.sin(bgScroll*.35):0),sc=Math.max(W/fw,H/fh)*z,w=fw*sc,h=fh*sc;c.imageSmoothingEnabled=false;
  c.drawImage(im,fr*fw,0,fw,fh,(W-w)/2,(H-h)/2+(walking?Math.abs(Math.sin(bgScroll*.7))*-3:0),w,h);c.imageSmoothingEnabled=true;
  const fl=c.createLinearGradient(0,H-90,0,H);fl.addColorStop(0,'rgba(0,0,0,0)');fl.addColorStop(1,'rgba(0,0,0,.4)');c.fillStyle=fl;c.fillRect(0,H-90,W,90);
  const vg=c.createRadialGradient(W/2,H/2,H*.3,W/2,H/2,W*.65);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.42)');c.fillStyle=vg;c.fillRect(0,0,W,H);return true}
const DOTMENU={cv:null,t:0,on(v){if(v&&!this.cv){const cv=document.createElement('canvas');cv.id='dotMenuBg';cv.width=256;cv.height=384;
    cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;object-fit:cover;z-index:-1;pointer-events:none;image-rendering:pixelated;filter:brightness(.8)';
    document.body.prepend(cv);this.cv=cv;let f=-1;this.t=setInterval(()=>{const im=DOTIMG.b.bg_menu;if(!dotOK(im))return;const n=(performance.now()/300|0)%4;if(n===f)return;f=n;
      const x=cv.getContext('2d');x.imageSmoothingEnabled=false;x.clearRect(0,0,256,384);x.drawImage(im,n*256,0,256,384,0,0,256,384)},100)}
  if(!v&&this.cv){clearInterval(this.t);this.cv.remove();this.cv=null}}};
"""
rep('/*DOTPX_END*/','/*DOTPX_END*/'+DOTJS)

# 2) sprite(): pixel sheet frame 0 when no illustration
rep("const pic=AIPIC[AIKEY(ent)];if(pic)return sprCache[key]=aiSprite(pic,mode,k);",
    "const pic=AIPIC[AIKEY(ent)];if(pic)return sprCache[key]=aiSprite(pic,mode,k);const dm=dotSheet(ent);if(dm){const cv=document.createElement('canvas');cv.width=cv.height=64*k;dotDraw(cv,dm,0,mode==='sil');if(dotOK(dm))sprCache[key]=cv;return cv}")

# 3) attack: play the 8 attack frames, shake on impact
rep("async function attackAnim(e,big){",
    "async function attackAnim(e,big){if(dotLive(e)){const act=$('enemyAct');e._da={m:'atk',t0:performance.now()};await wait(85*3);act.style.transition='transform .1s ease-out';act.style.transform='scale(1.07)';await wait(85);shake(big?16:9);await wait(85);act.style.transition='transform .25s ease-in-out';act.style.transform='';await wait(85*3+40);return}")

# 4) death: flicker, 4 death frames, then fade (bosses scatter)
rep("async function deathAnim(e){",
    "async function deathAnim(e){if(dotLive(e)){const act=$('enemyAct'),sp=$('enemySprite');act.style.transition='';act.style.transform='';for(let i=0;i<4;i++){act.style.filter=i%2?'':'brightness(0) invert(1)';await wait(70)}act.style.filter='';e._da={m:'die',t0:performance.now()};await wait(170*4+180);if(e.guard||e.boss){disintegrate(sp,'up');return}act.style.transition='opacity .45s ease-in';act.style.opacity='0';await wait(470);sp.style.visibility='hidden';return}")

# 5) battle / walk background: animated pixel bg in dot mode
rep("function drawBgImg(c,W,H){const im=BGPIC[bgKey];if(!im)return false;",
    "function drawBgImg(c,W,H){const im=BGPIC[bgKey];if(!im){const d=document.body.classList.contains('dotmode')?DOTIMG.b[bgKey]:null;return dotOK(d)?dotBg(c,W,H,d):false}")

# 6) menu background canvas in dot mode
rep("document.body.classList.toggle('dotmode',m==='dot');",
    "document.body.classList.toggle('dotmode',m==='dot');try{DOTMENU.on(m==='dot')}catch(e){}")

rep("bgKey=BGPIC['bg_'+e.fam]?'bg_'+e.fam:'bg_walk'","bgKey=(BGPIC['bg_'+e.fam]||(document.body.classList.contains('dotmode')&&DOTIMG.b['bg_'+e.fam]))?'bg_'+e.fam:'bg_walk'")
open(HTML,'w',encoding='utf-8').write(s);print('patched',len(s)>>20,'MB')
