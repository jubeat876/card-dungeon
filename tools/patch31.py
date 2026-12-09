# 五界の札使い: title rename, home = 5 characters, world page per character (2026-12-09)
import sys
P=sys.argv[1];s=open(P,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: raise SystemExit(f'count {c} != {n}: {a[:80]}')
    s=s.replace(a,b)
rep('<title>五十二階層 ― 札使いの迷宮</title>','<title>五界の札使い</title>')
# shared character setter
rep("const i=await choiceScreen('札使いをえらぶ','五つの次元から、同じ日に召喚された札使いたち。\\nだれの札で、迷宮に挑む？',items,{skip:false});SYSK=ks[i];LS.set('k52_char',SYSK);ever('chars',SYSK);\n  Object.keys(cardCache).forEach(k=>delete cardCache[k]);setHelp()}",
    "const i=await choiceScreen('札使いをえらぶ','五つの次元から、同じ日に召喚された札使いたち。\\nだれの札で、迷宮に挑む？',items,{skip:false});setChar(ks[i])}\nfunction setChar(k){SYSK=k;LS.set('k52_char',k);ever('chars',k);Object.keys(cardCache).forEach(x=>delete cardCache[x]);setHelp()}")
rep("  chooseChar().then(()=>{S.cards=","  const pre=META.pickK;META.pickK=null;(pre?Promise.resolve(setChar(pre)):chooseChar()).then(()=>{S.cards=")
# pages
rep('<div class="m-page" id="m-title"><img class="m-logo" src="${this.img(\'title_logo\')}"><div class="m-tap">タッチしてスタート</div></div>',
    '<div class="m-page" id="m-title"><div class="m-tap">タッチしてスタート</div></div>')
rep('<div class="m-page" id="m-home"></div>','<div class="m-page" id="m-home"></div><div class="m-page" id="m-world"></div>')
rep("""  go(t){this.tab=t;const m=this.el();m.querySelectorAll('.m-page').forEach(p=>p.classList.toggle('on',p.id==='m-'+t));
    m.querySelectorAll('#m-nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));this.top();this['r_'+t]()},""",
"""  go(t){this.tab=t;const m=this.el();m.querySelectorAll('.m-page').forEach(p=>p.classList.toggle('on',p.id==='m-'+t));
    m.querySelectorAll('#m-nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===(t==='world'?'home':t)));this.top();this.bg(t);this['r_'+t]()},
   bg(t){const b=this.el().querySelector('.m-bg');const k=t==='title'?'title_bg':t==='world'?'w_'+this.world:'home_bg';b.style.backgroundImage=`url(${this.img(k)||this.img('title_bg')})`;b.dataset.t=t},
   world:null,pickK:null,""")
rep("  title(){const m=this.el();m.style.display='';m.className='title';this.top()},",
    "  title(){const m=this.el();m.style.display='';m.className='title';this.top();this.bg('title')},")
rep("""  r_home(){const p=document.getElementById('m-home'),C=CHARS[LS.get('k52_char')]||CHARS[Object.keys(CHARS)[0]];
    p.innerHTML=`<img class="m-logo s" src="${this.img('title_logo')}"><img class="m-hero" src="${this.img(C.img)}"><div class="m-name" style="color:${C.col}">${C.n}</div><button class="m-go">${this.inRun?'つづきから':'冒険へ'}</button>`;
    p.querySelector('.m-go').onclick=()=>{this.sfx();this.hide();if(!this.inRun){this.inRun=true;newRun()}}},""",
"""  r_home(){const p=document.getElementById('m-home'),cur=this.inRun?SYSK:LS.get('k52_char');
     p.innerHTML=`<img class="m-logo s" src="${this.img('title_logo')}"><div class="m-row">${Object.keys(CHARS).map((k,i)=>{const C=CHARS[k];return `<div class="m-ch${k===cur?' cur':''}" data-k="${k}" style="--c:${C.col};animation-delay:${i*.08}s"><img src="${this.img(C.img)}"><b>${C.n}</b><i>${C.t}</i></div>`}).join('')}</div>${this.inRun?'<button class="m-go">つづきから</button>':''}`;
     p.querySelectorAll('.m-ch').forEach(d=>d.onclick=()=>{this.sfx();this.world=d.dataset.k;this.go('world')});
     const g=p.querySelector('.m-go');if(g)g.onclick=()=>{this.sfx();this.hide()}},
   r_world(){const p=document.getElementById('m-world'),k=this.world,C=CHARS[k],A=ABIL[k];
     const st=!this.inRun?'go':k===SYSK?'cont':'busy';
     p.style.setProperty('--c',C.col);
     p.innerHTML=`<button class="m-back">‹</button><div class="m-wbox"><img class="m-hero" src="${this.img(C.img)}"><div class="m-wr"><div class="m-wt">${C.t}</div><div class="m-name">${C.n}</div><div class="m-wh">${C.home}</div><div class="m-ab"><b>${A[0]}</b><span>${A[1]}</span></div><button class="m-go"${st==='busy'?' disabled':''}>${st==='go'?'冒険へ':st==='cont'?'つづきから':'冒険中'}</button></div></div>`;
     p.querySelector('.m-back').onclick=()=>{this.sfx();this.go('home')};
     p.querySelector('.m-go').onclick=()=>{if(st==='busy')return;this.sfx();this.hide();if(st==='go'){this.inRun=true;this.pickK=k;newRun()}}},""")
# CSS
rep("#meta:not(.title) .m-bg{filter:brightness(.45) blur(2px)}",
    "#meta .m-bg{transition:background-image .5s}\n#meta .m-bg[data-t=shop],#meta .m-bg[data-t=pay]{filter:brightness(.45) blur(2px)}\n#meta .m-bg[data-t=home]{filter:brightness(.8)}\n#meta .m-bg[data-t=world]{filter:brightness(.75)}")
rep("#homeBtn{margin-left:6px}`;",r"""#homeBtn{margin-left:6px}
.m-row{display:flex;gap:min(1.6vw,16px);justify-content:center;align-items:flex-end;margin:4px 0 14px;flex-wrap:nowrap}
.m-ch{position:relative;display:flex;flex-direction:column;align-items:center;width:min(18vw,170px);cursor:pointer;transition:.2s;animation:mIn .6s both}
.m-ch img{height:min(40vh,300px);max-width:100%;object-fit:contain;object-position:bottom;filter:drop-shadow(0 6px 10px #000) brightness(.92);transition:.2s}
.m-ch::after{content:'';position:absolute;bottom:48px;left:10%;right:10%;height:18px;border-radius:50%;background:radial-gradient(var(--c),transparent 70%);opacity:.55;z-index:-1}
.m-ch b{font-weight:900;font-size:clamp(14px,2vw,22px);color:var(--c);text-shadow:0 2px 0 #000,0 0 8px #000;margin-top:2px}
.m-ch i{font-style:normal;font-size:12px;padding:1px 10px;border-radius:10px;border:1px solid var(--c);background:rgba(10,6,18,.8);color:#fff}
.m-ch:hover img,.m-ch.cur img{transform:translateY(-8px) scale(1.04);filter:drop-shadow(0 0 14px var(--c)) brightness(1.05)}
.m-ch:hover::after,.m-ch.cur::after{opacity:1}
#meta .m-back{position:absolute;top:4px;left:16px;font:900 44px/1 ${UIF}!important;color:#fff!important;text-shadow:0 2px 6px #000;z-index:3;padding:0 10px!important}
.m-wbox{display:flex;align-items:center;justify-content:center;gap:min(4vw,48px);width:min(96vw,1000px)}
#m-world .m-hero{height:min(62vh,500px);max-width:48vw;object-fit:contain;filter:drop-shadow(0 0 24px var(--c)) drop-shadow(0 10px 20px #000)}
.m-wr{display:flex;flex-direction:column;align-items:flex-start;max-width:min(44vw,420px);padding:22px 26px;border-radius:18px;background:linear-gradient(rgba(14,9,24,.82),rgba(14,9,24,.92));border:2px solid var(--c);box-shadow:0 0 30px color-mix(in srgb,var(--c) 45%,transparent)}
.m-wt{font-weight:900;font-size:14px;letter-spacing:.3em;color:#111;background:var(--c);padding:2px 14px;border-radius:12px}
#m-world .m-name{font-size:clamp(30px,4.6vw,52px);margin:4px 0 0;color:var(--c)}
.m-wh{font-size:15px;color:#e8dcc0;margin-bottom:12px}
.m-ab{display:flex;flex-direction:column;gap:4px;font-size:13px;line-height:1.6;color:#cfc4e0;margin-bottom:18px}.m-ab b{font-size:17px;color:#ffe08a}
@media (max-aspect-ratio:1/1){.m-wbox{flex-direction:column}.m-wr{align-items:center;text-align:center;max-width:90vw}#m-world .m-hero{height:40vh;max-width:80vw}.m-row{flex-wrap:wrap}.m-ch{width:30vw}.m-ch img{height:22vh}}`;""")
open(P,'w',encoding='utf-8').write(s);print('ok')
