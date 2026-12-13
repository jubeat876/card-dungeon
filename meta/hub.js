/* meta/hub.js ― 五界の札使い 2026-12 アップデート「ホームと育成」
   下のタブを5つに：ショップ / 装備 / 冒険 / 育成 / ダンジョン。
   戦力・金貨・強化石・星の欠片・召喚札、トレーニングとランク、遺物、道化師の塔、日替わりダンジョン、
   召喚の天井とUP装備、パック、遠征、章の報酬、NPCライバルのランキングと闘技場（どれもオフライン・localStorage）。
   絵は描かない：ゲームにある ChatGPT 画像（META.img）を使い、まだ無い絵は別の絵で代用（PIC の2つ目以降）。
   card-dungeon.html の本体スクリプトのあとに読み込む。無くてもゲームは前のまま動く。 */
(function(){
'use strict';
if(typeof META==='undefined'||typeof EQ==='undefined'||typeof LS==='undefined')return;

/* ---------- 小道具 ---------- */
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=IMG(k);if(s)return s}return ''};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const fx=(id,el,o)=>{try{if(window.GFX&&GFX.on()&&el)GFX.play(id,Object.assign({at:el},o||{}))}catch(e){}};
const clock=ms=>{ms=Math.max(0,ms);const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const days=ms=>ms>=864e5?Math.ceil(ms/864e5)+'日':Math.max(1,Math.ceil(ms/3.6e6))+'時間';
const seeded=s=>(typeof rng==='function'?rng(s):Math.random);
const KS=['gold','cr','stone','shard','ticket','stam'];
/* まだ ChatGPT の絵が無いものは、似た既存の絵で代用（右側）。左のキーの絵を data/aibg に足すと自動で差し替わる */
const IC={gold:()=>PIC('ic_gold','it_coin'),cr:()=>PIC('cr_1'),stone:()=>PIC('ic_stone','ic_fuse'),shard:()=>PIC('ic_shard','it_3'),
  ticket:()=>PIC('ic_ticket','it_buff'),pass:()=>PIC('ic_pass','it_13'),stam:()=>PIC('ic_stam')};
const NM={gold:'金貨',cr:'クリスタル',stone:'強化石',shard:'星の欠片',ticket:'召喚札',pass:'塔チケット',stam:'スタミナ'};

const HUB={
  pickLv:0,stab:'gacha',gtab:'tr',
  /* ===== 通貨・素材 ===== */
  gold(){return Math.max(0,Math.floor(+LS.get('k52_gold')||0))},
  mat(){const m=J('k52_mat',{})||{};return{stone:Math.max(0,+m.stone||0),shard:Math.max(0,+m.shard||0),ticket:Math.max(0,+m.ticket||0)}},
  has(r){const m=this.mat();return(!r.gold||this.gold()>=r.gold)&&(!r.cr||META.cr()>=r.cr)&&['stone','shard','ticket'].every(k=>!r[k]||m[k]>=r[k])},
  pay(r){if(!this.has(r))return false;this.add(r,-1);return true},
  add(r,sg){sg=sg||1;if(r.gold)LS.set('k52_gold',String(Math.max(0,this.gold()+sg*Math.round(r.gold))));if(r.cr)META.addCr(sg*r.cr);
    const m=this.mat();let ch=false;['stone','shard','ticket'].forEach(k=>{if(r[k]){m[k]=Math.max(0,m[k]+sg*r[k]);ch=true}});if(ch)SV('k52_mat',m);
    if(sg>0&&r.stam){try{const st=META.stam();META.stSet(Math.min(META.STMAX,st.v+r.stam))}catch(e){}}
    META.top();return r},
  /* mul=true：冒険・塔・ダンジョン・遠征で持ち帰る金貨（遺物「金運のメダル」で増える） */
  give(r,mul){r=Object.assign({},r);if(mul&&r.gold)r.gold=Math.round(r.gold*this.gMul());return this.add(r,1)},
  rw(r,cls){return `<span class="hb-rws ${cls||''}">${KS.filter(k=>r[k]).map(k=>`<span class="hb-rw"><img src="${IC[k]()}" alt=""><b>${k==='stone'&&r[k]%1?r[k].toFixed(1):N(r[k])}</b></span>`).join('')}</span>`},
  rtxt(r){return KS.filter(k=>r[k]).map(k=>`${NM[k]} +${N(r[k])}`).join('\n')},
  toast(t){const m=META.el(),d=document.createElement('div');d.className='hb-toast';d.textContent=t;m.appendChild(d);setTimeout(()=>d.remove(),1900)},

  /* ===== 育成：トレーニング（全キャラ共通） ===== */
  TR:[{k:'hp',n:'HP',d:'最大HP',per:1,u:'',ex:'1Lvごと+1'},{k:'atk',n:'攻撃力',d:'ダメージ',per:.5,u:'%',ex:'1Lvごと+0.5%'},{k:'def',n:'ブロック',d:'毎ターン防御',per:.1,u:'',ex:'1Lvごと+0.1'}],
  TRMAX:50,
  trCost(lv){return 200+80*lv},
  tr(){const t=J('k52_train',{})||{};const c=v=>Math.max(0,Math.min(this.TRMAX,+v||0));return{hp:c(t.hp),atk:c(t.atk),def:c(t.def),got:Array.isArray(t.got)?t.got:[]}},
  trSum(){const t=this.tr();return t.hp+t.atk+t.def},
  val(x,lv){const v=x.per*lv;return x.fl?Math.floor(v+1e-9):Math.round(v*10)/10},
  RANKS:['見習い','ブロンズⅠ','ブロンズⅡ','シルバーⅠ','シルバーⅡ','ゴールドⅠ','ゴールドⅡ','プラチナⅠ','プラチナⅡ','ダイヤⅠ','ダイヤⅡ','マスターⅠ','マスターⅡ','グランドマスター','五界の覇者','伝説の札使い'],
  rank(L){return this.RANKS[Math.min(this.RANKS.length-1,Math.floor(L/10))]},
  mile(L){return L%10===0?{gold:500+20*L,cr:10+L/2}:{gold:300+30*L}},
  trUp(k){const t=this.tr();if(!this.TR.some(x=>x.k===k)||t[k]>=this.TRMAX)return false;if(!this.pay({gold:this.trCost(t[k])}))return false;t[k]++;SV('k52_train',t);META.q('train',1);return true},
  mileGet(L){const t=this.tr();if(!L||L%5||L>this.trSum()||t.got.includes(L))return null;t.got.push(L);SV('k52_train',t);return this.give(this.mile(L))},
  mileReady(){const t=this.tr(),L=this.trSum();for(let l=5;l<=L;l+=5)if(!t.got.includes(l))return true;return false},

  /* ===== 育成：遺物（迷宮の遺物を永続化。全キャラ共通） ===== */
  ARTS:[{id:'cup',n:'生命の泉杯',ic:'it_9',d:'最大HP',st:'hp',per:2,u:''},
    {id:'crown',n:'王者の冠',ic:'it_6',d:'ダメージ',st:'atk',per:1,u:'%'},
    {id:'ring',n:'守りの指輪',ic:'it_1',d:'毎ターン防御',st:'def',per:.4,u:''},
    {id:'vial',n:'紅の小瓶',ic:'it_5',d:'勝利後の回復',st:'bheal',per:1,u:''},
    {id:'bag',n:'旅人の鞄',ic:'it_8',d:'冒険開始時のコイン',st:'gold',per:10,u:''},
    {id:'medal',n:'金運のメダル',ic:'it_11',d:'持ち帰る金貨',st:'gmul',per:5,u:'%'}],
  ARMAX:10,
  arCost(lv){return{shard:5*(lv+1),gold:500*(lv+1)}},
  arts(){const a=J('k52_arti',{});return a&&typeof a==='object'?a:{}},
  arLv(id){return Math.max(0,Math.min(this.ARMAX,+this.arts()[id]||0))},
  arUp(id){const a=this.arts(),lv=this.arLv(id);if(!this.ARTS.some(x=>x.id===id)||lv>=this.ARMAX||!this.pay(this.arCost(lv)))return false;a[id]=lv+1;SV('k52_arti',a);return true},
  gMul(){return 1+.05*this.arLv('medal')},

  /* ===== 戦力：装備＋トレーニング＋遺物（戦闘の S.eq もこれ） ===== */
  stats(k){const t=Object.assign({},EQ.stats(k||SYSK));const add=(q,v)=>{if(v)t[q]=(t[q]||0)+v};
    const tr=this.tr();this.TR.forEach(x=>add(x.k,x.per*tr[x.k]));
    this.ARTS.forEach(x=>{if(x.st!=='gmul')add(x.st,x.per*this.arLv(x.id))});
    /* 2026-12-13 夜：解禁ボーナス（全キャラ・window.UNLK）と、いまのキャラの★ランク（CHR.rkStats）。どちらも meta/roster.js */
    try{if(window.UNLK)UNLK.add(t);const b=window.CHR&&CHR.rkStats?CHR.rkStats(k||SYSK):null;if(b){add('hp',b.hp);add('atk',b.atk)}}catch(e){}
    if(t.def)t.def=Math.floor(t.def+1e-9);if(t.atk)t.atk=Math.round(t.atk*10)/10;Object.keys(t).forEach(q=>{if(!t[q])delete t[q]});return t},
  power(k){const t=this.stats(k);return Math.round((45+(t.hp||0))*(100+(t.atk||0))/10*(1+.04*(t.def||0))*(1+.15*(t.hand||0)+.05*(t.disc||0)+.03*(t.jk||0))
    +8*(t.pdmg||0)+12*(t.pdef||0)+15*(t.pheal||0)+4*(t.bheal||0)+.3*(t.gold||0))},
  petImg(k){const u=EQ.eqOf(k).pet,it=u&&EQ.item(u);return it?IMG(EQ.img(it)):''},
  fk(){let k=LS.get('k52_fk')||META.homeK||LS.get('k52_char')||'trump';if(!CHARS[k]||META.locked(k))k='trump';return k},

  /* ===== 冒険：章（ダンジョンLv）・最高記録・章の報酬 ===== */
  CH:['はじまりの迷宮','ざわめく迷宮','渇きの迷宮','試練の迷宮','強欲の迷宮','怒りの迷宮','痛みの迷宮','主の迷宮','道化の迷宮','王の迷宮'],
  dmax(){return Math.max(1,Math.min(10,Math.floor(+LS.get('k52_dlv')||1)))},
  lv(){const m=this.dmax();let v=Math.floor(+LS.get('k52_hublv')||m);if(v<1||v>m)v=m;return v},
  bestLv(){const o=J('k52_bestlv',{});return o&&typeof o==='object'?o:{}},
  rec(L){return Math.round(450*(1+.35*(L-1))/10)*10},
  CHR:[[5,{cr:20}],[10,{cr:40}],[15,{cr:60,ticket:1}]],
  chapR(L,f){const b=this.CHR.find(x=>x[0]===f)[1],r={};for(const q in b)r[q]=q==='cr'?Math.round(b[q]*(1+.5*(L-1))/5)*5:b[q];return r},
  chapGot(){const a=J('k52_chap',[]);return Array.isArray(a)?a:[]},
  chapReady(){const B=this.bestLv(),g=this.chapGot();for(let L=1;L<=this.dmax();L++)for(const[f]of this.CHR)if((B[L]||0)>=f&&!g.includes(L+'-'+f))return true;return false},
  /* 普通の冒険が終わったとき：持ち帰り */
  runEnd(){if(!S||S.mode||!META.inRun)return null;const fl=Math.max(0,S.floor||0),won=!!(S.enemy&&S.enemy.boss&&S.enemy.curhp<=0),m=1+.1*((typeof DLV==='number'?DLV:1)-1);
    const r={gold:Math.round((20+60*fl+(won?600:0))*m),stone:fl+(won?5:0)};if(won)r.ticket=1;return this.give(r,true)},

  /* ===== 遠征（放置）：最大12時間ぶん ===== */
  IDLEH:12,
  idleRate(){const tb=this.tw().best;return{gold:(60+25*(this.dmax()-1)+5*tb)*this.gMul(),stone:.5+.05*tb}},
  idleT(){let t=+LS.get('k52_idle');if(!t||t>Date.now()){t=Date.now();LS.set('k52_idle',String(t))}return t},
  idleNow(){const h=Math.min(this.IDLEH,Math.max(0,(Date.now()-this.idleT())/3.6e6)),r=this.idleRate();return{h,gold:Math.floor(r.gold*h),stone:Math.floor(r.stone*h)}},
  idleGet(){const g=this.idleNow();if(g.gold<1&&g.stone<1)return null;LS.set('k52_idle',String(Date.now()));return this.add({gold:g.gold,stone:g.stone},1)},

  /* ===== 道化師の塔：1階ずつ。チケット最大5、2時間で1回復 ===== */
  TWMAX:5,TWMS:2*3600e3,
  tw(){const raw=LS.get('k52_tower');let o=J('k52_tower',null);if(!o||typeof o!=='object')o={best:0,v:this.TWMAX,t:Date.now()};o.best=Math.max(0,Math.floor(+o.best||0));o.v=Math.max(0,Math.min(this.TWMAX,Math.floor(+o.v||0)));o.t=+o.t||Date.now();
    if(o.v<this.TWMAX){const n=Math.floor((Date.now()-o.t)/this.TWMS);if(n>0){o.v=Math.min(this.TWMAX,o.v+n);o.t+=n*this.TWMS}}
    const s=JSON.stringify(o);if(s!==raw)LS.set('k52_tower',s);return o},
  twLeft(){const o=this.tw();return o.v>=this.TWMAX?'':clock(this.TWMS-(Date.now()-o.t))},
  twRw(T){const r={gold:100+20*T};if(T%5===0){r.cr=20;r.stone=5}if(T%10===0){r.ticket=1;r.shard=10}return r},
  twRec(T){return Math.round(300*Math.pow(1.06*1.035,T-1)/10)*10},

  /* ===== 日替わりダンジョン：それぞれ1日3回 ===== */
  DG:[{id:'gold',n:'金貨の洞窟',bg:'bg_dragon',fam:['dragon','slime'],d:'金貨がざくざく',rw:L=>({gold:300+150*L}),txt:'洞窟の奥で、金貨の山が光っている。\n番をする魔物たちが、こちらに気づいた。'},
    {id:'forge',n:'鍛冶の坑道',bg:'bg_mecha',fam:['mecha','golem'],d:'装備を強くする強化石',rw:L=>({stone:4+2*L,gold:100*L}),txt:'歯車の音がひびく坑道。\n強化石をかかえた機械が動きだした。'},
    {id:'star',n:'星の祭壇',bg:'bg_spirit',fam:['spirit','undead'],d:'遺物を強くする星の欠片',rw:L=>({shard:3+L,cr:10+2*L}),txt:'星の光がふりそそぐ祭壇。\n欠片を守る精霊たちが目をさました。'}],
  DGT:3,
  dg(){const o=J('k52_dgn',{})||{};if(o.d!==META.today()){o.d=META.today();o.used={}}o.used=o.used||{};o.clr=o.clr||{};return o},
  dgLeft(id){return Math.max(0,this.DGT-(this.dg().used[id]||0))},
  dgUse(id){const o=this.dg();if((o.used[id]||0)>=this.DGT)return false;o.used[id]=(o.used[id]||0)+1;SV('k52_dgn',o);return true},
  dgRec(L){return Math.round(350*Math.pow(1.1*1.05,L-1)/10)*10},

  /* ===== 召喚：天井（SR以上10回・UP装備50回）と150回ごとの選択券 ===== */
  GP:{sr:10,up:50,sel:150},
  gp(){const g=J('k52_gacha',{})||{};return{n:+g.n||0,sr:+g.sr||0,up:+g.up||0,sel:+g.sel||0,selT:+g.selT||0}},
  season(){const day=864e5,off=9*3600e3,d=Math.floor((Date.now()+off)/day),id=Math.floor(d/14);return{id,left:(id+1)*14*day-off-Date.now()}},
  upSlots(){const r=seeded(this.season().id*7919+13),sl=EQ.SL.map(x=>x[0]);const a=sl.splice(Math.floor(r()*sl.length),1)[0],b=sl.splice(Math.floor(r()*sl.length),1)[0];return[a,b]},
  pull(n){const g=this.gp(),up=this.upSlots(),out=[];
    for(let i=0;i<n;i++){g.n++;g.sr++;g.up++;g.sel++;
      let r=EQ.roll(EQ.GACHA.w),isUp=false;
      if(r<2&&(g.sr>=this.GP.sr||(n>=10&&i===n-1&&!out.some(x=>x.r>=2))))r=2;
      if(g.up>=this.GP.up){r=3;isUp=true}else if(r===3&&Math.random()<.5)isUp=true;
      const s=isUp?up[Math.floor(Math.random()*up.length)]:EQ.rslot();if(r===3&&up.includes(s))isUp=true;
      if(r>=2)g.sr=0;if(isUp)g.up=0;if(g.sel>=this.GP.sel){g.sel-=this.GP.sel;g.selT++}
      out.push(Object.assign({},EQ.add(s,r),{up:isUp}))}
    SV('k52_gacha',g);return out},

  /* ===== ショップ（ゲーム内通貨だけ。1日の回数制限つき） ===== */
  PACKS:[{id:'free',n:'毎日の無料パック',ic:()=>IMG('ic_gift'),lim:1,get:{gold:300,stone:3}},
    {id:'forge',n:'鍛冶パック',ic:()=>IC.stone(),cr:200,lim:2,get:{stone:40,gold:2000}},
    {id:'star',n:'星の欠片パック',ic:()=>IC.shard(),cr:250,lim:2,get:{shard:30}},
    {id:'tix',n:'召喚札パック',ic:()=>IC.ticket(),cr:1200,lim:1,get:{ticket:10}},
    {id:'adv',n:'冒険者パック',ic:()=>IMG('ic_stam'),cr:120,lim:1,get:{stam:5,gold:500}}],
  RES:[{id:'r_stone',n:'強化石',ic:()=>IC.stone(),gold:1500,lim:5,get:{stone:5}},
    {id:'r_shard',n:'星の欠片',ic:()=>IC.shard(),gold:2500,lim:3,get:{shard:5}},
    {id:'r_gold',n:'金貨',ic:()=>IC.gold(),cr:100,lim:5,get:{gold:1000}}],
  sd(){const o=J('k52_shopd',{})||{};if(o.d!==META.today())return{d:META.today(),n:{}};o.n=o.n||{};return o},
  sdLeft(x){return Math.max(0,x.lim-(this.sd().n[x.id]||0))},
  cost(x){return x.cr?{cr:x.cr}:x.gold?{gold:x.gold}:null},
  buy(x){if(this.sdLeft(x)<1)return null;const c=this.cost(x);if(c&&!this.pay(c))return null;const o=this.sd();o.n[x.id]=(o.n[x.id]||0)+1;SV('k52_shopd',o);return this.add(Object.assign({},x.get),1)},

  /* ===== 装備：プリセット・分解・強化石で強化・ロック ===== */
  pre(k){const o=J('k52_preset',{})||{},x=o[k]||{};const l=Array.isArray(x.l)?x.l.slice(0,3):[];while(l.length<3)l.push(null);return{cur:Math.max(0,Math.min(2,+x.cur||0)),l}},
  preSet(k,x){const o=J('k52_preset',{})||{};o[k]=x;SV('k52_preset',o)},
  preSave(k,i){const x=this.pre(k);x.l[i]=Object.assign({},EQ.eqOf(k));x.cur=i;this.preSet(k,x)},
  preLoad(k,i){const x=this.pre(k);x.cur=i;this.preSet(k,x);const s=x.l[i];if(!s)return false;const inv=EQ.inv();
    EQ.SL.forEach(([sl])=>{const u=s[sl];EQ.equip(k,sl,u&&inv.some(it=>it.u===u&&it.s===sl)?u:null)});return true},
  DIS:{stone:[1,3,8,20],gold:[20,60,200,600]},
  disVal(its){const r={stone:0,gold:0};its.forEach(it=>{r.stone+=this.DIS.stone[it.r]+(it.lv||0)*(it.r+1);r.gold+=this.DIS.gold[it.r]});return r},
  dismantle(us){const v=EQ.inv(),its=v.filter(x=>us.includes(x.u)&&EQ.free(x.u)&&!x.lk);if(!its.length)return null;const r=this.disVal(its);EQ.saveInv(v.filter(x=>!its.includes(x)));return this.add(r,1)},
  upCost(it){const n=(it.r+1)*((it.lv||0)+1);return{stone:n,gold:100*n}},
  upStone(u){const v=EQ.inv(),it=v.find(x=>x.u===u);if(!it||(it.lv||0)>=EQ.MAXLV||!this.pay(this.upCost(it)))return false;const v2=EQ.inv(),it2=v2.find(x=>x.u===u);it2.lv=(it2.lv||0)+1;EQ.saveInv(v2);return true},
  lockT(u){const v=EQ.inv(),it=v.find(x=>x.u===u);if(!it)return;if(it.lk)delete it.lk;else it.lk=1;EQ.saveInv(v)},

  /* ===== ランキング・闘技場（オフライン：AIライバル） ===== */
  NPCN:['ミナト','カエデ','ソラ','リク','ユイ','ハルト','アオイ','レン','ヒナ','タクミ','サクラ','コウ','ミオ','ユウマ','ツバサ','ナギ','ルカ','シオン','イブキ','カナタ','モモ','ジン','セナ','トワ','ヨル','アカリ','キリ','マオ','ユキ','ヒカル'],
  week(){return Math.floor(((Date.now()+9*3600e3)/864e5+3)/7)},
  npcs(kind){const r=seeded(this.week()*97+(kind==='tw'?1:2)),ks=Object.keys(CHARS),nm=this.NPCN.slice(),day=(new Date().getDay()+6)%7,out=[];
    for(let i=nm.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[nm[i],nm[j]]=[nm[j],nm[i]]}
    for(let i=0;i<29;i++){const x=Math.pow(r(),2.4),v=kind==='tw'?Math.round(1+x*42+day*x*1.5):Math.round(450+x*6000+day*x*200);out.push({n:nm[i],v,k:ks[Math.floor(r()*ks.length)]})}return out},
  ARK:[[0,'ブロンズ'],[1100,'シルバー'],[1250,'ゴールド'],[1450,'プラチナ'],[1700,'ダイヤ'],[2000,'マスター']],
  arRank(p){let n=this.ARK[0][1];this.ARK.forEach(([v,t])=>{if(p>=v)n=t});return n},
  arOpp(){const P=this.power(this.fk()),ks=Object.keys(CHARS),nm=this.NPCN;return[.8,1,1.2].map(f=>({n:nm[Math.floor(Math.random()*nm.length)],k:ks[Math.floor(Math.random()*ks.length)],p:Math.max(300,Math.round(P*f*(.92+Math.random()*.16)))}))},
  arena(){let o=J('k52_arena',{})||{};const w=this.week(),d=META.today();if(o.s!==w)o={s:w,pts:1000,w:0,l:0};if(o.d!==d){o.d=d;o.tix=5;o.opp=null}if(!Array.isArray(o.opp)||o.opp.length!==3)o.opp=this.arOpp();SV('k52_arena',o);return o},

  /* ===== はじめて読みこんだとき：今のセーブはそのまま、足りないキーだけ作る ===== */
  migrate(){if(LS.get('k52_hubv'))return;
    const best=+(LS.get('k52_best')||0),dm=this.dmax(),o=this.bestLv();for(let L=1;L<dm;L++)o[L]=Math.max(o[L]||0,15);if(dm===1&&best)o[1]=Math.max(o[1]||0,Math.min(15,best));SV('k52_bestlv',o);
    this.idleT();this.tw();this.add({gold:1000,ticket:5,stone:10},1);LS.set('k52_hubv','1');this.welcome=true}
};
window.HUB=HUB;

/* =================================================================== 戦闘（塔・日替わりダンジョン） */
Object.assign(HUB,{
  /* 塔とダンジョンは「最初の札だけ」で戦うので、冒険の階層より ゆるやかに強くなる。
     見た目と技（f）は階に合わせて上げ、HPと攻撃力は 1階（f=0）の強さ × 成長率^(階-1) に置きかえる */
  GROW:{tower:[1.06,1.035],dg:[1.1,1.05]},
  foes(kind,L){let f,guard=false,fams=null,title,text,g;
    if(kind==='tower'){f=Math.min(14,(L-1)/6);guard=L%5===0;g=this.GROW.tower;title=`道化師の塔　第${L}階`;
      text=guard?'「ここは階の主の部屋。がんばってね！」\nどこからか、道化師の声がひびく。':'らせん階段をのぼると、魔物たちが待ちかまえていた。'}
    else{const D=this.DG.find(x=>x.id===kind);f=Math.min(14,(L-1)*.5);fams=D.fam;guard=L%5===0;g=this.GROW.dg;title=`${D.n}　段${L}`;text=D.txt}
    const hS=Math.pow(g[0],L-1)/Math.pow(1.45,f),aS=Math.pow(g[1],L-1)*6/(6+3.2*f);
    const fi=Math.min(13,Math.floor(f)),tv=Math.min(9,Math.floor(f*9/14));
    const pick=()=>{const ok=e=>!fams||fams.includes(e.fam);let c=ROSTER.filter(e=>ok(e)&&Math.abs(e.v-tv)<=1&&!S.used.has(e.id));if(!c.length)c=ROSTER.filter(e=>ok(e)&&Math.abs(e.v-tv)<=2);if(!c.length)c=ROSTER;const e=c[Math.floor(Math.random()*c.length)];S.used.add(e.id);return e};
    let list;
    if(guard){const race=fams?fams[Math.floor(Math.random()*fams.length)]:FLOOR_RACE[fi];let g=GROSTER.filter(x=>x.fam===race);if(!g.length)g=GROSTER;list=[makeEnemy(g[Math.floor(Math.random()*g.length)],f,true,false)]}
    else{const r=Math.random(),n=L<=2?1:(r<.3?1:r<.75?2:3);list=[];for(let i=0;i<n;i++)list.push(makeEnemy(pick(),f,false,false));
      if(n>1){const hm=n===2?.6:.45,am=n===2?.65:.5;list.forEach(g=>{g.hp=g.curhp=Math.max(1,Math.round(g.hp*hm));g.pattern=g.pattern.map(a=>a.v?{...a,v:Math.max(1,Math.round(a.v*am))}:a)})}}
    list.forEach(e=>{e.hp=e.curhp=Math.max(1,Math.round(e.hp*hS));e.pattern=e.pattern.map(a=>!a.v||a.t==='buff'?a:{...a,v:Math.max(1,Math.round(a.v*(a.t==='heal'?hS:aS)))})});
    return{list,f,guard,title,text}},
  async fight(kind,L){
    if(META.inRun){this.busyPop();return}
    const k=this.fk();
    if(kind==='tower'){const o=this.tw();if(o.v<1){this.toast('チケットがない（2時間で1回復）');return}if(o.v>=this.TWMAX)o.t=Date.now();o.v--;SV('k52_tower',o);L=o.best+1;META.q('tower',1)}
    else{if(!this.dgUse(kind)){this.toast('今日のチケットは使い切った');return}META.q('dgn',1)}
    META.hide();META.inRun=true;try{BGM.stop()}catch(e){}
    DLV=1;
    S={eq:{},floor:0,battle:0,gold:0,maxhp:45,hp:45,relics:[],sins:[],cards:[],combo:0,st:emptySt(),used:new Set(),block:0,hand:[],sel:[],deck:[],discard:[],mode:{kind,L}};
    setChar(k);S.cards=SYS().deck().map(c=>({...c,en:null,at:null,uid:Math.random()}));EQ.apply();
    const F=this.foes(kind,L);S.floor=Math.min(14,Math.floor(F.f));
    bgTheme=THEMES[S.floor]||THEMES[0];bgKey='bg_walk';startBg();clearCenter();
    S.order=newOrder();S.orderDone=false;S.orderReady=false;S.spCut=false;
    /* 2026-12-12 オーナー「敵出現しましたみたいな欄もいらない。そのまま突入」：止まる画面は出さず、題だけ流して戦闘へ */
    try{banner(F.title,F.guard?'★ 階の主':'')}catch(e){}
    await walk(F.guard,false);
    try{await stageFade(1)}catch(e){}startBattle(F.list.length>1?F.list:F.list[0]);try{stageFade(0)}catch(e){}},
  info(){const m=S.mode,D=this.DG.find(x=>x.id===m.kind);return `${m.kind==='tower'?`塔 第${m.L}階`:`${D?D.n:''} 段${m.L}`} 山札${S.deck.length} 金${S.gold}`},
  async won(){const m=S.mode;try{BGM.stop()}catch(e){}let r,title,ch=['もどる'];
    let unl='';
    if(m.kind==='tower'){const o=this.tw(),b0=o.best;if(m.L>o.best){o.best=m.L;SV('k52_tower',o)}r=this.give(this.twRw(m.L),true);title=`道化師の塔　第${m.L}階 突破！`;if(this.tw().v>0)ch=['次の階へ（チケット1）','もどる'];
      /* 主役の解放：塔を5階突破するごとに1人（META.UNL） */
      const nu=Object.keys(CHARS).filter(k=>{const n=META.unlockAt(k);return n>0&&b0<n&&o.best>=n});if(nu.length){unl=`\n\n★ ${nu.map(k=>CHARS[k].n+'（'+CHARS[k].t+'）').join('・')} が使えるようになった！ ★${window.UNLK?`\n解禁ボーナス：${UNLK.txt('world',nu.length)}（ずっと・全キャラ）`:''}`;setTimeout(()=>{try{rareFx()}catch(e){}},300)}}
    else{const D=this.DG.find(x=>x.id===m.kind),o=this.dg();if(m.L>(o.clr[m.kind]||0)){o.clr[m.kind]=m.L;SV('k52_dgn',o)}r=this.give(D.rw(m.L),true);title=`${D.n}　段${m.L} クリア！`}
    snd('upgrade');
    const i=await story(title,`報酬を手に入れた！\n\n${this.rtxt(r)}${unl}`,ch);
    S.mode=null;META.inRun=false;hideOverlay();
    if(ch.length>1&&i===0)return this.fight('tower');
    META.show('dungeon')},
  lost(){try{BGM.stop();SFX.lose()}catch(e){}try{HERO.pose('down',0)}catch(e){}S.busy=true;const m=S.mode,D=this.DG.find(x=>x.id===m.kind);
    story('力尽きた……',`${m.kind==='tower'?`道化師の塔 第${m.L}階`:`${D.n} 段${m.L}`}で、たおれてしまった。\n\n「残念！ 強くなって、またおいでよ」\n\n「装備」と「育成」で戦力を上げよう。`,['もどる'])
      .then(()=>{S.mode=null;META.inRun=false;hideOverlay();META.show('dungeon')})},
  busyPop(){META.pop(`<div class="m-t">冒険中</div><div class="m-note2">いまの冒険（または挑戦）を終えてから挑もう。<br>冒険タブの「つづきから」でもどれる。</div>`)}
});

/* =================================================================== 画面 */
const NAV=[['shop',()=>PIC('tab_shop'),'ショップ'],['gear',()=>PIC('tab_gear','tab_train'),'装備'],['home',()=>PIC('tab_home'),'冒険'],['grow',()=>PIC('tab_grow','it_buff'),'育成',1],['dungeon',()=>PIC('tab_dungeon','it_4'),'ダンジョン',1]];
const TIPS=['ガチャは4種類：装備・ペット・加護・専用','動画を見ると、ガチャごとに1日4回 引ける','冒険で10階層すすむごとに SSR確定券がもらえる','かぶった装備は強化石になる。強化石で強くしよう','ダンジョンLvをはじめて突破すると、24時間のセール','「地図」で、この迷宮の敵を先にたしかめられる','トレーニングと遺物は、5人ぜんいんに効く','道化師の塔のチケットは2時間で1回復','日替わりダンジョンは毎日0時にチケットが回復','クリアした段は「スキップ」で一瞬で報酬がもらえる','遠征の金貨と強化石は、最大12時間ぶんたまる','いらない装備は「分解」で強化石と金貨に','召喚は10回以内にSR以上、50回以内にSSRが確定','5Lvごとにトレーニングのランク報酬がもらえる','冒険で深く進むほど、持ち帰る金貨がふえる'];
HUB.patch=function(m){if(m.dataset.hub)return;m.dataset.hub='1';
  if(!document.getElementById('hubCSS')){const st=document.createElement('style');st.id='hubCSS';st.textContent=CSS();document.head.appendChild(st)}
  const fxl=m.querySelector('#m-fx');['gear','grow','dungeon'].forEach(t=>{if(!m.querySelector('#m-'+t)){const d=document.createElement('div');d.className='m-page';d.id='m-'+t;m.insertBefore(d,fxl)}});
  const nav=m.querySelector('#m-nav');if(nav){nav.innerHTML=NAV.map(([k,ic,t,ph])=>`<button data-t="${k}"><img src="${ic()}"${ph&&!IMG('tab_'+k)?' class="ph"':''} alt=""><span>${t}</span><i class="m-dot"></i></button>`).join('');
    nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{META.sfx();META.go(b.dataset.t)})}
  const st=m.querySelector('#m-top .m-st');if(st&&!m.querySelector('#m-top .m-gd')){st.insertAdjacentHTML('afterend',`<span class="m-pill m-gd"><img src="${IC.gold()}" alt=""><b></b></span>`);m.querySelector('#m-top .m-gd').onclick=()=>{META.sfx();HUB.goldPop()}}
  const r=m.querySelector('.m-side.r');if(r){const mon=new Date().getMonth()+1,left=new Date(new Date().getFullYear(),mon,1)-Date.now();
    r.innerHTML=[['event',IMG('ic_event'),'イベント',`<i class="hb-tag">${days(left)}</i>`],['tower',PIC('ic_tower','it_4'),'塔','<i class="hb-tag t"></i>'],['arena',PIC('ic_arena','en_3'),'闘技場','']].map(([k,s,t,x])=>`<button class="m-sb" data-p="${k}"><span class="m-med"><img src="${s}" alt=""></span><span class="m-lb">${t}</span>${x}<i class="m-dot"></i></button>`).join('');
    r.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{META.sfx();META['p_'+b.dataset.p]()})}
  if(!META.QUESTS.some(q=>q.id==='tower'))META.QUESTS.push({id:'tower',n:'道化師の塔に挑む',k:'tower',goal:1,cr:20},{id:'dgn',n:'日替わりダンジョンに2回挑む',k:'dgn',goal:2,cr:20},{id:'train',n:'トレーニングする',k:'train',goal:1,cr:10});
};
HUB.topExtra=function(){const m=document.getElementById('meta');if(!m||m.style.display==='none')return;
  const g=m.querySelector('#m-top .m-gd b');if(g)g.textContent=N(this.gold());
  const dot=(sel,on)=>{const d=m.querySelector(sel);if(d)d.style.display=on?'block':'none'};
  const tw=this.tw(),dg=this.dg();
  dot('#m-nav [data-t=shop] .m-dot',this.sdLeft(this.PACKS[0])>0);
  dot('#m-nav [data-t=grow] .m-dot',this.mileReady());
  dot('#m-nav [data-t=dungeon] .m-dot',!META.inRun&&(tw.v>=this.TWMAX||this.DG.some(D=>!(dg.used[D.id]))));
  dot('.m-side.r [data-p=tower] .m-dot',!META.inRun&&tw.v>=this.TWMAX);
  dot('.m-side.r [data-p=arena] .m-dot',(J('k52_arena',{})||{}).d!==META.today()||((J('k52_arena',{})||{}).tix>0));
  const tt=m.querySelector('.m-side.r .hb-tag.t');if(tt)tt.textContent=tw.v+'/'+this.TWMAX;
  if(META.tab==='home'){dot('#m-home [data-h=chap] .m-dot',this.chapReady());dot('#m-home [data-h=idle] .m-dot',this.idleNow().h>=1)}
  if(META.tab==='dungeon'){const s=m.querySelector('#m-dungeon .dg-card.tw .dg-tix');if(s){s.querySelector('b').textContent=tw.v+'/'+this.TWMAX;s.querySelector('small').textContent=this.twLeft()}}
};

