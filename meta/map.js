/* meta/map.js ― 五界の札使い 2026-12-11「決まった形のダンジョンと地図」
   ・ダンジョンLvごとに、どの階にどの敵（ふつうの敵・階層の主）がいて、どこに商人が出るかは毎回同じ
     （Lvの番号から作る乱数 rng(L*9973+517)。カードの引きや宝箱の中身は今までどおり毎回ちがう）
   ・地図：ホームの「地図」と、冒険中の上の「地図」ボタン
   ・ダンジョンLvは75まで。クリアすると次のLvが解放され、ホームの章も次のLvに進む（Lv11〜75は5段ずつ13の迷宮）
   ・はじめてLvを突破すると24時間の「突破記念セール」、10階層すすむごとに SSR確定券（meta/gacha.js）
   meta/gacha.js のあとに読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined'||!window.HUB||typeof ROSTER==='undefined'||typeof rng!=='function')return;
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=IMG(k);if(s)return s}return ''};

/* =================================================================== ダンジョンLvごとの決まった形 */
const DPLAN={cache:{},
  get(L){L=Math.max(1,Math.floor(L||1));if(this.cache[L])return this.cache[L];
    const R=rng(L*9973+517),used=new Set(),out=[];
    const pick=f=>{const tv=Math.min(9,Math.floor(f*9/14));let c=ROSTER.filter(e=>Math.abs(e.v-tv)<=1&&!used.has(e.id));if(!c.length)c=ROSTER.filter(e=>Math.abs(e.v-tv)<=1);const e=c[Math.floor(R()*c.length)];used.add(e.id);return e};
    for(let f=0;f<15;f++){const r=R(),n=f===0?(r<.5?1:2):(r<.25?1:r<.7?2:3),nn=[];
      for(let i=0;i<n;i++)nn.push({e:pick(f),hv:.9+R()*.2,t:Math.floor(R()*3)});
      let g;if(f<14){const race=FLOOR_RACE[f];let o=GROSTER.filter(x=>x.fam===race&&!used.has(x.id));if(!o.length)o=GROSTER.filter(x=>x.fam===race);const ge=o[Math.floor(R()*o.length)];used.add(ge.id);g={e:ge,hv:.9+R()*.2,t:Math.floor(R()*3)}}
      else g={e:BOSSES.joker,boss:1};
      out.push({n:nn,g,shop:[f>=4&&R()<.35,f>=4&&f<14&&R()<.35],sin:[3,7,11].includes(f)})}
    return this.cache[L]=out}};
window.DPLAN=DPLAN;
/* 地図に出すHP（makeEnemy と同じ計算。大罪「強欲」の+25%はふくまない） */
const hpOf=(L,f,guard,boss,hv,n)=>{let hp=Math.round(72*Math.pow(1.45,f)*(boss?3.4:guard?2.2:1)*(boss?1:hv||1));hp=Math.round(hp*lvHP(L)*(L>=8&&guard&&!boss?1.2:1)*(L>=10&&boss?1.3:1));if(n>1)hp=Math.max(1,Math.round(hp*(n===2?.6:.45)));return hp};

/* =================================================================== ダンジョンLv 1〜75 */
const DLVMAX=75;
/* Lv11〜75：13の迷宮 × 5段（壱〜伍） */
const DEEP=['深淵','紅蓮','氷獄','雷鳴','幻影','黄昏','奈落','冥府','虚空','天穹','月蝕','星喰い','終焉'],KAN=['壱','弐','参','肆','伍'];
HUB.DLVMAX=DLVMAX;
HUB.dmax=function(){return Math.max(1,Math.min(DLVMAX,Math.floor(+LS.get('k52_dlv')||1)))};
HUB.CH=new Proxy(HUB.CH,{get(t,p){if(typeof p==='string'&&/^\d+$/.test(p)&&+p>=t.length){const i=+p-t.length;return DEEP[Math.min(DEEP.length-1,Math.floor(i/5))]+'の迷宮 '+KAN[i%5]}return t[p]}});
HUB.rec=function(L){return Math.round(450*(1+.35*(Math.min(L,10)-1))*(L>10?Math.pow(1.06,L-10):1)/10)*10};
{const _e=window.ending;if(typeof _e==='function')window.ending=function(){const b=DMAX;const r=_e.apply(this,arguments);
  try{if(DMAX>b){LS.set('k52_hublv',String(DMAX));if(window.GACHA)GACHA.startSale(DMAX-1)}}catch(e){}return r}}
