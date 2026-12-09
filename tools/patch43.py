# 2026-12-09 equipment (8 slots, N/R/SR/SSR, +0..+10), dungeon drops, battle effects, 5-tab nav, 育成 screen, 強化/合成, ガチャ
import sys
HTML=sys.argv[1];s=open(HTML,encoding='utf-8').read()
def rep(a,b,n=1):
    global s;c=s.count(a);assert c==n,(c,a[:80]);s=s.replace(a,b)
EQ=r"""const EQ={
  SL:[['weapon','武器'],['head','頭'],['body','体'],['hands','手袋'],['feet','靴'],['ring','指輪'],['pet','加護'],['deck','デッキ']],
  RN:['N','R','SR','SSR'],MAXLV:10,
  NM:{weapon:['旅人の短剣','鋼の剣','魔剣ルーンブレイド','聖剣エクスカード'],head:['革の帽子','鉄の兜','星詠みの冠','五界王の冠'],body:['旅人の服','鎖かたびら','月光のローブ','竜鱗の鎧'],hands:['布の手袋','鉄の籠手','魔導の手甲','神速の籠手'],feet:['革のブーツ','鉄の靴','風切りの靴','天翔ける靴'],ring:['銅の指輪','銀の指輪','紅玉の指輪','五界の指輪'],pet:['子ぎつね','白フクロウ','星の子竜','金の不死鳥'],deck:['見習いの札束','銀縁の札束','黄金の札束','五界の札束']},
  sname(s){return(this.SL.find(x=>x[0]===s)||[])[1]||''},
  inv(){try{return JSON.parse(LS.get('k52_inv')||'[]')}catch(e){return[]}},saveInv(v){LS.set('k52_inv',JSON.stringify(v))},
  eqAll(){try{return JSON.parse(LS.get('k52_eq')||'{}')}catch(e){return{}}},eqOf(k){return this.eqAll()[k]||{}},
  item(u){return this.inv().find(x=>x.u===u)},
  owner(u){const a=this.eqAll();for(const k in a)for(const t in a[k])if(a[k][t]===u)return k;return null},free(u){return !this.owner(u)},
  equip(k,s,u){const a=this.eqAll();for(const c in a)for(const t in a[c])if(a[c][t]===u)delete a[c][t];a[k]=a[k]||{};if(u)a[k][s]=u;else delete a[k][s];LS.set('k52_eq',JSON.stringify(a))},
  add(s,r){const v=this.inv(),it={u:Date.now().toString(36)+Math.random().toString(36).slice(2,7),s,r,lv:0};v.push(it);this.saveInv(v);return it},
  name(it){return this.NM[it.s][it.r]+(it.lv?' +'+it.lv:'')},img(it){return 'eq_'+it.s+'_'+it.r},
  st(it){const r=it.r,m=1+.1*(it.lv||0),R=a=>Math.round(a[r]*m),o={};
    switch(it.s){case'weapon':o.atk=R([8,13,20,30]);break;case'hands':o.atk=R([4,7,11,16]);break;
      case'head':o.hp=R([4,7,11,16]);o.def=R([1,1,2,3]);break;case'body':o.hp=R([8,13,20,30]);o.def=R([1,2,3,4]);break;
      case'feet':o.hp=R([3,5,8,12]);o.def=R([0,1,1,2]);break;
      case'ring':o.hp=R([2,3,5,8]);if(r===0)o.bheal=R([4,4,4,4]);if(r===1)o.disc=1;if(r>=2)o.hand=1;if(r===3)o.atk=R([0,0,0,10]);break;
      case'pet':if(r===0)o.pdef=R([3,3,3,3]);if(r===1)o.pdmg=R([4,4,4,4]);if(r===2)o.pheal=R([3,3,3,3]);if(r===3){o.pdmg=R([8,8,8,8]);o.pdef=R([4,4,4,4])}break;
      case'deck':o.jk=[1,1,2,3][r];o.gold=R([0,30,40,60]);break}
    Object.keys(o).forEach(k=>{if(!o[k])delete o[k]});return o},
  LB:{hp:'HP',def:'防御',atk:'攻撃',hand:'手札',disc:'引き直し',bheal:'勝利後の回復',pdmg:'追撃',pdef:'毎ターン防御',pheal:'毎ターン回復',jk:'ジョーカー',gold:'金貨'},
  fmt(o){return Object.entries(o).map(([k,v])=>this.LB[k]+(k==='atk'?' +'+v+'%':' +'+v)).join('　')},
  stats(k){const e=this.eqOf(k),v=this.inv(),t={};Object.values(e).forEach(u=>{const it=v.find(x=>x.u===u);if(it){const o=this.st(it);for(const q in o)t[q]=(t[q]||0)+o[q]}});return t},
  apply(){const t=this.stats(SYSK);S.eq=t;if(t.hp){S.maxhp+=t.hp;S.hp+=t.hp}if(t.gold)S.gold+=t.gold},
  roll(w){const a=w.reduce((x,y)=>x+y,0);let x=Math.random()*a;for(let i=0;i<w.length;i++){x-=w[i];if(x<0)return i}return 0},
  rslot(){return this.SL[Math.random()*this.SL.length|0][0]},
  async dropScreen(f,guard){if(Math.random()>(guard?.7:.25))return;let w=[60-3*f,28+f,10+1.5*f,2+.5*f];if(guard)w=[w[0]*.6,w[1],w[2]*2,w[3]*2];
    const r=this.roll(w),it=this.add(this.rslot(),r);try{SFX.upgrade()}catch(e){}if(r>=2)setTimeout(rareFx,300);
    await story('装備を手に入れた！',`【${this.RN[r]}】${this.name(it)}（${this.sname(it.s)}）\n${this.fmt(this.st(it))}\n\nホームの「育成」で装備できる`,['OK'],{img:this.img(it)})},
  GACHA:{one:150,ten:1500,w:[55,30,12,3]},
  gacha(n){const out=[];for(let i=0;i<n;i++){let r=this.roll(this.GACHA.w);if(n>=10&&i===n-1&&!out.some(x=>x.r>=2)&&r<2)r=2;out.push(this.add(this.rslot(),r))}return out},
  enhance(u,mat){const v=this.inv(),it=v.find(x=>x.u===u),m=v.find(x=>x.u===mat);if(!it||!m||m.u===u||m.s!==it.s||m.r!==it.r||(it.lv||0)>=this.MAXLV||!this.free(mat))return false;it.lv=(it.lv||0)+1;v.splice(v.indexOf(m),1);this.saveInv(v);return true},
  fuse(us){const v=this.inv(),its=us.map(u=>v.find(x=>x.u===u));if(its.length!==3||its.some(x=>!x||!this.free(x.u))||new Set(its.map(x=>x.r)).size!==1||its[0].r>=3)return null;this.saveInv(v.filter(x=>!us.includes(x.u)));return this.add(this.rslot(),its[0].r+1)}
};
const META={"""
rep("const META={",EQ)
# battle hooks
rep("S={floor:0,","S={eq:{},floor:0,")
rep("S.cards=SYS().deck().map(c=>({...c,en:null,at:null,uid:Math.random()}));","S.cards=SYS().deck().map(c=>({...c,en:null,at:null,uid:Math.random()}));EQ.apply();")
rep("  return{d:Math.round(d),notes}}","  const q=S.eq||{};if(q.atk&&d>0){d*=1+q.atk/100;notes.push('装備 +'+q.atk+'%')}if(q.pdmg&&d>0){d+=q.pdmg;notes.push('加護の追撃 +'+q.pdmg)}\n  return{d:Math.round(d),notes}}")
rep("S.jk=0;S.discards=(dl(4)?1:2)+(has('dice')?1:0);","S.jk=(S.eq&&S.eq.jk)||0;S.discards=(dl(4)?1:2)+(has('dice')?1:0)+((S.eq&&S.eq.disc)||0);")
rep("function handSize(){return 8+(has('bag')?1:0)+(sin('gluttony')?3:0)}","function handSize(){return 8+(has('bag')?1:0)+(sin('gluttony')?3:0)+((S.eq&&S.eq.hand)||0)}")
rep("S.block=(has('iron')?5:0)+(sin('sloth')?10:0);","S.block=(has('iron')?5:0)+(sin('sloth')?10:0);{const q=S.eq||{};S.block+=(q.def||0)+(q.pdef||0);if(q.pheal&&S.hp<S.maxhp)heal(q.pheal)}")
rep("const f=S.floor;if(e.guard){S.maxhp+=3;S.hp=Math.min(S.maxhp,S.hp+8)}else if(!dl(3))S.hp=Math.min(S.maxhp,S.hp+6);","const f=S.floor;if(e.guard){S.maxhp+=3;S.hp=Math.min(S.maxhp,S.hp+8)}else if(!dl(3))S.hp=Math.min(S.maxhp,S.hp+6);if(S.eq&&S.eq.bheal)S.hp=Math.min(S.maxhp,S.hp+S.eq.bheal);")
rep("for(let i=0;i<(sin('greed')?2:1);i++)await lootScreen(i,e);","for(let i=0;i<(sin('greed')?2:1);i++)await lootScreen(i,e);await EQ.dropScreen(f,e.guard);")
# nav + pages
rep("[['shop','tab_shop','ショップ'],['home','tab_home','ホーム'],['pay','tab_gem','購入']].map(([k,i,t])=>`<button data-t=\"${k}\"><img src=\"${this.img(i)}\"><span>${t}</span></button>`)",
    "[['shop','tab_shop','ショップ'],['train','tab_train','育成'],['home','tab_home','ホーム'],['gacha','tab_gacha','ガチャ'],['pay','tab_gem','購入']].map(([k,i,t])=>`<button data-t=\"${k}\"><img src=\"${this.img(i)||this.img('tab_home')}\"><span>${t}</span></button>`)")
