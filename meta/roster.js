/* =====================================================================
   キャラの選択と仲間の能力（2026-12-12）  window.CHR
   ・テーマ（トランプ・麻雀・タロット・カラーズ・花札）ごとに、えらべるキャラがいる：
       はじめの姿（前からいたキャラ）／主役（A2 エース・H17 ゴウ・S4 フール・C8 ドリップ・T5 ミナモ）／ガチャの仲間
       （2026-12-12 オーナーが主役を決めなおした。前の主役 H22・S29・C4・T1 はガチャの仲間になった）
   ・持っている仲間：k52_vo（ID の配列）。テーマごとにえらんだキャラ：k52_v_<テーマ>（'base' か ID）
     はじめの姿と主役はいつでも使える。最初にえらばれているのは主役
     （えらんでいた仲間がいなくなったときも主役にもどる）
   ・ゲームのしくみはテーマのまま（セーブ・装備・レベル・k52_fk はテーマごと）。
     変わるのは 名前・絵・紹介・セリフ・必殺カットイン・攻撃とタップの演出・能力
   ・絵（ChatGPT 製・data/chars-*.js が window.__AIBG に入れる）：
       mo_<ID>_idle / _cast / _slash / _hurt（ポーズ）・mo_<ID>_l0..l7（待機アニメ）。T23 の変身後は T23X
       ないときは 自分のポーズ → 自分の idle → テーマの絵（mo_<テーマ>_<ポーズ>）→ CHARS のもとの絵。
       待機アニメがなければ止め絵（ほかのキャラのアニメは使わない）。絵がまったくない仲間は、テーマの絵で代わりに出る
   ・固有能力（ロイヤル・オーダー／ドラ／星詠み／つなぎ／月齢）は はじめの姿だけ（CHR.sig）。
     主役とガチャの仲間はかわりに自分の能力（h）。ゲーム本体から CHR.on('<とき>', …) で呼ぶ：
       start（戦闘のはじめ）・turnA（ターンのはじめ・待つ）・turn（引いたあと）・card（札1枚の効果）・score（役ぜんたい）
       dmg（最後のダメージ）・after（攻撃のあと・待つ）・koiA（こいこいのあと・待つ）・hurt（敵の攻撃を受けた）・end（戦闘のおわり）
       revP（大アルカナが逆位置で来る確率に掛ける数。ステラ S29 は 0）
     card・score・dmg は予想ダメージの計算でも呼ばれるので、ここでは S を変えない
   ・能力の数字の一覧：docs/キャラの能力.md
   ===================================================================== */