/* 10階層ごとの SSR確定券（hub.js の reach が最高記録を書いたあとに数える） */
{const _r=META.reach;META.reach=function(f){_r.apply(this,arguments);try{const n=window.GACHA&&GACHA.checkProg();if(n)GACHA.notify(`10階層ボーナス！ SSR確定券 ×${n}`)}catch(e){}}}

/* =================================================================== 地図 */
const MAP={
  pop(L,run){const dm=HUB.dmax();L=Math.max(1,Math.min(dm,L||HUB.lv()));const P=DPLAN.get(L),best=Math.floor(+(HUB.bestLv()[L]||0));
    let here=null;try{if(run&&S&&!S.mode&&DLV===L)here={f:S.floor,b:S.battle}}catch(e){}
    const ents=[],cv=(e,c)=>{try{const im=typeof AIPIC!=="undefined"&&AIPIC[AIKEY(e)];if(im&&im.src)return `<img class="mp-cv${c?" "+c:""}" src="${im.src}" alt="">`}catch(x){}ents.push(e);return `<canvas class="mp-cv${c?' '+c:''}" data-i="${ents.length-1}" width="64" height="64"></canvas>`};
    let rows='';
    /* 2026-12-13 オーナー「1階層につき1体（1回の戦闘）。5階層ごとにボス」：5・10階は階層の主、15階はラスボス、ほかは ふつうの敵の1戦だけ */
    for(let f=14;f>=0;f--){const p=P[f],clr=f<best,isH=here&&here.f===f,last=f===14,gf=f%5===4;
      rows+=`<div class="mp-row${clr?' clr':''}${isH?' here':''}${last?' last':''}${gf?' gf':''}">
<div class="mp-f"><b>${f+1}</b><small>階</small></div>
${gf?`<div class="mp-g${last?' boss':''}${isH?' now':''}">${cv(p.g.e,'g')}<span><b>${p.g.e.name}</b><small>${last?'ラスボス':'階層の主'}　HP ${N(hpOf(L,f,true,last,p.g.hv,1))}</small></span></div>`
:`<div class="mp-g mp-nn${isH?' now':''}"><div class="mp-sp">${p.n.map(x=>cv(x.e)).join('')}</div><span><b>${p.n.map(x=>x.e.name).join('・')}</b><small>${p.n.length>1?p.n.length+'体 ':''}HP ${N(hpOf(L,f,false,false,p.n[0].hv,p.n.length))}</small></span></div>`}
<div class="mp-ic">${p.shop[gf?1:0]?`<img src="${PIC('it_coin')}" alt="商人">`:''}${p.sin?'<i class="sin">罪</i>':''}${clr?'<i class="ok">✓</i>':''}</div></div>`}
    const old=document.getElementById('mpModal');if(old)old.remove();
    const d=document.createElement('div');d.id='mpModal';
    d.innerHTML=`<div class="mp-box"><button class="mp-x" aria-label="とじる">×</button><div class="mp-t">地図</div>
<div class="mp-head">${!run&&dm>1?`<button data-d="-1"${L>1?'':' disabled'}>‹</button>`:''}<span><em>Lv${L}</em><b>${HUB.CH[L-1]}</b></span>${!run&&dm>1?`<button data-d="1"${L<dm?'':' disabled'}>›</button>`:''}</div>
<div class="mp-sub">最高記録 ${best}/15階層　推奨戦力 ${N(HUB.rec(L))}</div>
<div class="mp-list">${rows}</div>
<div class="mp-leg"><span><img src="${PIC('it_coin')}" alt="">商人</span><span><i class="sin">罪</i>大罪の祭壇</span><span><i class="ok">✓</i>到達ずみ</span>${here?'<span><i class="nowi"></i>いまここ</span>':''}</div>
<div class="mp-note">このLvの迷宮は、毎回 同じ敵が同じ場所に出る。<br>クリアすると、次のLvの迷宮が解放される。</div></div>`;
    document.body.appendChild(d);
    const close=()=>{d.remove()};d.onclick=e=>{if(e.target===d)close()};d.querySelector('.mp-x').onclick=()=>{try{SFX.click()}catch(e){}close()};
    d.querySelectorAll('.mp-head [data-d]').forEach(b=>b.onclick=()=>{try{SFX.click()}catch(e){}this.pop(L+ +b.dataset.d,false)});
    d.querySelectorAll('canvas.mp-cv').forEach(c=>{try{drawSprite(c,ents[+c.dataset.i],false)}catch(e){}});
    const box=d.querySelector('.mp-box');if(window.UX&&UX.popFrom)UX.popFrom(box);
    const lst=d.querySelector('.mp-list'),tg=d.querySelector('.mp-row.here')||[...d.querySelectorAll('.mp-row')].reverse().find(r=>!r.classList.contains('clr'));
    if(lst&&tg)requestAnimationFrame(()=>{lst.scrollTop=Math.max(0,tg.offsetTop-lst.clientHeight*.45)});
    return d}
};
window.MAP=MAP;

