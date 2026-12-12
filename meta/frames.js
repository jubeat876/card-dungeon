/* meta/frames.js ― 2026-12-13 オーナーの声
   「レベル1の枠、キャラ変更、装備のプリセット・矢印・分解・専用、ダンジョンの変更ボタン …… 枠がクロードっぽい・殺風景。ボタンの絵は可愛いけど枠がダメ」
     → 手で描いたCSSの枠（グラデーションの角丸）をやめて、ChatGPT の枠・ボタンの絵（bt_gold / bt_pink / bt_blue / fr_med / fr_pill / fr_card / fr_head）にした
   「コマ送りの待機アニメはやめ。3秒ごとにちがうポーズに、前の絵が薄れて新しいポーズが出てくる切りかえ」 → POSE.cycle
   「キャラ選択（冒険）の背景はキャラごとに変えて」「矢印を押したあとキャラが一瞬で出てくるのがチープ。もうちょい雰囲気出そう」「キャラもうちょい小さく」
     → ホームの背景がキャラごとに切りかわる（ふわっと）。矢印で、今のキャラが光って消え → 次のキャラが光の中から出てくる
   card-dungeon.html の meta/ のあと（ops.js のあと）に読む。 */
(function(){
'use strict';
if(typeof META==='undefined')return;
const IMG=k=>{try{return META.img(k)}catch(e){return ''}};

/* =================================================================== ポーズの切りかえ（3秒ごと・ふわっと） */
const POSE=window.POSE={
  /* そのキャラのポーズの絵（待機・構え・攻撃。やられ はふだんは出さない）。同じ絵は1回だけ */
  list(k){const out=[];try{for(const p of ['idle','cast','slash']){const q=CHR.mo(k,p);if(q&&IMG(q)&&!out.includes(q))out.push(q)}}catch(e){}
    if(!out.length&&CHARS[k]&&IMG(CHARS[k].img))out.push(CHARS[k].img);return out.map(IMG)},
  /* a・b の2枚の img を重ねて、ms ごとに次のポーズへ。alive() が false になったら止まる */
  cycle(a,b,fr,alive,ms){ms=ms||3000;if(!a||!b||!fr.length)return;let i=0,top=a;const T='opacity .9s ease';
    a.src=fr[0];a.style.transition=b.style.transition=T;a.style.opacity='1';b.style.opacity='0';if(fr.length<2)return;
    const step=()=>{if(!alive())return;if(!document.hidden){i=(i+1)%fr.length;const nx=top===a?b:a,old=top;nx.src=fr[i];
        const show=()=>{if(!alive())return;nx.style.opacity='1';old.style.opacity='0';top=nx};if(nx.decode)nx.decode().then(show,show);else show()}
      setTimeout(step,ms)};
    setTimeout(step,ms)}};

/* =================================================================== キャラごとの背景 */
const BGPOOL=['bg_dragon','bg_spirit','bg_god','bg_demon','bg_king','bg_undead','bg_chimera','bg_beast','bg_golem','bg_mecha','bg_insect','bg_slime','bg_sin','w_trump','w_mahjong','w_tarot','w_colors','w_hana'];
const hash=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
/* 主役はその世界の絵（w_トランプ など）。仲間はキャラの番号で決まる絵（同じキャラはいつも同じ背景） */
const bgFor=window.bgFor=function(k){let id='';try{id=CHR.cur(k).id}catch(e){}
  if(!id||id==='base'||(CHR.MAIN&&CHR.MAIN[k]===id))return IMG('w_'+k)||IMG('home_bg');
  const ok=BGPOOL.filter(x=>IMG(x)&&x!=='w_'+k);return ok.length?IMG(ok[hash(id)%ok.length]):IMG('w_'+k)};

/* ホームの背景（2枚を重ねて、ふわっと切りかえ） */
const HBG={el:null,on:0,src:'',
  mk(){const m=document.getElementById('meta'),b=m&&m.querySelector('.m-bg');if(!b)return null;if(this.el&&this.el.isConnected)return this.el;
    const d=document.createElement('div');d.className='m-bgx';d.innerHTML='<i></i><i></i><u></u>';b.after(d);return this.el=d},
  set(src){const d=this.mk();if(!d||!src||src===this.src)return;this.src=src;const L=d.querySelectorAll('i'),nx=L[this.on^1],cur=L[this.on];
    nx.style.backgroundImage=`url(${src})`;nx.classList.add('on');cur.classList.remove('on');this.on^=1}};

/* =================================================================== ホーム（冒険）：矢印の切りかえ・背景・ポーズ */
const HOME={tok:0,
  init(){const p=document.getElementById('m-home'),car=p&&p.querySelector('.m-car');if(!car)return;
    const sl=[...car.children],ks=sl.map(x=>x.dataset.k),idx=()=>Math.max(0,Math.min(ks.length-1,Math.round(car.scrollLeft/(car.clientWidth||1))));
    let last=-1;
    const settle=()=>{const i=idx();if(i===last)return;last=i;HBG.set(bgFor(ks[i]));this.pose(sl[i],ks[i])};
    let tm;car.addEventListener('scroll',()=>{clearTimeout(tm);tm=setTimeout(settle,90)},{passive:true});
    const sw=(j,d)=>{const i=idx();if(j===i||j<0||j>=ks.length||car.dataset.sw)return;car.dataset.sw='1';const cur=sl[i],nx=sl[j];d=d||(j>i?1:-1);
      cur.style.setProperty('--dx',(-d*46)+'px');cur.classList.add('h-out');HBG.set(bgFor(ks[j]));
      setTimeout(()=>{cur.classList.remove('h-out');car.scrollTo({left:j*car.clientWidth,behavior:'instant'});nx.style.setProperty('--dx',(d*46)+'px');nx.classList.remove('h-in');void nx.offsetWidth;nx.classList.add('h-in');
        setTimeout(()=>{nx.classList.remove('h-in');delete car.dataset.sw},950)},240)};
    const aL=p.querySelector('.m-arw.l'),aR=p.querySelector('.m-arw.r');
    if(aL)aL.onclick=()=>{try{META.sfx()}catch(e){}sw(idx()-1,-1)};if(aR)aR.onclick=()=>{try{META.sfx()}catch(e){}sw(idx()+1,1)};
    p.querySelectorAll('.m-dots u').forEach((u,j)=>u.onclick=()=>{try{META.sfx()}catch(e){}sw(j)});
    requestAnimationFrame(()=>requestAnimationFrame(settle))},
  /* いま出ているキャラだけ、3秒ごとにポーズが切りかわる */
  pose(s,k){const tok=++this.tok;document.querySelectorAll('#m-home .m-cim.x2').forEach(x=>x.remove());if(!s||s.classList.contains('lock'))return;
    const a=s.querySelector('.m-cim');if(!a)return;const fr=POSE.list(k);if(fr.length<2)return;const b=a.cloneNode();b.classList.add('x2');b.style.opacity='0';a.after(b);
    POSE.cycle(a,b,fr,()=>this.tok===tok&&a.isConnected&&META.tab==='home')}};
{const _rh=META.r_home;if(_rh)META.r_home=function(){const r=_rh.apply(this,arguments);try{HOME.init()}catch(e){console.error('frames home',e)}return r}}
/* 背景のレイヤーはホームのときだけ見える。キャラ紹介も そのキャラの背景にする */
{const _bg=META.bg;if(_bg)META.bg=function(t){const r=_bg.apply(this,arguments);try{if(t==='world'&&this.world){const b=this.el().querySelector('.m-bg'),s=bgFor(this.world);if(b&&s)b.style.backgroundImage=`url(${s})`}}catch(e){}return r}}

/* =================================================================== 枠とボタン（ChatGPT の絵） */
let done=false;
function css(){if(done||!IMG('bt_gold')||!IMG('fr_med'))return false;done=true;const u=k=>`url(${IMG(k)})`;
  const s=document.createElement('style');s.id='framesArt';s.textContent=`
/* ホームの背景（キャラごと） */
html #meta .m-bgx{position:absolute;inset:-4%;pointer-events:none;opacity:0;transition:opacity .4s}
#meta[data-tab=home] .m-bgx{opacity:1}
html #meta .m-bgx i{position:absolute;inset:0;background:#0b0812 center/cover no-repeat;opacity:0;transition:opacity .8s ease;filter:brightness(.78)}
html #meta .m-bgx i.on{opacity:1}
html #meta .m-bgx u{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,transparent 40%,rgba(6,3,12,.55) 100%)}
/* ホームのキャラ：少し小さく・揺れない */
html #meta #m-home .m-cim{inset:auto 0 0 0!important;height:78%!important}
html #meta #m-home .m-sl.on:not(.lock) .m-cim{animation:none!important}
/* 矢印で切りかえ：今のキャラは光って消え、次のキャラは光の中から出てくる */
html #meta #m-home .m-sl.h-out .m-pic{animation:hOut .24s ease-in forwards}
@keyframes hOut{to{opacity:0;transform:translateX(var(--dx)) scale(.95);filter:brightness(2)}}
html #meta #m-home .m-sl.h-in .m-pic{animation:hIn .9s cubic-bezier(.2,.8,.2,1) both}
@keyframes hIn{0%{opacity:0;transform:translateX(var(--dx)) scale(.9);filter:brightness(2.6) blur(3px)}35%{opacity:1;filter:brightness(1.7) blur(0)}100%{opacity:1;transform:none;filter:none}}
html #meta #m-home .m-sl.h-in .m-pic::before{content:'';position:absolute;left:50%;bottom:8%;width:120%;aspect-ratio:1;translate:-50% 0;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 70%,#fff) 0,color-mix(in srgb,var(--c) 45%,transparent) 30%,transparent 62%);animation:hGlow .9s ease-out both;pointer-events:none;z-index:-1}
@keyframes hGlow{0%{opacity:0;transform:scale(.3)}30%{opacity:1}100%{opacity:0;transform:scale(1.15)}}
html #meta #m-home .m-sl.h-in b,html #meta #m-home .m-sl.h-in>i,html #meta #m-home .m-sl.h-in .h-pw{animation:hTxt .6s .25s both}
@keyframes hTxt{from{opacity:0;transform:translateY(10px)}}
/* 矢印（キャラの切りかえ・章・装備のキャラ）：金のメダルの絵 */
html #meta .m-arw,html #meta .t-arw,html #meta .h-lv{border:0!important;border-radius:0!important;background:${u('fr_med')} center/contain no-repeat!important;box-shadow:none!important;color:#ffe9a8!important;text-shadow:0 0 6px #c06aff,0 2px 0 #3a1050!important;filter:drop-shadow(0 3px 5px #000)}
html #meta .m-arw{width:50px!important;height:54px!important;font-size:34px!important;line-height:50px!important;padding:0 0 4px!important}
html #meta .t-arw{width:46px!important;height:50px!important;font-size:30px!important;line-height:46px!important}
html #meta .h-lv{width:32px!important;height:34px!important;font-size:22px!important}
html #meta .m-arw:hover,html #meta .t-arw:hover,html #meta .h-lv:hover{filter:drop-shadow(0 3px 5px #000) brightness(1.2)}
/* 章の「Lv」：金のボタンの絵 */
html #meta .h-ch em{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent;border-width:0 12px;border-image:${u('bt_gold')} 0 120 fill / 0 12px stretch;padding:1px 2px!important;color:#3a1a00!important;text-shadow:0 1px 0 rgba(255,255,255,.5)}
/* 「最高記録」「推奨戦力」「戦力」「トランプ」などの札：紫の札の絵 */
html #meta .h-best,html #meta .h-rec,html #meta .h-pw,html #meta .m-sl i,html #meta .t-nm i{background:${u('fr_pill')} center/100% 100% no-repeat!important;border:0!important;border-radius:0!important;padding-left:18px!important;padding-right:18px!important}
html #meta .h-best{padding-top:3px!important;padding-bottom:3px!important}
/* キャラ変更：ピンクのボタンの絵 */
html #meta .vs-hb{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 14px!important;border-image:${u('bt_pink')} 0 120 fill / 0 14px stretch!important;color:#fff!important;text-shadow:0 1px 2px #5a0030;padding:5px 2px!important;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}
html #meta .vs-hb small{color:#ffe0f0!important}
/* 装備：プリセットの番号はメダル、えらんでいるのは赤い宝石。保存・分解・専用・変更 はボタンの絵 */
html #meta .hb-pre button{min-width:32px!important;width:32px;height:34px!important;border:0!important;border-radius:0!important;background:${u('fr_med')} center/contain no-repeat!important;color:#e8dcff!important;text-shadow:0 1px 2px #000}
html #meta .hb-pre button.has{color:#ffe08a!important}
html #meta .hb-pre button.on{background:${u('bd_red')} center/100% 100% no-repeat!important;color:#fff!important;text-shadow:0 1px 2px #600}
html #meta .hb-pre button.sv,html #meta .hb-sbtn{width:auto;min-width:0!important;height:auto!important;background:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 16px!important;border-image:${u('bt_blue')} 0 120 fill / 0 16px stretch!important;padding:6px 6px!important;color:#fff!important;text-shadow:0 1px 2px #001a50;box-shadow:none!important}
html #meta .hb-sbtn.gr{border-image-source:${u('bt_pink')}!important;text-shadow:0 1px 2px #5a0030}
html #meta .dg-hero .hb-sbtn{border-image-source:${u('bt_gold')}!important;color:#3a1a00!important;text-shadow:0 1px 0 rgba(255,255,255,.5)}
/* 装備のスロット・数字の箱：紫と金の枠の絵 */
html #meta .t-slot{border:0!important;border-radius:0!important;background:${u('fr_card')} center/100% 100% no-repeat!important;box-shadow:none!important}
html #meta .t-slot[class*=" q"]{filter:drop-shadow(0 0 6px var(--rc))}
html #meta .t-slot.q3{animation:none!important}
html #meta .t-slot img{border-radius:0!important;width:76%!important;height:76%!important}
html #meta .t-stats div{border:solid transparent!important;border-width:10px!important;border-image:${u('fr_card')} 22% fill / 10px stretch!important;background:none!important;border-radius:0!important;padding:0 4px!important}
html #meta #m-gear .t-stats .pw{border-image-source:${u('fr_card')}!important;filter:hue-rotate(-40deg) saturate(1.3)}
html #meta .t-pic img{animation:none!important}
/* 持ち物が0のときの説明が細い1列にならないように */
html #meta .hb-inv .m-note2{grid-column:1/-1}
/* バトルの上のバーの「Lv」と、自動ドロップの知らせ */
#floorInfo .ti-fl em{background:none!important;border-radius:0!important;border:solid transparent;border-width:0 7px;border-image:${u('bt_gold')} 0 120 fill / 0 7px stretch;padding:0 1px!important}
.drop-n{border:solid transparent!important;border-width:6px 26px!important;border-image:${u('fr_head')} 30% 18% fill / 6px 26px stretch!important;background:none!important;padding:4px 4px!important}
/* ダンジョンの「出撃 ○○ 戦力」帯：見出しの枠の絵 */
html #meta .dg-hero{border:solid transparent!important;border-width:6px 26px!important;border-image:${u('fr_head')} 30% 18% fill / 6px 26px stretch!important;background:none!important;border-radius:0!important}
`;document.head.appendChild(s);return true}
if(!css()){const t=setInterval(()=>{if(css())clearInterval(t)},400);setTimeout(()=>clearInterval(t),60000)}
{const m=document.getElementById('meta');if(m&&META.tab==='home'&&m.style.display!=='none'&&!m.classList.contains('title'))try{HOME.init()}catch(e){}}
})();
