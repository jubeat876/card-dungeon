/* meta/chdg.js ― 五界の札使い 2026-12-12「キャラ専用ダンジョン」
   ・5人のキャラそれぞれに「専用ダンジョン」。その世界のボス5体（①→⑤の順に1体ずつ）を、そのキャラだけで倒す
   ・入口：下のタブ「ダンジョン」の「専用ダンジョン」。まだ解放していないキャラは鎖（挑戦できない）
   ・ボスの強さ：①〜⑤＝ふつうのダンジョン Lv15・30・45・60・75 の「15階のボス」と同じ式（lvHP・lvATK とボスの倍率）。
     ただし道化師の塔と同じく「最初の札だけ」で戦うので、階のぶんの強さ（HP 1.45^階・攻撃 6+3.2×階）はのぞく。推奨戦力は HUB.rec(Lv)
   ・報酬：はじめて倒すと豪華な初回報酬（⑤は称号つき）。倒したボスにまた勝つと小さな報酬（キャラごとに1日3回まで。負けは数えない）。
     ミッション（1回だけ）でさらに報酬。称号はランキングで名前の横に出る
   ・絵：ChatGPT の絵がそろうまでは、似た既存の敵（階層の主・ボス）の絵で代用。
     __AIIMG["127"〜"151"] と __DOTPX.m["ボスの名前"] が入ると、自動で本物の絵になる（コードで絵は描かない）
     → card-dungeon.html の AIKEY・dotSheet に小さなつなぎ（e.aiKey・e.dotName）
   ・図鑑の達成率・真エンドの条件には入れない（図鑑では別の見出しで出す）
   ・名前・報酬・強さは、このファイルの上の表（WORLD・TIER・MS）だけで変えられる
   meta/rank.js のあとに読み込む。 */
