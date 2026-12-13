/* meta/gacha.js ― 五界の札使い 2026-12-11「ガチャ」アップデート
   ・ガチャ4種：装備（武器・頭・体・手袋・靴・指輪・デッキ）／ペット／加護／キャラ専用（札の力）
   ・1回150・10連1,500クリスタル（10連はSR以上1つ確定）。召喚札があれば先に使う
   ・動画を見て1回：ガチャごとに1日4回（広告なしパックを買っていれば待ち時間なし）
   ・天井：10回以内にSR以上、50回以内にSSR（装備はUP装備）。SSR確定券は冒険で10階層ごとに1枚
   ・持っているものが出たら強化石に（N2・R5・SR15・SSR40）。合成はなし
   ・敵のドロップは N と R だけ（SR・SSRはガチャだけ）
   ・ダンジョンLvをはじめて突破すると24時間の「突破記念セール」
   ・クリスタルの値段：¥10,000で15,000（10連10回ぶん）
   絵は描かない：まだ無い絵（加護 bl_0〜3、SSR確定券 ic_ssr）は既存の ChatGPT 画像で代用。
   meta/hub.js のあとに読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined'||typeof EQ==='undefined'||!window.HUB||typeof LS==='undefined')return;
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=IMG(k);if(s)return s}return ''};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const fx=(id,el,o)=>{try{if(window.GFX&&GFX.on()&&el)GFX.play(id,Object.assign({at:el},o||{}))}catch(e){}};
const RN=EQ.RN;
const ICN={cr:()=>PIC('cr_1'),ticket:()=>PIC('ic_ticket','it_buff'),stone:()=>PIC('ic_stone','ic_fuse'),ssr:()=>PIC('ic_ssr','ic_ticket','it_buff')};

/* =================================================================== 部位：ペットと加護を分ける */
const EQSL=['weapon','head','body','hands','feet','ring','deck'];
EQ.SL=[['weapon','武器'],['head','頭'],['body','体'],['hands','手袋'],['feet','靴'],['ring','指輪'],['deck','デッキ'],['pet','ペット'],['bless','加護']];
EQ.NM.bless=['星の加護','月の加護','太陽の加護','世界の加護'];
const BLPH=['tar_17','tar_18','tar_19','tar_21'];/* 加護の絵（bl_0〜3）ができるまで：タロットの星・月・太陽・世界 */
EQ.img=function(it){if(it.s==='bless')return IMG('bl_'+it.r)?'bl_'+it.r:BLPH[it.r];return 'eq_'+it.s+'_'+it.r};
{const _st=EQ.st.bind(EQ);EQ.st=function(it){if(it.s!=='bless')return _st(it);const m=1+.1*(it.lv||0),R=v=>Math.round(v*m),o={};
  if(it.r===0){o.hp=R(6);o.bheal=R(3)}if(it.r===1){o.hp=R(8);o.pdef=R(2)}if(it.r===2){o.atk=R(10);o.pheal=R(2)}if(it.r===3){o.atk=R(15);o.hp=R(15);o.hand=1}return o}}
EQ.rslot=function(){return EQSL[Math.random()*EQSL.length|0]};
HUB.upSlots=function(){const r=(typeof rng==='function'?rng(this.season().id*7919+13):Math.random),sl=EQSL.slice();const a=sl.splice(Math.floor(r()*sl.length),1)[0],b=sl.splice(Math.floor(r()*sl.length),1)[0];return[a,b]};

/* =================================================================== キャラ専用（札の力） */
const CI={
  SUF:['の印','の紋章','の秘伝','の極意'],
  VAL:[[3,6,10,16],[1,1,2,3],[1,2,3,5],[.1,.2,.3,.5]],/* マーク0：チップ／1：回復／2：防御／3：倍率（1枚ごと） */
  KEY:['sc','sh','sb','sm'],LBL:['チップ','回復','防御','倍率'],
  SYM:{trump:['♠','♥','♦','♣']},
  all(){const o=J('k52_ci',{});return o&&typeof o==='object'?o:{}},
  of(k){return this.all()[k]||{}},
  lv(k,s,r){const v=this.of(k)[s+'-'+r];return v==null?-1:+v},
  has(k,s,r){return this.lv(k,s,r)>=0},
  set(k,s,r,lv){const o=this.all();o[k]=o[k]||{};o[k][s+'-'+r]=lv;SV('k52_ci',o)},
  suit(k,s){const C=CHARS[k];return(this.SYM[k]||[])[s]||(C&&C.s&&C.s[s])||''},
  name(k,s,r){return this.suit(k,s)+this.SUF[r]},
  val(s,r,lv){const v=this.VAL[s][r]*(1+.15*Math.max(0,lv||0));return s===3?Math.round(v*100)/100:Math.round(v*10)/10},
  desc(k,s,r,lv){return `${this.suit(k,s)}1枚ごとに ${this.LBL[s]} +${this.val(s,r,lv)}`},
  stats(k){const o=this.of(k),t={};for(const id in o){const[s,r]=id.split('-').map(Number);if(!(s>=0&&s<4&&r>=0&&r<4))continue;const q=this.KEY[s];t[q]=(t[q]||0)+this.val(s,r,+o[id])}
    for(const q in t)t[q]=q==='sm'?Math.round(t[q]*10)/10:Math.round(t[q]);return t},
  count(k){return Object.keys(this.of(k)).length},
  img(k){return PIC(CHR.mo(k,'idle'),CHARS[k].img)}
};
window.CHARITEM=CI;
{const _s=HUB.stats.bind(HUB);HUB.stats=function(k){const t=_s(k),c=CI.stats(k||SYSK);for(const q in c)if(c[q])t[q]=Math.round(((t[q]||0)+c[q])*10)/10;return t}}
{const _p=HUB.power.bind(HUB);HUB.power=function(k){const t=this.stats(k);return _p(k)+Math.round(6*(t.sc||0)+30*(t.sh||0)+22*(t.sb||0)+150*(t.sm||0))}}
const ctxK=()=>{try{if(META.inRun||(S&&S.mode))return SYSK}catch(e){}return META.trainK||HUB.fk()};
['sc','sh','sb','sm'].forEach((q,s)=>Object.defineProperty(EQ.LB,q,{get(){return CI.suit(ctxK(),s)+'の'+CI.LBL[s]},configurable:true,enumerable:true}));