/* ---------- 冒険（ホーム） ---------- */
META.r_home=function(){const p=document.getElementById('m-home'),ks=Object.keys(CHARS);let cur=this.inRun?SYSK:(this.homeK||LS.get('k52_char'));if(!CHARS[cur])cur='trump';
  const L=HUB.lv(),B=HUB.bestLv(),dm=HUB.dmax();
  p.innerHTML=`<div class="h-head"><div class="h-best">最高記録 <b>${B[L]||0}</b>/15階層</div>
<div class="h-ch">${dm>1?'<button class="h-lv" data-d="-1" aria-label="前の章">‹</button>':''}<em>Lv${L}</em><b>${HUB.CH[L-1]}</b>${dm>1?'<button class="h-lv" data-d="1" aria-label="次の章">›</button>':''}</div>
<div class="h-rec">推奨戦力 <b>${N(HUB.rec(L))}</b></div></div>
<div class="m-car">${ks.map(k=>{const C=CHARS[k],Lk=this.locked(k),pet=Lk?'':HUB.petImg(k);return `<div class="m-sl${Lk?' lock':''}" data-k="${k}" style="--c:${C.col}"><div class="m-pic"><img class="m-cim" src="${PIC(CHR.mo(k,'idle'),C.img)}" alt="">${pet?`<img class="h-pet" src="${pet}" alt="">`:''}${Lk?`<img class="m-chain" src="${IMG('ic_chain')}" alt="">`:''}</div><b>${C.n}</b><i>${C.t}</i>${Lk?'<span class="h-pw">未解放</span>':`<span class="h-pw">戦力 <b>${N(HUB.power(k))}</b></span>`}</div>`}).join('')}</div>
<button class="m-arw l" aria-label="まえのキャラ">‹</button><button class="m-arw r" aria-label="つぎのキャラ">›</button><div class="m-dots">${ks.map(()=>'<u></u>').join('')}</div>
<div class="h-mini">${[['chap',PIC('ic_chap','cr_4'),'章の報酬'],['idle',PIC('ic_idle','it_8'),'遠征'],['who',PIC('ic_who','en_6'),'キャラ紹介']].map(([a,s,t])=>`<button class="h-mb" data-h="${a}"><img src="${s}" alt=""><span>${t}</span><i class="m-dot"></i></button>`).join('')}</div>
<button class="m-go m-hgo h-start"></button><div class="h-tick"><b>お知らせ</b><span></span></div>`;
  const car=p.querySelector('.m-car'),sl=[...car.children],go=p.querySelector('.h-start'),aL=p.querySelector('.m-arw.l'),aR=p.querySelector('.m-arw.r');
  const idx=()=>Math.max(0,Math.min(ks.length-1,Math.round(car.scrollLeft/(car.clientWidth||1))));
  const upd=()=>{const i=idx(),k=ks[i],Lk=this.locked(k);this.homeK=k;if(!Lk)LS.set('k52_fk',k);p.querySelectorAll('.m-dots u').forEach((u,j)=>u.classList.toggle('on',j===i));sl.forEach((x,j)=>x.classList.toggle('on',j===i));
    go.innerHTML=this.inRun?'つづきから':Lk?`¥${(this.CHYEN||440).toLocaleString()} で解放`:`開始 <small class="m-cost"><img src="${IMG('ic_stam')}" alt="">1</small>`;go.classList.toggle('buy',Lk&&!this.inRun);aL.style.visibility=i?'':'hidden';aR.style.visibility=i<ks.length-1?'':'hidden'};
  const to=(i,sm)=>{i=Math.max(0,Math.min(ks.length-1,i));car.scrollTo({left:i*car.clientWidth,behavior:sm?'smooth':'instant'});if(!sm)upd()};
  let tm;car.addEventListener('scroll',()=>{clearTimeout(tm);tm=setTimeout(upd,70)},{passive:true});
  aL.onclick=()=>{this.sfx();to(idx()-1,1)};aR.onclick=()=>{this.sfx();to(idx()+1,1)};
  p.querySelectorAll('.m-dots u').forEach((u,j)=>u.onclick=()=>to(j,1));
  const rattle=k=>{const x=sl[ks.indexOf(k)];x.classList.remove('rattle');void x.offsetWidth;x.classList.add('rattle');setTimeout(()=>this.lockPop(k),420)};/* 主役は塔の5階ごとに解放（買えない） */
  const who=k=>{if(this.locked(k))return rattle(k);this.world=k;this.go('world')};
  sl.forEach(x=>x.querySelector('.m-pic').onclick=()=>{this.sfx();who(x.dataset.k)});
  go.onclick=()=>{this.sfx();if(this.inRun){this.hide();return}const k=ks[idx()];if(this.locked(k))return rattle(k);
    const sm=this.stam();if(sm.v<1){this.stPop();return}this.stSet(sm.v-1);this.q('adv',1);HUB.pickLv=HUB.lv();this.hide();this.inRun=true;this.pickK=k;newRun()};
  p.querySelectorAll('.h-lv').forEach(b=>b.onclick=()=>{this.sfx();const v=Math.max(1,Math.min(dm,L+ +b.dataset.d));LS.set('k52_hublv',String(v));const s=car.scrollLeft;this.r_home();const c=document.querySelector('#m-home .m-car');if(c)c.scrollLeft=s});
  p.querySelectorAll('.h-mb').forEach(b=>b.onclick=()=>{this.sfx();const a=b.dataset.h;if(a==='chap')HUB.chapPop();else if(a==='idle')HUB.idlePop();else who(ks[idx()])});
  const tk=p.querySelector('.h-tick span');let ti=Math.floor(Math.random()*TIPS.length);const tip=()=>{if(!tk.isConnected)return clearInterval(tv);tk.classList.remove('in');void tk.offsetWidth;tk.textContent=TIPS[ti++%TIPS.length];tk.classList.add('in')};const tv=setInterval(tip,6000);tip();
  to(ks.indexOf(cur),0);requestAnimationFrame(()=>to(ks.indexOf(cur),0));HUB.topExtra();
  if(HUB.welcome){HUB.welcome=false;setTimeout(()=>HUB.welcomePop(),600)}};

