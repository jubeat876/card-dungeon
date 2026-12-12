/* meta/ops.js ― ディメンション・ラビリンス 2026-12-12「運営と安全（サーバーなしでできること）」その2
   ・運営設定ファイル data/ops.json を、ゲームを開いたときに読む（5分ごと・画面にもどったときにも読みなおす）。
     読めなかったら、ふつうに遊べる（ぜんぶ OFF とおなじ）。持ち主は GitHub でこのファイルだけ書きかえれば、動きを変えられる：
       maintenance：メンテナンス中の画面（遊べなくする）　stop：機能ごとの緊急停止（ガチャ・ショップの購入・交換所・ランキング報酬・専用ダンジョン）
       events：決まった日時に自動で始まって終わるイベント（ガチャの名前と確率を変えられる）　news：お知らせ　gifts：お詫び・プレゼント（1人1回）
   ・購入の記録（購入履歴）：お金の購入（いまはテスト購入）を k52pay に残す。全サーバー共通・バックアップで元に戻しても消えない
   ・メニューに「お知らせ」「購入履歴」「バックアップ（元に戻す）」「エラーログ」
   ・二重受け取りの防止：同じサーバーをべつのタブで開いたら古いほうを止める／購入確認の「クリスタルが足りるか」を押した瞬間に確かめなおす／
     専用ダンジョンの再挑戦の報酬（1日3回）を、勝ったときにも確かめる／ランキング報酬は ops.json を読んでから集計する
   ・バックアップ・エラーログ・セーブの形の本体は meta/ops-boot.js（本体スクリプトより前に読む）
   絵は描かない：既存の絵（ic_gift など）を PIC の代用つきで使い、ほかは文字と CSS の枠だけ。
   meta/chdg.js のあとに読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined'||!window.HUB||typeof LS==='undefined')return;
const B=window.OPSBOOT||{log(){},logRead(){return[]},bakAll(){return[]}};
const VER=window.GAME_VER||'';
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=k&&IMG(k);if(s)return s}return ''};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nl=s=>esc(s).replace(/\n/g,'<br>');
const stop=e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()};
const lastModal=()=>{const ds=document.querySelectorAll('#meta .m-modal');return ds[ds.length-1]||null};
const DAY=864e5,MIN=6e4,JST=9*36e5;
const STOPTXT='ただいま停止中';
const STOPNM={gacha:'ガチャ',shop:'ショップの購入',exchange:'交換所',rank:'ランキング報酬',chdg:'専用ダンジョン'};

/* =================================================================== 日時（日本時間） */
/* "2026-12-25 00:00"・"2026/12/25 0:00"・"2026-12-25T00:00"・"2026-12-25"（日付だけ：start はその日の0時、end はその日の終わり） */
function tParse(s,end){if(s==null||s==='')return null;if(typeof s==='number'&&isFinite(s))return s;
  const m=/^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*$/.exec(String(s));if(!m)return NaN;
  const t=Date.UTC(+m[1],+m[2]-1,+m[3],m[4]==null?0:+m[4],m[5]==null?0:+m[5],m[6]==null?0:+m[6])-JST;return m[4]==null&&end?t+DAY:t}
const tFmt=(t,y)=>{const d=new Date(t+JST);return `${y?d.getUTCFullYear()+'/':''}${d.getUTCMonth()+1}/${d.getUTCDate()} ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2,'0')}`};
/* 終わりの日時を出す：日付だけのとき（その日の終わりまで）は 23:59 と出す */
const eFmt=(s,y)=>{const e=tParse(s,true);if(e==null||Number.isNaN(e))return '';return tFmt(/^\s*\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\s*$/.test(String(s))?e-MIN:e,y)};
const yes=v=>v===true||v===1||/^(true|on|yes|1|はい|オン)$/i.test(String(v==null?'':v).trim());

/* =================================================================== 報酬（プレゼント）：chdg.js の give と同じ道で渡す */
const RO=['cr','ssr','ticket','gl','stone','shard','gold','stam'];
const NM={gold:'金貨',cr:'クリスタル',stone:'強化石',shard:'星の欠片',ticket:'召喚札',ssr:'SSR確定券',gl:'栄光のかけら',stam:'スタミナ'};
const ICN={gold:()=>PIC('ic_gold','it_coin'),cr:()=>PIC('cr_1'),stone:()=>PIC('ic_stone','ic_fuse'),shard:()=>PIC('ic_shard','it_3'),ticket:()=>PIC('ic_ticket','it_buff'),
  ssr:()=>PIC('ic_ssr','ic_ticket','it_buff'),gl:()=>PIC('ic_glory','it_12'),stam:()=>PIC('ic_stam'),gift:()=>PIC('ic_gift','it_buff')};
const ALIAS={cr:'cr',crystal:'cr','クリスタル':'cr',gold:'gold','金貨':'gold',stone:'stone','強化石':'stone',shard:'shard','星の欠片':'shard',
  ticket:'ticket','召喚札':'ticket',ssr:'ssr','SSR確定券':'ssr',gl:'gl',glory:'gl','栄光のかけら':'gl',stam:'stam','スタミナ':'stam'};
function items(o){const r={};if(o&&typeof o==='object')for(const k in o){const q=ALIAS[String(k).trim()],v=Math.floor(+o[k]);if(q&&v>0)r[q]=Math.min(1e6,(r[q]||0)+v)}return r}
const chips=(r,cls)=>`<span class="hb-rws ${cls||''}">${RO.filter(k=>r[k]).map(k=>`<span class="hb-rw"><img src="${ICN[k]()}" alt="${NM[k]}"><b>${N(r[k])}</b></span>`).join('')}</span>`;
const rtxt=r=>RO.filter(k=>r[k]).map(k=>`${NM[k]} +${N(r[k])}`).join('　');
function give(r){const b={};['gold','cr','stone','shard','ticket','stam'].forEach(k=>{if(r[k])b[k]=r[k]});if(Object.keys(b).length)HUB.give(b,false);
  if(r.ssr){try{const G=window.GACHA,o=G.st();o.ssr=(+o.ssr||0)+r.ssr;G.save(o)}catch(e){}}
  if(r.gl){try{RANK.gl.add(r.gl)}catch(e){}}return r}

