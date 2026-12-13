/* meta/shop.js ― 五界の札使い 2026-12-11「ショップを1列に」
   ・タブの切り替えをなくして、上から順に全部ならべる：
       広告なし → キャラクター購入 → ガチャ4種（装備・ペット・加護・専用） → クリスタル → パック → 強化石・素材（金貨で買える） → 冒険の準備
   ・枠とボタンは ChatGPT の絵（fr_head 見出し / fr_big ガチャ枠 / fr_thin 王冠枠 / fr_card 商品枠 / bt_gold・bt_pink・bt_blue・bt_off ボタン / bd_red 通知マーク）
     コードは並べるだけ（絵は描かない）
   ・動画ガチャのボタンに「今日のこり回数」の赤い通知マーク。下のタブ「ショップ」にも合計を出す
   ・ダンジョンの選択枠も ChatGPT の枠（fr_dg：鉄と金・松明）にする
   meta/gacha.js・meta/ux.js のあとに読み込む。 */
(function(){
'use strict';
const G=window.GACHA,CI=window.CHARITEM;
if(typeof META==='undefined'||!window.HUB||!G||!CI)return;
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=IMG(k);if(s)return s}return ''};
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const ICN={cr:()=>PIC('cr_1'),ticket:()=>PIC('ic_ticket','it_buff')};
const RN=EQ.RN;
const vidAll=()=>G.T.reduce((a,x)=>a+G.vidLeft(x.id),0);
HUB.stab=null;/* 前のタブ選択は使わない（移動先の目印にだけ使う：'pay'→クリスタル、'gacha'→G.tab のガチャ） */

/* ---- ChatGPT の枠・ボタン：絵が読み込まれてから1回だけ CSS にする ---- */
function artCSS(){if(document.getElementById('shopArt')||!IMG('fr_big'))return;
  const u=k=>`url(${IMG(k)})`,s=document.createElement('style');s.id='shopArt';
  s.textContent=`.s2-head{background-image:${u('fr_head')}}
.s2-fr::after{background-image:${u('fr_big')}}
.s2-crown::after{background-image:${u('fr_thin')}}
.s2-card{background-image:${u('fr_card')}}
#m-shop .s2-crg .m-item{background:${u('fr_card')} center/100% 100% no-repeat!important}
#meta .s2-btn.gold{border-image-source:${u('bt_gold')}!important}
#meta .s2-btn.pink{border-image-source:${u('bt_pink')}!important}
#meta .s2-btn.blue{border-image-source:${u('bt_blue')}!important}
#meta .s2-btn:disabled,#meta .s2-btn.off{border-image-source:${u('bt_off')}!important}
.s2-bd{background-image:${u('bd_red')}}
#meta #m-shop .s2 .sh-row .m-buy{border-image:${u('bt_gold')} 0 120 fill/0 26px stretch!important}
#meta #m-shop .s2 .sh-row .m-buy:disabled{border-image-source:${u('bt_off')}!important}
#m-dungeon .dg-card::after{background-image:${u('fr_dg')}}
#meta .s2-i,#meta .g2-i{background-image:${u('fr_med')}!important}`;
  document.head.appendChild(s)}

const btn=(cls,attr,top,main,dis,extra)=>`<button class="s2-btn ${cls}" ${attr||''}${dis?' disabled':''}>${top?`<small>${top}</small>`:''}<span>${main}</span>${extra||''}</button>`;
const head=(t,sec)=>`<div class="s2-head"${sec?` data-sec="${sec}"`:''}><b>${t}</b></div>`;