Object.assign(HUB,{
  welcomePop(){META.pop(`<div class="m-t">アップデート記念</div><div class="m-note2">新しい「装備」「育成」「ダンジョン」ができた！<br>記念のプレゼントを受け取ってね。</div>${this.rw({gold:1000,ticket:5,stone:10},'big')}
<div class="m-how hb-how">・育成：金貨でHP・攻撃力・ブロックをきたえる\n・装備：分解・強化石・プリセット\n・ダンジョン：道化師の塔と日替わりダンジョン\n・ショップ：召喚の天井とUP装備</div><button class="m-buy" data-a="ok">OK</button>`,d=>{d.querySelector('[data-a=ok]').onclick=()=>{META.sfx();d.remove()}})},
  goldPop(){const m=this.mat();META.pop(`<div class="m-t">持ち物</div><div class="m-list">${[['gold',this.gold(),'育成・遺物・強化に使う'],['stone',m.stone,'装備の強化に使う'],['shard',m.shard,'遺物の強化に使う'],['ticket',m.ticket,'ショップの召喚に使う']].map(([k,v,d])=>`<div class="m-row2"><img class="hb-ri" src="${IC[k]()}" alt=""><div class="m-qn">${NM[k]}<small>　${d}</small></div><b class="m-v">${N(v)}</b></div>`).join('')}</div>`)},
  resultPop(r){META.pop(`<div class="m-t">冒険の成果</div><div class="m-note2">持ち帰ったもの</div>${this.rw(r,'big')}<div class="m-note2">金貨は「育成」、強化石は「装備」で使える</div><button class="m-buy" data-a="ok">OK</button>`,d=>{d.querySelector('[data-a=ok]').onclick=()=>{META.sfx();d.remove()}})},
  chapPop(){const B=this.bestLv(),g=this.chapGot(),dm=this.dmax();let rows='';
    for(let L=dm;L>=1;L--)for(const[f]of this.CHR){const id=L+'-'+f,ok=(B[L]||0)>=f,got=g.includes(id);rows+=`<div class="m-row2${got?' off':''}"><div class="m-qn">Lv${L} ${this.CH[L-1]}<small><br>第${f}階層に到達　(${Math.min(f,B[L]||0)}/${f})</small></div>${this.rw(this.chapR(L,f),'s')}<button class="m-buy s" data-c="${id}"${ok&&!got?'':' disabled'}>${got?'✓':'受取'}</button></div>`}
    META.pop(`<div class="m-t">章の報酬</div><div class="m-list hb-scroll">${rows}</div><div class="m-note2">ダンジョンLvごとに、深く進むほどもらえる</div>`,
      d=>d.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{const id=b.dataset.c,[L,f]=id.split('-').map(Number),gg=this.chapGot();if(gg.includes(id)||(this.bestLv()[L]||0)<f)return;gg.push(id);SV('k52_chap',gg);this.give(this.chapR(L,f));snd('upgrade');d.remove();this.chapPop()}))},
  idlePop(){const g=this.idleNow(),r=this.idleRate();
    META.pop(`<div class="m-t">遠征</div><img class="m-big s" src="${PIC('ic_idle','it_8')}" alt=""><div class="m-note2">仲間の札使いが、迷宮を探索している。<br>最大${this.IDLEH}時間ぶん、金貨と強化石がたまる。</div>
<div class="hb-idle"><div class="m-qb"><i style="width:${g.h/this.IDLEH*100}%"></i></div><small>${clock(g.h*3.6e6)} / ${this.IDLEH}:00:00</small></div>${this.rw({gold:g.gold,stone:g.stone},'big')}
<div class="m-note2">1時間で 金貨${N(r.gold)}・強化石${r.stone.toFixed(1)}<br>（ダンジョンLvと塔の階で増える）</div><button class="m-buy" data-a="get"${g.gold>=1?'':' disabled'}>受け取る</button>`,
      d=>{d.querySelector('[data-a=get]').onclick=()=>{const x=this.idleGet();if(!x)return;snd('upgrade');d.remove();this.toast(this.rtxt(x).replace(/\n/g,'　'));META.r_home()}})}
});

