/* meta/rank.js ― 五界の札使い 2026-12-12「サーバー・ランキング・交換所」
   ・サーバー：JP1・JP2・JP3…（1つ3,000人まで。いちばん新しいサーバーがいっぱいになると、次がひらく）
     サーバーを変えると、そこでは新しいデータで始まる。前のサーバーにもどれば、そのデータのつづき。
     セーブの分け方は card-dungeon.html の LS（JP1＝今までのキー、JP2から先は "s2:k52_…"）。いまいるサーバーは k52srv。
     本物のサーバーはまだ無いので、サーバーの数と人数は日付から決まる「仮」。
   ・ランキング（サーバーごと・毎週）：戦闘力／ダンジョン突破／道化師の塔。月曜0時（日本時間）に集計して、先週の報酬をわたす。
     ほかのプレイヤーは仮（サーバーと週で決まる名前と記録。あなたの週のはじめの記録のまわりにちらばる）。
   ・報酬：クリスタル＋「栄光のかけら」（交換所で使う。とてもめずらしい）
   ・交換所：SSR確定券・UP装備選択券・SSR装備+5・ペット・加護・キャラ解放・称号（ランキングで名前の横に出る）など。月ごと／1回だけの回数つき
   絵は描かない：まだ無い絵（ic_glory 栄光のかけら・md_1〜3 順位メダル・ic_title 称号）は既存の ChatGPT 画像で代用（PIC の2つ目以降）。
   meta/shop.js のあとに読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined'||!window.HUB||typeof LS==='undefined'||typeof EQ==='undefined')return;
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=k&&IMG(k);if(s)return s}return ''};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const DAY=864e5,HR=36e5,JST=9*HR,WEEK=7*DAY;
/* 決まった種から、いつも同じ並びの乱数 */
const RNG=s=>{let a=s>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const HASH=(...a)=>{let h=2166136261;const s=a.join('|');for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const md=t=>{const d=new Date(t+JST);return(d.getUTCMonth()+1)+'/'+d.getUTCDate()};
const GLN='栄光のかけら';
const ICN={gl:()=>PIC('ic_glory','it_12'),cr:()=>PIC('cr_1'),title:()=>PIC('ic_title','it_11')};
const chips=(r,cls)=>`<span class="hb-rws ${cls||''}">${r.cr?`<span class="hb-rw"><img src="${ICN.cr()}" alt=""><b>${N(r.cr)}</b></span>`:''}${r.gl?`<span class="hb-rw"><img src="${ICN.gl()}" alt=""><b>${N(r.gl)}</b></span>`:''}</span>`;
try{if(localStorage.getItem('k52srv')==null)localStorage.setItem('k52srv',String(LS.srv||1))}catch(e){}

/* =================================================================== サーバー（仮） */
const SRV={
  CAP:3000,OPEN:Date.UTC(2026,10,30,15),/* JP1 がひらいた日：2026-12-01 0:00（日本時間） */
  NM:['はじまりの国','星の丘','月の湖','花の都','風の谷','雪の里','炎の山','海の港','森の砦','空の島','砂の街','虹の橋'],
  ST:{full:'満員',new:'新',busy:'混雑',ok:'快適'},
  nm(n){return this.NM[(n-1)%this.NM.length]},
  full(n){return 'JP'+n+' '+this.nm(n)},
  /* d日目にはじめた人数（仮）：最初は多く、だんだん落ちつく */
  day(d){return Math.max(120,Math.round(280+950*Math.exp(-d/5)+(RNG(HASH('jp-day',d))()-.5)*160))},
  calc(t){t=t||Date.now();const x=Math.max(.4,(t-this.OPEN)/DAY),D=Math.min(3650,Math.floor(x)),open=[this.OPEN];let tot=0;
    for(let d=0;d<=D;d++){const s=this.day(d),add=d<D?s:s*(x-D);let need=open.length*this.CAP;while(tot+add>=need){open.push(this.OPEN+(d+(need-tot)/s)*DAY);need+=this.CAP}tot+=add}
    return{tot:Math.floor(tot),open}},
  list(){const c=this.calc(),n=Math.max(c.open.length,LS.srv),now=Date.now(),out=[];
    for(let i=1;i<=n;i++){const fill=Math.max(0,Math.min(this.CAP,c.tot-(i-1)*this.CAP)),op=c.open[i-1]||now,nw=i===c.open.length||now-op<7*DAY;
      out.push({n:i,fill,open:op,st:fill>=this.CAP?'full':nw?'new':fill>=this.CAP*.7?'busy':'ok',has:i===LS.srv||LS.has(i),me:i===LS.srv})}
    return out},
  pop(){const L=this.list().reverse();
    META.pop(`<div class="m-t">サーバー</div><div class="m-note2">いま：<b class="m-v">${this.full(LS.srv)}</b></div>
<div class="m-list hb-scroll sv-list">${L.map(s=>{const dis=!s.me&&s.st==='full'&&!s.has;return `<button class="sv-row${s.me?' me':''}" data-s="${s.n}"${dis?' disabled':''}><span class="sv-nm"><b>JP${s.n}</b><small>${this.nm(s.n)}</small></span><i class="sv-bd ${s.st}">${this.ST[s.st]}</i><span class="sv-in"><small>${N(s.fill)} / ${N(this.CAP)}人</small><small>ここでのデータ：<em class="${s.has?'':'no'}">${s.has?'あり':'なし'}</em></small>${s.me?'<u>いまここ</u>':dis?'<small>満員：新しく始められない</small>':''}</span></button>`}).join('')}</div>
<div class="m-note2">サーバーごとに、べつのデータで遊ぶ。<br>前のサーバーにもどれば、そのつづきから。<br>1つのサーバーは ${N(this.CAP)}人まで。いっぱいになると次がひらく。</div><div class="rk2-test">いまはテスト：サーバーと人数は仮</div>`,
      d=>d.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const n=+b.dataset.s;if(n===LS.srv||b.disabled)return;META.sfx();d.remove();this.ask(n)}))},
  ask(n){if(META.inRun){HUB.toast('冒険中はうつれない（冒険を終えてから）');return}const has=LS.has(n),me=LS.srv;
    META.pop(`<div class="m-t">JP${n} にうつる？</div><div class="m-note2"><b class="m-v">${this.full(n)}</b></div>
<div class="m-note2">${has?'このサーバーのデータの <b>つづきから</b> 遊ぶ。':'このサーバーでは <b>新しいデータで最初から</b> 始まる。'}<br>いまのデータ（JP${me}）は消えない。<br>JP${me} にもどれば、つづきから遊べる。</div>
<div class="hb-acts"><button class="m-buy s" data-a="go">うつる</button><button class="m-buy s" data-a="no">やめる</button></div>`,
      d=>{d.querySelector('[data-a=no]').onclick=()=>{META.sfx();d.remove();this.pop()};d.querySelector('[data-a=go]').onclick=()=>{META.sfx();d.remove();this.move(n)}})},
  move(n){try{localStorage.setItem('k52srv',String(n))}catch(e){HUB.toast('うつれなかった');return}
    const v=document.createElement('div');v.className='m-modal';v.innerHTML=`<div class="m-box fr"><div class="m-t">JP${n} に接続中…</div></div>`;META.el().appendChild(v);setTimeout(()=>location.reload(),500)}
};
window.SERVER=SRV;