/* ---- パス（いちばん上。2026-12-12：「広告なしパック」と「キャラ ¥1,100」のかわり） ---- */
function secPass(){const P=window.PASS;if(!P)return '';
  return ['m','y'].map(k=>{const T=P.T[k],it=META.PAY.find(x=>x.id==='pass_'+k);if(!it)return '';const n=P.left(k);
    return `<div class="s2-crown${n?' own':''}" data-pay="pass_${k}"><div class="s2-cin"><img src="${PIC(it.ic,'ic_noads')}" alt=""><div class="s2-ct"><b>${T.n}<em>${T.days}日</em></b><small>広告なし・毎日💎${T.day}・買ってすぐ💎${N(T.now)}${n?`<br><u>のこり${n}日（買い足すとのびる）</u>`:''}</small></div>${btn('gold','',n?'のばす':'','¥'+Math.round(T.yen).toLocaleString())}</div></div>`}).join('')}

/* ---- キャラクター：2026-12-13 オーナー「ショップに並んでいるんだから お金で買う（課金）。1体440円」→ 金のボタン ¥440（押すと買う画面）。
   「道化師の塔」を5階のぼるごとに1人ずつ無料でも使えるようになるのは そのまま（下に小さく書く） ---- */
function secChars(){const ks=Object.keys(CHARS).filter(k=>k!=='trump'),Y=META.CHYEN||440;
  return head('キャラクター','ch')+`<div class="s2-chars">${ks.map(k=>{const C=CHARS[k],own=!META.locked(k);
    return `<div class="s2-card s2-chc${own?' own':''}" data-lk="${k}" style="--c:${C.col}"><img src="${PIC(CHR.mo(k,'idle'),C.img)}" alt=""><b>${C.n}</b><small>${C.t}</small>${btn(own?'off':'gold','','',own?'解放ずみ':'¥'+Y.toLocaleString(),own)}</div>`}).join('')}</div><div class="s2-note">主役は1人 ¥${Y.toLocaleString()}。「道化師の塔」を5階のぼるごとに1人ずつ無料でも使えるようになる</div>`}

/* ---- 2026-12-13 夜 専用召喚：この世界のキャラ（主役・仲間）の★ランクとピース。タップで CHR.getPop（いない仲間は ¥3,600・いるキャラは ★を上げる） ----
   前の「ピース50こで交換」はやめた（かぶり → ピース → ★ランク：meta/roster.js） */
function pcRow(k){if(!window.CHR||!CHR.pool)return '';const L=CHR.pool(k);if(!L.length)return '';
  return `<div class="s2-pcs">${L.map(c=>{const o=CHR.isOwned(c),n=CHR.pc(c.id),N=CHR.pcNeed(c.id),rd=o&&CHR.canRank(c.id);
    return `<button class="s2-pc${o?'':' no'}${rd?' ready':''}" data-pc="${c.id}" style="--vc:${c.col}"><img src="${CHR.portraitSrc(c)}" alt=""><b>${c.n}</b><small>${o?CHR.stars(c.id):'まだいない'}</small>${o&&N?`<i><u style="width:${Math.min(100,n/N*100)}%"></u></i>`:''}</button>`}).join('')}</div><div class="s2-note">SSRで出る。かぶるとピース×${CHR.DUP} → ★ランク（タップ）・まだいない仲間は ¥${CHR.YEN.toLocaleString()} でも</div>`}