/* ---------- 装備 ---------- */
META.r_train=function(){if(document.getElementById('m-gear'))this.r_gear()};
META.r_gear=function(){const p=document.getElementById('m-gear'),ks=Object.keys(CHARS).filter(k=>!this.locked(k));let k=this.trainK||this.homeK||'trump';if(!ks.includes(k))k=ks[0];this.trainK=k;
  const C=CHARS[k],e=EQ.eqOf(k),v=EQ.inv(),t=HUB.stats(k),pre=HUB.pre(k),m=HUB.mat(),si=s=>EQ.SL.findIndex(x=>x[0]===s);
  const slot=([s,n])=>{const it=v.find(x=>x.u===e[s]);return `<button class="t-slot${it?' q'+it.r:''}" data-s="${s}">${it?`<img src="${this.eqIc(it)}" alt="">${it.lv?`<em>+${it.lv}</em>`:''}`:'<span class="t-plus">＋</span>'}<i>${n}</i></button>`};
  const ex=Object.fromEntries(Object.entries(t).filter(([q])=>!['hp','def','atk'].includes(q)));
  const cell=it=>{const o=EQ.owner(it.u);return `<button class="t-cell q${it.r}" data-u="${it.u}"><img src="${this.eqIc(it)}" alt=""><i>${EQ.RN[it.r]}</i>${it.lv?`<em>+${it.lv}</em>`:''}${o?`<s>${CHARS[o].n.slice(0,1)}</s>`:''}${it.lk?'<u>🔒</u>':''}</button>`};
  const sorted=v.slice().sort((a,b)=>b.r-a.r||(b.lv||0)-(a.lv||0)||si(a.s)-si(b.s));
  p.innerHTML=`<div class="t-head"><button class="t-arw" data-d="-1"${ks.length<2?' disabled':''}>‹</button><div class="t-nm" style="--c:${C.col}"><b>${C.n}</b><i>${C.t}</i></div><button class="t-arw" data-d="1"${ks.length<2?' disabled':''}>›</button></div>
<div class="hb-pre"><span>プリセット</span>${[0,1,2].map(i=>`<button data-p="${i}" class="${pre.cur===i?'on':''}${pre.l[i]?' has':''}">${i+1}</button>`).join('')}<button class="sv">保存</button></div>
<div class="t-body"><div class="t-col">${EQ.SL.slice(0,4).map(slot).join('')}</div><div class="t-pic" style="--c:${C.col}"><img src="${PIC(CHR.mo(k,'idle'),C.img)}" alt=""></div><div class="t-col">${EQ.SL.slice(4).map(slot).join('')}</div></div>
<div class="t-stats">${[['hp','HP'],['atk','攻撃'],['def','防御']].map(([q,n])=>`<div><small>${n}</small><b>+${t[q]||0}${q==='atk'?'%':''}</b></div>`).join('')}<div class="pw"><small>戦力</small><b>${N(HUB.power(k))}</b></div></div>
<div class="t-sub">${EQ.fmt(ex)||'スロットをタップして付けかえ'}<br><small>装備＋育成＋遺物＋解禁ボーナス＋★ランクの合計</small></div>
<div class="hb-bar"><span class="t-cnt">持ち物 ${v.length}</span>${HUB.rw({stone:m.stone},'s')}<button class="hb-sbtn" data-a="dis">分解</button><button class="hb-sbtn gr" data-a="ci">専用</button></div>
<div class="hb-inv">${sorted.map(cell).join('')||'<div class="m-note2">まだ装備がない。ショップの召喚やダンジョンで手に入る</div>'}</div>`;
  p.querySelectorAll('.t-arw').forEach(b=>b.onclick=()=>{this.sfx();const i=ks.indexOf(k);this.trainK=ks[(i+ +b.dataset.d+ks.length)%ks.length];this.r_gear()});
  p.querySelectorAll('.t-slot').forEach(b=>b.onclick=()=>{this.sfx();this.slotPop(k,b.dataset.s)});
  p.querySelectorAll('.hb-pre [data-p]').forEach(b=>b.onclick=()=>{this.sfx();const i=+b.dataset.p;if(HUB.preLoad(k,i))HUB.toast(`プリセット${i+1}を付けた`);else HUB.toast(`プリセット${i+1}：「保存」で今の装備を記録`);this.r_gear()});
  p.querySelector('.hb-pre .sv').onclick=()=>{this.sfx();const i=HUB.pre(k).cur;HUB.preSave(k,i);HUB.toast(`プリセット${i+1}に保存した`);this.r_gear()};
  p.querySelector('[data-a=dis]').onclick=()=>{this.sfx();HUB.disPop()};p.querySelector('[data-a=ci]').onclick=()=>{this.sfx();if(window.GACHA)GACHA.ciListPop(k)};
  p.querySelectorAll('.hb-inv .t-cell').forEach(b=>b.onclick=()=>{this.sfx();HUB.itemPop(b.dataset.u)})};

META.upPop=function(u){const it=EQ.item(u);if(!it)return;const lv=it.lv||0,max=lv>=EQ.MAXLV,mats=EQ.inv().filter(x=>x.u!==u&&x.s===it.s&&x.r===it.r&&EQ.free(x.u)&&!x.lk).sort((a,b)=>(a.lv||0)-(b.lv||0)),c=HUB.upCost(it),ok=HUB.has(c),m=HUB.mat();
  this.pop(`<div class="m-t">強化</div><div class="t-up q${it.r}"><img src="${this.eqIc(it)}" alt=""><b>${EQ.name(it)}</b><small>${EQ.fmt(EQ.st(it))}${max?'':`<br>▼<br><em>${EQ.fmt(EQ.st({...it,lv:lv+1}))}</em>`}</small></div>
${max?'<div class="m-note2">最大まで強化ずみ</div>':`<div class="hb-acts col"><button class="m-buy s" data-a="st"${ok?'':' disabled'}>${HUB.rw(c,'s')}で強化</button></div><div class="m-note2">所持 ${HUB.rw({stone:m.stone,gold:HUB.gold()},'s')}<br>最大 +${EQ.MAXLV}</div>`}`,
    d=>{const go=(f)=>{if(!f())return;snd('upgrade');d.remove();this.r_gear();this.upPop(u)};const a=d.querySelector('[data-a=st]'),b=d.querySelector('[data-a=dup]');
      if(a)a.onclick=()=>go(()=>HUB.upStone(u));if(b)b.onclick=()=>go(()=>mats.length&&EQ.enhance(u,mats[0].u))})};
META.fusePop=function(){const v=EQ.inv().filter(x=>EQ.free(x.u)&&!x.lk&&x.r<3).sort((a,b)=>a.r-b.r||(a.lv||0)-(b.lv||0)||a.s.localeCompare(b.s));let sel=[];
  this.pop(`<div class="m-t">合成</div><div class="m-note2">同じレア度の装備3つで、<br>1つ上のレア度の装備ができる（部位はランダム）</div><button class="hb-sbtn" data-a="auto">おまかせ選択</button><div class="t-grid">${v.map(it=>`<button class="t-cell q${it.r}" data-u="${it.u}"><img src="${this.eqIc(it)}" alt=""><i>${EQ.RN[it.r]}</i>${it.lv?`<em>+${it.lv}</em>`:''}</button>`).join('')}</div>${v.length?'':'<div class="m-note2">素材になる装備がない（装備中・ロック中は使えない）</div>'}<button class="m-buy" data-a="go" disabled></button>`,
    d=>{const go=d.querySelector('[data-a=go]'),upd=()=>{d.querySelectorAll('.t-cell').forEach(c=>c.classList.toggle('on',sel.includes(c.dataset.u)));go.disabled=sel.length!==3;go.textContent=sel.length===3?'合成する':`3つえらんでね（${sel.length}/3）`};
      d.querySelectorAll('.t-cell').forEach(c=>c.onclick=()=>{this.sfx();const u=c.dataset.u,r=EQ.item(u).r;if(sel.includes(u))sel=sel.filter(x=>x!==u);else{if(sel.length&&EQ.item(sel[0]).r!==r)sel=[];if(sel.length<3)sel.push(u)}upd()});
      d.querySelector('[data-a=auto]').onclick=()=>{this.sfx();for(let r=0;r<3;r++){const s=v.filter(x=>x.r===r);if(s.length>=3){sel=s.slice(0,3).map(x=>x.u);break}}if(sel.length<3)HUB.toast('同じレア度が3つない');upd()};
      go.onclick=()=>{const it=EQ.fuse(sel);if(!it)return;d.remove();this.r_gear();this.getPop([it],'合成成功！')};upd()})};