/* =================================================================== ランキング（サーバーごと・毎週） */
const BD=[
  {id:'pw',n:'戦闘力',min:500,sp:1,f:v=>N(v),sub:'いちばん強いキャラの戦闘力'},
  {id:'dg',n:'ダンジョン突破',min:6,sp:.8,f:v=>{v=Math.max(0,Math.floor(v));return `Lv${Math.floor(v/15)+1}`+(v%15?`・${v%15}階`:'')},sub:'ダンジョンLvと、そこでの最高階層'},
  {id:'tw',n:'道化師の塔',min:4,sp:1,f:v=>`${N(v)}階`,sub:'道化師の塔の最高階'}];
const TIER=[[1,'1位',{cr:500,gl:30}],[3,'2〜3位',{cr:300,gl:20}],[10,'4〜10位',{cr:200,gl:12}],[50,'11〜50位',{cr:100,gl:6}],[100,'51〜100位',{cr:50,gl:3}],[1e9,'参加賞（101位から）',{cr:20,gl:1}]];
/* 順位 → 週のはじめのあなたの記録の何倍か（ほかのプレイヤーのちらばり） */
const CURVE=[[1,2.3],[3,1.95],[10,1.55],[50,1.12],[100,.86],[150,.5]],NB=150,SHOW=100;
const curve=rk=>{for(let i=1;i<CURVE.length;i++){const[a,x]=CURVE[i-1],[b,y]=CURVE[i];if(rk<=b)return x+(y-x)*(rk-a)/(b-a)}return CURVE[CURVE.length-1][1]};
const TL={t1:'札の挑戦者',t2:'塔の征服者',t3:'迷宮の覇者',t4:'五界の伝説'};
/* ほかのプレイヤーの名前（仮） */
const NA=['ミナト','カエデ','ソラ','リク','ユイ','ハルト','アオイ','レン','ヒナ','タクミ','サクラ','コウ','ミオ','ユウマ','ツバサ','ナギ','ルカ','シオン','イブキ','カナタ','モモ','ジン','セナ','トワ','ヨル','アカリ','キリ','マオ','ユキ','ヒカル','たろう','はるか','ゆうき','みさき','けんた','あやね','しゅん','りん','なっちゃん','こはる','ぽんた','まめ','すず','くろ','しろ','ちび','ぴよ','もち'];
const NK=['月影','黒猫','白銀','紅葉','蒼天','雪風','疾風','夜桜','朧月','烈火','星屑','神楽','時雨','陽炎','紫苑','琥珀','翡翠','鈴蘭','桜花','雷鳴','銀狼','金魚','焔','雅','凛'];
const SF=['','','','','','','@毎日','★','☆','2号','改','さん','丸','00','7','99','の札使い','（社会人）','♪','ちゃん','様','（無課金）'];

