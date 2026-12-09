# character intro page rework: framed panel, richer text, animated hero, Royal Order demo (2026-12-09)
import sys
p=sys.argv[1];s=open(p,encoding='utf8').read()
a=s.index('   r_world(){');b=s.index('  card(it,mode){')
NEW=r'''   r_world(){const p=document.getElementById('m-world'),k=this.world,C=CHARS[k],A=ABIL[k];
     const PR={trump:['「五つの運命を、この一太刀に！」','王国いちの剣士になる夢を胸に、札の迷宮の最深部をめざす。'],mahjong:['「その牌、もらったよ」',''],tarot:['「星が、そう告げているわ」',''],colors:['「色も数字も、ノリでつなげ！」',''],hana:['「月が満ちれば、わたしの番」','']}[k]||['',''];
     const st=!this.inRun?'go':k===SYSK?'cont':'busy';
     const suits=((C.help||'').split('\n')[1]||'').split(/\s+/).filter(Boolean);
     p.style.setProperty('--c',C.col);
     p.innerHTML=`<button class="m-back">‹</button><div class="m-wbox"><div class="m-stage"><div class="m-spot"></div><div class="m-floor"></div><div class="m-anim"><img class="a"><img class="b"></div></div><div class="m-wr">
<div class="m-wtag"><span>${C.t}</span><i>${C.home}</i></div><div class="m-name">${C.n}</div><div class="m-catch">${PR[0]}</div>
<div class="m-who">${C.who}${PR[1]}</div>
${suits.length?`<div class="m-sec"><span>札の力</span></div><div class="m-suits">${suits.map(x=>`<em>${x}</em>`).join('')}</div>`:''}
<div class="m-sec"><span>固有能力</span></div><div class="m-abn">${A[0]}</div><div class="m-abd">${A[1]}</div>
${k==='trump'?this.demoHTML():''}
<button class="m-go"${st==='busy'?' disabled':''}>${st==='go'?`冒険へ <small class="m-cost"><img src="${this.img('ic_stam')}">1</small>`:st==='cont'?'つづきから':'冒険中'}</button></div></div>`;
     p.querySelector('.m-back').onclick=()=>{this.sfx();this.go('home')};
     p.querySelector('.m-go').onclick=()=>{if(st==='busy')return;this.sfx();if(st==='go'){const sm=this.stam();if(sm.v<1){this.stPop();return}this.stSet(sm.v-1);this.q('adv',1);this.hide();this.inRun=true;this.pickK=k;newRun()}else this.hide()};
     this.anim(p,k);if(k==='trump')this.demo(p)},
  anim(p,k){const fr=[];for(let i=0;i<16;i++)if(BGPIC['mo_'+k+'_l'+i])fr.push(this.img('mo_'+k+'_l'+i));
     const a=p.querySelector('.m-anim .a'),b=p.querySelector('.m-anim .b');const tok=this._atok={};
     if(fr.length<2){a.src=this.img(CHARS[k].img);b.remove();a.parentNode.classList.add('still');return}
     const F=60,T=5000;let f=0;
     const tick=()=>{if(this._atok!==tok||!a.isConnected)return;if(!document.hidden){const x=f/F*fr.length,i=Math.floor(x),t=x-i,ia=i%fr.length,ib=(i+1)%fr.length;
       if(a.dataset.i!=ia){a.src=fr[ia];a.dataset.i=ia}if(b.dataset.i!=ib){b.src=fr[ib];b.dataset.i=ib}b.style.opacity=(t*t*(3-2*t)).toFixed(3);f=(f+1)%F}setTimeout(tick,T/F)};tick()},
  demoHTML(){const O=[['A','♠'],['K','♥'],['Q','♦'],['J','♣'],['10','♠']];
     return `<div class="m-demo"><div class="dm-top"><b>プレイ見本</b><span class="dm-cap"></span></div><div class="dm-row">${O.map((c,i)=>`<div class="dm-c${/[♥♦]/.test(c[1])?' r':''}" data-i="${i}"><b>${c[0]}</b><i>${c[1]}</i><u>✓</u></div>`).join('')}</div>
<div class="dm-fin"><div class="dm-band" style="background-image:url(${this.img('ace_cut')||this.img('ch_ace')})"></div><div class="dm-t">ファイナル・ロイヤル!!</div><div class="dm-d">1,520</div></div></div>`},
  demo(p){const d=p.querySelector('.m-demo');if(!d)return;const tok=this._dtok={},cs=[...d.querySelectorAll('.dm-c')],cap=d.querySelector('.dm-cap');
     const w=ms=>new Promise(r=>setTimeout(r,ms)),alive=()=>this._dtok===tok&&d.isConnected;
     (async()=>{while(alive()){d.classList.remove('fin');cs.forEach(c=>c.classList.remove('got'));cap.textContent='戦闘ごとに「お題の札」が5枚';await w(1400);
       for(let i=0;i<5&&alive();i++){cap.textContent=`役に使うと集まる　${i+1} / 5`;cs[i].classList.add('got');await w(650)}
       if(!alive())return;cap.textContent='5枚そろった瞬間、必殺が自動で発動！';d.classList.add('fin');await w(2600)}})()},
'''
s=s[:a]+NEW+s[b:]
css=r'''
.m-bg[data-t=world]{filter:brightness(.9)}
.m-wbox{gap:min(3vw,34px);width:min(98vw,1100px);align-items:center}
.m-stage{position:relative;height:min(64vh,560px);aspect-ratio:.66;flex:none;display:flex;justify-content:center}
.m-spot{position:absolute;left:-30%;right:-30%;top:-8%;bottom:-4%;background:radial-gradient(ellipse 42% 50% at 50% 55%,rgba(8,3,14,.7),rgba(8,3,14,.35) 55%,transparent 75%);pointer-events:none}
.m-floor{position:absolute;bottom:-3%;left:4%;right:4%;height:13%;border-radius:50%;border:2px solid rgba(255,214,130,.55);background:radial-gradient(ellipse,color-mix(in srgb,var(--c) 55%,transparent),transparent 70%);box-shadow:0 0 24px color-mix(in srgb,var(--c) 60%,transparent),inset 0 0 18px rgba(255,220,150,.4);animation:mFloor 3s ease-in-out infinite}
@keyframes mFloor{50%{box-shadow:0 0 40px color-mix(in srgb,var(--c) 80%,transparent),inset 0 0 26px rgba(255,220,150,.6)}}
.m-anim{position:absolute;inset:0;filter:drop-shadow(0 0 1.5px rgba(255,245,220,.9)) drop-shadow(0 0 16px color-mix(in srgb,var(--c) 70%,transparent)) drop-shadow(0 10px 14px #000)}
.m-anim img{position:absolute;bottom:0;left:50%;translate:-50% 0;height:100%;width:auto;max-width:none}
.m-anim .b{opacity:0}.m-anim.still img{animation:mBreath 4s ease-in-out infinite;transform-origin:50% 100%}
#meta .m-wr{max-width:min(48vw,470px);border:30px solid transparent!important;border-image:url(${META.img('fr_panel')}) 26% fill / 30px stretch!important;background:none!important;box-shadow:0 0 40px rgba(0,0,0,.75)!important;border-radius:0!important;padding:4px 10px 4px!important;align-items:stretch;text-align:left;gap:0}
.m-wtag{display:flex;align-items:center;gap:10px;margin-bottom:2px}.m-wtag span{font:900 13px ${UIF};letter-spacing:.3em;color:#1a0a10;background:linear-gradient(#fff,var(--c));padding:3px 12px 3px 15px;border-radius:3px;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)}.m-wtag i{font-style:normal;font-size:13px;color:#e6d2a0;letter-spacing:.08em}
#m-world .m-name{font:900 clamp(38px,5.6vw,60px)/1.15 ${UIF};letter-spacing:.12em;margin:2px 0 0;background:linear-gradient(#fffbe8 10%,#ffd36a 45%,#b8761c 56%,#ffe7a0 80%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 #3a0a14) drop-shadow(0 0 1px #3a0a14) drop-shadow(0 0 12px color-mix(in srgb,var(--c) 70%,transparent))}
.m-catch{font:700 italic 15px ${UIF};color:var(--c);text-shadow:0 0 8px #000,0 1px 0 #000;margin:2px 0 8px;letter-spacing:.06em}
.m-who{font:600 13.5px/1.75 ${UIF};color:#efe3c6;text-shadow:0 1px 2px #000}
.m-sec{display:flex;align-items:center;gap:8px;margin:12px 0 6px;color:#ffd77a;font:900 13px ${UIF};letter-spacing:.3em}.m-sec::before,.m-sec::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,transparent,#d9a640,transparent)}.m-sec span::before,.m-sec span::after{content:'◆';font-size:8px;margin:0 6px;vertical-align:2px;color:var(--c)}
.m-suits{display:flex;flex-wrap:wrap;gap:5px}.m-suits em{font:700 12px ${UIF};font-style:normal;color:#f6ead0;padding:3px 9px;border-radius:12px;background:rgba(0,0,0,.35);border:1px solid rgba(217,166,64,.55)}
.m-abn{font:900 21px ${UIF};letter-spacing:.1em;color:#ffe08a;text-shadow:0 0 10px rgba(255,190,60,.6),0 2px 0 #000}
.m-abd{font:600 13px/1.7 ${UIF};color:#dcd0ea;text-shadow:0 1px 2px #000;margin-top:2px}
.m-wr .m-go{align-self:center;margin-top:12px}
.m-demo{position:relative;margin-top:10px;padding:8px 8px 10px;border-radius:10px;background:linear-gradient(rgba(0,0,0,.45),rgba(30,8,20,.55));border:1px solid rgba(217,166,64,.45);overflow:hidden}
.dm-top{display:flex;align-items:center;gap:8px;font-size:12px;margin-bottom:6px}.dm-top b{color:#1a0a10;background:#ffd77a;padding:1px 8px;border-radius:3px;font-weight:900}.dm-cap{color:#f3e3b0;font-weight:700}
.dm-row{display:flex;justify-content:center;gap:8px}
.dm-c{position:relative;width:46px;height:64px;border-radius:6px;background:linear-gradient(#fff,#e9e2d2);color:#111;display:flex;flex-direction:column;align-items:center;justify-content:center;filter:grayscale(1) brightness(.45);transition:filter .25s;box-shadow:0 2px 4px #000}
.dm-c.r{color:#d0102a}.dm-c b{position:absolute;top:2px;left:5px;font:900 13px Georgia,serif}.dm-c i{font-style:normal;font-size:28px}
.dm-c u{position:absolute;inset:auto -6px -6px auto;width:22px;height:22px;border-radius:50%;background:radial-gradient(#ffe9a0,#d08a10);color:#3a1a00;font:900 14px/22px sans-serif;text-align:center;text-decoration:none;opacity:0;transform:scale(2.4)}
.dm-c.got{filter:none;animation:dmGot .5s ease-out;box-shadow:0 0 14px #ffd040,0 2px 4px #000}.dm-c.got u{opacity:1;transform:none;transition:.3s cubic-bezier(.3,1.6,.5,1) .1s}
@keyframes dmGot{0%{transform:translateY(60px) rotate(-12deg) scale(.7);opacity:0}60%{transform:translateY(-6px) scale(1.12);opacity:1}100%{transform:none}}
.dm-fin{position:absolute;inset:0;pointer-events:none;opacity:0}
.m-demo.fin .dm-fin{opacity:1}.m-demo.fin{animation:dmShake .5s .25s}
.dm-band{position:absolute;left:-10%;right:-10%;top:12%;bottom:12%;background-size:cover;background-position:50% 30%;border-top:3px solid #ffd040;border-bottom:3px solid #ffd040;box-shadow:0 0 30px #f60;transform:translateX(-110%) skewY(-6deg)}
.m-demo.fin .dm-band{animation:dmBand 2.5s cubic-bezier(.2,.9,.3,1) forwards}
@keyframes dmBand{0%{transform:translateX(-110%) skewY(-6deg)}18%{transform:translateX(0) skewY(-6deg)}80%{transform:translateX(4%) skewY(-6deg);opacity:1}100%{transform:translateX(110%) skewY(-6deg);opacity:0}}
.dm-t{position:absolute;left:50%;top:44%;translate:-50% -50%;white-space:nowrap;font:900 24px ${UIF};color:#fff3c0;letter-spacing:.06em;text-shadow:0 0 10px #ff8000,0 2px 0 #600,0 0 2px #000;opacity:0}
.m-demo.fin .dm-t{animation:dmPop 2.4s .35s both}
.dm-d{position:absolute;right:10px;bottom:4px;font:italic 900 26px Georgia,serif;color:#ffe040;text-shadow:0 0 8px #f40,0 2px 0 #000;opacity:0}
.m-demo.fin .dm-d{animation:dmPop 2s .8s both}
@keyframes dmPop{0%{opacity:0;transform:scale(2.2)}14%{opacity:1;transform:scale(.95)}22%{transform:none}85%{opacity:1}100%{opacity:0}}
@keyframes dmShake{20%{transform:translate(-4px,2px)}40%{transform:translate(4px,-2px)}60%{transform:translate(-2px,1px)}}
@media (max-aspect-ratio:1/1){.m-wbox{flex-direction:row}.m-stage{height:min(52vh,470px)}#meta .m-wr{max-width:min(54vw,450px);align-items:stretch;text-align:left}}
@media (max-width:620px){.m-wbox{flex-direction:column}.m-stage{height:34vh}#meta .m-wr{max-width:94vw}}
'''
END="`;document.head.appendChild(st)};"
assert s.count(END)==1
s=s.replace(END,css+END)
open(p,'w',encoding='utf8').write(s);print('ok')
