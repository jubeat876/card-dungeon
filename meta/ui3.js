/* meta/ui3.js ― 2026-12-13 午後 オーナーがスマホ（Galaxy S26 Ultra）で見た直し
   ・ホーム：長押しして横にすべらすと止まる → 絵の「つかんで動かす」（Android の Chrome）と長押しメニューを出さない
             下の4つ（地図・章の報酬・遠征・キャラ紹介）を上へ・開始ボタンは「開始」の字をやめて稲妻だけ真ん中・戦力の数字を小さく
             イベント「あと19日」・塔「5/5」の札を ChatGPT の枠に
   ・ショップ：主役は1人 ¥440 で買える（META.buyChar）。鎖のキャラを押したときの画面にも ¥440 のボタン。クリスタルの値段は金のボタンの絵
   ・ログインボーナス・クエスト・ファンド・イベント・闘技場・ランキング・育成（タブ・トレーニング・遺物・解禁）：CSS の黒い箱 → ChatGPT の枠
   ・闘技場の「挑戦」など小さいボタン：字が見えない → 白い字＋こげ茶のふち、ChatGPT の金のボタン
   ・イベントの絵が右にずれる → 真ん中
   ・札の強化：世界のタブを世界ごとの書体に
   ・スタミナ：毎日無料（広告）・クリスタルで回復（1日5回）・動画（1日3回）の欄。金貨も動画で増やせる（1日3回）
   frames.js・app.js のあとに読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined'||!window.HUB)return;
const IMG=k=>{try{return META.img(k)}catch(e){return ''}};
const PIC=(...ks)=>{for(const k of ks){const s=k&&IMG(k);if(s)return s}return ''};
const N=n=>{try{return NUM(n)}catch(e){return String(n)}};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));

/* ================= ホーム：長押し＋すべらすと止まる ================= */
/* Android の Chrome は、絵を長押しすると「絵をつかんで動かす」が始まり、そのあいだ画面がスクロールしない（止まって見える）。
   ゲームの中では 絵のドラッグ・長押しメニュー・文字の選択をしない */
if(!window.__ui3Drag){window.__ui3Drag=1;
  const inGame=t=>t&&t.closest&&t.closest('#meta,#game,.m-modal')&&!t.closest('input,textarea,select,[contenteditable]');
  document.addEventListener('dragstart',e=>{if(inGame(e.target))e.preventDefault()},true);
  document.addEventListener('contextmenu',e=>{if(inGame(e.target))e.preventDefault()},true);
  document.addEventListener('selectstart',e=>{if(inGame(e.target))e.preventDefault()},true)}

/* ================= ショップ：主役を ¥440 で買う ================= */
META.CHYEN=440;
META.buyChar=function(k){const C=CHARS[k];if(!C||!this.locked(k))return;let ic='';try{ic=CHR.mo(k,'idle')}catch(e){}if(!ic||!IMG(ic))ic=C.img;
  this.confirm({id:'ch_'+k,n:`${C.n}（${C.t}の主役）`,ic,yen:this.CHYEN,own:()=>!META.locked(k),
    buy:()=>{if(!META.locked(k))return;LS.set('k52_ch_'+k,'1');snd('upgrade');try{if(window.UNLK)setTimeout(()=>UNLK.check(),400)}catch(e){}}})};
/* 鎖のキャラを押したときの画面：¥440 ですぐ使う（金のボタン）／無料なら道化師の塔（青いボタン） */
META.lockPop=function(k){const C=CHARS[k],n=this.unlockAt(k),b=this.twBest(),Y=this.CHYEN;let src='';try{src=IMG(CHR.mo(k,'idle'))}catch(e){}src=src||IMG(C.img);
  return this.pop(`<div class="m-t">${C.n}（${C.t}）</div><div class="lk-pic" style="--c:${C.col}"><img src="${src}" alt=""></div><div class="lk-msg">${C.n}は まだ使えない</div><button class="m-buy lk-yen" data-a="yen">¥${Y.toLocaleString()} で今すぐ使う</button><div class="lk-or2">― 無料で使うには ―</div><div class="lk-msg s">道化師の塔の<b> 第${n}階 </b>を突破<small>（いまの記録：第${b}階）</small></div><button class="m-buy lk-tw" data-a="tw">道化師の塔へ</button><div class="lk-or">専用召喚で${C.t}のキャラが出ても、すぐ使える</div>`,
    d=>{d.querySelector('[data-a=tw]').onclick=()=>{this.sfx();d.remove();try{this.p_tower()}catch(e){this.go('dungeon')}};
      d.querySelector('[data-a=yen]').onclick=()=>{this.sfx();d.remove();this.buyChar(k)}})};

