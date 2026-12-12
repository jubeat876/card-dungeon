/* meta/ux.js ― 五界の札使い 2026-12-11「押したときの気持ちよさ」
   ・画面の切りかえ：押したところに向かってズームインして消え、次の画面が押したところから開く
   ・ポップアップ・物語パネル：押したボタンの位置から ふわっと開く
   ・冒険に出るとき：押したボタンに吸いこまれるように暗転
   ・タップ演出：いま選んでいるキャラごとにちがう（エース=トランプのマーク／ハク=牌／ステラ=星／クロマ=絵の具／ツキ=桜と月）
   ・タイトル：ゲームで使う5人の絵（mo_*_idle）を並べる（前のタイトル絵の5人は別人だったため）
   光・粒・形の演出だけをコードで作る。キャラの絵は ChatGPT 画像のまま。最後に読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined')return;
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=IMG(k);if(s)return s}return ''};
/* パソコンの「アニメーションを減らす」設定でも、切りかえ演出は出す（この演出がゲームの手ざわりそのもののため）。
   タップ演出だけは、ゲーム内の「演出」設定（GFX.on）がオフなら出さない。 */
const reduce=()=>false;
const fxOn=()=>{try{return !window.GFX||GFX.on()}catch(e){return true}};

const UX={tap:null,busy:0,next:null,
  recent(ms){return !!(this.tap&&performance.now()-this.tap.t<(ms||700))},
  /* 押したところに光の輪 */
  flash(x,y,big){if(!fxOn())return;const d=document.createElement('div');d.className='ux-flash';d.style.left=x+'px';d.style.top=y+'px';layer().appendChild(d);
    d.animate([{transform:'translate(-50%,-50%) scale(.1)',opacity:.95},{transform:`translate(-50%,-50%) scale(${big?9:5})`,opacity:0}],{duration:big?520:420,easing:'cubic-bezier(.2,.7,.3,1)'}).onfinish=()=>d.remove()},
  org(el,p){const r=el.getBoundingClientRect();if(!p||!r.width)return '50% 50%';return `${Math.round(p.x-r.left)}px ${Math.round(p.y-r.top)}px`},
  out(el,p,cb){let done=false;const fin=()=>{if(done)return;done=true;try{a.cancel()}catch(e){}el.style.transformOrigin='';cb()};el.style.transformOrigin=this.org(el,p);
    const a=el.animate([{transform:'none',opacity:1,filter:'none'},{transform:'scale(1.28)',opacity:0,filter:'blur(4px) brightness(1.5)'}],{duration:190,easing:'cubic-bezier(.55,0,.85,.4)',fill:'forwards'});
    a.onfinish=fin;setTimeout(fin,380)},
  in(el,p){el.style.transformOrigin=this.org(el,p);
    const k=p?[{transform:'scale(.76)',opacity:0,filter:'blur(3px)'},{transform:'none',opacity:1,filter:'none'}]:[{transform:'translateY(14px) scale(.97)',opacity:0},{transform:'none',opacity:1}];
    el.animate(k,{duration:p?320:360,easing:'cubic-bezier(.2,.9,.3,1.12)'}).onfinish=()=>{el.style.transformOrigin=''}},
  /* ポップアップの箱を、押した位置から開く */
  popFrom(box){if(!box||reduce())return;const p=this.recent(900)?this.tap:null,r=box.getBoundingClientRect();
    const dx=p?p.x-(r.left+r.width/2):0,dy=p?p.y-(r.top+r.height/2):24;
    box.animate([{transform:`translate(${dx}px,${dy}px) scale(${p?.12:.9})`,opacity:0},{offset:.7,transform:'translate(0,0) scale(1.03)',opacity:1},{transform:'none',opacity:1}],{duration:p?360:300,easing:'cubic-bezier(.2,.8,.3,1)'})}
};
window.UX=UX;
function layer(){let l=document.getElementById('uxTap');if(!l){l=document.createElement('div');l.id='uxTap';document.body.appendChild(l)}return l}

/* =================================================================== 画面の切りかえ */
document.querySelectorAll('#meta .m-page').forEach(p=>p.style.animation='none');
{const _go=META.go;META.go=function(t){const m=this.el(),cur=m.querySelector('.m-page.on'),args=arguments;
  m.querySelectorAll('.m-page').forEach(p=>p.style.animation='none');
  if(cur&&cur.id==='m-'+t)return _go.apply(this,args);/* 同じ画面の描きなおし */
  if(UX.busy){UX.next=args;return}
  const p=UX.recent()?UX.tap:null;
  const enter=a=>{_go.apply(this,a);const nw=m.querySelector('.m-page.on');if(nw&&!reduce()&&m.style.display!=='none')UX.in(nw,p)};
  if(!cur||m.classList.contains('title')||m.style.display==='none'||reduce())return enter(args);
  UX.busy=1;if(p)UX.flash(p.x,p.y);
  UX.out(cur,p,()=>{UX.busy=0;const a=UX.next||args;UX.next=null;enter(a)})}}