/* =================================================================== 手に入れる（かぶりは強化石） */
const DUP=[2,5,15,40];
function getItem(s,r,extra){if(EQ.inv().some(x=>x.s===s&&x.r===r)){HUB.add({stone:DUP[r]});return Object.assign({s,r,dup:DUP[r]},extra||{})}return Object.assign({},EQ.add(s,r),extra||{})}
function getCI(k,s,r){if(CI.has(k,s,r)){HUB.add({stone:DUP[r]});return{ci:k,s,r,dup:DUP[r]}}CI.set(k,s,r,0);return{ci:k,s,r}}
/* 専用召喚の SSR の半分：この世界のキャラ（主役・仲間）が1人。まだいない仲間 → 仲間に／もういるキャラ → そのキャラのピース（かぶり）：meta/roster.js CHR.roll
   2026-12-13 夜：前の「まだいない仲間のピース（50こで交換）」はやめた。ピースは かぶりで出て、★ランクを上げるのに使う */
function getChr(k){const g=window.CHR&&CHR.roll&&CHR.roll(k);if(!g)return null;return g.isNew?{chr:g.c.id,ck:k,r:3}:{pc:g.c.id,ck:k,r:3,n:g.n}}
function view(x){if(x.pc){const c=CHR.byId(x.pc),h=CHR.pc(x.pc),N=CHR.pcNeed(x.pc),rk=CHR.rank(x.pc);return{img:CHR.portraitSrc(c),r:x.r,name:c.n+'のピース',badge:'×'+x.n,pc:1,sub:`${c.n}がかぶった → ${c.n}のピース ×${x.n}（いま ${h}こ${N?`・★${rk+1}まで ${N}こ`:'・★5 最大'}）。ピースで ${c.n}の★ランクが上がる`}}
  if(x.chr){const c=CHR.byId(x.chr);return{img:CHR.portraitSrc(c),r:3,name:c.n,badge:'仲間',chr:1,sub:`新しい仲間！ ${CHARS[x.ck].t}の札使い「${c.n}」。能力「${c.ab.n}」${c.ab.d}`}}
  if(x.ci)return{img:CI.img(x.ci),r:x.r,name:CI.name(x.ci,x.s,x.r),badge:CI.suit(x.ci,x.s),dup:x.dup,sub:CHARS[x.ci].n+'専用　'+CI.desc(x.ci,x.s,x.r,0)};
  return{img:META.eqIc(x),r:x.r,name:EQ.NM[x.s][x.r],dup:x.dup,up:x.up,sub:EQ.sname(x.s)+'　'+EQ.fmt(EQ.st(x))}}