(function(){'use strict';
if(typeof CHARS==='undefined'||typeof LS==='undefined')return;
const $=id=>document.getElementById(id);
const AB=()=>{try{return ART.all.bg}catch(e){return {}}};
const has=k=>!!(k&&((window.__AIBG&&window.__AIBG[k])||AB()[k]||(typeof BGPIC!=='undefined'&&BGPIC[k])));
const metaImg=k=>{try{return META.img(k)||''}catch(e){return ''}};
const snd=(n,...a)=>{try{SFX[n](...a)}catch(e){}};
const fxOn=()=>{try{return !!(window.GFX&&GFX.on())}catch(e){return false}};
const pel=()=>{const h=$('hero');const im=h&&h.style.display!=='none'&&h.querySelector('img');if(im&&im.getBoundingClientRect().height>8)return im;return $('player')||$('phpText')};
const gplay=(id,el,th,o)=>{try{if(!fxOn()||!el)return;const r=el.getBoundingClientRect();GFX.play(id,Object.assign({at:el,size:Math.max(160,Math.max(r.width,r.height)*1.15),theme:th||'neutral'},o||{}))}catch(e){}};
const note=(t,col,el,dy)=>{try{floatAt(el||$('phpText'),t,col||'#ffe040',2,dy==null?-50:dy)}catch(e){}};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const inBattle=()=>{try{return !!(S&&S.enemy&&S.hand)}catch(e){return false}};

/* ---------------- はじめの姿（もとのデータをとっておく） ---------------- */
const BASE={};
const BPR={trump:['「五つの運命を、この一太刀に！」','王国いちの剣士になる夢を胸に、札の迷宮の最深部をめざす。'],mahjong:['「その牌、もらったよ」',''],tarot:['「星が、そう告げているわ」',''],colors:['「色も数字も、ノリでつなげ！」',''],hana:['「月が満ちれば、わたしの番」','']};
const MAIN={trump:'A2',mahjong:'H17',tarot:'S4',colors:'C8',hana:'T5'};

/* ---------------- 能力の小道具 ---------------- */
const suitN=(sc,s)=>(sc||[]).filter(c=>c.s===s&&!c.joker).length;/* トランプ：♠0・♥1・♦2・♣3 */
const selSc=()=>{try{const ev=S.sel.length?evaluate(S.sel):null;return ev?ev.scoring:[]}catch(e){return []}};/* 能力の行：いまえらんでいる役の札 */
const leafOf=sc=>(sc||[]).reduce((t,c)=>t+(c.s===3&&!c.joker?(c.r>=11&&c.r<=13?2:1):0),0);/* ロゼ：♣1枚で葉+1・♣の絵札は+2 */
const r1=v=>Math.round(v*10)/10;
const CHAIN=['c2','c3','c4','c5'];/* クロマ：チェイン系の役 */
const tMon=()=>{try{if(!S.tmon0)return 0;return((S.tmon0-1)+Math.max(0,(S.turnNo||0)-(S.tmonB||0)-1))%12+1}catch(e){return 0}};/* ツキ：今月（ターンごとに1月ずつ進む） */
const monName=m=>{try{return m+'月（'+HANA[m].m+'）'}catch(e){return m+'月'}};
const SHOT=['high','pair','two'];/* ノワールの2発目が出る役 */
const DRIP=[['efreeze',2,'凍結'],['eburn',4,'燃焼'],['eshock',2,'麻痺'],['epoison',4,'毒']];/* ドリップ：青・赤・黄・緑 */
const NIJI=[1,1,1.5,2,3];/* ニジ：色の数 → 倍率 */
const GOOD=['handp','bless','clock','cleanse','efreeze','eburn','ecurse','breakShield','coin'];/* アストラ：もう一度出す「よい効果」 */
const isX=(k,c)=>{try{return k===SYSK&&c&&c.id==='T23'&&S&&S.oniT>0}catch(e){return false}};
const rageN=()=>{try{return Math.min(8,Math.floor((S.maxhp-S.hp)/S.maxhp*10+1e-9))}catch(e){return 0}};
const tri=sc=>{const g={};sc.forEach(c=>{const i=MJ_ID(c);g[i]=(g[i]||0)+1});const v=Object.values(g);return{t:v.filter(n=>n>=3).length,p:v.filter(n=>n===2).length}};
const ichi=sc=>sc.length>=3&&sc.every(c=>c.s===sc[0].s)?sc.length*.5:1;
const nijiX=sc=>NIJI[new Set(sc.filter(c=>c.s!==4).map(c=>c.s)).size]||1;
const dripOf=sc=>{const w=sc.filter(c=>c.s===4).length,g=[0,0,0,0];sc.forEach(c=>{if(c.s<4)g[c.s]++});let col=-1,m=0;g.forEach((n,i)=>{if(n>m){m=n;col=i}});const t=col<0?0:m+w;return{col,t,x:t>=4?3:t>=3?1.5:1}};
const majors=sc=>sc.filter(c=>c.s===4&&!c.joker).length;
const pick=a=>a.length?a[Math.random()*a.length|0]:null;
const mini=c=>{try{return SYS().label(c).split('\n')[0].split('：')[0]}catch(e){return ''}};

/* ---------------- キャラ ----------------
   kind: main（主役：はじめから使える）／gacha（仲間：専用召喚で出る）。どちらも自分の能力 h を持つ
   ab: n 名前・d 説明・s ひとこと　sp: 必殺カットイン　th: 攻撃エフェクトの色　fx: 弱い役（Lv3まで）の攻撃エフェクト
   tap: ホームなどのタップ演出（g 文字・c 色）　lines: セリフ（花札は koi も）
   トランプの4人は、スートを1つずつ受けもつ：エース♠・ロゼ♣・ギア♥・ドラグ♦（ノワールはスートなし） */
const R={
 trump:[
  {id:'A2',kind:'main',n:'エース',col:'#ff5060',who:'スート王国の札剣士。赤い髪と♠のレイピア、52枚のトランプで決闘する。負けずぎらいで、強い相手ほど笑ってしまう。',
   pr:['「切り札は、最後までとっておくものさ」','王国いちの決闘者になるため、札の迷宮の最深部をめざす。'],
   ab:{n:'スペードの突き',d:'♠を役に使うと、1枚ごとに倍率+1。♠を3枚以上使うと、敵の防御を破壊する',s:'♠1枚ごとに倍率+1'},
   lines:{in:['決闘の時間だ。札を引け！','スート王国の札剣士、エース。いざ、勝負！','いい手札だ…今日は勝てる気がする！'],atk:['突け、レイピア！','♠の切っ先、受けてみろ！','ショウダウンだ！'],hit:['っ…悪くない一撃だ','まだだ、手札は残ってる！','くっ…ブラフじゃなかったか'],die:['ここで…フォールドか…','次の勝負は…負けない…','王国のみんな…すまない…']},
   sp:{title:'レイピア・ショウダウン',sub:'― 切り札は、この一突きに ―',style:'band_diag',theme:'fire'},fx:'thrust',
   tap:{g:['♠','✦','✕'],c:['#ff5060','#ffffff','#ffd6d6']},
   h:{score(o){const n=suitN(o.scoring,0);o.mult+=n;if(n>=3)o.post.breakShield=1},
      dmg(ev,o){const n=suitN(ev.scoring,0);if(n>=3)o.notes.push('スペードの突き 防御破壊')},
      row(ab){const n=suitN(selSc(),0);ab.appendChild(pill(n?`♠${n}枚 倍率+${n}`:'♠1枚ごとに倍率+1',n>0,'#ffb0b8'));ab.appendChild(pill('♠3枚以上で防御破壊',n>=3,'#ffb0b8'))}}},
  {id:'A15',kind:'gacha',n:'ロゼ',col:'#ff4f7a',who:'スート王国の「クラブの女王」。銀の髪に赤と黒のドレス。四つ葉の庭を育て、絵札たちを従えて気品ある采配で戦う。',
   pr:['「ひざまずきなさい。わたくしの庭の前に」','退屈な宮殿をぬけ出し、自分の目で迷宮の王を見にきた。'],
   ab:{n:'四つ葉の庭',d:'♣を役に使うと、1枚ごとに「葉」+1（♣のJ・Q・Kは+2）。葉はその戦闘のあいだのこり（最大10）、葉1枚ごとに倍率+0.4',s:'♣で葉をそだてて倍率アップ'},
   lines:{in:['クラブの女王、ロゼよ。頭が高いわ','さあ、わたくしを楽しませなさい','わたくしの庭、荒らさないでちょうだい'],atk:['女王の采配よ！','四つ葉よ、しげりなさい！','ひれ伏しなさい！'],hit:['無礼者…！','ドレスに傷をつけたわね…','ふん、少しは骨があるのね'],die:['わたくしが…負ける…？','庭が…枯れていく…','覚えて…いなさい…']},
   sp:{title:'クイーンズ・ワルツ',sub:'― 女王の舞に、ひれ伏しなさい ―',style:'ring_spin',theme:'blood'},th:'blood',
   tap:{g:['♛','♣','✿'],c:['#ffd6e0','#9cf0b0','#f0f0ff']},
   h:{start(){S.leaf=0},end(){S.leaf=0},
      score(o){if(S.leaf>0)o.mult+=r1(S.leaf*.4)},
      dmg(ev,o){if(S.leaf>0)o.notes.push('四つ葉 倍率+'+r1(S.leaf*.4))},
      after(ev){const g=leafOf(ev&&ev.scoring),o=S.leaf||0;if(!g||o>=10)return;S.leaf=Math.min(10,o+g);note(`四つ葉 +${S.leaf-o}${S.leaf>=10?' 満開！':''}`,'#9cf0b0',null,-70)},
      row(ab){const v=S.leaf||0,g=leafOf(selSc());ab.appendChild(pill(`葉 ${v}/10 倍率+${r1(v*.4)}`,v>0,'#9cf0b0'));ab.appendChild(pill(g?`この役で 葉+${Math.min(g,10-v)}`:'♣で葉+1・♣の絵札+2',g>0,'#ffd6e0'))}}},
  {id:'A21',kind:'gacha',n:'ノワール',col:'#a8b4e8',who:'王国の裏通りに住む黒猫の銃士。二丁の短銃と、気まぐれなしっぽ。夜の路地では負け知らず。',
   pr:['「にゃ。二発目は、おまけだよ」','路地に落ちていた不思議な札を追って、迷宮にしのびこんだ。'],
   ab:{n:'二丁拳銃',d:'ハイカード・ペア・ツーペアで攻撃すると、すぐにもう1発撃つ（そのダメージの70%）',s:'弱い役で2発目（70%）'},
   lines:{in:['にゃ。今夜の獲物はキミかい？','黒猫ノワール、参上','路地裏のルールで遊ぼうか'],atk:['バン！ …もう一発！','にゃっはっは！','二丁拳銃、なめるなよ'],hit:['ふぎゃっ！','しっぽを踏んだな…！','にゃ…やるじゃん'],die:['九つの命…あと何個…？','にゃ…眠くなってきた…','ミルク…のみたかった…']},
   sp:{title:'ノクターン・バレット',sub:'― 夜に響く、二発の銃声 ―',style:'split_vs',theme:'dark'},th:'dark',fx:'gunshot',
   tap:{g:['✕','✦','◆'],c:['#c8d0ff','#ffe27a','#7a86b8']},
   h:{dmg(ev,o){if(SHOT.includes(ev.key)&&o.d>0)o.notes.push('二丁拳銃 2発目+70%')},
      async after(ev,dmg){if(!(dmg>0)||!SHOT.includes(ev.key))return;const e=S.enemy;if(!e||e.curhp<=0)return;await wait(240);
        const d=Math.max(1,Math.round(dmg*.7));let real=d;if(e.shield){const ab=Math.min(e.shield,real);e.shield-=ab;real-=ab}e.curhp-=real;
        const sp=$('enemySprite');floatNum(sp,d+'!',WHITE,3);gplay('gunshot',sp,'dark');snd('hit',d,1);shake(6);say(`二丁拳銃！ もう1発 ${d} ダメージ`,'#c8d0ff');render();await wait(300)},
      row(ab){const ev=S.sel.length?evaluate(S.sel):null,on=!!(ev&&SHOT.includes(ev.key));ab.appendChild(pill(on?'2発目が出る！':'2発目：ハイカード・ペア・ツーペア',on,'#c8d0ff'))}}},
  {id:'A22',kind:'gacha',n:'ギア',col:'#e0a848',who:'王国の時計塔で生まれた、からくりの騎士。胸のハートのコアが歯車を回し、受けとめた力をカチリとためて打ち返す。',
   pr:['「カチリ。受けた分は、お返しする」','時計塔の止まった針を動かす部品を探して、迷宮へ。'],
   ab:{n:'ハートの歯車',d:'防御で受けとめたダメージと、♥を役に使った1枚ごとに+10を、歯車にためる（最大60）。歯車は次の攻撃のチップに足して0にもどる',s:'受けた力と♥をチップに'},
   lines:{in:['起動完了。戦闘を開始する','歯車、正常。いつでもいける','カチリ…カチリ…'],atk:['蓄積、解放！','歯車よ、回れ！','計算どおりだ'],hit:['損傷軽微。問題ない','衝撃を…記録した','ギギッ…'],die:['歯車が…止まる…','ゼンマイ…切れ…','再起動…できない…']},
   sp:{title:'クロックワーク・カウンター',sub:'― 受けた痛みは、歯車がおぼえている ―',style:'ring_spin',theme:'earth'},th:'earth',fx:'impact',
   tap:{g:['⚙','✶','♥'],c:['#ffd27a','#c89040','#ff6a8a']},
   h:{start(){S.gear=0},end(){S.gear=0},
      gadd(v,el){const o=S.gear||0,n=Math.min(60,o+v);if(n>o)note('歯車 +'+(n-o),'#ffd27a',el||$('block'),-30);S.gear=n},
      score(o){if(S.gear>0)o.chips+=S.gear},
      dmg(ev,o){if(S.gear>0)o.notes.push('歯車 チップ+'+S.gear)},
      hurt(got,blk){if(blk>0)this.h.gadd.call(this,blk)},
      after(ev){if(S.gear>0){note('歯車 解放！','#ffd27a',$('block'),-30);S.gear=0}const n=suitN(ev&&ev.scoring,1);if(n)this.h.gadd.call(this,n*10,$('phpText'))},
      row(ab){const g=S.gear||0,n=suitN(selSc(),1);ab.appendChild(pill(`歯車 ${g}/60`,g>0,'#ffd27a'));ab.appendChild(pill(n?`♥${n}枚 次の歯車+${n*10}`:'♥1枚で歯車+10',n>0,'#ff9ab0'))}}},
  {id:'A23',kind:'gacha',n:'ドラグ',col:'#ff6a2a',who:'火山の国から来た竜人の剣士。♦の形のうろこにおおわれ、傷つくほど怒りの炎が強くなる。',
   pr:['「傷が深いほど、炎は熱い」','竜の誇りをかけ、迷宮の王に決闘を申しこみにきた。'],
   ab:{n:'竜の逆鱗',d:'減った体力1割ごとに倍率+0.5（最大+4）。♦を役に使うと、1枚ごとに敵を燃焼1。♦の防御は1.5倍（竜のうろこ）',s:'体力が減るほど強い・♦で燃焼'},
   lines:{in:['竜人ドラグ、推参！','かかってこい。焼きつくしてやる','この剣に、竜の炎を'],atk:['燃えろォ！','逆鱗に触れたな！','竜の一太刀、受けてみよ！'],hit:['ぐぅ…効いたぞ…！','いい…もっと来い！','痛みが…炎になる…！'],die:['竜の…炎が…','まだ…燃えたりぬ…','ここまで…か…']},
   sp:{title:'竜炎・逆鱗斬',sub:'― 怒りの炎よ、刃に宿れ ―',style:'flame_back',theme:'fire'},th:'fire',fx:'fire_burst',
   tap:{g:['✹','♦','✦'],c:['#ff7a2a','#ffd04a','#ff3a2a']},
   h:{card(c,f){if(c.s!==2||c.joker)return;f.post.eburn=(f.post.eburn||0)+1;if(f.block)f.block=Math.round(f.block*1.5)},
      score(o){o.mult+=rageN()*.5},
      dmg(ev,o){const n=rageN();if(n)o.notes.push('逆鱗 倍率+'+n*.5)},
      row(ab){const n=rageN(),d=suitN(selSc(),2);ab.appendChild(pill(`逆鱗 倍率+${n*.5}`,n>0,'#ff9a6a'));ab.appendChild(pill(d?`♦${d}枚 燃焼${d}・防御×1.5`:'♦ 燃焼1・防御×1.5',d>0,'#ff9a6a'))}}},
 ],
 mahjong:[
  {id:'H17',kind:'main',n:'ゴウ',col:'#ff5a40',who:'白檀楼の用心棒の拳法家。「中」の牌を拳でたたきつける。同じ牌が3つそろうと、防御ごと打ちくだく。',
   pr:['「牌は、拳で語るもんだ」','強い相手を求めて、迷宮の奥へ修行に来た。'],
   ab:{n:'剛拳',d:'同じ牌3枚以上（刻子）を役に使うと倍率+3と敵の防御を破壊。同じ牌2枚（対子）は1組ごとに倍率+1',s:'刻子で倍率+3・防御破壊'},
   lines:{in:['押忍！ ゴウ、参る！','拳であいさつだ','さあ、打ち合おうぜ'],atk:['剛拳、中ッ！','砕けろォ！','押忍ッ！'],hit:['効かねえな！','いい拳だ…！','まだまだァ！'],die:['オレの拳が…','修行…不足…','師匠…押忍…']},
   sp:{title:'剛拳・三元砕',sub:'― 三つの牌を、拳ひとつで ―',style:'shatter',theme:'fire'},th:'fire',fx:'impact',
   tap:{g:['中','拳','!'],c:['#ff4a3a','#ffd04a','#ffffff']},
   h:{score(o){const g=tri(o.scoring);if(g.t){o.mult+=3*g.t;o.post.breakShield=1}o.mult+=g.p},
      dmg(ev,o){const g=tri(ev.scoring);if(g.t)o.notes.push('剛拳 防御破壊');},
      row(ab){const g=S.sel.length?tri(S.sel):{t:0,p:0};ab.appendChild(pill('刻子 倍率+3・防御破壊',g.t>0,'#ff9a7a'));ab.appendChild(pill('対子 倍率+1',g.p>0&&!g.t,'#ff9a7a'))}}},
  {id:'H22',kind:'gacha',n:'ハク',col:'#bfe0ff',who:'白檀楼に住む白竜の賢者。長いひげと白い衣で、千年のあいだ牌の流れを見てきた。字牌、とくに「白」の牌に竜の力をこめる。',
   pr:['「牌は、流れる水のようなものじゃ」','郷を守る白竜として、迷宮の奥の乱れを正しに向かう。'],
   ab:{n:'白竜の加護',d:'字牌（東南西北白發中）を役に使うと、1枚ごとに倍率+1・チップ+5。「白」の牌は1枚ごとに、さらにダメージ×1.5',s:'字牌で倍率+1・白で×1.5'},
   lines:{in:['白檀楼のハク、卓につこう','ふむ…よい配牌じゃ','千年見てきた流れ、読めぬはずがない'],atk:['ロン。…これも流れじゃ','白竜の息吹、受けよ！','白が乗ったのう'],hit:['ほう…やりおる','この程度、かすり傷よ','流れが…乱れたか'],die:['流局…じゃな…','竜も…眠る時が来たか…','郷の者たちよ…すまぬ…']},
   sp:{title:'白竜の息吹',sub:'― 牌の流れは、竜とともに ―',style:'focus_zoom',theme:'holy'},th:'holy',fx:'wind_cutter',
   tap:{g:['白','竜','✧'],c:['#ffffff','#bfe0ff','#ffe8a0']},
   h:{card(c,f){if(c.s!==3||c.joker)return;f.madd+=1;f.chip+=5;if(c.r===5)f.xm*=1.5},
      dmg(ev,o){const w=ev.scoring.filter(c=>c.s===3&&c.r===5).length;if(w)o.notes.push('白竜 ×'+r1(Math.pow(1.5,w)))},
      row(ab){const sc=selSc(),n=sc.filter(c=>c.s===3).length,w=sc.filter(c=>c.s===3&&c.r===5).length;ab.appendChild(pill(n?`字牌${n}枚 倍率+${n}・チップ+${n*5}`:'字牌1枚ごとに倍率+1・チップ+5',n>0,'#d8ecff'));ab.appendChild(pill(w?`白 ×${r1(Math.pow(1.5,w))}`:'白 ×1.5',w>0,'#ffffff'))}}},
  {id:'H6',kind:'gacha',n:'メイ',col:'#ffe27a',who:'白檀楼の小さな見習い巫女。毎朝、牌にお祈りをする。祈りがとどいた牌は、ほんのり光る。',
   pr:['「この牌に、お祈りしました！」','みんなの幸運を祈るため、勇気を出して迷宮へ。'],
   ab:{n:'祈り牌',d:'ターンのはじめに手札の牌が1枚光る。その牌を役に使うと倍率×2・体力3回復',s:'光る牌で倍率×2'},
   lines:{in:['メイです！ よろしくおねがいします！','お祈り、すませてきました！','こわくない…こわくない…'],atk:['お祈り、とどいて！','えいっ！ 光の牌！','神さま、おねがい！'],hit:['いたっ…！','ま、まだ祈れます…！','うぅ…がんばる…'],die:['お祈り…足りなかった…','ごめんなさい…','もう…ねむい…']},
   sp:{title:'祈り牌・光明',sub:'― ちいさな祈りが、光になる ―',style:'iris_wipe',theme:'holy'},th:'holy',fx:'holy_cross',
   tap:{g:['✧','祈','○'],c:['#fff3b0','#ffe27a','#ffffff']},
   h:{start(){S.pray=null;S.prayT=0},
      turn(){const c=pick(S.hand);S.pray=c;S.prayT=S.turnNo},
      card(c,f){if(c===S.pray&&S.prayT===S.turnNo){f.xm*=2;f.heal+=3}},
      glow(c){return c===S.pray&&S.prayT===S.turnNo?'g-pray':''},
      row(ab){const ok=S.pray&&S.prayT===S.turnNo&&S.hand.includes(S.pray);ab.appendChild(pill(ok?'祈り牌：'+mini(S.pray)+' ×2':'祈り牌：次のターン',!!ok,'#ffe27a'))}}},
  {id:'H16',kind:'gacha',n:'ランファ',col:'#4ad0a0',who:'牌を輪のように舞わせる舞姫。同じ種類の牌だけで舞うとき、その舞はいちばん美しい。',
   pr:['「一色の舞、ごらんあそばせ」','失われた舞の譜を探して、迷宮の奥へ。'],
   ab:{n:'一色の舞',d:'役に使った牌が3枚以上で、ぜんぶ同じ種類（萬子・筒子・索子・字牌）なら、ダメージ×（枚数×0.5）：3枚×1.5・4枚×2・5枚×2.5',s:'一色で ×1.5〜×2.5'},
   lines:{in:['ランファ、舞わせていただきます','今宵の舞台は、ここですのね','牌の輪、ごらんになって'],atk:['一色の舞！','優雅に、散りなさい','舞え、牌たちよ'],hit:['あら…足がもつれましたわ','舞を乱すなんて…','ふふ…やりますのね'],die:['舞が…止まる…','最後の…一礼を…','幕…ですわ…']},
   sp:{title:'一色・牌輪舞',sub:'― 同じ色だけで、舞いきる ―',style:'ring_spin',theme:'nature'},th:'nature',fx:'wind_cutter',
   tap:{g:['萬','筒','索','●'],c:['#4ad0a0','#ffd6e0','#a8ffe0']},
   h:{score(o){o.xm*=ichi(o.scoring)},
      dmg(ev,o){const x=ichi(ev.scoring);if(x>1)o.notes.push('一色の舞 ×'+x)},
      row(ab){const x=S.sel.length?ichi(S.sel):1;ab.appendChild(pill(x>1?'一色の舞 ×'+x:'一色3枚×1.5・4枚×2・5枚×2.5',x>1,'#7ae8c0'))}}},
  {id:'H23',kind:'gacha',n:'リンリン',col:'#7fa8ff',who:'おでこにお札をはった、キョンシーの女の子。たおれても一度だけ起きあがり、やられた分だけ強くなる。',
   pr:['「まだ、たおれてあげないよ」','自分が何者だったのか思い出すため、迷宮をぴょんぴょん進む。'],
   ab:{n:'キョンシーの執念',d:'1戦闘に1回、体力が0になっても体力半分で復活する。攻撃を受けるたびに、次の攻撃の倍率+1（最大+3・攻撃すると0にもどる）',s:'1回復活・やられると倍率+1'},
   lines:{in:['リンリン、ぴょんっと参上！','お札は…はがさないでね','あそぼ、あそぼ！'],atk:['ぴょん、どーん！','おかえし、するね','キョンシーキック！'],hit:['いたくない…いたくないもん','おぼえたからね…','むぅ…！'],die:['お札が…はがれる…','おやすみ…なさい…','また…起きるね…']},
   sp:{title:'執念・百跳',sub:'― たおれても、たおれても ―',style:'afterimage',theme:'dark'},th:'dark',fx:'claw',
   tap:{g:['符','令','✦'],c:['#ffe27a','#7fa8ff','#ff5a5a']},
   h:{start(){S.rev=1;S.grudge=0},
      hurt(got){if(got>0&&(S.grudge||0)<3){S.grudge=(S.grudge||0)+1;note('執念 +1','#b8c8ff',null,-70)}},
      score(o){o.mult+=S.grudge||0},
      dmg(ev,o){if(S.grudge)o.notes.push('執念 倍率+'+S.grudge)},
      after(){S.grudge=0},
      revive(){if(!(S.rev>0))return false;S.rev=0;S.hp=Math.ceil(S.maxhp/2);snd('heal');flash('rgba(160,255,200,.5)');gplay('revive',pel(),'holy');note('復活！','#8f8',null,-40);say('リンリン「まだ、たおれてあげないよ！」 体力半分で復活','#b8ffcf');try{HERO.pose('cast')}catch(e){}return true},
      row(ab){const g=S.grudge||0;ab.appendChild(pill(`執念 倍率+${g}`,g>0,'#b8c8ff'));ab.appendChild(pill(S.rev>0?'復活 のこり1':'復活 使用ずみ',S.rev>0,'#b8ffcf'))}}},
 ],
 tarot:[
  {id:'S4',kind:'main',n:'フール',col:'#d070ff',who:'大アルカナの0番「愚者」の扉から来た道化師。気まぐれに扉を開いて、思いがけない札を手札に呼ぶ。',
   pr:['「さあさあ、どの扉が開くかな？」','扉の向こうの「おもしろいこと」を探して、迷宮で遊んでいる。'],
   ab:{n:'愚者の扉',d:'ターンのはじめ、35%で山札（なければ捨て札）から大アルカナが1枚、手札にくわわる。向きはランダム（3枚に1枚 逆位置）',s:'35%で大アルカナが来る'},
   lines:{in:['道化のフール、開幕だよ！','どの扉から出てきたと思う？','さあ、ショーの時間だ！'],atk:['ジャジャーン！','扉の向こうから、こんにちは！','愚者の一手、どうぞ！'],hit:['おっとっと！','いたた…今のは演出だよ？','笑えない冗談だね！'],die:['幕が…おりる…','次の扉は…どこだろう…','アンコールは…なし、か…']},
   sp:{title:'愚者の大扉',sub:'― 0番目の扉が、いま開く ―',style:'iris_wipe',theme:'cosmic'},th:'cosmic',fx:'dark_vortex',
   tap:{g:['?','!','★'],c:['#d070ff','#ffe27a','#7affd0']},
   h:{start(){S.foolT=0},
      turn(){if(Math.random()>=.35)return;const from=[S.deck,S.discard].find(a=>a&&a.some(c=>c.s===4&&!c.joker));if(!from)return;
        const i=from.findIndex(c=>c.s===4&&!c.joker),c=from.splice(i,1)[0];c.rv=Math.random()<REV_P?1:0;c._ts=performance.now()+400;S.hand.push(c);S.foolT=S.turnNo;
        setTimeout(()=>{say(`愚者の扉！ ${MAJOR[c.r][0]}${c.rv?'（逆位置）':''}が手札に来た`,'#e0a0ff');snd('upgrade')},500)},
      row(ab){const on=S.foolT===S.turnNo;ab.appendChild(pill(on?'愚者の扉 ひらいた！':'愚者の扉 35%',on,'#e0a0ff'))}}},
  {id:'S29',kind:'gacha',n:'ステラ',col:'#9c8cff',who:'星詠みの塔の占星術師。長い黒髪の青年で、大アルカナの声を聞く。彼の手にくる札は、いつも星の正しい向きをむいている。',
   pr:['「星は、もう答えを知っている」','塔の最上階で見た不吉な星を追って、迷宮へ降りてきた。'],
   ab:{n:'星の正位置',d:'大アルカナが逆位置で来ない（いつも正位置）。大アルカナを役に使うと、1枚ごとに倍率+1',s:'逆位置なし・大アルカナで倍率+1'},
   lines:{in:['星が告げていた…ここで会うと','星詠みの塔のステラ。占ってやろう','運命の札は、もう配られている'],atk:['アルカナよ、応えろ！','星の導きのままに','運命は、変えられる'],hit:['…星が乱れたか','星読みが外れたな…','まだ、星は消えていない'],die:['星が…見えない…','これも…運命か…','師よ…すまない…']},
   sp:{title:'星辰の審判',sub:'― 星よ、運命を書きかえろ ―',style:'cosmic',theme:'cosmic'},th:'cosmic',fx:'beam',
   tap:{g:['★','☾','✧'],c:['#9c8cff','#fff3b0','#d8d0ff']},
   h:{revP(){return 0},
      turn(){S.hand.forEach(c=>{if(c.s===4&&c.rv)c.rv=0})},
      card(c,f){if(c.s===4&&!c.joker)f.madd+=1},
      dmg(ev,o){const n=majors(ev.scoring);if(n)o.notes.push('正位置の星 倍率+'+n)},
      row(ab){const n=majors(selSc());ab.appendChild(pill('いつも正位置',true,'#d8d0ff'));ab.appendChild(pill(n?`大アルカナ${n}枚 倍率+${n}`:'大アルカナ1枚ごとに倍率+1',n>0,'#c8b8ff'))}}},
  {id:'S23',kind:'gacha',n:'アストラ',col:'#8aa8ff',who:'星と星のあいだに住む宇宙の精霊。大アルカナが2枚以上そろうと共鳴し、その力をもう一度ひびかせる。',
   pr:['「星たちが、歌っている」','遠い星座から、こぼれた光を集めにやってきた。'],
   ab:{n:'星の共鳴',d:'大アルカナを2枚以上いっしょに使うと、1枚ずつの効果がもう一度出る（よい効果だけ：チップ・倍率・回復・防御・敵への効果など。反動はもう一度は出ない）',s:'大アルカナ2枚以上で効果2回'},
   lines:{in:['……星のアストラ、ここに','あなたの星も、見えている','宇宙は、いつも歌っている'],atk:['共鳴せよ！','星よ、ふたたび！','銀河の一撃'],hit:['星が…ゆらいだ…','ふしぎな痛み…','まだ、光っている'],die:['星に…かえる…','光が…ちっていく…','また…夜空で…']},
   sp:{title:'星の大共鳴',sub:'― 二つの星が、ひとつの歌に ―',style:'cosmic',theme:'cosmic'},th:'cosmic',fx:'beam',
   tap:{g:['✦','✧','★','☆'],c:['#b8c8ff','#d8b8ff','#fff3b0']},
   h:{card(c,f,sc){if(c.s!==4||c.joker||majors(sc)<2)return;const g={chip:0,madd:0,xm:1,heal:0,block:0,post:{}};SYSTEMS.tarot.fx(c,g,sc);
        if(g.chip>0)f.chip+=g.chip;if(g.madd>0)f.madd+=g.madd;if(g.xm>1)f.xm*=g.xm;if(g.heal>0)f.heal+=g.heal;if(g.block>0)f.block+=g.block;
        for(const k of GOOD)if(g.post[k]){const v=g.post[k];f.post[k]=typeof v==='number'?(f.post[k]||0)+v:v}},
      dmg(ev,o){if(majors(ev.scoring)>=2)o.notes.push('星の共鳴 ×2回')},
      row(ab){const n=majors(S.sel);ab.appendChild(pill(n>=2?`共鳴！ 大アルカナ${n}枚`:'大アルカナ2枚以上で効果2回',n>=2,'#b8c8ff'))}}},
  {id:'S13',kind:'gacha',n:'ミネル',col:'#d8b070',who:'星詠みの塔の図書館に住む、ふくろうの少女。めがねの奥の目は、山札の先まで見とおす。',
   pr:['「次の札、もう見えています」','塔の禁書にのっていた迷宮の地図を、たしかめにきた。'],
   ab:{n:'梟の目',d:'捨てて引き直すが1回ふえる。山札の次の3枚が見える。逆位置の反動（体力・呪い・燃焼・手札-）が半分（切り上げ）',s:'山札の次の3枚が見える'},
   lines:{in:['ミネルです。…観察を始めます','次の札は…なるほど','ほう、ほう'],atk:['計算どおりです','見えていました','知識は力なり、です'],hit:['想定外です…','めがねが…ずれました','ほう…記録しておきます'],die:['データが…足りません…','本を…返しに…いかなきゃ…','ほう…']},
   sp:{title:'梟の千里眼',sub:'― 運命の先まで、見とおす ―',style:'focus_zoom',theme:'wind'},th:'wind',fx:'wind_cutter',
   tap:{g:['◎','✧','❖'],c:['#e8c890','#fff3b0','#c8a070']},
   h:{start(){S.discards+=1},
      card(c,f){if(c.s!==4||!c.rv)return;const P=f.post;for(const k of ['selfdmg','selfcurse','selfburn','shrink'])if(P[k]>0)P[k]=Math.ceil(P[k]/2)},
      row(ab){ab.appendChild(pxText('次の札',{size:12,scale:2,color:'#e8c890'}));const nx=(S.deck||[]).slice(-3).reverse();
        nx.forEach(c=>{const im=document.createElement('img');try{im.src=sysCardURL(Object.assign({},c,{rv:0}))}catch(e){}im.className='ordc vs-nx';im.title=mini(c)+'（向きは引いたときに決まる）';ab.appendChild(im)});
        if(!nx.length)ab.appendChild(pxText('（山札なし）',{size:12,scale:2,color:'#998'}))}}},
 ],
 colors:[
  {id:'C8',kind:'main',n:'ドリップ',col:'#5ee07a',who:'絵の具をしたたらせる、緑の髪の路地裏アーティスト。同じ色をかさねるほど、絵の具は敵にしみこむ。',
   pr:['「同じ色を、かさねて、かさねて」','街の壁をぜんぶ自分の絵にするため、まずは迷宮の壁から。'],
   ab:{n:'したたる絵の具',d:'同じ色（ワイルドもその色に数える）を3枚使うと×1.5、4枚以上で×3。さらに3枚以上なら、その色で敵に：青→凍結2・赤→燃焼4・黄→麻痺2・緑→毒4',s:'同じ色で ×3と状態異常'},
   lines:{in:['ドリップ参上。壁はどこだい？','いい色、もらってくぜ','かさね塗り、始めるか'],atk:['したたれ！','かさねて…ブチまけろ！','アートは爆発だぜ'],hit:['おっと、絵の具がはねた','いい刺激だ','チッ…下地がくずれた'],die:['作品…未完成…','色が…にごる…','サインだけ…のこしとく…']},
   sp:{title:'ドリップ・アート',sub:'― かさねた色が、したたり落ちる ―',style:'ink_brush',theme:'poison'},th:'poison',fx:'water_splash',
   tap:{g:['●','●','✦'],c:['#5ee07a','#2a9bff','#ffd21a'],dy:26},
   h:{score(o){const d=dripOf(o.scoring);o.xm*=d.x;if(d.t>=3&&d.col>=0){const[k,v]=DRIP[d.col];o.post[k]=(o.post[k]||0)+v}},
      dmg(ev,o){const d=dripOf(ev.scoring);if(d.x>1)o.notes.push(`絵の具 ×${d.x}・${DRIP[d.col][2]}`)},
      row(ab){const d=dripOf(S.sel);ab.appendChild(pill(d.x>1?`同じ色${d.t}枚 ×${d.x}・${DRIP[d.col][2]}`:'同じ色3枚×1.5・4枚×3',d.x>1,'#9cf0b0'))}}},
  {id:'C19',kind:'gacha',n:'ニジ',col:'#ff9ae0',who:'クロマシティの、虹色の髪の女の子。色がたくさん集まるほど、虹の橋は大きく、強くなる。',
   pr:['「ぜんぶの色、つなげちゃお！」','雨あがりの空にかかる「消えない虹」を探している。'],
   ab:{n:'虹の架け橋',d:'役に使った札の色の種類（ワイルドはのぞく）で倍率がかわる：2色×1.5・3色×2・4色×3',s:'色の種類で ×3まで'},
   lines:{in:['ニジだよ！ 虹、かけちゃうよ！','いろんな色、あつまれー！','雨のあとは、虹の時間！'],atk:['レインボー・ブリッジ！','いっぱいの色で、ドーン！','虹色、全開！'],hit:['あっ、色がにじんじゃう！','いたた…','まだまだ、晴れるもん！'],die:['虹が…きえちゃう…','雨…やまないね…','またね…空で…']},
   sp:{title:'レインボー・アーチ',sub:'― 七色の橋が、空をわたる ―',style:'band_diag',theme:'holy'},th:'holy',fx:'beam',
   tap:{g:['●'],c:['#ff3b3b','#ff9a2a','#ffd21a','#2ec85a','#2a9bff','#6a4aff','#c84aff'],n:7},
   h:{score(o){o.xm*=nijiX(o.scoring)},
      dmg(ev,o){const x=nijiX(ev.scoring);if(x>1)o.notes.push('虹 ×'+x)},
      row(ab){const n=new Set(S.sel.filter(c=>c.s!==4).map(c=>c.s)).size,x=NIJI[n]||1;ab.appendChild(pill(x>1?`虹 ${n}色 ×${x}`:'2色×1.5・3色×2・4色×3',x>1,'#ffc8f0'))}}},
  {id:'C4',kind:'gacha',n:'クロマ',col:'#4cc8ff',who:'クロマシティの小さな絵かき。パレットと大きな筆で、札から札へ線をつないで、らくがきのように描きあげる。好きな色は「ぜんぶ」。',
   pr:['「ぜんぶの色で、描いちゃえ！」','街の色がぬすまれた事件を追って、迷宮にとびこんだ。'],
   ab:{n:'らくがきチェイン',d:'チェイン系の役（チェイン2〜5）で攻撃すると、つないだ札1枚ごとに倍率+1。チェイン5なら、さらに体力5回復',s:'チェインで1枚ごとに倍率+1'},
   lines:{in:['クロマ、参上！ きょうは何色にしよっかな','いい色してるね、キミ！','パレットの準備、ばっちり！'],atk:['ぬりぬり…ドーン！','つなげて、つなげて、えいっ！','カラーズ！ 完成！'],hit:['わわっ、絵の具がこぼれた！','いったーい！','まだ下描きだもん！'],die:['キャンバスが…まっしろ…','もっと…描きたかったな…','ママ…ごめん…']},
   sp:{title:'パレット・ドリーム',sub:'― 世界を、ぜんぶの色で ―',style:'ring_spin',theme:'water'},th:'water',fx:'water_splash',
   tap:{g:['✎','●','〜'],c:['#4cc8ff','#ff5a5a','#ffd21a','#2ec85a']},
   h:{score(o){if(!CHAIN.includes(o.key))return;o.mult+=o.scoring.length;if(o.key==='c5')o.heal+=5},
      dmg(ev,o){if(CHAIN.includes(ev.key))o.notes.push('らくがきチェイン 倍率+'+ev.scoring.length)},
      row(ab){let ev=null;try{ev=S.sel.length?evaluate(S.sel):null}catch(e){}const on=!!(ev&&CHAIN.includes(ev.key));
        ab.appendChild(pill(on?`チェイン${ev.scoring.length} 倍率+${ev.scoring.length}${ev.key==='c5'?'・体力+5':''}`:'チェインで1枚ごとに倍率+1',on,'#9ce0ff'))}}},
 ],
 hana:[
  {id:'T5',kind:'main',n:'ミナモ',col:'#7fe0ff',who:'湖の水面に立つ、白い衣の神職。水鏡にうつした「こいこい」は、体力を減らされても半分のこる。',
   pr:['「水面は、すべてをうつします」','里の湖が濁った理由をたしかめに、迷宮の水源へ向かう。'],
   ab:{n:'水鏡',d:'こいこい中に敵の番で体力が減っても、ためた回数が半分（切り上げ）のこる。こいこいをためた勝負を打つと体力6回復',s:'こいこいが消えにくい'},
   lines:{in:['ミナモと申します。水のごとく','水面が…さわいでいますね','静かに、まいりましょう'],atk:['水鏡よ、うつせ','波紋、ひろがれ','清めの一撃'],hit:['水面が…ゆれました','まだ、濁ってはいません','…静まりなさい'],die:['水が…ひいていく…','湖に…かえります…','どうか…澄んだままで…'],koi:['こいこい。水鏡にうつしておきます','もう少し、ためましょう','波は、まだ高くなります']},
   sp:{title:'水鏡・月映し',sub:'― 水面にうつる、もうひとつの月 ―',style:'iris_wipe',theme:'water'},th:'water',fx:'water_splash',
   tap:{g:['◯','～','✧'],c:['#7fe0ff','#c8f4ff','#ffffff']},
   h:{koiKeep(n){return Math.ceil(n/2)},
      after(){if(S.lastKx>0){heal(6);note('水鏡 体力+6','#8ef',null,-70)}},
      row(ab){ab.appendChild(pill(S.koi>0?'水鏡：減っても半分のこる':'水鏡：こいこいが消えにくい',S.koi>0,'#8ef'))}}},
  {id:'T1',kind:'gacha',n:'ツキ',col:'#ff7aa8',who:'月影の里の花札使い。桃色の着物の少女で、十二か月の札で季節をあやつる。めぐる月の札を、いちばん美しく咲かせる。',
   pr:['「月が満ちたら、わたしの番」','里に咲かなくなった桜をとりもどすため、迷宮をのぼる。'],
   ab:{n:'十二月の巡り',d:'戦闘のはじめに「今月」がランダムで決まり、ターンごとに1月→2月…と進む（12月の次は1月）。今月の札を役に使うと、1枚ごとに倍率+2（光札なら+4）',s:'今月の札で倍率+2'},
   lines:{in:['月影の里のツキ、参ります','今宵の月は…わたしの味方','花も月も、ぜんぶ見ていてね'],atk:['花よ、月よ、舞って！','こいこい…ううん、ここで勝負！','季節の巡り、受けてみて！'],hit:['きゃっ…着物がよごれちゃう','まだ、だいじょうぶ…','むぅ…油断しちゃった'],die:['月が…欠けていく…','里のみんな…ごめんね…','また…満月の夜に…'],koi:['こいこい！','まだまだ…こいこい！','もうちょっとだけ、欲ばっちゃお','来月まで、待とうかな']},
   sp:{title:'月華・花吹雪',sub:'― 満ちる月に、桜が舞う ―',style:'ink_brush',theme:'holy'},th:'holy',
   tap:{g:['✿','☾','❀'],c:['#ff9ac0','#fff3b0','#ffd6e6']},
   h:{start(){S.tmon0=1+(Math.random()*12|0);S.tmonB=S.turnNo||0},end(){S.tmon0=0},
      card(c,f){const m=tMon();if(m&&c.r===m&&!c.joker)f.madd+=c.s===0?4:2},
      dmg(ev,o){const m=tMon();if(!m)return;const v=ev.scoring.reduce((t,c)=>t+(c.r===m?(c.s===0?4:2):0),0);if(v)o.notes.push('十二月の巡り 倍率+'+v)},
      glow(c){const m=tMon();return m&&c.r===m?'g-mon':''},
      row(ab){const m=tMon();ab.appendChild(pill(m?'今月：'+monName(m):'今月：つぎの戦闘で決まる',!!m,'#ffb0d0'));if(m)ab.appendChild(pxText('今月の札 倍率+2・光+4',{size:12,scale:2,color:'#ffc8e0'}))}}},
  {id:'T21',kind:'gacha',n:'ポンタ',col:'#d0a060',who:'月影の里のいたずらたぬき。葉っぱを頭にのせると、手札の1枚がどんな札にも化ける。',
   pr:['「ぽん！ どの札に化けよっか？」','おいしいものと楽しいことを探して、迷宮にまぎれこんだ。'],
   ab:{n:'化け札',d:'ターンのはじめに手札の1枚が「化け札」になる。化け札は、役がいちばん強くなる札（どの月・どの種類にも）に化ける',s:'1枚がなんにでも化ける'},
   lines:{in:['ぽんっ！ ポンタだよ！','化かしあい、しよっか','葉っぱ、よし！'],atk:['ぽんぽこ、どーん！','化けたよ！ びっくりした？','たぬき流、勝負！'],hit:['いてて、しっぽが…','化けの皮が…！','ぽこぉ…'],die:['化けるの…失敗…','おなか…すいた…','ぽん…'],koi:['こいこい！ 化かしてやる','まだまだ化けるよ','ぽんぽこ、こいこい！']},
   sp:{title:'化け札・百変化',sub:'― どの札にでも、化けてみせる ―',style:'manga_panels',theme:'nature'},th:'nature',
   tap:{g:['葉','✿','?'],c:['#7ad04a','#d0a060','#ffe27a']},
   h:{start(){S.bake=null},
      turn(){const c=pick(S.hand);if(c){c._bake=S.turnNo;S.bake=c}},
      wild(cards){return cards.find(c=>c===S.bake&&c._bake===S.turnNo)||null},
      glow(c){return c===S.bake&&c._bake===S.turnNo?'g-bake':''},
      row(ab){const ok=S.bake&&S.bake._bake===S.turnNo&&S.hand.includes(S.bake);ab.appendChild(pill(ok?'化け札：'+mini(S.bake):'化け札：次のターン',!!ok,'#c8f0a0'))}}},
  {id:'T23',kind:'gacha',n:'イブキ',col:'#ff5a3a',who:'太鼓をかかえた鬼の子。戦うほど「鬼気」がたまり、満ちると鬼神の姿になって大暴れする。',
   pr:['「ドン！ 鬼の太鼓、聞かせてやる！」','角が生えてきた理由を知るため、迷宮の奥の鬼の祭りをめざす。'],
   ab:{n:'鬼化',d:'攻撃（+25）・こいこい（+15）・受けたダメージ（×2、1回30まで）で「鬼気」がたまる。100になると次のターンのはじめに「鬼神イブキ」に変身：3ターンのあいだ、与えるダメージ×3・受けるダメージ半分・毎ターン体力8回復',s:'鬼神に変身してダメージ×3'},
   lines:{in:['ドンドン！ イブキだぞ！','鬼の子だって、強いんだからな','太鼓のリズムで、いくぞ！'],atk:['ドン！ ドドン！','鬼の一発だ！','どりゃああ！'],hit:['いってえ！ …でも鬼気がたまる！','まだまだ！','むかっ…！'],die:['太鼓…やぶれた…','鬼でも…負けるのか…','おっかあ…'],koi:['こいこい！ ドン！','もっとためるぞ！','鬼気がふくらむ…！']},
   linesX:{atk:['鬼神の太鼓、鳴りやまぬ！','ひれ伏せ！','百鬼夜行だ！'],hit:['効かぬ！','その程度か！'],koi:['まだだ…まだためる！']},
   sp:{title:'鬼太鼓・乱れ打ち',sub:'― 鬼の太鼓が、山をゆらす ―',style:'flame_back',theme:'fire'},
   spX:{title:'鬼神・百鬼夜行',sub:'― 鬼神の太鼓、天地をゆるがす ―',style:'finisher_black',theme:'blood'},nX:'鬼神イブキ',th:'fire',fx:'impact',
   tap:{g:['鬼','ドン','✹'],c:['#ff5a3a','#ffd04a','#ffffff']},
   h:{start(){S.oni=0;S.oniT=0},end(){S.oni=0;S.oniT=0},
      gain(v,why){if(S.oniT>0||v<=0)return;const o=S.oni||0;S.oni=Math.min(100,o+v);if(S.oni>o)note(`鬼気+${S.oni-o}${S.oni>=100?' 満タン！':''}`,'#ff9a6a',null,-90)},
      async turnA(){if(S.oniT>0){S.oniT--;if(S.oniT>0){heal(8);note('鬼神 再生+8','#ff9a7a',null,-70)}else{flash('rgba(255,255,255,.4)');gplay('dissolve',pel(),'fire');say('鬼化がとけた……イブキにもどった','#fca');try{HERO.show()}catch(e){}}return}
        if((S.oni||0)>=100){S.oni=0;S.oniT=3;await oniOn()}},
      after(ev,dmg){if(dmg>0)this.h.gain.call(this,25)},
      koiA(){this.h.gain.call(this,15)},
      hurt(got){if(got>0)this.h.gain.call(this,Math.min(30,got*2))},
      dmg(ev,o){if(S.oniT>0&&o.d>0){o.d*=3;o.notes.push('鬼神 ×3')}},
      hurtV(v){return S.oniT>0?v/2:v},
      row(ab){if(S.oniT>0){ab.appendChild(pill(`鬼神 のこり${S.oniT}ターン`,true,'#ff7a5a'));ab.appendChild(pxText('×3・被ダメ半分・再生8',{size:12,scale:2,color:'#ffb08a'}));return}
        const v=S.oni||0,g=document.createElement('span');g.className='vs-gauge';g.title='鬼気：攻撃+25・こいこい+15・受けたダメージ×2。100で鬼神に変身';g.innerHTML=`<i style="width:${v}%"></i>`;
        ab.appendChild(pxText('鬼気',{size:12,scale:2,color:'#ff9a6a'}));ab.appendChild(g);ab.appendChild(pxText(v>=100?'次のターン 変身！':v+'/100',{size:12,scale:2,color:v>=100?'#ffe040':'#ffb08a'}))}}},
 ]};
/* 鬼神降臨（イブキの変身）：カットイン＋コードのエフェクト。絵は mo_T23X_idle（なければイブキ） */
async function oniOn(){snd('combo',9);flash('rgba(255,60,20,.5)');shake(16);gplay('charge',pel(),'fire');
  const pk=CHARS.hana.img;let ok=false;
  try{ok=!!(window.GFX&&await GFX.cutin('flame_back',{pic:pk,title:'鬼神降臨',sub:'― 太鼓よ、鬼の血を呼べ ―',theme:'fire'}))}catch(e){}
  if(!ok)try{await Promise.race([cutIn(pk,'鬼神降臨','― 鬼神イブキ ―'),wait(2600)])}catch(e){}/* 画面が描かれていないとき（裏のタブ）でも止まらないように */
  try{HERO.show()}catch(e){}gplay('explosion',pel(),'fire');gplay('aura',pel(),'fire',{delay:220});shake(12);flash('rgba(255,120,40,.35)');
  say('鬼神イブキ降臨！ 3ターンのあいだ ダメージ×3・受けるダメージ半分・毎ターン体力8回復','#ff8a6a');try{render()}catch(e){}}

/* ---------------- 持ち物とえらんだキャラ ---------------- */
const ALL={};for(const k in R)R[k].forEach(c=>{c.k=k;ALL[c.id]=c});
let ownC={raw:null,set:new Set()};
const ownSet=()=>{const raw=LS.get('k52_vo');if(raw!==ownC.raw){let a=[];try{a=JSON.parse(raw||'[]')}catch(e){}ownC={raw,set:new Set(Array.isArray(a)?a.filter(x=>typeof x==='string'):[])}}return ownC.set};
const baseEnt=k=>({id:'base',kind:'base',k,get n(){return BASE[k].n},get col(){return BASE[k].col}});
const BE={};

const CHR=window.CHR={R,ALL,MAIN,BASE,
  /* 2026-12-12 オーナー「最初のやつ（はじめの姿）はもういらない」：えらべるのは主役とガチャの仲間だけ */
  list(k){k=k||SYSK;return R[k]&&R[k].length?[...R[k]]:[BE[k]]},
  byId(id){return ALL[id]||null},
  isOwned(c){if(!c)return false;return c.kind!=='gacha'||ownSet().has(c.id)},
  ownedOf(k){return this.list(k).filter(c=>this.isOwned(c))},
  lockedOf(k){return (R[k]||[]).filter(c=>c.kind==='gacha'&&!this.isOwned(c))},
  cur(k){k=k||SYSK;if(!R[k])return BE[k]||{id:'base',kind:'base',k};const id=LS.get('k52_v_'+k)||MAIN[k];if(id==='base')return ALL[MAIN[k]];/* はじめの姿をえらんでいたセーブは主役にもどす */const c=ALL[id];return c&&c.k===k&&this.isOwned(c)?c:ALL[MAIN[k]]},
  /* 冒険中のテーマは、その冒険が終わるまで変えられない（戦闘の途中で能力が入れかわらないように） */
  canSet(k){try{return !(META.inRun&&k===SYSK)}catch(e){return true}},
  set(k,id){if(id==='base'&&R[k]&&R[k].length)return false;/* 2026-12-12 はじめの姿はもう えらべない */const c=id==='base'?BE[k]:ALL[id];if(!c||(c.k&&c.k!==k)||!this.isOwned(c)||!this.canSet(k))return false;LS.set('k52_v_'+k,id);this.faces();return true},
  own(id,on){const s=new Set(ownSet());if(on===false)s.delete(id);else s.add(id);LS.set('k52_vo',JSON.stringify([...s]))},
  /* 専用召喚の SSR：まだ仲間になっていないキャラを1人（かぶらない） */
  give(k){const c=pick(this.lockedOf(k));if(!c)return null;this.own(c.id);this.faces();return c},
  drop(k){return this.give(k)},dropOk(k){return this.lockedOf(k).length>0},
  /* ---- 2026-12-13 夜 ピースと★ランク（オーナー「キャラが当たって、かぶったらピース。ピースがそろって評価が上がる。キャラごとに5レベル」）----
     ・専用召喚の SSR でこの世界のキャラ（主役・仲間）が出る：まだいない仲間 → 仲間に（★1）／もういるキャラ → そのキャラのピース ×DUP（k52_vpc：{ID:数}）
     ・ピースで ★1→★5（k52_vrk：{ID:★}）。★ごとに、そのキャラで戦うときの 最大HP と 攻撃（ダメージ%）が上がる（HUB.stats → CHR.rkStats）
     ・前の「ピース50こで仲間にする」はやめた。¥3,600 で仲間にするのは そのまま（META.confirm：テスト中は支払いなし）
     ・仲間になると、そのテーマ（職業）は 塔の階を待たずに すぐ使える（META.locked は meta/frames.js）
     数字は はじめの案（docs/アップデート_ガチャとダンジョン.md） */
  YEN:3600,DUP:10,RKMAX:5,
  RKC:[0,10,20,30,40],/* ★n → ★n+1 に使うピース（RKC[n]）。★5まで ぜんぶで100こ＝かぶり10回 */
  RKB:[null,{hp:0,atk:0},{hp:4,atk:2},{hp:8,atk:4},{hp:14,atk:7},{hp:20,atk:10}],/* ★ごとの合計（最大HP・攻撃%） */
  rkAll(){let o={};try{o=JSON.parse(LS.get('k52_vrk')||'{}')||{}}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:{}},
  rank(id){const c=ALL[id];if(!c||!this.isOwned(c))return 0;return Math.max(1,Math.min(this.RKMAX,Math.floor(+this.rkAll()[id]||1)))},
  pcNeed(id){const r=this.rank(id);return r&&r<this.RKMAX?this.RKC[r]:0},
  canRank(id){const n=this.pcNeed(id);return n>0&&this.pc(id)>=n},
  rankUp(id){if(!this.canRank(id))return 0;this.addPc(id,-this.pcNeed(id));const o=this.rkAll(),v=this.rank(id)+1;o[id]=v;LS.set('k52_vrk',JSON.stringify(o));return v},
  /* いまのキャラの★の分（HUB.stats が足す） */
  rkStats(k){const c=this.cur(k);return c&&c.kind!=='base'?this.RKB[this.rank(c.id)]||null:null},
  stars(id){const r=this.rank(id);return '★'.repeat(r)+'☆'.repeat(this.RKMAX-r)},
  /* 専用召喚の SSR：この世界のキャラ（主役・仲間）から1人。まだいない仲間 → 仲間に／もういる → ピース */
  pool(k){return (R[k]||[]).filter(c=>c.kind==='main'||c.kind==='gacha')},
  roll(k){const c=pick(this.pool(k));if(!c)return null;if(!this.isOwned(c)){this.own(c.id);this.faces();return{c,isNew:true}}this.addPc(c.id,this.DUP);return{c,isNew:false,n:this.DUP}},
  pcAll(){let o={};try{o=JSON.parse(LS.get('k52_vpc')||'{}')||{}}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:{}},
  pc(id){return Math.max(0,Math.floor(+this.pcAll()[id]||0))},
  addPc(id,n){const o=this.pcAll();o[id]=Math.max(0,this.pc(id)+Math.floor(+n||0));LS.set('k52_vpc',JSON.stringify(o));return o[id]},
  /* ¥3,600 で買う（テスト中は実際の支払いなし：META.confirm） */
  buy(id,after){const c=ALL[id];if(!c||c.kind!=='gacha'||this.isOwned(c))return;
    META.confirm({id:'vc_'+id,n:`${c.n}（${CHARS[c.k].t}の仲間）`,ic:has('mo_'+id+'_idle')?'mo_'+id+'_idle':BASE[c.k].img,yen:this.YEN,own:()=>this.isOwned(c),
      buy:()=>{if(this.isOwned(c))return;this.own(id);this.faces();snd('upgrade');try{window.UNLK&&setTimeout(()=>UNLK.check(),400)}catch(e){}if(after)setTimeout(after,950)}})},
  /* キャラの画面（2026-12-13 夜）：まだいない仲間 → ¥3,600 で仲間に（ChatGPT の金のボタン bt_gold）／いるキャラ → ★ランク・ピース・★を上げる（bt_pink） */
  getPop(id,after){const c=ALL[id];if(!c)return null;const k=c.k,own=this.isOwned(c),a=this.abOf(c);imgCSS();
    const body=()=>{if(!this.isOwned(c))return `<div class="vs-bs"><button class="m-buy vs-yen" data-a="yen">¥${this.YEN.toLocaleString()}で仲間にする</button></div>
<div class="vs-gn">専用召喚（${CHARS[k].t}）の SSR で出る。仲間になると${CHARS[k].t}は すぐ使える<br>${window.UNLK?'仲間になると 解禁ボーナス：'+UNLK.txt('chr')+'（全キャラ・ずっと）':''}</div>`;
      const r=this.rank(id),n=this.pc(id),N=this.pcNeed(id),b=this.RKB[r]||{},b2=this.RKB[r+1];
      return `<div class="vs-rk"><b>${this.stars(id)}</b><span>★${r}${r>=this.RKMAX?'（最大）':''}　最大HP <em>+${b.hp||0}</em>・攻撃 <em>+${b.atk||0}%</em></span></div>
${N?`<div class="vs-pb"><span>ピース</span><div class="vs-bar"><i style="width:${Math.min(100,n/N*100)}%"></i></div><b>${n}/${N}</b></div>
<div class="vs-bs"><button class="m-buy vs-rkb" data-a="rk"${n>=N?'':' disabled'}>${n>=N?`★${r+1}に上げる<small>最大HP+${b2.hp}・攻撃+${b2.atk}%</small>`:`★${r+1}まで ピースあと${N-n}こ`}</button></div>`:`<div class="vs-gn">★${this.RKMAX}（最大）・ピース ${n}こ</div>`}
<div class="vs-gn">専用召喚（${CHARS[k].t}）で${esc(c.n)}がかぶると ピース×${this.DUP}。★は${esc(c.n)}で戦うときに効く</div>`};
    const d=META.pop(`<div class="m-t">${esc(c.n)}<small class="vs-pt">${CHARS[k].t}</small></div><div class="vs-gp${own?'':' lk'}" style="--vc:${c.col}"><img src="${this.thumb(c,k)}" alt=""></div>
${a?`<div class="vs-ab"><b>${esc(a.n)}</b>${esc(a.d)}</div>`:''}<div class="vs-body">${body()}</div>`,
      x=>{const bind=()=>{const y=x.querySelector('[data-a=yen]'),r=x.querySelector('[data-a=rk]');
        if(y)y.onclick=()=>{try{META.sfx()}catch(z){}x.remove();this.buy(id,after)};
        if(r)r.onclick=()=>{const v=this.rankUp(id);if(!v){snd('deselect');return}snd('upgrade');x.querySelector('.vs-body').innerHTML=body();bind();
          try{if(window.GFX&&GFX.on())GFX.play('levelup',{at:x.querySelector('.vs-rk'),size:220})}catch(z){}
          try{HUB.toast(`${c.n} ★${v}！ 最大HP+${this.RKB[v].hp}・攻撃+${this.RKB[v].atk}%`)}catch(z){}if(after)after('rk')}};bind()});
    d.classList.add('vs-pop');return d},
  /* 固有能力（テーマのもとの能力）は はじめの姿だけ。主役と仲間は自分の能力 */
  sig(k){return this.cur(k).kind==='base'},
  abOf(c){return c&&c.kind!=='base'&&c.ab?c.ab:null},
  ab(k){const c=this.cur(k),a=this.abOf(c);return a||{n:(BASE[k||SYSK].abil||[])[0],d:(BASE[k||SYSK].abil||[])[1],s:(BASE[k||SYSK].abil||[])[0]}},
  pr(k){const c=this.cur(k);return c.kind==='base'?(BPR[k]||['','']):c.pr},
  /* 絵のキー：自分のポーズ → 自分の idle → テーマの絵。待機アニメ（l0..）は自分のだけ（なければ null＝止め絵） */
  mo(k,p){k=k||SYSK;const c=this.cur(k),x=isX(k,c);const ids=(x?['T23X']:[]).concat(c.kind==='base'?[]:[c.id]).filter(i=>has('mo_'+i+'_idle'));
    if(!ids.length)return 'mo_'+k+'_'+p;
    if(/^l\d+$/.test(p)){const i=ids.find(i=>has('mo_'+i+'_l0'));return i&&has('mo_'+i+'_'+p)?'mo_'+i+'_'+p:null}
    for(const i of ids)if(has('mo_'+i+'_'+p))return 'mo_'+i+'_'+p;
    return 'mo_'+ids[0]+'_idle'},
  field(k,f){const c=this.cur(k),B=BASE[k];if(c.kind==='base')return B[f];
    if(f==='img'){if(isX(k,c)&&has('mo_T23X_idle'))return 'mo_T23X_idle';return has('mo_'+c.id+'_idle')?'mo_'+c.id+'_idle':B.img}
    if(f==='n')return isX(k,c)&&c.nX?c.nX:c.n;
    return c[f]!=null?c[f]:B[f]},
  abil(k){const a=this.abOf(this.cur(k));return a?[a.n,a.d]:BASE[k].abil},
  lines(k){const c=this.cur(k),B=BASE[k].lines;if(c.kind==='base'||!c.lines)return B;const o=Object.assign({},B,c.lines);if(isX(k,c)&&c.linesX)Object.assign(o,c.linesX);return o},
  sp(k){const c=this.cur(k),B=BASE[k].sp;if(c.kind==='base')return B;if(isX(k,c)&&c.spX)return c.spX;return c.sp||B},
  royalPic(){const im=CHARS.trump.img;return im==='ch_ace'&&has('ace_cut')?'ace_cut':im},
  /* ---- ゲームから呼ぶ ---- */
  _h(n){const c=this.cur(SYSK);return c&&c.h&&c.h[n]?[c,c.h[n]]:null},
  err(n,e){if(this._e&&this._e[n])return;(this._e=this._e||{})[n]=1;console.error('CHR.'+n,e);try{OPSBOOT.log('error','CHR.'+n+': '+(e&&e.message),'roster.js')}catch(x){}},
  on(n,...a){if(n==='start'){this._e=null;this.faces()}const x=this._h(n);if(!x)return;try{return x[1].apply(x[0],a)}catch(e){this.err(n,e)}},
  async onA(n,...a){const x=this._h(n);if(!x)return;try{return await x[1].apply(x[0],a)}catch(e){this.err(n,e)}},
  revive(){try{if(!(S.hp<=0))return false}catch(e){return false}const r=this.on('revive');if(r)try{render()}catch(e){}return !!r},
  wild(cards){return this.on('wild',cards)||null},
  glow(c){return this.on('glow',c)||''},
  koiKeep(n){return this.on('koiKeep',n)||0},
  hurtV(v){const r=this.on('hurtV',v);return typeof r==='number'&&isFinite(r)?r:v},
  revP(){const r=this.on('revP');return typeof r==='number'&&isFinite(r)?r:1},
  row(ab){this.on('row',ab)},
  atkTheme(){const c=this.cur(SYSK);if(isX(SYSK,c))return 'blood';return c.kind!=='base'?c.th||null:null},
  atkFx(ev,lv){const c=this.cur(SYSK);if(isX(SYSK,c))return lv<=5?'explosion':null;return c.fx&&lv<=3?c.fx:null},
  allText(){let t='鬼神降臨イブキ';for(const id in ALL){const c=ALL[id];[c.sp,c.spX].forEach(s=>{if(s)t+=s.title+s.sub})}return t},
  /* タップの演出：主役と仲間は自分の文字と色（はじめの姿はテーマの演出） */
  tap(k){const c=this.cur(k);if(!c||!c.tap||!window.TAPFX)return null;const nm='v_'+c.id;if(!TAPFX[nm])TAPFX[nm]=tapFx(c.tap);return nm},
  /* カットインの顔の位置（GFX.tables.FACE）：idle の絵の、上の不透明な所から見つける */
  faces(){const T=window.GFX&&GFX.tables&&GFX.tables.FACE;if(!T)return;for(const id in ALL)faceOf(T,'mo_'+id+'_idle');faceOf(T,'mo_T23X_idle')},
  /* ---- 画面 ---- */
  thumb(c,k){const id=c.kind==='base'?k:c.id;return metaImg('mo_'+id+'_idle')||metaImg(c.kind==='base'?BASE[k].img:'')||metaImg('mo_'+k+'_idle')||metaImg(BASE[k].img)},
  portraitSrc(c){return c?this.thumb(c,c.k):''},
  pickHTML(k){if(!R[k])return '';const cur=this.cur(k),busy=!this.canSet(k);
    return `<div class="vs-wrap"><div class="vs-h"><span>キャラをえらぶ</span><small>${this.ownedOf(k).length}/${this.list(k).length}</small></div><div class="vs-row${busy?' busy':''}" data-k="${k}">${this.list(k).map(c=>{const own=this.isOwned(c),on=c===cur;
      /* 2026-12-12 オーナー「主役とか仲間とか書いてあるのはいらない」：札（はじめ／主役／仲間）は出さない */
      /* 2026-12-13 夜：持っているキャラは★ランク（★をタップ、またはえらんでいるキャラをもう一度タップで ★の画面）。まだいない仲間は 専用召喚か ¥3,600 */
      const a=this.abOf(c),rk=own&&c.kind!=='base'?this.rank(c.id):0,cr=rk&&this.canRank(c.id),sub=!own?'専用召喚・¥3,600':a?a.s:(BASE[k].abil||[''])[0];
      return `<button class="vs-c${on?' on':''}${own?'':' lock'}${cr?' ready':''}" data-id="${c.id}" style="--vc:${c.col}" title="${esc(own?(a?a.n+'：'+a.d:(BASE[k].abil||['',''])[1]):'専用召喚で出る・¥3,600 でも仲間になる')}"><img src="${this.thumb(c,k)}" alt=""><span class="vs-n">${esc(c.n)}</span><small>${esc(sub)}</small>${rk?`<i class="vs-st" data-rk="${c.id}">${this.stars(c.id)}</i>`:''}</button>`}).join('')}</div>${busy?'<div class="vs-note">冒険中のキャラは、冒険が終わったら変えられる</div>':''}</div>`},
  pickBind(p,k,done){p.querySelectorAll('.vs-c').forEach(b=>b.onclick=ev=>{ev.stopPropagation();const id=b.dataset.id,c=id==='base'?BE[k]:ALL[id];
    /* 2026-12-13 夜：まだ仲間でないキャラ → ¥3,600 の画面。★をタップ／えらんでいるキャラをもう一度 → ★ランクの画面 */
    if(!this.isOwned(c)||(c.kind!=='base'&&(ev.target.closest('.vs-st')||this.cur(k)===c))){try{META.sfx()}catch(e){}const pp=b.closest('.m-modal');
      this.getPop(id,w=>{if(!pp)return;if(w==='rk'){const v=pp.querySelector('.vs-wrap');if(v){v.outerHTML=this.pickHTML(k);this.pickBind(pp,k,done)}return}pp.remove();this.pickPop(k)});return}
    if(!this.canSet(k)){snd('deselect');try{HUB.toast('冒険が終わったら変えられる')}catch(e){}return}
    if(this.cur(k)===c)return;this.set(k,id);snd('upgrade');if(done)done()})},
  pickPop(k){const d=META.pop(`<div class="m-t">${CHARS[k].t}のキャラ</div>${this.pickHTML(k)}<div class="m-note2">えらんだキャラで冒険する（装備・レベルは${CHARS[k].t}でいっしょ）</div>`);d.classList.add('vs-pop');
    this.pickBind(d,k,()=>{d.remove();const c=document.querySelector('#m-home .m-car'),s=c?c.scrollLeft:0;try{META.r_home()}catch(e){}const c2=document.querySelector('#m-home .m-car');if(c2)c2.scrollLeft=s});return d}
};

/* タップ演出のもと（ux.js の TAPFX の小道具を使う） */
function tapFx(o){return function(x,y){this.ring(x,y,o.c[0],o.rs||84,520,2);const n=o.n||7;
  for(let i=0;i<n;i++){const a=this.rad(i,n,.6),r=32+Math.random()*26,t=o.g[i%o.g.length],c=o.c[i%o.c.length];
    const d=this.el(t,{color:c,font:`900 ${t.length>1?14:18}px "Yu Mincho","Hiragino Mincho ProN",serif`,textShadow:`0 0 8px ${c},0 2px 0 #000`,whiteSpace:'nowrap'});
    this.go(d,x,y,Math.cos(a)*r,Math.sin(a)*r+(o.dy||0),{r1:(Math.random()-.5)*140,s0:.4,s1:1,dur:660,delay:i*18})}}}
/* 顔の位置を見つける（透明な背景の全身の絵だけ。不透明な絵ならそのまま＝カットインのいつもの位置） */
function faceOf(T,key){if(T[key])return;const im=AB()[key]||(typeof BGPIC!=='undefined'&&BGPIC[key]);if(!im||im._vsFace)return;im._vsFace=1;
  const go=()=>{try{const nw=im.naturalWidth,nh=im.naturalHeight;if(!nw||!nh)return;const W=48,H=Math.max(8,Math.round(W*nh/nw)),cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');x.drawImage(im,0,0,W,H);const d=x.getImageData(0,0,W,H).data;
    if(d[3]>60&&d[(W-1)*4+3]>60)return;let top=-1;for(let y=0;y<H&&top<0;y++){let n=0;for(let i=0;i<W;i++)if(d[(y*W+i)*4+3]>60)n++;if(n>=2)top=y}if(top<0)return;
    const b1=Math.min(H,top+Math.max(2,Math.round(H*.12)));let sx=0,sn=0;for(let y=top;y<b1;y++)for(let i=0;i<W;i++)if(d[(y*W+i)*4+3]>60){sx+=i;sn++}
    T[key]=[+(sn?(sx/sn+.5)/W:.5).toFixed(3),+Math.min(.4,top/H+.1).toFixed(3)]}catch(e){}};
  if(im.complete&&im.naturalWidth)go();else im.addEventListener('load',go,{once:true})}

/* ---------------- CHARS・ABIL・LINES・SPECIAL を、えらんだキャラに向ける ---------------- */
const SPT=window.GFX&&GFX.tables&&GFX.tables.SPECIAL;
for(const k in CHARS){const C=CHARS[k];BASE[k]={n:C.n,img:C.img,col:C.col,who:C.who,abil:ABIL[k],lines:LINES[k],sp:SPT?SPT[k]:null};BE[k]=baseEnt(k);
  ['n','img','col','who'].forEach(f=>Object.defineProperty(C,f,{get(){return CHR.field(k,f)},set(v){BASE[k][f]=v},enumerable:true,configurable:true}));
  Object.defineProperty(ABIL,k,{get(){return CHR.abil(k)},set(v){BASE[k].abil=v},enumerable:true,configurable:true});
  Object.defineProperty(LINES,k,{get(){return CHR.lines(k)},set(v){BASE[k].lines=v},enumerable:true,configurable:true});
  if(SPT)Object.defineProperty(SPT,k,{get(){return CHR.sp(k)},set(v){BASE[k].sp=v},enumerable:true,configurable:true})}

/* ---------------- ホーム：キャラごとの「キャラ変更」 ---------------- */
if(typeof META!=='undefined'&&META.r_home){const _h=META.r_home;META.r_home=function(){const r=_h.apply(this,arguments);
  try{document.querySelectorAll('#m-home .m-sl').forEach(sl=>{const k=sl.dataset.k;if(!R[k]||sl.classList.contains('lock')||sl.querySelector('.vs-hb'))return;
    const b=document.createElement('button');b.className='vs-hb';b.innerHTML=`<span>キャラ変更</span><small>${CHR.ownedOf(k).length}/${CHR.list(k).length}</small>`;
    b.onclick=e=>{e.stopPropagation();try{META.sfx()}catch(x){}CHR.pickPop(k)};const pc=sl.querySelector('.m-pic');(pc||sl).appendChild(b)})}catch(e){console.error('CHR.home',e)}
  return r}}
setTimeout(()=>CHR.faces(),2500);

/* ---------------- 2026-12-13 夜 解禁ボーナス  window.UNLK ----------------
   オーナー「すべての解禁要素に、基礎能力アップをつけて。じゃないとやる意味ない。何かを解禁するたびに何かが上がる」
   ・解禁したものの数だけ、ずっと 最大HP と 攻撃（ダメージ%）が上がる。全キャラ共通（HUB.stats が UNLK.add で足す → 戦力・戦闘の S.eq にも入る）
   ・数えるもの：世界（主役）の解放・仲間・カードの着せ替え・ダンジョンLvの解放・札の限界突破
   ・ふえたら知らせる（k52_unlk：前に見た数。はじめて開いたときは 数えるだけ）。着せ替えは「解放！」の画面、ほかはトースト
   ・合計は ホームの「育成」→「解禁」タブ。数字は はじめの案（docs/アップデート_ガチャとダンジョン.md） */
const UNLK=window.UNLK={
  L:[{id:'world',n:'世界（主役）の解放',ic:'ic_tower',hp:5,atk:2,how:'道化師の塔を5階ごと／専用召喚で仲間',
      cnt:()=>Object.keys(CHARS).filter(k=>META.unlockAt(k)>0&&!META.locked(k)).length,max:()=>Object.keys(CHARS).filter(k=>META.unlockAt(k)>0).length},
     {id:'chr',n:'仲間',ic:'ic_who',hp:3,atk:1,how:'専用召喚の SSR・¥3,600',
      cnt:()=>Object.values(ALL).filter(c=>c.kind==='gacha'&&CHR.isOwned(c)).length,max:()=>Object.values(ALL).filter(c=>c.kind==='gacha').length},
     {id:'skin',n:'カードの着せ替え',ic:'ic_gift',hp:2,atk:.5,how:'塔・ダンジョン・ログインの日数',
      cnt:()=>typeof skinCount==='function'?skinCount():0,max:()=>typeof SKINLK!=='undefined'?Object.keys(SKINLK).length:0},
     {id:'dlv',n:'ダンジョンLvの解放',ic:'ic_chap',hp:1,atk:0,how:'ダンジョンをクリア',
      cnt:()=>Math.max(0,Math.min(74,Math.floor(+LS.get('k52_dlv')||1)-1)),max:()=>74},
     {id:'brk',n:'札の限界突破',ic:'ic_fuse',hp:0,atk:.1,how:'育成 →「札の強化」',
      cnt:()=>window.CLV?Object.values(CLV.all()).reduce((t,v)=>t+Math.max(0,Math.min(4,(v&&v.b)|0)),0):0,max:()=>window.CLV?CLV.WK.length*4*16:0}],
  list(){return this.L.map(x=>{let n=0,m=0;try{n=Math.max(0,x.cnt()|0);m=x.max()|0}catch(e){}return Object.assign({},x,{c:n,m})})},
  sum(){let hp=0,atk=0;this.list().forEach(x=>{hp+=x.hp*x.c;atk+=x.atk*x.c});return{hp:Math.floor(hp+1e-9),atk:Math.round(atk*10)/10}},
  add(t){const s=this.sum();if(s.hp)t.hp=(t.hp||0)+s.hp;if(s.atk)t.atk=(t.atk||0)+s.atk;return t},
  txt(id,d){d=d||1;const x=this.L.find(y=>y.id===id);if(!x)return '';const a=[];if(x.hp)a.push(`最大HP+${Math.round(x.hp*d*10)/10}`);if(x.atk)a.push(`攻撃+${Math.round(x.atk*d*10)/10}%`);return a.join('・')},
  seen(){let o=null;try{o=JSON.parse(LS.get('k52_unlk')||'null')}catch(e){}return o&&typeof o==='object'&&!Array.isArray(o)?o:null},
  /* ふえた解禁を知らせる（冒険中はしない）。q：もう知らせたので だまって数えるもの（id の配列）。もどり値：ふえたもの */
  check(q){try{if(META.inRun)return [];q=q||[];const L=this.list(),o=this.seen(),now={};L.forEach(x=>now[x.id]=x.c);
    const sk=typeof SKINLK!=='undefined'?Object.keys(SKINLK).filter(k=>skinOpen(k)):[];now.sk=sk;LS.set('k52_unlk',JSON.stringify(now));if(!o)return [];
    const up=L.filter(x=>x.c>(+o[x.id]||0)).map(x=>({id:x.id,c:x.c,x,d:x.c-(+o[x.id]||0)}));
    const nsk=sk.filter(k=>!(Array.isArray(o.sk)?o.sk:[]).includes(k));if(nsk.length&&up.some(u=>u.id==='skin'))this.skinPop(nsk);
    up.filter(u=>u.id!=='skin'&&!q.includes(u.id)).forEach((u,i)=>setTimeout(()=>{try{HUB.toast(`解禁ボーナス！ ${u.x.n}+${u.d}：${this.txt(u.id,u.d)}`)}catch(e){}},300+i*1900));
    return up}catch(e){console.error('UNLK',e);return []}},
  skinPop(ks){const nm=ks.map(k=>`「${SKINS[k].n}」`).join('');
    const d=META.pop(`<div class="m-t">着せ替え 解放！</div><div class="ul-sk"></div><div class="m-note2">${nm}の着せ替えが使えるようになった（戦闘の上の「着せ替え」）<br><b class="ul-b">解禁ボーナス：${this.txt('skin',ks.length)}（ずっと・全キャラ）</b></div>`);
    try{const w=d.querySelector('.ul-sk');if(SYSK==='trump'&&typeof cardEl==='function')ks.slice(0,3).forEach(k=>{w.appendChild(cardEl({r:14,s:0},k))});else w.remove()}catch(e){}snd('upgrade');return d},
  /* 育成 →「解禁」タブ */
  render(w){const L=this.list(),s=this.sum();
    w.innerHTML=`<div class="ul-top"><small>解禁ボーナス（ずっと・全キャラ）</small><b>最大HP <em>+${s.hp}</em>　攻撃 <em>+${s.atk}%</em></b></div>
<div class="ul-list">${L.map(x=>`<div class="ul-row"><img src="${metaImg(x.ic)}" alt=""><div class="ul-in"><b>${x.n}<span>${x.c}${x.m?'/'+x.m:''}</span></b><small>1つごとに ${this.txt(x.id)}　<i>${x.how}</i></small></div><em>${[x.hp?'HP+'+Math.floor(x.hp*x.c+1e-9):'',x.atk?'攻撃+'+Math.round(x.atk*x.c*10)/10+'%':''].filter(Boolean).join('<br>')}</em></div>`).join('')}</div>
<div class="m-note2">何かを解禁するたびに、ずっと強くなる。キャラの★ランクは そのキャラだけの強化（キャラ変更で ★をタップ）</div>`}
};
/* HUB.stats は meta/hub.js（UNLK.add と CHR.rkStats を足す）。ホームにもどるたびに ふえた解禁を知らせる */
if(typeof META!=='undefined'&&META.go){const _go=META.go;META.go=function(){const r=_go.apply(this,arguments);setTimeout(()=>UNLK.check(),350);return r}}
if(typeof META!=='undefined'&&META.r_grow){const _g=META.r_grow;META.r_grow=function(){const r=_g.apply(this,arguments);try{const p=document.getElementById('m-grow'),t=p&&p.querySelector('.hb-tabs');
  if(t&&!t.querySelector('[data-g=ul]')){const b=document.createElement('button');b.dataset.g='ul';b.textContent='解禁';if(HUB.gtab==='ul'){t.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on')}
    b.onclick=()=>{this.sfx();HUB.gtab='ul';this.r_grow()};t.appendChild(b)}
  if(HUB.gtab==='ul'){const w=p.querySelector('.hb-gw');if(w){w.classList.add('ul-w');UNLK.render(w)}}}catch(e){console.error('UNLK',e)}return r}}
/* ボタンの絵（ChatGPT：bt_gold・bt_pink・bt_off）。絵が読みこまれてから1回だけ */
let imgDone=false;
function imgCSS(){if(imgDone)return;const g=metaImg('bt_gold'),p=metaImg('bt_pink'),o=metaImg('bt_off');if(!g)return;imgDone=true;const s=document.createElement('style');s.id='rosterImgCSS';s.textContent=`
html body #meta .vs-pop .vs-bs .m-buy{display:block!important;width:min(100%,330px)!important;margin:0 auto!important;padding:11px 6px!important;background:none!important;box-shadow:none!important;border-radius:0!important;border:solid transparent!important;border-width:0 30px!important;border-image:url(${g}) 0 120 fill / 0 30px stretch!important;color:#3a1a00!important;text-shadow:0 1px 0 rgba(255,255,255,.5)!important;font-size:18px!important;letter-spacing:.04em;line-height:1.25!important;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))!important;animation:none!important}
html body #meta .vs-pop .vs-bs .m-buy small{display:block;font-size:12px;letter-spacing:0;opacity:.95}
html body #meta .vs-pop .vs-bs .m-buy.vs-rkb{border-image-source:url(${p||g})!important;color:#fff!important;text-shadow:0 1px 2px #5a0030!important}
html body #meta .vs-pop .vs-bs .m-buy:disabled{border-image-source:url(${o||g})!important;color:#efe6ff!important;text-shadow:0 1px 2px #000!important;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))!important}`;document.head.appendChild(s)}

/* ---------------- 見た目 ---------------- */
const st=document.createElement('style');st.id='rosterCSS';st.textContent=`
.vs-wrap{margin:4px 0 6px}
.vs-h{display:flex;align-items:baseline;justify-content:center;gap:8px;font-size:12px;font-weight:900;color:#f3e3b0;margin-bottom:3px}.vs-h small{color:#c9b27a}
.vs-row{display:flex;flex-wrap:wrap;gap:5px;justify-content:center}
#meta .vs-c{position:relative;display:flex!important;flex-direction:column;align-items:center;width:78px;padding:9px 2px 5px!important;border-radius:10px!important;background:rgba(10,6,18,.72)!important;border:1px solid rgba(255,255,255,.2)!important;cursor:pointer;box-sizing:border-box;transition:transform .12s}
#meta .vs-c:hover{transform:translateY(-2px)}
#meta .vs-c.on{border:2px solid var(--vc)!important;box-shadow:0 0 12px var(--vc)!important;background:rgba(44,26,64,.92)!important}
.vs-c em{position:absolute;top:-7px;left:50%;transform:translateX(-50%);font-style:normal;font-size:9px;font-weight:900;padding:0 6px;border-radius:6px;background:#2a1a40;border:1px solid var(--vc);color:#fff;white-space:nowrap}
.vs-c img{width:56px;height:56px;object-fit:cover;object-position:50% 6%;border-radius:8px;background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--vc) 35%,transparent),transparent 70%)}
.vs-c .vs-n{font-size:12px;font-weight:900;color:#fff;line-height:1.15;text-align:center;margin-top:2px}.vs-c .vs-n small{font-size:9px;color:#d8c8a0;font-weight:700}
.vs-c>small{font-size:9px;color:#e8d8b0;line-height:1.2;text-align:center;margin-top:1px}
.vs-c.lock img{filter:grayscale(1) brightness(.35)}.vs-c.lock .vs-n{color:#8a8296}.vs-c.lock>small{color:#c99}
.vs-c.nope{animation:vsNo .35s}@keyframes vsNo{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.vs-row.busy .vs-c:not(.on){opacity:.55}
.vs-note{text-align:center;font-size:11px;color:#f9a;margin-top:3px}
.vs-pop .m-box{max-width:470px}
#meta .vs-hb{position:absolute;top:6%;right:max(8px,calc(50% - 170px));z-index:4;display:flex!important;flex-direction:column;align-items:center;padding:4px 10px!important;border-radius:12px!important;background:linear-gradient(#ffe08a,#c48a1c)!important;box-shadow:0 2px 0 #6b4a10,0 0 10px rgba(0,0,0,.5)!important;color:#1a1020!important;font-weight:900;font-size:12px;line-height:1.1;cursor:pointer}
#meta .vs-hb small{font-size:10px;color:#5a3a10}
#meta .vs-hb:hover{filter:brightness(1.1)!important}
#hand .card.glow{animation:vsGlow 1.2s ease-in-out infinite}
#hand .card.g-pray{box-shadow:0 0 0 3px #ffe27a,0 0 16px 4px rgba(255,226,122,.85)!important}
#hand .card.g-bake{box-shadow:0 0 0 3px #9ce870,0 0 16px 4px rgba(156,232,112,.85)!important}
#hand .card.g-mon{box-shadow:0 0 0 3px #ff9ac0,0 0 16px 4px rgba(255,154,192,.8)!important}
@keyframes vsGlow{50%{filter:brightness(1.18)}}
#ability .vs-gauge{display:inline-block;width:110px;height:12px;border-radius:6px;background:rgba(0,0,0,.6);border:1px solid #ff9a6a;overflow:hidden;vertical-align:middle}
#ability .vs-gauge i{display:block;height:100%;background:linear-gradient(90deg,#ff5a3a,#ffd04a)}
#ability .vs-nx{height:34px;width:auto}
.g-card.chr{box-shadow:0 0 0 2px #fff,0 0 22px #ff9ae0,0 0 40px #8ae0ff!important}
/* 2026-12-13 ピース */
.vs-pbar{display:block;width:62px;height:5px;margin-top:3px;border-radius:3px;background:rgba(0,0,0,.6);overflow:hidden;font-style:normal}
.vs-pbar u{display:block;height:100%;background:#ffd04a;text-decoration:none}
#meta .vs-c.ready{border-color:#ffd04a!important;box-shadow:0 0 12px #ffd04a!important}
#meta .vs-c.ready img{filter:grayscale(.3) brightness(.8)}
#meta .vs-c.lock>small{font-size:11px;color:#ffe08a}
.vs-pt{display:block;font-size:13px;color:#d8c8a0}
.vs-gp{height:min(220px,32vh);display:flex;justify-content:center;margin:4px 0;background:radial-gradient(ellipse at 50% 65%,color-mix(in srgb,var(--vc) 40%,transparent),transparent 65%)}
.vs-gp img{height:100%;width:auto;filter:drop-shadow(0 4px 8px #000)}
.vs-ab{font-size:13px;line-height:1.5;color:#e8dcc0;margin:2px 0 8px}.vs-ab b{display:block;font-size:15px;color:#ffe08a}
.vs-pb{display:flex;align-items:center;gap:8px;justify-content:center;font-size:14px;color:#fff;margin:4px 0}
.vs-pb b{font-size:16px;color:#ffe08a;min-width:58px}
.vs-bar{width:150px;height:12px;border-radius:6px;background:rgba(0,0,0,.6);border:1px solid #c9a24a;overflow:hidden}.vs-bar i{display:block;height:100%;background:linear-gradient(90deg,#ffb03a,#ffe08a)}
.vs-bs{display:flex;flex-direction:column;align-items:center;gap:8px;margin:8px 0 4px}
.vs-gn{font-size:13px;line-height:1.5;color:#cfc4e0;margin-top:4px}
.g2-newc{color:#ffe08a!important;font-weight:900}
/* 2026-12-13 夜 ★ランク */
#meta .vs-c .vs-st{display:block;font-style:normal;font-size:11px;line-height:1.1;letter-spacing:-.5px;color:#ffd04a;text-shadow:0 1px 2px #000;margin-top:2px;padding:1px 3px;border-radius:6px;background:rgba(0,0,0,.45)}
#meta .vs-c.ready .vs-st{animation:vsGlow 1.2s infinite;color:#fff2a0}
.vs-gp.lk img{filter:grayscale(.6) brightness(.7) drop-shadow(0 4px 8px #000)}
.vs-rk{display:flex;flex-direction:column;align-items:center;margin:6px 0 2px}
.vs-rk b{font-size:24px;letter-spacing:2px;color:#ffd04a;text-shadow:0 0 8px rgba(255,200,60,.7),0 2px 0 #000}
.vs-rk span{font-size:14px;color:#efe6ff}.vs-rk em{font-style:normal;font-weight:900;color:#9fe09a}
/* 2026-12-13 夜 解禁ボーナス（育成 →「解禁」） */
#meta .hb-gw.ul-w{display:block;width:100%;max-width:560px;margin:0 auto}
.ul-top{display:flex;flex-direction:column;align-items:center;padding:8px;margin:4px 0 8px;border-radius:12px;background:rgba(10,6,20,.78);border:1px solid #b08a3a}
.ul-top small{font-size:13px;color:#d8c8a0}.ul-top b{font-size:20px;color:#fff}.ul-top em{font-style:normal;color:#9fe09a}
.ul-list{display:flex;flex-direction:column;gap:6px}
.ul-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:rgba(10,6,20,.72);border:1px solid rgba(176,138,58,.6)}
.ul-row img{width:44px;height:44px;object-fit:contain;flex:none}
.ul-in{flex:1;min-width:0;display:flex;flex-direction:column}
.ul-in b{font-size:15px;color:#ffe08a}.ul-in b span{margin-left:8px;font-size:13px;color:#fff}
.ul-in small{font-size:12px;color:#cfc4e0;line-height:1.35}.ul-in i{font-style:normal;color:#a89cc0}
.ul-row>em{flex:none;font-style:normal;font-weight:900;font-size:13px;color:#9fe09a;text-align:right;line-height:1.3}
.ul-sk{display:flex;justify-content:center;gap:6px;margin:6px 0}
.ul-b{color:#9fe09a}
`;document.head.appendChild(st);
})();