/* ホームの小さいボタンに「地図」 */
{const _rh=META.r_home;META.r_home=function(){_rh.apply(this,arguments);const mini=document.querySelector('#m-home .h-mini');
  if(mini&&!mini.querySelector('[data-h=map]')){mini.insertAdjacentHTML('afterbegin',`<button class="h-mb" data-h="map"><img src="${PIC('ic_map','it_4')}" alt=""><span>地図</span></button>`);
    mini.querySelector('[data-h=map]').onclick=()=>{META.sfx();MAP.pop(HUB.lv(),false)}}}}
/* 冒険中の上のボタンに「地図」 */
(function addRunBtn(){const top=document.querySelector('#game .top'),dex=document.getElementById('dexBtn');if(!top||document.getElementById('mapBtn'))return;
  const b=document.createElement('button');b.className='small';b.id='mapBtn';b.dataset.t='地図';top.insertBefore(b,dex||null);try{lbl(b,'地図')}catch(e){b.textContent='地図'}
  b.onclick=()=>{try{SFX.click()}catch(e){}try{if(S&&S.mode){say('塔・日替わりダンジョンには地図がない','#fd8');return}}catch(e){}MAP.pop(typeof DLV==='number'?DLV:HUB.lv(),true)}})();
{const m=document.getElementById('meta');if(m&&META.tab==='home'&&m.style.display!=='none'&&!m.classList.contains('title'))META.r_home()}