/* =================================================================== 購入履歴（k52pay：全サーバー共通・元に戻しても消えない） */
const PAYK='k52pay';
const PAY={all(){try{const a=JSON.parse(LS.get(PAYK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}},
  add(x){const a=this.all();a.push(Object.assign({t:Date.now(),srv:LS.srv},x));while(a.length>2000)a.shift();LS.set(PAYK,JSON.stringify(a))},
  after(t){return this.all().filter(x=>x.t>t&&x.srv===LS.srv)}};

/* =================================================================== 運営設定 */
const OPSK='k52ops';/* 最後に読めた ops.json（全サーバー共通）。次に開いたとき、読みおわる前から使う */
const DEF={maintenance:{on:false,msg:'',until:''},stop:{gacha:false,shop:false,exchange:false,rank:false,chdg:false},events:[],news:[],gifts:[]};
function norm(c){const o=JSON.parse(JSON.stringify(DEF));if(!c||typeof c!=='object'||Array.isArray(c))return o;
  const m=c.maintenance;if(m&&typeof m==='object')o.maintenance={on:yes(m.on),msg:typeof m.msg==='string'?m.msg:'',until:m.until||''};
  const s=c.stop;if(s&&typeof s==='object')for(const k in o.stop)o.stop[k]=yes(s[k]);
  const L=(a,f)=>Array.isArray(a)?a.filter(x=>x&&typeof x==='object'&&f(x)):[];
  o.events=L(c.events,x=>x.id!=null&&x.title);o.news=L(c.news,x=>x.title);o.gifts=L(c.gifts,x=>x.id!=null&&Object.keys(items(x.items)).length);
  return o}
const OPS={cfg:norm(null),ready:false,err:'',last:0,
  now(){return Date.now()},
  url(){try{const q=new URLSearchParams(location.search),u=q.get('opsurl');if(u&&LS.test&&/^[\w\-./]+\.json$/.test(u)&&u.indexOf('..')<0)return u}catch(e){}return 'data/ops.json'},
  /* 期間・サーバーの条件にあっているか */
  active(x){const n=this.now(),s=tParse(x.start),e=tParse(x.end,true);if(Number.isNaN(s)||Number.isNaN(e))return false;
    if(s!=null&&n<s)return false;if(e!=null&&n>=e)return false;
    if(Array.isArray(x.servers)&&x.servers.length&&!x.servers.map(Number).includes(LS.srv))return false;return true},
  maint(){const m=this.cfg.maintenance;if(!m.on)return false;const u=tParse(m.until,true);return !(u!=null&&!Number.isNaN(u)&&this.now()>=u)},
  stopped(k){return !!this.cfg.stop[k]},
  stopToast(k){HUB.toast(`${STOPNM[k]||''}は ${STOPTXT}`)},
  events(){return this.cfg.events.filter(x=>this.active(x))},
  news(){return this.cfg.news.filter(x=>this.active(x)).sort((a,b)=>(tParse(b.start)||0)-(tParse(a.start)||0))},
  gifts(){return this.cfg.gifts.filter(x=>this.active(x))},
  /* ---- ガチャのイベント：{gacha:"eq"|"pet"|"bless"|"ch"|"all", ssr:SSRの%, sr:SRの%}。Nの%で合計100にする ---- */
  gachaEv(id){return this.events().find(e=>e.gacha&&(e.gacha===id||e.gacha==='all'))||null},
  rates(ev){const W=W0.slice(),f=(v,d)=>{v=+v;return isFinite(v)&&v>=0?Math.min(100,v):d};W[3]=f(ev.ssr,W[3]);W[2]=f(ev.sr,W[2]);
    if(W[1]+W[2]+W[3]>100)W[3]=Math.max(0,100-W[1]-W[2]);W[0]=Math.round((100-W[1]-W[2]-W[3])*100)/100;return W},
  /* ---- プレゼント（k52_gift：受け取った id と時刻） ---- */
  got(){const o=J('k52_gift',{});return o&&typeof o==='object'&&!Array.isArray(o)?o:{}},
  giftLeft(){const c=this.got();return this.gifts().filter(g=>!c[g.id])},
  claim(id){const g=this.gifts().find(x=>String(x.id)===String(id));if(!g)return null;
    const c=this.got();if(c[g.id])return null;/* 1人1回：先に「受け取った」を書いて、書けたのを確かめてから渡す */
    const t=Date.now();c[g.id]=t;SV('k52_gift',c);if(this.got()[g.id]!==t)return null;return give(items(g.items))},
  /* ---- 読んだお知らせ（赤い点） ---- */
  seen(){const a=J('k52_opsseen',[]);return Array.isArray(a)?a:[]},
  unseen(kind){const s=this.seen(),L=kind==='ev'?this.events():this.news();return L.some(x=>!s.includes(kind+':'+x.id+':'+x.title))},
  see(kind){const s=this.seen();(kind==='ev'?this.events():this.news()).forEach(x=>{const k=kind+':'+x.id+':'+x.title;if(!s.includes(k))s.push(k)});while(s.length>200)s.shift();SV('k52_opsseen',s)},
  /* ---- 読み込み ---- */
  set(c,save){this.cfg=norm(c);if(save&&!LS.test)try{LS.set(OPSK,JSON.stringify(c))}catch(e){}try{maintUI()}catch(e){}this.refresh(false)},
  load(url){url=url||this.url();this.last=Date.now();
    const go=fetch(url+(url.indexOf('?')<0?'?':'&')+'t='+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.text()})
      .then(t=>{try{return JSON.parse(t)}catch(e){throw new Error('書き方がまちがっている（'+e.message+'）')}});
    return Promise.race([go,new Promise((_,rj)=>setTimeout(()=>rj(new Error('時間切れ')),8000))])
      .then(c=>{this.err='';this.set(c,true);return true})
      .catch(e=>{this.err=String(e&&e.message||e);B.log('ops',`ops.json が読めなかった：${this.err}（運営設定なしで動く）`,url);this.set(null,false);return false})
      .finally(()=>{if(!this.ready){this.ready=true;try{if(window.RANK)RANK.sync()}catch(e){}}})},
  sig(){return JSON.stringify([this.maint(),this.cfg.stop,this.events().map(x=>x.id),this.news().map(x=>x.id),this.gifts().map(x=>x.id)])},
  /* 状態が変わったら、いまの画面を描きなおす */
  refresh(force){const s=this.sig();if(!force&&s===this._sig)return;this._sig=s;
    try{maintUI()}catch(e){}
    try{const m=document.getElementById('meta');if(m&&m.style.display!=='none'&&!m.classList.contains('title')&&!META.inRun&&!m.querySelector('.m-modal')&&['shop','exch','rank','chdg','dungeon'].includes(META.tab)&&typeof META['r_'+META.tab]==='function')META['r_'+META.tab]()}catch(e){}
    try{this.homeUI()}catch(e){}}
};
window.OPS=OPS;OPS.PAY=PAY;OPS.items=items;OPS.tParse=tParse;
{const c=LS.test?null:J(OPSK,null);if(c)OPS.cfg=norm(c);OPS._sig=OPS.sig()}/* テスト用サーバー（?testsrv）では、とっておいた設定を使わない・書かない */

/* =================================================================== メンテナンス（全画面。遊べなくする） */
function maintUI(){let d=document.getElementById('opsMaint');if(!OPS.maint()){if(d)d.remove();return}
  const m=OPS.cfg.maintenance,u=tParse(m.until,true),bg=PIC('title_bg','home_bg');
  if(!d){d=document.createElement('div');d.id='opsMaint';document.body.appendChild(d);['pointerdown','pointerup','click','touchstart','keydown','wheel'].forEach(t=>d.addEventListener(t,e=>{if(!e.target.closest||!e.target.closest('.om-r'))e.stopPropagation()},true));try{BGM.stop()}catch(e){}}
  d.style.backgroundImage=bg?`linear-gradient(rgba(8,5,14,.78),rgba(8,5,14,.9)),url(${bg})`:'';
  d.innerHTML=`<div class="om-box"><b class="om-t">メンテナンス中</b><div class="om-m">${nl(m.msg||'ただいまメンテナンス中です。\nしばらくお待ちください。')}</div>${u!=null&&!Number.isNaN(u)?`<div class="om-u">終了予定　${eFmt(m.until,1)}</div>`:''}<button class="om-r">もう一度ためす</button><small>ディメンション・ラビリンス ver.${esc(VER)}</small></div>`;
  d.querySelector('.om-r').onclick=()=>{try{SFX.click()}catch(e){}OPS.load()}}
addEventListener('keydown',e=>{if(document.getElementById('opsMaint')||document.getElementById('opsTab'))stop(e)},true);

/* =================================================================== 同じサーバーを2つのタブで開いたら、古いほうを止める（データがまざる・二重受け取りの防止） */
const TAB={id:Math.random().toString(36).slice(2),ch:null,
  init(){if(!('BroadcastChannel' in window))return;try{this.ch=new BroadcastChannel('k52tab:'+LS.srv)}catch(e){return}
    this.ch.onmessage=e=>{const m=e.data||{};if(m.hi&&m.id!==this.id)this.block()};this.ch.postMessage({hi:1,id:this.id})},
  block(){if(document.getElementById('opsTab'))return;const d=document.createElement('div');d.id='opsTab';
    d.innerHTML=`<div class="om-box"><b class="om-t s">ほかの画面で ゲームが開かれました</b><div class="om-m">データがまざらないように、こちらは止めました。<br>こちらで続けるときは、下のボタンを押してね<br>（もう1つの画面のほうが止まる）。</div><button class="om-r">こちらで遊ぶ</button></div>`;
    ['pointerdown','click','touchstart','wheel'].forEach(t=>d.addEventListener(t,e=>{if(!e.target.closest||!e.target.closest('.om-r'))e.stopPropagation()},true));
    document.body.appendChild(d);try{BGM.stop()}catch(e){}d.querySelector('.om-r').onclick=()=>location.reload()}};
OPS.TAB=TAB;

/* =================================================================== 緊急停止・購入の記録・二重受け取りの防止（もとの関数を包む） */
const G=window.GACHA,W0=G?G.W.slice():[55,30,12,3];
if(G){let pulling=null;
  /* ガチャの確率：イベント中は ops.json の確率（引いているガチャだけ）。表示用の G.W はいつもの確率 */
  Object.defineProperty(G,'W',{configurable:true,get(){const ev=pulling&&OPS.gachaEv(pulling);return ev?OPS.rates(ev):W0},set(){}});
  {const _pe=G.pullEq;G.pullEq=function(){pulling='eq';try{return _pe.apply(this,arguments)}finally{pulling=null}}}
  {const _px=G.pullX;G.pullX=function(id){pulling=id;try{return _px.apply(this,arguments)}finally{pulling=null}}}
  if(typeof HUB.sGacha==='function'){const _sg=HUB.sGacha;HUB.sGacha=function(){pulling=G.tab;try{return _sg.apply(this,arguments)}finally{pulling=null}}}
  G.T.forEach(T=>{const n0=T.n;Object.defineProperty(T,'n',{configurable:true,get(){const ev=OPS.gachaEv(T.id);return ev?String(ev.title):n0}})});
  {const _pay=G.pay;G.pay=function(){if(OPS.stopped('gacha')){OPS.stopToast('gacha');return false}return _pay.apply(this,arguments)}}
  {const _v=G.video;G.video=function(){if(OPS.stopped('gacha')){OPS.stopToast('gacha');return}return _v.apply(this,arguments)}}
  {const _sp=HUB.selPop;if(typeof _sp==='function')HUB.selPop=function(){if(OPS.stopped('gacha')){OPS.stopToast('gacha');return}return _sp.apply(this,arguments)}}}
/* 購入（お金の購入・クリスタルで買う品）：停止中なら開かない。お金の購入は購入履歴に記録 */
{const _cf=META.confirm;META.confirm=function(it){if(!it)return;if(OPS.stopped('shop')){OPS.stopToast('shop');return}
  let x=it;if(it.yen!=null&&typeof it.buy==='function'){x=Object.create(it);
    x.buy=function(){const r=it.buy.apply(this,arguments);try{PAY.add({id:String(it.id||''),n:/^\d+$/.test(String(this.n))?`クリスタル ×${this.n}`:String(this.n),yen:+it.yen||0,pid:it.pid||'',test:!(IAP.on&&it.pid)})}catch(e){}return r}}
  const r=_cf.call(this,x),d=lastModal();
  /* 押した瞬間に確かめなおす：停止中か・クリスタルが足りるか（ほかのタブで減っているかも）・もう買ったか（二度押し） */
  if(d&&!d._ops){d._ops=1;d.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.m-buy');if(!b||!d.contains(b))return;
    if(OPS.stopped('shop')){stop(e);OPS.stopToast('shop');return}
    if(it.cr!=null&&META.cr()<it.cr){stop(e);HUB.toast('クリスタルが足りない');b.disabled=true;b.textContent='クリスタル不足';return}
    if(d._done){stop(e);return}if(!(IAP.on&&it.pid))d._done=1},true)}
  return r}}
{const _b=HUB.buy;HUB.buy=function(){if(OPS.stopped('shop'))return null;return _b.apply(this,arguments)}}
/* ボタンの関数を通らない道（SSR確定券で引く・パックの「買う」）は、押した瞬間に止める */
try{META.el().addEventListener('click',e=>{const t=e.target;if(!t||!t.closest)return;
  if(OPS.stopped('gacha')&&t.closest('[data-ssr],.g2-ex [data-a=ssr]')){stop(e);OPS.stopToast('gacha');return}
  if(OPS.stopped('shop')&&t.closest('#m-shop [data-b]')){stop(e);OPS.stopToast('shop')}},true)}catch(e){}