rep('<div class="m-page" id="m-pay"></div>','<div class="m-page" id="m-pay"></div><div class="m-page" id="m-train"></div><div class="m-page" id="m-gacha"></div>')
rep("const k=t==='title'?'title_bg':t==='world'?'w_'+this.world:'home_bg';","const k=t==='title'?'title_bg':t==='world'?'w_'+this.world:t==='gacha'&&this.img('gacha_bg')?'gacha_bg':'home_bg';")
UI=r"""   eqIc(it){return this.img(EQ.img(it))||this.img('ic_gift')},
   r_train(){const p=document.getElementById('m-train'),ks=Object.keys(CHARS).filter(k=>!this.locked(k));let k=this.trainK||this.homeK||'trump';if(!ks.includes(k))k=ks[0];this.trainK=k;
     const C=CHARS[k],e=EQ.eqOf(k),v=EQ.inv(),t=EQ.stats(k);
     const slot=([s,n])=>{const it=v.find(x=>x.u===e[s]);return `<button class="t-slot${it?' q'+it.r:''}" data-s="${s}">${it?`<img src="${this.eqIc(it)}">${it.lv?`<em>+${it.lv}</em>`:''}`:'<span class="t-plus">＋</span>'}<i>${n}</i></button>`};
     const ex=Object.fromEntries(Object.entries(t).filter(([q])=>!['hp','def','atk'].includes(q)));
     p.innerHTML=`<div class="t-head"><button class="t-arw" data-d="-1"${ks.length<2?' disabled':''}>‹</button><div class="t-nm" style="--c:${C.col}"><b>${C.n}</b><i>${C.t}</i></div><button class="t-arw" data-d="1"${ks.length<2?' disabled':''}>›</button></div>
<div class="t-body"><div class="t-col">${EQ.SL.slice(0,4).map(slot).join('')}</div><div class="t-pic" style="--c:${C.col}"><img src="${this.img(C.img)}"></div><div class="t-col">${EQ.SL.slice(4).map(slot).join('')}</div></div>
<div class="t-stats">${[['hp','HP'],['def','防御'],['atk','攻撃']].map(([q,n])=>`<div><small>${n}</small><b>+${t[q]||0}${q==='atk'?'%':''}</b></div>`).join('')}</div>
<div class="t-sub">${EQ.fmt(ex)||'装備をタップして付けかえ'}</div>
<div class="t-btns"><button class="m-go t-fuse">合成</button><span class="t-cnt">所持 ${v.length}</span></div>`;
     p.querySelectorAll('.t-arw').forEach(b=>b.onclick=()=>{this.sfx();const i=ks.indexOf(k);this.trainK=ks[(i+ +b.dataset.d+ks.length)%ks.length];this.r_train()});
     p.querySelectorAll('.t-slot').forEach(b=>b.onclick=()=>{this.sfx();this.slotPop(k,b.dataset.s)});
     p.querySelector('.t-fuse').onclick=()=>{this.sfx();this.fusePop()}},
   slotPop(k,s){const v=EQ.inv().filter(x=>x.s===s).sort((a,b)=>b.r-a.r||(b.lv||0)-(a.lv||0)),cur=EQ.eqOf(k)[s];
     const row=it=>{const o=EQ.owner(it.u);return `<div class="t-row q${it.r}"><img src="${this.eqIc(it)}"><div class="t-in"><b>${EQ.name(it)}</b><small>${EQ.RN[it.r]}　${EQ.fmt(EQ.st(it))}</small>${o?`<u>${CHARS[o].n}が装備中</u>`:''}</div><div class="t-bs"><button class="m-buy s" data-a="${it.u===cur?'off':'on'}" data-u="${it.u}">${it.u===cur?'外す':'装備'}</button><button class="m-buy s" data-a="up" data-u="${it.u}"${(it.lv||0)>=EQ.MAXLV?' disabled':''}>強化</button></div></div>`};
     this.pop(`<div class="m-t">${EQ.sname(s)}</div>${v.length?`<div class="m-list t-list">${v.map(row).join('')}</div>`:'<div class="m-note2">まだ持っていない。<br>ダンジョンのドロップかガチャで手に入る</div>'}`,
       d=>d.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{this.sfx();const u=b.dataset.u,a=b.dataset.a;d.remove();if(a==='up'){this.upPop(u);return}EQ.equip(k,s,a==='on'?u:null);this.r_train()}))},
   upPop(u){const it=EQ.item(u);if(!it)return;const lv=it.lv||0,mats=EQ.inv().filter(x=>x.u!==u&&x.s===it.s&&x.r===it.r&&EQ.free(x.u)).sort((a,b)=>(a.lv||0)-(b.lv||0)),max=lv>=EQ.MAXLV;
     this.pop(`<div class="m-t">強化</div><div class="t-up q${it.r}"><img src="${this.eqIc(it)}"><b>${EQ.name(it)}</b><small>${EQ.fmt(EQ.st(it))}${max?'':`<br>▼<br><em>${EQ.fmt(EQ.st({...it,lv:lv+1}))}</em>`}</small></div><div class="m-note2">${max?'最大まで強化ずみ':`同じ装備を1つ使って +${lv+1} に（最大 +${EQ.MAXLV}）<br>素材：${mats.length}個`}</div><button class="m-buy" data-a="go"${mats.length&&!max?'':' disabled'}>強化する</button>`,
       d=>{d.querySelector('[data-a=go]').onclick=()=>{if(!mats.length||!EQ.enhance(u,mats[0].u))return;try{SFX.upgrade()}catch(e){}d.remove();this.r_train();this.upPop(u)}})},
   fusePop(){const v=EQ.inv().filter(x=>EQ.free(x.u)&&x.r<3).sort((a,b)=>a.r-b.r||a.s.localeCompare(b.s));let sel=[];
     this.pop(`<div class="m-t">合成</div><div class="m-note2">同じレア度の装備3つで、<br>1つ上のレア度の装備ができる（部位はランダム）</div><div class="t-grid">${v.map(it=>`<button class="t-cell q${it.r}" data-u="${it.u}"><img src="${this.eqIc(it)}"><i>${EQ.RN[it.r]}</i>${it.lv?`<em>+${it.lv}</em>`:''}</button>`).join('')}</div>${v.length?'':'<div class="m-note2">素材になる装備がない（装備中の物は使えない）</div>'}<button class="m-buy" data-a="go" disabled></button>`,
       d=>{const go=d.querySelector('[data-a=go]'),upd=()=>{d.querySelectorAll('.t-cell').forEach(c=>c.classList.toggle('on',sel.includes(c.dataset.u)));go.disabled=sel.length!==3;go.textContent=sel.length===3?'合成する':`3つえらんでね（${sel.length}/3）`};
         d.querySelectorAll('.t-cell').forEach(c=>c.onclick=()=>{this.sfx();const u=c.dataset.u,r=EQ.item(u).r;if(sel.includes(u))sel=sel.filter(x=>x!==u);else{if(sel.length&&EQ.item(sel[0]).r!==r)sel=[];if(sel.length<3)sel.push(u)}upd()});
         go.onclick=()=>{const it=EQ.fuse(sel);if(!it)return;d.remove();this.r_train();this.getPop([it],'合成成功！')};upd()})},
   getPop(its,title){try{SFX.upgrade()}catch(e){}
     this.pop(`<div class="m-t">${title}</div><div class="g-res${its.length>1?' many':''}">${its.map((it,i)=>`<div class="g-card q${it.r}" style="animation-delay:${i*.12}s"><img src="${this.eqIc(it)}"><i>${EQ.RN[it.r]}</i><b>${EQ.NM[it.s][it.r]}</b></div>`).join('')}</div>${its.length===1?`<div class="m-note2">${EQ.sname(its[0].s)}　${EQ.fmt(EQ.st(its[0]))}</div>`:''}`)},
   r_gacha(){const p=document.getElementById('m-gacha'),G=EQ.GACHA,cr=this.cr();
     p.innerHTML=`<div class="g-ban"><img src="${this.img('gacha_banner')||this.img('ev_banner')}"><div class="g-tt"><b>五界の装備召喚</b><small>武器・防具・加護・デッキ</small></div></div>
<div class="g-rate">${EQ.RN.map((n,i)=>`<span class="q${i}">${n} ${G.w[i]}%</span>`).join('')}</div>
<div class="g-btns"><button class="m-buy g-b" data-n="1"${cr<G.one?' disabled':''}><small>1回</small><span><img src="${this.img('cr_1')}">${G.one}</span></button><button class="m-buy g-b ten" data-n="10"${cr<G.ten?' disabled':''}><small>10連・SR以上1つ確定</small><span><img src="${this.img('cr_1')}">${G.ten.toLocaleString()}</span></button></div>
<div class="m-note2">手に入れた装備は「育成」で付けられる</div>`;
     p.querySelectorAll('.g-b').forEach(b=>b.onclick=()=>{const n=+b.dataset.n,c=n>1?G.ten:G.one;if(this.cr()<c)return;this.sfx();this.addCr(-c);const its=EQ.gacha(n);this.r_gacha();this.gachaFx(its)})},
   gachaFx(its){const best=Math.max(...its.map(x=>x.r)),d=document.createElement('div');d.className='g-fx q'+best;d.innerHTML=`<img src="${this.img('gacha_orb')||this.img('cr_3')}">`;this.el().appendChild(d);try{SFX.combo(best*2+3)}catch(e){}
     setTimeout(()=>{d.remove();this.getPop(its,its.length>1?'10連 召喚結果':'召喚結果')},1500)},
   today(){const t=new Date();"""