(function(){
'use strict';
if(typeof META==='undefined'||!window.HUB||typeof LS==='undefined'||typeof makeEnemy!=='function'||typeof GROSTER==='undefined'||typeof CHARS==='undefined')return;
const J=(k,d)=>{try{const v=JSON.parse(LS.get(k));return v==null?d:v}catch(e){return d}};
const SV=(k,v)=>LS.set(k,JSON.stringify(v));
const N=n=>NUM(n);/* 2026-12-13：万・億で（card-dungeon.html の NUM） */
const IMG=k=>META.img(k);
const PIC=(...ks)=>{for(const k of ks){const s=k&&IMG(k);if(s)return s}return ''};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const MK=['①','②','③','④','⑤'];

/* =================================================================== 表 1：世界とボス（名前はここだけ）
   k：キャラ（CHARS のキー）　th：テーマ　dn：ダンジョンの名前　tl：⑤をはじめて倒すともらえる称号
   ボス：id（セーブ用。変えない）／ai：イラストの番号（__AIIMG）／n：名前（ドット絵 __DOTPX.m のキーも同じ名前）
     el：属性／alt：絵がないあいだの代わり（既存の階層の主・ボスの名前）
     mo 待機（float ふわふわ・breathe 呼吸・wobble ぷるぷる・skitter ちょこちょこ・sway ゆらゆら）
     at 攻撃（hop 跳ねる・lunge 突進・stomp 踏みつけ・slash 斬る・shoot 撃つ・breath 吐く・cast 詠唱・beam 光線）
     de 倒れ方（explode 爆発・melt とける・crumble くずれる・fade 消える・dissolve 散る）
     sk：技（記号は docs/敵とアイテムの案.md 2-3）　tx：図鑑の紹介文
   名前を変えたら、fx/output/gpt2/enemy-append.ps1 をもう一度流す（ドット絵のキーをこの表の名前で入れる） */
const ALLTL='五界の王者';/* 5人ぜんいんの⑤を倒すミッションの称号 */
const WORLD=[
 {k:'trump',th:'トランプ',dn:'王宮カジノ',tl:'王宮の切り札',bs:[
  {id:'t1',ai:'127',n:'ツミチップ王',el:'fire',alt:'オメガコア',mo:'wobble',at:'hop',de:'crumble',sk:'チップ投げ:M,積み増し:G,オールイン:H',tx:'カジノの床に落ちたチップが、勝負の熱で目をさました。負けるほど高く積み上がり、てっぺんの王冠がいばっている。'},
  {id:'t2',ai:'128',n:'スートバット',el:'wind',alt:'ベルゼブブ',mo:'float',at:'lunge',de:'dissolve',sk:'札の羽ばたき:M,急降下:P,目くらましの札:X',tx:'宝石の体に、トランプのつばさ。暗い天井から急降下して、札で目をくらませる。'},
  {id:'t3',ai:'129',n:'ビックリジャック',el:'dark',alt:'ジョーカー',mo:'sway',at:'lunge',de:'explode',sk:'びっくり箱:H,バネ頭突き:A,道化の呪い:C',tx:'ふたを開けた者に、バネの首で頭突きをする箱。中の人形は、ジャックの札の顔をしている。'},
  {id:'t4',ai:'130',n:'デッキナイト',el:'light',alt:'ボーンキング',mo:'breathe',at:'slash',de:'crumble',sk:'五十二の剣:M,札の盾:G,ロイヤルランス:P',tx:'五十二枚の札が、王を守るためにひとりの騎士になった。札の一枚一枚が、刃にも盾にもなる。'},
  {id:'t5',ai:'131',n:'グランドディーラー',el:'thunder',alt:'ダークキング',mo:'float',at:'shoot',de:'explode',sk:'シャッフル:Y,配り直し:Z,雷のディール:S,ハウスの勝ち:H',tx:'迷宮のカジノを仕切る支配人。配る札はいつも、自分が勝つようにできている。'}]},
 {k:'mahjong',th:'麻雀',dn:'白檀楼の卓',tl:'役満の主',bs:[
  {id:'m1',ai:'132',n:'イーピンコロ',el:'light',alt:'ジャイアントコア',mo:'wobble',at:'hop',de:'crumble',sk:'ころがり:A,一筒の光:S,牌の目つぶし:X',tx:'卓から転がり落ちた一筒の牌。大きな一つ目で、迷宮の流れをじっと読んでいる。'},
  {id:'m2',ai:'133',n:'サイコロ獅子',el:'fire',alt:'ベヒーモス',mo:'breathe',at:'lunge',de:'dissolve',sk:'サイコロ振り:M,獅子の炎:S,魔除けの構え:G',tx:'白檀楼の門を守っていた獅子。サイコロの目が大きいほど、はげしく暴れる。'},
  {id:'m3',ai:'134',n:'ソーズヘビ',el:'poison',alt:'オロチ',mo:'sway',at:'lunge',de:'crumble',sk:'竹の締めつけ:X,青竹の毒牙:S,横どりのチー:Y',tx:'索子の牌がつながって生まれた竹のヘビ。相手の手札を横からかすめ取るのが得意。'},
  {id:'m4',ai:'135',n:'チュンキョンシー',el:'dark',alt:'エンマ',mo:'wobble',at:'hop',de:'fade',sk:'跳び蹴り:P,中のお札:C,精気吸い:D',tx:'額に「中」の牌を貼られた、跳ねる死者。牌がはがれると、ぴたりと動かなくなるらしい。'},
  {id:'m5',ai:'136',n:'大三元龍',el:'thunder',alt:'バハムート',mo:'float',at:'breath',de:'explode',sk:'白雷:S,發の嵐:M,中の業火:H,役満の咆哮:B',tx:'白・發・中、三つの龍がひとつになった役満の化身。三つの首がそろって吠えると、卓がまるごと吹き飛ぶ。'}]},
 {k:'tarot',th:'タロット',dn:'運命の回廊',tl:'運命を読む者',bs:[
  {id:'r1',ai:'137',n:'チャリスライム',el:'ice',alt:'スライムクイーン',mo:'wobble',at:'hop',de:'melt',sk:'聖杯の水:S,ぷるぷる体当たり:A,満ちる杯:R',tx:'聖杯にすみついたスライム。杯の水があふれると、なぜか元気になる。'},
  {id:'r2',ai:'138',n:'ソードオウル',el:'wind',alt:'バンシー',mo:'float',at:'lunge',de:'dissolve',sk:'剣羽の雨:M,夜の眼:X,風切り:P',tx:'星詠みの塔の夜番。剣の羽を一枚ずつ飛ばして、迷いこんだ者を追い返す。'},
  {id:'r3',ai:'139',n:'ワンドリング',el:'fire',alt:'イフリート',mo:'sway',at:'cast',de:'dissolve',sk:'杖の火花:S,芽吹き:R,杖たたき:A',tx:'持ち主の魔女に置いていかれた杖。さみしくて、近づく者に火花を飛ばす。'},
  {id:'r4',ai:'140',n:'アルカナタワー',el:'thunder',alt:'タイタン',mo:'breathe',at:'stomp',de:'crumble',sk:'落雷:H,崩落:M,塔の守り:G',tx:'大アルカナ「塔」から抜け出した石の塔。雷に打たれるたびに、崩れながら強くなる。'},
  {id:'r5',ai:'141',n:'フォルトゥナ',el:'light',alt:'セラフィム',mo:'float',at:'beam',de:'fade',sk:'運命の輪:Y,逆位置の宣告:C,女神の裁き:H,めぐる光:R',tx:'運命の輪をまわす目かくしの女神。輪が止まった目が、その者の運命になる。'}]},
 {k:'colors',th:'カラーズ',dn:'らくがき路地',tl:'色彩の覇者',bs:[
  {id:'c1',ai:'142',n:'アオインク',el:'ice',alt:'ウンディーネ',mo:'wobble',at:'hop',de:'melt',sk:'インクしぶき:S,にじみ:Y,しずく体当たり:A',tx:'ペンからこぼれた青インク。さわると手札がにじんで、よく見えなくなる。'},
  {id:'c2',ai:'143',n:'クレヨンムシ',el:'thunder',alt:'ヘラクレス',mo:'skitter',at:'lunge',de:'crumble',sk:'黄色の稲妻線:S,ぐるぐる描き:M,らくがき:Z',tx:'クロマシティの壁という壁にらくがきをするイモムシ。黄色の線は、さわるとビリッとする。'},
  {id:'c3',ai:'144',n:'パレットクラブ',el:'fire',alt:'メガロボ',mo:'skitter',at:'slash',de:'dissolve',sk:'赤の筆ばさみ:A,絵の具の盾:G,塗りつぶし:H',tx:'パレットを背負った画家ガニ。気に入らない絵は、赤い絵の具で塗りつぶす。'},
  {id:'c4',ai:'145',n:'スプレーゴーレム',el:'wind',alt:'アークデーモン',mo:'breathe',at:'shoot',de:'crumble',sk:'スプレー乱射:M,壁ぬり:G,緑のつむじ風:S',tx:'路地裏の落書き壁が立ち上がった。背中のスプレーで、迷宮を自分の色にぬりかえていく。'},
  {id:'c5',ai:'146',n:'ワイルドカメレオン',el:'dark',alt:'バフォメット',mo:'sway',at:'breath',de:'melt',sk:'色がわり:B,虹のベロ:P,黒の塗りつぶし:C,色まぜ:X',tx:'どんな色にもなれる「ワイルド」の王。全部の色をまぜた黒で、世界を塗りつぶそうとしている。'}]},
 {k:'hana',th:'花札',dn:'月下の花道',tl:'花鳥風月',bs:[
  {id:'h1',ai:'147',n:'ヤナギガエル',el:'ice',alt:'ギガスライム',mo:'wobble',at:'hop',de:'dissolve',sk:'雨傘アタック:A,雨ごい:R,のびる舌:Y',tx:'雨の日の柳の下にいるカエル。何度落ちても、あきらめずに跳びつづける。'},
  {id:'h2',ai:'148',n:'ボタンチョウ',el:'poison',alt:'クイーンビー',mo:'float',at:'cast',de:'fade',sk:'毒の鱗粉:S,花のまぼろし:X,花吹雪:M',tx:'牡丹の花から生まれた蝶。美しい鱗粉には、しびれる毒がある。'},
  {id:'h3',ai:'149',n:'モミジジカ',el:'wind',alt:'フェンリル',mo:'breathe',at:'lunge',de:'dissolve',sk:'もみじの角:A,秋風:M,鹿の大跳び:P',tx:'紅葉の山の主の鹿。角をふると、もみじの刃が秋風にのって飛んでくる。'},
  {id:'h4',ai:'150',n:'ツキミウサギ',el:'light',alt:'ヌエ',mo:'breathe',at:'slash',de:'fade',sk:'芒の槍:P,月見の舞:R,満月突き:H',tx:'満月の夜だけ里に下りてくる兎の侍。ススキの槍の一突きは、月の光より速い。'},
  {id:'h5',ai:'151',n:'キリホウオウ',el:'fire',alt:'ルシフェル',mo:'float',at:'breath',de:'fade',sk:'鳳凰の炎:S,桐の羽吹雪:M,よみがえりの炎:R,天の業火:H',tx:'桐の木にだけ降りる伝説の鳥。倒れても、炎の中からよみがえる。'}]}];

/* =================================================================== 表 2：強さと報酬（①〜⑤）
   lv：同じ強さのダンジョンLv（15階のボスの式）　f：技の強さ（階。連続攻撃の回数・状態異常の重さ・力ため・怒り）
   first：はじめて倒したとき（title:1 で称号）　again：倒したボスにまた勝ったとき（キャラごとに1日 AGAIN 回まで）
   報酬のキー：cr クリスタル・gold 金貨・stone 強化石・shard 星の欠片・ticket 召喚札・ssr SSR確定券・gl 栄光のかけら */
/* x：ボスのHPと攻撃にかける倍率。最初の札だけで戦うぶん、そのままだと推奨戦力よりずっと強かった
   （ためした目安で必要な戦力が 推奨の 1.4・2.3・4・6.7・11倍）ので、HPと攻撃の両方に √(1/その倍率) をかけて、推奨戦力くらいで勝てるように下げた（ボスどうしの強さの順はそのまま）。遊んでみて調整する */
const TIER=[
 {lv:15,f:4, x:.85,first:{cr:100,gold:3000,stone:20,ticket:1,gl:2},                       again:{gold:500,stone:3}},
 {lv:30,f:7, x:.66,first:{cr:200,gold:5000,stone:40,ticket:2,gl:4},                       again:{gold:1000,stone:6}},
 {lv:45,f:9, x:.5,first:{cr:300,gold:8000,stone:60,shard:20,ticket:3,gl:6},              again:{gold:1500,stone:9}},
 {lv:60,f:12,x:.39,first:{cr:500,gold:12000,stone:80,shard:30,ticket:5,ssr:1,gl:10},      again:{gold:2000,stone:12}},
 {lv:75,f:14,x:.3,first:{cr:1000,gold:20000,stone:120,shard:50,ticket:10,ssr:1,gl:20,title:1},again:{gold:2500,stone:15}}];
const AGAIN=3;

/* =================================================================== 表 3：ミッション（どれも1回だけ）
   v(p)：p.t[i]＝ボス(i+1)を倒したキャラの数・p.full＝5体ぜんぶ倒したキャラの数・p.n＝倒したボスの数・p.w＝勝った回数（再挑戦もふくむ） */
const MS=[
 {id:'a1',n:'どれかのキャラで①を倒す',g:1,v:p=>p.t[0],r:{cr:50,ticket:1}},
 {id:'a3',n:'3人のキャラで①を倒す',g:3,v:p=>p.t[0],r:{cr:100,stone:30}},
 {id:'a5',n:'5人ぜんいんで①を倒す',g:5,v:p=>p.t[0],r:{cr:200,ticket:3,gl:3}},
 {id:'b1',n:'どれかのキャラで③を倒す',g:1,v:p=>p.t[2],r:{cr:150,shard:20}},
 {id:'c1',n:'どれかのキャラで⑤を倒す',g:1,v:p=>p.t[4],r:{cr:300,ssr:1,gl:10}},
 {id:'d1',n:'1人のキャラで5体ぜんぶ倒す',g:1,v:p=>p.full,r:{cr:500,ticket:5,gl:10}},
 {id:'d3',n:'3人のキャラで5体ぜんぶ倒す',g:3,v:p=>p.full,r:{cr:1000,ssr:1,gl:20}},
 {id:'e5',n:'5人ぜんいんの⑤を倒す',g:5,v:p=>p.t[4],r:{cr:2000,ssr:2,gl:50,title:1}},
 {id:'n10',n:'ちがうボスを10体倒す',g:10,v:p=>p.n,r:{cr:200,ticket:2}},
 {id:'n20',n:'ちがうボスを20体倒す',g:20,v:p=>p.n,r:{cr:400,ticket:5,gl:5}},
 {id:'w10',n:'ボスに合計10回勝つ（再挑戦もふくむ）',g:10,v:p=>p.w,r:{gold:5000,stone:50}},
 {id:'w30',n:'ボスに合計30回勝つ（再挑戦もふくむ）',g:30,v:p=>p.w,r:{gold:10000,stone:100,ssr:1}}];

/* =================================================================== 報酬の絵・文字（まだ無い絵は既存の絵で代用：PIC の2つ目以降） */
const ICN={gold:()=>PIC('ic_gold','it_coin'),cr:()=>PIC('cr_1'),stone:()=>PIC('ic_stone','ic_fuse'),shard:()=>PIC('ic_shard','it_3'),ticket:()=>PIC('ic_ticket','it_buff'),
  ssr:()=>PIC('ic_ssr','ic_ticket','it_buff'),gl:()=>PIC('ic_glory','it_12'),title:()=>PIC('ic_title','it_11'),quest:()=>PIC('ic_quest'),chain:()=>PIC('ic_chain')};
const RO=['cr','ssr','ticket','gl','stone','shard','gold'];
const NM={gold:'金貨',cr:'クリスタル',stone:'強化石',shard:'星の欠片',ticket:'召喚札',ssr:'SSR確定券',gl:'栄光のかけら'};
const chips=(r,cls,only,tl)=>`<span class="hb-rws ${cls||''}">${RO.filter(k=>r[k]&&(!only||only.includes(k))).map(k=>`<span class="hb-rw"><img src="${ICN[k]()}" alt="${NM[k]}"><b>${N(r[k])}</b></span>`).join('')}${r.title&&(!only||only.includes('title'))?`<span class="hb-rw cd-tlc"><img src="${ICN.title()}" alt=""><b>${tl?'「'+tl+'」':'称号'}</b></span>`:''}</span>`;
const rtxt=(r,tl)=>RO.filter(k=>r[k]).map(k=>`${NM[k]} +${N(r[k])}`).concat(r.title?[`称号「${tl||''}」`]:[]).join('\n');
/* 報酬をわたす（mul：金貨に遺物「金運のメダル」の倍率） */
function give(r,mul){const b={},got=Object.assign({},r);['gold','cr','stone','shard','ticket'].forEach(k=>{if(r[k])b[k]=r[k]});
  if(Object.keys(b).length){const g=HUB.give(b,!!mul);if(g&&g.gold)got.gold=g.gold}
  if(r.ssr){try{const G=window.GACHA,o=G.st();o.ssr=(+o.ssr||0)+r.ssr;G.save(o)}catch(e){}}
  if(r.gl){try{RANK.gl.add(r.gl)}catch(e){}}
  return got}

/* =================================================================== セーブ（LS：サーバーごと）
   c：ボスごとの勝ち数　f：初回報酬をわたした　m：受け取ったミッション　w：勝った回数の合計
   d・a：今日の日付と、キャラごとの再挑戦の勝ち数　tl：つけている称号　sel：えらんでいたキャラ */
const KEY='k52_chdg';
const st=()=>{const o=J(KEY,{})||{};['c','f','m','a'].forEach(q=>{if(!o[q]||typeof o[q]!=='object')o[q]={}});o.w=Math.max(0,+o.w||0);
  if(o.d!==META.today()){o.d=META.today();o.a={}}o.tl=typeof o.tl==='string'?o.tl:'';return o};
const save=o=>SV(KEY,o);

/* =================================================================== 敵のデータ（既存の表に足す。id・種族のキーは cd_〇〇 で、ほかとぶつからない） */
const BY={},ENT={};
const altOf=n=>GROSTER.find(g=>g.name===n)||Object.values(BOSSES).find(g=>g.name===n)||BOSSES.joker;
/* 絵のつなぎ：自分のイラスト → 自分のドット → 代わりの敵のイラスト・ドット（card-dungeon.html の AIKEY・dotSheet から呼ばれる） */
function aiKey(e){const B=BY[e.id];if(!B)return 0;if(AIPIC[B.ai]||DOTIMG.m[B.n])return B.ai;const k=AIKEY(B.altE);return AIPIC[k]?k:B.ai}
function dotName(e){const B=BY[e.id];return !B?'':DOTIMG.m[B.n]?B.n:B.altE.name}
WORLD.forEach(W=>W.bs.forEach((B,i)=>{const id='cd_'+B.id;B.k=W.k;B.i=i;B.altE=altOf(B.alt);BY[id]=B;
  FAMNAME[id]=W.th;MOTION[id]=B.mo;ATK[id]=B.at;DEATH[id]=B.de;
  SKILLS[B.n]=B.sk.split(',').map(x=>x.split(':'));MONINFO[B.n]=B.tx;
  ENT[B.id]={id,name:B.n,fam:id,el:B.el,v:9,aiKey,dotName}}));
/* 自分のドット絵（1ドット＝1px。マスの中で小さめ）は、16コマぜんぶが入るはんいだけを切り出して大きく描く（最大 ZMAX 倍・ぼかさない）。
   ふつうの敵・代わりの敵のドットはそのまま。card-dungeon.html の dotDraw を、ここで包む */
const ZMAX=1.5,ZM=new WeakMap();
function zoomOf(im){if(ZM.has(im))return ZM.get(im);let own=false;for(const k in BY)if(DOTIMG.m[BY[k].n]===im){own=true;break}
  let z=null;if(own)try{const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,512,512);
    const d=x.getImageData(0,0,512,512).data;let x0=128,y0=128,x1=-1,y1=-1;
    for(let y=0;y<512;y++)for(let X=0;X<512;X++)if(d[(y*512+X)*4+3]>20){const cx=X&127,cy=y&127;if(cx<x0)x0=cx;if(cx>x1)x1=cx;if(cy<y0)y0=cy;if(cy>y1)y1=cy}
    const s=x1<0?1:Math.min(ZMAX,120/(x1-x0+1),122/(y1-y0+1));
    if(s>1.05){const Z=128/s;z={Z,sx:Math.max(0,Math.min(128-Z,(x0+x1+1)/2-Z/2)),sy:Math.max(0,Math.min(128-Z,y1+1-124/s))}}}catch(e){}
  ZM.set(im,z);return z}
if(typeof window.dotDraw==='function'){const _dd=window.dotDraw;window.dotDraw=function(cv,im,f,sil){let z=null;try{z=dotOK(im)?zoomOf(im):null}catch(e){}if(!z)return _dd.apply(this,arguments);
  const x=cv.getContext('2d');x.clearRect(0,0,cv.width,cv.height);x.imageSmoothingEnabled=false;x.drawImage(im,(f%4)*128+z.sx,(f>>2)*128+z.sy,z.Z,z.Z,0,0,cv.width,cv.height);
  if(sil){x.globalCompositeOperation='source-in';x.fillStyle='#140e20';x.fillRect(0,0,cv.width,cv.height);x.globalCompositeOperation='source-over'}}}

/* =================================================================== しくみ */
const CD={WORLD,TIER,MS,AGAIN,HPX:1,ATX:1,sel:null,res:null,ENT,
  w(k){return WORLD.find(x=>x.k===k)},
  clr(B,o){return(+(o||st()).c[B.id]||0)>0},
  open(k,i,o){return i===0||this.clr(this.w(k).bs[i-1],o)},
  left(k,o){return Math.max(0,AGAIN-(+(o||st()).a[k]||0))},
  why(k,i,o){o=o||st();if(META.locked(k))return 'キャラを解放すると挑戦できる';if(!this.open(k,i,o))return `${MK[i-1]}を倒すと挑戦できる`;
    if(this.clr(this.w(k).bs[i],o)&&this.left(k,o)<1)return '今日の再挑戦はおわり';return ''},
  prog(o){o=o||st();const p={t:[0,0,0,0,0],full:0,n:0,w:o.w};
    WORLD.forEach(W=>{let a=0;W.bs.forEach((B,i)=>{if(this.clr(B,o)){p.t[i]++;p.n++;a++}});if(a===5)p.full++});return p},
  claimable(o){o=o||st();const p=this.prog(o);return MS.filter(x=>!o.m[x.id]&&x.v(p)>=x.g).length},
  titles(){return WORLD.map(W=>({id:'cd_'+W.k,n:W.tl,own:o=>!!o.f[W.bs[4].id],how:`${W.th}の⑤ ${W.bs[4].n}を はじめて倒す`}))
    .concat([{id:'cd_all',n:ALLTL,own:o=>!!o.m.e5,how:'ミッション「5人ぜんいんの⑤を倒す」'}])},
  worn(o){o=o||st();const t=this.titles().find(x=>x.id===o.tl);return t&&t.own(o)?t.n:''},
  rkTl(){try{return RANK.xs.tl()||''}catch(e){return ''}},
  /* 画面に出す強さ（make と同じ式） */
  stats(i){const T=TIER[i],x=T.x||1;return{hp:Math.round(72*3.4*1.3*lvHP(T.lv)*this.HPX*x),atk:Math.round(6*1.3*1.15*lvATK(T.lv)*this.ATX*x)}},
  /* 敵を作る：ダンジョンLv（T.lv）の15階のボスの式（makeEnemy の boss）で作り、最初の札だけで戦うぶん階の強さをのぞく（塔と同じ考え方）。
     変身（phase2）はしない（boss は false、階層の主として出す） */
  make(k,i){const B=this.w(k).bs[i],T=TIER[i];let e;DLV=T.lv;try{e=makeEnemy(ENT[B.id],T.f,true,true)}finally{DLV=1}
    e.boss=false;e.guard=true;const x=T.x||1,hS=this.HPX*x/Math.pow(1.45,T.f),aS=this.ATX*x*6/(6+3.2*T.f);
    e.hp=e.curhp=Math.max(1,Math.round(e.hp*hS));
    e.pattern=e.pattern.map(a=>!a.v||a.t==='buff'?a:{...a,v:Math.max(1,Math.round(a.v*(a.t==='heal'?hS:aS)))});return e},
  /* 戦闘の背景：テーマの背景 bg_cd_<キャラ> があればそれ、なければ代わりの敵の種族の背景 */
  bgFor(B){const has=k=>!!(BGPIC[k]||(document.body.classList.contains('dotmode')&&DOTIMG.b[k]));return['bg_cd_'+B.k,'bg_'+B.altE.fam].find(has)||''},
  /* 画面用の絵：イラスト（自分 → 代わり）を先に。ドットしかないときは1コマ目を canvas に（fill で描く） */
  pic(B){const AI=window.__AIIMG||{},dot=n=>`<canvas class="cd-dot" width="128" height="128" data-dn="${n}"></canvas>`;
    if(AI[B.ai])return `<img src="${AI[B.ai]}" alt="">`;if(DOTIMG.m[B.n])return dot(B.n);
    const k=AIKEY(B.altE);if(AI[k])return `<img src="${AI[k]}" alt="">`;return DOTIMG.m[B.altE.name]?dot(B.altE.name):''},
  fill(root){if(root)root.querySelectorAll('canvas[data-dn]').forEach(cv=>{const im=DOTIMG.m[cv.dataset.dn],go=()=>{try{dotDraw(cv,im,0)}catch(e){}};if(!im)return;if(dotOK(im))go();else im.addEventListener('load',go,{once:true})})},

  /* ---- 戦闘（道化師の塔と同じ始め方） ---- */
  async fight(k,i){
    if(META.inRun){HUB.busyPop();return}
    const o=st(),why=this.why(k,i,o);if(why){HUB.toast(why);return}
    const W=this.w(k),B=W.bs[i],T=TIER[i],again=this.clr(B,o);
    META.hide();META.inRun=true;try{BGM.stop()}catch(e){}
    DLV=1;
    S={eq:{},floor:0,battle:0,gold:0,maxhp:45,hp:45,relics:[],sins:[],cards:[],combo:0,st:emptySt(),used:new Set(),block:0,hand:[],sel:[],deck:[],discard:[],mode:{kind:'chdg',k,i}};
    setChar(k);S.cards=SYS().deck().map(c=>({...c,en:null,at:null,uid:Math.random()}));EQ.apply();
    const e=this.make(k,i);S.floor=T.f;
    bgTheme=THEMES[S.floor]||THEMES[0];bgKey='bg_walk';startBg();clearCenter();
    S.order=newOrder();S.orderDone=false;S.orderReady=false;S.spCut=false;
    await story(`${W.dn}　${MK[i]}`,`${B.n} が待ちかまえていた！\n\n${B.tx}\n\n${CHARS[k].n}　HP ${S.maxhp}　戦力 ${N(HUB.power(k))}\n推奨戦力 ${N(HUB.rec(T.lv))}${again?`\n（再挑戦：今日あと${this.left(k,o)}回）`:''}`,['挑む'],[e]);
    await walk(true,i===4);
    startBattle(e);
    const bk=this.bgFor(B);if(bk){bgKey=bk;try{drawBg()}catch(x){}}},
  info(){const m=S.mode,W=this.w(m.k);return `${W.dn} ${MK[m.i]} 山札${S.deck.length}`},
  async won(){const m=S.mode,W=this.w(m.k),B=W.bs[m.i],T=TIER[m.i];try{BGM.stop()}catch(e){}
    const o=st(),first=!o.f[B.id];
    if(first)o.f[B.id]=1;else o.a[m.k]=(+o.a[m.k]||0)+1;
    o.c[B.id]=(+o.c[B.id]||0)+1;o.w++;save(o);
    const got=give(first?T.first:T.again,!first);if(first&&T.first.title)got.title=1;
    snd('upgrade');
    const nx=m.i<4?W.bs[m.i+1]:null;
    await story(first?`${B.n} を はじめて倒した！`:`${B.n} を倒した！`,`${first?'初回報酬':'再挑戦の報酬'}を手に入れた！\n\n${rtxt(got,W.tl)}${first&&nx?`\n\n次は ${MK[m.i+1]} ${nx.n} に挑める！`:''}${first&&!nx?`\n\n${W.th}の5体を すべて倒した！`:''}`,['もどる']);
    S.mode=null;META.inRun=false;hideOverlay();this.sel=m.k;this.res={k:m.k,i:m.i,first,r:got};META.show('chdg')},
  lost(){const m=S.mode,B=this.w(m.k).bs[m.i];try{BGM.stop();SFX.lose()}catch(e){}try{HERO.pose('down',0)}catch(e){}S.busy=true;
    story('力尽きた……',`${MK[m.i]} ${B.n} に負けてしまった。\n\n負けても回数は減らない。\n「装備」と「育成」で戦力を上げて、また挑もう。`,['もどる'])
      .then(()=>{S.mode=null;META.inRun=false;hideOverlay();this.sel=m.k;META.show('chdg')})},

  /* ---- ミッション・称号 ---- */
  claim(id){const o=st(),x=MS.find(m=>m.id===id);if(!x||o.m[id]||x.v(this.prog(o))<x.g)return null;o.m[id]=1;save(o);const got=give(x.r,false);if(x.r.title)got.title=1;try{META.top()}catch(e){}return got},
  msPop(){const o=st(),p=this.prog(o);
    const L=MS.map(x=>{const v=Math.min(x.g,x.v(p)),got=!!o.m[x.id];return{x,v,got,ok:v>=x.g&&!got}}).sort((a,b)=>(b.ok-a.ok)||(a.got-b.got));
    META.pop(`<div class="m-t">ミッション</div><div class="m-list hb-scroll cd-ms">${L.map(({x,v,got,ok})=>`<div class="m-row2${got?' off':''}"><div class="m-qn">${x.n}<div class="m-qb"><i style="width:${v/x.g*100}%"></i></div><small>${v}/${x.g}</small> ${chips(x.r,'s',null,x.r.title?ALLTL:'')}</div><button class="m-buy s" data-m="${x.id}"${ok?'':' disabled'}>${got?'✓':'受取'}</button></div>`).join('')}</div><div class="m-note2">どれも1回だけ。解放したキャラで進めよう</div>`,
      d=>d.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{const r=this.claim(b.dataset.m);if(!r)return;snd('upgrade');d.remove();if(META.tab==='chdg')META.r_chdg();this.msPop();HUB.toast('ミッション報酬：'+rtxt(r,ALLTL).replace(/\n/g,'　'))}))},
  tlPop(){const o=st(),rk=this.rkTl();
    META.pop(`<div class="m-t">称号</div><div class="m-note2">つけると、ランキングで名前の横に出る</div><div class="m-list">${this.titles().map(t=>{const own=t.own(o),on=own&&o.tl===t.id&&!rk;
      return `<div class="m-row2${own?'':' off'}"><div class="m-qn"><span class="cd-tln">${t.n}</span><small><br>${own?(on?'つけている':'持っている'):t.how}</small></div>${own?`<button class="m-buy s" data-t="${t.id}">${on?'はずす':'つける'}</button>`:''}</div>`}).join('')}</div>${rk?'<div class="m-note2">いまは交換所の称号をつけている。<br>ここでつけると、そちらははずれる</div>':''}`,
      d=>d.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{META.sfx();const o=st(),id=b.dataset.t,on=o.tl===id&&!this.rkTl();o.tl=on?'':id;save(o);
        if(!on){try{const X=RANK.xs,t=X.get().t;if(t)X.wear(t)}catch(e){}}d.remove();this.tlPop()}))},
  /* ランキングの「あなた」の行に称号（交換所の称号をつけていないときだけ） */
  rankTl(){const t=this.worn();if(!t||this.rkTl())return;document.querySelectorAll('#m-rank .rk2-row.me .rk2-nm').forEach(s=>{if(!s.querySelector('.rk2-tl'))s.insertAdjacentHTML('beforeend',`<em class="rk2-tl">${t}</em>`)})},

  /* ---- ボスの説明と「挑戦」 ---- */
  bossPop(k,i){const o=st(),W=this.w(k),B=W.bs[i],T=TIER[i],C=CHARS[k],c=this.clr(B,o),why=this.why(k,i,o),s=this.stats(i),lk=META.locked(k),pw=lk?0:HUB.power(k),rec=HUB.rec(T.lv),
      el=(ELEM[B.el]||{}).n||'',wk=(ELEM[WEAK[B.el]]||{}).n||'',run=META.inRun;
    META.pop(`<div class="m-t">${MK[i]} ${B.n}</div><div class="cd-big${this.open(k,i,o)?'':' shut'}">${this.pic(B)}</div><div class="m-note2 cd-tx">${B.tx}</div>
<div class="m-list cd-pl">
<div class="m-row2"><div class="m-qn">属性</div><b class="m-v">${el}　<small>弱点</small> ${wk}</b></div>
<div class="m-row2"><div class="m-qn">強さ<small><br>HP ${N(s.hp)}・攻撃 ${N(s.atk)}</small></div><b class="m-v">ダンジョンLv${T.lv}相当</b></div>
<div class="m-row2"><div class="m-qn">推奨戦力${lk?'':`<small><br>${C.n}の戦力 ${N(pw)}</small>`}</div><b class="m-v ${!lk&&pw>=rec?'cd-ok':'cd-ng'}">${N(rec)}</b></div>
<div class="m-row2"><div class="m-qn">技<small><br>${B.sk.split(',').map(x=>x.split(':')[0]).join('・')}</small></div></div>
<div class="m-row2${c?' off':''}"><div class="m-qn">初回報酬${c?'<small><br>受け取りずみ</small>':''}</div>${chips(T.first,'s',null,W.tl)}</div>
<div class="m-row2"><div class="m-qn">再挑戦の報酬<small><br>1日${AGAIN}回まで（キャラごと）</small></div>${chips(T.again,'s')}</div>
</div>
<button class="m-buy" data-a="go"${why||run?' disabled':''}>${why||(run?'冒険中は挑めない':c?`再挑戦（今日あと${this.left(k,o)}回）`:'挑戦する')}</button>
<div class="m-note2">出撃：${C.n}　デッキは最初の札だけ（装備・育成・遺物は効く）</div>`,
      d=>{this.fill(d);d.querySelector('[data-a=go]').onclick=()=>{if(why||META.inRun)return;META.sfx();d.remove();this.fight(k,i)}})},
  resPop(x){const W=this.w(x.k),B=W.bs[x.i],cl=this.claimable();snd('upgrade');
    META.pop(`<div class="m-t">${x.first?'はじめて撃破！':'撃破！'}</div><div class="cd-big">${this.pic(B)}</div><div class="m-note2">${W.dn}　${MK[x.i]} ${B.n}</div>${chips(x.r,'big',null,W.tl)}
${x.first&&x.r.title?`<div class="m-note2">称号「${W.tl}」を手に入れた！（「称号」でつけられる）</div>`:''}${cl?`<div class="m-note2 cd-hot">ミッションの報酬が受け取れる！</div>`:''}
<div class="hb-acts"><button class="m-buy s" data-a="ok">OK</button>${cl?'<button class="m-buy s" data-a="ms">ミッションへ</button>':''}</div>`,
      d=>{this.fill(d);d.querySelector('[data-a=ok]').onclick=()=>{META.sfx();d.remove()};const b=d.querySelector('[data-a=ms]');if(b)b.onclick=()=>{META.sfx();d.remove();this.msPop()}})},

  /* ---- 下のタブ「ダンジョン」に入口のカード ---- */
  card(){const p=document.getElementById('m-dungeon');if(!p||p.querySelector('.dg-card.cd'))return;const o=st(),pr=this.prog(o),cl=this.claimable(o),done=MS.filter(x=>o.m[x.id]).length;
    const h=`<div class="dg-card cd" data-d="chdg" style="background-image:url(${PIC('bn_chdg','bg_king','bg_joker')})"><div class="dg-t"><b>専用ダンジョン</b><small>キャラごとのボス5体</small></div><div class="dg-tix"><small>撃破</small><b>${pr.n}/25</b></div><div class="dg-rw">⑤の初回報酬 ${chips(TIER[4].first,'s',['cr','ssr','gl'])}</div><div class="dg-pr"><small>ミッション</small><b>${done}/${MS.length}</b></div>${cl?`<i class="cd-bd">${cl}</i>`:''}</div>`;
    const tw=p.querySelector('.dg-card.tw');if(tw)tw.insertAdjacentHTML('afterend',h);else p.insertAdjacentHTML('afterbegin',h);
    p.querySelector('.dg-card.cd').onclick=()=>{META.sfx();META.go('chdg')}},

  /* ---- 図鑑：別の見出し（達成率の「/100」と達成率には入らない） ---- */
  dex(){const p=document.getElementById('mpanel');if(!p||typeof pxText!=='function')return;const close=p.lastElementChild,all=typeof dexAll!=='undefined'&&dexAll;
    const h=pxText('― 専用ダンジョンのボス（達成率には入らない） ―',{size:12,scale:2,color:'#fd8'}),g=document.createElement('div');g.className='dex';
    WORLD.forEach(W=>W.bs.forEach(B=>{const E=ENT[B.id],show=all||seen.has(E.id),d=document.createElement('div');if(show)tip(d,B.n,B.tx);const cv=document.createElement('canvas');drawSprite(cv,E,!show);d.appendChild(cv);
      d.appendChild(pxText(show?B.n:'？？？',{size:12,scale:1,color:show?'#fff':'#777'}));d.appendChild(pxText(W.th,{size:12,scale:1,color:'#c9f'}));g.appendChild(d)}));
    p.insertBefore(h,close);p.insertBefore(g,close)}
};
window.CHDG=CD;