/* =================================================================== ガチャ */
const G={
  ONE:150,TEN:1500,W:[55,30,12,3],VID:4,PITY:{sr:10,ssr:50},AD:5,CHR_P:.5,/* 専用召喚の SSR のうち、この世界のキャラ（主役・仲間）が出る割合。いないキャラは仲間に、いるキャラはピース×CHR.DUP（2026-12-13 夜） */
  T:[{id:'eq',n:'装備召喚',t:'装備',sub:'武器・頭・体・手袋・靴・指輪・デッキ'},{id:'pet',n:'ペット召喚',t:'ペット',sub:'いっしょに戦う相棒'},{id:'bless',n:'加護召喚',t:'加護',sub:'星・月・太陽・世界の加護'},{id:'ch',n:'専用召喚',t:'専用',sub:'札の力・キャラ（かぶるとピース → ★ランク）'}],
  tab:'eq',chK:null,
  st(){const o=J('k52_g2',{})||{};o.p=o.p&&typeof o.p==='object'?o.p:{};o.vid=o.vid&&typeof o.vid==='object'?o.vid:{};if(o.d!==META.today()){o.d=META.today();o.vid={}}o.ssr=Math.max(0,+o.ssr||0);return o},
  save(o){SV('k52_g2',o)},
  vidLeft(id){return Math.max(0,this.VID-(this.st().vid[id]||0))},
  ssrN(){return this.st().ssr},
  pity(id){if(id==='eq'){const g=HUB.gp();return{sr:g.sr,ssr:g.up}}const p=this.st().p[id]||{};return{sr:+p.sr||0,ssr:+p.ssr||0}},
  /* 2026-12-13 まだ使えないテーマも引ける（仲間が出たら、そのテーマは すぐ使える） */
  cks(){return Object.keys(CHARS)},
  ck(){const ks=this.cks();let k=this.chK||HUB.fk();if(!ks.includes(k))k=ks[0]||'trump';return this.chK=k},
  /* ---- 引く ---- */
  pullEq(n,o){o=o||{};const g=HUB.gp(),up=HUB.upSlots(),out=[];
    for(let i=0;i<n;i++){
      if(o.ssr){const s=Math.random()<.5?up[Math.random()*up.length|0]:EQ.rslot();out.push(getItem(s,3,{up:up.includes(s)}));continue}
      g.n++;g.sr++;g.up++;g.sel++;let r=EQ.roll(this.W),isUp=false;
      if(r<2&&(g.sr>=HUB.GP.sr||(n>=10&&i===n-1&&!out.some(x=>x.r>=2))))r=2;
      if(g.up>=HUB.GP.up){r=3;isUp=true}else if(r===3&&Math.random()<.5)isUp=true;
      const s=isUp?up[Math.random()*up.length|0]:EQ.rslot();if(r===3&&up.includes(s))isUp=true;
      if(r>=2)g.sr=0;if(isUp)g.up=0;if(g.sel>=HUB.GP.sel){g.sel-=HUB.GP.sel;g.selT++}
      out.push(getItem(s,r,{up:isUp}))}
    SV('k52_gacha',g);return out},
  pullX(id,n,o){o=o||{};const s0=this.st(),p=s0.p[id]=Object.assign({sr:0,ssr:0},s0.p[id]),out=[],k=id==='ch'?this.ck():null;
    const one=r=>id==='ch'?(r===3&&window.CHR&&CHR.pool&&CHR.pool(k).length&&Math.random()<this.CHR_P&&getChr(k))||getCI(k,Math.random()*4|0,r):getItem(id,r);
    for(let i=0;i<n;i++){if(o.ssr){out.push(one(3));continue}
      p.sr++;p.ssr++;let r=EQ.roll(this.W);
      if(r<2&&(p.sr>=this.PITY.sr||(n>=10&&i===n-1&&!out.some(x=>x.r>=2))))r=2;
      if(p.ssr>=this.PITY.ssr)r=3;if(r>=2)p.sr=0;if(r===3)p.ssr=0;out.push(one(r))}
    this.save(s0);return out},
  pull(id,n,o){return id==='eq'?this.pullEq(n,o):this.pullX(id,n,o)},
  /* ---- 2026-12-13「ガチャリスト」：出るもの全部と、1回あたりの確率（％）。上の引くしくみ（W・UP・CHR_P）から計算するので、表示と中身がずれない ---- */
  rates(id){const W=this.W,rows=[],add=(r,img,name,p,o)=>rows.push(Object.assign({r,imgs:[].concat(img).filter(Boolean),name,p},o||{}));
    if(id==='eq'){const up=HUB.upSlots();for(let r=0;r<4;r++)for(const s of EQSL){const u=r===3&&up.includes(s),p=r<3?W[r]/EQSL.length:W[3]*(.5*(u?1/up.length:0)+.5/EQSL.length);
        add(r,META.eqIc({s,r}),EQ.NM[s][r],p,{tag:u?'UP':EQ.sname(s)})}}
    else if(id==='pet'||id==='bless'){for(let r=0;r<4;r++)add(r,META.eqIc({s:id,r}),EQ.NM[id][r],W[r],{tag:id==='pet'?'ペット':'加護'})}
    else{const k=this.ck(),L=window.CHR&&CHR.pool?CHR.pool(k):[];
      for(let r=0;r<4;r++){let b=W[r];
        /* 2026-12-13 夜：キャラは SSR だけ。いないキャラは仲間に、いるキャラは ピース×DUP（かぶり） */
        if(r===3&&L.length){const w=b*this.CHR_P;L.forEach(c=>{const o=CHR.isOwned(c);add(3,CHR.portraitSrc(c),o?`${c.n}のピース ×${CHR.DUP}`:c.n,w/L.length,{tag:o?'かぶり → ★ランク用':'新しい仲間',chr:o?0:1,pc:o?1:0})});b-=w}
        for(let s=0;s<4;s++)add(r,CI.img(k),CI.name(k,s,r),b/4,{tag:CI.suit(k,s),sub:CI.desc(k,s,r,0)})}}
    return rows},
  infoPop(id){const T=this.T.find(x=>x.id===id)||this.T[0],rows=this.rates(id),k=id==='ch'?this.ck():null,eq=id==='eq';
    const f=p=>{const s=p>=1?p.toFixed(2):p>=.1?p.toFixed(3):p.toFixed(4);return s.replace(/\.?0+$/,'')};
    const pi=eq?{sr:HUB.GP.sr,ssr:HUB.GP.up}:{sr:this.PITY.sr,ssr:this.PITY.ssr};
    const sec=r=>{const a=rows.filter(x=>x.r===r);return a.length?`<div class="gi-sec q${r}"><div class="gi-h"><b>${RN[r]}</b><span>合計 ${f(a.reduce((t,x)=>t+x.p,0))}%</span></div>${a.map(x=>`<div class="gi-it${x.chr?' chr':''}${x.pc?' pc':''}"><span class="gi-pic${x.imgs.length>1?' n':''}">${x.imgs.slice(0,5).map(s=>`<img src="${s}" alt="">`).join('')}</span><span class="gi-nm"><b>${x.name}</b><small>${x.tag||''}</small></span><em>${f(x.p)}%</em></div>`).join('')}</div>`:''};
    const L=k&&window.CHR?CHR.lockedOf(k):[],P=k&&window.CHR&&CHR.pool?CHR.pool(k):[];
    META.pop(`<div class="m-t">${T.n}の内容</div>${k?`<div class="gi-k" style="--c:${CHARS[k].col}"><img src="${CI.img(k)}" alt=""><b>${CHARS[k].t}</b>${META.locked(k)?'<small>まだ使えない世界：仲間が出たら すぐ使える</small>':''}</div>`:''}
<div class="gi-rr">${[3,2,1,0].map(r=>`<span class="q${r}">${RN[r]} <b>${this.W[r]}%</b></span>`).join('')}</div>
<div class="gi-n">・${pi.sr}回以内に SR以上 確定・${pi.ssr}回以内に ${eq?'UP装備（SSR）':'SSR'} 確定<br>・10連は SR以上が1つ確定${eq?`<br>・SSRの半分以上は UP装備（${HUB.upSlots().map(s=>EQ.NM[s][3]).join('・')}）<br>・${HUB.GP.sel}回ごとに UP装備選択券`:''}${k&&P.length?`<br>・SSRの${Math.round(this.CHR_P*100)}%は この世界のキャラ（${P.length}人のだれか）。まだいない仲間なら 仲間に${L.length?'':'（いまは全員そろっている）'}<br>・もういるキャラ（主役も）が出たら かぶり → そのキャラのピース×${CHR.DUP}。ピースで★ランクが上がる（★1→★5：${CHR.RKC.slice(1).join('・')}こ。★5で 最大HP+${CHR.RKB[5].hp}・攻撃+${CHR.RKB[5].atk}%）`:''}<br>・持っているものが出たら強化石に（N${DUP[0]}・R${DUP[1]}・SR${DUP[2]}・SSR${DUP[3]}）</div>
<div class="gi-body">${[3,2,1,0].map(sec).join('')}</div><div class="gi-n">％は1回あたり（天井・10連の確定は入れていない）</div>`,d=>d.classList.add('gi-pop'))},
  pay(n){const m=HUB.mat(),c=n>1?this.TEN:this.ONE;if(m.ticket>=n){HUB.add({ticket:n},-1);return true}if(META.cr()>=c){META.addCr(-c);return true}return false},
  run(id,n,o){const out=this.pull(id,n,o);this.reRender();this.show(out)},
  reRender(){try{if(META.tab==='shop'&&document.getElementById('m-shop').classList.contains('on'))META.r_shop()}catch(e){}},
  /* ---- 演出と結果 ---- */
  show(out){const best=Math.max(...out.map(x=>x.r)),d=document.createElement('div');d.className='g-fx q'+best;d.innerHTML=`<img src="${PIC('gacha_orb','cr_3')}" alt="">`;META.el().appendChild(d);snd('combo',best*2+3);
    fx('summon_gate',d.querySelector('img'),{size:420});setTimeout(()=>{d.remove();this.resPop(out)},1500)},
  resPop(out){const vs=out.map(view),dup=vs.reduce((a,v)=>a+(v.dup||0),0);snd('upgrade');
    META.pop(`<div class="m-t">${out.length>1?'10連 召喚結果':'召喚結果'}</div><div class="g-res${vs.length>1?' many':''}">${vs.map((v,i)=>`<div class="g-card q${v.r}${v.up?' up':''}${v.dup?' dup':''}${v.chr?' chr':''}${v.pc?' pc':''}" style="animation-delay:${i*.12}s"><img src="${v.img}" alt="">${v.badge?`<span class="g2-bd">${v.badge}</span>`:''}<i>${RN[v.r]}</i>${v.up?'<u>UP</u>':''}<b>${v.name}</b>${v.dup?`<s>強化石+${v.dup}</s>`:''}</div>`).join('')}</div>
${vs.length===1?`<div class="m-note2">${vs[0].dup?'もう持っているので、強化石になった':vs[0].sub}</div>`:''}${dup&&vs.length>1?`<div class="m-note2">かぶり → 強化石 +${dup}</div>`:''}${out.some(x=>x.chr)?`<div class="m-note2 g2-newc">新しい仲間！ ホームの「キャラ変更」か「キャラ紹介」でえらべる${window.UNLK?`<br>解禁ボーナス：${UNLK.txt('chr',out.filter(x=>x.chr).length)}（ずっと・全キャラ）`:''}</div>`:''}${out.some(x=>x.pc)?`<div class="m-note2 g2-newc">かぶったキャラはピースに。ピースで★ランクが上がる（「キャラ変更」で★をタップ）</div>`:''}${out.some(x=>x.ci)?'<div class="m-note2">専用の札の力は、持っているだけで効く（「装備」の「専用」で強化）</div>':out.some(x=>x.chr||x.pc)?'':'<div class="m-note2">「装備」タブで付けられる</div>'}`);
    if(out.some(x=>x.chr)&&window.UNLK)setTimeout(()=>UNLK.check(['chr']),200);/* 新しい仲間の解禁ボーナスは上に書いたので、だまって数える */
    if(out.some(x=>x.r>=3))setTimeout(()=>fx('light_rain',document.querySelector('#meta .m-modal:last-child .g-res'),{size:340,theme:'holy'}),150)},
  /* ---- 動画（テスト：本番は広告SDKの動画） ---- */
  video(id){if(this.vidLeft(id)<1){HUB.toast('今日の動画は見おわった（0時に回復）');return}
    const done=()=>{const o=this.st();o.vid[id]=(o.vid[id]||0)+1;this.save(o);this.run(id,1)};
    if(window.NOADS?NOADS():LS.get('k52_noads')==='1'){done();return}/* 広告なしパック・マンスリー／イヤーパス */
    const pics=['ev_banner','gacha_banner','bn_tower','w_'+this.ck(),'home_bg'].map(k=>IMG(k)).filter(Boolean);let left=this.AD;
    const d=META.pop(`<div class="m-t">動画</div><div class="gv-scr">${pics.map((s,i)=>`<img src="${s}" style="animation-delay:${i*1.1}s" alt="">`).join('')}<b class="gv-cd">${left}</b><span class="gv-lb">PR</span></div><div class="m-note2">本番では、ここで広告の動画が流れます（いまはテスト）</div><button class="m-buy" data-a="ok" disabled>あと${left}秒</button>`,
      x=>{x.onclick=null});/* ×で閉じたら報酬なし（回数も減らない） */
    const b=d.querySelector('[data-a=ok]'),cd=d.querySelector('.gv-cd');
    const tm=setInterval(()=>{left--;if(!d.isConnected){clearInterval(tm);return}if(left>0){cd.textContent=left;b.textContent=`あと${left}秒`;return}clearInterval(tm);cd.textContent='✓';b.disabled=false;b.textContent='受け取って1回引く'},1000);
    b.onclick=()=>{if(b.disabled)return;META.sfx();d.remove();done()}},
  /* ---- SSR確定券：冒険で到達した階層（ダンジョンLvごとの最高記録の合計）10ごとに1枚 ---- */
  prog(){const B=HUB.bestLv();let t=0;for(const L in B)t+=Math.max(0,Math.min(15,Math.floor(+B[L]||0)));return t},
  checkProg(){const o=this.st(),have=Math.floor(this.prog()/10),got=o.prog==null?0:+o.prog||0;if(have>got){o.ssr+=have-got;o.prog=have;this.save(o);return have-got}if(o.prog==null){o.prog=have;this.save(o)}return 0},
  notify(t){const d=document.createElement('div');d.className='g2-note';d.innerHTML=`<img src="${ICN.ssr()}" alt=""><span>${t}</span>`;document.body.appendChild(d);snd('upgrade');setTimeout(()=>d.remove(),3600)},
  /* ---- 突破記念セール（24時間） ---- */
  SALE_MS:24*3600e3,
  sale(){const s=this.st().sale;return s&&s.until>Date.now()?s:null},
  startSale(L){const o=this.st();o.sale={L,until:Date.now()+this.SALE_MS,got:0};this.save(o);this.salePop=L},
  saleLeft(){const s=this.sale();if(!s)return'';const ms=s.until-Date.now(),h=Math.floor(ms/3.6e6),m=Math.floor(ms/6e4)%60;return h+'時間'+String(m).padStart(2,'0')+'分'},
  saleBanner(){const s=this.sale();return s?`<div class="g2-sale"><b>突破記念セール</b><span>ダンジョンLv${s.L} 突破！　クリスタル全部 +50%・限定パック</span><small>のこり ${this.saleLeft()}</small></div>`:''},
  showSalePop(){const L=this.salePop;if(!L)return;this.salePop=0;META.pop(`<div class="m-t">突破記念セール開催！</div><img class="m-big s" src="${PIC('cr_5')}" alt=""><div class="m-note2">ダンジョンLv${L}突破おめでとう！<br>24時間、クリスタルが全部 <b>+50%</b>。<br>「突破記念パック」（SSR確定券つき）も1回だけ買える。</div><button class="m-buy" data-a="go">ショップを見る</button>`,
    d=>{d.querySelector('[data-a=go]').onclick=()=>{META.sfx();d.remove();HUB.stab='pay';META.go('shop')}})},
  /* ---- ガチャの絵（ChatGPT 画像を並べるだけ） ---- */
  icon(id){return id==='eq'?PIC('eq_weapon_3'):id==='pet'?PIC('eq_pet_2'):id==='bless'?IMG(EQ.img({s:'bless',r:2})):CI.img(this.ck())},
  banner(id){const bg=PIC('gacha_banner','ev_banner');
    if(id==='eq')return `<img src="${bg}" alt="">`;
    if(id==='pet')return `<div class="g2-bn" style="background-image:url(${bg})"><div class="g2-row">${[0,1,2,3].map(r=>`<img class="q${r}" src="${IMG('eq_pet_'+r)}" alt="">`).join('')}</div></div>`;
    if(id==='bless')return `<div class="g2-bn" style="background-image:url(${bg})"><div class="g2-row fan">${[0,1,2,3].map(r=>`<img src="${IMG(EQ.img({s:'bless',r}))}" alt="">`).join('')}</div></div>`;
    const k=this.ck();return `<div class="g2-bn" style="background-image:url(${PIC('w_'+k,'home_bg')})"><img class="g2-hero" src="${PIC(CHR.mo(k,'cast'),CHR.mo(k,'idle'),CHARS[k].img)}" alt=""></div>`},
  chGrid(k){let h=`<div class="g2-cig">`;for(let s=0;s<4;s++)for(let r=0;r<4;r++){const lv=CI.lv(k,s,r);h+=`<button class="g2-ci q${r}${lv<0?' no':''}" data-s="${s}" data-r="${r}"><b>${CI.suit(k,s)}</b><i>${RN[r]}</i>${lv>0?`<em>+${lv}</em>`:''}</button>`}return h+'</div>'},
  ciPop(k,s,r){const lv=CI.lv(k,s,r);if(lv<0){META.pop(`<div class="m-t">${CI.name(k,s,r)}</div><div class="m-note2">${CHARS[k].n}専用・${RN[r]}<br>${CI.desc(k,s,r,0)}<br><br>まだ持っていない（専用召喚で出る）</div>`);return}
    const mx=lv>=10,c=HUB.upCost({r,lv}),ok=HUB.has(c);
    META.pop(`<div class="m-t">${CI.name(k,s,r)}</div><div class="t-up q${r}"><img src="${CI.img(k)}" alt=""><b>${CHARS[k].n}専用　${RN[r]} +${lv}</b><small>${CI.desc(k,s,r,lv)}${mx?'':`<br>▼<br><em>${CI.desc(k,s,r,lv+1)}</em>`}</small></div>
${mx?'<div class="m-note2">最大まで強化ずみ</div>':`<button class="m-buy s" data-a="up"${ok?'':' disabled'}>${HUB.rw(c,'s')}で強化</button><div class="m-note2">所持 ${HUB.rw({stone:HUB.mat().stone,gold:HUB.gold()},'s')}　最大 +10</div>`}`,
      d=>{const b=d.querySelector('[data-a=up]');if(b)b.onclick=()=>{const l=CI.lv(k,s,r);if(l>=10||!HUB.pay(HUB.upCost({r,lv:l})))return;CI.set(k,s,r,l+1);snd('upgrade');d.remove();this.reRender();if(META.tab==='gear')META.r_gear();this.ciPop(k,s,r)}})},
  ciListPop(k){const t=CI.stats(k);
    const d=META.pop(`<div class="m-t">${CHARS[k].n}の専用の札</div><div class="m-note2">持っているだけで効く（タップで強化）</div>${this.chGrid(k)}<div class="m-note2">いまの合計：${[0,1,2,3].map(s=>`${CI.suit(k,s)} ${CI.LBL[s]}+${t[CI.KEY[s]]||0}`).join('　')}</div><button class="m-buy s" data-a="go">専用召喚へ</button>`,
      x=>{x.querySelectorAll('.g2-ci').forEach(b=>b.onclick=()=>{META.sfx();x.remove();this.ciPop(k,+b.dataset.s,+b.dataset.r)});x.querySelector('[data-a=go]').onclick=()=>{META.sfx();x.remove();this.tab='ch';this.chK=k;HUB.stab='gacha';META.go('shop')}});return d},
  /* ---- 前のセーブ：かぶっている装備を強化石に（1回だけ） ---- */
  migrate(){if(LS.get('k52_g2v'))return;const v=EQ.inv(),eqd=new Set(),a=EQ.eqAll();for(const k in a)for(const t in a[k])eqd.add(a[k][t]);
    const gr={};v.forEach(it=>{(gr[it.s+'-'+it.r]=gr[it.s+'-'+it.r]||[]).push(it)});let n=0,st=0;const drop=new Set();
    for(const g in gr){const l=gr[g];if(l.length<2)continue;l.sort((x,y)=>(eqd.has(y.u)?1:0)-(eqd.has(x.u)?1:0)||(y.lk?1:0)-(x.lk?1:0)||(y.lv||0)-(x.lv||0));
      l.slice(1).forEach(it=>{if(eqd.has(it.u)||it.lk)return;drop.add(it.u);n++;st+=(HUB.DIS.stone[it.r]||1)+(it.lv||0)*(it.r+1)})}
    if(n){EQ.saveInv(v.filter(x=>!drop.has(x.u)));HUB.add({stone:st})}LS.set('k52_g2v','1');if(n)this.mig={n,st}},
  migPop(){const m=this.mig;if(!m)return;this.mig=null;META.pop(`<div class="m-t">ガチャのアップデート</div><div class="m-note2">同じ装備はもう重ならない。<br>かぶっていた装備 <b>${m.n}</b>こ を、強化石 <b>${m.st}</b>こ にした。</div>${HUB.rw({stone:m.st},'big')}<div class="m-how hb-how">・ガチャが4種類に（装備・ペット・加護・専用）\n・動画を見て1日4回ずつ引ける\n・かぶったら強化石。強化石で強くする\n・冒険で10階層ごとに SSR確定券</div><button class="m-buy" data-a="ok">OK</button>`,d=>{d.querySelector('[data-a=ok]').onclick=()=>{META.sfx();d.remove()}})}
};
window.GACHA=G;
HUB.pull=function(n){return G.pullEq(n)};
EQ.gacha=function(n){return G.pullEq(n)};

