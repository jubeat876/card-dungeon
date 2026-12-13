/* meta/app.js ― スマホのアプリとして入れる・自動で新しい版にする（2026-12-13 オーナー「携帯で開く。ダウンロードできるようにして。更新したら自動でこっちも更新」）
   ・GitHub Pages（https）で開いたときだけ動く（パソコンのテスト用のサーバーでは何もしない）
   ・sw.js を入れる：いつも新しいほうを先にとりに行く → GitHub に上げたら、次に開いたときに新しい版
   ・タイトル画面の右上に「アプリとして入れる」ボタン（Chrome が入れられると言ったときだけ出る）。押すと Chrome の「インストール」が出る
   ・アプリを開いたまま新しい版が上がったら、画面の上に「新しい版があります（タップで更新）」を出す（戦闘中でも勝手には読みなおさない） */
(function(){
'use strict';
if(location.protocol!=='https:')return;
if('serviceWorker' in navigator)addEventListener('load',()=>{navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{})});

const IMG=k=>{try{return window.META&&META.img(k)}catch(e){return ''}};
const st=document.createElement('style');
st.textContent=`
#appInst{position:fixed;right:10px;top:calc(10px + env(safe-area-inset-top,0px));z-index:9600;display:none;padding:8px 18px 9px;font-size:14px;color:#fff;cursor:pointer;
  border:0;background:none;border-style:solid;border-color:transparent;border-width:0 18px;
  text-shadow:-1px -1px 0 #4a1800,1px -1px 0 #4a1800,-1px 1px 0 #4a1800,1px 1px 0 #4a1800,0 2px 2px #000}
#appInst.on{display:block}
#appUpd{position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top,0px));translate:-50% 0;z-index:9700;padding:9px 20px;border-radius:12px;font-size:14px;color:#fff3d0;
  background:rgba(18,8,30,.94);border:1px solid #c9a24a;box-shadow:0 4px 18px rgba(0,0,0,.6);cursor:pointer;white-space:nowrap}
`;
document.head.appendChild(st);

/* インストールのボタン */
let ev=null;
const btn=document.createElement('button');btn.id='appInst';btn.textContent='アプリとして入れる';
btn.addEventListener('click',async e=>{e.stopPropagation();e.preventDefault();if(!ev)return;ev.prompt();try{await ev.userChoice}catch(_){}ev=null;btn.classList.remove('on')},true);
['pointerdown','touchstart','mousedown'].forEach(t=>btn.addEventListener(t,e=>e.stopPropagation(),true));
const skin=()=>{const g=IMG('bt_gold');if(g&&!btn.dataset.s){btn.dataset.s=1;btn.style.borderImage=`url(${g}) 0 30% fill / 0 18px stretch`}};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;if(!btn.isConnected)document.body.appendChild(btn)});
addEventListener('appinstalled',()=>{ev=null;btn.classList.remove('on')});
setInterval(()=>{if(!ev)return;skin();const m=document.getElementById('meta');const title=!!m&&m.classList.contains('title')&&m.style.display!=='none';btn.classList.toggle('on',title)},700);

/* 開いたままのときの更新の知らせ */
let base=null,last=0;
const sig=async()=>{try{const r=await fetch('card-dungeon.html',{method:'HEAD',cache:'no-store'});return r.headers.get('etag')||r.headers.get('last-modified')}catch(e){return null}};
const check=async()=>{if(document.getElementById('appUpd'))return;last=Date.now();const s=await sig();if(!s)return;if(base===null){base=s;return}
  if(s!==base){const d=document.createElement('div');d.id='appUpd';d.textContent='新しい版があります（タップで更新）';d.onclick=()=>location.reload();document.body.appendChild(d)}};
addEventListener('load',()=>setTimeout(check,3000));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-last>3*60e3)check()});
setInterval(()=>{if(document.visibilityState==='visible')check()},10*60e3);
})();
