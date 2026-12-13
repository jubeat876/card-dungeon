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
/* 2026-12-13 オーナー「背景ダサい」→ ChatGPT にホーム用の背景を5枚（世界ごと）かいてもらった：data/homebg/<世界>.webp（縦 1024×1536・人物なし）
   その世界のキャラ（主役もガチャの仲間も）はこの背景。ファイルがないときは前の絵（w_<世界> など） */
const HOMEBG={trump:1,mahjong:1,tarot:1,colors:1,hana:1};
const bgFor=window.bgFor=function(k){if(HOMEBG[k])return 'data/homebg/'+k+'.webp';let id='';try{id=CHR.cur(k).id}catch(e){}
  if(!id||id==='base'||(CHR.MAIN&&CHR.MAIN[k]===id))return IMG('w_'+k)||IMG('home_bg');
  const ok=BGPOOL.filter(x=>IMG(x)&&x!=='w_'+k);return ok.length?IMG(ok[hash(id)%ok.length]):IMG('w_'+k)};
/* 先に読んでおく（切りかえたとき一瞬まっ黒にならないように） */
setTimeout(()=>Object.keys(HOMEBG).forEach(k=>{const i=new Image();i.src='data/homebg/'+k+'.webp'}),1200);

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
    /* 2026-12-13「キャラチェンジ ちょっと遅い」→ 消える .13秒・出る .5秒。「花札で右矢印がない。押すと最初のエースに戻る」→ 両はしでぐるっと回る */
    const n=ks.length;
    const sw=(j,d)=>{const i=idx();j=((j%n)+n)%n;if(j===i||car.dataset.sw)return;car.dataset.sw='1';const cur=sl[i],nx=sl[j];d=d||(j>i?1:-1);
      cur.style.setProperty('--dx',(-d*40)+'px');cur.classList.add('h-out');HBG.set(bgFor(ks[j]));
      setTimeout(()=>{cur.classList.remove('h-out');car.scrollTo({left:j*car.clientWidth,behavior:'instant'});car.dispatchEvent(new Event('scroll'));nx.style.setProperty('--dx',(d*40)+'px');nx.classList.remove('h-in');void nx.offsetWidth;nx.classList.add('h-in');
        setTimeout(()=>{nx.classList.remove('h-in');delete car.dataset.sw},520)},130)};
    const aL=p.querySelector('.m-arw.l'),aR=p.querySelector('.m-arw.r');
    if(aL)aL.onclick=()=>{try{META.sfx()}catch(e){}sw(idx()-1,-1)};if(aR)aR.onclick=()=>{try{META.sfx()}catch(e){}sw(idx()+1,1)};
    p.querySelectorAll('.m-dots u').forEach((u,j)=>u.onclick=()=>{try{META.sfx()}catch(e){}sw(j)});
    requestAnimationFrame(()=>requestAnimationFrame(settle))},
  /* いま出ているキャラだけ、3秒ごとにポーズが切りかわる */
  pose(s,k){const tok=++this.tok;document.querySelectorAll('#m-home .m-cim.x2').forEach(x=>x.remove());if(!s||s.classList.contains('lock'))return;
    const a=s.querySelector('.m-cim');if(!a)return;const fr=POSE.list(k);if(fr.length<2)return;const b=a.cloneNode();b.classList.add('x2');b.style.opacity='0';a.after(b);
    POSE.cycle(a,b,fr,()=>this.tok===tok&&a.isConnected&&META.tab==='home')}};
/* 「キャラ変更」ボタンの中身：金のメダルに今のキャラの顔（顔の位置は GFX.tables.FACE）＋持っている数 */
HOME.vs=function(){document.querySelectorAll('#m-home .m-sl .vs-hb').forEach(b=>{if(b.querySelector('.vs-fc'))return;const k=b.closest('.m-sl').dataset.k;let key='',own=0,all=0;
  try{key=CHR.mo(k,'idle');own=CHR.ownedOf(k).length;all=CHR.list(k).length}catch(e){}const src=IMG(key)||'';
  b.innerHTML=`<span class="vs-fc"><i>${src?`<img src="${src}" alt="">`:''}</i>${all?`<b>${own}/${all}</b>`:''}</span><span>キャラ変更</span>`;
  const im=b.querySelector('.vs-fc img');if(!im)return;let n=0;const fit=()=>{const nw=im.naturalWidth,nh=im.naturalHeight;if(!nw)return;let T={};try{T=GFX.tables.FACE||{};if(!T[key])CHR.faces()}catch(e){}const f=T[key]||[.5,.12];
    /* 顔の表は「絵のいちばん上」が基準なので、手を上げたポーズだと手になる→胸から上をうつす */const cx=Math.min(.6,Math.max(.4,f[0])),W=100,H=W*nh/nw;im.style.width=W+'px';im.style.left=(23-cx*W)+'px';im.style.top=(23-.24*H)+'px';if(!T[key]&&n++<6)setTimeout(fit,500)};if(im.complete)fit();else im.onload=fit})};