/* =================================================================== 敵のドロップ：NとRだけ */
EQ.dropScreen=async function(f,guard){if(Math.random()>(guard?.7:.25))return;
  const r=Math.random()<(guard?.35:.15)+.02*f?1:0,pool=EQSL.concat(['pet','bless']),s=pool[Math.random()*pool.length|0],it=getItem(s,r);snd('upgrade');
  /* 2026-12-13 オーナー「勝手にドロップしたみたいな感じでいい」：止まる画面（OK）はやめて、上に知らせが出るだけ */
  if(typeof dropNote==='function'){dropNote(META.img(EQ.img(it))||'',`装備：【${RN[r]}】${EQ.NM[s][r]}`,it.dup?`かぶり → 強化石 ${it.dup}こ`:'ホームの「装備」で付けられる');return}
  await story(it.dup?'装備を見つけた！（かぶり）':'装備を手に入れた！',it.dup?`【${RN[r]}】${EQ.NM[s][r]}（${EQ.sname(s)}）\nもう持っているので、強化石 ${it.dup}こ になった。\n\n強化石は「装備」の強化で使える`:`【${RN[r]}】${EQ.NM[s][r]}（${EQ.sname(s)}）\n${EQ.fmt(EQ.st(it))}\n\nホームの「装備」で付けられる\n（SR・SSRはガチャだけで出る）`,['OK'],{img:EQ.img(it)})};

