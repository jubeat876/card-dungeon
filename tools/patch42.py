# 2026-12-09 home: no title logo; one big character per screen, swipe (scroll-snap) carousel with arrows, dots and a main button
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
i=s.index("  r_home(){const p=document.getElementById('m-home');")
j=s.index("   r_world(){",i)
NEW=r"""  r_home(){const p=document.getElementById('m-home'),ks=Object.keys(CHARS);let cur=this.inRun?SYSK:(this.homeK||LS.get('k52_char'));if(!CHARS[cur])cur='trump';
     p.innerHTML=`<div class="m-car">${ks.map(k=>{const C=CHARS[k],L=this.locked(k);return `<div class="m-sl${L?' lock':''}" data-k="${k}" style="--c:${C.col}"><div class="m-pic"><img class="m-cim" src="${this.img(C.img)}">${L?`<img class="m-chain" src="${this.img('ic_chain')}">`:''}</div><b>${C.n}</b><i>${C.t}</i></div>`}).join('')}</div><button class="m-arw l" aria-label="まえのキャラ">‹</button><button class="m-arw r" aria-label="つぎのキャラ">›</button><div class="m-dots">${ks.map(()=>'<u></u>').join('')}</div><button class="m-go m-hgo"></button>`;
     const car=p.querySelector('.m-car'),sl=[...car.children],go=p.querySelector('.m-hgo'),aL=p.querySelector('.m-arw.l'),aR=p.querySelector('.m-arw.r');
     const idx=()=>Math.max(0,Math.min(ks.length-1,Math.round(car.scrollLeft/(car.clientWidth||1))));
     const upd=()=>{const i=idx(),k=ks[i],L=this.locked(k);this.homeK=k;p.querySelectorAll('.m-dots u').forEach((u,j)=>u.classList.toggle('on',j===i));sl.forEach((x,j)=>x.classList.toggle('on',j===i));go.textContent=this.inRun?'つづきから':L?'¥1,100で解放':'このキャラで進む';go.classList.toggle('buy',L&&!this.inRun);aL.style.visibility=i?'':'hidden';aR.style.visibility=i<ks.length-1?'':'hidden'};
     const to=(i,sm)=>{i=Math.max(0,Math.min(ks.length-1,i));car.scrollTo({left:i*car.clientWidth,behavior:sm?'smooth':'instant'});if(!sm)upd()};
     let tm;car.addEventListener('scroll',()=>{clearTimeout(tm);tm=setTimeout(upd,70)},{passive:true});
     aL.onclick=()=>{this.sfx();to(idx()-1,1)};aR.onclick=()=>{this.sfx();to(idx()+1,1)};
     p.querySelectorAll('.m-dots u').forEach((u,j)=>u.onclick=()=>to(j,1));
     const pick=k=>{if(this.locked(k)){const x=sl[ks.indexOf(k)];x.classList.remove('rattle');void x.offsetWidth;x.classList.add('rattle');const it=this.chItem(k);setTimeout(()=>this.confirm(it),420);return}this.world=k;this.go('world')};
     sl.forEach(x=>x.querySelector('.m-pic').onclick=()=>{this.sfx();pick(x.dataset.k)});
     go.onclick=()=>{this.sfx();if(this.inRun){this.hide();return}pick(ks[idx()])};
     to(ks.indexOf(cur),0);requestAnimationFrame(()=>to(ks.indexOf(cur),0))},
"""
s=s[:i]+NEW+s[j:]
CSS=r"""<style id="homeCarCSS">
/* home: one big character per screen, swipe to choose */
#meta #m-home.on{display:block;padding:0!important;overflow:hidden}
.m-car{position:absolute;left:0;right:0;top:84px;bottom:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.m-car::-webkit-scrollbar{display:none}
.m-sl{flex:0 0 100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:120px;box-sizing:border-box;min-height:0}
.m-pic{position:relative;flex:1 1 auto;min-height:0;width:100%;cursor:pointer}
.m-pic::after{content:'';position:absolute;bottom:-8px;left:22%;right:22%;height:30px;border-radius:50%;background:radial-gradient(var(--c),transparent 70%);opacity:.85;z-index:-1}
.m-cim{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 0 16px var(--c)) drop-shadow(0 8px 12px #000)}
.m-sl.on:not(.lock) .m-cim{animation:mBreath 3.2s ease-in-out infinite}
.m-sl b{font-weight:900;font-size:34px;letter-spacing:.12em;color:var(--c);text-shadow:0 3px 0 #000,0 0 12px #000;margin-top:6px;line-height:1.2}
.m-sl i{font-style:normal;font-size:15px;padding:2px 16px;border-radius:12px;border:1px solid var(--c);background:rgba(10,6,18,.8);color:#fff;margin-top:2px}
.m-sl.lock .m-cim{filter:grayscale(1) brightness(.4) drop-shadow(0 8px 12px #000)}
.m-sl.lock b,.m-sl.lock i{opacity:.55}.m-sl.lock .m-pic::after{opacity:0}
.m-sl .m-chain{position:absolute;left:50%;bottom:6%;height:72%;width:auto;translate:-50% 0;pointer-events:none;filter:drop-shadow(0 4px 6px #000)}
.m-sl.rattle .m-chain{animation:mRattle .45s}
#meta .m-arw{position:absolute;top:calc(84px + (100% - 204px)/2);transform:translateY(-50%);width:44px;height:68px;padding:0!important;border:1px solid rgba(255,215,122,.5)!important;border-radius:12px!important;background:rgba(10,6,18,.55)!important;color:#ffd77a!important;font-size:40px!important;line-height:1!important;z-index:3;cursor:pointer;box-shadow:none!important}
#meta .m-arw.l{left:6px}#meta .m-arw.r{right:6px}
.m-dots{position:absolute;left:0;right:0;bottom:86px;display:flex;justify-content:center;align-items:center;gap:10px;z-index:3}
.m-dots u{width:10px;height:10px;border-radius:5px;background:rgba(255,255,255,.35);cursor:pointer;transition:.25s}
.m-dots u.on{background:#ffd77a;width:28px;box-shadow:0 0 8px #ffd77a}
#meta .m-hgo{position:absolute;left:0;right:0;bottom:16px;margin:0 auto!important;width:max-content;white-space:nowrap;z-index:3;padding:12px 44px!important;font-size:20px!important}
#meta .m-hgo.buy{background:linear-gradient(#ffb0d0,#c0306a)!important;color:#fff!important;box-shadow:0 4px 0 #6a1035,0 0 24px rgba(255,120,180,.5)!important}
@media (min-aspect-ratio:1/1){.m-car{top:20px}#meta .m-arw{top:calc(20px + (100% - 140px)/2)}#meta .m-arw.l{left:110px}#meta .m-arw.r{right:110px}}
</style>
</body>"""
rep("</body>",CSS)
open(HTML,'w',encoding='utf-8').write(s);print('ok')