META.getPop=function(its,title){snd('upgrade');
  this.pop(`<div class="m-t">${title}</div><div class="g-res${its.length>1?' many':''}">${its.map((it,i)=>`<div class="g-card q${it.r}${it.up?' up':''}" style="animation-delay:${i*.12}s"><img src="${this.eqIc(it)}" alt=""><i>${EQ.RN[it.r]}</i>${it.up?'<u>UP</u>':''}<b>${EQ.NM[it.s][it.r]}</b></div>`).join('')}</div>${its.length===1?`<div class="m-note2">${EQ.sname(its[0].s)}　${EQ.fmt(EQ.st(its[0]))}</div>`:''}<div class="m-note2">「装備」タブで付けられる</div>`);
  if(its.some(x=>x.r>=3))setTimeout(()=>fx('light_rain',document.querySelector('#meta .m-modal:last-child .g-res'),{size:340,theme:'holy'}),150)};
META.gachaFx=function(its){const best=Math.max(...its.map(x=>x.r)),d=document.createElement('div');d.className='g-fx q'+best;d.innerHTML=`<img src="${PIC('gacha_orb','cr_3')}" alt="">`;this.el().appendChild(d);snd('combo',best*2+3);
  fx('summon_gate',d.querySelector('img'),{size:420});setTimeout(()=>{d.remove();this.getPop(its,its.length>1?'10連 召喚結果':'召喚結果')},1500)};

Object.assign(HUB,{
  itemPop(u){const it=EQ.item(u);if(!it)return;const k=META.trainK||this.fk(),o=EQ.owner(u),mine=o===k&&EQ.eqOf(k)[it.s]===u;
    META.pop(`<div class="m-t">${EQ.sname(it.s)}</div><div class="t-up q${it.r}"><img src="${META.eqIc(it)}" alt=""><b>${EQ.name(it)}</b><small>${EQ.RN[it.r]}　${EQ.fmt(EQ.st(it))}</small></div><div class="m-note2">${o?CHARS[o].n+'が装備中':'だれも装備していない'}${it.lk?'　🔒ロック中':''}</div>
<div class="hb-acts"><button class="m-buy s" data-a="eq">${mine?'外す':CHARS[k].n+'に装備'}</button><button class="m-buy s" data-a="up"${(it.lv||0)>=EQ.MAXLV?' disabled':''}>強化</button><button class="m-buy s" data-a="dis"${o||it.lk?' disabled':''}>分解</button><button class="m-buy s" data-a="lk">${it.lk?'ロック解除':'ロック'}</button></div>`,
      d=>d.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{META.sfx();const a=b.dataset.a;d.remove();
        if(a==='eq'){EQ.equip(k,it.s,mine?null:u);META.r_gear()}else if(a==='up')META.upPop(u);else if(a==='lk'){this.lockT(u);META.r_gear();this.itemPop(u)}
        else if(a==='dis'){const r=this.dismantle([u]);if(r){snd('upgrade');this.toast('分解：'+this.rtxt(r).replace(/\n/g,'　'))}META.r_gear()}}))},
  disPop(){const v=EQ.inv().filter(x=>EQ.free(x.u)&&!x.lk).sort((a,b)=>a.r-b.r||(a.lv||0)-(b.lv||0));let sel=[];
    META.pop(`<div class="m-t">分解</div><div class="m-note2">いらない装備を、強化石と金貨にする<br>（装備中・ロック中は出てこない）</div><div class="hb-acts">${[0,1,2].map(r=>`<button class="hb-sbtn" data-q="${r}">${EQ.RN[r]}をぜんぶ</button>`).join('')}</div>
<div class="t-grid">${v.map(it=>`<button class="t-cell q${it.r}" data-u="${it.u}"><img src="${META.eqIc(it)}" alt=""><i>${EQ.RN[it.r]}</i>${it.lv?`<em>+${it.lv}</em>`:''}</button>`).join('')}</div>${v.length?'':'<div class="m-note2">分解できる装備がない</div>'}<div class="hb-gain"></div><button class="m-buy" data-a="go" disabled>分解する</button>`,
      d=>{const go=d.querySelector('[data-a=go]'),gain=d.querySelector('.hb-gain'),upd=()=>{d.querySelectorAll('.t-cell').forEach(c=>c.classList.toggle('on',sel.includes(c.dataset.u)));go.disabled=!sel.length;
          gain.innerHTML=sel.length?`${sel.length}こ → ${this.rw(this.disVal(v.filter(x=>sel.includes(x.u))),'s')}`:'えらんでね'};
        d.querySelectorAll('.t-cell').forEach(c=>c.onclick=()=>{META.sfx();const u=c.dataset.u;sel=sel.includes(u)?sel.filter(x=>x!==u):sel.concat(u);upd()});
        d.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{META.sfx();const r=+b.dataset.q,us=v.filter(x=>x.r===r).map(x=>x.u),all=us.every(x=>sel.includes(x));sel=all?sel.filter(x=>!us.includes(x)):[...new Set(sel.concat(us))];upd()});
        go.onclick=()=>{if(sel.some(u=>(EQ.item(u)||{}).r>=2)&&!go.dataset.ok){go.dataset.ok='1';go.textContent='SR以上もふくむ。本当に分解する';return}const r=this.dismantle(sel);if(!r)return;snd('upgrade');d.remove();META.r_gear();this.toast('分解：'+this.rtxt(r).replace(/\n/g,'　'))};upd()})}
});

/* ---------- 育成 ---------- */
const TRIC={hp:()=>PIC('ic_tr_hp','it_15'),atk:()=>PIC('ic_tr_atk','eq_weapon_2'),def:()=>PIC('ic_tr_def','eq_body_2')};
META.r_grow=function(){const p=document.getElementById('m-grow'),tab=HUB.gtab;
  p.innerHTML=`<div class="hb-tabs"><button data-g="tr" class="${tab==='tr'?'on':''}">トレーニング</button><button data-g="ar" class="${tab==='ar'?'on':''}">遺物</button></div><div class="hb-gw"></div>`;
  p.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{this.sfx();HUB.gtab=b.dataset.g;this.r_grow()});
  const w=p.querySelector('.hb-gw');if(tab==='ar')HUB.rArts(w);else HUB.rTrain(w)};
Object.assign(HUB,{
  rTrain(w,keep){const t=this.tr(),L=this.trSum(),g=this.gold();let rows='';
    for(let l=150;l>=0;l-=5){const on=L>=l,got=t.got.includes(l),rd=on&&!got&&l>0;
      rows+=`<div class="gl-row${on?' on':''}${l%10?'':' rk'}${l===Math.floor(L/5)*5?' cur':''}" data-l="${l}"><span class="gl-l">${l}</span><span class="gl-n">${l%10?'<i class="gl-dm"></i>':`<span class="gl-rk">${IMG('rk_'+l/10)?`<img src="${IMG('rk_'+l/10)}" alt="">`:'<i></i>'}<b>${this.rank(l)}</b></span>`}</span>${l?`<button class="gl-rw${rd?' rd':''}${got?' got':''}" data-l="${l}"${rd?'':' disabled'}>${this.rw(this.mile(l),'s')}${got?'<s>✓</s>':''}</button>`:'<span></span>'}</div>`}
    const lad0=w.querySelector('.gw-lad'),sc=keep&&lad0?lad0.scrollTop:null;
    w.innerHTML=`<div class="gw-top"><span>ランク <b>${this.rank(L)}</b></span><span>合計 <b>Lv${L}</b>/150</span></div><div class="gw-lad">${rows}</div>
<div class="gw-sum">${this.TR.map(x=>`${x.n} <b>+${this.val(x,t[x.k])}${x.u}</b>`).join('　')}</div>
<div class="gw-cards">${this.TR.map(x=>{const lv=t[x.k],mx=lv>=this.TRMAX,c=this.trCost(lv);return `<button class="gw-c${!mx&&g<c?' no':''}" data-s="${x.k}"${mx?' disabled':''}><img src="${TRIC[x.k]()}" alt=""><small>Lv${lv}/${this.TRMAX}</small><b>${x.n}</b><em>+${this.val(x,lv)}${x.u}</em><u>${x.ex}</u><span>${mx?'MAX':`<img src="${IC.gold()}" alt="">${N(c)}`}</span></button>`}).join('')}</div>
<div class="m-note2">金貨でトレーニング。5人ぜんいんが強くなる（ブロックの端数は合計で切り捨て）</div>`;
    const lad=w.querySelector('.gw-lad'),cur=w.querySelector('.gl-row.cur');if(sc!=null)lad.scrollTop=sc;else if(cur)lad.scrollTop=Math.max(0,cur.offsetTop-lad.clientHeight*.55);
    w.querySelectorAll('.gw-c').forEach(b=>b.onclick=()=>{const k=b.dataset.s;if(this.trUp(k)){snd('upgrade');this.rTrain(w,1);fx('levelup',w.querySelector(`.gw-c[data-s=${k}]`),{size:150})}else{snd('deselect');this.toast(this.tr()[k]>=this.TRMAX?'最大レベル':'金貨が足りない')}});
    w.querySelectorAll('.gl-rw').forEach(b=>b.onclick=()=>{const r=this.mileGet(+b.dataset.l);if(!r)return;snd('upgrade');this.toast('ランク報酬：'+this.rtxt(r).replace(/\n/g,'　'));this.rTrain(w,1)})},
  rArts(w){const m=this.mat();
    w.innerHTML=`<div class="gw-top">${this.rw({shard:m.shard,gold:this.gold()},'s')}</div><div class="ar-grid">${this.ARTS.map(x=>{const lv=this.arLv(x.id),mx=lv>=this.ARMAX,c=this.arCost(lv),ok=this.has(c);
      return `<div class="ar-c${lv?'':' lock'}"><img src="${IMG(x.ic)}" alt=""><div class="ar-in"><b>${x.n}<span class="ar-lv">Lv${lv}/${this.ARMAX}</span></b><small>${x.d} <em>+${this.val(x,lv)}${x.u}</em>${mx?'':`　→ +${this.val(x,lv+1)}${x.u}`}</small></div><button class="m-buy s ar-b" data-a="${x.id}"${mx||!ok?' disabled':''}>${mx?'MAX':`<span>${lv?'強化':'解放'}</span>${this.rw(c,'s')}`}</button></div>`}).join('')}</div>
<div class="m-note2">遺物は5人ぜんいんに効く。星の欠片は「星の祭壇」や塔で手に入る</div>`;
    w.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{if(!this.arUp(b.dataset.a)){this.toast('素材が足りない');return}snd('upgrade');const card=b.closest('.ar-c'),i=[...w.querySelectorAll('.ar-c')].indexOf(card);this.rArts(w);fx('levelup',w.querySelectorAll('.ar-c')[i],{size:150})})}
});

/* ---------- ダンジョン ---------- */
META.r_dungeon=function(){const p=document.getElementById('m-dungeon'),k=HUB.fk(),C=CHARS[k],tw=HUB.tw(),o=HUB.dg(),busy=this.inRun;
  p.innerHTML=`<div class="dg-hero" style="--c:${C.col}"><img src="${IMG(C.img)}" alt=""><span>出撃 <b>${C.n}</b>　戦力 <b>${N(HUB.power(k))}</b></span><button class="hb-sbtn" data-a="ch">変更</button></div>
${busy?'<div class="dg-busy">冒険中：いまの冒険を終えると挑める</div>':''}
<div class="dg-card tw" data-d="tower" style="background-image:url(${PIC('bn_tower','bg_joker')})"><div class="dg-t"><b>道化師の塔</b><small>どこまで登れるかな？</small></div><div class="dg-tix"><img src="${IC.pass()}" alt=""><b>${tw.v}/${HUB.TWMAX}</b><small>${HUB.twLeft()}</small></div><div class="dg-rw">次の階 ${HUB.rw(HUB.twRw(tw.best+1),'s')}</div><div class="dg-pr"><small>到達</small><b>第${tw.best}階</b></div></div>
<div class="hb-sec"><span>日替わりダンジョン</span></div>
${HUB.DG.map(D=>{const left=HUB.DGT-(o.used[D.id]||0),c=o.clr[D.id]||0,L=Math.max(1,c);return `<div class="dg-card${left?'':' off'}" data-d="${D.id}" style="background-image:url(${PIC('bn_'+D.id,D.bg)})"><div class="dg-t"><b>${D.n}</b><small>${D.d}</small></div><div class="dg-tix"><b>${left}/${HUB.DGT}</b></div><div class="dg-rw">段${L} ${HUB.rw(D.rw(L),'s')}</div><div class="dg-pr"><small>クリア</small><b>段${c}</b></div>${left?'':'<div class="dg-out">今日のチケットを使い切った</div>'}</div>`}).join('')}
<div class="m-note2">日替わりダンジョンのチケットは毎日0時に回復</div>`;
  p.querySelector('[data-a=ch]').onclick=()=>{this.sfx();const ks=Object.keys(CHARS).filter(x=>!this.locked(x)),i=ks.indexOf(k);LS.set('k52_fk',ks[(i+1)%ks.length]);this.r_dungeon()};
  p.querySelectorAll('.dg-card').forEach(c=>c.onclick=()=>{this.sfx();const d=c.dataset.d;if(d==='tower')HUB.towerPop();else HUB.dgPop(d)})};