/* タイトルをタッチ：押したところから光が広がり、タイトルが吸いこまれる */
{const t=document.getElementById('m-title');if(t)t.addEventListener('click',()=>{const p=UX.tap,m=META.el();if(!p)return;UX.flash(p.x,p.y,1);
  const g=document.createElement('div');g.className='ux-tl ux-ghost';const src=t.querySelector('.ux-tl');if(src)g.innerHTML=src.innerHTML;m.appendChild(g);
  g.style.transformOrigin=`${p.x}px ${p.y}px`;g.animate([{transform:'none',opacity:1,filter:'none'},{transform:'scale(1.8)',opacity:0,filter:'blur(5px) brightness(1.8)'}],{duration:480,easing:'cubic-bezier(.5,0,.8,.5)',fill:'forwards'}).onfinish=()=>g.remove();setTimeout(()=>g.remove(),900)},true)}
/* ポップアップ（META.pop・購入確認・ログインボーナス など .m-modal） */
new MutationObserver(ms=>ms.forEach(x=>x.addedNodes.forEach(n=>{if(n.nodeType===1&&n.classList.contains('m-modal')){const b=n.querySelector('.m-box');if(b)UX.popFrom(b)}}))).observe(META.el(),{childList:true});
/* 冒険へ出る：押したボタンに吸いこまれる */
{const _h=META.hide;META.hide=function(){const m=document.getElementById('meta'),args=arguments;
  if(!m||m.style.display==='none'||!UX.recent(900)||reduce())return _h.apply(this,args);
  const p=UX.tap;UX.flash(p.x,p.y,1);m.style.transformOrigin=`${p.x}px ${p.y}px`;m.style.pointerEvents='none';
  const a=m.animate([{transform:'none',opacity:1,filter:'none'},{transform:'scale(2.4)',opacity:0,filter:'blur(6px) brightness(1.7)'}],{duration:460,easing:'cubic-bezier(.6,0,.9,.55)',fill:'forwards'});
  let done=false;const fin=()=>{if(done)return;done=true;_h.apply(this,args);try{a.cancel()}catch(e){}m.style.transformOrigin='';m.style.pointerEvents=''};a.onfinish=fin;setTimeout(fin,700)}}
/* 冒険から帰る：ホームがふわっと戻る */
{const _s=META.show;META.show=function(){const m=document.getElementById('meta'),was=!m||m.style.display==='none';const r=_s.apply(this,arguments);
  const mm=document.getElementById('meta');if(was&&mm&&!reduce())mm.animate([{transform:'scale(1.12)',opacity:0,filter:'blur(4px)'},{transform:'none',opacity:1,filter:'none'}],{duration:420,easing:'cubic-bezier(.2,.8,.3,1)'});return r}}
/* 戦闘中の物語・えらぶ画面のパネル（popIn）も、押した位置から */
if(typeof window.popIn==='function'){const _pi=window.popIn;window.popIn=function(p){_pi(p);if(!UX.recent(700)||reduce()||!p)return;
  const g=document.getElementById('game'),z=parseFloat(g&&g.style.zoom)||1,r=p.getBoundingClientRect(),t=UX.tap;
  p.classList.remove('pop');p.style.transformOrigin=`${Math.round((t.x-r.left)/z)}px ${Math.round((t.y-r.top)/z)}px`;
  p.animate([{transform:'scale(.55)',opacity:0,filter:'blur(5px)'},{transform:'none',opacity:1,filter:'none'}],{duration:380,easing:'cubic-bezier(.2,.85,.3,1.08)'}).onfinish=()=>{p.style.transformOrigin=''}}}