/* 育成ファンド（¥980）・イラスト版：停止と購入履歴 */
{const _pf=META.p_fund;if(typeof _pf==='function')META.p_fund=function(){const r=_pf.apply(this,arguments),d=lastModal(),b=d&&d.querySelector('[data-a=buy]');
  if(b){if(OPS.stopped('shop')){b.disabled=true;b.textContent=STOPTXT}
    b.addEventListener('click',e=>{if(OPS.stopped('shop')){stop(e);OPS.stopToast('shop');return}if(LS.get('k52_fund')!=='1')PAY.add({id:'fund',n:'育成ファンド',yen:+META.FUND.yen||0,test:true})},true)}return r}}
if(typeof window.artShop==='function'){const _as=window.artShop;window.artShop=function(){if(OPS.stopped('shop')){OPS.stopToast('shop');return}const r=_as.apply(this,arguments),b=document.querySelector('#artShop .buy');
  if(b&&!b._ops){b._ops=1;b.addEventListener('click',e=>{if(OPS.stopped('shop')){stop(e);OPS.stopToast('shop');return}if(ART.owned())return;PAY.add({id:'art',n:'イラスト版',yen:+ART.price||0,test:true})},true)}return r}}
/* 交換所 */
if(window.RANK&&RANK.ex){const EX=RANK.ex;['ask','pick','buy'].forEach(f=>{const o=EX[f];if(typeof o!=='function')return;
  EX[f]=function(x){if(OPS.stopped('exchange')&&!(f==='ask'&&x&&x.tl&&RANK.xs.own(x.id))){OPS.stopToast('exchange');return}return o.apply(this,arguments)}})}