/* =================================================================== ショップ：ガチャ */
HUB.sGacha=function(w){const id=G.tab,T=G.T.find(x=>x.id===id)||G.T[0],m=HUB.mat(),cr=META.cr(),pi=G.pity(id),ssr=G.ssrN(),vl=G.vidLeft(id);
  const btn=n=>{const tk=m.ticket>=n,c=n>1?G.TEN:G.ONE;return `<button class="m-buy g-b${n>1?' ten':''}" data-n="${n}"${tk||cr>=c?'':' disabled'}><small>${n>1?'10連・SR以上1つ確定':'1回'}</small><span><img src="${tk?ICN.ticket():ICN.cr()}" alt="">${tk?'×'+n:N(c)}</span></button>`};
  let top='';
  if(id==='eq'){const up=HUB.upSlots(),se=HUB.season(),dd=se.left>=864e5?Math.ceil(se.left/864e5)+'日':Math.max(1,Math.ceil(se.left/3.6e6))+'時間';top=`<div class="sh-up"><div class="hb-h">今シーズンのUP装備<small>更新まで ${dd}</small></div><div class="sh-ups">${up.map(s=>`<div class="sh-u q3"><img src="${IMG('eq_'+s+'_3')}" alt=""><i>UP</i><span>${EQ.NM[s][3]}</span></div>`).join('')}</div></div>`}
  if(id==='ch'){const k=G.ck(),C=CHARS[k],n=G.cks().length;top=`<div class="g2-chsel" style="--c:${C.col}"><button data-c="-1"${n>1?'':' disabled'}>‹</button><img src="${CI.img(k)}" alt=""><b>${C.n}</b><i>${C.t}・${CI.count(k)}/16${window.CHR?`・仲間 ${CHR.ownedOf(k).length}/${CHR.list(k).length}`:''}</i><button data-c="1"${n>1?'':' disabled'}>›</button></div>`}
  const g=id==='eq'?HUB.gp():null;
  w.innerHTML=`<div class="g2-tabs">${G.T.map(x=>`<button data-g="${x.id}" class="${x.id===id?'on':''}"><img src="${G.icon(x.id)}" alt=""><span>${x.t}</span>${G.vidLeft(x.id)?`<i class="g2-vd">▶${G.vidLeft(x.id)}</i>`:''}</button>`).join('')}</div>
${G.saleBanner()}${top}
<div class="g-ban g2-ban">${G.banner(id)}<div class="g-tt"><b>${T.n}</b><small>${T.sub}</small></div><button class="g2-i s2-i" data-i="${id}" aria-label="ガチャの内容">i</button></div>
<div class="sh-pity"><div>・あと <b>${Math.max(1,(id==='eq'?HUB.GP.sr:G.PITY.sr)-pi.sr)}</b> 回以内に SR以上 確定</div><div>・あと <b>${Math.max(1,(id==='eq'?HUB.GP.up:G.PITY.ssr)-pi.ssr)}</b> 回以内に ${id==='eq'?'UP装備（SSR）':'SSR'} 確定</div></div>
<div class="g-rate">${RN.map((n,i)=>`<span class="q${i}">${n} ${G.W[i]}%</span>`).join('')}</div>
<div class="g-btns">${btn(1)}${btn(10)}</div>
<div class="g2-ex"><button class="m-buy s g2-v" data-a="vid"${vl?'':' disabled'}><span>▶ 動画を見て1回</span><small>今日のこり ${vl}/${G.VID}</small></button>${ssr?`<button class="m-buy s g2-s" data-a="ssr"><span>SSR確定券で引く</span><small>×${ssr}</small></button>`:''}</div>
<div class="m-note2">召喚札 ${m.ticket}枚（札があるときは先に使う）<br>持っているものが出たら強化石に（N${DUP[0]}・R${DUP[1]}・SR${DUP[2]}・SSR${DUP[3]}）</div>
${id==='eq'?`<div class="sh-sel"><span>${HUB.GP.sel}回ごとに<br>UP装備選択券</span><div class="sh-bar"><i style="width:${g.sel/HUB.GP.sel*100}%"></i></div><b>${g.sel}/${HUB.GP.sel}</b>${g.selT?`<button class="hb-sbtn gr" data-a="sel">選択券×${g.selT}</button>`:''}</div>`:''}
${id==='ch'?`<div class="hb-sec"><span>${CHARS[G.ck()].n}の専用の札（タップで強化）</span></div>${G.chGrid(G.ck())}`:''}
<div class="m-note2">SSR確定券：冒険で10階層すすむごとに1枚（いま合計 ${G.prog()}階層）</div>`;
  w.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{META.sfx();G.tab=b.dataset.g;HUB.sGacha(w)});
  w.querySelectorAll('.g-b').forEach(b=>b.onclick=()=>{const n=+b.dataset.n;if(!G.pay(n))return;META.sfx();G.run(id,n)});
  const v=w.querySelector('[data-a=vid]');if(v)v.onclick=()=>{META.sfx();G.video(id)};
  const s=w.querySelector('[data-a=ssr]');if(s)s.onclick=()=>{const o=G.st();if(o.ssr<1)return;o.ssr--;G.save(o);META.sfx();G.run(id,1,{ssr:1})};
  w.querySelectorAll('[data-i]').forEach(b=>b.onclick=e=>{e.stopPropagation();META.sfx();G.infoPop(b.dataset.i)});
  const se=w.querySelector('[data-a=sel]');if(se)se.onclick=()=>{META.sfx();HUB.selPop(w)};
  w.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{META.sfx();const ks=G.cks(),i=ks.indexOf(G.ck());G.chK=ks[(i+ +b.dataset.c+ks.length)%ks.length];HUB.sGacha(w)});
  w.querySelectorAll('.g2-ci').forEach(b=>b.onclick=()=>{META.sfx();G.ciPop(G.ck(),+b.dataset.s,+b.dataset.r)})};