/* ---- ガチャ（4種を全部ならべる） ---- */
function gBlock(T){const id=T.id,m=HUB.mat(),cr=META.cr(),pi=G.pity(id),ssr=G.ssrN(),vl=G.vidLeft(id);
  const pb=n=>{const tk=m.ticket>=n,c=n>1?G.TEN:G.ONE;return btn(n>1?'pink':'gold',`data-n="${n}" data-g="${id}"`,n>1?'10連・SR以上1つ確定':'1回',`<img src="${tk?ICN.ticket():ICN.cr()}" alt="">${tk?'×'+n:N(c)}`,!(tk||cr>=c))};
  let ex='';
  if(id==='eq'){const up=HUB.upSlots(),se=HUB.season(),dd=se.left>=864e5?Math.ceil(se.left/864e5)+'日':Math.max(1,Math.ceil(se.left/3.6e6))+'時間';
    ex=`<div class="s2-up"><span>UP装備<small>入れかえまで ${dd}</small></span>${up.map(s=>`<img src="${IMG('eq_'+s+'_3')}" alt="${EQ.NM[s][3]}">`).join('')}</div>`}
  if(id==='ch'){const k=G.ck(),C=CHARS[k],n=G.cks().length;
    ex=`<div class="g2-chsel" style="--c:${C.col}"><button data-c="-1"${n>1?'':' disabled'}>‹</button><img src="${CI.img(k)}" alt=""><b>${C.n}</b><i>${C.t}・${CI.count(k)}/16${META.locked(k)?'・未解放':''}</i><button data-c="1"${n>1?'':' disabled'}>›</button></div>${pcRow(k)}`}
  const g=id==='eq'?HUB.gp():null;
  return `<div class="s2-g" data-gb="${id}">
<div class="s2-fr"><div class="s2-win">${G.banner(id)}</div><b class="s2-nm">${T.n}</b><button class="s2-i" data-i="${id}" aria-label="ガチャの内容">i</button></div>
<div class="s2-sub">${T.sub}</div>${ex}
<div class="s2-pity">あと<b>${Math.max(1,(id==='eq'?HUB.GP.sr:G.PITY.sr)-pi.sr)}</b>回で SR以上・あと<b>${Math.max(1,(id==='eq'?HUB.GP.up:G.PITY.ssr)-pi.ssr)}</b>回で ${id==='eq'?'UP装備':'SSR'} 確定</div>
<div class="s2-bs">${pb(1)}${pb(10)}</div>
<div class="s2-bs">${btn('blue s2-v',`data-v="${id}"`,'',vl?'▶ 動画を見て1回':'今日の動画はおわり',!vl,vl?`<i class="s2-bd">${vl}</i>`:'')}${ssr?btn('gold s2-s',`data-ssr="${id}"`,'SSRが必ず出る',`SSR確定券 ×${ssr}`):''}</div>
${g?`<div class="sh-sel"><span>${HUB.GP.sel}回ごとに<br>UP装備選択券</span><div class="sh-bar"><i style="width:${g.sel/HUB.GP.sel*100}%"></i></div><b>${g.sel}/${HUB.GP.sel}</b>${g.selT?`<button class="hb-sbtn gr" data-a="sel">選択券×${g.selT}</button>`:''}</div>`:''}
${id==='ch'?G.chGrid(G.ck()):''}</div>`}
function secGacha(){const m=HUB.mat();
  return head('ガチャ','gacha')+`<div class="s2-note">出る確率：${RN.map((n,i)=>`${n} ${G.W[i]}%`).join('・')}<br>召喚札 ${m.ticket}枚（あれば先に使う）・持っているものが出たら強化石に<br>SSR確定券は冒険で10階層すすむごとに1枚（いま合計 ${G.prog()}階層）</div>`+G.T.map(gBlock).join('')}

/* ---- クリスタル ---- */
const crList=()=>META.PAY.filter(i=>(/^c\d$/.test(i.id)||i.id==='salepk')&&!(i.hide&&i.hide()));
function secCr(){return head('クリスタル','cr')+G.saleBanner()+`<div class="m-grid s2-crg">${crList().map(i=>META.card(i,'pay')).join('')}</div><div class="s2-note">¥10,000で 15,000クリスタル（10連10回ぶん）</div>`}

/* ---- パック・素材・冒険の準備（いちばん下） ---- */
function secPack(){return head('パック','pack')+`<div class="sh-list s2-pk">${HUB.PACKS.map(x=>HUB.shRow(x)).join('')}</div><div class="s2-note">パックはクリスタルで買える（毎日0時に回数が回復）</div>`}
function secRes(){return head('強化石・素材','res')+`<div class="sh-list s2-rs">${HUB.RES.map(x=>HUB.shRow(x)).join('')}</div><div class="s2-note">強化石は金貨で買える（毎日0時に回数が回復）</div>`}
const prepList=()=>META.SHOP.filter(i=>!i.soon);
function secPrep(){return head('冒険の準備','prep')+`<div class="m-grid s2-pp">${prepList().map(i=>META.card(i,'shop')).join('')}</div>`}