/* ランキング報酬：停止中と ops.json を読みおわる前は、わたす分を k52_ophold にためて、再開したら（読みおわったら）1回だけまとめてわたす */
if(window.RANK){const RK=RANK;let hold=false;
  const _add=HUB.add;HUB.add=function(r,sg){if(hold&&r&&!sg&&r.cr>0){OPS.held({cr:r.cr});return r}return _add.apply(this,arguments)};
  const GL=RK.gl,_gl=GL.add;GL.add=function(v){if(hold&&+v>0){OPS.held({gl:+v});return}return _gl.apply(this,arguments)};
  OPS.held=function(x){const h=J('k52_ophold',{})||{};for(const k in x)h[k]=(+h[k]||0)+x[k];h.t=Date.now();SV('k52_ophold',h)};
  OPS.payHeld=function(){const h=J('k52_ophold',null);if(!h||!(h.cr>0||h.gl>0))return null;SV('k52_ophold',{});/* 先に空にしてからわたす（二重にわたさない） */
    if(h.cr>0)_add.call(HUB,{cr:h.cr});if(h.gl>0)_gl.call(GL,h.gl);return h};
  const _sync=RK.sync;RK.sync=function(){
    if(!OPS.ready||OPS.stopped('rank')){hold=true;try{return _sync.apply(this,arguments)}finally{hold=false}}
    OPS.payHeld();return _sync.apply(this,arguments)};
  const _mp=RK.msgPop;RK.msgPop=function(){if(OPS.stopped('rank')||!OPS.ready)return;return _mp.apply(this,arguments)}}
/* 専用ダンジョン */
if(window.CHDG){const CD=CHDG;
  {const _f=CD.fight;CD.fight=function(){if(OPS.stopped('chdg')){OPS.stopToast('chdg');return}return _f.apply(this,arguments)}}
  {const _c=CD.claim;CD.claim=function(){if(OPS.stopped('chdg')){OPS.stopToast('chdg');return null}return _c.apply(this,arguments)}}
  /* 再挑戦の報酬はキャラごとに1日3回：挑戦を始めたときだけでなく、勝ったときにも確かめる（2つの画面で同時に挑むと、こえてしまっていた） */
  {const _w=CD.won;CD.won=async function(){const m=typeof S!=='undefined'&&S&&S.mode;
    try{if(m&&m.kind==='chdg'){const W=CD.w(m.k),Bs=W.bs[m.i],o=J('k52_chdg',{})||{},first=!(o.f&&o.f[Bs.id]),used=o.d===META.today()&&o.a?(+o.a[m.k]||0):0;
      if(!first&&used>=CD.AGAIN){try{BGM.stop()}catch(e){}
        await story(`${Bs.n} を倒した！`,`今日の再挑戦の報酬は、もう受け取っている\n（キャラごとに1日${CD.AGAIN}回まで）。\n\nまた明日 挑もう。`,['もどる']);
        S.mode=null;META.inRun=false;hideOverlay();CD.sel=m.k;META.show('chdg');return}}}catch(e){}
    return _w.apply(this,arguments)}}}