const RK={tab:'pw',
  now(){return Date.now()},
  wk(t){return Math.floor(((t==null?this.now():t)+JST-4*DAY)/WEEK)},/* 月曜0時（日本時間）で切りかわる */
  ws(w){return w*WEEK+4*DAY-JST},
  prog(w){return Math.max(0,Math.min(1,(this.now()-this.ws(w))/WEEK))},
  left(){const ms=Math.max(0,this.ws(this.wk()+1)-this.now()),d=Math.floor(ms/DAY),h=Math.floor(ms%DAY/HR),m=Math.floor(ms%HR/6e4);return d?`あと${d}日${h}時間`:h?`あと${h}時間${m}分`:`あと${Math.max(1,m)}分`},
  month(){const d=new Date(this.now()+JST);return d.getUTCFullYear()+'-'+(d.getUTCMonth()+1)},
  /* ---- 自分の記録 ---- */
  score(id){try{
    if(id==='pw'){let m=0;Object.keys(CHARS).forEach(k=>{if(!META.locked(k))m=Math.max(m,+HUB.power(k)||0)});return Math.round(m)}
    if(id==='dg'){const L=Math.max(1,Math.min(75,Math.floor(+LS.get('k52_dlv')||1))),f=Math.max(0,Math.min(15,Math.floor(+(HUB.bestLv()||{})[L]||0)));return(L-1)*15+f}
    if(id==='tw')return Math.max(0,Math.floor(+HUB.tw().best||0))}catch(e){}return 0},
  scores(){const o={};BD.forEach(b=>o[b.id]=this.score(b.id));return o},
  st(){const o=J('k52_rk',null);return o&&typeof o==='object'&&o.base&&o.best?o:null},
  /* 週の記録を残す。週が変わっていたら、先週の順位で報酬をわたす（1回だけ） */
  sync(){const w=this.wk(),cur=this.scores();let o=this.st();
    if(!o){SV('k52_rk',{w,base:cur,best:Object.assign({},cur)});return null}
    if(o.w!==w){let res=null;
      if(o.w<w&&o.paid!==o.w){res=this.settle(o);HUB.add({cr:res.cr});GL.add(res.gl)}
      const n={w,base:cur,best:Object.assign({},cur),paid:res?o.w:o.paid};if(res)n.msg=res;else if(o.msg)n.msg=o.msg;
      SV('k52_rk',n);return res}
    let ch=false;BD.forEach(b=>{if(cur[b.id]>(+o.best[b.id]||0)){o.best[b.id]=cur[b.id];ch=true}});if(ch)SV('k52_rk',o);return null},
  settle(o){const pop=this.popN(),res={w:o.w,cr:0,gl:0,rows:[]};
    BD.forEach(b=>{const me=Math.max(0,+o.best[b.id]||0),L=this.list(b.id,o.w,+o.base[b.id]||0,1),r=this.rankOf(L,me,pop),t=r?this.tier(r):null;
      res.rows.push({id:b.id,v:me,r,t:t?t[1]:'',cr:t?t[2].cr:0,gl:t?t[2].gl:0});if(t){res.cr+=t[2].cr;res.gl+=t[2].gl}});
    return res},
  tier(r){return TIER.find(t=>r<=t[0])},
  popN(){const s=SRV.list().find(x=>x.me);return Math.max(300,s?s.fill:SRV.CAP)},
  /* ---- ほかのプレイヤー（仮）：サーバーで名前、サーバー＋週＋ランキングで記録が決まる ---- */
  pool(){const s=LS.srv;if(this._pl&&this._pl.s===s)return this._pl.a;const r=RNG(HASH('names',s)),pk=a=>a[Math.floor(r()*a.length)],set=new Set();let g=0;
    while(set.size<240&&g++<6000){const x=r();set.add(x<.55?pk(NA)+pk(SF):x<.85?pk(NK)+pk(SF):pk(NK)+pk(NA))}
    this._pl={s,a:[...set]};return this._pl.a},
  bots(id,w,base){const B=BD.find(b=>b.id===id)||BD[0];base=Math.max(B.min,+base||0);const key=[LS.srv,id,w,base].join('|');this._bc=this._bc||{};if(this._bc[key])return this._bc[key];
    const r=RNG(HASH('bots',LS.srv,w,id)),P=this.pool().slice(),ks=Object.keys(CHARS),tk=Object.keys(TL),out=[];
    for(let i=P.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[P[i],P[j]]=[P[j],P[i]]}
    for(let i=0;i<NB;i++){let m=curve(i+1)*(1+(r()-.5)*.08);m=Math.max(.05,1+(m-1)*B.sp);const k=ks[Math.floor(r()*ks.length)],g=.02+r()*.12,t=r();
      out.push({n:P[i%P.length],k,b:base*m,g,tl:i<6&&t<.5?tk[Math.floor(t*2*tk.length)%tk.length]:''})}
    return this._bc[key]=out},
  /* p：週のどこまで進んだか（0〜1）。ほかのプレイヤーも週のあいだに少しずつのびる */
  list(id,w,base,p){return this.bots(id,w,base).map(b=>({n:b.n,k:b.k,tl:b.tl,v:Math.max(0,Math.round(b.b*(1+b.g*p)))})).sort((a,b)=>b.v-a.v)},
  rankOf(L,me,pop){if(!(me>0))return 0;let r=1;for(const b of L)if(b.v>me)r++;
    if(r>L.length&&L.length){const lo=L[L.length-1].v||1;r=L.length+1+Math.floor(Math.max(0,1-me/lo)*Math.max(0,(pop||SRV.CAP)-L.length-1)*.9)}return r},
  /* ---- 先週の報酬（ホームにもどったときに1回だけ） ---- */
  msgPop(n){n=n||0;const o=this.st(),m=document.getElementById('meta');if(!o||!o.msg||!m||META.inRun||m.style.display==='none')return;
    if(m.classList.contains('title')||m.querySelector('.m-modal')){if(n<40)setTimeout(()=>this.msgPop(n+1),1500);return}
    const x=o.msg;delete o.msg;SV('k52_rk',o);snd('upgrade');
    META.pop(`<div class="m-t">先週のランキング報酬</div><div class="m-note2">${SRV.full(LS.srv)}・${md(this.ws(x.w))}〜${md(this.ws(x.w)+6*DAY)}</div>
<div class="m-list">${(x.rows||[]).map(y=>{const b=BD.find(z=>z.id===y.id)||{n:y.id,f:v=>v};return `<div class="m-row2"><div class="m-qn">${b.n}<small><br>${y.r?`<b class="m-v">${N(y.r)}位</b>　記録 ${b.f(y.v)}`:'記録なし'}</small></div>${y.r?chips(y,'s'):''}</div>`}).join('')}</div>
<div class="m-note2">報酬をプレゼントした！</div>${chips(x,'big')}
<div class="hb-acts"><button class="m-buy s" data-a="ok">OK</button><button class="m-buy s" data-a="ex">交換所へ</button></div><div class="rk2-test">いまはテスト：ほかのプレイヤーは仮</div>`,
      d=>{d.querySelector('[data-a=ok]').onclick=()=>{META.sfx();d.remove()};d.querySelector('[data-a=ex]').onclick=()=>{META.sfx();d.remove();ensure();META.go('exch')}})},
  rwPop(){META.pop(`<div class="m-t">ランキング報酬</div><div class="m-note2">毎週 月曜0時（日本時間）に集計。<br>3つのランキングで、それぞれもらえる</div>
<div class="m-list">${TIER.map(t=>`<div class="m-row2"><div class="m-qn">${t[1]}</div>${chips(t[2],'s')}</div>`).join('')}</div>
<div class="m-note2">記録がない（0）ランキングは、報酬なし。<br>${GLN}は「交換所」で使う（とてもめずらしい）</div><div class="rk2-test">いまはテスト：ほかのプレイヤーは仮</div>`)}
};
window.RANK=RK;

/* =================================================================== 栄光のかけら・交換所 */
const GL={n(){return Math.max(0,Math.floor(+LS.get('k52_glory')||0))},add(v){LS.set('k52_glory',String(Math.max(0,this.n()+Math.round(+v||0))))}};
RK.gl=GL;
/* 交換の回数：n＝今月（毎月1日にもどる）、l＝これまでの合計、t＝つけている称号 */
const XS={
  get(){const o=J('k52_rkx',{})||{},m=RK.month();if(o.m!==m){o.m=m;o.n={}}o.n=o.n&&typeof o.n==='object'?o.n:{};o.l=o.l&&typeof o.l==='object'?o.l:{};o.t=typeof o.t==='string'?o.t:'';return o},
  used(x){const o=this.get();return +((x.lim[0]==='m'?o.n:o.l)[x.id])||0},
  left(x){return Math.max(0,x.lim[1]-this.used(x))},
  count(x){const o=this.get();if(x.lim[0]==='m')o.n[x.id]=(+o.n[x.id]||0)+1;o.l[x.id]=(+o.l[x.id]||0)+1;SV('k52_rkx',o)},
  own(id){return(+this.get().l[id]||0)>0},
  tl(){const t=this.get().t;return TL[t]&&this.own(t)?t:''},
  wear(id){const o=this.get();o.t=id&&o.t!==id?id:'';SV('k52_rkx',o)}};
