/* meta/cardlv.js ― 札の強化（2026-12-13 オーナーの声）
   「5つの職業で、カードの強化のシステムを設けてほしい。どのカードを強化するかはプレイヤーに任せる。強化素材は出してくれる。
     マックスレベルは50。10・20・30・40は限界突破。特別な素材がいる」
   ・札のレベルは1枚ずつ（トランプ＝マークと数字52枚・麻雀＝牌の種類34・タロット＝78枚・カラーズ＝色と数字54・花札＝48枚）。
     サーバーごとのセーブ（LS が s2: などをつける）：k52_clv＝{ "trump:0-9":{l:レベル,b:限界突破の回数} }、k52_clm＝{sh:{trump:札片…},cr:結晶}
   ・強化の札片（世界ごと）：戦闘に勝つと自動で入る（主・ボス・塔・専用ダンジョンは多め）。限界突破の結晶（共通・めずらしい）：主・ボス・専用ダンジョン
   ・Lv1 から。Lv10・20・30・40 で止まり、限界突破（結晶 1・2・3・5こ）で上限が10ずつ上がる。最大Lv50
   ・戦闘：レベルのある札を役に使うと、その札のチップ +（(Lv-1)×0.6 切り捨て ＋ 限界突破1回ごとに +2）。Lv50 で +37（金の札 +30 くらい）
     card-dungeon.html の cardChip() が CLV.bonus(c) を足す。手札の札の右上に「Lv○」（cardEl が CLV.badge を呼ぶ）
   ・ホームの「育成」→「札の強化」タブ
   数字は はじめの案（docs/札の強化.md）。 */
(function(){
'use strict';
if(typeof META==='undefined'||typeof HUB==='undefined')return;
const WK=['trump','mahjong','tarot','colors','hana'];
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));
const IMG=k=>{try{return META.img(k)}catch(e){return ''}};
const PIC=(...ks)=>{for(const k of ks){const s=IMG(k);if(s)return s}return ''};
const N=n=>(window.NUM?NUM(n):Math.round(+n||0).toLocaleString());/* 2026-12-13：万・億で */
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const fx=(id,el,o)=>{try{if(window.GFX&&GFX.on()&&el)GFX.play(id,Object.assign({at:el},o||{}))}catch(e){}};