/* =================================================================== キャラごとのタップ演出 */
const TAP={
  ck(){try{if(META.inRun||(window.S&&S.mode))return SYSK}catch(e){}try{const k=META.homeK||LS.get('k52_fk')||SYSK;return CHARS[k]?k:'trump'}catch(e){return 'trump'}},
  el(txt,css){const d=document.createElement('div');d.className='ux-p';if(txt)d.textContent=txt;Object.assign(d.style,css);layer().appendChild(d);return d},
  go(d,x,y,dx,dy,o){o=o||{};const r0=o.r0||0,r1=o.r1||0,s0=o.s0==null?.3:o.s0,s1=o.s1==null?1:o.s1;
    d.style.left=x+'px';d.style.top=y+'px';
    const k=o.k||[{transform:`translate(-50%,-50%) scale(${s0}) rotate(${r0}deg)`,opacity:1},{offset:.55,opacity:1},{transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(${s1}) rotate(${r1}deg)`,opacity:0}];
    d.animate(k,{duration:o.dur||620,delay:o.delay||0,easing:o.ease||'cubic-bezier(.15,.8,.3,1)',fill:'backwards'}).onfinish=()=>d.remove()},
  ring(x,y,col,size,dur,w){const d=this.el('',{width:size+'px',height:size+'px',border:`${w||3}px solid ${col}`,borderRadius:'50%',boxShadow:`0 0 12px ${col},inset 0 0 8px ${col}`});
    this.go(d,x,y,0,0,{s0:.15,s1:1,dur:dur||520,ease:'cubic-bezier(.2,.7,.3,1)'})},
  rad(i,n,j){return(-Math.PI/2)+i*2*Math.PI/n+(Math.random()-.5)*(j||.5)},
  /* エース：トランプの4マークが飛び散る */
  trump(x,y){this.ring(x,y,'#ffd86a',86);['♠','♥','♦','♣'].forEach((s,i)=>{const a=this.rad(i,4,.6)+Math.PI/4,r=44+Math.random()*18,red=i===1||i===2;
      const d=this.el(s,{color:red?'#ff3a55':'#fff',font:'900 26px "Times New Roman",serif',textShadow:`0 0 8px ${red?'#ff8090':'#ffd86a'},0 2px 0 #000`});this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r,{r1:(Math.random()-.5)*120})});
    for(let i=0;i<5;i++){const a=Math.random()*6.28,r=20+Math.random()*30,d=this.el('',{width:'5px',height:'5px',borderRadius:'50%',background:'#fff6c0',boxShadow:'0 0 6px #ffd86a'});this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r,{dur:420,s1:.2})}},
  /* ハク：小さな麻雀牌がくるくる跳ねる */
  mahjong(x,y){this.ring(x,y,'#ff9a50',80);const M=[['中','#e02a2a'],['發','#1a9a4a'],['萬','#b01a1a'],['●','#2a6ad8'],['白','#7aa0ff']];
    for(let i=0;i<5;i++){const[t,c]=M[i],a=-Math.PI/2+(i-2)*.55+(Math.random()-.5)*.3,r=50+Math.random()*16;
      const d=this.el(t,{width:'17px',height:'22px',lineHeight:'21px',textAlign:'center',font:'900 13px "Yu Mincho",serif',color:c,background:'linear-gradient(#fffdf4,#efe8d4)',borderRadius:'4px',boxShadow:'0 3px 0 #1a7a4a,0 0 0 1px #c8bfa8,0 3px 8px rgba(0,0,0,.5)'});
      this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r+10,{r0:(Math.random()-.5)*40,r1:(Math.random()<.5?-1:1)*(200+Math.random()*160),s0:.5,s1:.9,dur:700,ease:'cubic-bezier(.2,.6,.4,1)'})}},
  /* ステラ：星がきらめき、三日月がふっと浮かぶ */
  tarot(x,y){this.ring(x,y,'#c8a0ff',90,560,2);const m=this.el('☾',{color:'#ffe7a0',font:'900 30px serif',textShadow:'0 0 12px #b89cff,0 0 4px #fff'});this.go(m,x,y,0,-18,{s0:.4,s1:1.1,dur:640});
    for(let i=0;i<7;i++){const a=this.rad(i,7,.7),r=34+Math.random()*30,big=i%2===0;
      const d=this.el('✦',{color:big?'#fff3b0':'#d8b8ff',font:`900 ${big?18:12}px serif`,textShadow:'0 0 8px #b89cff,0 0 3px #fff'});
      this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r,{k:[{transform:'translate(-50%,-50%) scale(0) rotate(0)',opacity:0},{offset:.25,transform:`translate(calc(-50% + ${Math.cos(a)*r*.6}px),calc(-50% + ${Math.sin(a)*r*.6}px)) scale(1.4) rotate(45deg)`,opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*r}px),calc(-50% + ${Math.sin(a)*r}px)) scale(0) rotate(90deg)`,opacity:0}],dur:700,delay:i*25})}},
  /* クロマ：4色の絵の具がはじける */
  colors(x,y){this.ring(x,y,'#ffffff',76,460,2);const C=['#2a9bff','#ff3b3b','#ffd21a','#2ec85a'];
    for(let i=0;i<8;i++){const c=C[i%4],a=this.rad(i,8,.4),r=36+Math.random()*26,s=8+Math.random()*9;
      const d=this.el('',{width:s+'px',height:s+'px',borderRadius:'50%',background:`radial-gradient(circle at 35% 30%,#fff 0 18%,${c} 30%)`,boxShadow:`0 0 8px ${c}`});
      this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r,{k:[{transform:'translate(-50%,-50%) scale(.3,.3)',opacity:1},{offset:.5,transform:`translate(calc(-50% + ${Math.cos(a)*r*.8}px),calc(-50% + ${Math.sin(a)*r*.8}px)) scale(1.5,.8) rotate(${a*57}deg)`,opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*r}px),calc(-50% + ${Math.sin(a)*r+8}px)) scale(1.1,1.1)`,opacity:0}],dur:620})}},
  /* ツキ：桜の花びらが舞い、月の光がにじむ */
  hana(x,y){const g=this.el('',{width:'64px',height:'64px',borderRadius:'50%',background:'radial-gradient(circle,rgba(255,244,200,.9),rgba(255,200,220,.35) 45%,transparent 70%)'});this.go(g,x,y,0,0,{s0:.2,s1:1.3,dur:560});
    this.ring(x,y,'#ff9cc0',84,600,2);
    for(let i=0;i<8;i++){const a=this.rad(i,8,.8),r=30+Math.random()*30,s=9+Math.random()*6;
      const d=this.el('',{width:s+'px',height:(s*.72)+'px',borderRadius:'100% 0 100% 0',background:'linear-gradient(135deg,#fff0f5,#ff9cc0 60%,#ff6fa0)',boxShadow:'0 0 4px rgba(255,150,190,.8)'});
      this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r+26,{r0:Math.random()*180,r1:Math.random()*540-270,s0:.5,s1:.9,dur:900,ease:'cubic-bezier(.25,.6,.45,1)'})}},
  spawn(x,y){if(!fxOn()||reduce())return;const k=this.ck();let f=null;try{f=window.CHR&&CHR.tap(k)}catch(e){}/* キャラごとの演出（meta/roster.js が TAPFX に足す） */(this[f]||this[k]||this.trump).call(this,x,y)}
};
window.TAPFX=TAP;
addEventListener('pointerdown',e=>{if(e.button>0)return;UX.tap={x:e.clientX,y:e.clientY,t:performance.now()};try{TAP.spawn(e.clientX,e.clientY)}catch(x){}},true);

/* =================================================================== タイトル：ゲームの5人を並べる */
const ORD=['tarot','mahjong','trump','colors','hana'];
/* タイトルのまとめ絵（主役5人・ChatGPT 製）：2026-12-12 オーナー「縦画面限定・縦の6枚全部いいよ」
   data/kv/kv01・02・04・05・06.webp（たて長の5枚）から、開くたびに1枚をランダムにえらぶ（その回はずっと同じ絵。えらんだ1枚だけ読む） */
UX.kvs=['kv01','kv02','kv04','kv05','kv06'].map(n=>'data/kv/'+n+'.webp');/* 2026-12-13 オーナー「3枚目なしで」 */
UX.kv=UX.kvs[Math.floor(Math.random()*UX.kvs.length)];
{const im=new Image();im.decoding='async';im.src=UX.kv;UX.kvImg=im}
const KVSRC=()=>UX.kv||'';
UX.lineup=function(){const t=document.getElementById('m-title');if(!t)return;{const o=t.querySelector('.ux-tl');if(o)o.remove()}/* えらんだキャラが変わっていたら並べなおす */const ks=ORD.filter(k=>typeof CHARS!=='undefined'&&CHARS[k]);if(!ks.length)return;
  /* まとめ絵があれば、それを背景にして、立ち絵の並びは出さない */
  const kv=!!KVSRC();
  t.insertAdjacentHTML('afterbegin',`<div class="ux-tl${kv?' kv':''}">${IMG('title_logo')?`<img class="ux-logo" src="${IMG('title_logo')}" alt="ディメンション・ラビリンス">`:''}${kv?'':`<div class="ux-line">${ks.map((k,i)=>`<div class="ux-ch c${i}" style="--c:${CHARS[k].col}"><i></i><img src="${PIC(CHR.mo(k,'idle'),CHARS[k].img)}" alt="${CHARS[k].n}"></div>`).join('')}</div>`}</div>`)};
{const _t=META.title;META.title=function(){const r=_t.apply(this,arguments);UX.lineup();return r}}
{const _bg=META.bg;META.bg=function(t){_bg.apply(this,arguments);const b=this.el().querySelector('.m-bg');if(!b)return;const kv=t==='title'&&KVSRC();b.toggleAttribute('data-kv',!!kv);
  if(kv)b.style.backgroundImage=`url(${kv})`;else if(t==='title'&&IMG('home_bg')&&document.querySelector('#m-title .ux-tl'))b.style.backgroundImage=`url(${IMG('home_bg')})`}}
{const m=document.getElementById('meta');if(m&&m.classList.contains('title')){UX.lineup();META.bg('title')}}

const st=document.createElement('style');st.id='uxCSS';st.textContent=`
#uxTap{position:fixed;inset:0;z-index:2147483000;pointer-events:none;overflow:hidden}
#uxTap .ux-p{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;user-select:none}
.ux-flash{position:absolute;width:60px;height:60px;border-radius:50%;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.95),rgba(255,226,140,.55) 35%,rgba(255,200,90,0) 70%);mix-blend-mode:screen}
#meta .m-page{will-change:auto}
.ux-tl{position:absolute;inset:0;pointer-events:none}
.ux-logo{position:absolute;left:50%;top:4%;width:min(84vw,600px);translate:-50% 0;filter:drop-shadow(0 6px 18px rgba(0,0,0,.85)) drop-shadow(0 0 20px rgba(255,210,120,.35));animation:mLogo 1.6s ease-out both;z-index:3}
.ux-line{position:absolute;left:0;right:0;bottom:15%;height:min(56vh,118vw);z-index:2}
.ux-ch{position:absolute;bottom:0;height:var(--h);translate:-50% 0;animation:uxRise .9s cubic-bezier(.2,.8,.3,1) both}
.ux-ch img{position:relative;height:100%;width:auto;display:block;filter:drop-shadow(0 0 12px var(--c)) drop-shadow(0 8px 12px #000);animation:mBreath 3.6s ease-in-out infinite}
.ux-ch i{position:absolute;left:50%;bottom:-2%;width:90%;height:12%;translate:-50% 0;border-radius:50%;background:radial-gradient(var(--c),transparent 68%);opacity:.85;filter:blur(2px)}
/* エースを前列、4人を後列に（集合写真のように全員の顔が見える。エースの絵は剣で横に長いため） */
.ux-ch.c2{left:48%;--h:57%;z-index:3;animation-delay:.1s}
.ux-ch.c1{left:37%;--h:52%;z-index:2;bottom:45%;animation-delay:.25s}.ux-ch.c3{left:63%;--h:52%;z-index:2;bottom:45%;animation-delay:.25s}
.ux-ch.c0{left:17%;--h:52%;z-index:1;bottom:40%;animation-delay:.4s}.ux-ch.c4{left:84%;--h:52%;z-index:1;bottom:40%;animation-delay:.4s}
.ux-ch.c1 img{animation-delay:-.9s}.ux-ch.c3 img{animation-delay:-1.8s}.ux-ch.c0 img{animation-delay:-2.4s}.ux-ch.c4 img{animation-delay:-.4s}
@keyframes uxRise{from{opacity:0;transform:translateY(40px) scale(.92);filter:brightness(2.5) blur(3px)}}
#meta .m-bg[data-t=title]{filter:brightness(.85)}
#meta.title .m-tap{z-index:4}
#meta>.ux-ghost{z-index:60}.ux-ghost *{animation:none!important}
#meta .m-bg[data-kv]{background-position:50% 0!important;filter:none!important}
#meta .m-bg[data-kv]::before{display:none!important}
.ux-tl.kv::after{content:'';position:absolute;left:0;right:0;bottom:0;height:32%;background:linear-gradient(transparent,rgba(8,4,16,.62));z-index:1}
@media (min-aspect-ratio:4/3){#meta .m-bg[data-kv]{background-size:contain!important;background-repeat:no-repeat!important;background-position:50% 50%!important}}
@media (min-aspect-ratio:4/3){.ux-line{height:60vh;bottom:12%;left:max(4%,calc(50% - 46vh));right:max(4%,calc(50% - 46vh))}.ux-logo{width:min(32vw,420px);top:1%}#meta.title .m-tap{bottom:4%}}
`;document.head.appendChild(st);
})();