RK.xs=XS;
const EQS=['weapon','head','body','hands','feet','ring','deck'];
const eqSSR=s=>EQ.inv().filter(x=>x.s===s&&x.r===3).sort((a,b)=>(b.lv||0)-(a.lv||0))[0]||null;
const eqSt=s=>{const it=eqSSR(s);return{own:!!it,lv:it?(it.lv||0):0,max:!!it&&(it.lv||0)>=EQ.MAXLV}};
/* SSR を +lv で。持っていれば、その装備を +lv 強化（最大まで） */
const eqGive=(s,lv)=>{const v=EQ.inv(),it=v.filter(x=>x.s===s&&x.r===3).sort((a,b)=>(b.lv||0)-(a.lv||0))[0];
  if(it){if((it.lv||0)>=EQ.MAXLV)return null;it.lv=Math.min(EQ.MAXLV,(it.lv||0)+lv);EQ.saveInv(v);return it}
  const a=EQ.add(s,3),v2=EQ.inv(),x=v2.find(y=>y.u===a.u);if(x){x.lv=Math.min(EQ.MAXLV,lv);EQ.saveInv(v2)}return x||a};
const eqRes=(s,lv)=>{const it=eqGive(s,lv);return it?{t:`${EQ.NM[s][3]} +${it.lv}`,img:META.eqIc({s,r:3}),sub:`${EQ.sname?EQ.sname(s):s}・SSR　「装備」タブで付けられる`}:null};
/* 2026-12-12：主役は道化師の塔でだけ解放する（ランキングの交換所の「キャラ解放」はなくした） */
const locked=()=>[];
const X=[
  {id:'ssr',sec:0,n:'SSR確定券',d:'ガチャで SSR が必ず1つ出る券',ic:()=>PIC('ic_ssr','ic_ticket','it_buff'),c:60,lim:['m',2],ok:()=>!!window.GACHA,why:'いまは使えない',
    give(){const G=window.GACHA,o=G.st();o.ssr=(+o.ssr||0)+1;G.save(o);return{t:'SSR確定券 ×1',sub:'ショップのガチャで使える'}}},
  {id:'sel',sec:0,n:'UP装備選択券',d:'いまのUP装備（SSR）から、好きな1つをえらべる券',ic:()=>{let s='weapon';try{s=HUB.upSlots()[0]}catch(e){}return PIC('eq_'+s+'_3','ic_ticket')},c:120,lim:['m',1],
    give(){const g=J('k52_gacha',{})||{};g.selT=(+g.selT||0)+1;SV('k52_gacha',g);return{t:'UP装備選択券 ×1',sub:'ショップの装備召喚の「選択券」でも使える',btn:'いま えらぶ',go:()=>{try{HUB.selPop()}catch(e){}}}}},
  {id:'eq',sec:0,n:'SSR装備 +5',d:'好きな部位の SSR装備を、+5 で。<br>持っている部位なら、その装備が +5 強くなる',ic:()=>PIC('eq_weapon_3'),c:150,lim:['m',1],pick:'eq',ok:()=>EQS.some(s=>!eqSt(s).max),why:'ぜんぶ最大まで強化ずみ',
    give(s){return EQS.includes(s)?eqRes(s,5):null}},
  {id:'pet',sec:0,get n(){return EQ.NM.pet[3]+' +5'},get d(){return `SSRペット「${EQ.NM.pet[3]}」を +5 で。<br>持っていれば +5 強くなる`},ic:()=>PIC('eq_pet_3'),c:200,lim:['l',1],ok:()=>!eqSt('pet').max,why:'最大まで強化ずみ',
    give(){return eqRes('pet',5)}},
  {id:'bless',sec:0,get n(){return((EQ.NM.bless||[])[3]||'世界の加護')+' +5'},get d(){return `SSRの加護「${(EQ.NM.bless||[])[3]||'世界の加護'}」を +5 で。<br>持っていれば +5 強くなる`},ic:()=>META.eqIc({s:'bless',r:3}),c:200,lim:['l',1],ok:()=>!!EQ.NM.bless&&!eqSt('bless').max,why:'最大まで強化ずみ',
    give(){return eqRes('bless',5)}},
  {id:'ch',sec:0,n:'キャラ解放',d:'まだ仲間になっていないキャラを、1人えらんで解放',ic:()=>{const k=locked()[0]||'mahjong';return PIC(CHR.mo(k,'idle'),CHARS[k]&&CHARS[k].img)},chain:1,c:300,lim:['l',4],pick:'ch',ok:()=>locked().length>0,why:'もう全員 解放ずみ',
    give(k){if(!CHARS[k]||!META.locked(k))return null;LS.set('k52_ch_'+k,'1');return{t:`${CHARS[k].n}（${CHARS[k].t}）を解放！`,img:PIC(CHR.mo(k,'idle'),CHARS[k].img),sub:'冒険でえらべるようになった'}}},
  ...[['t1',40],['t2',100],['t3',100],['t4',400]].map(([id,c])=>({id,sec:1,tl:1,n:'称号「'+TL[id]+'」',d:'ランキングで、名前の横に出る称号',ic:ICN.title,c,lim:['l',1],
    give(){const o=XS.get();o.t=id;SV('k52_rkx',o);return{t:`称号「${TL[id]}」`,img:ICN.title(),sub:'ランキングで名前の横に出る（いま つけた）'}}})),
  {id:'tix',sec:2,n:'召喚札 ×5',d:'ガチャ1回に1まい使える',ic:()=>PIC('ic_ticket','it_buff'),c:15,lim:['m',3],give(){HUB.add({ticket:5});return{t:'召喚札 ×5'}}},
  {id:'stone',sec:2,n:'強化石 ×60',d:'装備の強化に使う',ic:()=>PIC('ic_stone','ic_fuse'),c:10,lim:['m',3],give(){HUB.add({stone:60});return{t:'強化石 ×60'}}}
];
RK.items=X;
const limTxt=(x,left)=>x.lim[0]==='m'?(left?`今月あと${left}回`:'今月はおわり'):x.lim[1]>1?(left?`あと${left}回`:'交換ずみ'):(left?'1回だけ':'交換ずみ');
const EX={
  ask(x){const g=GL.n(),left=XS.left(x),ok=!x.ok||x.ok();
    if(x.tl&&XS.own(x.id)){const on=XS.tl()===x.id;
      META.pop(`<div class="m-t">称号</div><div class="ex-tlbig">${TL[x.id]}</div><div class="m-note2">${on?'いま つけている':'持っている'}<br>ランキングで、名前の横に出る</div><button class="m-buy" data-a="w">${on?'はずす':'つける'}</button>`,
        d=>{d.querySelector('[data-a=w]').onclick=()=>{META.sfx();XS.wear(x.id);d.remove();if(META.tab==='exch')META.r_exch()}});return}
    const can=left>0&&ok&&g>=x.c,lbl=!ok?'交換できない':left<1?'回数がない':g<x.c?GLN+'が足りない':x.pick?'えらぶ':'交換する';
    META.pop(`<div class="m-t">${x.tl?'称号':x.n}</div>${x.tl?`<div class="ex-tlbig">${TL[x.id]}</div>`:`<img class="m-big s" src="${x.ic()}" alt="">`}<div class="m-note2">${x.d}</div>
<div class="m-p"><img src="${ICN.gl()}" alt="">${N(x.c)}</div><div class="m-note2">${limTxt(x,left)}${x.lim[0]==='m'?'（毎月1日にもどる）':''}<br>持っている${GLN}：${N(g)}</div>${!ok&&x.why?`<div class="m-note2">${x.why}</div>`:''}
<button class="m-buy" data-a="ok"${can?'':' disabled'}>${lbl}</button>`,
      d=>{d.querySelector('[data-a=ok]').onclick=()=>{if(!can)return;META.sfx();d.remove();if(x.pick)this.pick(x);else this.buy(x)}})},
  pick(x){let body='';
    if(x.pick==='eq')body=EQS.map(s=>{const t=eqSt(s);return `<button class="ex-pi" data-v="${s}"${t.max?' disabled':''}><img src="${META.eqIc({s,r:3})}" alt=""><b>${EQ.NM[s][3]}</b><small>${t.max?'最大まで強化ずみ':t.own?`持っている → +${Math.min(EQ.MAXLV,t.lv+5)}`:'新しく手に入る（+5）'}</small></button>`}).join('');
    else body=locked().map(k=>`<button class="ex-pi" data-v="${k}" style="--c:${CHARS[k].col}"><img src="${PIC(CHR.mo(k,'idle'),CHARS[k].img)}" alt=""><b>${CHARS[k].n}</b><small>${CHARS[k].t}</small></button>`).join('');
    META.pop(`<div class="m-t">${x.pick==='eq'?'SSR装備をえらぶ':'解放するキャラをえらぶ'}</div><div class="m-note2">えらぶと、すぐ交換する（${GLN} ${N(x.c)}）</div><div class="ex-pk">${body}</div>`,
      d=>d.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{if(b.disabled)return;META.sfx();d.remove();this.buy(x,b.dataset.v)}))},
  buy(x,arg){if(XS.left(x)<1||GL.n()<x.c||(x.ok&&!x.ok())){HUB.toast('交換できない');return}
    let r=null;try{r=x.give(arg)}catch(e){r=null}if(!r){HUB.toast('交換できない');return}
    GL.add(-x.c);XS.count(x);snd('upgrade');try{META.top()}catch(e){}
    if(META.tab==='exch')META.r_exch();
    META.pop(`<div class="m-t">交換しました！</div><img class="m-big s" src="${r.img||x.ic()}" alt="">${x.tl?`<div class="ex-tlbig">${TL[x.id]}</div>`:''}<div class="m-note2"><b>${r.t}</b>${r.sub?`<br>${r.sub}`:''}</div>
<div class="m-note2">のこりの${GLN}：${N(GL.n())}</div>${r.btn?`<button class="m-buy s" data-a="go">${r.btn}</button>`:''}`,
      d=>{const b=d.querySelector('[data-a=go]');if(b)b.onclick=()=>{META.sfx();d.remove();r.go()}})}
};
RK.ex=EX;