const CLV=window.CLV={
  MAX:50,
  CRY:{10:1,20:2,30:3,40:5},/* 限界突破に使う結晶の数 */
  WK,
  /* 札の番号（世界ごと）。ジョーカーはレベルなし */
  id(c,k){k=k||SYSK;if(!c||c.joker||c.r==null||c.s==null)return null;return k==='hana'?c.r+'-'+(c.v||0):c.s+'-'+c.r},
  all(){const o=J('k52_clv',{});return o&&typeof o==='object'?o:{}},
  rec(k,id){const v=id&&this.all()[k+':'+id];return{l:Math.max(1,Math.min(this.MAX,(v&&v.l)|0||1)),b:Math.max(0,Math.min(4,(v&&v.b)|0))}},
  lv(k,id){return id?this.rec(k,id).l:1},
  cap(k,id){return Math.min(this.MAX,10*(this.rec(k,id).b+1))},
  put(k,id,r){const o=this.all();if(r.l<=1&&!r.b)delete o[k+':'+id];else o[k+':'+id]={l:r.l,b:r.b};SV('k52_clv',o)},
  /* 戦闘：チップに足す数 */
  bonusAt(l,b){return Math.floor(Math.max(0,l-1)*.6)+2*b},
  bonus(c,k){try{k=k||SYSK;const id=this.id(c,k);if(!id)return 0;const r=this.rec(k,id);return this.bonusAt(r.l,r.b)}catch(e){return 0}},
  /* 素材 */
  mat(){const m=J('k52_clm',{})||{};const sh={};WK.forEach(k=>sh[k]=Math.max(0,+(m.sh&&m.sh[k])||0));return{sh,cr:Math.max(0,+m.cr||0)}},
  addMat(k,n){const m=this.mat();m.sh[k]=Math.max(0,m.sh[k]+n);SV('k52_clm',m)},
  addCry(n){const m=this.mat();m.cr=Math.max(0,m.cr+n);SV('k52_clm',m)},
  /* オーナーテスト（meta/owner.js）：札片を世界ごとに 9999・結晶 999 */
  ownerFill(){const m=this.mat();WK.forEach(k=>{if(m.sh[k]<9999)m.sh[k]=9999});if(m.cr<999)m.cr=999;SV('k52_clm',m)},
  /* 強化（l→l+1）のねだん：札片と金貨 */
  cost(l){return{sh:Math.ceil(l*.6)+1,gold:50+30*l}},
  /* 'up'：強化できる／'gate'：限界突破まち／'max'：最大 */
  state(k,id){const r=this.rec(k,id);if(r.l>=this.MAX)return'max';if(r.l>=this.cap(k,id))return'gate';return'up'},
  canUp(k,id){if(this.state(k,id)!=='up')return false;const c=this.cost(this.lv(k,id));return this.mat().sh[k]>=c.sh&&HUB.gold()>=c.gold},
  up(k,id){if(!this.canUp(k,id))return false;const r=this.rec(k,id),c=this.cost(r.l);this.addMat(k,-c.sh);HUB.add({gold:c.gold},-1);r.l++;this.put(k,id,r);return true},
  brkCost(k,id){return this.CRY[this.lv(k,id)]||0},
  canBrk(k,id){return this.state(k,id)==='gate'&&this.mat().cr>=this.brkCost(k,id)},
  brk(k,id){if(!this.canBrk(k,id))return false;const n=this.brkCost(k,id),r=this.rec(k,id);this.addCry(-n);r.b++;this.put(k,id,r);return true},

  /* ---------------- ドロップ（戦闘に勝つと自動で入る） ---------------- */
  DROP:{normal:[2,4,0],guard:[8,12,.35],boss:[18,24,1],tower:[3,5,0],daily:[3,5,0],chdg:[10,14,1]},
  give(kind,k){k=k||SYSK;const d=this.DROP[kind]||this.DROP.normal;if(!WK.includes(k))return null;const n=d[0]+Math.floor(Math.random()*(d[1]-d[0]+1));
    const c=Math.random()<d[2]?(kind==='boss'?2:1):0;this.addMat(k,n);if(c)this.addCry(c);
    try{if(typeof dropNote==='function'){dropNote(this.shPic(k),`強化の札片（${CHARS[k].t}） ×${n}`,'ホームの「育成」→「札の強化」で使える');if(c)setTimeout(()=>dropNote(this.crPic(),`限界突破の結晶 ×${c}`,'札のLv10・20・30・40の限界突破に使う'),350)}}catch(e){}
    return{n,c}},

  /* ---------------- 絵 ---------------- */
  /* ほかの世界の札も描けるように、描くあいだだけ SYSK を切りかえる（同期なので戦闘には影響しない） */
  pic(c,k){const o=SYSK;try{SYSK=k;return k==='trump'?cardURL(c):sysCardURL(c)}catch(e){return ''}finally{SYSK=o}},
  name(c,k){const o=SYSK;try{SYSK=k;return String(SYSTEMS[k].label(c)).split('\n')[0].replace(/：.*$/,'')}catch(e){return ''}finally{SYSK=o}},
  cards(k){const seen=new Set(),out=[];try{for(const c of SYSTEMS[k].deck()){const id=this.id(c,k);if(!id||seen.has(id))continue;seen.add(id);out.push(c)}}catch(e){}return out},
  SHC:{trump:c=>c.s===0&&c.r===14,mahjong:c=>c.s===3&&c.r===5,tarot:c=>c.s===4&&c.r===0,colors:c=>c.s===4&&c.r===13,hana:c=>c.s===0},
  shPic(k){if(IMG('ic_clsh_'+k))return IMG('ic_clsh_'+k);const c=this.cards(k).find(this.SHC[k])||this.cards(k)[0];return c?this.pic(c,k):''},
  crPic(){return PIC('ic_clcr','ic_shard','it_3')},

  /* 手札の札の右上に「Lv○」（絵に重ねて描いた画像をつくる。いちど作ったら使いまわす） */
  _bc:new Map(),
  badge(im,c){try{const k=SYSK,id=this.id(c,k);if(!id)return;const r=this.rec(k,id);if(r.l<2)return;
    const key=[k,id,c.en||'',c.at||'',c.rv?1:0,typeof skin!=='undefined'?skin:'',r.l,im.src.length].join('|'),got=this._bc.get(key);if(got){im.src=got;return}
    const src=im.src,b=new Image();b.onload=()=>{try{const W=b.naturalWidth,H=b.naturalHeight;if(!W)return;const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');x.drawImage(b,0,0);
      const t='Lv'+r.l,fs=Math.round(W*.23),pw=Math.round(W*.58),ph=Math.round(fs*1.3),px=W-pw-Math.round(W*.04),py=Math.round(H*.03),rr=ph/2;
      x.beginPath();x.moveTo(px+rr,py);x.arcTo(px+pw,py,px+pw,py+ph,rr);x.arcTo(px+pw,py+ph,px,py+ph,rr);x.arcTo(px,py+ph,px,py,rr);x.arcTo(px,py,px+pw,py,rr);x.closePath();
      x.fillStyle=r.b>=4?'rgba(120,20,40,.92)':'rgba(34,14,58,.9)';x.fill();x.lineWidth=Math.max(2,W*.02);x.strokeStyle=r.b?'#ffd86a':'#c9a2ff';x.stroke();
      x.font=`900 ${fs}px "Reggae One","Hiragino Sans","Yu Gothic",sans-serif`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=fs*.2;x.strokeStyle='#120820';x.strokeText(t,px+pw/2,py+ph/2+1);x.fillStyle=r.b?'#ffe9a0':'#fff';x.fillText(t,px+pw/2,py+ph/2+1);
      const u=cv.toDataURL();this._bc.set(key,u);if(this._bc.size>400)this._bc.delete(this._bc.keys().next().value);if(im.src===src)im.src=u}catch(e){}};b.src=src}catch(e){}},

  /* ---------------- 画面：育成 →「札の強化」 ---------------- */
  w:null,sel:{},
  /* 2026-12-13 オーナー「まず解禁しないと見れないように。タッチしても表示されない」→ 主役を解放していない世界は、タブを暗く（鎖）して開けない */
  lk(x){try{return x!=='trump'&&!!META.locked(x)}catch(e){return false}},
  render(w){this.w=w;css();let k=this.wk||(WK.includes(SYSK)?SYSK:'trump');if(this.lk(k))k='trump';this.wk=k;const m=this.mat(),cs=this.cards(k);
    let id=this.sel[k];if(!id||!cs.some(c=>this.id(c,k)===id))id=this.sel[k]=this.id(cs[0],k);const c=cs.find(x=>this.id(x,k)===id);
    const r=this.rec(k,id),st=this.state(k,id),co=this.cost(r.l),bc=this.brkCost(k,id),cap=this.cap(k,id);
    const ok=st==='up'?this.canUp(k,id):st==='gate'?this.canBrk(k,id):false;
    const btn=st==='max'?`<button class="cl-b off" disabled>最大レベル</button>`:st==='gate'?`<button class="cl-b brk${ok?'':' no'}" data-a="brk"><span>限界突破</span><small><img src="${this.crPic()}" alt="">×${bc}</small></button>`
      :`<button class="cl-b${ok?'':' no'}" data-a="up"><span>強化</span><small><img src="${this.shPic(k)}" alt="">×${co.sh}　<img src="${PIC('ic_gold','it_coin')}" alt="">${N(co.gold)}</small></button>`;
    const nx=st==='up'?this.bonusAt(r.l+1,r.b):st==='gate'?this.bonusAt(r.l,r.b+1):0;
    const sc=w.querySelector('.cl-grid'),keep=sc?sc.scrollTop:0;
    w.innerHTML=`<div class="cl-ws">${WK.map(x=>{const L=this.lk(x);return `<button data-w="${x}" class="${x===k?'on':''}${L?' lk':''}" style="--c:${CHARS[x].col}"${L?' aria-disabled="true"':''}>${L&&IMG('ic_chain')?`<img class="cl-chain" src="${IMG('ic_chain')}" alt="">`:''}${CHARS[x].t}</button>`}).join('')}</div>
<div class="cl-mat"><span><img src="${this.shPic(k)}" alt="">札片 <b>${N(m.sh[k])}</b></span><span><img src="${this.crPic()}" alt="">結晶 <b>${N(m.cr)}</b></span><span><img src="${PIC('ic_gold','it_coin')}" alt=""><b>${N(HUB.gold())}</b></span></div>
<div class="cl-det"><div class="cl-big"><img src="${this.pic(c,k)}" alt=""></div><div class="cl-inf"><b class="cl-nm">${this.name(c,k)}</b>
<div class="cl-lv">Lv <b>${r.l}</b> / ${cap}${r.b?`<i>突破${r.b}</i>`:''}</div>
<div class="cl-ef">役に使うと チップ <b>+${this.bonusAt(r.l,r.b)}</b>${nx?` → <em>+${nx}</em>`:''}</div>
${st==='gate'?`<div class="cl-gt">Lv${r.l}で上限。限界突破の結晶で Lv${Math.min(this.MAX,cap+10)} まで上げられる</div>`:''}${btn}</div></div>
<div class="cl-grid">${cs.map(x=>{const i=this.id(x,k),q=this.rec(k,i),s=this.state(k,i);return `<button class="cl-c${i===id?' on':''}${s==='gate'?' gt':''}${s==='max'?' mx':''}" data-i="${i}"><img src="${this.pic(x,k)}" alt=""><span>Lv${q.l}</span></button>`}).join('')}</div>
<div class="m-note2 cl-note">強化の札片は ${CHARS[k].t}で戦うと手に入る。限界突破の結晶は 階層の主・ボス・専用ダンジョンで</div>`;
    const g=w.querySelector('.cl-grid');if(g)g.scrollTop=keep;
    w.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{if(this.lk(b.dataset.w)){snd('deselect');b.classList.remove('rattle');void b.offsetWidth;b.classList.add('rattle');return}snd('select');this.wk=b.dataset.w;const g2=w.querySelector('.cl-grid');if(g2)g2.scrollTop=0;this.render(w);const g3=w.querySelector('.cl-grid');if(g3)g3.scrollTop=0});
    w.querySelectorAll('.cl-c').forEach(b=>b.onclick=()=>{snd('select');this.sel[k]=b.dataset.i;this.render(w)});
    const a=w.querySelector('[data-a]');if(a)a.onclick=()=>{const isB=a.dataset.a==='brk';const done=isB?this.brk(k,id):this.up(k,id);
      if(!done){snd('deselect');HUB.toast(isB?'限界突破の結晶が足りない':this.mat().sh[k]<co.sh?'強化の札片が足りない':'金貨が足りない');return}
      snd('upgrade');this.render(w);try{META.top()}catch(e){}fx('levelup',w.querySelector('.cl-big'),{size:150});
      /* 2026-12-13 夜：限界突破も解禁ボーナス（window.UNLK：meta/roster.js） */
      if(isB&&window.UNLK)try{HUB.toast('限界突破！ 解禁ボーナス：'+UNLK.txt('brk')+'（ずっと・全キャラ）');UNLK.check(['brk'])}catch(e){}}}
};

