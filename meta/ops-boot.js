/* meta/ops-boot.js ― 五界の札使い 2026-12-12「運営と安全（サーバーなしでできること）」その1：起動のいちばん最初
   ・エラーログ：window の error・unhandledrejection と、セーブの読みこみ失敗を k52err に残す（全サーバー共通・最新50件）
   ・ゲームのバージョン GAME_VER。サーバーごとの k52_ver とちがったら（アップデートのあと はじめて開いたとき）、
     そのサーバーのセーブ（k52_ のキー全部）を k52_bak にコピーしてから（最新3つまで）、新しいバージョンを書く
   ・セーブの形のバージョン SAVE_FMT（k52_fmt）。形を変えるときは、下の MIG に関数を1つ足して SAVE_FMT を1つ上げる
   ・こわれたセーブ（JSON が読めない・形がちがう・数字でない）は、ゲームが読む前に消して初期値にもどす。
     エラーログに残し、元の文字は k52_bad に取っておく
   読み込み：card-dungeon.html の本体スクリプトより前。本体の LS（セーブの入口）ができた直後に、本体から OPSBOOT(LS) が呼ばれる。
   セーブは LS.get / LS.set だけで読み書きする（サーバーの前つけ s2: などは LS がやる）。ここで LS に keys(n)・del(k) を足す。
   テスト用：URL に ?testsrv=90〜99 があると、そのサーバー番号のセーブだけを使う（持ち主のセーブにさわらない。tests/auto-test.html が使う） */