HUB.selPop=function(w){const up=this.upSlots();META.pop(`<div class="m-t">UP装備選択券</div><div class="m-note2">好きなUP装備（SSR）を1つえらぶ<br>（持っているものは強化石${DUP[3]}こ になる）</div><div class="sh-ups">${up.map(s=>`<button class="sh-u q3" data-s="${s}"><img src="${IMG('eq_'+s+'_3')}" alt=""><i>UP</i><span>${EQ.NM[s][3]}</span></button>`).join('')}</div>`,
  d=>d.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{const g=this.gp();if(g.selT<1)return;g.selT--;SV('k52_gacha',g);const it=getItem(b.dataset.s,3,{up:true});d.remove();G.reRender();G.resPop([it])}))};
HUB.goldPop=function(){const m=this.mat();META.pop(`<div class="m-t">持ち物</div><div class="m-list">${[[PIC('ic_gold','it_coin'),'金貨',this.gold(),'育成・遺物・強化に使う'],[ICN.stone(),'強化石',m.stone,'装備・専用の札の強化に使う'],[PIC('ic_shard','it_3'),'星の欠片',m.shard,'遺物の強化に使う'],[ICN.ticket(),'召喚札',m.ticket,'召喚に使う（1回1枚）'],[ICN.ssr(),'SSR確定券',G.ssrN(),'SSRが必ず1つ出る']].map(([ic,n,v,d])=>`<div class="m-row2"><img class="hb-ri" src="${ic}" alt=""><div class="m-qn">${n}<small>　${d}</small></div><b class="m-v">${N(v)}</b></div>`).join('')}</div>`)};