/* ================= 広告（動画）の待ち画面：本番は広告SDK。パスの人は見ないで受け取る ================= */
const AD=5;
function adShow(label,done){if(window.NOADS?NOADS():LS.get('k52_noads')==='1'){done();return}
  const pics=['ev_banner','gacha_banner','bn_tower','bn_gold','home_bg'].map(IMG).filter(Boolean);let left=AD;
  const d=META.pop(`<div class="m-t">動画</div><div class="gv-scr">${pics.map((s,i)=>`<img src="${s}" style="animation-delay:${i*1.1}s" alt="">`).join('')}<b class="gv-cd">${left}</b><span class="gv-lb">PR</span></div><div class="m-note2">本番では、ここで広告の動画が流れます（いまはテスト）</div><button class="m-buy" data-a="ok" disabled>あと${left}秒</button>`,x=>{x.onclick=null});
  const b=d.querySelector('[data-a=ok]'),cd=d.querySelector('.gv-cd');
  const tm=setInterval(()=>{left--;if(!d.isConnected){clearInterval(tm);return}if(left>0){cd.textContent=left;b.textContent=`あと${left}秒`;return}clearInterval(tm);cd.textContent='✓';b.disabled=false;b.textContent=label},1000);
  b.onclick=()=>{if(b.disabled)return;META.sfx();d.remove();done()}}
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
/* 1日の回数（0時にもどる） */
const DAYC={get(){const o=J('k52_dayc',{});return o&&o.d===today()?o:{d:today()}},n(k){return +this.get()[k]||0},add(k){const o=this.get();o[k]=(+o[k]||0)+1;SV('k52_dayc',o)}};
window.DAYC=DAYC;

/* ================= スタミナ：回復の欄 ================= */
/* オーナー「広告を見て毎日無料でスタミナ5個。石で回復は5回まで。動画視聴は3回まで。っていう欄を作って」 */
const ST={FREE:5,CR:30,CRN:5,CRV:5,VID:3,VIDV:2};
window.STREC=ST;
function stGive(n){const s=META.stam();META.stSet(Math.min(99,s.v+n));snd('upgrade');try{HUB.toast(`スタミナ +${n}`)}catch(e){}}
META.stPop=function(need){const st=this.stam(),cr=this.cr(),fu=DAYC.n('stad')>=1,cn=ST.CRN-DAYC.n('stcr'),vn=ST.VID-DAYC.n('stvid');
  let nx='';if(st.v<this.STMAX){const ms=Math.max(0,this.STMS-(Date.now()-st.t)),m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60;nx=`つぎの回復まで ${m}:${String(s).padStart(2,'0')}`}
  const ic=PIC('ic_stam'),row=(a,img,t,sub,btn)=>`<div class="m-row2 st-r"><img class="st-ic" src="${img}" alt=""><div class="m-qn">${t}<small>${sub}</small></div>${btn}</div>`;
  return this.pop(`<div class="m-t">スタミナ</div><div class="st-now"><img src="${ic}" alt=""><b>${st.v}<small> / ${this.STMAX}</small></b></div><div class="m-note2">冒険に出るたびに1つかう。30分で1回復。${nx?`<br>${nx}`:''}</div>
<div class="m-list st-list">
${row('ad',PIC('ic_gift','cr_3'),'毎日無料',`広告を見て スタミナ+${ST.FREE}（1日1回）`,fu?'<button class="m-buy s" disabled>受け取りずみ</button>':'<button class="m-buy s st-go" data-a="ad">▶ 見る</button>')}
${row('cr',PIC('cr_1'),'クリスタルで回復',`スタミナ+${ST.CRV}（のこり ${Math.max(0,cn)}/${ST.CRN}回）`,`<button class="m-buy s" data-a="cr"${cn<1||cr<ST.CR?' disabled':''}><img src="${PIC('cr_1')}" alt="">${ST.CR}</button>`)}
${row('vid',PIC('ic_video','ev_banner','ic_gift'),'動画を見る',`スタミナ+${ST.VIDV}（のこり ${Math.max(0,vn)}/${ST.VID}回）`,`<button class="m-buy s st-go" data-a="vid"${vn<1?' disabled':''}>▶ 見る</button>`)}
</div><div class="m-note2 st-n">回数は毎日0時にもどる${cr<ST.CR&&cn>0?'・クリスタルが足りない':''}</div>`,
    d=>{const re=()=>{d.remove();this.stPop(need)};
      const a=d.querySelector('[data-a=ad]');if(a)a.onclick=()=>{this.sfx();d.remove();adShow(`受け取ってスタミナ+${ST.FREE}`,()=>{if(DAYC.n('stad')>=1)return;DAYC.add('stad');stGive(ST.FREE);this.stPop(need)})};
      const c=d.querySelector('[data-a=cr]');if(c)c.onclick=()=>{if(DAYC.n('stcr')>=ST.CRN||this.cr()<ST.CR)return;this.addCr(-ST.CR);DAYC.add('stcr');stGive(ST.CRV);this.top();re()};
      const v=d.querySelector('[data-a=vid]');if(v)v.onclick=()=>{if(DAYC.n('stvid')>=ST.VID)return;this.sfx();d.remove();adShow(`受け取ってスタミナ+${ST.VIDV}`,()=>{if(DAYC.n('stvid')>=ST.VID)return;DAYC.add('stvid');stGive(ST.VIDV);this.stPop(need)})}})};