/* =================================================================== 画面：停止中の表示・イベント・プレゼント */
const banner=(t,cls)=>`<div class="ops-stop ${cls||''}"><b>${STOPTXT}</b><span>${t}</span></div>`;
Object.assign(OPS,{
  shopUI(){const p=document.getElementById('m-shop');if(!p||!p.querySelector('.s2'))return;
    p.querySelectorAll('.s2-g[data-gb]').forEach(g=>{const ev=this.gachaEv(g.dataset.gb),old=g.querySelector('.ops-ev');if(old)old.remove();if(!ev)return;const W=this.rates(ev),e=tParse(ev.end,true);
      const h=`<div class="ops-ev"><b>開催中</b><span>${esc(ev.title)}${e!=null?`（${eFmt(ev.end)}まで）`:''}</span>${ev.text?`<small>${nl(ev.text)}</small>`:''}<small>出る確率：${EQ.RN.map((n,i)=>`${n} ${W[i]}%`).join('・')}</small></div>`;
      const sub=g.querySelector('.s2-sub');if(sub)sub.insertAdjacentHTML('afterend',h);else g.insertAdjacentHTML('afterbegin',h)});
    const off=b=>{b.disabled=true;b.classList.add('off');b.innerHTML=`<span>${STOPTXT}</span>`};
    if(this.stopped('gacha')){p.querySelectorAll('.s2-g [data-n],.s2-g [data-v],.s2-g [data-ssr],.s2-g [data-a=sel]').forEach(off);
      const h=p.querySelector('.s2-head[data-sec=gacha]');if(h&&!p.querySelector('.ops-stop.g'))h.insertAdjacentHTML('afterend',banner('ガチャは お休みしています','g'))}
    if(this.stopped('shop')){p.querySelectorAll('[data-pay] .s2-btn,.s2-pk [data-b],.s2-rs [data-b]').forEach(off);
      p.querySelectorAll('.s2-crg .m-item,.s2-pp .m-item').forEach(it=>{it.classList.add('off');const pr=it.querySelector('.m-pr');if(pr)pr.textContent=STOPTXT});
      const s=p.querySelector('.s2');if(s&&!p.querySelector('.ops-stop.s'))s.insertAdjacentHTML('afterbegin',banner('ショップの購入は お休みしています（ガチャはべつ）','s'))}},
  exchUI(){const p=document.getElementById('m-exch');if(!p||!this.stopped('exchange'))return;const sc=p.querySelector('.ex-sc');if(sc&&!sc.querySelector('.ops-stop'))sc.insertAdjacentHTML('afterbegin',banner('交換所は お休みしています'));
    p.querySelectorAll('.ex-card').forEach(c=>{const x=(RANK.items||[]).find(z=>z.id===c.dataset.x);if(x&&x.tl&&RANK.xs.own(x.id))return;c.classList.add('off');const b=c.querySelector('.rk2-btn');if(b){b.classList.add('off');b.innerHTML=STOPTXT}})},
  rankUI(){const p=document.getElementById('m-rank');if(!p||!this.stopped('rank'))return;const t=p.querySelector('.rk2-test');if(t&&!p.querySelector('.ops-stop'))t.insertAdjacentHTML('afterend',banner('ランキング報酬は お休み中。再開したら まとめてわたす','r'))},
  dgUI(){const p=document.getElementById('m-dungeon'),c=p&&p.querySelector('.dg-card.cd');if(!c)return;const o=c.querySelector('.ops-off');
    if(this.stopped('chdg')){if(!o)c.insertAdjacentHTML('beforeend',`<div class="ops-off">${STOPTXT}</div>`)}else if(o)o.remove()},
  /* ホーム：プレゼントのボタン（左）・イベントの赤い点・お知らせの流れる文字 */
  homeUI(){const m=document.getElementById('meta');if(!m||m.style.display==='none')return;
    const side=m.querySelector('.m-side.l');if(side){const gs=this.gifts();let b=side.querySelector('[data-p=ogift]');
      if(!gs.length){if(b)b.remove()}else{if(!b){side.insertAdjacentHTML('beforeend',`<button class="m-sb ops-gb" data-p="ogift"><span class="m-med"><img src="${ICN.gift()}" alt=""></span><span class="m-lb">プレゼント</span><i class="m-dot"></i></button>`);
          b=side.querySelector('[data-p=ogift]');b.onclick=()=>{META.sfx();this.giftPop()}}
        const d=b.querySelector('.m-dot');if(d)d.style.display=this.giftLeft().length?'block':'none'}}
    const ev=m.querySelector('.m-side.r [data-p=event] .m-dot');if(ev)ev.style.display=this.unseen('ev')?'block':'none';
    const tk=m.querySelector('#m-home .h-tick');if(tk){const b=tk.querySelector('b');if(b)b.classList.toggle('ops-new',this.unseen('news'));this.tickHook(tk)}
    if(META.tab==='dungeon')this.dgUI()},
  /* お知らせの流れる文字：いつものヒントと、お知らせ・イベントを交互に。タップでお知らせの一覧 */
  tickList(){return this.events().map(e=>'【イベント】'+e.title).concat(this.news().map(n=>'【お知らせ】'+n.title))},
  tickHook(tk){const sp=tk.querySelector('span');if(!sp||sp._ops)return;sp._ops=1;let k=0,mine=false;
    tk.classList.add('ops-tk');tk.onclick=()=>{META.sfx();this.newsPop()};
    new MutationObserver(()=>{if(mine){mine=false;return}const L=this.tickList();if(!L.length)return;const i=k++;if(i%2)return;mine=true;sp.textContent=L[(i/2)%L.length]}).observe(sp,{childList:true,characterData:true,subtree:true})},
  period(x){const s=tParse(x.start),e=eFmt(x.end);return (s==null||Number.isNaN(s))&&!e?'':`${s!=null&&!Number.isNaN(s)?tFmt(s):''}〜${e?e+'まで':''}`},
  newsPop(){const E=this.events(),L=this.news();this.see('ev');this.see('news');try{this.homeUI()}catch(e){}
    const row=(tag,cls,x)=>`<div class="ops-nr"><div class="ops-nh"><i class="${cls}">${tag}</i><b>${esc(x.title)}</b></div>${x.text?`<div class="ops-nx">${nl(x.text)}</div>`:''}${this.period(x)?`<small>${this.period(x)}</small>`:''}</div>`;
    META.pop(`<div class="m-t">お知らせ</div><div class="ops-nl hb-scroll">${E.map(x=>row('イベント','e',x)).join('')}${L.map(x=>row('お知らせ','n',x)).join('')}${E.length||L.length?'':'<div class="m-note2">いまは お知らせはありません</div>'}</div>`)},
  giftPop(){const gs=this.gifts(),c=this.got(),left=this.giftLeft().length;
    META.pop(`<div class="m-t">プレゼント</div><div class="m-note2">運営からのプレゼント。1つにつき1回だけ受け取れる</div>
<div class="m-list hb-scroll ops-gl">${gs.map(g=>{const got=!!c[g.id],e=eFmt(g.end);return `<div class="m-row2${got?' off':''}"><div class="m-qn"><b class="ops-gt">${esc(g.title||'プレゼント')}</b>${g.text?`<small><br>${nl(g.text)}</small>`:''}<br>${chips(items(g.items),'s')}${e?`<small><br>${e}まで</small>`:''}</div><button class="m-buy s" data-g="${esc(g.id)}"${got?' disabled':''}>${got?'受取ずみ':'受け取る'}</button></div>`}).join('')||'<div class="m-note2">いまは プレゼントはありません</div>'}</div>
${left>1?'<button class="m-buy" data-a="all">まとめて受け取る</button>':''}`,
      d=>{d.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{if(b.disabled)return;b.disabled=true;const r=this.claim(b.dataset.g);d.remove();this.giftPop();
          if(!r){HUB.toast('もう受け取っている');return}snd('upgrade');HUB.toast('受け取った：'+rtxt(r))});
        const a=d.querySelector('[data-a=all]');if(a)a.onclick=()=>{if(a.disabled)return;a.disabled=true;const tot={};this.giftLeft().forEach(g=>{const r=this.claim(g.id);if(r)for(const k in r)tot[k]=(tot[k]||0)+r[k]});
          d.remove();this.giftPop();if(Object.keys(tot).length){snd('upgrade');HUB.toast('受け取った：'+rtxt(tot))}}})}
});