/* =================================================================== 購入：クリスタルの値段（¥10,000＝10連10回ぶん）とセール */
{const P=META.PAY,keep=P.filter(x=>!/^c\d$/.test(x.id));P.length=0;keep.forEach(x=>P.push(x));
  [[120,120,'cr_1'],[490,500,'cr_1'],[980,1050,'cr_2'],[1960,2200,'cr_3'],[4900,6000,'cr_4'],[10000,15000,'cr_5']].forEach(([yen,c,ic],i)=>P.push({id:'c'+(i+1),ic,yen,base:c,
    get n(){return String(G.sale()?Math.round(this.base*1.5):this.base)},get tag(){return G.sale()?'+50%':i===5?'10連×10':''},buy(){META.addCr(+this.n)}}));
  P.push({id:'salepk',n:'突破記念パック',ic:'cr_5',yen:980,wide:true,tag:'💎1,500＋SSR確定券',hide:()=>!G.sale(),own:()=>{const s=G.sale();return !!(s&&s.got)},buy(){const o=G.st();if(o.sale)o.sale.got=1;o.ssr+=1;G.save(o);META.addCr(1500)}})}
{const _c=META.card.bind(META);META.card=function(it,mode){let h=_c(it,mode);const t=it.tag;if(t)h=h.replace(/<\/div>$/,`<i class="g2-tag">${t}</i></div>`);return h}}

/* =================================================================== つなぎ */
{const _go=META.go;META.go=function(t){const r=_go.apply(this,arguments);if(t==='home'&&!this.inRun){setTimeout(()=>{G.migPop();G.showSalePop()},450)}return r}}
{const _te=HUB.topExtra;HUB.topExtra=function(){_te.apply(this,arguments);const m=document.getElementById('meta');if(!m)return;const d=m.querySelector('#m-nav [data-t=shop] .m-dot');if(d&&G.sale())d.style.display='block'}}
G.migrate();
try{G.checkProg()}catch(e){}