/* 2026-12-13 オーナー「戦力の下の点々を、世界のマークに」→ ChatGPT のアイコン ic_wd_<世界>（スペード・牌・タロットの裏・カラーズの獅子・花札）。
   絵がまだ無い世界は今までの点のまま。いま選んでいる世界は明るく大きく、ほかは暗く */
HOME.dots=function(){const p=document.getElementById('m-home'),car=p&&p.querySelector('.m-car');if(!p)return;const ks=car?[...car.children].map(x=>x.dataset.k):Object.keys(CHARS);
  let any=false;p.querySelectorAll('.m-dots u').forEach((u,j)=>{const k=ks[j],src=k?IMG('ic_wd_'+k):'';const C=(window.CHARS||{})[k];if(C)u.setAttribute('aria-label',C.t||C.n||k);
    if(src){any=true;if(!u.querySelector('img'))u.innerHTML=`<img src="${src}" alt="">`;u.classList.add('em')}else{u.innerHTML='';u.classList.remove('em')}});
  p.classList.toggle('wd-em',any)};
{const _rh=META.r_home;if(_rh)META.r_home=function(){const r=_rh.apply(this,arguments);try{HOME.vs()}catch(e){console.error('frames vs',e)}try{HOME.dots()}catch(e){console.error('frames dots',e)}try{HOME.init()}catch(e){console.error('frames home',e)}return r}}
/* 2026-12-13「専用召喚でキャラが出たら、塔○階で解放を待たずに すぐ使える（その職業だけ）」 */
{const _lk=META.locked;if(_lk)META.locked=function(k){if(!_lk.apply(this,arguments))return false;try{return !CHR.ownedOf(k).some(c=>c.kind==='gacha')}catch(e){return true}}}
/* 鎖を押したときの知らせ：キャラを大きく（黒い影）・字を大きく */
META.lockPop=function(k){const C=CHARS[k],n=this.unlockAt(k),b=this.twBest();let src='';try{src=IMG(CHR.mo(k,'idle'))}catch(e){}src=src||IMG(C.img);
  return this.pop(`<div class="m-t">${C.n}（${C.t}）</div><div class="lk-pic" style="--c:${C.col}"><img src="${src}" alt=""></div><div class="lk-msg">道化師の塔の<b> 第${n}階 </b>を突破すると<br>${C.n}が使えるようになる</div><div class="lk-now">いまの記録：第${b}階</div><div class="lk-or">専用召喚で${C.t}のキャラが出ても、すぐ使える</div><button class="m-buy" data-a="tw">道化師の塔へ</button>`,
    d=>{d.querySelector('[data-a=tw]').onclick=()=>{this.sfx();d.remove();try{this.p_tower()}catch(e){this.go('dungeon')}}})};
/* 背景のレイヤーはホームのときだけ見える。キャラ紹介も そのキャラの背景にする */
{const _bg=META.bg;if(_bg)META.bg=function(t){const r=_bg.apply(this,arguments);try{if(t==='world'&&this.world){const b=this.el().querySelector('.m-bg'),s=bgFor(this.world);if(b&&s)b.style.backgroundImage=`url(${s})`}}catch(e){}return r}}

