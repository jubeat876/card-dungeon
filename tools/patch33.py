# home: top options (quest/ranking/fund/event/menu), stamina, frames, motion (2026-12-09)
import sys
P=sys.argv[1];s=open(P,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: raise SystemExit(f'count {c} != {n}: {a[:80]}')
    s=s.replace(a,b)
# ---------- hooks into the run
rep("async function nextBattle(){const f=S.floor,","async function nextBattle(){META.reach(S.floor+1);const f=S.floor,")
rep("async function win(){S.busy=true;","async function win(){META.q('kill',(S.foes||[1]).length);S.busy=true;")
# ---------- top bar + side buttons
rep('<div id="m-top"><span class="m-cr"><img src="${this.img(\'cr_1\')}"><b></b></span><button class="m-gift"><img src="${this.img(\'ic_gift\')}"></button></div>',
 '''<div id="m-fx"></div>
<div id="m-top"><span class="m-pill m-st"><img src="${this.img('ic_stam')}"><b></b><small></small></span><span class="m-pill m-cr"><img src="${this.img('cr_1')}"><b></b></span><button class="m-gift m-rb"><img src="${this.img('ic_gift')}"></button><button class="m-menu m-rb"><img src="${this.img('ic_menu')}"></button></div>
<div class="m-side l">${[['quest','ic_quest','クエスト'],['rank','ic_rank','ランキング'],['fund','ic_fund','ファンド']].map(([k,i,t])=>`<button class="m-sb" data-p="${k}"><span class="m-med"><img src="${this.img(i)}"></span><span class="m-lb">${t}</span><i class="m-dot"></i></button>`).join('')}</div>
<div class="m-side r"><button class="m-ev" data-p="event"><img class="m-evbg" src="${this.img('ev_banner')}"><span class="m-med s"><img src="${this.img('ic_event')}"></span><b>${new Date().getMonth()+1}月イベント</b><span>冬の札まつり</span></button></div>''')
rep("m.querySelector('.m-gift').onclick=()=>{this.sfx();this.loginPop(false)};",
    "m.querySelector('.m-gift').onclick=()=>{this.sfx();this.loginPop(false)};m.querySelector('.m-menu').onclick=()=>{this.sfx();this.p_menu()};m.querySelector('.m-st').onclick=()=>{this.sfx();this.stPop()};\n    m.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{this.sfx();this['p_'+b.dataset.p]()});this.fx();setInterval(()=>this.top(),1000);")
rep("top(){const b=document.querySelector('#m-top .m-cr b');if(b)b.textContent=this.cr().toLocaleString()},",
    """top(){const b=document.querySelector('#m-top .m-cr b');if(b)b.textContent=this.cr().toLocaleString();const st=this.stam(),e=document.querySelector('#m-top .m-st');if(e){e.querySelector('b').textContent=st.v+'/'+this.STMAX;const r=st.v>=this.STMAX?'':(()=>{const ms=this.STMS-(Date.now()-st.t),m=Math.floor(ms/60000),sec=Math.floor(ms/1000)%60;return m+':'+String(sec).padStart(2,'0')})();e.querySelector('small').textContent=r}
     document.querySelectorAll('#meta .m-sb[data-p=quest] .m-dot').forEach(d=>d.style.display=this.qReady()?'':'none')},
   /* ---- stamina: 冒険1回=1、30分で1回復、最大5。0のときクリスタル30で全回復 */
   STMAX:5,STMS:30*60*1000,STCR:30,
   stam(){let o;try{o=JSON.parse(LS.get('k52_st')||'null')}catch(e){}if(!o)o={v:this.STMAX,t:Date.now()};if(o.v>=this.STMAX){o.t=Date.now()}else{const n=Math.floor((Date.now()-o.t)/this.STMS);if(n>0){o.v=Math.min(this.STMAX,o.v+n);o.t+=n*this.STMS;if(o.v>=this.STMAX)o.t=Date.now()}}LS.set('k52_st',JSON.stringify(o));return o},
   stSet(v){const o=this.stam();if(o.v>=this.STMAX&&v<this.STMAX)o.t=Date.now();o.v=v;LS.set('k52_st',JSON.stringify(o));this.top()},
   stPop(need){const st=this.stam();const short=this.cr()<this.STCR,full=st.v>=this.STMAX;
     return this.pop(`<div class="m-t">スタミナ</div><img class="m-big" src="${this.img('ic_stam')}"><div class="m-p">${st.v} / ${this.STMAX}</div><div class="m-note2">冒険に出るたびに1つかう。30分で1回復。</div>${full?'':`<button class="m-buy"${short?' disabled':''} data-a="heal"><img src="${this.img('cr_1')}">${this.STCR}で全回復</button>`}`,
       d=>{const b=d.querySelector('[data-a=heal]');if(b)b.onclick=()=>{if(short)return;this.addCr(-this.STCR);this.stSet(this.STMAX);this.sfx();d.remove()}})},
   /* ---- shared framed popup */
   pop(html,bind){const d=document.createElement('div');d.className='m-modal';d.innerHTML=`<div class="m-box fr"><button class="m-x">×</button>${html}</div>`;this.el().appendChild(d);d.onclick=e=>{if(e.target===d)d.remove()};d.querySelector('.m-x').onclick=()=>{this.sfx();d.remove()};if(bind)bind(d);return d},
   /* ---- daily quests */
   QUESTS:[{id:'login',n:'ログインする',k:'login',goal:1,cr:10},{id:'adv',n:'冒険に出る',k:'adv',goal:1,cr:20},{id:'kill',n:'敵を5体たおす',k:'kill',goal:5,cr:20},{id:'floor',n:'3階層まで進む',k:'floor',goal:3,cr:30}],
   qGet(){let o;try{o=JSON.parse(LS.get('k52_q')||'null')}catch(e){}if(!o||o.d!==this.today())o={d:this.today(),login:1,adv:0,kill:0,floor:0,got:[]};return o},
   q(k,n,max){const o=this.qGet();o[k]=max?Math.max(o[k]||0,n):(o[k]||0)+n;LS.set('k52_q',JSON.stringify(o));if(k==='adv'){const e=this.evGet();e.adv=(e.adv||0)+n;LS.set('k52_ev',JSON.stringify(e))}},
   qReady(){const o=this.qGet();return this.QUESTS.some(x=>(o[x.k]||0)>=x.goal&&!o.got.includes(x.id))},
   reach(f){const b=+(LS.get('k52_best')||0);if(f>b)LS.set('k52_best',String(f));this.q('floor',f,true)},
   p_quest(){const o=this.qGet();this.pop(`<div class="m-t">デイリークエスト</div><div class="m-list">${this.QUESTS.map(x=>{const v=Math.min(x.goal,o[x.k]||0),done=v>=x.goal,got=o.got.includes(x.id);return `<div class="m-row2${got?' off':''}"><div class="m-qn">${x.n}<div class="m-qb"><i style="width:${v/x.goal*100}%"></i></div><small>${v}/${x.goal}</small></div><button class="m-buy s" data-q="${x.id}"${done&&!got?'':' disabled'}><img src="${this.img('cr_1')}">${x.cr}${got?' ✓':''}</button></div>`}).join('')}</div><div class="m-note2">毎日0時にリセット</div>`,
     d=>d.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const o=this.qGet(),x=this.QUESTS.find(q=>q.id===b.dataset.q);if(o.got.includes(x.id)||(o[x.k]||0)<x.goal)return;o.got.push(x.id);LS.set('k52_q',JSON.stringify(o));this.addCr(x.cr);this.sfx();d.remove();this.p_quest();this.top()}))},
   /* ---- ranking (online is not built yet: shows own records) */
   p_rank(){const best=+(LS.get('k52_best')||0),dl=+(LS.get('k52_dlv')||1),ach=(()=>{try{return achv().all}catch(e){return 0}})();
     this.pop(`<div class="m-t">ランキング</div><img class="m-big s" src="${this.img('ic_rank')}"><div class="m-list"><div class="m-row2"><div class="m-qn">最深到達</div><b class="m-v">${best?`第${best}階層`:'―'}</b></div><div class="m-row2"><div class="m-qn">解放レベル</div><b class="m-v">Lv${dl}</b></div><div class="m-row2"><div class="m-qn">ゲーム達成率</div><b class="m-v">${ach}%</b></div></div><div class="m-note2">みんなとのランキングは準備中</div>`)},
   /* ---- growth fund: buy once, rewards by deepest floor */
   FUND:{yen:980,steps:[[3,100],[6,200],[10,300],[15,500]]},
   p_fund(){const own=LS.get('k52_fund')==='1',best=+(LS.get('k52_best')||0);let got=[];try{got=JSON.parse(LS.get('k52_fundgot')||'[]')}catch(e){}
     this.pop(`<div class="m-t">育成ファンド</div><div class="m-note2">購入すると、深く潜るほどクリスタルがもらえる</div><div class="m-list">${this.FUND.steps.map(([f,c])=>{const ok=own&&best>=f&&!got.includes(f);return `<div class="m-row2${got.includes(f)?' off':''}"><div class="m-qn">第${f}階層に到達</div><button class="m-buy s" data-f="${f}"${ok?'':' disabled'}><img src="${this.img('cr_1')}">${c}${got.includes(f)?' ✓':''}</button></div>`}).join('')}</div>${own?'':`<button class="m-buy" data-a="buy">¥${this.FUND.yen.toLocaleString()} で購入</button><div class="m-note">テスト中：実際の支払いはありません</div>`}`,
     d=>{const b=d.querySelector('[data-a=buy]');if(b)b.onclick=()=>{LS.set('k52_fund','1');this.sfx();d.remove();this.p_fund()};
       d.querySelectorAll('[data-f]').forEach(x=>x.onclick=()=>{const f=+x.dataset.f,c=this.FUND.steps.find(s=>s[0]===f)[1];let g=[];try{g=JSON.parse(LS.get('k52_fundgot')||'[]')}catch(e){}if(g.includes(f))return;g.push(f);LS.set('k52_fundgot',JSON.stringify(g));this.addCr(c);this.sfx();d.remove();this.p_fund();this.top()})})},
   /* ---- monthly event (December: 冬の札まつり) */
   evGet(){let o;try{o=JSON.parse(LS.get('k52_ev')||'null')}catch(e){}const id=new Date().getFullYear()+'-'+(new Date().getMonth()+1);if(!o||o.id!==id)o={id,adv:0,got:0};return o},
   isDec(){return new Date().getMonth()===11},
   p_event(){const e=this.evGet(),dec=this.isDec(),v=Math.min(5,e.adv||0);
     this.pop(`<img class="m-evbig" src="${this.img('ev_banner')}"><div class="m-t">${dec?'冬の札まつり':(new Date().getMonth()+1)+'月イベント'}</div>${dec?`<div class="m-note2">12月1日〜12月31日</div><div class="m-list"><div class="m-row2"><div class="m-qn">期間中、ログインボーナスが2倍</div><b class="m-v">開催中</b></div><div class="m-row2${e.got?' off':''}"><div class="m-qn">12月に冒険を5回<div class="m-qb"><i style="width:${v/5*100}%"></i></div><small>${v}/5</small></div><button class="m-buy s" data-a="ev"${v>=5&&!e.got?'':' disabled'}><img src="${this.img('cr_1')}">100${e.got?' ✓':''}</button></div></div>`:'<div class="m-note2">準備中</div>'}`,
     d=>{const b=d.querySelector('[data-a=ev]');if(b)b.onclick=()=>{const e=this.evGet();if(e.got||(e.adv||0)<5)return;e.got=1;LS.set('k52_ev',JSON.stringify(e));this.addCr(100);this.sfx();d.remove();this.p_event();this.top()}})},
   /* ---- menu */
   p_menu(){this.pop(`<div class="m-t">メニュー</div><div class="m-mlist"><button class="m-mi" data-a="snd">サウンド：${typeof muted!=='undefined'&&muted?'OFF':'ON'}</button><button class="m-mi" data-a="how">あそびかた</button><button class="m-mi" data-a="title">タイトルへ</button></div><div class="m-note2">五界の札使い　ver.2026.12</div>`,
     d=>{d.querySelector('[data-a=snd]').onclick=()=>{try{$('muteBtn').click()}catch(e){}d.remove();this.p_menu()};
       d.querySelector('[data-a=how]').onclick=()=>{this.sfx();d.remove();this.pop(`<div class="m-t">あそびかた</div><div class="m-how">手札から札をえらんで役をつくり、敵を攻撃。\\n強い役ほど大ダメージ。\\n全十五階層の迷宮の奥をめざそう。</div>`)};
       d.querySelector('[data-a=title]').onclick=()=>{this.sfx();d.remove();this.title()}})},
   /* ---- home motion: falling snow / sparkles / drifting cards (ChatGPT sprites) */
   fx(){const f=this.el().querySelector('#m-fx');if(!f||f.childElementCount)return;const R=(a,b)=>a+Math.random()*(b-a);
     const add=(k,n,cls,sz)=>{for(let i=0;i<n;i++){const im=document.createElement('img');im.src=this.img(k);im.className=cls;im.style.cssText=`left:${R(-5,100)}%;width:${R(sz[0],sz[1])}px;animation-duration:${R(sz[2],sz[3])}s;animation-delay:${-R(0,sz[3])}s;--dx:${R(-60,60)}px`;f.appendChild(im)}};
     if(this.img('fx_snow'))add('fx_snow',this.isDec()?22:0,'fx-snow',[10,26,9,16]);if(this.img('fx_spark'))add('fx_spark',14,'fx-spark',[14,34,3,6]);if(this.img('fx_card'))add('fx_card',5,'fx-card',[34,60,14,24]);if(this.img('fx_orb'))add('fx_orb',8,'fx-orb',[20,46,8,14])},""")
rep("go(t){this.tab=t;const m=this.el();","go(t){this.tab=t;const m=this.el();m.dataset.tab=t;")
# stamina check on start
rep("p.querySelector('.m-go').onclick=()=>{if(st==='busy')return;this.sfx();this.hide();if(st==='go'){this.inRun=true;this.pickK=k;newRun()}}},",
    "p.querySelector('.m-go').onclick=()=>{if(st==='busy')return;this.sfx();if(st==='go'){const sm=this.stam();if(sm.v<1){this.stPop();return}this.stSet(sm.v-1);this.q('adv',1);this.hide();this.inRun=true;this.pickK=k;newRun()}else this.hide()}},")
rep("<div class=\"m-wr\"><div class=\"m-wt\">${C.t}</div>","<div class=\"m-wr\"><div class=\"m-wt\">${C.t}</div>")
# December login bonus x2
rep("this.addCr(this.LOGIN[n-1]);return this.loginPop(true)}","this.addCr(this.LOGIN[n-1]*(this.isDec()?2:1));return this.loginPop(true)}")
rep("<b>×${v}</b>","<b>×${this.isDec()?v*2:v}</b>")
# world page shows stamina cost
rep("${st==='go'?'冒険へ':st==='cont'?'つづきから':'冒険中'}</button>","${st==='go'?`冒険へ <small class=\"m-cost\"><img src=\"${this.img('ic_stam')}\">1</small>`:st==='cont'?'つづきから':'冒険中'}</button>")
# ---------- CSS
rep("#homeBtn{margin-left:6px}",r"""#homeBtn{margin-left:6px}
#m-top{justify-content:space-between!important;padding:0 12px;gap:8px!important}
.m-pill{display:flex;align-items:center;gap:6px;height:44px;padding:0 18px 0 8px;background:url(${META.img('fr_pill')}) center/100% 100% no-repeat,linear-gradient(rgba(12,8,20,.85),rgba(12,8,20,.85)) padding-box;border:0!important;border-radius:22px;cursor:pointer}
.m-pill img{height:34px}.m-pill b{font-size:19px;color:#fff;min-width:44px;text-align:right}.m-pill small{font-size:11px;color:#ffe08a;min-width:30px}
#m-top .m-cr{margin-left:auto}
.m-rb img{height:44px;filter:drop-shadow(0 2px 6px #000)}#meta .m-rb:hover{transform:scale(1.08)}
.m-side{position:absolute;top:66px;z-index:2;display:flex;flex-direction:column;gap:10px}
.m-side.l{left:10px}.m-side.r{right:10px}
#meta:not([data-tab=home]) .m-side,#meta.title .m-side,#meta.title #m-fx{display:none}
#meta .m-sb{position:relative;display:flex!important;flex-direction:column;align-items:center;width:78px}
.m-med{display:flex;align-items:center;justify-content:center;width:68px;height:68px;background:url(${META.img('fr_med')}) center/contain no-repeat;filter:drop-shadow(0 3px 6px #000);transition:.2s;animation:mShine 4s ease-in-out infinite}
.m-med img{width:62%;height:62%;object-fit:contain;animation:mBob 3s ease-in-out infinite}
.m-med.s{width:54px;height:54px}
.m-sb:nth-child(2) .m-med,.m-sb:nth-child(2) .m-med img{animation-delay:-1s}.m-sb:nth-child(3) .m-med,.m-sb:nth-child(3) .m-med img{animation-delay:-2s}
#meta .m-sb:hover .m-med{transform:scale(1.1)}
.m-lb{font-weight:900;font-size:12px;color:#fff;text-shadow:0 1px 0 #000,0 0 6px #000;margin-top:-4px;padding:1px 8px;border-radius:9px;background:rgba(14,9,24,.85);border:1px solid #c9a24a}
.m-dot{position:absolute;top:2px;right:8px;width:14px;height:14px;border-radius:50%;background:#ff3050;border:2px solid #fff;animation:mBlink 1.2s infinite}
#meta .m-ev{position:relative;display:flex!important;flex-direction:column;align-items:center;justify-content:flex-end;width:150px;height:96px;padding:0 0 6px!important;border:2px solid #e8c66a!important;border-radius:12px!important;overflow:hidden;box-shadow:0 0 16px rgba(232,198,106,.5),0 4px 10px #000!important;animation:mPulse 3s ease-in-out infinite}
.m-evbg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:mPan 12s ease-in-out infinite alternate}
@keyframes mPan{to{transform:scale(1.15) translateX(-6%)}}
.m-ev .m-med{position:absolute;top:2px;left:2px}
.m-ev b,.m-ev span{position:relative;font-weight:900;color:#fff;text-shadow:0 1px 0 #000,0 0 6px #000}.m-ev b{font-size:15px;color:#ffe08a}.m-ev span{font-size:11px}
@keyframes mShine{50%{filter:drop-shadow(0 3px 6px #000) drop-shadow(0 0 10px rgba(255,220,120,.7))}}
@keyframes mBob{50%{transform:translateY(-3px) scale(1.04)}}
/* framed popups */
.m-box.fr{border:30px solid transparent!important;border-image:url(${META.img('fr_panel')}) 26% fill / 30px stretch!important;background:none!important;box-shadow:0 0 40px rgba(0,0,0,.8)!important;border-radius:0!important;padding:8px 10px 6px!important;min-width:300px}
#meta .m-box.fr .m-x{top:-22px;right:-18px;width:32px;height:32px;border-radius:50%!important;background:#2a1838!important;border:2px solid #c9a24a!important;display:flex!important;align-items:center;justify-content:center}
.m-list{display:flex;flex-direction:column;gap:8px;margin:8px 0;min-width:min(78vw,340px)}
.m-row2{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(201,162,74,.5);text-align:left}
.m-row2.off{opacity:.5}
.m-qn{flex:1;font-weight:900;font-size:14px}.m-qn small{font-size:11px;color:#bfb3d0}
.m-qb{height:6px;border-radius:3px;background:#2a1c42;margin:4px 0 2px;overflow:hidden}.m-qb i{display:block;height:100%;background:linear-gradient(90deg,#c48a1c,#ffe08a)}
#meta .m-buy.s{font-size:14px!important;padding:6px 14px!important;display:flex!important;align-items:center;gap:3px}
#meta .m-buy img,.m-cost img{height:18px;vertical-align:middle}
.m-cost{font-size:14px;margin-left:6px;opacity:.85}
.m-v{font-size:16px;color:#ffe040}
.m-note2{font-size:12px;color:#cfc4e0;margin:4px 0}
.m-big.s{height:90px}
.m-evbig{width:min(80vw,380px);border-radius:10px;border:2px solid #c9a24a;display:block;margin:0 auto 6px}
.m-mlist{display:flex;flex-direction:column;gap:8px;margin:10px 0}
#meta .m-mi{padding:10px 40px!important;border-radius:10px!important;background:linear-gradient(#3a2858,#1e1430)!important;border:1px solid #c9a24a!important;font:900 16px ${UIF}!important;color:#f3e3b0;text-align:center}
#meta .m-mi:hover{filter:brightness(1.25)!important}
.m-how{white-space:pre-line;font-size:14px;line-height:1.8;margin:8px 0}
/* home motion */
#m-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
#m-fx img{position:absolute;top:-10%;animation-timing-function:linear;animation-iteration-count:infinite;mix-blend-mode:screen}
.fx-snow{animation-name:fxFall;opacity:.9}
@keyframes fxFall{to{transform:translate(var(--dx),115vh) rotate(360deg)}}
.fx-spark{top:auto!important;animation-name:fxTwk!important;animation-timing-function:ease-in-out!important}
.fx-spark:nth-child(odd){top:20%!important}.fx-spark:nth-child(3n){top:45%!important}.fx-spark:nth-child(4n){top:65%!important}.fx-spark:nth-child(5n){top:8%!important}
@keyframes fxTwk{0%,100%{opacity:0;transform:scale(.3) rotate(0)}50%{opacity:1;transform:scale(1) rotate(90deg)}}
.fx-card{top:auto!important;bottom:-15%;animation-name:fxRise;opacity:.55}
@keyframes fxRise{to{transform:translate(var(--dx),-125vh) rotate(200deg)}}
.fx-orb{top:auto!important;bottom:-8%;animation-name:fxRise;animation-timing-function:ease-in-out!important}
.m-ch:not(.lock)>img:first-child{animation:mBreath 3.2s ease-in-out infinite}
.m-ch:nth-child(2)>img:first-child{animation-delay:-.7s}.m-ch:nth-child(3)>img:first-child{animation-delay:-1.4s}.m-ch:nth-child(4)>img:first-child{animation-delay:-2.1s}.m-ch:nth-child(5)>img:first-child{animation-delay:-2.8s}
#meta .m-page{z-index:2}""")
open(P,'w',encoding='utf-8').write(s);print('ok')