const st=document.createElement('style');st.id='mapCSS';st.textContent=`
#mpModal{position:fixed;inset:0;z-index:9650;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);font-family:'Hiragino Kaku Gothic ProN','Yu Gothic',Meiryo,sans-serif;color:#f3e3b0}
#mpModal button{all:unset;cursor:pointer;box-sizing:border-box}
#mpModal .mp-box{position:relative;width:min(94vw,560px);max-height:92vh;display:flex;flex-direction:column;padding:14px 12px 10px;border:2px solid #c9a24a;border-radius:16px;background:linear-gradient(#24183a,#120c1e);box-shadow:0 0 40px rgba(201,162,74,.35);text-align:center}
#mpModal .mp-x{position:absolute;top:4px;right:12px;font-size:24px;color:#bfb3d0}
.mp-t{font-weight:900;font-size:22px}
.mp-head{display:flex;align-items:center;justify-content:center;gap:12px;margin:2px 0}
.mp-head span{display:flex;align-items:baseline;gap:8px}.mp-head em{font-style:normal;font-weight:900;font-size:14px;color:#1a1020;background:#e8c66a;border-radius:8px;padding:0 8px}.mp-head b{font-size:18px;color:#fff}
#mpModal .mp-head button{font-size:26px;color:#ffe08a;padding:0 10px}#mpModal .mp-head button:disabled{opacity:.25;cursor:default}
.mp-sub{font-size:12px;color:#cbb;margin-bottom:6px}
.mp-list{flex:1;min-height:0;overflow-y:auto;padding:4px 2px 4px 16px;position:relative}
.mp-list::before{content:'';position:absolute;left:30px;top:10px;bottom:10px;width:4px;border-radius:2px;background:linear-gradient(#ff5070,#c9a24a 40%,#6a5590)}
.mp-row{position:relative;display:flex;align-items:center;gap:6px;margin:0 0 8px;padding:5px 6px;border-radius:12px;border:1px solid #4a3a66;background:rgba(14,9,24,.85);text-align:left}
.mp-row.clr{opacity:.62}.mp-row.last{border-color:#ff5070;background:linear-gradient(90deg,rgba(90,10,40,.9),rgba(14,9,24,.9))}
.mp-row.here{border-color:#ffe08a;box-shadow:0 0 14px rgba(255,224,138,.6);opacity:1}
.mp-f{position:relative;z-index:1;flex:none;width:34px;height:34px;margin-left:-14px;border-radius:50%;border:2px solid #c9a24a;background:#2a1c42;display:flex;align-items:baseline;justify-content:center;padding-top:5px;box-sizing:border-box}
.mp-f b{font-size:15px;color:#fff}.mp-f small{font-size:9px}
.mp-row.here .mp-f{background:#ffe08a}.mp-row.here .mp-f b,.mp-row.here .mp-f small{color:#1a1020}
.mp-n{display:flex;flex-direction:column;align-items:center;flex:none;min-width:72px;padding:2px;border-radius:8px}
.mp-sp{display:flex}.mp-cv{width:34px;height:34px;object-fit:contain;filter:drop-shadow(0 1px 2px #000)}
.mp-n small,.mp-g small{font-size:10px;color:#cbb;white-space:nowrap}
.mp-ar{color:#c9a24a;font-size:18px;flex:none}
.mp-g{display:flex;align-items:center;gap:4px;flex:1;min-width:0;padding:2px 4px;border-radius:8px}
.mp-g .mp-cv{width:46px;height:46px;flex:none}.mp-g span{display:flex;flex-direction:column;min-width:0}
.mp-g b{font-size:13px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-nn .mp-sp{flex:none}.mp-nn .mp-cv{width:36px!important;height:36px!important}.mp-row.gf{border-color:#c9a24a;background:linear-gradient(90deg,rgba(70,40,10,.9),rgba(14,9,24,.9))}.mp-row.gf.last{border-color:#ff5070;background:linear-gradient(90deg,rgba(90,10,40,.9),rgba(14,9,24,.9))}
.mp-g.boss b{color:#ff8098}
.mp-n.now,.mp-g.now{background:rgba(255,224,138,.18);box-shadow:inset 0 0 0 2px #ffe08a}
.mp-ic{display:flex;flex-direction:column;align-items:center;gap:2px;flex:none;width:26px}
.mp-ic img,.mp-leg img{width:22px;height:22px;object-fit:contain}
.mp-ic i,.mp-leg i{font-style:normal;font-size:11px;font-weight:900;line-height:18px;width:18px;height:18px;border-radius:50%;text-align:center;display:inline-block}
i.sin{background:#7a1030;color:#fff}i.ok{background:#2a8a4a;color:#fff}i.nowi{background:#ffe08a;border-radius:4px}
.mp-leg{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;font-size:11px;margin-top:6px}.mp-leg span{display:flex;align-items:center;gap:3px}
.mp-note{font-size:11px;color:#9a8fb0;margin-top:4px}
`;document.head.appendChild(st);
})();