Object.assign(HUB,{
  towerPop(){const o=this.tw(),T=o.best+1,g=T%5===0;
    META.pop(`<div class="m-t">道化師の塔　第${T}階</div><img class="m-big s" src="${PIC('ic_tower','it_4')}" alt=""><div class="m-list"><div class="m-row2"><div class="m-qn">${g?'★ 階の主が待つ':'魔物の群れ'}</div><b class="m-v">${g?'主の階':'ふつうの階'}</b></div><div class="m-row2"><div class="m-qn">目安の戦力</div><b class="m-v">${N(this.twRec(T))}</b></div><div class="m-row2"><div class="m-qn">突破の報酬</div>${this.rw(this.twRw(T),'s')}</div></div>
<div class="m-note2">デッキは最初の札だけ。装備・育成・遺物の力で戦う<br>出撃：${CHARS[this.fk()].n}（戦力 ${N(this.power(this.fk()))}）</div><button class="m-buy" data-a="go"${o.v<1||META.inRun?' disabled':''}><img src="${IC.pass()}" alt="">1 で挑戦</button><div class="m-note2">チケット ${o.v}/${this.TWMAX}（2時間で1回復）</div>`,
      d=>{d.querySelector('[data-a=go]').onclick=()=>{META.sfx();d.remove();this.fight('tower')}})},
  dgPop(id,L0){const D=this.DG.find(x=>x.id===id),o=this.dg(),c=o.clr[id]||0,left=this.DGT-(o.used[id]||0),L=Math.max(1,Math.min(c+1,L0||c+1));
    META.pop(`<div class="m-t">${D.n}</div><div class="hb-step"><button data-d="-1"${L>1?'':' disabled'}>‹</button><b>段 ${L}</b><button data-d="1"${L<=c?'':' disabled'}>›</button></div>
<div class="m-list"><div class="m-row2"><div class="m-qn">目安の戦力</div><b class="m-v">${N(this.dgRec(L))}</b></div><div class="m-row2"><div class="m-qn">報酬</div>${this.rw(D.rw(L),'s')}</div></div>
<div class="hb-acts"><button class="m-buy s" data-a="go"${left&&!META.inRun?'':' disabled'}>挑戦</button><button class="m-buy s" data-a="sw"${left&&L<=c?'':' disabled'}>スキップ</button></div>
<div class="m-note2">のこり ${left}/${this.DGT}回（毎日0時に回復）<br>クリアした段は「スキップ」で報酬だけもらえる</div>`,
      d=>{d.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{META.sfx();d.remove();this.dgPop(id,L+ +b.dataset.d)});
        d.querySelector('[data-a=go]').onclick=()=>{META.sfx();d.remove();this.fight(id,L)};
        d.querySelector('[data-a=sw]').onclick=()=>{if(L>c||!this.dgUse(id))return;META.q('dgn',1);const r=this.give(D.rw(L),true);snd('upgrade');d.remove();META.r_dungeon();this.toast('スキップ：'+this.rtxt(r).replace(/\n/g,'　'))}})}
});

/* ---------- ショップ ---------- */
META.r_shop=function(){const p=document.getElementById('m-shop'),t=HUB.stab;
  p.innerHTML=`<div class="hb-tabs">${[['gacha','召喚'],['pack','パック'],['res','資源'],['pay','購入']].map(([k,n])=>`<button data-s="${k}" class="${t===k?'on':''}">${n}</button>`).join('')}</div><div class="hb-sw"></div>`;
  p.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{this.sfx();HUB.stab=b.dataset.s;this.r_shop()});
  const w=p.querySelector('.hb-sw');({gacha:()=>HUB.sGacha(w),pack:()=>HUB.sPack(w),res:()=>HUB.sRes(w),pay:()=>{w.innerHTML=`${window.GACHA?GACHA.saleBanner():''}<div class="m-grid">${this.PAY.filter(i=>!(i.hide&&i.hide())).map(i=>this.card(i,'pay')).join('')}</div><div class="m-note2">¥10,000で 15,000クリスタル（10連10回ぶん）</div>`;this.bind(w,this.PAY)}}[t]||(()=>HUB.sGacha(w)))()};
META.r_gacha=function(){HUB.stab='gacha';if(this.tab==='shop')this.r_shop()};
Object.assign(HUB,{
  sGacha(w){const G=EQ.GACHA,g=this.gp(),m=this.mat(),up=this.upSlots(),se=this.season(),cr=META.cr();
    const btn=n=>{const tk=m.ticket>=n,c=n>1?G.ten:G.one;return `<button class="m-buy g-b${n>1?' ten':''}" data-n="${n}"${tk||cr>=c?'':' disabled'}><small>${n>1?'10回':'1回'}</small><span><img src="${tk?IC.ticket():IC.cr()}" alt="">${tk?'×'+n:N(c)}</span></button>`};
    w.innerHTML=`<div class="sh-up"><div class="hb-h">今シーズンのUP装備<small>更新まで ${days(se.left)}</small></div><div class="sh-ups">${up.map(s=>`<div class="sh-u q3"><img src="${IMG('eq_'+s+'_3')}" alt=""><i>UP</i><span>${EQ.NM[s][3]}</span></div>`).join('')}</div></div>
<div class="g-ban"><img src="${PIC('gacha_banner','ev_banner')}" alt=""><div class="g-tt"><b>五界の装備召喚</b><small>SSRの半分以上がUP装備</small></div></div>
<div class="sh-pity"><div>・あと <b>${Math.max(1,this.GP.sr-g.sr)}</b> 回以内に SR以上 確定</div><div>・あと <b>${Math.max(1,this.GP.up-g.up)}</b> 回以内に UP装備（SSR）確定</div></div>
<div class="g-rate">${EQ.RN.map((n,i)=>`<span class="q${i}">${n} ${G.w[i]}%</span>`).join('')}</div>
<div class="g-btns">${btn(1)}${btn(10)}</div><div class="m-note2">召喚札 ${m.ticket}枚（札がないときはクリスタル）</div>
<div class="sh-sel"><span>${this.GP.sel}回ごとに<br>UP装備選択券</span><div class="sh-bar"><i style="width:${g.sel/this.GP.sel*100}%"></i></div><b>${g.sel}/${this.GP.sel}</b>${g.selT?`<button class="hb-sbtn gr" data-a="sel">選択券×${g.selT}</button>`:''}</div>`;
    w.querySelectorAll('.g-b').forEach(b=>b.onclick=()=>{const n=+b.dataset.n,c=n>1?G.ten:G.one;if(this.mat().ticket>=n)this.add({ticket:n},-1);else if(META.cr()>=c)META.addCr(-c);else return;META.sfx();const its=this.pull(n);this.sGacha(w);META.gachaFx(its)});
    const s=w.querySelector('[data-a=sel]');if(s)s.onclick=()=>{META.sfx();this.selPop(w)}},
  selPop(w){const up=this.upSlots();META.pop(`<div class="m-t">UP装備選択券</div><div class="m-note2">好きなUP装備（SSR）を1つえらぶ</div><div class="sh-ups">${up.map(s=>`<button class="sh-u q3" data-s="${s}"><img src="${IMG('eq_'+s+'_3')}" alt=""><i>UP</i><span>${EQ.NM[s][3]}</span></button>`).join('')}</div>`,
    d=>d.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const g=this.gp();if(g.selT<1)return;g.selT--;SV('k52_gacha',g);const it=EQ.add(b.dataset.s,3);d.remove();this.sGacha(w);META.getPop([Object.assign({},it,{up:true})],'UP装備を手に入れた！')}))},
  shRow(x){const left=this.sdLeft(x),c=this.cost(x),ok=left>0&&(!c||this.has(c));
    return `<div class="sh-row${left>0?'':' off'}"><img src="${x.ic()}" alt=""><div class="sh-in"><b>${x.n}</b>${this.rw(x.get,'s')}<small>今日あと${left}回</small></div><button class="m-buy s" data-b="${x.id}"${ok?'':' disabled'}>${c?this.rw(c,'s'):'無料'}</button></div>`},
  bindRows(w,list,re){w.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{const x=list.find(y=>y.id===b.dataset.b),r=x&&this.buy(x);if(!r){this.toast('買えない');return}snd('upgrade');this.toast('手に入れた：'+this.rtxt(r).replace(/\n/g,'　'));re()})},
  sPack(w){const shop=META.SHOP.filter(i=>!i.soon);w.innerHTML=`<div class="sh-list">${this.PACKS.map(x=>this.shRow(x)).join('')}</div><div class="hb-sec"><span>冒険の準備</span></div><div class="m-grid">${shop.map(i=>META.card(i,'shop')).join('')}</div><div class="m-note2">パックはゲーム内のクリスタルで買える（毎日0時に回数が回復）</div>`;
    this.bindRows(w,this.PACKS,()=>this.sPack(w));META.bind(w,shop)},
  sRes(w){w.innerHTML=`<div class="sh-list">${this.RES.map(x=>this.shRow(x)).join('')}</div><div class="m-note2">金貨とクリスタルで素材を交換（毎日0時に回数が回復）</div>`;this.bindRows(w,this.RES,()=>this.sRes(w))}
});

/* ---------- ランキング・闘技場（オフラインのAIライバル） ---------- */
META.p_rank=function(){HUB.rankPop('tw')};
META.p_tower=function(){this.go('dungeon');HUB.towerPop()};
META.p_arena=function(){HUB.arenaPop()};
Object.assign(HUB,{
  rankPop(kind){const k=this.fk(),me=kind==='tw'?this.tw().best:this.power(k),list=this.npcs(kind).concat([{n:'あなた',v:me,me:1,k}]).sort((a,b)=>b.v-a.v||(b.me?1:0)-(a.me?1:0)),pos=list.findIndex(x=>x.me)+1;
    let ach=0;try{ach=achv().all}catch(e){}
    META.pop(`<div class="m-t">ランキング</div><div class="hb-tabs">${[['tw','道化師の塔'],['pw','戦力']].map(([x,n])=>`<button data-k="${x}" class="${kind===x?'on':''}">${n}</button>`).join('')}</div><div class="m-note2">今週のライバル（オフラインのAI）　あなたは <b class="m-v">${pos}位</b></div>
<div class="m-list hb-scroll">${list.map((x,i)=>`<div class="m-row2 rk${x.me?' me':''}"><b class="rk-n">${i+1}</b><img src="${IMG(CHARS[x.k].img)}" alt=""><div class="m-qn">${x.n}</div><b class="m-v">${kind==='tw'?'第'+x.v+'階':N(x.v)}</b></div>`).join('')}</div>
<div class="m-note2">最深到達 第${+(LS.get('k52_best')||0)}階層　解放 Lv${this.dmax()}　達成率 ${ach}%<br>みんなとのオンラインランキングは準備中</div>`,
      d=>{d.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{META.sfx();d.remove();this.rankPop(b.dataset.k)});const me=d.querySelector('.rk.me');if(me)me.scrollIntoView({block:'center'})})},
  arenaPop(){const o=this.arena(),k=this.fk(),P=this.power(k);
    META.pop(`<div class="m-t">闘技場</div><div class="m-note2">AIライバルと戦力で勝負（オフライン）</div><div class="ar-head"><span>${this.arRank(o.pts)}</span><b>${o.pts}pt</b><span>${o.w}勝 ${o.l}敗</span></div>
<div class="m-list">${o.opp.map((x,i)=>`<div class="m-row2"><img class="ar-pic" src="${IMG(CHARS[x.k].img)}" alt=""><div class="m-qn">${x.n}<small><br>${CHARS[x.k].t}・戦力 ${N(x.p)}</small></div><button class="m-buy s" data-i="${i}"${o.tix>0?'':' disabled'}>挑戦</button></div>`).join('')}</div>
<div class="m-note2">あなた：${CHARS[k].n}（戦力 ${N(P)}）<br>挑戦 のこり${o.tix}/5（毎日0時に回復）　ポイントは毎週リセット</div>`,
      d=>d.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{META.sfx();d.remove();this.arenaFight(+b.dataset.i)}))},
  arenaFight(i){const o=this.arena(),x=o.opp[i],k=this.fk();if(!x||o.tix<1)return;o.tix--;const P=this.power(k),win=Math.random()<Math.max(.08,Math.min(.92,.5+(P-x.p)/(1.6*x.p)));
    const dp=win?10+Math.round(10*Math.min(2,x.p/P)):-6;if(win)o.w++;else o.l++;o.pts=Math.max(0,o.pts+dp);o.opp=this.arOpp();SV('k52_arena',o);const r=win?this.give({gold:150,cr:5}):null;
    META.pop(`<div class="ar-vs"><div class="ar-a" style="--c:${CHARS[k].col}"><img src="${IMG(CHARS[k].img)}" alt=""><b>あなた</b><small>${N(P)}</small></div><div class="ar-x">VS</div><div class="ar-b"><img src="${IMG(CHARS[x.k].img)}" alt=""><b>${x.n}</b><small>${N(x.p)}</small></div></div>
<div class="ar-res ${win?'w':'l'}">${win?'勝利！':'敗北…'}</div><div class="ar-pt">${dp>0?'+':''}${dp}pt</div>${r?`<div>${this.rw(r)}</div>`:''}<button class="m-buy" data-a="ok">OK</button>`,
      d=>{setTimeout(()=>snd(win?'win':'lose'),1000);d.querySelector('[data-a=ok]').onclick=()=>{META.sfx();d.remove();this.arenaPop()}})}
});