/* ---------------- 戦闘に勝ったときのドロップ ---------------- */
/* ふつうの戦闘・階層の主：EQ.dropScreen（勝つたびに1回よばれる）のあとに札片 */
if(typeof EQ!=='undefined'&&EQ.dropScreen){const _d=EQ.dropScreen;EQ.dropScreen=async function(f,guard){const r=await _d.apply(this,arguments);try{CLV.give(guard?'guard':'normal')}catch(e){}return r}}
/* ボス（15階層）：ending の前に */
if(typeof ending==='function'){const _e=ending;window.ending=ending=function(){try{CLV.give('boss')}catch(e){}return _e.apply(this,arguments)}}
/* 塔・日替わりダンジョン・専用ダンジョン */
{const _w=HUB.won;if(_w)HUB.won=function(){try{const m=S&&S.mode;if(m)CLV.give(m.kind==='chdg'?'chdg':m.kind==='tower'?'tower':'daily')}catch(e){}return _w.apply(this,arguments)}}

/* ---------------- 育成のタブに「札の強化」 ---------------- */
{const _g=META.r_grow;if(_g)META.r_grow=function(){const r=_g.apply(this,arguments);try{const p=document.getElementById('m-grow'),t=p&&p.querySelector('.hb-tabs');
  if(t&&!t.querySelector('[data-g=cl]')){const b=document.createElement('button');b.dataset.g='cl';b.textContent='札の強化';if(HUB.gtab==='cl'){t.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on')}
    b.onclick=()=>{this.sfx();HUB.gtab='cl';this.r_grow()};t.appendChild(b)}
  if(HUB.gtab==='cl'){const w=p.querySelector('.hb-gw');if(w){w.classList.add('cl-w');CLV.render(w)}}}catch(e){console.error('cardlv',e)}return r}}

/* ---------------- 見た目（ChatGPT の枠・ボタンの絵） ---------------- */
let done=false;
function css(){if(done||!IMG('fr_card'))return;done=true;const u=k=>`url(${IMG(k)})`;const s=document.createElement('style');s.id='cardlvCSS';s.textContent=`
html #meta .hb-gw.cl-w{gap:6px;width:100%;max-width:560px;margin:0 auto}
html #meta .cl-ws{display:flex;gap:4px;flex:none;flex-wrap:wrap;justify-content:center}
html #meta .cl-ws button{height:auto!important;min-width:62px;padding:5px 8px!important;font-size:14px!important;color:#fff!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:${u('fr_pill')} center/100% 100% no-repeat!important;text-shadow:0 1px 2px #000;opacity:.72}
html #meta .cl-ws button.on{opacity:1;color:#3a1a00!important;text-shadow:0 1px 0 rgba(255,255,255,.5);border:solid transparent!important;border-width:0 10px!important;border-image:${u('bt_gold')} 0 120 fill / 0 10px stretch!important;background:none!important}
html #meta .cl-mat{display:flex;gap:14px;justify-content:center;align-items:center;font-size:14px;flex:none;color:#e6d8ff}
html #meta .cl-mat span{display:flex;align-items:center;gap:4px}
html #meta .cl-mat img{width:22px;height:26px;object-fit:contain}
html #meta .cl-mat b{color:#ffe08a;font-size:16px}
html #meta .cl-ws button.lk{opacity:.5!important;filter:grayscale(.9) brightness(.8);position:relative}
html #meta .cl-ws button.lk .cl-chain{position:absolute;right:-2px;top:-6px;width:20px;height:20px;object-fit:contain;filter:drop-shadow(0 1px 2px #000)}
html #meta .cl-ws button.rattle{animation:clRat .35s}
@keyframes clRat{20%{translate:-4px 0}40%{translate:4px 0}60%{translate:-3px 0}80%{translate:2px 0}}
html #meta .cl-det{display:flex;gap:10px;align-items:center;justify-content:center;width:100%;flex:none;box-sizing:border-box;padding:10px 12px;border:solid transparent;border-width:12px;border-image:${u('fr_card')} 22% fill / 12px stretch}
html #meta .cl-big{flex:none;width:84px}
html #meta .cl-big img{width:84px;height:auto;display:block;filter:drop-shadow(0 3px 6px #000)}
html #meta .cl-inf{flex:0 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px;text-align:left}
html #meta .cl-nm{font-size:16px;color:#fff;text-shadow:0 2px 2px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html #meta .cl-lv{font-size:14px;color:#e6d8ff}
html #meta .cl-lv b{font-size:20px;color:#ffe08a}
html #meta .cl-lv i{font-style:normal;margin-left:6px;padding:0 6px;font-size:13px;color:#ffe9a0;background:${u('fr_pill')} center/100% 100% no-repeat}
html #meta .cl-ef{font-size:14px;color:#cfe6ff}
html #meta .cl-ef b{color:#8ef;font-size:16px}
html #meta .cl-ef em{font-style:normal;color:#7dff9a;font-size:16px}
html #meta .cl-gt{font-size:13px;color:#ffc6e4}
html #meta .cl-b{align-self:flex-start;margin-top:3px;height:auto!important;display:flex!important;flex-direction:column;align-items:center;padding:4px 6px!important;min-width:150px;border:solid transparent!important;border-width:0 16px!important;border-image:${u('bt_gold')} 0 120 fill / 0 16px stretch!important;background:none!important;border-radius:0!important;box-shadow:none!important;color:#3a1a00!important;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}
html #meta .cl-b span{font-size:16px;line-height:1.2}
html #meta .cl-b small{display:flex;align-items:center;gap:3px;font-size:13px;line-height:1.2}
html #meta .cl-b small img{width:16px;height:20px;object-fit:contain}
html #meta .cl-b.brk{border-image-source:${u('bt_pink')}!important;color:#fff!important;text-shadow:0 1px 2px #5a0030}
html #meta .cl-b.no{filter:grayscale(.75) brightness(.8) drop-shadow(0 3px 4px rgba(0,0,0,.6))}
html #meta .cl-b.off{border-image-source:${u('bt_off')}!important;color:#ddd!important}
html #meta .cl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px 5px;grid-auto-rows:max-content;align-content:start;width:100%;overflow-y:auto;min-height:0;flex:1 1 auto;padding:2px 2px 8px;box-sizing:border-box}
html #meta .cl-c{position:relative;height:auto!important;min-height:auto!important;max-height:none!important;display:flex!important;flex-direction:column;align-items:center;gap:1px;padding:4px 3px 3px!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:${u('fr_card')} center/100% 100% no-repeat!important}
html #meta .cl-c img{width:48px;height:68px;object-fit:contain;display:block;flex:none}/* ％の幅だと grid の行の高さに入らない（置きかえ要素） */
html #meta .cl-c span{font-size:13px;color:#e6d8ff;line-height:1.1;text-shadow:0 1px 2px #000}
html #meta .cl-c.on{filter:drop-shadow(0 0 6px #ffe08a) brightness(1.12)}
html #meta .cl-c.on span{color:#ffe08a}
html #meta .cl-c.gt span{color:#ffc6e4}
html #meta .cl-c.mx span{color:#7dff9a}
html #meta .cl-note{flex:none;font-size:13px!important}
`;document.head.appendChild(s)}
})();