/* =================================================================== メニュー：購入履歴・バックアップ・エラーログ */
const UI={
  copy(t){const ok=()=>HUB.toast('コピーした');const fb=()=>{try{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;left:-9999px;top:0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}catch(e){HUB.toast('コピーできなかった')}};
    try{if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(t).then(ok,fb);else fb()}catch(e){fb()}},
  head(){return `ディメンション・ラビリンス ver.${VER}（セーブの形 ${window.SAVE_FMT||'?'}）／サーバー JP${LS.srv}／${tFmt(Date.now(),1)}\n端末：${navigator.userAgent}`},
  payPop(){const a=PAY.all().slice().reverse(),tot=a.reduce((s,x)=>s+(+x.yen||0),0);
    META.pop(`<div class="m-t">購入履歴</div><div class="m-note2">お金で買ったもの（いまはテスト購入）。<br>バックアップで元に戻しても消えない</div>
<div class="m-list hb-scroll ops-pl">${a.map(x=>`<div class="m-row2"><div class="m-qn">${esc(x.n)}<small><br>${tFmt(+x.t||0,1)}・JP${+x.srv||1}${x.test?'・テスト':''}</small></div><b class="m-v">¥${Math.round(x.yen).toLocaleString()}</b></div>`).join('')||'<div class="m-note2">まだ購入はありません</div>'}</div>
<div class="m-note2">合計 <b class="m-v">¥${Math.round(tot).toLocaleString()}</b>（${a.length}件）</div>${a.length?'<button class="m-buy s" data-a="cp">コピー</button>':''}`,
      d=>{const b=d.querySelector('[data-a=cp]');if(b)b.onclick=()=>{META.sfx();this.copy(`${this.head()}\n購入履歴（${a.length}件・合計 ¥${tot}）\n`+a.map(x=>`${tFmt(+x.t||0,1)}　${x.n}　¥${x.yen}　JP${x.srv}${x.test?'　テスト':''}　${x.id||''}`).join('\n'))}})},
  bakInfo(b){const k=b.keys||{},n=v=>{const x=+v;return isFinite(x)?x:0};return `クリスタル ${N(n(k.k52_cr))}・金貨 ${N(n(k.k52_gold))}`},
  bakPop(){const a=B.bakAll().slice().reverse();
    META.pop(`<div class="m-t">バックアップ</div><div class="m-note2">アップデートのあと はじめて開いたとき、<br>このサーバー（JP${LS.srv}）のデータを自動で保存している（新しい3つ）</div>
<div class="m-list hb-scroll ops-bl">${a.map((b,j)=>{const i=a.length-1-j;return `<div class="m-row2"><div class="m-qn">${tFmt(b.t,1)}<small><br>${esc(b.why||'')}${b.from?`（${esc(b.from)} のとき）`:''}<br>${this.bakInfo(b)}</small></div><button class="m-buy s" data-i="${i}">元に戻す</button></div>`}).join('')||'<div class="m-note2">まだバックアップはありません</div>'}</div>
<button class="m-buy s" data-a="now">いまのデータをバックアップ</button><div class="m-note2">購入履歴は、元に戻しても消えない</div>`,
      d=>{d.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{META.sfx();d.remove();this.askRestore(+b.dataset.i)});
        d.querySelector('[data-a=now]').onclick=()=>{META.sfx();const r=B.backup&&B.backup('手動',VER);d.remove();this.bakPop();HUB.toast(r?'バックアップした':'バックアップできなかった')}})},
  askRestore(i){const b=B.bakAll()[i];if(!b)return;if(META.inRun){HUB.toast('冒険中は元に戻せない（冒険を終えてから）');return}const after=PAY.after(b.t);
    META.pop(`<div class="m-t">元に戻す？</div><div class="m-note2"><b class="m-v">${tFmt(b.t,1)}</b> のデータにもどす。<br>${this.bakInfo(b)}</div>
<div class="m-note2">いまのデータは「もどす前」として、<br>バックアップに残る。</div>${after.length?`<div class="m-note2 ops-warn">このあとに買ったもの ${after.length}件は、もどしたデータには入っていない。<br>購入履歴には残っている。</div>`:''}
<div class="hb-acts"><button class="m-buy s ops-red" data-a="go">元に戻す</button><button class="m-buy s" data-a="no">やめる</button></div>`,
      d=>{d.querySelector('[data-a=no]').onclick=()=>{META.sfx();d.remove();this.bakPop()};
        d.querySelector('[data-a=go]').onclick=()=>{META.sfx();d.remove();if(!B.restore||!B.restore(i)){HUB.toast('元に戻せなかった');return}
          LS.set=function(){};LS.del=function(){};/* 読みなおすまで、なにも書かない（もどしたデータを上書きしない） */
          const v=document.createElement('div');v.className='m-modal';v.innerHTML='<div class="m-box fr"><div class="m-t">元に戻しています…</div></div>';META.el().appendChild(v);setTimeout(()=>location.reload(),300)}})},
  errPop(){const a=B.logRead().slice().reverse(),TY={error:'エラー',promise:'エラー',save:'セーブ',ops:'運営設定',boot:'起動'};
    META.pop(`<div class="m-t">エラーログ</div><div class="m-note2">うまく動かないときは「コピー」して、<br>Claude に貼りつけて見せてね（新しい50件）</div>
<div class="ops-el hb-scroll">${a.map(x=>`<div class="ops-er"><small>${tFmt(+x.t||0,1)}・${TY[x.type]||esc(x.type)}${x.n>1?`・×${x.n}`:''}</small><b>${esc(x.msg)}</b>${x.at?`<i>${esc(x.at)}</i>`:''}</div>`).join('')||'<div class="m-note2">エラーはありません</div>'}</div>
<div class="hb-acts"><button class="m-buy s" data-a="cp">コピー</button>${a.length?'<button class="m-buy s" data-a="clr">消す</button>':''}</div>`,
      d=>{d.querySelector('[data-a=cp]').onclick=()=>{META.sfx();this.copy(`${this.head()}\nエラーログ（${a.length}件・新しい順）\n`+(a.map(x=>`${tFmt(+x.t||0,1)} [${x.type}] ${x.msg}${x.at?' @ '+x.at:''}${x.n>1?` (×${x.n})`:''}（JP${x.srv||'?'}・ver.${x.v||'?'}）`).join('\n')||'（なし）'))};
        const c=d.querySelector('[data-a=clr]');if(c)c.onclick=()=>{if(!c.dataset.ok){c.dataset.ok='1';c.textContent='本当に消す';return}META.sfx();B.clearLog&&B.clearLog();d.remove();this.errPop()}})}
};
OPS.UI=UI;