(function(){
'use strict';
const VER='2026.12.12';/* ゲームのバージョン：アップデートのたびに変える（変えると、次に開いたとき自動バックアップ） */
const FMT=1;/* セーブの形のバージョン */
const ERRK='k52err',ERRMAX=50;/* エラーログ（k52_ で始まらないので全サーバー共通） */
const BAKK='k52_bak',BAKMAX=3;/* バックアップ（サーバーごと。このキー自体はバックアップしない） */
const BADK='k52_bad';/* こわれていた値の控え */
window.GAME_VER=VER;window.SAVE_FMT=FMT;
let LS=null;const pend=[];

/* =================================================================== エラーログ */
const clip=(s,n)=>String(s==null?'':s).slice(0,n);
function logRead(){if(!LS)return pend.slice();try{const a=JSON.parse(LS.get(ERRK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function logWrite(e){if(!LS){pend.push(e);if(pend.length>ERRMAX)pend.shift();return}
  const a=logRead(),l=a[a.length-1];
  if(l&&l.msg===e.msg&&l.at===e.at&&l.type===e.type){l.n=(+l.n||1)+1;l.t=e.t}else a.push(e);/* 同じエラーが続いたら回数だけ増やす */
  while(a.length>ERRMAX)a.shift();try{LS.set(ERRK,JSON.stringify(a))}catch(x){}}
function log(type,msg,at){try{logWrite({t:Date.now(),type:clip(type,12),msg:clip(msg,300),at:clip(at,160),srv:LS?LS.srv:0,v:VER})}catch(x){}}
const stk=x=>{try{const s=x&&x.stack;if(!s)return '';const L=String(s).split('\n').map(t=>t.trim()).filter(t=>/^at |@/.test(t));
  return L.length?' '+L[0].replace(/^at /,'').replace(/[a-z]+:\/\/[^\s)]*\//gi,'').slice(0,110):''}catch(e){return ''}};
addEventListener('error',e=>{if(!e||!(e.message||e.error))return;const m=e.message||String(e.error);if(/ResizeObserver loop/.test(m))return;
  const f=String(e.filename||'').split(/[\\/]/).pop().split('?')[0];log('error',m,`${f||'?'}:${e.lineno||0}:${e.colno||0}`+stk(e.error))});
addEventListener('unhandledrejection',e=>{const r=e&&e.reason;log('promise',r&&(r.message||String(r))||'unhandled rejection',(stk(r)||'(promise)').trim())});

/* =================================================================== サーバーのキー */
function keysOf(n){const out=[];try{const p=LS.pre(n);for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||'';
  if(p?k.indexOf(p+'k52_')===0:(k.indexOf('k52_')===0&&!LS.GL.test(k)))out.push(k.slice(p.length))}}catch(e){}return out}

/* =================================================================== バックアップ */
function bakAll(){try{const a=JSON.parse(LS.get(BAKK)||'[]');return Array.isArray(a)?a.filter(b=>b&&b.keys&&typeof b.keys==='object'):[]}catch(e){log('save','バックアップが読めなかった',BAKK);return[]}}
function backup(why,from){const keys={};let n=0;
  keysOf(LS.srv).forEach(k=>{if(k===BAKK)return;const v=LS.get(k);if(v!=null){keys[k]=v;n++}});if(!n)return null;
  const b={t:Date.now(),why:clip(why,20),from:clip(from,20),to:VER,srv:LS.srv,n,keys},a=bakAll();a.push(b);while(a.length>BAKMAX)a.shift();
  for(;;){const s=JSON.stringify(a);LS.set(BAKK,s);if(LS.get(BAKK)===s)return b;/* 入らなかったら、古いものから消してもう一度 */
    if(a.length<=1){log('save','バックアップを保存できなかった（保存の容量がいっぱい？）',BAKK);return null}a.shift()}}
/* i 番目のバックアップにもどす（いまのデータは「もどす前」として先にバックアップ）。もどしたあとは、ページを読みなおす */
function restore(i){const a=bakAll(),b=a[i];if(!b)return false;backup('もどす前',LS.get('k52_ver')||'');
  const keep=k=>k===BAKK||k==='k52_ver';
  keysOf(LS.srv).forEach(k=>{if(!keep(k)&&!Object.prototype.hasOwnProperty.call(b.keys,k))LS.del(k)});
  for(const k in b.keys){if(!keep(k)&&typeof b.keys[k]==='string')LS.set(k,b.keys[k])}
  LS.set('k52_ver',VER);return true}

/* =================================================================== セーブの形の確認（こわれていたら消して初期値に） */
const SHAPE={};
['k52_enh','k52_item','k52_chars','k52_seen','k52_inv','k52_chap','k52_fundgot'].forEach(k=>SHAPE[k]='a');
['k52_eq','k52_q','k52_st','k52_login','k52_ev','k52_mat','k52_train','k52_arti','k52_bestlv','k52_tower','k52_dgn','k52_gacha','k52_shopd','k52_preset','k52_arena','k52_g2','k52_ci','k52_rk','k52_rkx','k52_chdg','k52_gift','k52_ophold','k52_pass'].forEach(k=>SHAPE[k]='o');
['k52_cr','k52_gold','k52_glory','k52_best','k52_dlv','k52_hublv','k52_idle','k52_b_hp','k52_b_gold','k52_fmt'].forEach(k=>SHAPE[k]='n');
function bad(k,raw,why){log('save',`セーブ「${k}」が${why}ので、初期値にもどした`,k);
  try{let o={};try{o=JSON.parse(LS.get(BADK)||'{}')||{}}catch(e){o={}}if(typeof o!=='object'||Array.isArray(o))o={};o[k]={t:Date.now(),raw:clip(raw,20000)};LS.set(BADK,JSON.stringify(o))}catch(e){}
  LS.del(k)}
function checkSaves(){let n=0;keysOf(LS.srv).forEach(k=>{if(k===BAKK||k===BADK)return;const raw=LS.get(k);if(raw==null)return;const s=SHAPE[k],t=raw.trim();
  if(s==='n'){if(t===''||!isFinite(+t)){bad(k,raw,'数字でなかった');n++}return}
  if(!s&&t[0]!=='{'&&t[0]!=='[')return;/* ふつうの文字のキーはそのまま */
  let v;try{v=JSON.parse(raw)}catch(e){bad(k,raw,'読めなかった');n++;return}
  if(s==='a'&&!Array.isArray(v)){bad(k,raw,'形がちがった（リストでない）');n++}
  else if(s==='o'&&(!v||typeof v!=='object'||Array.isArray(v))){bad(k,raw,'形がちがった');n++}});return n}

/* =================================================================== セーブの形の変更（将来ここに足す）
   MIG[i]：形 i → i+1 にする関数。LS で読み書きする。例：MIG[1]=LS=>{ const o=JSON.parse(LS.get('k52_xx')||'{}'); …; LS.set('k52_xx',JSON.stringify(o)) }
   足したら上の FMT を1つ上げる */
const MIG=[
  /* 0 → 1：形のバージョンを記録しはじめた（中身は変えない） */
  ()=>{}
];
function migrate(){let f=Math.floor(+LS.get('k52_fmt')||0);if(f>FMT){log('save',`セーブの形が新しすぎる（${f}）。このバージョンは ${FMT}`,'k52_fmt');return}
  while(f<FMT){try{MIG[f](LS)}catch(e){log('save',`セーブの形の変更 ${f}→${f+1} に失敗：${e&&e.message}`,'migrate');return}f++;LS.set('k52_fmt',String(f))}}

/* =================================================================== 起動（本体の LS ができた直後に1回） */
function boot(){const cur=LS.get('k52_ver');
  if(cur!==VER)backup('アップデート前',cur||'記録なし');/* 1. まず、いまのセーブをそのままコピー */
  checkSaves();/* 2. こわれた値を初期値に */
  migrate();/* 3. 形を新しく */
  if(cur!==VER)LS.set('k52_ver',VER)}/* 4. 新しいバージョンを記録 */
window.OPSBOOT=function(L){if(LS||!L)return;LS=L;
  if(!L.del)L.del=function(k){try{localStorage.removeItem(this.key(k))}catch(e){}};
  if(!L.keys)L.keys=function(n){return keysOf(n||this.srv)};
  try{const m=/[?&]testsrv=(\d+)/.exec(location.search),n=m&&+m[1];if(n>=90&&n<=99){L.srv=n;L.test=n}}catch(e){}
  /* 2026-12-13 オーナーのテスト用：?owner=1 は JP88（ふつうのセーブとは別。meta/owner.js が全部解禁・クリスタル 99,999） */
  try{if(/[?&]owner=1(&|$)/.test(location.search)&&!L.test){L.srv=88;L.owner=1}}catch(e){}
  const p=pend.splice(0);p.forEach(e=>{e.srv=L.srv;logWrite(e)});
  try{boot()}catch(e){log('boot',e&&e.message,'OPSBOOT'+stk(e))}};
Object.assign(window.OPSBOOT,{VER,FMT,ERRK,BAKK,BAKMAX,log,logRead,clearLog(){if(LS)LS.set(ERRK,'[]')},bakAll,backup,restore,checkSaves,migrate,boot,keysOf});
})();