/* =================================================================== 画面 */
function ensure(){const m=META.el();if(!m)return;const fx=m.querySelector('#m-fx');
  ['rank','exch'].forEach(t=>{if(!m.querySelector('#m-'+t)){const d=document.createElement('div');d.className='m-page';d.id='m-'+t;d.style.animation='none';m.insertBefore(d,fx||null)}})}
/* ChatGPT のボタン・枠：絵が読み込まれてから1回だけ CSS にする */
function artCSS(){if(document.getElementById('rankArt')||!IMG('bt_gold'))return;const u=k=>`url(${IMG(k)})`,s=document.createElement('style');s.id='rankArt';
  s.textContent=`#meta .rk2-btn.rk2-btn{background:none!important;border-radius:0!important}
#meta .rk2-btn.gold{border-image-source:${u('bt_gold')}!important}
#meta .rk2-btn.blue{border-image-source:${u('bt_blue')}!important}
#meta .rk2-btn.pink{border-image-source:${u('bt_pink')}!important}
#meta .rk2-btn.off,#meta .rk2-btn:disabled{border-image-source:${u('bt_off')}!important}
.ex-head.ex-head{background-image:${u('fr_head')}}
.ex-card.ex-card{background-image:${u('fr_card')};background-color:transparent;border:0;border-radius:0}
#meta .sv-pill.sv-pill{background-image:${u('fr_pill')}!important;border:0!important}`;document.head.appendChild(s)}