const st=document.createElement('style');st.id='gachaCSS';st.textContent=`
.g2-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;width:100%;max-width:440px;margin:0 0 6px;flex:none}
#meta .g2-tabs button{position:relative;display:flex!important;flex-direction:column;align-items:center;gap:1px;padding:4px 0 3px!important;border-radius:12px!important;border:1px solid #6a5590!important;background:rgba(14,9,24,.85)!important;color:#bfb3d0;font-weight:900;font-size:12px}
#meta .g2-tabs button.on{border-color:#e8c66a!important;background:linear-gradient(#5a3a1a,#2a1a10)!important;color:#ffe08a;box-shadow:0 0 12px rgba(232,198,106,.5)!important}
.g2-tabs img{width:38px;height:38px;object-fit:contain;filter:drop-shadow(0 2px 3px #000)}
.g2-vd{position:absolute;top:-5px;right:-3px;font-style:normal;font-size:10px;font-weight:900;color:#fff;background:#e0304a;border:1px solid #fff;border-radius:8px;padding:0 4px}
.g2-bn{position:relative;width:100%;height:150px;background-size:cover;background-position:center 35%}
.g2-bn::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 60%,rgba(255,220,140,.25),rgba(10,6,18,.55) 70%)}
.g2-row{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:4%}
.g2-row img{height:74%;max-width:23%;object-fit:contain;filter:drop-shadow(0 4px 8px #000) drop-shadow(0 0 10px rgba(255,220,140,.6));animation:mBob 3s ease-in-out infinite}
.g2-row img:nth-child(2){animation-delay:-.7s}.g2-row img:nth-child(3){animation-delay:-1.4s}.g2-row img:nth-child(4){animation-delay:-2.1s}
.g2-row.fan img{height:82%;border-radius:6px;box-shadow:0 0 14px rgba(255,220,140,.7)}
.g2-row.fan img:nth-child(1){transform:rotate(-12deg)}.g2-row.fan img:nth-child(2){transform:rotate(-4deg) translateY(-6px)}.g2-row.fan img:nth-child(3){transform:rotate(4deg) translateY(-6px)}.g2-row.fan img:nth-child(4){transform:rotate(12deg)}
.g2-row.fan img{animation:none}
.g2-hero{position:absolute;left:50%;bottom:0;height:112%;translate:-50% 0;filter:drop-shadow(0 0 14px rgba(255,255,255,.4)) drop-shadow(0 6px 10px #000)}
#m-shop .g2-ban .g-tt{z-index:1}
.g2-ex{display:flex;gap:8px;justify-content:center;margin-top:8px;flex-wrap:wrap}
#meta .g2-ex .m-buy{display:flex!important;flex-direction:column;align-items:center;padding:5px 16px!important;font-size:14px!important;letter-spacing:0;border-radius:14px!important}
#meta .g2-ex .m-buy small{font-size:10px;font-weight:700}
#meta .g2-v{background:linear-gradient(#8fe0ff,#2a78c8)!important;color:#fff!important;box-shadow:0 3px 0 #123a6a,0 0 16px rgba(100,200,255,.5)!important}
#meta .g2-s{background:linear-gradient(#fff3a0,#ff9a30 50%,#e03a8a)!important;color:#fff!important;text-shadow:0 1px 2px #000;box-shadow:0 3px 0 #6a1035,0 0 18px rgba(255,200,80,.7)!important;animation:mPulse 1.6s ease-in-out infinite!important}
.g2-chsel{display:flex;align-items:center;gap:8px;width:100%;max-width:440px;padding:4px 8px;margin-bottom:6px;border-radius:12px;border:1px solid var(--c);background:rgba(10,6,18,.8)}
.g2-chsel img{height:44px;width:44px;object-fit:cover;object-position:50% 10%;border-radius:50%;border:2px solid var(--c);background:rgba(255,255,255,.06)}
.g2-chsel b{font-size:17px;color:#fff}.g2-chsel i{flex:1;font-style:normal;font-size:11px;color:#cbb}
#meta .g2-chsel button{font-size:24px;color:#ffe08a;padding:0 8px!important}
#meta .g2-chsel button:disabled{opacity:.3}
.g2-cig{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;width:100%;max-width:440px;margin:4px 0}
#meta .g2-ci{position:relative;display:flex!important;flex-direction:column;align-items:center;justify-content:center;height:46px;border-radius:9px!important;border:2px solid var(--rc,#6a5a7a)!important;background:rgba(10,6,18,.85)!important;box-shadow:0 0 8px var(--rc)!important}
.g2-ci b{font-size:14px;color:#fff;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.g2-ci i{font-style:normal;font-size:10px;font-weight:900;color:var(--rc)}
.g2-ci em{position:absolute;right:3px;top:1px;font-style:normal;font-size:10px;font-weight:900;color:#ffe08a}
#meta .g2-ci.no{opacity:.35;box-shadow:none!important;filter:grayscale(.6)}
.g-card.dup img{filter:grayscale(.7) brightness(.6)}
.g-card s{position:absolute;left:0;right:0;top:34%;text-decoration:none;font-size:9px;font-weight:900;color:#9fe0ff;text-shadow:0 0 3px #000,0 1px 0 #000;text-align:center}
.g-res:not(.many) .g-card s{font-size:15px}
.g2-bd{position:absolute;left:50%;top:42%;translate:-50% -50%;font-size:22px;font-weight:900;color:#fff;text-shadow:0 0 6px #000,0 0 3px #000,0 2px 0 #000;white-space:nowrap;max-width:100%;overflow:hidden}
.g-res.many .g2-bd{font-size:13px}
.g2-sale{display:flex;flex-direction:column;align-items:center;width:100%;max-width:440px;padding:5px 8px;margin-bottom:6px;border-radius:12px;border:2px solid #ff6a8a;background:linear-gradient(90deg,#7a1030,#c0306a,#7a1030);box-shadow:0 0 16px rgba(255,80,130,.6);animation:mPulse 2s ease-in-out infinite}
.g2-sale b{font-size:17px;color:#fff3a0;text-shadow:0 2px 0 #000}.g2-sale span{font-size:11px;color:#fff}.g2-sale small{font-size:11px;color:#ffe08a}
#meta .m-item{position:relative}
.m-item .g2-tag{position:absolute;top:-8px;right:-6px;font-style:normal;font-size:11px;font-weight:900;color:#fff;background:linear-gradient(#ff6a8a,#c0306a);border:1px solid #fff;border-radius:9px;padding:1px 6px;white-space:nowrap;box-shadow:0 2px 6px #000}
.gv-scr{position:relative;width:min(78vw,320px);aspect-ratio:16/9;margin:4px auto 8px;border-radius:10px;overflow:hidden;border:2px solid #c9a24a;background:#000}
.gv-scr img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;animation:gvShow 5.5s linear both}
@keyframes gvShow{0%{opacity:0;transform:scale(1.15)}6%{opacity:1}20%{opacity:1}26%{opacity:0;transform:scale(1)}100%{opacity:0}}
.gv-cd{position:absolute;right:8px;top:6px;min-width:26px;height:26px;border-radius:13px;background:rgba(0,0,0,.7);border:1px solid #fff;color:#fff;font-size:15px;line-height:26px;text-align:center}
.gv-lb{position:absolute;left:8px;top:6px;font-size:11px;font-weight:900;color:#1a1020;background:#ffe08a;border-radius:4px;padding:0 5px}
.g2-note{position:fixed;left:50%;top:14%;z-index:99990;display:flex;align-items:center;gap:8px;padding:8px 18px 8px 10px;translate:-50% 0;border-radius:24px;border:2px solid #ffe08a;background:linear-gradient(#5a2a7a,#24103a);color:#fff;font:900 16px sans-serif;box-shadow:0 0 24px rgba(255,220,120,.7);animation:g2N 3.6s both;pointer-events:none;white-space:nowrap}
.g2-note img{height:34px}
@keyframes g2N{0%{opacity:0;transform:translateY(-30px) scale(.8)}10%{opacity:1;transform:none}85%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}
#m-gear .t-body{height:330px}
#m-gear .t-col .t-slot{width:56px;height:56px;margin-bottom:12px}
/* 2026-12-13 ガチャの内容（i） */
.gi-pop .m-box{width:min(94vw,440px);max-width:440px}
.gi-k{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin:-2px 0 4px}
.gi-k img{width:40px;height:40px;object-fit:cover;object-position:50% 8%;border-radius:50%;border:2px solid var(--c)}
.gi-k b{font-size:17px;color:#fff}.gi-k small{flex-basis:100%;font-size:13px;color:#ffc6e4}
.gi-rr{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;margin:4px 0}
.gi-rr span{font-size:13px;font-weight:900;color:var(--rc);padding:1px 8px;border:1px solid var(--rc);border-radius:10px;background:rgba(0,0,0,.4)}
.gi-rr b{font-size:15px}
.gi-n{font-size:13px;line-height:1.55;color:#d8cce8;text-align:left;margin:4px 2px}
.gi-body{max-height:min(52vh,460px);overflow-y:auto;margin:6px 0;padding-right:2px;-webkit-overflow-scrolling:touch}
.gi-sec{margin:0 0 8px}
.gi-h{position:sticky;top:0;z-index:1;display:flex;align-items:baseline;justify-content:space-between;padding:3px 8px;border-radius:6px;background:linear-gradient(90deg,color-mix(in srgb,var(--rc) 45%,#120a20),#120a20);border-left:4px solid var(--rc)}
.gi-h b{font-size:16px;color:#fff}.gi-h span{font-size:13px;color:#fff}
.gi-it{display:flex;align-items:center;gap:8px;padding:4px 6px;border-bottom:1px solid rgba(255,255,255,.08)}
.gi-pic{flex:none;display:flex;width:48px;height:48px;border-radius:8px;border:2px solid var(--rc);background:radial-gradient(circle,color-mix(in srgb,var(--rc) 30%,transparent),rgba(10,6,18,.9) 70%);overflow:hidden}
.gi-pic img{width:100%;height:100%;object-fit:contain}
.gi-pic.n{width:96px}.gi-pic.n img{flex:1;min-width:0;object-fit:cover;object-position:50% 8%}
.gi-it.chr .gi-pic img,.gi-it.pc .gi-pic img{object-fit:cover;object-position:50% 8%}
.gi-nm{flex:1;min-width:0;display:flex;flex-direction:column;text-align:left;line-height:1.25}
.gi-nm b{font-size:14px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gi-nm small{font-size:13px;color:#c9b8e0}
.gi-it em{flex:none;font-style:normal;font-size:14px;font-weight:900;color:#ffe08a}
.gi-it.chr{background:rgba(255,154,224,.12)}.gi-it.chr .gi-nm small{color:#ff9ae0}
.g-card.pc{box-shadow:0 0 0 2px #ffd04a,0 0 14px #ffd04a!important}
.g-card.pc img{object-fit:cover;object-position:50% 8%}
#meta .g2-ban{position:relative}
#meta .g2-i{position:absolute;right:4px;top:4px;z-index:4}
`;document.head.appendChild(st);
})();