/* ================= 金貨：動画で増やす（1日3回） ================= */
const GV={N:3,amt(){let L=1;try{L=Math.max(1,HUB.dmax()||1)}catch(e){}return 2000*L}};
window.GOLDVID=GV;
{const _gp=HUB.goldPop;if(_gp)HUB.goldPop=function(){const r=_gp.apply(this,arguments);try{const d=[...document.querySelectorAll('#meta .m-modal')].pop(),l=d&&d.querySelector('.m-list');if(!l)return r;
  const left=GV.N-DAYC.n('gvid'),a=GV.amt();
  l.insertAdjacentHTML('afterend',`<div class="m-list gv-list"><div class="m-row2 st-r"><img class="st-ic" src="${PIC('ic_gold','it_coin')}" alt=""><div class="m-qn">動画を見て金貨<small>金貨+${N(a)}（のこり ${Math.max(0,left)}/${GV.N}回・毎日0時にもどる）</small></div><button class="m-buy s st-go" data-a="gvid"${left<1?' disabled':''}>▶ 見る</button></div></div>`);
  const b=d.querySelector('[data-a=gvid]');if(b)b.onclick=()=>{if(DAYC.n('gvid')>=GV.N)return;META.sfx();d.remove();adShow(`受け取って金貨+${N(a)}`,()=>{if(DAYC.n('gvid')>=GV.N)return;DAYC.add('gvid');HUB.add({gold:a});snd('upgrade');try{HUB.toast(`金貨 +${N(a)}`);META.top()}catch(e){}HUB.goldPop()})}}catch(e){console.error('ui3 gold',e)}return r}}

/* ================= 札の強化：世界のタブを世界ごとの書体に（Google Fonts・タブの字だけ読む） ================= */
const WF={trump:['Dela Gothic One','トランプ'],mahjong:['Zen Antique','麻雀'],tarot:['Kaisei Decol','タロット'],colors:['Mochiy Pop One','カラーズ'],hana:['Yuji Boku','花札']};
if(!document.getElementById('ui3Fonts')){const l=document.createElement('link');l.id='ui3Fonts';l.rel='stylesheet';
  l.href='https://fonts.googleapis.com/css2?'+Object.values(WF).map(([f])=>'family='+f.replace(/ /g,'+')).join('&')+'&display=swap&text='+encodeURIComponent([...new Set(Object.values(WF).map(x=>x[1]).join(''))].join(''));document.head.appendChild(l)}