const row=(b,x,rk)=>`<div class="rk2-row${x.me?' me':''}${rk&&rk<=3?' t'+rk:''}"><b class="rk2-n">${rk?(rk<=3&&IMG('md_'+rk)?`<img src="${IMG('md_'+rk)}" alt="${rk}位">`:N(rk)):'―'}</b><img class="rk2-av" src="${PIC(CHARS[x.k]&&CHARS[x.k].img,'ic_who')}" alt=""><span class="rk2-nm">${x.n}${x.tl&&TL[x.tl]?`<em class="rk2-tl">${TL[x.tl]}</em>`:''}</span><b class="rk2-v">${x.me&&!(x.v>0)?'記録なし':b.f(x.v)}</b></div>`;
META.r_rank=function(){artCSS();ensure();const p=document.getElementById('m-rank');if(!p)return;try{RK.sync()}catch(e){}
  const w=RK.wk(),cur=RK.scores(),o=RK.st()||{base:cur,best:cur},b=BD.find(x=>x.id===RK.tab)||BD[0],me=Math.max(0,+o.best[b.id]||0,cur[b.id]||0),pop=RK.popN();
  const L=RK.list(b.id,w,+o.base[b.id]||0,RK.prog(w)),r=RK.rankOf(L,me,pop),meRow={n:'あなた',k:HUB.fk(),tl:XS.tl(),v:me,me:1},t=r?RK.tier(r):null;
  const comb=L.slice();if(r>0&&r<=L.length+1)comb.splice(r-1,0,meRow);
  let rows='';for(let i=0;i<Math.min(SHOW,comb.length);i++)rows+=row(b,comb[i],i+1);if(r>SHOW)rows+=`<div class="rk2-gap">︙</div>`+row(b,meRow,r);
  p.dataset.w=w;
  p.innerHTML=`<div class="rk2">
<div class="rk2-hd"><button class="rk2-bk" aria-label="もどる">‹</button><div class="rk2-tt"><b><img src="${PIC('ic_rank')}" alt="">ランキング</b><button class="rk2-sv" data-a="sv">${SRV.full(LS.srv)} ▸</button></div><div class="rk2-cd"><small>集計まで</small><b>${RK.left()}</b></div></div>
<div class="hb-tabs rk2-tabs">${BD.map(x=>`<button data-b="${x.id}" class="${x.id===b.id?'on':''}">${x.n}</button>`).join('')}</div>
<div class="rk2-test">いまはテスト：ほかのプレイヤーは仮</div>
<div class="rk2-sub">${b.sub}・今週（${md(RK.ws(w))}〜${md(RK.ws(w)+6*DAY)}）の最高記録</div>
<div class="rk2-list">${rows}</div>
<div class="rk2-mine">${row(b,meRow,r)}<div class="rk2-pre">${t?`いまの順位なら（${t[1]}）${chips(t[2],'s')}`:'記録がないと、報酬はない'}</div></div>
<div class="rk2-ft"><button class="rk2-btn blue" data-a="rw">報酬</button><span class="rk2-gl"><img src="${ICN.gl()}" alt=""><b>${N(GL.n())}</b></span><button class="rk2-btn gold" data-a="ex">交換所</button></div>
</div>`;
  p.querySelector('.rk2-bk').onclick=()=>{this.sfx();this.go('home')};
  p.querySelector('[data-a=sv]').onclick=()=>{this.sfx();SRV.pop()};
  p.querySelectorAll('[data-b]').forEach(x=>x.onclick=()=>{this.sfx();RK.tab=x.dataset.b;this.r_rank()});
  p.querySelector('[data-a=rw]').onclick=()=>{this.sfx();RK.rwPop()};
  p.querySelector('[data-a=ex]').onclick=()=>{this.sfx();this.go('exch')};
  const ls=p.querySelector('.rk2-list'),mr=ls.querySelector('.rk2-row.me');if(mr)requestAnimationFrame(()=>{ls.scrollTop=Math.max(0,mr.offsetTop-ls.offsetTop-ls.clientHeight/2)});
  setTimeout(()=>RK.msgPop(),600)};
META.r_exch=function(){artCSS();ensure();const p=document.getElementById('m-exch');if(!p)return;const g=GL.n(),sc=p.querySelector('.ex-sc'),y=sc?sc.scrollTop:0;
  const card=x=>{const left=XS.left(x),own=!!x.tl&&XS.own(x.id),ok=!x.ok||x.ok(),dis=!own&&(left<1||!ok||g<x.c),on=own&&XS.tl()===x.id;
    const pic=x.tl?`<div class="ex-pic tl"><img src="${ICN.title()}" alt=""><span>${TL[x.id]}</span></div>`:`<div class="ex-pic"><img src="${x.ic()}" alt="">${x.chain&&IMG('ic_chain')?`<img class="ex-chain" src="${IMG('ic_chain')}" alt="">`:''}</div>`;
    const lim=own?(on?'つけている':'持っている'):!ok?x.why:limTxt(x,left);
    const bt=own?`<button class="rk2-btn ${on?'pink':'blue'}" data-x="${x.id}">${on?'はずす':'つける'}</button>`:`<button class="rk2-btn ${dis?'off':'gold'}" data-x="${x.id}"><img src="${ICN.gl()}" alt="">${N(x.c)}</button>`;
    return `<div class="ex-card${dis?' off':''}${on?' on':''}" data-x="${x.id}">${pic}<b class="ex-nm">${x.tl?'称号':x.n}</b><small class="ex-lim">${lim}</small>${bt}</div>`};
  const sec=(t,i)=>`<div class="ex-head"><b>${t}</b></div><div class="ex-grid">${X.filter(x=>x.sec===i).map(card).join('')}</div>`;
  p.innerHTML=`<div class="rk2 ex">
<div class="rk2-hd"><button class="rk2-bk" aria-label="ランキングへもどる">‹</button><div class="rk2-tt"><b>交換所</b><small>${GLN}で交換</small></div><div class="rk2-gl big"><img src="${ICN.gl()}" alt=""><b>${N(g)}</b></div></div>
<div class="ex-sc">${sec('とくべつな品',0)}${sec('称号',1)}${sec('そのほか',2)}
<div class="m-note2">${GLN}は、毎週のランキング報酬でもらえる。<br>「今月」の回数は、毎月1日にもどる。<br>称号は、ランキングで名前の横に出る。</div></div></div>`;
  p.querySelector('.rk2-bk').onclick=()=>{this.sfx();this.go('rank')};
  p.querySelectorAll('.ex-card').forEach(c=>c.onclick=e=>{const x=X.find(z=>z.id===c.dataset.x);if(!x)return;this.sfx();
    if(x.tl&&XS.own(x.id)&&e.target.closest('button')){XS.wear(x.id);this.r_exch();return}EX.ask(x)});
  const s2=p.querySelector('.ex-sc');if(s2&&y)s2.scrollTop=y};

/* =================================================================== つなぎ */
META.p_rank=function(){ensure();this.go('rank')};
{const _go=META.go;META.go=function(t){if(t==='rank'||t==='exch')ensure();const r=_go.apply(this,arguments);try{RK.sync()}catch(e){}if(t==='home'&&!this.inRun)setTimeout(()=>RK.msgPop(),800);return r}}
/* メニューに「サーバー」 */
{const _pm=META.p_menu;META.p_menu=function(){const r=_pm.apply(this,arguments);try{const ds=document.querySelectorAll('#meta .m-modal'),d=ds[ds.length-1],l=d&&d.querySelector('.m-mlist');
  if(l&&!l.querySelector('[data-a=srv]')){const b=document.createElement('button');b.className='m-mi';b.dataset.a='srv';b.textContent=`サーバー：${SRV.full(LS.srv)}`;l.insertBefore(b,l.querySelector('[data-a=title]'));b.onclick=()=>{META.sfx();d.remove();SRV.pop()}}}catch(e){}return r}}
/* 持ち物に「栄光のかけら」 */
{const _gp=HUB.goldPop;if(typeof _gp==='function')HUB.goldPop=function(){const r=_gp.apply(this,arguments);try{const ds=document.querySelectorAll('#meta .m-modal'),l=ds.length&&ds[ds.length-1].querySelector('.m-list');
  if(l)l.insertAdjacentHTML('beforeend',`<div class="m-row2"><img class="hb-ri" src="${ICN.gl()}" alt=""><div class="m-qn">${GLN}<small>　交換所で使う</small></div><b class="m-v">${N(GL.n())}</b></div>`)}catch(e){}return r}}