/* =================================================================== 枠とボタン（ChatGPT の絵） */
let done=false;
function css(){if(done||!IMG('bt_gold')||!IMG('fr_med'))return false;done=true;const u=k=>`url(${IMG(k)})`;
  const s=document.createElement('style');s.id='framesArt';s.textContent=`
/* ホームの背景（キャラごと） */
html #meta .m-bgx{position:absolute;inset:-4%;pointer-events:none;opacity:0;transition:opacity .4s}
#meta[data-tab=home] .m-bgx{opacity:1}
html #meta .m-bgx i{position:absolute;inset:0;background:#0b0812 center 30%/cover no-repeat;opacity:0;transition:opacity .45s ease;filter:brightness(.74) saturate(1.05)}
html #meta .m-bgx i.on{opacity:1}
html #meta .m-bgx u{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,transparent 40%,rgba(6,3,12,.55) 100%)}
/* ホームのキャラ：少し小さく・揺れない */
html #meta #m-home .m-cim{inset:auto 0 0 0!important;height:78%!important}
html #meta #m-home .m-sl.on:not(.lock) .m-cim{animation:none!important}
/* 矢印で切りかえ：今のキャラは光って消え、次のキャラは光の中から出てくる */
html #meta #m-home .m-sl.h-out .m-pic{animation:hOut .13s ease-in forwards}
@keyframes hOut{to{opacity:0;transform:translateX(var(--dx)) scale(.95);filter:brightness(2)}}
html #meta #m-home .m-sl.h-in .m-pic{animation:hIn .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes hIn{0%{opacity:0;transform:translateX(var(--dx)) scale(.9);filter:brightness(2.6) blur(3px)}35%{opacity:1;filter:brightness(1.7) blur(0)}100%{opacity:1;transform:none;filter:none}}
html #meta #m-home .m-sl.h-in .m-pic::before{content:'';position:absolute;left:50%;bottom:8%;width:120%;aspect-ratio:1;translate:-50% 0;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--c) 70%,#fff) 0,color-mix(in srgb,var(--c) 45%,transparent) 30%,transparent 62%);animation:hGlow .5s ease-out both;pointer-events:none;z-index:-1}
@keyframes hGlow{0%{opacity:0;transform:scale(.3)}30%{opacity:1}100%{opacity:0;transform:scale(1.15)}}
html #meta #m-home .m-sl.h-in b,html #meta #m-home .m-sl.h-in>i,html #meta #m-home .m-sl.h-in .h-pw{animation:hTxt .35s .12s both}
@keyframes hTxt{from{opacity:0;transform:translateY(10px)}}
/* 矢印（キャラの切りかえ・章・装備のキャラ）：金のメダルの絵 */
html #meta .m-arw,html #meta .t-arw,html #meta .h-lv{border:0!important;border-radius:0!important;background:${u('fr_med')} center/contain no-repeat!important;box-shadow:none!important;color:#ffe9a8!important;text-shadow:0 0 6px #c06aff,0 2px 0 #3a1050!important;filter:drop-shadow(0 3px 5px #000)}
html #meta .m-arw{width:50px!important;height:54px!important;font-size:34px!important;line-height:50px!important;padding:0 0 4px!important}
html #meta .t-arw{width:46px!important;height:50px!important;font-size:30px!important;line-height:46px!important}
html #meta .h-lv{width:32px!important;height:34px!important;font-size:22px!important}
html #meta .m-arw:hover,html #meta .t-arw:hover,html #meta .h-lv:hover{filter:drop-shadow(0 3px 5px #000) brightness(1.2)}
/* 2026-12-13「真ん中の矢印ずれてる」：「›」の文字が左よせ＋書体のすき間でずれていた → 文字を消して、メダルの真ん中に山形を置く */
html #meta .m-arw,html #meta .t-arw,html #meta .h-lv{display:flex!important;align-items:center;justify-content:center;padding:0!important;font-size:0!important;line-height:0!important;text-align:center}
html #meta .m-arw::before,html #meta .t-arw::before,html #meta .h-lv::before{content:'';display:block;width:30%;height:28%;box-sizing:border-box;border:solid #fff1c2;border-width:4px 4px 0 0;border-radius:2px;transform:translateX(-14%) rotate(45deg);filter:drop-shadow(0 0 3px #c06aff) drop-shadow(0 1px 0 #3a1050)}
html #meta .m-arw.l::before,html #meta .t-arw[data-d="-1"]::before,html #meta .h-lv[data-d="-1"]::before{transform:translateX(14%) rotate(-135deg)}
html #meta .h-lv::before{border-width:3px 3px 0 0}
/* 両はしでも矢印を出す（ぐるっと回る） */
html #meta #m-home .m-arw{visibility:visible!important}
/* 2026-12-13「鎖がちょっと違和感」→ キャラは黒い影＋色の光、鎖と錠前は胸もとに小さく */
html #meta #m-home .m-sl.lock .m-cim{filter:brightness(.07) saturate(0) drop-shadow(0 0 2px color-mix(in srgb,var(--c) 70%,#fff)) drop-shadow(0 0 16px var(--c))!important;opacity:1!important}
html #meta #m-home .m-sl.lock .m-chain{height:30%!important;bottom:34%!important;filter:drop-shadow(0 0 12px rgba(255,214,120,.55)) drop-shadow(0 4px 6px #000)!important}
/* 「塔の第○階で解放」：CSSのピンクをやめて ChatGPT のピンクのボタンの絵 */
html #meta .m-hgo.buy{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 30px!important;border-image:${u('bt_pink')} 0 120 fill / 0 30px stretch!important;padding:12px 26px!important;color:#fff!important;text-shadow:0 2px 2px #5a0030,0 0 8px #ff6aa8!important;filter:drop-shadow(0 4px 6px rgba(0,0,0,.6))}
/* 鎖を押したときの知らせ：字を大きく・キャラも大きく */
.lk-pic{height:min(230px,34vh);display:flex;justify-content:center;margin:6px 0 2px}
.lk-pic img{height:100%;width:auto;filter:brightness(.07) saturate(0) drop-shadow(0 0 2px #fff) drop-shadow(0 0 14px var(--c,#c06aff))}
.lk-msg{font-size:17px;line-height:1.55;color:#fff;margin:8px 0 2px;text-shadow:0 2px 3px #000}
.lk-msg b{color:#ffd86a;font-size:22px}
.lk-now{font-size:14px;color:#e6d8ff;margin:2px 0 12px}
.lk-or{font-size:13px;color:#ffc6e4;margin:-6px 0 10px}
/* 「キャラ変更」：ピンクの細いボタンをやめて、金のメダルに今のキャラの顔＋下に札 */
html #meta .vs-hb{top:auto!important;bottom:6px!important;right:max(12px,calc(50% - 168px))!important;width:66px!important;min-width:66px!important;max-width:none!important;height:auto!important;padding:0!important;border:0!important;border-image:none!important;background:none!important;box-shadow:none!important;display:flex!important;flex-direction:column;align-items:center;gap:0;filter:drop-shadow(0 3px 5px rgba(0,0,0,.7))}
html #meta .vs-hb .vs-fc{position:relative;flex:none;width:58px;height:62px;background:${u('fr_med')} center/contain no-repeat;display:block}
html #meta .vs-hb .vs-fc i{position:absolute;left:6px;top:8px;width:46px;height:46px;border-radius:50%;overflow:hidden;background:radial-gradient(circle,color-mix(in srgb,var(--c) 55%,#1a0d2a),#140a22)}
html #meta .vs-hb .vs-fc img{position:absolute;max-width:none}
html #meta .vs-hb .vs-fc b{position:absolute;z-index:2;right:-4px;top:-2px;min-width:26px;padding:1px 4px;border-radius:9px;background:#d21f5c;color:#fff;font-size:10px;line-height:14px;box-shadow:0 0 0 1.5px #ffe08a}
html #meta .vs-hb>span{margin-top:-6px;padding:1px 10px;background:${u('fr_pill')} center/100% 100% no-repeat;color:#fff;font-size:11px;white-space:nowrap;text-shadow:0 1px 2px #000}
html #meta .vs-hb>small{display:none}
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
/* ---------- バトル（2026-12-13 オーナーの声） ----------
   「決闘の時だ…これいらん。ここ出てくる隙間を埋めて」→ バトルでは吹き出しを出さない。選んだ札の段の空きを小さく
   「スペードの突き…ここクロードだわ。このスキルバー直して」→ 能力の欄を ChatGPT の枠（fr_card）と札（fr_pill）に
   「HPのバーもちょっと短い。左右、詰めれない？」→ 名前の横の小さな顔を消し、名前・数字を小さく、ゲージを長く
   「なんで9枚になってんの？スペース取りすぎ」→ 手札が9枚以上（大きな鞄など）のときは1段5枚の小さめで2段におさめる */
@media (max-aspect-ratio:1/1){
#game .bubble{display:none!important}
html body #center{min-height:66px!important}
html body #hand:has(.card:nth-child(9)){gap:3px!important}
html body #hand:has(.card:nth-child(9)) .card{width:45px!important;height:63px!important}
html body #ability{zoom:.64!important;margin:0 2px;padding:2px 4px 4px!important;border:solid transparent!important;border-width:16px 18px!important;border-image:${u('fr_card')} 22% fill / 16px 18px stretch!important;background:none!important;box-shadow:none!important;border-radius:0!important}
html body #ability .pill{background:${u('fr_pill')} center/100% 100% no-repeat!important;border:0!important;border-radius:0!important;padding:3px 24px!important;box-shadow:none!important}
html body #player{gap:3px!important;flex-wrap:nowrap!important;padding-left:2px;padding-right:2px}
html body #player #pLabel .mascot{display:none!important}
html body #player #pLabel .gn{font-size:14px!important}
html body #player .bar{flex:1 1 auto!important;min-width:0!important}
html body #player #phpText{zoom:.86;flex:none}
}
/* ダンジョンの「出撃 ○○ 戦力」帯：見出しの枠の絵 */
html #meta .dg-hero{border:solid transparent!important;border-width:6px 26px!important;border-image:${u('fr_head')} 30% 18% fill / 6px 26px stretch!important;background:none!important;border-radius:0!important}
/* ================= 2026-12-13（3回目）UI：オーナーの声 ================= */
/* ① 戦力の下の点 → 世界のマーク（ic_wd_*。絵が無い世界は点のまま） */
/*    点（高さ10px）のすき間は12pxしかないので、マークがあるときだけキャラの枠の下を26px上げて、マークの段（高さ36px）を作る */
html #meta #m-home.wd-em .m-car{bottom:194px}
html #meta #m-home.wd-em .m-arw{top:calc(96px + (100% - 290px)/2)}
html #meta #m-home.wd-em .m-dots{bottom:157px;height:36px;gap:8px;align-items:center}
@media (max-height:700px){html #meta #m-home.wd-em .m-car{bottom:176px}html #meta #m-home.wd-em .m-dots{bottom:141px;height:34px}}
html #meta #m-home .m-dots u.em{width:28px;height:28px;border-radius:0;background:none;box-shadow:none;display:flex;align-items:center;justify-content:center;opacity:.72;filter:grayscale(.45) brightness(.85);transition:width .25s,height .25s,opacity .25s,filter .25s}
html #meta #m-home .m-dots u.em img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 2px rgba(0,0,0,.85));pointer-events:none}
html #meta #m-home .m-dots u.em.on{width:36px;height:36px;opacity:1;filter:drop-shadow(0 0 6px #ffd77a) brightness(1.08)}
/* ② 開始ボタン：「字が読めない・クロードっぽい」→ ChatGPT の金のボタン（bt_start があればそれ）。字は白＋こげ茶のふち＋立体 */
html #meta #m-home .h-start:not(.buy){background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 40px!important;border-image:${u(IMG('bt_start')?'bt_start':'bt_gold')} 0 120 fill / 0 40px stretch!important;padding:9px 16px 12px!important;min-width:210px;color:#fff6d8!important;font-size:26px!important;letter-spacing:.12em;line-height:1.15!important;filter:drop-shadow(0 5px 7px rgba(0,0,0,.65));
  text-shadow:-2px -2px 0 #4a1800,2px -2px 0 #4a1800,-2px 2px 0 #4a1800,2px 2px 0 #4a1800,0 -2px 0 #4a1800,0 2px 0 #4a1800,-2px 0 0 #4a1800,2px 0 0 #4a1800,0 3px 0 #2a0c00,0 4px 0 #2a0c00,0 5px 0 #2a0c00,0 8px 8px rgba(0,0,0,.6)!important}
html #meta #m-home .h-start:not(.buy):active{filter:drop-shadow(0 2px 3px rgba(0,0,0,.65)) brightness(.95);translate:0 2px}
/* 2026-12-13 朝：ChatGPT の「開始」ボタン専用の枠 bt_start（真紅＋金・上に紫の宝石）ができたので、それを伸ばさず縦横比のまま敷く */
${IMG('bt_start')?`html #meta #m-home .h-start:not(.buy){border:0!important;border-image:none!important;background:${u('bt_start')} center/100% 100% no-repeat!important;width:262px;height:80px;min-width:0!important;padding:0 0 4px!important;display:flex!important;align-items:center;justify-content:center}`:''}
html #meta #m-home .h-start .m-cost{display:inline-flex;align-items:center;gap:2px;margin-left:8px!important;padding:1px 9px 1px 3px;border-radius:12px;background:rgba(40,14,0,.66);box-shadow:inset 0 0 0 1px rgba(255,225,150,.6);font-size:16px;letter-spacing:0;line-height:1.2;vertical-align:middle;color:#fff;text-shadow:0 1px 2px #000!important}
html #meta #m-home .h-start .m-cost img{width:20px;height:20px}
/* ③ 動画（広告）の待ち画面：画面は ChatGPT の松明の枠、残り秒はメダル、PR は札、ボタンは ChatGPT のボタン（待っている間は暗いボタン） */
html body .gv-scr{box-sizing:border-box;border:solid transparent!important;border-width:14px 16px!important;border-image:${u('fr_dg')} 12% 8% / 14px 16px stretch!important;border-radius:0!important;background:#000 padding-box!important;margin:6px auto 10px!important;width:100%!important;max-width:330px}
html body .gv-cd{right:4px!important;top:4px!important;width:42px;height:45px;min-width:0!important;border:0!important;border-radius:0!important;background:${u('fr_med')} center/contain no-repeat!important;color:#ffe9a8!important;font-size:18px!important;line-height:45px!important;text-shadow:0 2px 0 #3a1050,0 0 6px #c06aff!important;z-index:3}
html body .gv-lb{left:4px!important;top:7px!important;padding:2px 14px!important;border-radius:0!important;background:${u('fr_pill')} center/100% 100% no-repeat!important;color:#ffe08a!important;font-size:12px!important;text-shadow:0 1px 2px #000!important;z-index:3}
html body #meta .m-box .gv-scr~.m-buy,html body .spd-pop .m-box .gv-scr~.m-buy{display:block!important;width:100%!important;margin:8px 0 2px!important;padding:10px 4px!important;font-size:19px!important;line-height:1.2!important;background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 26px!important;border-image:${u('bt_gold')} 0 120 fill / 0 26px stretch!important;opacity:1!important;color:#fff6d8!important;filter:drop-shadow(0 4px 5px rgba(0,0,0,.6))!important;
  text-shadow:-2px -2px 0 #4a1800,2px -2px 0 #4a1800,-2px 2px 0 #4a1800,2px 2px 0 #4a1800,0 -2px 0 #4a1800,0 2px 0 #4a1800,0 3px 0 #2a0c00,0 4px 0 #2a0c00,0 6px 6px rgba(0,0,0,.5)!important}
html body #meta .m-box .gv-scr~.m-buy:disabled,html body .spd-pop .m-box .gv-scr~.m-buy:disabled{border-image-source:${u('bt_off')}!important;color:#efe6ff!important;cursor:default;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))!important;
  text-shadow:-2px -2px 0 #1a0a28,2px -2px 0 #1a0a28,-2px 2px 0 #1a0a28,2px 2px 0 #1a0a28,0 -2px 0 #1a0a28,0 2px 0 #1a0a28,0 3px 0 #000,0 4px 0 #000!important}
html body .m-box .gv-scr~.m-note2{font-size:12px!important;color:#d8cceb!important;text-shadow:0 1px 2px #000}
/* ④ 冒険の準備（ショップのいちばん下「次の冒険 HP+10」など）：CSS の箱をやめて ChatGPT の枠、値段は金のボタンの絵、字は白＋ふち */
html #meta .s2-pp .m-item,html #meta .hb-sec+.m-grid .m-item{border:solid transparent!important;border-width:20px 18px!important;border-image:${u('fr_card')} 22% fill / 20px 18px stretch!important;background:none!important;border-radius:0!important;box-shadow:none!important;padding:0 0 2px!important}
html #meta .s2-pp .m-item .m-in,html #meta .hb-sec+.m-grid .m-item .m-in{color:#fff!important;font-size:15px!important;line-height:1.3!important;text-shadow:-1px -1px 0 #1a0a28,1px -1px 0 #1a0a28,-1px 1px 0 #1a0a28,1px 1px 0 #1a0a28,0 2px 0 #1a0a28,0 3px 4px rgba(0,0,0,.7)!important}
html #meta .s2-pp .m-item .m-pr,html #meta .hb-sec+.m-grid .m-item .m-pr{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 20px!important;border-image:${u('bt_gold')} 0 120 fill / 0 20px stretch!important;padding:4px 4px!important;color:#fff6d8!important;font-size:17px!important;
  text-shadow:-1.5px -1.5px 0 #4a1800,1.5px -1.5px 0 #4a1800,-1.5px 1.5px 0 #4a1800,1.5px 1.5px 0 #4a1800,0 2px 0 #4a1800,0 3px 0 #2a0c00!important}
/*    押したときの「買う？」の箱（ショップの品物ぜんぶ共通）：CSS の黒い箱と灰色のボタン → ChatGPT の紫の枠と金のボタン（買えないときは暗いボタン） */
html body #meta .m-modal>.m-box:not(.fr):has(>.m-big){min-width:280px;border:30px solid transparent!important;border-image:${u('fr_panel')} 26% fill / 30px stretch!important;background:none!important;box-shadow:0 0 40px rgba(0,0,0,.8)!important;border-radius:0!important;padding:4px 8px 2px!important}
html body #meta .m-modal>.m-box:not(.fr):has(>.m-big) .m-x{top:-22px;right:-18px;width:32px;height:32px;border-radius:50%!important;background:#2a1838!important;border:2px solid #c9a24a!important;display:flex!important;align-items:center;justify-content:center}
html body #meta .m-modal>.m-box:has(>.m-big) .m-buy{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 26px!important;border-image:${u('bt_gold')} 0 120 fill / 0 26px stretch!important;padding:10px 10px!important;min-width:200px;font-size:19px!important;color:#fff6d8!important;opacity:1!important;filter:drop-shadow(0 4px 5px rgba(0,0,0,.6))!important;
  text-shadow:-2px -2px 0 #4a1800,2px -2px 0 #4a1800,-2px 2px 0 #4a1800,2px 2px 0 #4a1800,0 -2px 0 #4a1800,0 2px 0 #4a1800,0 3px 0 #2a0c00,0 4px 0 #2a0c00,0 6px 6px rgba(0,0,0,.5)!important}
html body #meta .m-modal>.m-box:has(>.m-big) .m-buy:disabled{border-image-source:${u('bt_off')}!important;color:#efe6ff!important;cursor:default;
  text-shadow:-2px -2px 0 #1a0a28,2px -2px 0 #1a0a28,-2px 2px 0 #1a0a28,2px 2px 0 #1a0a28,0 -2px 0 #1a0a28,0 2px 0 #1a0a28,0 3px 0 #000,0 4px 0 #000!important}
/* ⑤ 装備のスロット：大きく・縦長に（装備の画面は下へスクロールできるので、場所をとってよい） */
html #meta #m-gear .t-body{height:560px!important;min-height:0!important}
html #meta #m-gear .t-col{width:94px!important}
html #meta #m-gear .t-col .t-slot{width:82px!important;height:90px!important;margin:0 auto 20px!important;flex:none!important}
html #meta #m-gear .t-slot i{font-size:13px!important;bottom:-20px!important}
html #meta #m-gear .t-slot .t-plus{font-size:28px!important}
html #meta #m-gear .t-slot em{font-size:14px!important;right:8px!important;bottom:6px!important}
/* ⑥ たて画面のバトル：画面の高さ（--gh）より中身が少しだけ高く、バトルに入ると全体が縮み・ホームに戻ると大きくなっていた（412×860 で 0.981 → 0.955）。
   敵の枠の最低の高さを下げて、いつも画面の高さに収める（＝画面の大きさが切りかえで変わらない） */
@media (max-aspect-ratio:1/1){
html body #stage{min-height:196px!important}
html body #stage:not(.multi) .f-spr{width:clamp(168px,calc(100cqh - 52px),300px)!important;height:clamp(168px,calc(100cqh - 52px),300px)!important}
html body.sysmj #stage{min-height:180px!important}
html body.sysmj #stage:not(.multi) .f-spr{width:clamp(150px,calc(100cqh - 64px),240px)!important;height:clamp(150px,calc(100cqh - 64px),240px)!important}
}
/* ⑦ 2026-12-13 昼 オーナー「2列にするとマジでわかんなくなる。トランプとかも全部1列に」：
   たて画面のバトルの手札は、どのテーマも横1列（全幅）。枚数が多いときは札が細くなって1列におさまる（主役の足は札で隠れてよい＝麻雀と同じ）
   「自分の HP の数字がでかい・HP バーを広く」→ 数字は小さくしてゲージの右はしに重ね、ゲージは横いっぱいに */
@media (max-aspect-ratio:1/1){
html body #game #hand{grid-column:1/-1!important;flex-wrap:nowrap!important;justify-content:center;align-items:flex-start;gap:3px!important;padding:6px 0 0!important}
html body #game #hand .card{flex:0 1 50px;width:50px!important;height:auto!important;min-width:0!important}
html body.sysmj #game #hand{gap:2px!important}
html body.sysmj #game #hand .card{flex:0 1 35px;width:35px!important}
html body:not(.sysmj) #game #hero{min-height:350px!important}/* 手札が1列になって主役の列が低くなった分、主役を大きいままに（敵の枠が少し低くなる） */
html body #player{position:relative}
html body #player #phpText{position:absolute;right:44px;top:50%;transform:translateY(-50%);zoom:.64;z-index:3;pointer-events:none}
}
/* ⑧ ホームの「開始」の上の小さいボタン（地図・章の報酬・遠征・キャラ紹介）：オーナー「漢字消したら綺麗になる」「かざしたとき・長押しで出てくる感じに」
   下の字は出さない（開始ボタンとかぶらない）。マウスをのせたとき・指で長押ししたときだけ、アイコンの上に ChatGPT の札の枠で名前を出す */
html #meta .h-mb{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
html #meta .h-mb img{-webkit-user-drag:none;pointer-events:none}
html #meta .h-mb>span{position:absolute;left:50%;bottom:calc(100% + 4px);translate:-50% 4px;padding:3px 16px 4px;white-space:nowrap;font-size:12px;line-height:1.2;color:#fff;
  background:${u('fr_pill')} center/100% 100% no-repeat;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .15s,translate .15s,visibility 0s .15s;z-index:5;
  text-shadow:-1px -1px 0 #1a0a28,1px -1px 0 #1a0a28,-1px 1px 0 #1a0a28,1px 1px 0 #1a0a28,0 2px 2px #000}
html #meta .h-mb.tip>span{opacity:1;visibility:visible;translate:-50% 0;transition:opacity .15s,translate .15s}
@media (hover:hover){html #meta .h-mb:hover>span{opacity:1;visibility:visible;translate:-50% 0;transition:opacity .15s,translate .15s}}
/* ⑨ キャラ紹介（キャラを押したときの画面）をスマホの大きさで：オーナー「文字が小さい」「エースはもうちょい小さく、下の説明欄はもうちょい取っていい」「エースの頭の上に隙間」
   たて画面では キャラの絵を小さめ（画面の高さの22%）・上につめる、説明の枠は横いっぱい＆字を大きく、キャラえらびは横1列（2段にしない）。
   「冒険へ」のボタンは CSS の金のボタンをやめて、ChatGPT の「開始」ボタンの絵（bt_start） */
@media (max-aspect-ratio:1/1){
html #meta #m-world{justify-content:flex-start!important;padding-top:2px!important}
html #meta #m-world .m-wbox{flex-direction:column!important;width:calc(100% - 10px)!important;gap:0!important;align-items:center!important}
html #meta #m-world .m-stage{height:22vh!important;margin-bottom:-4px}
html #meta #m-world .m-wr{width:100%!important;max-width:none!important;box-sizing:border-box;border-width:26px!important;border-image-width:26px!important;padding:0 6px 2px!important}
html #meta #m-world .vs-wrap{margin:2px 0 4px!important}
html #meta #m-world .vs-row{flex-wrap:nowrap!important;gap:4px!important}
html #meta #m-world .vs-c{width:auto!important;flex:1 1 0;min-width:0;padding:8px 1px 4px!important}
html #meta #m-world .vs-c img{width:50px;height:50px}
html #meta #m-world .vs-c .vs-n{font-size:12px}
html #meta #m-world .m-name{font-size:34px!important;margin:0!important}
html #meta #m-world .m-catch{font-size:15.5px!important;line-height:1.45!important}
html #meta #m-world .m-who{font-size:15.5px!important;line-height:1.6!important}
html #meta #m-world .m-sec{font-size:14px!important;margin:8px 0 4px!important}
html #meta #m-world .m-suits{font-size:15px!important}
html #meta #m-world .m-abn{font-size:22px!important}
html #meta #m-world .m-abd{font-size:15px!important;line-height:1.55!important}
}
${IMG('bt_start')?`html #meta #m-world .m-go{border:0!important;border-image:none!important;border-radius:0!important;box-shadow:none!important;background:${u('bt_start')} center/100% 100% no-repeat!important;width:262px;height:80px;min-width:0!important;padding:0 0 4px!important;margin:8px auto 0!important;align-self:center!important;
  display:flex!important;align-items:center;justify-content:center;gap:6px;color:#fff!important;font-size:26px!important;letter-spacing:.08em;
  text-shadow:-2px -2px 0 #4a0010,2px -2px 0 #4a0010,-2px 2px 0 #4a0010,2px 2px 0 #4a0010,0 3px 0 #2a0008,0 5px 6px rgba(0,0,0,.6)!important}
html #meta #m-world .m-go .m-cost{display:inline-flex;align-items:center;gap:2px;margin-left:6px;padding:1px 9px 1px 3px;border-radius:12px;background:rgba(40,14,0,.66);font-size:17px}
html #meta #m-world .m-go .m-cost img{width:20px;height:20px}
html #meta #m-world .m-go:disabled{filter:grayscale(.7) brightness(.75)}`:''}
/* ⑩ スクロールバー：オーナー「殺風景だから同じようにして」→ 灰色のバーをやめて、ゲームの枠と同じ金（つまみ）と紫（みぞ）に。細め */
html #meta ::-webkit-scrollbar,html body #game ::-webkit-scrollbar,html body .m-modal ::-webkit-scrollbar{width:6px;height:6px;background:transparent}
html #meta ::-webkit-scrollbar-track,html body .m-modal ::-webkit-scrollbar-track{background:rgba(20,8,34,.6);border-radius:4px;box-shadow:inset 0 0 0 1px rgba(201,162,74,.28)}
html #meta ::-webkit-scrollbar-thumb,html body .m-modal ::-webkit-scrollbar-thumb{border-radius:4px;background:linear-gradient(90deg,#7a4a10,#ffe08a 45%,#c48a1c 70%,#7a4a10);box-shadow:0 0 4px rgba(255,200,90,.5)}
html #meta ::-webkit-scrollbar-thumb:hover{background:linear-gradient(90deg,#9a6a20,#fff0b8 45%,#e0a838 70%,#9a6a20)}
html #meta ::-webkit-scrollbar-corner{background:transparent}
/* ⑪ スマホの大きさ（たて画面）：ショップは左右の すき間を少なく、装備は枠を少し小さくして、キャラと枠の高さをそろえる（スクロールしなくても全部見える） */
@media (max-aspect-ratio:1/1){
html #meta .s2{padding-left:5px!important;padding-right:5px!important;max-width:none!important}
html #meta #m-gear .t-body{height:480px!important}
html #meta #m-gear .t-col{width:84px!important}
html #meta #m-gear .t-col .t-slot{width:72px!important;height:77px!important;margin:0 auto 17px!important}
}
`;document.head.appendChild(s);return true}
if(!css()){const t=setInterval(()=>{if(css())clearInterval(t)},400);setTimeout(()=>clearInterval(t),60000)}
/* ⑧ の長押し：指で 0.4 秒おさえると名前を出す（そのときは押したことにしない）。ふつうに押せば今までどおり開く */
if(!window.__hmbLP){window.__hmbLP=1;let tm=0,cur=null;
  const hide=b=>{clearTimeout(b.__tt);b.__tt=setTimeout(()=>b.classList.remove('tip'),1400)};
  document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('#meta .h-mb');if(!b)return;cur=b;b.__lp=0;clearTimeout(tm);
    tm=setTimeout(()=>{b.__lp=1;document.querySelectorAll('#meta .h-mb.tip').forEach(x=>{if(x!==b)x.classList.remove('tip')});b.classList.add('tip');clearTimeout(b.__tt)},400)},true);
  const up=()=>{clearTimeout(tm);if(cur&&cur.__lp)hide(cur);cur=null};
  ['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,up,true));
  document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('#meta .h-mb'))e.preventDefault()},true);
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#meta .h-mb');if(b&&b.__lp){b.__lp=0;e.stopPropagation();e.preventDefault()}},true)}
{const m=document.getElementById('meta');if(m&&META.tab==='home'&&m.style.display!=='none'&&!m.classList.contains('title'))try{HOME.dots();HOME.init()}catch(e){}}
})();