/* =================================================================== つなぎ */
{const _pm=META.p_menu;META.p_menu=function(){const r=_pm.apply(this,arguments);try{const d=lastModal(),l=d&&d.querySelector('.m-mlist');
  if(l&&!l.querySelector('[data-a=ops-pay]')){const ref=l.querySelector('[data-a=title]');
    [['ops-news','お知らせ',()=>OPS.newsPop()],['ops-pay','購入履歴',()=>UI.payPop()],['ops-bak','バックアップ（元に戻す）',()=>UI.bakPop()],['ops-err','エラーログ',()=>UI.errPop()]].forEach(([a,t,f])=>{
      const b=document.createElement('button');b.className='m-mi ops-mi';b.dataset.a=a;b.textContent=t;l.insertBefore(b,ref||null);b.onclick=()=>{META.sfx();d.remove();f()}});
    d.querySelectorAll('.m-note2').forEach(v=>{if(/ver\./.test(v.textContent))v.textContent=`ディメンション・ラビリンス　ver.${VER}`})}}catch(e){}return r}}
{const _pe=META.p_event;if(typeof _pe==='function')META.p_event=function(){const r=_pe.apply(this,arguments);try{const E=OPS.events();OPS.see('ev');
  if(E.length){const d=lastModal(),t=d&&d.querySelector('.m-t');if(t)t.insertAdjacentHTML('afterend',`<div class="m-list ops-evl">${E.map(x=>`<div class="m-row2"><div class="m-qn"><b>${esc(x.title)}</b>${x.text?`<small><br>${nl(x.text)}</small>`:''}${OPS.period(x)?`<small><br>${OPS.period(x)}</small>`:''}</div><b class="m-v">開催中</b></div>`).join('')}</div>`)}}catch(e){}return r}}
{const _rs=META.r_shop;META.r_shop=function(){const r=_rs.apply(this,arguments);try{OPS.shopUI()}catch(e){B.log('error',e.message,'ops shopUI')}return r}}
if(typeof META.r_exch==='function'){const _re=META.r_exch;META.r_exch=function(){const r=_re.apply(this,arguments);try{OPS.exchUI()}catch(e){}return r}}
if(typeof META.r_rank==='function'){const _rr=META.r_rank;META.r_rank=function(){const r=_rr.apply(this,arguments);try{OPS.rankUI()}catch(e){}return r}}
if(typeof META.r_dungeon==='function'){const _rd=META.r_dungeon;META.r_dungeon=function(){const r=_rd.apply(this,arguments);try{OPS.dgUI()}catch(e){}return r}}
if(typeof META.r_chdg==='function'){const _rc=META.r_chdg;META.r_chdg=function(){if(!OPS.stopped('chdg'))return _rc.apply(this,arguments);const p=document.getElementById('m-chdg');if(!p)return _rc.apply(this,arguments);
  const nav=document.querySelector('#meta #m-nav [data-t=dungeon]');if(nav)nav.classList.add('on');
  p.innerHTML=`<div class="rk2 cd"><div class="rk2-hd"><button class="rk2-bk" aria-label="ダンジョンへもどる">‹</button><div class="rk2-tt"><b>専用ダンジョン</b><small>キャラごとのボス5体</small></div></div>${banner('専用ダンジョンは お休みしています。再開まで しばらくお待ちください','big')}</div>`;
  p.querySelector('.rk2-bk').onclick=()=>{this.sfx();this.go('dungeon')}}}