/* =================================================================== 画面 */
function ensure(){const m=META.el();if(!m||m.querySelector('#m-chdg'))return;const d=document.createElement('div');d.className='m-page';d.id='m-chdg';d.style.animation='none';m.insertBefore(d,m.querySelector('#m-fx')||null)}
function artCSS(){if(document.getElementById('chdgArt')||!IMG('bd_red'))return;const s=document.createElement('style');s.id='chdgArt';s.textContent=`.cd-bd.cd-bd{background-image:url(${IMG('bd_red')})}`;document.head.appendChild(s)}
META.r_chdg=function(){ensure();artCSS();const p=document.getElementById('m-chdg');if(!p)return;
  const nav=document.querySelector('#meta #m-nav [data-t=dungeon]');if(nav)nav.classList.add('on');
  const o=st(),ks=WORLD.map(W=>W.k).filter(k=>CHARS[k]);let k=[CD.sel,o.sel,HUB.fk()].find(x=>x&&ks.includes(x))||ks[0];CD.sel=k;
  const W=CD.w(k),C=CHARS[k],lk=this.locked(k),cl=CD.claimable(o),pw=lk?0:HUB.power(k),left=CD.left(k,o),ch=ICN.chain();
  const sc0=p.querySelector('.cd-sc'),y=sc0&&p.dataset.k===k?sc0.scrollTop:0;p.dataset.k=k;
  const chs=ks.map(x=>{const L=this.locked(x),n=CD.w(x).bs.filter(B=>CD.clr(B,o)).length;
    return `<button class="cd-ch${x===k?' on':''}${L?' lock':''}" data-k="${x}" style="--c:${CHARS[x].col}"><span class="cd-av"><img src="${PIC(CHARS[x].img)}" alt="">${L&&ch?`<img class="cd-chain" src="${ch}" alt="">`:''}</span><b>${CHARS[x].n}</b><small>${L?'未解放':n+'/5'}</small></button>`}).join('');
  const rows=W.bs.map((B,i)=>{const T=TIER[i],c=CD.clr(B,o),op=CD.open(k,i,o),rec=HUB.rec(T.lv);
    const s=lk?'<em class="cd-s lk">鎖</em>':c?'<em class="cd-s ok">撃破</em>':op?'<em class="cd-s go">挑戦</em>':`<em class="cd-s no">${MK[i-1]}の<br>あと</em>`;
    return `<div class="cd-bs${c?' clr':''}${op?'':' shut'}${!c&&op&&!lk?' nx':''}" data-i="${i}"><b class="cd-no">${MK[i]}</b><span class="cd-pic">${CD.pic(B)}</span><span class="cd-in"><b>${B.n}</b><small>Lv${T.lv}相当・推奨戦力 <u class="${!lk&&pw>=rec?'cd-ok':'cd-ng'}">${N(rec)}</u></small>${c?`<span class="cd-rw"><i>再挑戦</i>${chips(T.again,'s')}</span>`:`<span class="cd-rw"><i>初回</i>${chips(T.first,'s',['cr','ssr','ticket','gl'])}</span>`}</span>${s}</div>`}).join('');
  p.innerHTML=`<div class="rk2 cd">
<div class="rk2-hd"><button class="rk2-bk" aria-label="ダンジョンへもどる">‹</button><div class="rk2-tt"><b>専用ダンジョン</b><small>キャラごとのボス5体</small></div>
<button class="cd-hb" data-a="tl"><img src="${ICN.title()}" alt=""><span>称号</span></button><button class="cd-hb" data-a="ms"><img src="${ICN.quest()}" alt=""><span>ミッション</span>${cl?`<i class="cd-bd">${cl}</i>`:''}</button></div>
<div class="cd-chs">${chs}</div>
<div class="cd-sc">
<div class="cd-wh" style="--c:${C.col}"><div><b>${W.dn}</b><small>${C.n}（${C.t}）の専用ダンジョン</small></div><span>${lk?'未解放':`戦力 <b>${N(pw)}</b>`}</span></div>
${this.inRun?'<div class="dg-busy">冒険中：いまの冒険を終えると挑める</div>':''}
${lk?`<div class="cd-lock"><span class="cd-lkp"><img src="${PIC(CHR.mo(k,'idle'),C.img)}" alt="">${ch?`<img class="cd-chain" src="${ch}" alt="">`:''}</span><b>道化師の塔の第${this.unlockAt(k)}階を突破すると挑戦できる</b><button class="m-buy s" data-a="buy">解放のしかた</button></div>`:''}
<div class="cd-list${lk?' lk':''}">${rows}</div>
${lk?'':`<div class="cd-today">今日の再挑戦　あと <b>${left}/${AGAIN}</b> 回</div>`}
<div class="m-note2 cd-rule">・ボスは ①→⑤ の順。前のボスを倒すと、次に挑める<br>・そのキャラだけで、最初の札だけで戦う（装備・育成・遺物は効く）<br>・はじめて倒すと初回報酬。⑤は称号つき<br>・倒したボスにまた勝つと、小さな報酬（キャラごとに1日${AGAIN}回まで。負けたら回数は減らない）<br>・ミッションでも報酬がもらえる</div>
</div></div>`;
  CD.fill(p);
  p.querySelector('.rk2-bk').onclick=()=>{this.sfx();this.go('dungeon')};
  p.querySelector('[data-a=ms]').onclick=()=>{this.sfx();CD.msPop()};
  p.querySelector('[data-a=tl]').onclick=()=>{this.sfx();CD.tlPop()};
  p.querySelectorAll('.cd-ch').forEach(b=>b.onclick=()=>{this.sfx();CD.sel=b.dataset.k;const o=st();o.sel=CD.sel;save(o);this.r_chdg()});
  p.querySelectorAll('.cd-bs').forEach(b=>b.onclick=()=>{this.sfx();CD.bossPop(k,+b.dataset.i)});
  const bu=p.querySelector('[data-a=buy]');if(bu)bu.onclick=()=>{this.sfx();const x=p.querySelector('.cd-lkp');if(x){x.classList.remove('rattle');void x.offsetWidth;x.classList.add('rattle')}setTimeout(()=>this.lockPop(k),420)};
  const sc=p.querySelector('.cd-sc');if(sc&&y)sc.scrollTop=y;
  if(CD.res){const x=CD.res;CD.res=null;setTimeout(()=>CD.resPop(x),450)}};