/* タイトル：いまのサーバーと「変更」（タイトルの絵はそのまま。下のはしに小さく） */
function titleUI(){const m=document.getElementById('meta');if(!m)return;artCSS();let b=m.querySelector(':scope>.sv-pill');
  if(!b){b=document.createElement('button');b.className='sv-pill';m.appendChild(b);b.onclick=e=>{e.stopPropagation();META.sfx();SRV.pop()}}
  b.innerHTML=`${IMG('ic_server')?`<img src="${IMG('ic_server')}" alt="">`:''}<small>サーバー</small><b>JP${LS.srv}</b><span>${SRV.nm(LS.srv)}</span><em>変更</em>`}
{const _t=META.title;META.title=function(){const r=_t.apply(this,arguments);try{titleUI()}catch(e){}return r}}
try{titleUI()}catch(e){}
/* 集計までの時間を動かす（週が変わったら描きなおし） */
setInterval(()=>{try{const p=document.querySelector('#meta #m-rank.on');if(!p)return;if(+p.dataset.w!==RK.wk()){META.r_rank();return}const b=p.querySelector('.rk2-cd b');if(b)b.textContent=RK.left()}catch(e){}},20000);
/* 2026-12-12：meta/ops.js があるときは、ops.js が運営設定（data/ops.json）を読みおわってから RANK.sync() を呼ぶ（ランキング報酬の緊急停止のため） */
setTimeout(()=>{if(!window.OPS)try{RK.sync()}catch(e){}},0);

