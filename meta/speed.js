/* meta/speed.js ― 2026-12-13 オーナー「加速って設けることできる？ 課金すると加速できるように。ボスの枠の右上に加速ボタン。とりあえず2倍速。
   動画視聴したら加速できるようになるけど、この15階層のダンジョン、このダンジョンだけね。すべてのモーションが2倍になる」
   ・バトルの敵の枠（#stage）の右上に「×1 ／ ×2」のボタン。押すたびに切りかえ（えらんだ速さは覚える：k52_spdx）
   ・2倍速が使えるのは：2倍速パック（¥370・ずっと。k52_spd2）を買った ／ マンスリー・イヤーパスの間 ／ この冒険（15階層）のあいだ動画を見た（S.spdRun）
     使えないときに押すと「動画を見る」「2倍速パックを買う」をえらぶ窓が出る
   ・2倍速のあいだ：待ち時間（setTimeout）は半分、アニメーション（CSS・Web Animations）は2倍の速さ。BGM はそのまま。
     メニュー（ホームなど #meta）が出ているときは ふつうの速さ */
(function(){
'use strict';
if(typeof META==='undefined')return;
const IMG=k=>{try{return META.img(k)}catch(e){return ''}};
const SPD=window.SPD={YEN:370,AD:5,
  paid(){return LS.get('k52_spd2')==='1'||!!(window.PASS&&PASS.on())},
  ok(){return this.paid()||!!(typeof S!=='undefined'&&S&&S.spdRun)},
  want(){return LS.get('k52_spdx')==='2'},
  battle(){const m=document.getElementById('meta');return !(m&&m.style.display!=='none'&&m.isConnected)},
  active(){return this.want()&&this.ok()&&this.battle()},
  x(){return this.active()?2:1},
  /* 敵の枠の右上のボタン */
  btn(){const st=document.getElementById('stage');if(!st)return;let b=document.getElementById('spdBtn');
    if(!b){b=document.createElement('button');b.id='spdBtn';b.type='button';b.setAttribute('aria-label','速さ');b.onclick=e=>{e.stopPropagation();this.tap()};st.appendChild(b)}
    const on=this.want()&&this.ok();b.innerHTML=`<i>▶${on?'▶':''}</i><b>×${on?2:1}</b>`;b.classList.toggle('on',on);b.classList.toggle('lk',!this.ok())},
  tap(){try{SFX.click()}catch(e){}if(!this.ok()){this.pop();return}LS.set('k52_spdx',this.want()?'1':'2');this.btn();this.apply()},
  /* 使えないとき：動画 or 買う */
  pop(){const d=document.createElement('div');d.className='m-modal spd-pop';
    d.innerHTML=`<div class="m-box"><button class="m-x">×</button><div class="m-t">2倍速</div><div class="spd-ic"><b>▶▶</b><span>×2</span></div>
<div class="spd-tx">戦闘のうごきが ぜんぶ2倍の速さになる</div>
<button class="m-buy" data-a="ad">▶ 動画を見て2倍速<small>この冒険（15階層）のあいだ</small></button>
<button class="m-buy spd-y" data-a="buy">2倍速パック ¥${this.YEN.toLocaleString()}<small>ずっと使える</small></button>
<div class="spd-n">マンスリーパス・イヤーパスの間も、ずっと2倍速が使える<br><small>テスト中：実際の支払い・広告はありません</small></div></div>`;
    document.body.appendChild(d);const close=()=>d.remove();d.onclick=e=>{if(e.target===d)close()};d.querySelector('.m-x').onclick=close;
    d.querySelector('[data-a=ad]').onclick=()=>{close();this.ad()};
    d.querySelector('[data-a=buy]').onclick=()=>{LS.set('k52_spd2','1');LS.set('k52_spdx','2');try{if(window.PAY&&PAY.add)PAY.add({id:'spd2',n:'2倍速パック',yen:this.YEN})}catch(e){}try{SFX.upgrade?SFX.upgrade():snd('upgrade')}catch(e){}close();this.btn();this.apply()}},
  ad(){if(window.NOADS&&NOADS()){this.got();return}let left=this.AD;const pics=['ev_banner','gacha_banner','bn_tower','home_bg'].map(IMG).filter(Boolean);
    const d=document.createElement('div');d.className='m-modal spd-pop';
    d.innerHTML=`<div class="m-box fr"><div class="m-t">動画</div><div class="gv-scr">${pics.map((s,i)=>`<img src="${s}" style="animation-delay:${i*1.1}s" alt="">`).join('')}<b class="gv-cd">${left}</b><span class="gv-lb">PR</span></div><div class="m-note2">本番では、ここで広告の動画が流れます（いまはテスト）</div><button class="m-buy" disabled>あと${left}秒</button></div>`;
    document.body.appendChild(d);const b=d.querySelector('.m-buy'),cd=d.querySelector('.gv-cd');
    const tm=setInterval(()=>{left--;if(!d.isConnected){clearInterval(tm);return}if(left>0){cd.textContent=left;b.textContent=`あと${left}秒`;return}clearInterval(tm);cd.textContent='✓';b.disabled=false;b.textContent='受け取って2倍速に'},1000/(this.x()||1));
    b.onclick=()=>{if(b.disabled)return;d.remove();this.got()}},
  got(){try{S.spdRun=1}catch(e){}LS.set('k52_spdx','2');this.btn();this.apply();try{floatAt(document.getElementById('spdBtn'),'この冒険のあいだ 2倍速','#ffd86a',2,30)}catch(e){}},
  /* アニメーションの速さ */
  apply(){const r=this.x();document.body.classList.toggle('spd2',r===2);try{document.getAnimations().forEach(a=>{if(a.playbackRate!==r)a.playbackRate=r})}catch(e){}}};

/* 待ち時間を半分に（2倍速のときだけ） */
const _st=window.setTimeout.bind(window);
window.setTimeout=function(f,ms,...a){if(typeof ms==='number'&&ms>0&&SPD.active())ms=ms/2;return _st(f,ms,...a)};
/* 新しく始まるアニメーションも2倍に */
const _an=Element.prototype.animate;
Element.prototype.animate=function(){const a=_an.apply(this,arguments);try{if(SPD.active())a.playbackRate=2}catch(e){}return a};
/* CSS のアニメーション・切りかえは、出てくるたびに合わせる（軽い：2倍速のときだけ数える） */
let last=1;const tick=()=>{const r=SPD.x();if(r===2||last===2){SPD.apply();last=r}requestAnimationFrame(tick)};requestAnimationFrame(tick);
/* バトルが始まるたびにボタンを出す */
{const _sb=window.startBattle;if(typeof _sb==='function'){window.startBattle=function(){const r=_sb.apply(this,arguments);try{SPD.btn()}catch(e){}return r}}}
setInterval(()=>{try{if(SPD.battle()&&document.getElementById('stage')&&!document.getElementById('spdBtn'))SPD.btn()}catch(e){}},1000);
/* ショップの記録用（2倍速パック） */
try{if(META.PAY&&!META.PAY.some(x=>x.id==='spd2'))META.PAY.push({id:'spd2',n:'2倍速パック',ic:'ic_pass',yen:SPD.YEN,own:()=>LS.get('k52_spd2')==='1',buy:()=>LS.set('k52_spd2','1'),wide:true,hide:()=>true})}catch(e){}

const css=document.createElement('style');css.id='speedCSS';const u=k=>`url(${IMG(k)})`;
const put=()=>{if(!IMG('fr_med'))return false;css.textContent=`
html body #spdBtn{position:absolute!important;top:6px!important;right:6px!important;left:auto!important;z-index:30;width:58px!important;height:36px!important;min-width:0!important;min-height:0!important;margin:0!important;padding:0!important;border:solid transparent!important;border-width:0 12px!important;border-image:${u("bt_blue")} 0 120 fill / 0 12px stretch!important;background:none!important;box-shadow:none!important;border-radius:0!important;display:flex!important;align-items:center;justify-content:center;gap:1px;color:#fff!important;cursor:pointer;filter:drop-shadow(0 2px 3px rgba(0,0,0,.7));font-family:inherit}
#spdBtn i{font-style:normal;font-size:10px;letter-spacing:-3px;margin-right:3px;color:#cfe8ff}
#spdBtn b{font-size:15px;font-weight:900;text-shadow:0 1px 2px #001a50}
html body #spdBtn.on{border-image-source:${u("bt_gold")}!important}
#spdBtn.on i{color:#5a2a00}#spdBtn.on b{color:#3a1a00;text-shadow:0 1px 0 rgba(255,255,255,.5)}
#spdBtn.lk{filter:drop-shadow(0 2px 3px rgba(0,0,0,.7)) saturate(.6) brightness(.85)}
#spdBtn.lk::after{content:'';position:absolute;right:-14px;top:-6px;width:16px;height:16px;background:${u('ic_noads')} center/contain no-repeat;display:none}
.spd-pop .m-box{max-width:340px}
.spd-ic{display:flex;align-items:baseline;justify-content:center;gap:6px;margin:6px 0;color:#ffd86a;text-shadow:0 2px 0 #5a2a00,0 0 12px rgba(255,200,80,.6)}
.spd-ic b{font-size:34px;letter-spacing:-6px}.spd-ic span{font-size:30px;font-weight:900}
.spd-tx{font-size:15px;color:#fff;margin:2px 0 12px}
.spd-pop .m-t{font-size:22px;font-weight:900;color:#ffe9b0;text-shadow:0 2px 0 #3a1050,0 0 10px rgba(255,200,90,.5);margin-bottom:4px}
.spd-pop .m-x{position:absolute;right:8px;top:6px;width:30px;height:30px;border:0;border-radius:50%;background:rgba(0,0,0,.5);color:#fff;font-size:18px;cursor:pointer}
html body .spd-pop .m-buy{display:block!important;width:100%!important;margin:8px 0!important;padding:9px 4px!important;font-family:inherit;font-size:15px!important;line-height:1.25!important;font-weight:900;color:#3a1a00!important;text-shadow:0 1px 0 rgba(255,255,255,.5)!important;border:solid transparent!important;border-width:0 22px!important;border-image:${u('bt_gold')} 0 120 fill / 0 22px stretch!important;background:none!important;box-shadow:none!important;border-radius:0!important;cursor:pointer}
html body .spd-pop .m-buy small{display:block;font-size:11px;opacity:.85}
html body .spd-pop .m-buy.spd-y{border-image-source:${u('bt_pink')}!important;color:#fff!important;text-shadow:0 1px 2px #5a0030!important}
.spd-pop .m-buy:disabled{filter:grayscale(.7) brightness(.8)}
.spd-pop .m-note2{font-size:12px;color:#cfc4e0;margin:4px 0}
.spd-n{font-size:13px;color:#e6d8ff;line-height:1.5;margin-top:6px}.spd-n small{font-size:11px;color:#bba}
`;return true};
if(!put()){const t=setInterval(()=>{if(put())clearInterval(t)},400);setTimeout(()=>clearInterval(t),60000)}
document.head.appendChild(css);
})();