/* ---- 画面 ---- */
let fresh=false;
META.r_shop=function(){artCSS();const p=document.getElementById('m-shop');if(!p)return;const y=p.scrollTop;
  p.innerHTML=`<div class="s2">${secPass()}${secChars()}${secGacha()}${secCr()}${secPack()}${secRes()}${secPrep()}</div>`;
  bind(p);
  const t=HUB.stab;HUB.stab=null;
  const el=t==='pay'?p.querySelector('[data-sec=cr]'):t==='gacha'?p.querySelector(`[data-gb="${G.tab}"]`):t?p.querySelector(`[data-sec="${t}"]`):null;
  if(el){p.scrollTop=0;setTimeout(()=>{p.scrollTop=Math.max(0,el.offsetTop-8)},30)}else p.scrollTop=fresh?0:y;
  fresh=false};
META.r_gacha=function(){HUB.stab='gacha';if(this.tab==='shop')this.r_shop()};
function bind(p){
  p.querySelectorAll('[data-pay]').forEach(d=>d.onclick=()=>{const it=META.PAY.find(x=>x.id===d.dataset.pay);if(!it||(it.own&&it.own()))return;META.sfx();META.confirm(it)});
  p.querySelectorAll('[data-lk]').forEach(d=>d.onclick=()=>{const k=d.dataset.lk;if(!META.locked(k))return;META.sfx();if(META.buyChar)META.buyChar(k);else META.lockPop(k)});
  p.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const n=+b.dataset.n,id=b.dataset.g;if(!G.pay(n))return;META.sfx();G.tab=id;G.run(id,n)});
  p.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{META.sfx();G.tab=b.dataset.v;G.video(b.dataset.v)});
  p.querySelectorAll('[data-ssr]').forEach(b=>b.onclick=()=>{const o=G.st();if(o.ssr<1)return;o.ssr--;G.save(o);META.sfx();G.tab=b.dataset.ssr;G.run(b.dataset.ssr,1,{ssr:1})});
  p.querySelectorAll('[data-i]').forEach(b=>b.onclick=e=>{e.stopPropagation();META.sfx();G.infoPop(b.dataset.i)});
  p.querySelectorAll('[data-pc]').forEach(b=>b.onclick=()=>{META.sfx();CHR.getPop(b.dataset.pc,()=>META.r_shop())});
  const se=p.querySelector('[data-a=sel]');if(se)se.onclick=()=>{META.sfx();HUB.selPop(p)};
  p.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{META.sfx();const ks=G.cks(),i=ks.indexOf(G.ck());G.chK=ks[(i+ +b.dataset.c+ks.length)%ks.length];META.r_shop()});
  p.querySelectorAll('.g2-ci').forEach(b=>b.onclick=()=>{META.sfx();G.ciPop(G.ck(),+b.dataset.s,+b.dataset.r)});
  const cg=p.querySelector('.s2-crg');if(cg)META.bind(cg,crList());
  const pp=p.querySelector('.s2-pp');if(pp)META.bind(pp,prepList());
  const pk=p.querySelector('.s2-pk');if(pk)HUB.bindRows(pk,HUB.PACKS,()=>META.r_shop());
  const rs=p.querySelector('.s2-rs');if(rs)HUB.bindRows(rs,HUB.RES,()=>META.r_shop())}

/* ---- ほかの画面へ来たとき：上から見せる／ダンジョンの枠 ---- */
{const _go=META.go;META.go=function(t){if(t==='shop'&&this.tab!=='shop')fresh=true;artCSS();return _go.apply(this,arguments)}}