const st=document.createElement('style');st.id='rankCSS';st.textContent=`
#meta .m-bg[data-t=rank],#meta .m-bg[data-t=exch]{filter:brightness(.42) blur(2px)}
#meta #m-rank,#meta #m-exch{justify-content:flex-start;overflow:hidden}
.rk2{display:flex;flex-direction:column;width:100%;max-width:460px;height:100%;padding:4px 10px 6px;box-sizing:border-box;gap:5px}
.rk2-hd{display:flex;align-items:center;gap:8px;flex:none;min-height:50px}
#meta .rk2-bk{width:42px;height:42px;flex:none;display:flex!important;align-items:center;justify-content:center;font:900 32px/1 sans-serif;color:#fff;border-radius:50%!important;border:2px solid #c9a24a!important;border-style:solid!important;background:rgba(10,6,18,.8)!important;padding:0 0 4px!important}
.rk2-tt{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;line-height:1.15}
.rk2-tt b{display:flex;align-items:center;gap:4px;font-size:20px;color:#ffe9a8;text-shadow:0 2px 0 #000,0 0 8px #000;white-space:nowrap}
.rk2-tt b img{height:30px}
.rk2-tt small{font-size:11px;color:#cfc4e0}
#meta .rk2-sv{font-size:11px;font-weight:900;color:#ffe08a;padding:1px 8px!important;border-radius:9px!important;border:1px solid #c9a24a!important;border-style:solid!important;background:rgba(10,6,18,.8)!important;margin-top:2px;white-space:nowrap}
.rk2-cd{display:flex;flex-direction:column;align-items:flex-end;flex:none;line-height:1.2;padding:3px 10px;border-radius:10px;background:rgba(10,6,18,.82);border:1px solid rgba(201,162,74,.6)}
.rk2-cd small{font-size:10px;color:#cfc4e0}.rk2-cd b{font-size:14px;color:#fff;white-space:nowrap}
#meta .rk2-tabs{margin:0 auto}
#meta .rk2-tabs button{padding:6px 12px!important;font-size:13px}
.rk2-test{font-size:11px;font-weight:900;color:#ffb3c4;text-align:center;flex:none}
.rk2-sub{font-size:11px;color:#cfc4e0;text-align:center;flex:none;margin-top:-3px}
.rk2-list{flex:1;min-height:0;overflow-y:auto;padding:2px 2px 4px;overscroll-behavior:contain}
.rk2-row{display:flex;align-items:center;gap:8px;padding:4px 8px;margin:0 0 5px;border-radius:10px;background:rgba(14,9,24,.85);border:1px solid rgba(201,162,74,.4)}
.rk2-row.me{border:2px solid #ffe08a;background:linear-gradient(90deg,rgba(255,220,120,.34),rgba(255,220,120,.12));box-shadow:0 0 12px rgba(255,220,120,.45)}
.rk2-n{width:36px;flex:none;text-align:center;font-size:15px;font-weight:900;color:#e8dcc0;text-shadow:0 1px 2px #000}
.rk2-n img{width:30px;height:30px;object-fit:contain;display:block;margin:0 auto}
.rk2-row.t1 .rk2-n{color:#ffd84a;font-size:21px}.rk2-row.t2 .rk2-n{color:#e6eef8;font-size:19px}.rk2-row.t3 .rk2-n{color:#f0a868;font-size:18px}
.rk2-row.t1{border-color:#ffd84a}
.rk2-av{width:34px;height:34px;flex:none;border-radius:50%;object-fit:cover;object-position:50% 12%;border:1px solid #c9a24a;background:#1a1028}
.rk2-nm{flex:1;min-width:0;font-size:14px;font-weight:900;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px #000}
.rk2-tl{font-style:normal;font-size:10px;color:#1a1020;background:linear-gradient(#ffe08a,#c48a1c);border-radius:8px;padding:0 6px;margin-left:5px;vertical-align:2px;text-shadow:none}
.rk2-v{flex:none;font-size:15px;color:#ffe040;white-space:nowrap;text-shadow:0 1px 2px #000}
.rk2-gap{text-align:center;color:#9a8fb0;font-size:16px;line-height:1;margin:-2px 0 4px}
.rk2-mine{flex:none;padding:5px 6px 3px;border-radius:12px;background:rgba(10,6,18,.92);border:1px solid #c9a24a}
.rk2-mine .rk2-row{margin:0}
.rk2-pre{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 6px;font-size:11px;color:#e8dcc0;margin:4px 0 1px}
.rk2-ft{flex:none;display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:2px}
.rk2-gl{display:flex;align-items:center;gap:3px;padding:2px 10px 2px 4px;border-radius:14px;background:rgba(10,6,18,.85);border:1px solid rgba(201,162,74,.6);font-size:15px;color:#fff;flex:none}
.rk2-gl img{height:26px;width:26px;object-fit:contain}
.rk2-gl.big{padding:3px 12px 3px 4px}.rk2-gl.big img{height:32px;width:32px}.rk2-gl.big b{font-size:18px}
/* ボタン（ChatGPT の宝石ボタン。両はしの飾りはのばさない） */
#meta .rk2-btn{position:relative;display:inline-flex!important;align-items:center;justify-content:center;gap:3px;height:44px;min-width:100px;padding:0 24px!important;margin:0;border-width:0!important;border-style:solid!important;border-color:transparent!important;border-image-slice:0 120 fill!important;border-image-width:0 var(--bw,32px)!important;border-image-repeat:stretch!important;border-image-outset:0!important;background:linear-gradient(#6a4a9a,#2a1a48)!important;border-radius:14px!important;box-shadow:none!important;color:#fff!important;font-weight:900;font-size:16px;line-height:1.1;text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.8);white-space:nowrap;cursor:pointer;transition:transform .1s;box-sizing:border-box}
#meta .rk2-btn:active{transform:scale(.94)}
#meta .rk2-btn img{height:20px;width:20px;object-fit:contain}
#meta .rk2-btn.off,#meta .rk2-btn:disabled{color:#b8a8c8!important}
#meta .rk2-ft .rk2-btn.gold{min-width:136px;height:50px;font-size:18px;--bw:36px}
/* 交換所 */
.ex-sc{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;gap:6px;padding:0 2px 12px;overscroll-behavior:contain}
.ex-head{width:100%;max-width:340px;aspect-ratio:1226/235;background-position:center;background-size:100% 100%;background-repeat:no-repeat;display:flex;align-items:center;justify-content:center;margin:8px 0 0;flex:none}
.ex-head b{font-size:16px;font-weight:900;color:#ffe9a8;letter-spacing:.16em;text-shadow:0 2px 0 #000,0 0 8px #000}
.ex-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;flex:none}
.ex-card{position:relative;aspect-ratio:386/381;background-color:rgba(14,9,24,.85);background-position:center;background-size:100% 100%;background-repeat:no-repeat;border:1px solid #c9a24a;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 9% 9%;box-sizing:border-box;cursor:pointer}
.ex-pic{position:absolute;left:14%;right:14%;top:9%;height:43%;display:flex;align-items:center;justify-content:center}
.ex-pic img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 4px 6px #000)}
.ex-pic .ex-chain{position:absolute;left:50%;top:50%;width:70%;height:70%;translate:-50% -50%;opacity:.9}
.ex-pic.tl img{opacity:.5}
.ex-pic.tl span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;color:#ffe9a8;text-shadow:0 2px 0 #000,0 0 6px #000,0 0 12px rgba(255,200,80,.7);white-space:nowrap}
.ex-nm{position:relative;font-size:13px;color:#fff;text-shadow:0 2px 0 #000;line-height:1.15;text-align:center}
.ex-lim{position:relative;font-size:10px;font-weight:900;color:#ffe08a;text-shadow:0 1px 1px #000,0 0 4px #000;margin:1px 0 3px;line-height:1.1;text-align:center}
#meta .ex-card .rk2-btn{width:100%;min-width:0;height:32px;font-size:14px;padding:0 14px!important;--bw:24px}
#meta .ex-card .rk2-btn img{height:17px;width:17px}
.ex-card.off .ex-pic img{filter:grayscale(.8) brightness(.55)}
.ex-card.on .ex-pic.tl span{color:#fff6c0}
.ex-tlbig{font-size:24px;font-weight:900;color:#ffe9a8;text-shadow:0 2px 0 #000,0 0 12px rgba(255,200,80,.75);margin:10px 0}
.ex-pk{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin:8px 0;max-height:52vh;overflow-y:auto}
#meta .ex-pi{display:flex!important;flex-direction:column;align-items:center;gap:1px;padding:6px 4px!important;border-radius:10px!important;border:2px solid var(--c,#e8c66a)!important;border-style:solid!important;background:rgba(10,6,18,.85)!important;min-width:128px}
#meta .ex-pi:disabled{opacity:.4;cursor:default}
.ex-pi img{width:56px;height:56px;object-fit:contain;filter:drop-shadow(0 2px 4px #000)}
.ex-pi b{font-size:13px;color:#fff}.ex-pi small{font-size:10px;color:#ffe08a}
/* サーバー */
.sv-list{min-width:min(80vw,340px)}
#meta .sv-row{display:flex!important;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:8px 10px!important;border-radius:10px!important;border:1px solid rgba(201,162,74,.5)!important;border-style:solid!important;background:rgba(255,255,255,.06)!important;text-align:left}
#meta .sv-row.me{border:2px solid #ffe08a!important;border-style:solid!important;background:rgba(255,220,120,.16)!important}
#meta .sv-row:disabled{opacity:.45;cursor:default}
.sv-nm{display:flex;flex-direction:column;min-width:92px;line-height:1.15}.sv-nm b{font-size:18px;color:#fff}.sv-nm small{font-size:11px;color:#e8d8b0}
.sv-bd{font-style:normal;font-size:11px;font-weight:900;padding:1px 8px;border-radius:8px;color:#fff;white-space:nowrap;flex:none}
.sv-bd.new{background:#2aa860}.sv-bd.busy{background:#d08a20}.sv-bd.full{background:#c0304a}.sv-bd.ok{background:#4a6ab0}
.sv-in{flex:1;display:flex;flex-direction:column;align-items:flex-end;font-size:11px;color:#cfc4e0;line-height:1.35}
.sv-in em{font-style:normal;font-weight:900;color:#7cf0a8}.sv-in em.no{color:#9a8fb0}
.sv-in u{text-decoration:none;font-size:10px;font-weight:900;color:#1a1020;background:#ffe08a;border-radius:8px;padding:0 6px}
#meta .sv-pill{display:none!important;position:absolute;left:50%;bottom:4%;translate:-50% 0;z-index:6;align-items:center;gap:7px;height:44px;padding:0 20px 0 18px!important;background:rgba(14,9,24,.85) center/100% 100% no-repeat!important;border:1px solid #c9a24a!important;border-style:solid!important;border-radius:22px!important;color:#fff;font-weight:900;font-size:15px;text-shadow:0 1px 2px #000;white-space:nowrap}
#meta.title .sv-pill{display:flex!important}
.sv-pill img{height:30px;width:30px;object-fit:contain;margin-left:-6px}
.sv-pill small{font-size:11px;color:#ffe08a}.sv-pill span{font-size:13px;color:#f3e3b0}
.sv-pill em{font-style:normal;font-size:12px;color:#1a1020;background:linear-gradient(#ffe08a,#c48a1c);border-radius:10px;padding:1px 9px;text-shadow:none}
@media (min-aspect-ratio:4/3){#meta .sv-pill{left:auto;right:16px;bottom:auto;top:14px;translate:none}}
`;document.head.appendChild(st);
})();