/* =================================================================== つなぎ */
{const _go=META.go;META.go=function(t){if(t==='chdg')ensure();return _go.apply(this,arguments)}}
{const _bg=META.bg;META.bg=function(t){_bg.apply(this,arguments);if(t==='chdg'&&IMG('bg_menu'))this.el().querySelector('.m-bg').style.backgroundImage=`url(${IMG('bg_menu')})`}}
{const _rd=META.r_dungeon;if(typeof _rd==='function')META.r_dungeon=function(){const r=_rd.apply(this,arguments);try{artCSS();CD.card()}catch(e){console.error(e)}return r}}
{const _rr=META.r_rank;if(typeof _rr==='function')META.r_rank=function(){const r=_rr.apply(this,arguments);try{CD.rankTl()}catch(e){}return r}}
/* 塔・日替わりダンジョンと同じ S.mode の戦闘。kind が 'chdg' のときだけ、ここで終わらせる */
{const _w=HUB.won;HUB.won=function(){if(S&&S.mode&&S.mode.kind==='chdg')return CD.won();return _w.apply(this,arguments)}}
{const _l=HUB.lost;HUB.lost=function(){if(S&&S.mode&&S.mode.kind==='chdg')return CD.lost();return _l.apply(this,arguments)}}
{const _i=HUB.info;HUB.info=function(){if(S&&S.mode&&S.mode.kind==='chdg')return CD.info();return _i.apply(this,arguments)}}
/* 下のタブ「ダンジョン」の赤い点：受け取れるミッションがあるとき */
{const _te=HUB.topExtra;HUB.topExtra=function(){_te.apply(this,arguments);try{const m=document.getElementById('meta');if(!m||m.style.display==='none'||META.inRun)return;
  if(CD.claimable()){const d=m.querySelector('#m-nav [data-t=dungeon] .m-dot');if(d)d.style.display='block'}}catch(e){}}}