/* =================================================================== 本体へのつなぎ */
EQ.apply=function(){const t=HUB.stats(SYSK);S.eq=t;if(t.hp){S.maxhp+=t.hp;S.hp+=t.hp}if(t.gold)S.gold+=t.gold};
EQ.gacha=function(n){return HUB.pull(n)};
{const _el=META.el;META.el=function(){const m=_el.call(this);HUB.patch(m);return m}}
{const _top=META.top;META.top=function(){_top.call(this);try{HUB.topExtra()}catch(e){}}}
{const _bg=META.bg;META.bg=function(t){_bg.call(this,t);const k={gear:'home_bg',grow:'home_bg',dungeon:'bg_menu',shop:'home_bg'}[t];if(k&&IMG(k)){const b=this.el().querySelector('.m-bg');b.style.backgroundImage=`url(${IMG(k)})`}}}
{const _reach=META.reach;META.reach=function(f){_reach.call(this,f);try{if(S&&!S.mode&&typeof DLV==='number'){const o=HUB.bestLv();if(f>(o[DLV]||0)){o[DLV]=f;SV('k52_bestlv',o)}}}catch(e){}}}
{const _end=META.endRun;META.endRun=function(){let r=null;try{r=HUB.runEnd()}catch(e){}_end.apply(META,arguments);if(r)setTimeout(()=>HUB.resultPop(r),500)}}
HUB.migrate();
{const m=document.getElementById('meta');if(m){HUB.patch(m);if(!m.classList.contains('title')&&m.style.display!=='none')META.go(META.tab)}}