rep("  today(){const t=new Date();",UI)
CSS=r"""<style id="trainCSS">
/* 育成 / ガチャ (phone first) */
#meta .q0{--rc:#c8ccd4}#meta .q1{--rc:#4cc8ff}#meta .q2{--rc:#c27bff}#meta .q3{--rc:#ffc840}
#meta #m-train.on,#meta #m-gacha.on{justify-content:flex-start;padding:6px 8px 0;box-sizing:border-box}
.t-head{display:flex;align-items:center;justify-content:center;gap:12px;width:100%}
.t-nm{text-align:center;min-width:150px}.t-nm b{display:block;font-size:26px;font-weight:900;color:var(--c);text-shadow:0 2px 0 #000,0 0 10px #000;letter-spacing:.1em;line-height:1.2}
.t-nm i{font-style:normal;font-size:12px;padding:1px 10px;border-radius:10px;border:1px solid var(--c);background:rgba(10,6,18,.8);color:#fff}
#meta .t-arw{width:40px;height:52px;padding:0!important;border:1px solid rgba(255,215,122,.5)!important;border-radius:10px!important;background:rgba(10,6,18,.55)!important;color:#ffd77a!important;font-size:32px!important;line-height:1!important;box-shadow:none!important}
#meta .t-arw:disabled{opacity:.25}
.t-body{display:flex;width:100%;max-width:520px;height:min(400px,calc(100% - 230px));min-height:300px;margin-top:6px}
.t-col{display:flex;flex-direction:column;justify-content:space-around;width:76px;flex:none;z-index:1}
.t-pic{flex:1;position:relative;min-width:0}
.t-pic::after{content:'';position:absolute;bottom:-6px;left:20%;right:20%;height:24px;border-radius:50%;background:radial-gradient(var(--c),transparent 70%);opacity:.8;z-index:-1}
.t-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;filter:drop-shadow(0 0 14px var(--c)) drop-shadow(0 6px 10px #000);animation:mBreath 3.2s ease-in-out infinite}
#meta .t-slot{position:relative;display:flex!important;align-items:center;justify-content:center;width:64px;height:64px;margin:0 auto 14px;padding:0!important;border-radius:12px!important;border:2px solid #6a5a7a!important;background:rgba(10,6,18,.78)!important;box-shadow:inset 0 0 12px rgba(0,0,0,.8)!important;cursor:pointer}
#meta .t-slot[class*=" q"]{border-color:var(--rc)!important;box-shadow:inset 0 0 12px rgba(0,0,0,.6),0 0 10px var(--rc)!important}
#meta .t-slot.q3{animation:tShine 2.4s ease-in-out infinite}@keyframes tShine{50%{box-shadow:inset 0 0 12px rgba(0,0,0,.6),0 0 22px var(--rc)}}
.t-slot img{width:100%;height:100%;object-fit:contain;border-radius:10px}
.t-slot i{position:absolute;left:50%;bottom:-17px;translate:-50% 0;font-style:normal;font-size:11px;color:#f3e3b0;white-space:nowrap;text-shadow:0 1px 2px #000,0 0 4px #000}
.t-slot em,.t-cell em{position:absolute;right:3px;bottom:1px;font-style:normal;font-size:12px;font-weight:900;color:#fff;text-shadow:0 0 3px #000,0 1px 0 #000}
.t-plus{font-size:26px;color:rgba(255,215,122,.45)}
.t-stats{display:flex;gap:8px;margin-top:10px}.t-stats div{min-width:86px;padding:3px 10px;border-radius:10px;background:rgba(10,6,18,.78);border:1px solid rgba(201,162,74,.6);text-align:center}
.t-stats small{display:block;font-size:11px;color:#c9b27a}.t-stats b{font-size:20px;color:#fff}
.t-sub{font-size:12px;color:#ffe08a;margin-top:4px;min-height:16px;text-align:center;text-shadow:0 1px 2px #000;max-width:94%}
.t-btns{display:flex;align-items:center;gap:14px;margin-top:8px}#meta .t-fuse{padding:10px 44px!important;font-size:18px!important}.t-cnt{font-size:12px;color:#c9b27a;text-shadow:0 1px 2px #000}
.t-list{max-height:56vh;overflow-y:auto;padding:2px}
.t-row{display:flex;align-items:center;gap:8px;padding:6px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid var(--rc);text-align:left}
.t-row img{width:52px;height:52px;object-fit:contain;flex:none}.t-in{flex:1;min-width:0}.t-in b{display:block;color:var(--rc);font-size:14px}.t-in small{display:block;font-size:11px;color:#ddd}.t-in u{text-decoration:none;font-size:10px;color:#8cf}
.t-bs{display:flex;flex-direction:column;gap:4px}
.t-up{display:flex;flex-direction:column;align-items:center;gap:2px;margin:4px 0}.t-up img{width:110px;height:110px;object-fit:contain;filter:drop-shadow(0 0 12px var(--rc))}.t-up b{color:var(--rc);font-size:17px}.t-up small{font-size:12px;color:#ddd;line-height:1.5}.t-up em{font-style:normal;color:#8f8}
.t-grid{display:grid;grid-template-columns:repeat(4,60px);gap:8px;justify-content:center;max-height:42vh;overflow-y:auto;padding:4px;margin:8px 0}
#meta .t-cell{position:relative;width:60px;height:60px;padding:0!important;border:2px solid var(--rc)!important;border-radius:10px!important;background:rgba(10,6,18,.78)!important;transition:.15s}
.t-cell img{width:100%;height:100%;object-fit:contain}.t-cell i{position:absolute;left:3px;top:1px;font-style:normal;font-size:10px;font-weight:900;color:var(--rc);text-shadow:0 1px 2px #000}
#meta .t-cell.on{box-shadow:0 0 0 3px #fff,0 0 14px var(--rc)!important;transform:scale(.92)}
.g-ban{position:relative;width:100%;max-width:440px;border-radius:14px;overflow:hidden;border:2px solid #c9a24a;box-shadow:0 0 24px rgba(0,0,0,.8);flex:none}
.g-ban img{display:block;width:100%;height:min(420px,calc(100vh - 380px));min-height:220px;object-fit:cover}
.g-tt{position:absolute;left:0;right:0;bottom:0;padding:18px 10px 8px;background:linear-gradient(transparent,rgba(10,6,18,.92));text-align:center}.g-tt b{display:block;font-size:24px;font-weight:900;color:#ffe08a;text-shadow:0 2px 0 #000;letter-spacing:.08em}.g-tt small{font-size:12px;color:#fff}
.g-rate{display:flex;gap:12px;margin:8px 0 6px;font-size:12px;text-shadow:0 1px 2px #000}.g-rate span{color:var(--rc);font-weight:900}
.g-btns{display:flex;gap:10px}#meta .g-b{display:flex!important;flex-direction:column;align-items:center;gap:0;padding:6px 18px!important;font-size:19px!important;border-radius:16px!important;letter-spacing:0;animation:none!important}
.g-b small{font-size:10px;font-weight:700}.g-b span{display:flex;align-items:center;gap:4px}.g-b img{height:22px}
#meta .g-b.ten{background:linear-gradient(#ffb0d0,#c0306a)!important;color:#fff!important;box-shadow:0 4px 0 #6a1035,0 0 24px rgba(255,120,180,.5)!important}
.g-fx{position:absolute;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.86);animation:mIn .2s}
.g-fx::before{content:'';position:absolute;width:520px;height:520px;border-radius:50%;background:radial-gradient(var(--rc),transparent 65%);opacity:0;animation:gBoom 1.5s ease-in forwards}
.g-fx img{position:relative;width:170px;height:170px;object-fit:contain;animation:gOrb 1.5s ease-in forwards;filter:drop-shadow(0 0 20px var(--rc))}
@keyframes gOrb{0%{transform:scale(.4) rotate(0)}60%{transform:scale(1.1) rotate(540deg)}80%{transform:scale(.9) rotate(700deg)}100%{transform:scale(2.4) rotate(760deg);opacity:0}}
@keyframes gBoom{60%{opacity:.3;transform:scale(.6)}100%{opacity:1;transform:scale(1.6)}}
.g-res{margin:6px 0}.g-res.many{display:grid;grid-template-columns:repeat(5,54px);gap:6px;justify-content:center}
.g-card{position:relative;border:2px solid var(--rc);border-radius:10px;background:rgba(10,6,18,.8);padding:2px;animation:gIn .45s both}
.g-card img{display:block;width:100%;aspect-ratio:1;object-fit:contain}.g-card i{position:absolute;left:3px;top:1px;font-style:normal;font-size:10px;font-weight:900;color:var(--rc);text-shadow:0 1px 2px #000}
.g-card b{display:block;font-size:9px;color:#fff;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.g-res:not(.many) .g-card{width:150px;margin:6px auto}.g-res:not(.many) .g-card b{font-size:14px;padding:2px 0}.g-res:not(.many) .g-card i{font-size:14px}
.g-card.q2{box-shadow:0 0 10px var(--rc)}.g-card.q3{box-shadow:0 0 18px var(--rc);animation:gIn .45s both,tShine 2s ease-in-out infinite .5s}
@keyframes gIn{from{opacity:0;transform:scale(.3) rotateY(90deg)}}
</style>
</body>"""
rep("</body>",CSS)
open(HTML,'w',encoding='utf-8').write(s);print('ok')