/* 下の点・ホームのボタン（1秒ごとに META.top → HUB.topExtra） */
{const _te=HUB.topExtra;HUB.topExtra=function(){_te.apply(this,arguments);try{OPS.homeUI()}catch(e){}}}
/* ホームに来たとき：新しいプレゼントのお知らせ（1回の起動で1回） */
{const _go=META.go;let told=false;META.go=function(t){const r=_go.apply(this,arguments);if(t==='home'&&!this.inRun&&!told&&OPS.giftLeft().length){told=true;setTimeout(()=>HUB.toast('プレゼントが届いています'),1300)}return r}}

/* =================================================================== 見た目 */
const st=document.createElement('style');st.id='opsCSS';st.textContent=`
#opsMaint,#opsTab{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:#0b0812 center/cover no-repeat;font-family:${typeof UIF!=='undefined'?UIF:'serif'};color:#f3e3b0}
#opsTab{background:rgba(8,5,14,.88)}
.om-box{width:min(86vw,360px);padding:24px 20px 16px;text-align:center;background:linear-gradient(#24183a,#120c1e);border:2px solid #c9a24a;border-radius:16px;box-shadow:0 0 40px rgba(201,162,74,.35);display:flex;flex-direction:column;align-items:center;gap:10px}
.om-t{font-size:26px;font-weight:900;color:#ffe9a8;letter-spacing:.12em;text-shadow:0 2px 0 #000,0 0 12px rgba(255,200,80,.6)}.om-t.s{font-size:18px;letter-spacing:0}
.om-m{font-size:14px;line-height:1.7;color:#fff}.om-u{font-size:14px;font-weight:900;color:#ffe08a;padding:3px 12px;border-radius:10px;background:rgba(255,220,120,.12);border:1px solid rgba(201,162,74,.6)}
.om-r{all:unset;cursor:pointer;margin-top:4px;padding:9px 30px;border-radius:22px;background:linear-gradient(#ffd86a,#c48a1c);color:#1a1020;font-weight:900;font-size:16px;box-shadow:0 3px 0 #6b4a10}
.om-box small{font-size:10px;color:#9a8fb0}
.ops-stop{display:flex;flex-direction:column;align-items:center;gap:1px;width:100%;max-width:400px;box-sizing:border-box;padding:6px 10px;margin:4px 0;border-radius:12px;border:2px solid #ff6a8a;background:rgba(90,16,40,.88);flex:none}
.ops-stop b{font-size:16px;color:#fff3a0;text-shadow:0 2px 0 #000;letter-spacing:.08em}.ops-stop span{font-size:11px;color:#fff;line-height:1.4;text-align:center}
.ops-stop.big{margin-top:30px;padding:24px 14px}.ops-stop.big b{font-size:24px}.ops-stop.big span{font-size:13px}
.ops-ev{display:flex;flex-direction:column;align-items:center;gap:1px;margin:3px 0;padding:4px 10px;border-radius:10px;border:1px solid #ffd84a;background:linear-gradient(90deg,rgba(122,16,48,.9),rgba(192,48,106,.9),rgba(122,16,48,.9));text-align:center}
.ops-ev b{font-size:11px;color:#1a1020;background:#ffe08a;border-radius:6px;padding:0 6px}.ops-ev span{font-size:14px;font-weight:900;color:#fff3a0;text-shadow:0 1px 2px #000}.ops-ev small{font-size:10px;color:#fff;line-height:1.4}
#meta .m-item.off{filter:grayscale(.7) brightness(.75)}
#m-dungeon .dg-card .ops-off{position:absolute;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;background:rgba(20,8,24,.62);color:#fff3a0;font-size:20px;font-weight:900;letter-spacing:.1em;text-shadow:0 2px 0 #000;border-radius:inherit;pointer-events:none}
#meta .ops-gb .m-med img{filter:drop-shadow(0 0 6px rgba(255,220,120,.7))}
.h-tick.ops-tk{cursor:pointer}.h-tick b.ops-new::after{content:'';display:inline-block;width:7px;height:7px;margin-left:4px;border-radius:50%;background:#ff3050;vertical-align:1px}
.ops-nl{display:flex;flex-direction:column;gap:6px;max-height:56vh;overflow-y:auto;text-align:left;min-width:min(80vw,320px);margin-top:6px}
.ops-nr{padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(201,162,74,.45)}
.ops-nh{display:flex;align-items:center;gap:6px}.ops-nh i{flex:none;font-style:normal;font-size:10px;font-weight:900;color:#1a1020;background:#ffd77a;border-radius:5px;padding:0 6px}.ops-nh i.e{background:#ff9ab0}
.ops-nh b{font-size:14px;color:#fff}.ops-nx{font-size:12px;line-height:1.6;color:#e8dcc0;margin-top:3px}.ops-nr small{display:block;font-size:10px;color:#cfc4e0;margin-top:2px}
.ops-evl{margin:6px 0}.ops-gt{color:#ffe9a8}
.ops-gl,.ops-pl,.ops-bl{max-height:50vh;overflow-y:auto;min-width:min(80vw,320px)}
.ops-gl .m-qn{text-align:left}.ops-gl .hb-rws{justify-content:flex-start;margin-top:3px}
.ops-el{display:flex;flex-direction:column;gap:5px;max-height:52vh;overflow-y:auto;text-align:left;min-width:min(80vw,330px);margin:6px 0}
.ops-er{padding:5px 8px;border-radius:8px;background:rgba(255,255,255,.05);border-left:3px solid #ff6a8a;display:flex;flex-direction:column;gap:1px;word-break:break-all}
.ops-er small{font-size:10px;color:#cfc4e0}.ops-er b{font-size:12px;color:#fff}.ops-er i{font-style:normal;font-size:10px;color:#9fd0ff}
.ops-warn{color:#ffb3c4!important}
#meta .ops-red{background:linear-gradient(#ff8a9a,#c0304a)!important;color:#fff!important}
#meta .m-mi.ops-mi{padding:7px 30px!important;font-size:14px!important}
`;document.head.appendChild(st);

/* =================================================================== はじめ */
try{TAB.init()}catch(e){}
try{maintUI()}catch(e){}
OPS.load();
setInterval(()=>{try{OPS.refresh(false)}catch(e){}},30000);/* 時間で始まる・終わるもの */
setInterval(()=>{OPS.load()},5*6e4);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-OPS.last>6e4)OPS.load()});
})();
