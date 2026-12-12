/* meta/owner.js ― 2026-12-13 オーナー「俺これテストプレイだから、全部課金しないといけない。テスト用だけに、全部解禁した感じのやつにしてくれ。魔法石も 99,999。俺専用のやつね」
   URL の最後に ?owner=1 をつけて開くと「オーナーのテスト用サーバー（JP88）」になる。ふつうのセーブ（JP1 など）とは別なので、本番の記録はよごれない。
   開くたびに、足りないものを補充する（使っても、次に開くとまた満タン）：
     ・クリスタル（魔法石）99,999・金貨 999万・強化石／かけら／召喚券 9,999・スタミナ満タン
     ・主役は全員解放（道化師の塔の記録 99階）・ガチャの仲間は全員持っている
     ・マンスリー／イヤーパス・広告なし・育成ファンド・2倍速 は買ってあることにする
   注意：サーバーのないゲームなので鍵はかけられない（この URL を知っていれば だれでも使える）。本物のお金をあつかう前に、サーバー側で確かめる形にする（docs/運営とセキュリティの計画.md） */
(function(){
'use strict';
if(typeof LS==='undefined'||!LS.owner||typeof META==='undefined')return;
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k)||'null');return v==null?d:v}catch(e){return d}};
const OWNER=window.OWNER={on:true,
  fill(){const now=Date.now(),far=now+3650*864e5;
    LS.set('k52_cr','99999');/* オーナー「魔法石 99,999」：ログインのおまけ等で増えても 99,999 にそろえる */
    if((+LS.get('k52_gold')||0)<9999999)LS.set('k52_gold','9999999');
    const m=J('k52_mat',{})||{};['stone','shard','ticket'].forEach(k=>{if((+m[k]||0)<9999)m[k]=9999});LS.set('k52_mat',JSON.stringify(m));
    try{const st=META.stam();if(st.v<META.STMAX)LS.set('k52_st',JSON.stringify({...st,v:META.STMAX,t:now}))}catch(e){}
    try{const t=HUB.tw();LS.set('k52_tower',JSON.stringify({...t,best:Math.max(99,t.best||0),v:HUB.TWMAX}))}catch(e){}
    try{const p=PASS.st();if(p.m<far||p.y<far)PASS.save({m:far,y:far,d:p.d})}catch(e){}
    LS.set('k52_noads','1');LS.set('k52_fund','1');LS.set('k52_spd2','1');
    try{Object.keys(CHARS).forEach(k=>CHR.list(k).forEach(c=>{if(c.kind==='gacha'&&!CHR.isOwned(c))CHR.own(c.id)}))}catch(e){}
    try{const C=window.CLV||window.CARDLV;if(C&&C.ownerFill)C.ownerFill()}catch(e){}/* 札の強化の素材（meta/cardlv.js があれば） */
    try{META.top()}catch(e){}},
  badge(){if(document.getElementById('ownerBadge'))return;const b=document.createElement('div');b.id='ownerBadge';b.textContent='オーナーテスト（JP88）';
    b.style.cssText='position:fixed;left:50%;bottom:2px;translate:-50% 0;z-index:99999;padding:1px 10px;border-radius:9px;background:rgba(200,30,90,.85);color:#fff;font:700 11px/16px sans-serif;pointer-events:none;letter-spacing:.05em';
    document.body.appendChild(b)}};
const go=()=>{try{OWNER.fill()}catch(e){console.error('owner',e)}OWNER.badge()};
go();setTimeout(go,1500);setTimeout(go,4000);
/* ホームにもどるたびに補充 */
{const _rh=META.r_home;if(_rh)META.r_home=function(){try{OWNER.fill()}catch(e){}return _rh.apply(this,arguments)}}
})();