/* ================= 枠とボタン（ChatGPT の絵） ================= */
let done=false;
function css(){if(done||!IMG('bt_gold')||!IMG('fr_card'))return false;done=true;const u=k=>`url(${IMG(k)})`;
  const OUT='-1.5px -1.5px 0 #4a1800,1.5px -1.5px 0 #4a1800,-1.5px 1.5px 0 #4a1800,1.5px 1.5px 0 #4a1800,0 2px 0 #4a1800,0 3px 0 #2a0c00',
    OUTP='-1.5px -1.5px 0 #1a0a28,1.5px -1.5px 0 #1a0a28,-1.5px 1.5px 0 #1a0a28,1.5px 1.5px 0 #1a0a28,0 2px 0 #1a0a28,0 3px 0 #000',
    ROW=`border:solid transparent!important;border-width:11px 13px!important;border-image:${u('fr_card')} 22% fill / 11px 13px stretch!important;background:none!important;border-radius:0!important;box-shadow:none!important`;
  const s=document.createElement('style');s.id='ui3CSS';s.textContent=`
/* ---- 長押し・ドラッグ：絵をつかまない・字を選ばない ---- */
html #meta,html body #game{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
html #meta img,html body #game img,html body .m-modal img{-webkit-user-drag:none;-webkit-touch-callout:none}
html #meta input,html #meta textarea{-webkit-user-select:text;user-select:text}
/* ---- ホーム（たて画面）：下の4つを上へ（開始ボタンとかぶらない）・世界のマークと戦力もいっしょに少し上へ ---- */
@media (max-aspect-ratio:1/1){
html body #meta #m-home .h-mini{bottom:118px!important}
html body #meta #m-home.wd-em .m-dots{bottom:168px!important}
html body #meta #m-home.wd-em .m-car{bottom:206px!important}
html body #meta #m-home.wd-em .m-arw{top:calc(96px + (100% - 302px)/2)!important}
}
@media (max-aspect-ratio:1/1) and (max-height:700px){
html body #meta #m-home .h-mini{bottom:106px!important}
html body #meta #m-home.wd-em .m-dots{bottom:150px!important}
html body #meta #m-home.wd-em .m-car{bottom:186px!important}
}
/* 開始ボタン：「開始」の字はなし。稲妻とスタミナの数だけを真ん中に（ボタンの上の宝石のぶん少し下げる） */
html body #meta #m-home .h-start:not(.buy):has(.m-cost){font-size:0!important;letter-spacing:0!important}
html body #meta #m-home .h-start .m-cost{display:flex!important;align-items:center;gap:3px;margin:0!important;padding:2px 16px 2px 8px!important;font-size:26px!important;line-height:1!important;translate:0 4px;background:rgba(40,8,0,.45)!important;border-radius:16px}
html body #meta #m-home .h-start .m-cost img{width:30px!important;height:30px!important;display:block}
/* 戦力：数字を小さく、字と数字の高さをそろえる */
html body #meta #m-home .h-pw{display:inline-flex!important;align-items:center;gap:5px;line-height:1.15!important;padding-top:2px!important;padding-bottom:2px!important;margin-top:0!important}
html body #meta #m-home .h-pw b{font-size:19px!important;line-height:1!important}
/* イベント「あと19日」・塔「5/5」の札：CSS の色の箱 → ChatGPT の札の枠 */
html body #meta .hb-tag{background:${u('fr_pill')} center/100% 100% no-repeat!important;box-shadow:none!important;border-radius:0!important;padding:2px 11px 3px!important;font-size:11px!important;line-height:1.1;color:#fff!important;
  text-shadow:-1px -1px 0 #2a0a30,1px -1px 0 #2a0a30,-1px 1px 0 #2a0a30,1px 1px 0 #2a0a30,0 1px 2px #000!important}
html body #meta .hb-tag:not(.t){color:#ffd0e4!important}

/* ---- ポップアップの中のボタン：ChatGPT の金のボタン（字は白＋こげ茶のふち）。押せないときは暗いボタン ---- */
html body #meta .m-modal .m-box .m-buy:not(.s){background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 24px!important;border-image:${u('bt_gold')} 0 120 fill / 0 24px stretch!important;
  padding:9px 8px!important;min-width:190px;font-size:18px!important;color:#fff6d8!important;text-shadow:${OUT}!important;filter:drop-shadow(0 3px 4px rgba(0,0,0,.55))}
html body #meta .m-modal .m-box .m-buy:not(.s):disabled{border-image-source:${u('bt_off')}!important;color:#efe6ff!important;text-shadow:${OUTP}!important}
html body #meta .m-modal .m-box .m-buy:not(.s) img{height:20px;vertical-align:-3px}
/* 小さいボタン（挑戦・受け取り・遺物の強化など）：前は 黒い字に黒いふちで読めなかった */
html body #meta .m-buy.s{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 14px!important;border-image:${u('bt_gold')} 0 120 fill / 0 14px stretch!important;
  padding:6px 4px!important;min-width:64px;font-size:15px!important;line-height:1.2;color:#fff8e0!important;text-shadow:${OUT}!important;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))}
html body #meta .m-buy.s:disabled{border-image-source:${u('bt_off')}!important;color:#e8deff!important;text-shadow:${OUTP}!important;opacity:1!important}
html body #meta .m-buy.s img{height:18px;vertical-align:-3px;margin-right:2px}
html body #meta .m-buy.st-go{border-image-source:${u('bt_pink')}!important;text-shadow:-1.5px -1.5px 0 #5a0030,1.5px -1.5px 0 #5a0030,-1.5px 1.5px 0 #5a0030,1.5px 1.5px 0 #5a0030,0 2px 0 #3a0020!important}
html body #meta .m-buy.st-go:disabled{border-image-source:${u('bt_off')}!important}
/* 鎖のキャラの画面：¥440（金）と道化師の塔（青） */
html body #meta .m-modal .m-box .m-buy.lk-tw{border-image-source:${u('bt_blue')}!important;text-shadow:-1.5px -1.5px 0 #001a5a,1.5px -1.5px 0 #001a5a,-1.5px 1.5px 0 #001a5a,1.5px 1.5px 0 #001a5a,0 2px 0 #00103a!important;min-width:170px;font-size:16px!important}
html body #meta .m-modal .lk-msg.s{font-size:14px!important;margin-top:2px}
html body #meta .m-modal .lk-msg small{display:block;font-size:12px;color:#d8cceb}
html body #meta .m-modal .lk-or2{font-size:12px;color:#c9b27a;margin:8px 0 0;text-align:center}
html body #meta .m-modal .lk-yen{margin-top:6px!important}

/* ---- 一覧の行（クエスト・ファンド・イベント・闘技場・持ち物など）：ChatGPT の紫と金の枠 ---- */
html body #meta .m-modal .m-row2{${ROW};padding:0 2px!important;min-height:38px}
html body #meta .m-modal .m-row2.off{opacity:.6}
html body #meta .m-modal .m-list{gap:2px!important}
html body #meta .m-modal .m-qn{color:#fff;text-shadow:0 1px 2px #000}
html body #meta .m-modal .m-qn small{color:#d8cceb}
/* イベントの絵：右にずれていた（右のすき間がマイナス）→ 枠の中で真ん中 */
html body #meta .m-box .m-evbig{display:block!important;width:100%!important;max-width:100%!important;margin:0 auto 6px!important;border-radius:6px;box-sizing:border-box}

/* ---- ログインボーナス：黒い箱 → ChatGPT の紫の枠、「1日目」がはみ出さない ---- */
html body #meta .m-modal>.m-box.lb{border:30px solid transparent!important;border-image:${u('fr_panel')} 26% fill / 30px stretch!important;background:none!important;box-shadow:0 0 40px rgba(0,0,0,.8)!important;border-radius:0!important;padding:4px 6px 4px!important}
html body #meta .m-box.lb .m-cal{gap:4px!important}
html body #meta .m-box.lb .m-day{background:${u('fr_card')} center/100% 100% no-repeat!important;border:0!important;border-radius:0!important;padding:9px 2px 7px!important;min-width:0;overflow:hidden}
html body #meta .m-box.lb .m-day span{font-size:11px!important;white-space:nowrap;letter-spacing:-.05em;line-height:1.15;color:#ffe08a;text-shadow:0 1px 2px #000}
html body #meta .m-box.lb .m-day img:not(.m-stamp){height:32px!important}
html body #meta .m-box.lb .m-day b{font-size:13px!important;text-shadow:0 1px 2px #000}
html body #meta .m-box.lb .m-day.got{filter:brightness(1.1) drop-shadow(0 0 4px #ffd77a)}

/* ---- 育成：上のタブ（ランキングのタブも）：CSS の枠 → ChatGPT の札（えらんでいるのは金のボタン） ---- */
html body #meta .hb-tabs{border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;overflow:visible!important;gap:3px!important;padding:2px 0!important}
html body #meta .hb-tabs button{background:${u('fr_pill')} center/100% 100% no-repeat!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:#fff!important;opacity:.8;padding:6px 12px!important;font-size:14px!important;text-shadow:0 1px 2px #000!important}
html body #meta .hb-tabs button.on{opacity:1;background:none!important;border:solid transparent!important;border-width:0 12px!important;border-image:${u('bt_gold')} 0 120 fill / 0 12px stretch!important;padding:6px 2px!important;color:#fff8e0!important;text-shadow:${OUT}!important}
/* トレーニングの3つのカード・遺物の行・解禁の行 */
html body #meta .gw-c{background:${u('fr_card')} center/100% 100% no-repeat!important;border:0!important;border-radius:0!important;box-shadow:none!important;padding:12px 6px 10px!important}
html body #meta .gw-c span{background:${u('fr_pill')} center/100% 100% no-repeat!important;border-radius:0!important;padding:2px 12px!important}
html body #meta .ar-c,html body #meta .ul-row,html body #meta .ul-top{${ROW};padding:0 2px!important}
html body #meta .ar-c .ar-in b{color:#ffe08a}
/* 遺物の「解放・強化」ボタン：中の値段は横ならび・黒い丸はなし（ボタンが縦に長くならない） */
html body #meta .ar-b{padding:5px 0!important;min-width:92px;gap:1px!important}
html body #meta .ar-b .hb-rws{flex-direction:row!important;gap:5px!important}
html body #meta .ar-b .hb-rw{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;gap:1px}
html body #meta .ar-b .hb-rw img{height:15px!important;width:auto}
html body #meta .ar-b .hb-rw b{font-size:12px!important;color:inherit!important;text-shadow:inherit!important}
/* ランキングの行（見本が来たら作りなおす） */
html body #meta .rk2-row{${ROW};padding:0 4px!important}
html body #meta .rk2-row.me{filter:drop-shadow(0 0 6px #ffd77a) brightness(1.08)}

/* ---- ショップ：クリスタルなどの値段：CSS の金の丸 → ChatGPT の金のボタンの絵 ---- */
html body #meta .m-item .m-pr{background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 18px!important;border-image:${u('bt_gold')} 0 120 fill / 0 18px stretch!important;padding:4px 2px!important;color:#fff6d8!important;font-size:15px!important;text-shadow:${OUT}!important}

/* ---- ファンド：上に金貨の宝の絵と「もらえる合計」 ---- */
html body #meta .fd-hero{position:relative;height:92px;margin:2px 0 6px;background:#1a0a28 center/cover no-repeat;border:solid transparent;border-width:8px 10px;border-image:${u('fr_card')} 22% / 8px 10px stretch;display:flex;align-items:center;justify-content:center}
html body #meta .fd-tot{display:flex;flex-direction:column;align-items:center;line-height:1.1;padding:4px 18px;background:${u('fr_pill')} center/100% 100% no-repeat}
html body #meta .fd-tot small{font-size:12px;color:#ffe9b0;text-shadow:0 1px 2px #000}
html body #meta .fd-tot b{display:flex;align-items:center;gap:4px;font-size:26px;color:#fff;text-shadow:${OUT}}
html body #meta .fd-tot b img{height:26px}
html body #meta .fd-rib,html body #meta .fd-got{position:absolute;right:-4px;top:-6px;padding:2px 10px;font-size:12px;color:#fff;background:${u('bd_red')} center/100% 100% no-repeat;text-shadow:0 1px 2px #000}
html body #meta .fd-got{right:auto;left:50%;top:auto;bottom:-8px;translate:-50% 0;background:${u('fr_pill')} center/100% 100% no-repeat;white-space:nowrap}
html body #meta .fd-list .m-qn small{display:block;font-size:11px}
html body #meta .fd-list .m-row2.rc:not(.off) .m-buy.s:not(:disabled){animation:fdGlow 1.2s ease-in-out infinite alternate}
@keyframes fdGlow{to{filter:drop-shadow(0 0 8px #ffe08a) brightness(1.1)}}

/* ---- スタミナの画面 ---- */
html body #meta .st-now{display:flex;align-items:center;justify-content:center;gap:6px;margin:2px 0}
html body #meta .st-now img{width:44px;height:44px;object-fit:contain;filter:drop-shadow(0 2px 4px #000)}
html body #meta .st-now b{font-size:30px;color:#fff;text-shadow:${OUT}}
html body #meta .st-now b small{font-size:18px;color:#ffe9b0}
html body #meta .m-modal .st-r{gap:6px!important}
html body #meta .st-ic{width:34px;height:34px;object-fit:contain;flex:none;filter:drop-shadow(0 1px 3px #000)}
html body #meta .st-r .m-qn{flex:1;min-width:0;font-size:14px}
html body #meta .st-r .m-qn small{display:block;font-size:11px;line-height:1.3}
html body #meta .st-n{font-size:11px!important}
html body #meta .gv-list{margin-top:4px}

/* ---- 札の強化：世界のタブは世界ごとの書体 ---- */
${Object.entries(WF).map(([k,[f]])=>`html body #meta .cl-ws button[data-w=${k}]{font-family:"${f}","Reggae One",sans-serif!important;font-size:15px!important}`).join('\n')}
`;document.head.appendChild(s);return true}
if(!css()){const t=setInterval(()=>{if(css())clearInterval(t)},400);setTimeout(()=>clearInterval(t),60000)}
})();