/* ---- 下のタブ「ショップ」に動画ガチャの回数 ---- */
{const _te=HUB.topExtra;HUB.topExtra=function(){_te.apply(this,arguments);const b=document.querySelector('#meta #m-nav [data-t=shop]');if(!b)return;artCSS();
  let i=b.querySelector('.s2-nb');if(!i){i=document.createElement('i');i.className='s2-bd s2-nb';b.appendChild(i)}
  const n=vidAll();i.textContent=n;i.style.display=n?'flex':'none';const d=b.querySelector('.m-dot');if(d&&n)d.style.display='none'}}

const st=document.createElement('style');st.id='shopCSS';st.textContent=`
#meta #m-shop{justify-content:flex-start}
.s2{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;max-width:440px;padding:6px 12px 28px;box-sizing:border-box;flex:none}
.s2-head{width:100%;max-width:360px;aspect-ratio:1226/235;background:center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;margin:16px 0 0;flex:none}
.s2-head b{font-size:17px;font-weight:900;color:#ffe9a8;letter-spacing:.18em;text-shadow:0 2px 0 #000,0 0 8px #000}
.s2-note{font-size:11px;line-height:1.55;color:#cfc4e0;text-align:center}
/* ボタン（ChatGPT の宝石ボタン。両はしの飾りはのばさない） */
#meta .s2-btn{position:relative;display:inline-flex!important;flex-direction:column;align-items:center;justify-content:center;flex:1 1 0;min-width:0;max-width:200px;height:46px;padding:0 26px!important;margin:0;border-width:0!important;border-style:solid!important;border-color:transparent!important;border-image-slice:0 120 fill!important;border-image-width:0 var(--bw,34px)!important;border-image-repeat:stretch!important;border-image-outset:0!important;background:none!important;box-shadow:none!important;border-radius:0!important;color:#fff!important;font-weight:900;font-size:15px;line-height:1.1;letter-spacing:0;text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.8);cursor:pointer;transition:transform .1s}
#meta .s2-btn:active{transform:scale(.94)}
#meta .s2-btn small{font-size:10px;font-weight:900}
#meta .s2-btn span{display:flex;align-items:center;gap:3px;white-space:nowrap}
#meta .s2-btn span img{height:18px}
#meta .s2-btn:disabled{color:#b8a8c8!important;cursor:default;transform:none}
/* 通知マーク（ChatGPT の赤い宝石） */
.s2-bd{position:absolute;right:-4px;top:-15px;width:30px;height:30px;background:center/contain no-repeat;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:14px;font-weight:900;color:#fff;text-shadow:0 1px 1px #000,0 0 3px #000;animation:s2Bump 1.3s ease-in-out infinite;z-index:3;pointer-events:none}
@keyframes s2Bump{0%,100%{transform:scale(1)}50%{transform:scale(1.2)}}
#m-nav .s2-nb{top:-2px;right:calc(50% - 38px);width:28px;height:28px;font-size:13px}
/* 広告なし（王冠の枠） */
.s2-crown{position:relative;width:100%;aspect-ratio:956/234;cursor:pointer;flex:none}
.s2-crown::before{content:'';position:absolute;left:6%;right:6%;top:42%;bottom:7%;border-radius:6px;background:linear-gradient(#3a2258,#160c28)}
.s2-crown::after{content:'';position:absolute;inset:0;background:center/100% 100% no-repeat;pointer-events:none;z-index:2}
.s2-cin{position:absolute;left:10%;right:9%;top:44%;bottom:9%;display:flex;align-items:center;gap:6px;z-index:3}
.s2-cin>img{height:125%;align-self:flex-end;filter:drop-shadow(0 2px 4px #000)}
.s2-ct{flex:1;display:flex;flex-direction:column;min-width:0;text-align:left;line-height:1.2}
.s2-ct b{font-size:14px;color:#fff;text-shadow:0 1px 2px #000}.s2-ct small{font-size:10px;color:#e8d8b0}
.s2-ct b em{font-style:normal;font-size:10px;margin-left:6px;padding:0 6px;border-radius:8px;background:#c0306a;color:#fff;vertical-align:2px}.s2-ct u{text-decoration:none;color:#8f8}
#meta .s2-cin .s2-btn{flex:0 0 auto;width:96px;height:36px;font-size:14px;padding:0 18px!important;--bw:27px}
/* キャラクター（商品枠） */
.s2-chars{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%}
.s2-card{position:relative;aspect-ratio:386/381;background:center/100% 100% no-repeat;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 9% 9%;box-sizing:border-box;cursor:pointer}
.s2-chc>img{position:absolute;left:10%;top:6%;width:80%;height:56%;object-fit:contain;filter:drop-shadow(0 4px 6px #000)}
.s2-chc b{position:relative;font-size:15px;color:#fff;text-shadow:0 2px 0 #000;line-height:1.1}
.s2-chc small{position:relative;font-size:10px;font-weight:900;color:var(--c);text-shadow:0 1px 1px #000,0 0 4px #000;margin-bottom:4px;line-height:1.1}
#meta .s2-chc .s2-btn{flex:none;width:100%;height:34px;font-size:14px;padding:0 18px!important;--bw:26px}
.s2-chc.own>img{filter:drop-shadow(0 4px 6px #000) saturate(.7)}
/* ガチャ（金の大きな枠、下の名札にガチャの名前） */
.s2-g{width:100%;display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 0 14px;flex:none;border-bottom:1px solid rgba(201,162,74,.25)}
.s2-fr{position:relative;width:100%;aspect-ratio:909/381;flex:none}
.s2-fr::after{content:'';position:absolute;inset:0;background:center/100% 100% no-repeat;pointer-events:none;z-index:2}
.s2-win{position:absolute;left:6.5%;right:6.5%;top:6.5%;bottom:7%;overflow:hidden;border-radius:6px;background:#140c22}
.s2-win>img{width:100%;height:100%;object-fit:cover;display:block}
.s2-win .g2-bn{height:100%}
.s2-nm{position:absolute;left:35.3%;right:34.8%;top:80.6%;bottom:4.7%;z-index:3;display:flex;align-items:center;justify-content:center;font-size:clamp(11px,3.4vw,15px);font-weight:900;color:#ffe9a8;text-shadow:0 1px 0 #000,0 0 6px #000;white-space:nowrap}
.s2-sub{font-size:11px;color:#cfc4e0}
.s2-pity{font-size:12px;color:#e8dcc0}.s2-pity b{font-size:15px;color:#ffe08a;margin:0 2px}
.s2-bs{display:flex;justify-content:center;gap:8px;width:100%;margin-top:4px}
.s2-up{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:900;color:#ffe08a}
.s2-up span{display:flex;flex-direction:column;line-height:1.15}.s2-up small{font-size:9px;color:#cbb}
.s2-up img{width:40px;height:40px;object-fit:contain;border-radius:8px;background:radial-gradient(rgba(255,200,80,.35),transparent 70%)}
.s2-g .sh-sel,.s2-g .g2-cig,.s2-g .g2-chsel{margin:2px 0 0}
/* 2026-12-13 ガチャの内容「i」（ChatGPT の金のメダル fr_med） */
#meta .s2-i,#meta .g2-i{position:absolute;right:8.5%;top:10%;z-index:4;width:46px;height:49px;padding:0 0 2px!important;border:0!important;border-radius:0!important;background-color:transparent!important;background-position:center!important;background-size:contain!important;background-repeat:no-repeat!important;box-shadow:none!important;display:flex!important;align-items:center;justify-content:center;font:900 23px/1 Georgia,serif!important;font-style:italic!important;color:#fff1c2!important;text-shadow:0 0 4px #c06aff,0 1px 0 #3a1050;filter:drop-shadow(0 2px 4px #000);cursor:pointer}
#meta .s2-i:active,#meta .g2-i:active{transform:scale(.9)}
/* 2026-12-13 キャラのピース（夜：★ランク。5人＝主役＋仲間） */
.s2-pcs{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;width:100%;margin-top:2px}
#meta .s2-pc{position:relative;display:flex!important;flex-direction:column;align-items:center;padding:4px 1px 5px!important;border-radius:10px!important;border:1px solid color-mix(in srgb,var(--vc) 60%,#000)!important;background:rgba(10,6,18,.8)!important;cursor:pointer}
.s2-pc img{width:44px;height:44px;object-fit:cover;object-position:50% 8%;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--vc) 40%,transparent),transparent 70%)}
#meta .s2-pc.no img{filter:grayscale(.6) brightness(.6)}
.s2-pc b{font-size:13px;color:#fff;line-height:1.2;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.s2-pc small{font-size:11px;font-weight:900;color:#ffe08a;line-height:1.1;letter-spacing:-.5px;white-space:nowrap}
#meta .s2-pc.no small{color:#a89cc0;letter-spacing:0}
.s2-pc i{display:block;width:80%;height:5px;margin-top:2px;border-radius:3px;background:rgba(0,0,0,.6);overflow:hidden}.s2-pc i u{display:block;height:100%;background:#ffd04a}
#meta .s2-pc.ready{border-color:#ffd04a!important;box-shadow:0 0 10px #ffd04a!important}#meta .s2-pc.ready img{filter:none}
/* パック・素材の買うボタン（ChatGPT の金ボタン） */
#meta #m-shop .s2 .sh-row .m-buy{display:inline-flex!important;align-items:center;justify-content:center;min-width:100px;height:38px;padding:0 24px!important;border-width:0!important;border-style:solid!important;border-color:transparent!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:#fff!important;font-weight:900;text-shadow:0 1px 2px #000,0 0 5px rgba(0,0,0,.8)}
#meta #m-shop .s2 .sh-row .m-buy:disabled{color:#b8a8c8!important}
/* クリスタル（商品枠） */
#m-shop .s2-crg{max-width:440px}
#m-shop .s2-crg .m-item{border:0!important;box-shadow:none!important;border-radius:0!important}
/* ダンジョン：鉄と金の枠（ChatGPT）。バナーの絵は枠の窓の中だけ */
#m-dungeon .dg-card{height:auto!important;aspect-ratio:897/421;border:0!important;border-radius:0!important;overflow:visible!important;background-color:transparent!important;background-size:81% 77%!important;background-position:50% 50%!important;box-shadow:none!important;margin-top:2px}
#m-dungeon .dg-card:hover{transform:none;box-shadow:none}
#m-dungeon .dg-card:active{transform:scale(.97)}
#m-dungeon .dg-card::before{inset:12% 9.6% 11.9% 9.6%;background:linear-gradient(90deg,rgba(10,6,18,.85),rgba(10,6,18,.35) 62%,rgba(10,6,18,.1))}
#m-dungeon .dg-card::after{content:'';position:absolute;inset:0;background:center/100% 100% no-repeat;pointer-events:none;z-index:2}
#m-dungeon .dg-card>div{z-index:3}
#m-dungeon .dg-t{left:13%;top:15%}#m-dungeon .dg-tix{right:13%;top:16%}
#m-dungeon .dg-rw{left:13%;bottom:15%}#m-dungeon .dg-pr{right:13%;bottom:14%}
#m-dungeon .dg-pr small{color:#fff;font-weight:900;text-shadow:0 1px 2px #000,0 0 4px #000}
#m-dungeon .dg-out{left:10%;right:10%}
`;document.head.appendChild(st);
})();