/* 図鑑に「専用ダンジョンのボス」の見出し */
if(typeof window.openDex==='function'){const _od=window.openDex;window.openDex=function(){const r=_od.apply(this,arguments);try{CD.dex()}catch(e){}return r}}
{const m=document.getElementById('meta');if(m&&META.tab==='dungeon'&&m.querySelector('#m-dungeon.on'))try{CD.card()}catch(e){}}

const st2=document.createElement('style');st2.id='chdgCSS';st2.textContent=`
#meta .m-bg[data-t=chdg]{filter:brightness(.42) blur(2px)}
#meta #m-chdg{justify-content:flex-start;overflow:hidden}
.rk2.cd{gap:6px}
#meta .cd-hb{position:relative;flex:none;display:flex!important;flex-direction:column;align-items:center;gap:0;padding:2px 6px!important;min-width:54px;border-radius:12px!important;border:1px solid #c9a24a!important;border-style:solid!important;background:rgba(10,6,18,.82)!important;color:#fff;font-weight:900;font-size:10px;line-height:1.1}
.cd-hb img{height:26px;width:26px;object-fit:contain}
.cd-bd{position:absolute;right:-8px;top:-10px;width:26px;height:26px;background:center/contain no-repeat;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:13px;font-weight:900;color:#fff;text-shadow:0 1px 1px #000,0 0 3px #000;animation:s2Bump 1.3s ease-in-out infinite;z-index:4;pointer-events:none}
#m-dungeon .dg-card.cd .cd-bd{right:7%;top:3%;width:30px;height:30px;font-size:14px}
#m-dungeon .dg-card.cd{border-color:#ffd84a}
.dg-card.cd .dg-tix small{margin-right:2px}
/* キャラ */
.cd-chs{display:flex;justify-content:space-between;gap:4px;flex:none}
#meta .cd-ch{flex:1;min-width:0;display:flex!important;flex-direction:column;align-items:center;gap:1px;padding:4px 2px 3px!important;border-radius:12px!important;border:1px solid rgba(201,162,74,.45)!important;border-style:solid!important;background:rgba(10,6,18,.78)!important;color:#fff;cursor:pointer}
#meta .cd-ch.on{border:2px solid var(--c)!important;border-style:solid!important;background:rgba(255,220,120,.14)!important;box-shadow:0 0 10px var(--c)}
.cd-av{position:relative;width:46px;height:46px;flex:none}
.cd-av>img:first-child{width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 12%;border:2px solid var(--c);background:#1a1028;box-sizing:border-box}
.cd-ch b{font-size:12px;line-height:1.1;white-space:nowrap}.cd-ch small{font-size:10px;font-weight:900;color:#ffe08a;line-height:1.1}
.cd-ch.lock .cd-av>img:first-child{filter:grayscale(1) brightness(.45)}.cd-ch.lock b{opacity:.6}.cd-ch.lock small{color:#9a8fb0}
.cd-chain{position:absolute;left:50%;top:50%;width:92%;height:92%;translate:-50% -50%;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 3px #000)}
/* 一覧 */
.cd-sc{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:0 1px 12px;overscroll-behavior:contain}
.cd-wh{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px;border-radius:12px;background:linear-gradient(90deg,rgba(10,6,18,.92),rgba(10,6,18,.7));border:1px solid var(--c);flex:none}
.cd-wh div{display:flex;flex-direction:column;line-height:1.2;text-align:left}.cd-wh div b{font-size:17px;color:#ffe9a8;text-shadow:0 2px 0 #000}.cd-wh small{font-size:10px;color:#cfc4e0}
.cd-wh>span{font-size:12px;color:#e8dcc0;white-space:nowrap}.cd-wh>span b{font-size:15px;color:#ffe08a}
.cd-list{display:flex;flex-direction:column;gap:6px;flex:none}
.cd-list.lk .cd-bs{filter:grayscale(.85) brightness(.6)}
.cd-bs{position:relative;display:flex;align-items:center;gap:6px;padding:5px 6px 5px 4px;border-radius:12px;background:rgba(14,9,24,.88);border:1px solid rgba(201,162,74,.5);cursor:pointer;flex:none;text-align:left}
.cd-bs.nx{border:2px solid #ffd84a;box-shadow:0 0 12px rgba(255,216,74,.45)}
.cd-bs.clr{background:linear-gradient(90deg,rgba(40,90,60,.55),rgba(14,9,24,.88) 60%)}
.cd-no{flex:none;width:22px;text-align:center;font-size:20px;color:#ffe08a;text-shadow:0 2px 0 #000}
.cd-pic{flex:none;width:64px;height:64px;display:flex;align-items:flex-end;justify-content:center;border-radius:10px;background:radial-gradient(rgba(255,220,140,.22),transparent 70%)}
.cd-pic img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 3px 4px #000)}
.cd-dot{display:block;width:100%;height:100%;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #000)}
.cd-bs.shut .cd-pic img,.cd-bs.shut .cd-dot,.cd-big.shut img,.cd-big.shut .cd-dot{filter:brightness(.18) drop-shadow(0 0 2px rgba(255,255,255,.5))}
.cd-in{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px;line-height:1.2}
.cd-in>b{font-size:15px;color:#fff;text-shadow:0 1px 2px #000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cd-in>small{font-size:10px;color:#cfc4e0}.cd-in u{text-decoration:none;font-weight:900}
.cd-ok{color:#7cf0a8!important}.cd-ng{color:#ff9aa8!important}
.cd-rw{display:flex;align-items:center;gap:3px;flex-wrap:wrap}.cd-rw>i{font-style:normal;font-size:9px;font-weight:900;color:#1a1020;background:#ffe08a;border-radius:6px;padding:0 4px;flex:none}
.cd-rw .hb-rws{justify-content:flex-start;gap:3px}
.cd-s{flex:none;width:44px;text-align:center;font-style:normal;font-size:12px;font-weight:900;line-height:1.15;padding:4px 0;border-radius:8px}
.cd-s.go{color:#1a1020;background:linear-gradient(#ffe08a,#c48a1c);box-shadow:0 0 8px rgba(255,216,74,.6)}
.cd-s.ok{color:#fff;background:#2a8a5a}.cd-s.no{color:#cfc4e0;background:rgba(255,255,255,.08);font-size:10px}.cd-s.lk{color:#cfc4e0;background:rgba(255,255,255,.08)}
.cd-lock{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;border-radius:12px;background:rgba(10,6,18,.85);border:1px solid rgba(201,162,74,.6);flex:none}
.cd-lock b{font-size:14px;color:#ffe9a8}
.cd-lkp{position:relative;height:110px;width:110px}
.cd-lkp>img:first-child{height:100%;width:100%;object-fit:contain;filter:grayscale(1) brightness(.4) drop-shadow(0 6px 10px #000)}
.cd-lkp .cd-chain{width:80%;height:80%}
.cd-lkp.rattle .cd-chain{animation:mRattle .45s}
.cd-today{font-size:12px;color:#e8dcc0;text-align:center;flex:none}.cd-today b{font-size:15px;color:#ffe08a}
.cd-rule{text-align:left;line-height:1.6;font-size:11px}
/* ポップアップ */
.cd-big{height:130px;width:180px;margin:4px auto;display:flex;align-items:flex-end;justify-content:center}
.cd-big img{max-height:100%;max-width:100%;object-fit:contain;filter:drop-shadow(0 4px 10px #000)}
.cd-big .cd-dot{width:130px;height:130px}
.cd-tx{max-width:320px;margin:4px auto;line-height:1.5}
.cd-pl{gap:5px}.cd-pl .m-row2{padding:5px 10px}.cd-pl .m-v small{font-size:10px;color:#cfc4e0}
.cd-ms .m-qn .hb-rws{justify-content:flex-start;margin-top:2px}
.cd-tlc b{color:#ffe08a}
.cd-tln{font-size:15px;color:#ffe9a8;text-shadow:0 1px 0 #000,0 0 8px rgba(255,200,80,.6)}
.cd-hot{color:#ffb3c4;font-weight:900}
`;document.head.appendChild(st2);
})();