/* =================================================================== 見た目（メタ画面の金の縁・紫のパネルに合わせる） */
function CSS(){return `
#meta:not([style*="display: none"])~#fxLayer{z-index:9700!important}
#meta .m-bg[data-t=gear],#meta .m-bg[data-t=grow],#meta .m-bg[data-t=dungeon]{filter:brightness(.42) blur(2px)}
#meta #m-gear.on,#meta #m-grow.on,#meta #m-dungeon.on,#meta #m-shop.on{justify-content:flex-start;padding:4px 8px 14px;box-sizing:border-box}
#m-nav button{position:relative}#m-nav .m-dot{top:4px;right:calc(50% - 32px)}#m-nav img.ph{border-radius:12px;box-shadow:0 0 0 1px #c9a24a}
#m-top .m-gd{cursor:pointer}
@media (max-width:600px){#m-top{padding:0 6px!important;gap:4px!important}#meta .m-pill{height:36px;padding:0 10px 0 4px;gap:3px}#meta .m-pill img{height:26px}#meta .m-pill b{font-size:15px;min-width:28px}#meta .m-pill small{font-size:10px;min-width:0}#meta .m-rb img{height:34px}}
.hb-tag{position:absolute;top:-4px;left:50%;translate:-50% 0;font-style:normal;font-size:10px;font-weight:900;color:#fff;background:linear-gradient(#ff5a8a,#c0306a);padding:0 6px;border-radius:7px;white-space:nowrap;box-shadow:0 1px 3px #000}
.hb-tag.t{background:linear-gradient(#7a5ab0,#3a2560)}
.hb-toast{position:absolute;left:50%;top:42%;translate:-50% 0;z-index:9800;max-width:86%;padding:10px 18px;border-radius:12px;background:rgba(14,9,24,.94);border:1px solid #c9a24a;color:#fff;font-weight:900;font-size:14px;text-align:center;pointer-events:none;animation:hbT 1.9s ease-out forwards}
@keyframes hbT{0%{opacity:0;transform:translateY(10px)}12%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0}}
.hb-rws{display:inline-flex;flex-wrap:wrap;gap:5px;justify-content:center;align-items:center;vertical-align:middle}
.hb-rw{display:inline-flex;align-items:center;gap:2px;padding:1px 8px 1px 2px;border-radius:10px;background:rgba(10,6,18,.8);border:1px solid rgba(201,162,74,.6);font-size:13px;font-weight:900;color:#fff;white-space:nowrap}
.hb-rw img{height:22px;width:22px;object-fit:contain}
.hb-rws.s .hb-rw{font-size:11px;padding:0 6px 0 1px}.hb-rws.s .hb-rw img{height:17px;width:17px}
.hb-rws.big{margin:8px 0}.hb-rws.big .hb-rw{font-size:18px;padding:3px 12px 3px 4px}.hb-rws.big .hb-rw img{height:34px;width:34px}
#meta .m-buy .hb-rw{background:rgba(255,255,255,.35);border-color:rgba(60,30,0,.4);color:#1a1020}
.hb-scroll{max-height:52vh;overflow-y:auto;padding-right:2px}
.hb-how{font-size:13px;text-align:left;line-height:1.7}
.hb-ri{height:34px;width:34px;object-fit:contain}
.hb-acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0}.hb-acts.col{flex-direction:column;align-items:center}
#meta .hb-sbtn{padding:5px 14px!important;border-radius:14px!important;font-weight:900;font-size:13px;color:#fff;background:linear-gradient(#7a5ab0,#3a2560)!important;border:1px solid #c9a24a!important;display:inline-flex!important;align-items:center;gap:4px;white-space:nowrap}
#meta .hb-sbtn.gr{background:linear-gradient(#3ac08a,#1a6a48)!important}
#meta .hb-sbtn:hover{filter:brightness(1.15)!important}
.hb-tabs{display:flex;border:1px solid #c9a24a;border-radius:20px;overflow:hidden;background:rgba(12,8,20,.85);margin:0 auto 8px;flex:none;box-shadow:0 2px 10px rgba(0,0,0,.6)}
#meta .hb-tabs button{padding:6px 16px!important;font-weight:900;font-size:14px;color:#bfb3d0;white-space:nowrap}
#meta .hb-tabs button.on{background:linear-gradient(#e8c66a,#a9802c)!important;color:#1a1020}
.hb-sec{width:100%;max-width:520px;margin:12px 0 2px;display:flex;align-items:center;gap:8px;color:#ffd77a;font-weight:900;font-size:13px;letter-spacing:.2em;flex:none}.hb-sec::before,.hb-sec::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,transparent,#d9a640,transparent)}
.hb-step{display:flex;align-items:center;justify-content:center;gap:16px;margin:4px 0}.hb-step b{font-size:24px;color:#ffe08a;min-width:90px}
#meta .hb-step button{width:40px;height:40px;display:flex!important;align-items:center;justify-content:center;font-size:28px;color:#ffd77a;border-radius:50%!important;background:rgba(10,6,18,.7)!important;border:1px solid rgba(255,215,122,.6)!important}
#meta .hb-step button:disabled{opacity:.3}
/* --- 冒険（ホーム） --- */
#m-home .h-head{position:absolute;top:0;left:88px;right:88px;z-index:3;display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center}
.h-best{font-size:12px;color:#e8dcc0;padding:1px 12px;border-radius:10px;background:rgba(10,6,18,.75);border:1px solid rgba(201,162,74,.6)}.h-best b{color:#ffe08a;font-size:15px}
.h-ch{display:flex;align-items:center;justify-content:center;gap:6px;max-width:100%}
.h-ch b{font-size:21px;font-weight:900;color:#fff4d8;text-shadow:0 2px 0 #000,0 0 10px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.h-ch em{flex:none;font-style:normal;font-weight:900;font-size:16px;color:#1a1020;background:linear-gradient(#ffe08a,#c48a1c);padding:0 7px;border-radius:6px;box-shadow:0 2px 0 #6b4a10}
#meta .h-lv{flex:none;width:28px;height:28px;display:flex!important;align-items:center;justify-content:center;font-size:22px;color:#ffd77a;border-radius:50%!important;background:rgba(10,6,18,.75)!important;border:1px solid rgba(255,215,122,.55)!important}
.h-rec{font-size:12px;color:#e8dcc0;padding:0 10px;border-radius:10px;background:rgba(10,6,18,.6)}.h-rec b{color:#ff9a9a;font-size:14px}
#m-home .m-car{top:96px;bottom:168px}
#m-home .m-sl{padding-bottom:2px}
#m-home .m-sl b{font-size:26px;margin-top:2px}
#m-home .m-sl i{font-size:13px}
.h-pw{margin-top:3px;font-size:13px;font-weight:900;color:#fff;padding:1px 14px;border-radius:12px;background:linear-gradient(90deg,rgba(120,20,40,.85),rgba(60,10,30,.85));border:1px solid #e86a8a;text-shadow:0 1px 2px #000}.h-pw b{font-size:16px;color:#ffe08a}
.h-pet{position:absolute;left:calc(50% - 150px);bottom:-4px;width:84px;height:84px;object-fit:contain;filter:drop-shadow(0 0 8px var(--c)) drop-shadow(0 4px 6px #000);animation:hPet 2.6s ease-in-out infinite;z-index:1}
@keyframes hPet{50%{transform:translateY(-10px) rotate(-4deg)}}
#meta #m-home .m-arw{top:calc(96px + (100% - 264px)/2)}
#m-home .m-dots{bottom:156px}
.h-mini{position:absolute;left:0;right:0;bottom:94px;display:flex;justify-content:center;gap:18px;z-index:3}
#meta .h-mb{position:relative;display:flex!important;flex-direction:column;align-items:center;width:70px;font-size:11px;font-weight:900;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000}
.h-mb img{width:46px;height:46px;object-fit:contain;border-radius:10px;filter:drop-shadow(0 2px 4px #000)}
#meta .h-mb:hover img{transform:scale(1.08)}
.h-mb .m-dot{top:-2px;right:8px}
#meta #m-home .h-start{bottom:36px;padding:10px 56px!important}
#meta .h-start .m-cost{margin-left:10px}
.h-tick{position:absolute;left:10px;right:10px;bottom:4px;height:26px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:13px;background:rgba(10,6,18,.8);border:1px solid rgba(201,162,74,.45);overflow:hidden;z-index:3;font-size:12px;color:#f3e3b0}
.h-tick b{flex:none;color:#1a1020;background:#ffd77a;font-size:10px;padding:0 6px;border-radius:5px}
.h-tick span{flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.h-tick span.in{animation:hTk .6s ease-out}
@keyframes hTk{from{opacity:0;transform:translateY(8px)}}
@media (max-height:700px){#m-home .m-car{top:90px;bottom:150px}.h-mini{bottom:84px;gap:10px}.h-mb img{width:38px;height:38px}#meta #m-home .h-start{bottom:32px;padding:7px 44px!important;font-size:19px!important}#m-home .m-dots{bottom:140px}}
/* --- 装備 --- */
.hb-pre{display:flex;align-items:center;gap:6px;margin:2px 0 0;font-size:12px;color:#c9b27a;flex:none}
#meta .hb-pre button{min-width:30px;height:26px;display:flex!important;align-items:center;justify-content:center;border-radius:8px!important;border:1px solid #6a5a7a!important;background:rgba(10,6,18,.75)!important;color:#ccc;font-weight:900;font-size:13px}
#meta .hb-pre button.has{color:#ffe08a;border-color:#c9a24a!important}
#meta .hb-pre button.on{color:#1a1020;background:linear-gradient(#ffe08a,#c48a1c)!important;border-color:#fff3b0!important}
#meta .hb-pre button.sv{padding:0 12px!important;color:#fff;background:linear-gradient(#7a5ab0,#3a2560)!important;border-color:#c9a24a!important}
#m-gear .t-body{height:290px;min-height:0;flex:none}
#m-gear .t-stats{flex:none}#m-gear .t-stats .pw{border-color:#e86a8a}#m-gear .t-stats .pw b{color:#ffe08a}
#m-gear .t-stats div{min-width:0;padding:3px 8px}
#m-gear .t-sub{flex:none}#m-gear .t-sub small{font-size:10px;color:#a99cc0}
.hb-bar{display:flex;align-items:center;gap:8px;width:100%;max-width:520px;margin:8px 0 4px;flex:none}.hb-bar .t-cnt{flex:1}
.hb-inv{display:grid;grid-template-columns:repeat(auto-fill,60px);gap:8px;justify-content:center;width:100%;max-width:520px;padding:4px 0 10px;flex:none}
#meta .t-cell s{position:absolute;right:2px;top:1px;text-decoration:none;font-size:10px;font-weight:900;color:#1a1020;background:#ffe08a;border-radius:4px;padding:0 3px;line-height:14px}
#meta .t-cell u{position:absolute;left:1px;bottom:0;text-decoration:none;font-size:11px}
.hb-gain{font-size:13px;margin:4px 0 8px;min-height:20px}
#meta .t-grid .t-cell.on::after{content:'✓';position:absolute;right:-4px;bottom:-4px;width:20px;height:20px;border-radius:50%;background:#3ac08a;color:#fff;font-size:13px;font-weight:900;line-height:20px;text-align:center;box-shadow:0 0 0 2px #fff}
.g-card u{position:absolute;right:2px;top:1px;text-decoration:none;font-size:9px;font-weight:900;color:#1a1020;background:#ffe08a;border-radius:4px;padding:0 3px}
.g-card.up{box-shadow:0 0 16px #ff80c0,0 0 4px #fff}
/* --- 育成 --- */
.hb-gw{display:flex;flex-direction:column;align-items:center;width:100%;flex:1 1 auto;min-height:0}
#m-grow.on{overflow:hidden}
.gw-top{display:flex;justify-content:center;gap:16px;align-items:center;font-size:13px;margin-bottom:6px;flex:none}.gw-top b{color:#ffe08a;font-size:16px}
.gw-lad{position:relative;width:100%;max-width:440px;flex:1 1 auto;min-height:140px;overflow-y:auto;border-radius:14px;background:linear-gradient(rgba(10,6,18,.78),rgba(50,12,50,.78));border:1px solid rgba(201,162,74,.5);scrollbar-width:thin}
.gl-row{position:relative;display:grid;grid-template-columns:1fr 112px 1fr;align-items:center;height:52px}
.gl-row::before{content:'';position:absolute;left:50%;top:0;bottom:0;width:8px;margin-left:-4px;background:#2e2046}
.gl-row.on::before{background:linear-gradient(#ffb0ff,#b040c0);box-shadow:0 0 8px #e070ff}
.gl-row.cur::after{content:'▶ いまここ';position:absolute;left:8px;bottom:2px;font-size:10px;color:#ffb0ff;font-weight:900}
.gl-l{text-align:right;padding-right:12px;font:italic 900 19px Georgia,serif;color:#6a5a80}.gl-row.on .gl-l{color:#ffd0ff;text-shadow:0 0 6px #c040c0}
.gl-n{position:relative;z-index:1;justify-self:center;display:flex;align-items:center;justify-content:center}
.gl-dm{display:block;width:12px;height:12px;transform:rotate(45deg);background:#4a3a64;border:1px solid #000}.gl-row.on .gl-dm{background:#ffd0ff}
.gl-rk{display:flex;flex-direction:column;align-items:center;gap:1px}.gl-rk i{display:block;width:24px;height:24px;transform:rotate(45deg);border:2px solid #8a7aa0;background:linear-gradient(#4a3a6a,#20142e);box-shadow:0 0 0 2px #000}
.gl-rk img{width:34px;height:34px;object-fit:contain;filter:grayscale(1) brightness(.6)}.gl-row.on .gl-rk img{filter:drop-shadow(0 0 6px #ffd040)}
.gl-rk b{font-size:11px;font-weight:900;color:#cfc4e0;text-shadow:0 1px 2px #000,0 0 3px #000;white-space:nowrap;margin-top:2px}
.gl-row.on .gl-rk i{border-color:#fff3b0;background:linear-gradient(#ffe08a,#c48a1c);box-shadow:0 0 0 2px #000,0 0 12px #ffd040}.gl-row.on .gl-rk b{color:#ffe08a}
#meta .gl-rw{justify-self:start;margin-left:10px;display:inline-flex!important;align-items:center;gap:3px;padding:3px 6px!important;border-radius:12px!important;background:rgba(60,30,90,.8)!important;border:1px solid #7a5ab0!important;position:relative}
#meta .gl-rw.rd{background:linear-gradient(#ffe08a,#c48a1c)!important;border-color:#fff3b0!important;animation:mPulse 1.4s ease-in-out infinite}
#meta .gl-rw.got{opacity:.45}.gl-rw s{text-decoration:none;color:#8f8;font-weight:900;margin-left:2px}
#meta .gl-rw:disabled{cursor:default}
.gw-sum{font-size:12px;margin:6px 0 0;flex:none}.gw-sum b{color:#9cff9c}
.gw-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;max-width:440px;margin-top:6px;flex:none}
#meta .gw-c{display:flex!important;flex-direction:column;align-items:center;gap:0;padding:6px 2px!important;border-radius:14px!important;background:linear-gradient(#4a2a78,#24143e)!important;border:2px solid #9a6ad0!important;color:#fff;text-align:center}
#meta .gw-c:hover:not(:disabled){filter:brightness(1.15)!important}
.gw-c>img{width:40px;height:40px;object-fit:contain;border-radius:8px}
.gw-c small{font-size:11px;color:#c9b2ff}.gw-c b{font-size:15px}.gw-c em{font-style:normal;font-size:17px;color:#9cff9c;font-weight:900}.gw-c u{text-decoration:none;font-size:9px;color:#b8a8d8}
.gw-c span{display:flex;align-items:center;gap:3px;margin-top:3px;padding:1px 8px;border-radius:9px;background:rgba(0,0,0,.45);font-size:12px;color:#ffe08a;font-weight:900}.gw-c span img{height:16px}
#meta .gw-c.no span{color:#ff8a8a}#meta .gw-c:disabled{filter:grayscale(.5) brightness(.8)!important}
.ar-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:7px;width:100%;max-width:640px;overflow-y:auto;min-height:0;flex:0 1 auto}
.ar-c{display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:12px;background:linear-gradient(#2a1c42,#140c22);border:1px solid #c9a24a;text-align:left}
.ar-c>img{width:50px;height:50px;border-radius:10px;flex:none;box-shadow:0 0 10px rgba(201,162,74,.5)}
.ar-c.lock>img{filter:grayscale(1) brightness(.55);box-shadow:none}
.ar-in{flex:1;min-width:0}.ar-in b{display:flex;align-items:baseline;gap:6px;font-size:14px;color:#ffe08a}.ar-in small{display:block;font-size:11px;color:#ddd;line-height:1.5}.ar-in em{font-style:normal;color:#9cff9c;font-weight:900}
.ar-lv{font-size:11px;color:#c9b2ff}
#meta .ar-b{flex:none;display:flex!important;flex-direction:column;align-items:center;gap:2px;font-size:12px!important;padding:3px 8px!important;min-width:76px}
#meta .ar-b .hb-rws{flex-direction:column;gap:2px}
/* --- ダンジョン --- */
.dg-hero{display:flex;align-items:center;gap:8px;width:100%;max-width:520px;padding:4px 10px;border-radius:12px;background:rgba(10,6,18,.8);border:1px solid rgba(201,162,74,.5);font-size:13px;flex:none}
.dg-hero img{height:40px;width:40px;object-fit:cover;object-position:50% 12%;border-radius:50%;border:2px solid var(--c);flex:none}.dg-hero span{flex:1}.dg-hero b{color:#ffe08a}
.dg-busy{width:100%;max-width:520px;margin-top:6px;padding:4px;border-radius:8px;background:rgba(160,30,60,.8);font-size:12px;font-weight:900;text-align:center;flex:none}
.dg-card{position:relative;width:100%;max-width:520px;height:112px;border-radius:14px;overflow:hidden;border:2px solid #c9a24a;margin-top:8px;cursor:pointer;flex:none;background:#120c1e center/cover no-repeat;box-shadow:0 4px 12px rgba(0,0,0,.6);transition:.15s}
.dg-card:hover{transform:translateY(-2px);box-shadow:0 0 16px rgba(232,198,106,.5)}
.dg-card::before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,6,18,.92),rgba(10,6,18,.45) 62%,rgba(10,6,18,.2))}
.dg-card.tw{height:132px;border-color:#e070ff;box-shadow:0 0 14px rgba(200,90,255,.4)}
.dg-card.off{filter:grayscale(.6) brightness(.7)}
.dg-t{position:absolute;left:12px;top:8px;text-align:left}.dg-t b{display:block;font-size:20px;font-weight:900;color:#fff;text-shadow:0 2px 0 #000}.dg-t small{font-size:12px;color:#e8dcc0;text-shadow:0 1px 2px #000}
.dg-tix{position:absolute;right:8px;top:8px;display:flex;align-items:center;gap:4px;padding:2px 10px;border-radius:10px;background:rgba(10,6,18,.88);border:1px solid #c9a24a;font-weight:900;font-size:13px}.dg-tix img{height:20px;border-radius:4px}.dg-tix small{font-size:10px;color:#ffe08a}
.dg-rw{position:absolute;left:12px;bottom:8px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:900;text-shadow:0 1px 2px #000}
.dg-pr{position:absolute;right:10px;bottom:6px;text-align:right}.dg-pr small{display:block;font-size:11px;color:#cfc4e0}.dg-pr b{font-size:20px;color:#ffe08a;text-shadow:0 2px 0 #000}
.dg-out{position:absolute;left:0;right:0;top:50%;translate:0 -50%;text-align:center;font-size:13px;font-weight:900;color:#fff;background:rgba(0,0,0,.55);padding:3px 0}
/* --- ショップ --- */
.hb-sw{display:flex;flex-direction:column;align-items:center;width:100%}
#m-shop .g-ban{max-width:440px}#m-shop .g-ban img{height:150px;min-height:0}
#m-shop .g-tt{padding:10px 10px 6px}#m-shop .g-tt b{font-size:20px}
.sh-up{width:100%;max-width:440px;border-radius:12px;border:1px solid #c9a24a;background:linear-gradient(rgba(110,24,60,.9),rgba(40,10,30,.9));padding:6px 8px 8px;margin-bottom:6px}
.sh-up .hb-h{display:flex;justify-content:space-between;align-items:center;font-weight:900;font-size:14px;color:#ffe08a}.sh-up .hb-h small{font-size:11px;color:#fff;padding:0 8px;border-radius:8px;background:rgba(0,0,0,.4)}
.sh-ups{display:flex;justify-content:center;gap:14px;margin-top:6px}
#meta .sh-u,.sh-u{position:relative;display:flex!important;flex-direction:column;align-items:center;width:84px;font-size:10px;color:#fff;text-align:center;cursor:pointer}
.sh-u img{width:60px;height:60px;object-fit:contain;border:2px solid var(--rc);border-radius:10px;background:rgba(10,6,18,.8);box-shadow:0 0 10px var(--rc)}
.sh-u i{position:absolute;left:6px;top:-5px;font-style:normal;font-size:10px;font-weight:900;color:#1a1020;background:#ffe08a;border-radius:4px;padding:0 4px}
.sh-pity{width:100%;max-width:440px;font-size:12px;line-height:1.6;text-align:left;padding:4px 10px;margin-top:6px;border-radius:10px;background:rgba(10,6,18,.75)}.sh-pity b{color:#ff9cff;font-size:15px}
.sh-sel{width:100%;max-width:440px;display:flex;align-items:center;gap:8px;font-size:11px;margin-top:6px;padding:4px 8px;border-radius:10px;background:rgba(10,6,18,.75)}
.sh-sel>span{flex:none;text-align:left;line-height:1.3}.sh-sel b{font-size:12px}
.sh-bar{flex:1;height:8px;border-radius:4px;background:#2a1c42;overflow:hidden;min-width:40px}.sh-bar i{display:block;height:100%;background:linear-gradient(90deg,#6ab0ff,#c080ff)}
.sh-list{display:flex;flex-direction:column;gap:8px;width:100%;max-width:520px}
.sh-row{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:linear-gradient(#2a1c42,#140c22);border:1px solid #c9a24a;text-align:left}
.sh-row>img{width:50px;height:50px;object-fit:contain;flex:none}
.sh-in{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px}.sh-in b{font-size:15px;color:#ffe08a}.sh-in small{font-size:11px;color:#cfc4e0}
.sh-row.off{opacity:.5}
#m-shop .m-grid{width:100%;max-width:700px}
/* --- ランキング・闘技場 --- */
.m-row2.rk{padding:4px 8px}.m-row2.rk img{width:32px;height:32px;border-radius:50%;object-fit:cover;object-position:50% 12%;border:1px solid #c9a24a;flex:none}
.rk-n{width:26px;text-align:center;color:#ffe08a;font-size:15px;flex:none}
.m-row2.me{border-color:#ffe08a;background:rgba(255,220,120,.18)}
.ar-head{display:flex;justify-content:space-around;align-items:center;gap:8px;margin:6px 0;padding:6px;border-radius:10px;background:rgba(10,6,18,.6);font-weight:900}.ar-head b{font-size:20px;color:#ffe08a}
.ar-pic{width:46px;height:46px;border-radius:50%;object-fit:cover;object-position:50% 12%;border:2px solid #c9a24a;flex:none}
.ar-vs{display:flex;align-items:center;justify-content:center;gap:8px;margin:6px 0}
.ar-a,.ar-b{display:flex;flex-direction:column;align-items:center;width:118px}.ar-a img,.ar-b img{width:110px;height:130px;object-fit:cover;object-position:50% 10%;border-radius:12px;border:2px solid #c9a24a;background:#1a1028}
.ar-a b,.ar-b b{font-size:14px;margin-top:2px}.ar-a small,.ar-b small{font-size:11px;color:#cfc4e0}
.ar-a{animation:arL .6s both}.ar-b{animation:arR .6s both}@keyframes arL{from{transform:translateX(-70px);opacity:0}}@keyframes arR{from{transform:translateX(70px);opacity:0}}
.ar-x{font:italic 900 30px Georgia,serif;color:#ff6a6a;text-shadow:0 0 10px #f00,0 2px 0 #000;animation:arX .5s .45s both}
.ar-res{font-size:30px;font-weight:900;animation:arX .5s .95s both;text-shadow:0 2px 0 #000}.ar-res.w{color:#ffe040}.ar-res.l{color:#9aa}
.ar-pt{font-weight:900;animation:arX .5s 1.1s both;margin-bottom:6px}
@keyframes arX{from{transform:scale(2.4);opacity:0}}
.hb-idle{width:80%;margin:8px auto 0}.hb-idle small{font-size:12px}
`}
})();
