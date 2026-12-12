/* 五界の札使い ― エフェクト／カットインのつなぎ（GFX）
   - 光・粒子・斬撃だけをコードで描く（fx/core.js・fx/effects/*.js・fx/cutins/cutins.js はライブラリをそのままコピー）。
   - キャラの絵は必ずゲームの ChatGPT 画像（BGPIC）を使う。コード製の立ち絵（portraits.js）は読み込まない。
     絵が無いとき（ドット版は BGPIC が空）は、ゲーム本来の CSS カットイン cutIn() に戻す。
     役満カットイン（GFX.yakuman）だけは、ドット版でも __AIBG の画像（yk_役満 → ch_haku）を読んで出す。
   - 設定：localStorage k52_fx = '0' でエフェクトとカットインを全部オフ（ゲームは導入前と同じ動きに戻る）。
   - ゲーム側の const/let（S・SYSK・CHARS・BGPIC・ART・ATK・SFX…）は呼ばれた時に名前で参照する（このファイルは先に読み込まれる）。 */
(function () {
'use strict';
const FX = window.FX;
const LSK = 'k52_fx';
const MAX = 6;          // 同時に出せるエフェクトの数
const RES = 384;        // 1エフェクトの内部解像度の上限(px)
const DPR_CAP = 2;      // 全画面レイヤーの devicePixelRatio 上限
const CUT_W = 854;      // カットインの内部解像度（幅）の上限

const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const on = () => !!FX && ls.get(LSK) !== '0';
const $ = id => document.getElementById(id);
const dot = () => { try { return ART.mode() === 'dot'; } catch (e) { return !!(document.body && document.body.classList.contains('dotmode')); } };
const pic = k => { try { const im = BGPIC[k]; return im && im.complete && im.naturalWidth > 0 ? im : null; } catch (e) { return null; } };
const sfx = (n, ...a) => { try { SFX[n](...a); } catch (e) {} };
const sys = () => { try { return SYSK; } catch (e) { return 'trump'; } };
const dpr = () => Math.min(DPR_CAP, window.devicePixelRatio || 1);

/* ---------------- 対応表 ---------------- */
// 属性 → [エフェクト, テーマ]（ELEM / ELC のキー）
const ELFX = { fire: ['fire_burst', 'fire'], ice: ['ice_spike', 'ice'], thunder: ['thunder', 'thunder'], poison: ['poison_cloud', 'poison'], wind: ['wind_cutter', 'wind'], dark: ['dark_vortex', 'dark'], light: ['holy_cross', 'holy'] };
// 敵の属性 → テーマ（知らない属性は dark）
const ELTH = { fire: 'fire', ice: 'ice', thunder: 'thunder', poison: 'poison', wind: 'wind', dark: 'dark', light: 'holy' };
// 役の強さ ev.lv → [エフェクト, 大きさ]
const LVFX = [['slash', .75], ['slash', 1], ['slash_x', 1], ['flurry', 1], ['iai', 1], ['combo_hit', 1], [['critical', 'shockwave'], 1], ['ultimate', 1.15]];
// 敵の攻撃スタイル ATK[fam] → エフェクト
const ATKFX = { slash: ['claw'], lunge: ['impact'], hop: ['impact'], stomp: ['shockwave', 'rock_burst'], shoot: ['gunshot'], beam: ['explosion'] };
// 状態異常のターン処理
const STFX = { burn: ['fire_burst', 'fire'], poison: ['poison_cloud', 'poison'], freeze: ['ice_spike', 'ice'], shock: ['thunder', 'thunder'] };
// 必殺カットイン（フルハウス以上で1戦闘1回）
const SPECIAL = {
  trump:   { title: 'ロイヤル・ストライク', sub: '― 王の札よ、道を開け ―',     style: 'band_diag',     theme: 'fire' },
  mahjong: { title: '天和・白雷',           sub: '― 牌の流れは、我に在り ―',   style: 'thunder_flash', theme: 'thunder' },
  tarot:   { title: '星詠みの審判',         sub: '― 星よ、運命を告げて ―',     style: 'cosmic',        theme: 'cosmic' },
  colors:  { title: 'フルカラー・バースト', sub: '― 全色、ブッ放す！ ―',       style: 'afterimage',    theme: 'ice' },
  hana:    { title: '月下・桜花一閃',       sub: '― 散りゆく花に、月の刃 ―',   style: 'ink_brush',     theme: 'neutral' }
};
const ROYAL = { title: 'ファイナル・ロイヤル', sub: '― 五つの運命を、この一太刀に ―', style: 'finisher_black', theme: 'blood' };
// 役満カットイン（麻雀。役満を出すたびに毎回）：カットインの型・色・重ねるエフェクト。
//   fx: [エフェクト, x, y（画面の 0..1）, 大きさ（画面の高さに対する比）, 遅れ(ms), テーマ（省略＝役満の色）]
//   end: 「役満」の判を押した瞬間に判の後ろで鳴らすエフェクト。row: カットイン中に牌を並べる高さ（720 を高さとする座標）
const YAKU = {
  kokushi:   { title: '国士無双', sub: '― 天下に、ふたつとなし ―',       style: 'ring_spin',      theme: 'yk_gold',   fx: [['charge', .5, .55, 1.1, 0], ['light_rain', .5, .45, 1.15, 260]], end: 'ultimate', row: 74 },
  suanko:    { title: '四暗刻',   sub: '― 闇に伏せた、四つの刻 ―',       style: 'finisher_black', theme: 'dark',      fx: [['dark_vortex', .66, .4, .8, 300], ['sfx_gogogo', .87, .24, .42, 620]], end: 'gravity', row: 74 },
  daisangen: { title: '大三元',   sub: '― 白・發・中、三龍の咆哮 ―',     style: 'manga_panels',   theme: 'yk_dragon', fx: [['charge', .2, .46, .7, 220, 'neutral'], ['charge', .5, .46, .7, 360, 'nature'], ['charge', .8, .46, .7, 500, 'blood']], end: 'holy_cross', row: 74 },
  tsuiso:    { title: '字一色',   sub: '― 一字一字に、魂を込めて ―',     style: 'ink_brush',      theme: 'yk_ink',    fx: [['sfx_kiin', .16, .28, .5, 520, 'neutral']], end: 'shockwave', row: 74, params: { seal: '役満' } },
  ryuiso:    { title: '緑一色',   sub: '― 翡翠の竹林に、風が鳴る ―',     style: 'iris_wipe',      theme: 'yk_jade',   fx: [['tornado', .5, .4, .95, 160], ['heal_all', .5, .42, .9, 460]], end: 'levelup', row: 74 },
  chinroto:  { title: '清老頭',   sub: '― 一と九、白銀の両極 ―',         style: 'vertical_slice', theme: 'yk_silver', fx: [['slash_x', .42, .5, 1.1, 380, 'neutral'], ['sfx_kiin', .25, .3, .5, 620, 'neutral']], end: 'critical', row: 74 },
  daisushi:  { title: '大四喜',   sub: '― 東西南北、四方の風よ ―',       style: 'afterimage',     theme: 'wind',      fx: [['tornado', .74, .48, 1, 120], ['wind_cutter', .72, .5, .95, 480]], end: 'tornado', row: 74 },
  sukantsu:  { title: '四槓子',   sub: '― 四たびの槓、大地を砕く ―',     style: 'shatter',        theme: 'earth',     fx: [['explosion', .28, .7, .8, 260], ['sfx_doon', .86, .8, .4, 480, 'fire']], end: 'rock_burst', row: 74 },
  churen:    { title: '九蓮宝燈', sub: '― 九つの蓮に、宝の灯がともる ―', style: 'cosmic',         theme: 'yk_lotus',  fx: [['magic_circle_front', .75, .52, .95, 80], ['revive', .75, .48, .95, 460, 'holy']], end: 'summon_gate', row: 74 },
  tenho:     { title: '天和',     sub: '― 天は、はじめから微笑んでいた ―', style: 'focus_zoom',   theme: 'yk_heaven', fx: [['light_rain', .5, .28, 1, 120, 'holy'], ['charge', .5, .36, .9, 360, 'holy']], end: 'revive', row: 74 }
};
// 役満カットインの色（FX.themes に足す。光や線の色だけで、絵は描かない）
const YKTH = {
  yk_gold:   { name: '金',   core: '#fffbe6', main: '#ffd24a', edge: '#b07a10', dark: '#2a1800', glow: '#ffe48a', accent: '#fff3c0' },
  yk_dragon: { name: '三元', core: '#ffffff', main: '#ff4a4a', edge: '#1d9a4a', dark: '#06140c', glow: '#ffffff', accent: '#3fe07a' },
  yk_ink:    { name: '墨',   core: '#ffffff', main: '#ece6da', edge: '#2a2a2a', dark: '#000000', glow: '#c9c0ae', accent: '#d0202a' },
  yk_jade:   { name: '翡翠', core: '#effff5', main: '#3fd68a', edge: '#0b7a4a', dark: '#022016', glow: '#7dffb8', accent: '#d8ffe8' },
  yk_silver: { name: '銀',   core: '#ffffff', main: '#dfe3ea', edge: '#7c8596', dark: '#13161c', glow: '#cdd5e0', accent: '#ffffff' },
  yk_lotus:  { name: '蓮',   core: '#fff8fd', main: '#ffb0dc', edge: '#d0428e', dark: '#1c0616', glow: '#ffcdea', accent: '#fff0a0' },
  yk_heaven: { name: '天',   core: '#ffffff', main: '#fff6d0', edge: '#7fbfff', dark: '#0a1630', glow: '#fffbe0', accent: '#c8eaff' }
};
if (FX && FX.themes) for (const k in YKTH) if (!FX.themes[k]) FX.themes[k] = YKTH[k];
// タイトルが決まる瞬間（アニメ全体を0..1として）。ここで SFX.combo(9)・shake(12)・flash
const SLAM = { band_diag: .22, finisher_black: .33, thunder_flash: .47, cosmic: .22, afterimage: .3, ink_brush: .2 };
// キャラ画像（全身・透明背景）の顔の位置。カットインでは顔が上から3割の所に来るように切り出す
const FACE = { ch_ace: [.45, .14], ch_haku: [.53, .24], ch_stella: [.5, .2], ch_chroma: [.6, .16], ch_tsuki: [.53, .28] };
const SEED = 7; // カットインは毎回同じ絵（キャッシュも効く）

/* ---------------- CSS ---------------- */
function css() {
  if ($('gfxCSS')) return;
  const st = document.createElement('style'); st.id = 'gfxCSS';
  st.textContent = '#fxLayer{position:fixed;left:0;top:0;z-index:35;pointer-events:none;image-rendering:auto}' +
    '.gfx-ci{position:fixed;inset:0;z-index:300;pointer-events:none;background:rgba(4,2,10,.62);opacity:0;transition:opacity .12s ease-out}' +
    '.gfx-ci.on{opacity:1}.gfx-ci canvas{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);image-rendering:auto}';
  (document.head || document.documentElement).appendChild(st);
}

/* ---------------- 全画面レイヤーと1本の rAF ループ ---------------- */
let layer = null, lctx = null, lw = 0, lh = 0, ld = 0, raf = 0, dirty = false;
const jobs = [];
function ensureLayer() {
  if (!layer) { css(); layer = document.createElement('canvas'); layer.id = 'fxLayer'; document.body.appendChild(layer); lctx = layer.getContext('2d'); }
  const w = innerWidth, h = innerHeight, d = dpr();
  if (w !== lw || h !== lh || d !== ld) { lw = w; lh = h; ld = d; layer.width = Math.round(w * d); layer.height = Math.round(h * d); layer.style.width = w + 'px'; layer.style.height = h + 'px'; }
  if (layer.style.display) layer.style.display = '';
}
function kick() { if (!raf) raf = requestAnimationFrame(loop); }
function loop(now) {
  raf = 0;
  now = Math.max(now, performance.now() - 50);
  const hasFx = jobs.some(j => j.fx);
  if (hasFx || dirty) { ensureLayer(); lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, layer.width, layer.height); dirty = false; }
  const budget = performance.now() + 10; // 1フレームでコマを描き直すのは10msまで（超えたら前のコマのまま）
  for (const j of jobs.slice()) {
    try { j.step(now, budget); } catch (e) { console.error('[GFX]', e); end(j); }
  }
  if (jobs.some(j => j.fx)) dirty = true;
  else if (layer && !layer.style.display) { lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, layer.width, layer.height); layer.style.display = 'none'; }
  if (jobs.length) kick();
}
function end(j) { if (j.done) return; j.done = true; const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); if (j.fin) j.fin(); if (j.resolve) j.resolve(j.result); j.resolve = null; }

/* ---------------- エフェクト ---------------- */
const pool = [];
function buf(n) { let c = pool.pop(); if (!c) c = document.createElement('canvas'); if (c.width !== n) { c.width = c.height = n; } return c; }
function centre(at) {
  if (Array.isArray(at)) return [at[0], at[1], 0];
  if (at && at.getBoundingClientRect) { const r = at.getBoundingClientRect(); if (r.width < 1 && r.height < 1) return null; return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }
  return [innerWidth / 2, innerHeight / 2, 0];
}
/** GFX.play(id, {at: Element|[x,y], size, theme, seed, params, speed, delay, rot(度), dx, dy}) → Promise（終わったら resolve） */
function play(id, o) {
  o = o || {};
  const def = FX && FX.byId[id];
  if (!on() || !def || def.kind !== 'effect') return Promise.resolve(false);
  if (jobs.filter(j => j.fx).length >= MAX) return Promise.resolve(false);
  return new Promise(resolve => {
    const j = { fx: true, resolve, result: true, t0: performance.now() + Math.max(0, o.delay || 0), started: false, drawn: -1 };
    j.step = (now, budget) => {
      if (now < j.t0) return;
      if (!j.started) {
        if (now - j.t0 > 1000) { end(j); return; } // アプリが裏に回っていた間にたまった古いエフェクトは出さない
        const c = centre(o.at); if (!c) { end(j); return; }
        j.started = true; j.t0 = now;
        j.x = c[0] + (o.dx || 0); j.y = c[1] + (o.dy || 0);
        j.size = Math.max(24, o.size || Math.max(160, c[2] * 1.3));
        j.dot = dot();
        const hi = Math.min(RES, Math.round(j.size * dpr()));
        j.res = j.dot ? Math.max(32, Math.round(hi / 4)) : Math.max(64, hi);
        j.c = buf(j.res); j.ctx = j.c.getContext('2d');
        j.opt = { seed: o.seed == null ? (Math.random() * 1e6 | 0) : o.seed, theme: o.theme || def.themes[0], params: o.params };
        j.speed = o.speed || 1; j.rot = (o.rot || 0) * Math.PI / 180;
      }
      const f = Math.floor((now - j.t0) * def.fps * j.speed / 1000);
      if (f >= def.frames) { end(j); return; }
      if (f !== j.drawn && (j.drawn < 0 || performance.now() < budget)) { FX.drawFrame(j.ctx, def, f, j.opt); j.drawn = f; }
      const d = ld, s = j.size;
      lctx.setTransform(d, 0, 0, d, 0, 0); lctx.translate(j.x, j.y); if (j.rot) lctx.rotate(j.rot);
      lctx.imageSmoothingEnabled = !j.dot; if (!j.dot) lctx.imageSmoothingQuality = 'medium';
      lctx.drawImage(j.c, -s / 2, -s / 2, s, s);
    };
    j.fin = () => { if (j.c && pool.length < 8) pool.push(j.c); j.c = null; };
    jobs.push(j); kick();
  });
}
function stopAll() { jobs.slice().forEach(end); dirty = true; kick(); }

/* ---------------- カットイン ---------------- */
// 文字：cutins.js の書体リスト（Yu Mincho / Hiragino … / Noto Serif JP / Noto Sans JP）のうち、
// Windows・iPhone は端末の明朝・ゴシック、Android などは Google Fonts の Noto を使う（使う文字だけの小さなサブセット）
// キャラの仲間（meta/roster.js）の必殺の文字も入れるので、はじめて使うときに作る（このファイルは roster.js より先に読み込まれる）
const txtAll = () => { let ex = ''; try { ex = window.CHR && CHR.allText ? CHR.allText() : ''; } catch (e) {} return [...new Set([ROYAL, ...Object.values(SPECIAL), ...Object.values(YAKU)].map(s => s.title + s.sub).join('') + '奥義役満' + ex)].join(''); };
let fontP = null;
function fonts() {
  if (fontP) return fontP;
  const TXT = txtAll();
  fontP = new Promise(res => {
    if (!document.fonts || !document.head) { res(); return; }
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.id = 'fxFontCSS';
    l.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@700;900&family=Noto+Sans+JP:wght@700&display=swap&text=' + encodeURIComponent(TXT);
    l.onload = () => Promise.all(['900 64px "Noto Serif JP"', '700 32px "Noto Serif JP"', '700 32px "Noto Sans JP"'].map(f => document.fonts.load(f, TXT).catch(() => {}))).then(res, res);
    l.onerror = res; setTimeout(res, 5000);
    document.head.appendChild(l);
  });
  return fontP;
}
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
// ゲームの画像 → カットイン用の絵（キャラは顔まわりを正方形に切り出し、横長の ace_cut や正方形に近い絵はそのまま）
// fk: 画像を直接わたすときの顔の位置のキー（FACE）
const PCACHE = new WeakMap();
function portrait(p, fk) {
  const key = typeof p === 'string' ? p : (fk || '');
  const img = typeof p === 'string' ? pic(p) : p;
  if (!img) return null;
  let c = PCACHE.get(img); if (c) return c;
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height; if (!nw || !nh) return null;
  if (nw / nh > 1.3 || (nw / nh >= .8 && !FACE[key])) { const k = Math.min(1, 960 / Math.max(nw, nh)); c = FX.canvas(Math.round(nw * k), Math.round(nh * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); }
  else {
    const f = FACE[key] || [.5, .2], s = Math.round(nh * .62);
    c = FX.canvas(s, s); c.getContext('2d').drawImage(img, Math.round(s * .5 - f[0] * nw), Math.round(s * .3 - f[1] * nh), nw, nh);
  }
  PCACHE.set(img, c); return c;
}
function cutSize() {
  const cw = Math.round(Math.min(innerWidth, innerHeight * 16 / 9)), w = Math.min(CUT_W, Math.round(cw * Math.min(window.devicePixelRatio || 1, 1.6)));
  return { cw, ch: Math.round(cw * 9 / 16), w, h: Math.round(w * 9 / 16) };
}
const cutDef = style => { const d = FX && FX.byId[style]; return d && d.kind === 'cutin' ? d : FX && FX.byId.band_diag; };
let cutting = false;
/** GFX.cutin(style, {pic: BGPICのキー|画像, title, sub, theme}) → Promise<true=出した / false=出せない（呼び出し側で CSS の cutIn に戻す）> */
async function cutin(style, o) {
  o = o || {};
  const def = cutDef(style);
  if (!on() || !def || cutting) return false;
  const por = portrait(o.pic); if (!por) return false;
  cutting = true;
  try {
    await within(fonts(), 900);
    css();
    const z = cutSize(), ov = document.createElement('div'); ov.className = 'gfx-ci';
    const cv = document.createElement('canvas'); cv.width = z.w; cv.height = z.h; cv.style.width = z.cw + 'px'; cv.style.height = z.ch + 'px';
    ov.appendChild(cv); document.body.appendChild(ov);
    const ctx = cv.getContext('2d'), opt = { seed: SEED, theme: o.theme || def.themes[0], portrait: por, title: o.title || '', sub: o.sub || '' };
    FX.drawFrame(ctx, def, 0, opt);
    void ov.offsetWidth; ov.classList.add('on');
    sfx('bang');
    const slamAt = (SLAM[def.id] == null ? .25 : SLAM[def.id]) * def.frames / def.fps * 1000;
    return await new Promise(resolve => {
      const j = { resolve, result: true, t0: performance.now(), drawn: 0, slam: false };
      j.step = (now, budget) => {
        const el = now - j.t0, f = Math.floor(el * def.fps / 1000);
        if (!j.slam && el >= slamAt) { j.slam = true; sfx('combo', 9); try { shake(12); flash('rgba(255,200,60,.35)'); } catch (e) {} }
        if (f >= def.frames || !on()) { end(j); return; }
        if (f !== j.drawn) { FX.drawFrame(ctx, def, f, opt); j.drawn = f; }
      };
      // rAF は裏に回ると止まるので、ゲームの流れを止めないよう時間切れでも必ず終わらせる
      const dog = setTimeout(() => end(j), def.frames / def.fps * 1000 + 2500);
      j.fin = () => { clearTimeout(dog); ov.classList.remove('on'); setTimeout(() => ov.remove(), 160); };
      jobs.push(j); kick();
    }).then(r => new Promise(res => setTimeout(() => res(r), 120)));
  } finally { cutting = false; }
}

/* ---------------- ゲームから呼ぶもの ---------------- */
function enemyEl() { return $('enemySprite'); }
// 主人公：イラスト版は立ち絵（#hero）、なければ体力バー（#player）、それも見えなければ体力の数字
function playerEl() {
  const h = $('hero');
  if (h && h.style.display !== 'none' && h.offsetParent) { const im = h.querySelector('img'); if (im && im.getBoundingClientRect().height > 8) return im; }
  const p = $('player'); if (p && p.getBoundingClientRect().width > 8) return p;
  return $('phpText');
}
// 大きさは画面上の大きさ（#game は画面に合わせて zoom されるので、最小値もそれに合わせる）
const gz = () => { try { return GZ() || 1; } catch (e) { return 1; } };
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
function playerSize(el) { const z = gz(); if (!el) return 160 * z; const r = el.getBoundingClientRect(); return el.tagName === 'IMG' ? clampN(r.height * 1.05, 130 * z, 300 * z) : clampN(r.width * .38, 120 * z, 230 * z); }
function enemySize(el) { return Math.max(200 * gz(), el.getBoundingClientRect().width * 1.3); }
function charTheme(ev) {
  const k = sys();
  try { const t = window.CHR && CHR.atkTheme && CHR.atkTheme(ev); if (t) return t; } catch (e) {}
  if (k === 'mahjong') return 'fire';
  if (k === 'tarot') return 'cosmic';
  if (k === 'colors') { const sc = ev && ev.scoring || [], c = sc[sc.length - 1]; return ['water', 'fire', 'thunder', 'nature', 'cosmic'][c ? c.s : 4] || 'cosmic'; }
  return 'neutral';
}
// プレイヤーの攻撃（ダメージの直前に呼ぶ。待たない）
function attack(ev, dmg) {
  if (!on() || !ev) return;
  const sp = enemyEl(); if (!sp) return;
  const S0 = enemySize(sp);
  if (!(dmg > 0)) { play('miss', { at: sp, size: S0 * .8, theme: 'neutral' }); return; }
  const th = sys() === 'mahjong' && YAKU[ev.key] ? YAKU[ev.key].theme : charTheme(ev), lv = Math.max(0, Math.min(7, ev.lv | 0));
  let [id, k] = LVFX[lv];
  if (sys() === 'hana' && lv <= 3) id = 'sakura_slash';
  // キャラごとの攻撃（meta/roster.js：弱い役のときだけ、そのキャラらしいエフェクトにかえる）
  try { const a = window.CHR && CHR.atkFx && CHR.atkFx(ev, lv); if (a) id = a; } catch (e) {}
  if (Array.isArray(id)) id.forEach((x, i) => play(x, { at: sp, size: S0 * k * (i ? 1.1 : 1), theme: th, delay: i * 60 }));
  else play(id, { at: sp, size: S0 * k, theme: th });
  [...new Set(ev.atts || [])].forEach((a, i) => { const m = ELFX[a]; if (m) play(m[0], { at: sp, size: S0 * .8, theme: m[1], delay: 120 * (i + 1) }); });
}
// ファイナル・ロイヤルの5連撃（i = 0..4）
function royalSlash(sp, i) {
  if (!sp) return;
  const S0 = Math.max(240 * gz(), sp.getBoundingClientRect().width * 1.4);
  if (i < 4) play('slash_x', { at: sp, size: S0, theme: 'blood', rot: [-32, 28, -8, 58][i], dy: (i - 2) * 10 });
  else play('ultimate', { at: sp, size: S0 * 1.5, theme: 'holy' });
}
// 敵の攻撃が主人公に当たる
function enemyHit(e, big) {
  if (!on() || !e) return;
  let st = 'lunge'; try { st = ATK[e.fam] || 'lunge'; } catch (x) {}
  const th = ELTH[e.el] || 'dark', el = playerEl(); if (!el) return;
  const s = playerSize(el) * (big ? 1.35 : 1);
  const list = st === 'cast' ? [(ELFX[e.el] || ELFX.dark)[0]] : st === 'breath' ? [e.el === 'ice' ? 'blizzard' : 'fire_burst'] : ATKFX[st] || ['impact'];
  list.forEach((id, i) => play(id, { at: el, size: s * (id === 'shockwave' ? 1.3 : 1), theme: th, delay: i * 70 }));
}
// 主人公の回復・防御
function player(kind) {
  if (!on()) return;
  const el = playerEl(); if (!el) return; const s = playerSize(el);
  if (kind === 'heal') play('heal', { at: el, size: s, theme: 'nature' });
  else if (kind === 'guard') play('guard', { at: el, size: s, theme: 'water' });
}
// 状態異常のターン処理（燃焼・毒・凍結・麻痺）
function status(isEnemy, kind) {
  if (!on()) return;
  const m = STFX[kind]; if (!m) return;
  const el = isEnemy ? enemyEl() : playerEl(); if (!el) return;
  play(m[0], { at: el, size: (isEnemy ? enemySize(el) : playerSize(el)) * .55, theme: m[1] });
}
// 必殺カットイン（絵がなければ CSS の cutIn）
async function special() {
  if (!on()) return false;
  const k = sys(), sp = SPECIAL[k]; let C = null; try { C = CHARS[k]; } catch (e) {}
  if (!sp || !C) return false;
  if (await cutin(sp.style, { pic: C.img, title: sp.title, sub: sp.sub, theme: sp.theme })) return true;
  try { await cutIn(C.img, sp.title, sp.sub); return true; } catch (e) { return false; }
}
/* ---------------- 役満カットイン ---------------- */
// 絵：BGPIC['yk_'+key] → __AIBG['yk_'+key]（ドット版は BGPIC が空なので画像から読む）→ ハクの立ち絵 ch_haku
const AIMG = {};
function aibg(k) {
  try { const im = ART.all.bg[k]; if (im && im.complete && im.naturalWidth > 0) return im; } catch (e) {}
  if (AIMG[k]) return AIMG[k];
  const u = window.__AIBG && window.__AIBG[k]; if (!u) return null;
  const im = new Image(); im.decoding = 'async'; im.src = u; AIMG[k] = im; return im;
}
async function loaded(im, ms) {
  if (!im) return null;
  if (!(im.complete && im.naturalWidth > 0)) { try { await within(im.decode ? im.decode() : new Promise(r => { im.onload = im.onerror = r; }), ms); } catch (e) {} }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
async function ykPic(key) {
  const k = 'yk_' + key;
  for (const [fk, get] of [[k, () => pic(k)], [k, () => aibg(k)], ['ch_haku', () => pic('ch_haku')], ['ch_haku', () => aibg('ch_haku')]]) {
    const im = await loaded(get(), 1500); if (im) return { fk, im };
  }
  return null;
}
// 出した5枚の牌（ゲームの牌の絵 sysCardURL）
function ykTiles(tiles) {
  return Promise.all((tiles || []).slice(0, 5).map(c => { let u = ''; try { u = sysCardURL(c); } catch (e) {} if (!u) return null; const im = new Image(); im.src = u; return loaded(im, 800); }))
    .then(a => a.filter(Boolean));
}
// 「役満」の判（朱の角印。一度だけ描いて使い回す）
let STAMP = null;
function stamp() {
  if (STAMP) return STAMP;
  const N = 320, h = 138, c = FX.canvas(N, N), x = c.getContext('2d'), r = FX.rng(31), MIN = '"Yu Mincho","YuMincho","Hiragino Mincho ProN","Noto Serif JP","MS PMincho",serif';
  x.translate(N / 2, N / 2);
  x.fillStyle = '#c8161d'; x.beginPath();
  for (let i = 0; i < 48; i++) { const sd = i / 12 | 0, k = (i % 12) / 12, p = [[-h + 2 * h * k, -h], [h, -h + 2 * h * k], [h - 2 * h * k, h], [-h, h - 2 * h * k]][sd]; x.lineTo(p[0] + r.range(-5, 5), p[1] + r.range(-5, 5)); }
  x.closePath(); x.fill();
  x.strokeStyle = '#fff3ea'; x.lineWidth = 8; x.strokeRect(-112, -112, 224, 224); x.lineWidth = 3; x.strokeRect(-100, -100, 200, 200);
  x.fillStyle = '#fff3ea'; x.font = `900 92px ${MIN}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('役', 0, -44); x.fillText('満', 0, 50);
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 110; i++) { x.fillStyle = `rgba(0,0,0,${r.range(.25, .9)})`; x.beginPath(); x.arc(r.range(-h, h), r.range(-h, h), r.range(1, 4.5), 0, FX.TAU); x.fill(); }
  STAMP = c; return c;
}
const YK_D = 1000; // 判を押してから消えるまで(ms)
// 役満カットインの絵の流れ：draw(el) で、始まってから el ms のコマを cv に描く（同じ el なら同じ絵）
//   0〜Dc：カットイン（ライブラリの型）＋エフェクト＋牌が飛んできて上に並ぶ → ts：「役満」の判と役の名前、牌は判の下へ → te：消える
function ykScene(y, por, tims, cv) {
  const def = cutDef(y.style), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, k = H / 720, VW = W / k;
  const cut = FX.canvas(W, H), cx = cut.getContext('2d');
  const opt = { seed: SEED, theme: y.theme, portrait: por, title: y.title, sub: y.sub, params: y.params };
  const Dc = def.frames / def.fps * 1000, ts = Dc - 100, te = ts + YK_D, slamAt = (SLAM[def.id] == null ? .25 : SLAM[def.id]) * Dc;
  const E = FX.ease, seg = FX.seg, lerp = FX.lerp, clamp = FX.clamp, T = FX.theme(y.theme), st = stamp();
  // 重ねるエフェクト（それぞれ自分の小さなキャンバスに描いてから貼る）。最後の1つは判の後ろで鳴る y.end
  const layers = y.fx.map(([id, x, yy, s, d, th]) => ({ def: FX.byId[id], x: x * W, y: yy * H, s: s * H, d, th: th || y.theme }))
    .concat([{ def: FX.byId[y.end], x: W / 2, y: 290 * k, s: 1.45 * H, d: ts, th: y.theme }]).filter(l => l.def && l.def.kind === 'effect');
  layers.forEach(l => { const n = Math.min(512, Math.round(l.s)); l.c = FX.canvas(n, n); l.x2 = l.c.getContext('2d'); l.drawn = -1; });
  // 牌：カットイン中は上に一列（高さ y.row）、判のときは判の下へ
  const n = tims.length, tw = 84, th0 = 118, gap = 10, tw2 = 92, th2 = 130, gap2 = 12;
  const rowA = i => [VW / 2 + (i - (n - 1) / 2) * (tw + gap), y.row || 74], rowB = i => [VW / 2 + (i - (n - 1) / 2) * (tw2 + gap2), 598];
  const from = i => [VW / 2 + (i - (n - 1) / 2) * 260 + (i % 2 ? 90 : -90), 860 + (i % 3) * 40];
  let cf = -1;
  const draw = el => {
    const f = Math.floor(el * def.fps / 1000);
    if (f < def.frames && f !== cf) { FX.drawFrame(cx, def, f, opt); cf = f; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    const fade = 1 - seg(el, te - 200, te);
    ctx.globalAlpha = fade;
    if (f < def.frames) ctx.drawImage(cut, 0, 0);
    // エフェクト
    for (const l of layers) {
      const lf = Math.floor((el - l.d) * l.def.fps / 1000);
      if (lf < 0 || lf >= l.def.frames) continue;
      if (lf !== l.drawn) { FX.drawFrame(l.x2, l.def, lf, { seed: 11, theme: l.th }); l.drawn = lf; }
      ctx.drawImage(l.c, l.x - l.s / 2, l.y - l.s / 2, l.s, l.s);
    }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    // 判の後ろを暗くして、戦闘画面の上でも読めるように
    const dim = seg(el, ts - 260, ts) * fade;
    if (dim > 0) {
      const g = ctx.createRadialGradient(VW / 2, 360, 80, VW / 2, 360, VW * .62);
      g.addColorStop(0, `rgba(8,4,14,${.72 * dim})`); g.addColorStop(1, `rgba(8,4,14,${.45 * dim})`);
      ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 720); ctx.restore();
    }
    // 「役満」の判と役の名前
    const sk = seg(el, ts, ts + 160);
    if (sk > 0) {
      const ring = seg(el, ts + 160, ts + 620);
      if (ring > 0 && ring < 1) FX.add(ctx, () => { FX.softRing(ctx, VW / 2, 290, 150 + 520 * E.outCubic(ring), 40 * (1 - ring) + 6, '#ff6040', .7 * (1 - ring)); FX.blob(ctx, VW / 2, 290, 330, '#ffb070', .45 * (1 - ring)); });
      const sc = lerp(2.8, 1, E.outQuart(sk));
      ctx.save(); ctx.translate(VW / 2, 290); ctx.rotate(-.1); ctx.scale(sc, sc); ctx.globalAlpha = clamp(sk * 3) * fade;
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24 * k; ctx.drawImage(st, -150, -150, 300, 300); ctx.restore();
      const na = seg(el, ts + 120, ts + 320);
      if (na > 0) { ctx.globalAlpha = na * fade; FX.text(ctx, y.title, VW / 2, 470, { size: 64, weight: 900, scale: lerp(1.4, 1, E.outCubic(na)), fill: '#fff6d8', stroke2: T.edge, stroke: '#1a0a00', strokeW: 7, glow: T.glow, glowBlur: 22 * k, spacing: 6 }); }
      ctx.globalAlpha = fade;
    }
    // 牌（ゲームの牌の絵）
    const mv = E.inOutCubic(seg(el, ts - 220, ts + 120));
    tims.forEach((im, i) => {
      const t0 = 120 + i * 75, fk = seg(el, t0, t0 + 380); if (fk <= 0) return;
      const a = rowA(i), b = rowB(i), s0 = from(i), e = E.outBack(fk);
      const px = lerp(lerp(s0[0], a[0], e), b[0], mv), py = lerp(lerp(s0[1], a[1], e), b[1], mv);
      const w = lerp(tw, tw2, mv), h = lerp(th0, th2, mv), rot = (1 - E.outCubic(fk)) * (i - 2) * .55;
      ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 14 * k; ctx.shadowOffsetY = 5 * k;
      ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
      const gl = FX.pulse(el, t0 + 300, t0 + 560) + FX.pulse(el, ts + 140, ts + 520) * .8;
      if (gl > 0) FX.add(ctx, () => FX.blob(ctx, px, py, h * .75, T.glow, .45 * gl));
    });
    ctx.globalAlpha = 1;
  };
  return { draw, ts, te, slamAt };
}
/** GFX.yakuman(key, 出した牌) → Promise。役満を出すたびに毎回。タップで飛ばせる。エフェクトOFF／絵が無いときは CSS のカットイン */
async function yakuman(key, tiles) {
  const y = YAKU[key]; if (!y) return false;
  const [pp, tims] = await Promise.all([ykPic(key), ykTiles(tiles)]);
  if (!on() || cutting || !pp) return ykCSS(y, pp && pp.im, tims);
  const por = portrait(pp.im, pp.fk);
  if (!cutDef(y.style) || !por) return ykCSS(y, pp.im, tims);
  cutting = true;
  try {
    await within(fonts(), 900);
    css();
    const z = cutSize(), ov = document.createElement('div'); ov.className = 'gfx-ci'; ov.style.pointerEvents = 'auto'; ov.style.cursor = 'pointer';
    const cv = document.createElement('canvas'); cv.width = z.w; cv.height = z.h; cv.style.width = z.cw + 'px'; cv.style.height = z.ch + 'px';
    ov.appendChild(cv); document.body.appendChild(ov);
    const sc = ykScene(y, por, tims, cv);
    sc.draw(0);
    void ov.offsetWidth; ov.classList.add('on');
    sfx('bang');
    return await new Promise(resolve => {
      const j = { resolve, result: true, t0: performance.now(), slam: false, stamp: false };
      j.step = now => {
        const el = now - j.t0;
        if (!j.slam && el >= sc.slamAt) { j.slam = true; sfx('combo', 9); try { shake(12); flash('rgba(255,200,60,.35)'); } catch (e) {} }
        if (!j.stamp && el >= sc.ts + 140) { j.stamp = true; sfx('hit', 400, 0); sfx('combo', 9); try { shake(18); flash('rgba(255,70,40,.4)'); } catch (e) {} }
        if (el >= sc.te || !on()) { end(j); return; }
        sc.draw(el);
      };
      // rAF は裏に回ると止まるので、ゲームの流れを止めないよう時間切れでも必ず終わらせる
      const dog = setTimeout(() => end(j), sc.te + 2500);
      ov.addEventListener('click', () => end(j)); // タップで飛ばす
      j.fin = () => { clearTimeout(dog); ov.style.pointerEvents = 'none'; ov.classList.remove('on'); setTimeout(() => ov.remove(), 160); };
      jobs.push(j); kick();
    }).then(r => new Promise(res => setTimeout(() => res(r), 120)));
  } finally { cutting = false; }
}
/** 確認用：役満カットインの ms 時点の1コマ（キャンバス）。GFX.yakumanStill(key, 牌, [ms...], 幅) → Promise<[canvas...]> */
async function yakumanStill(key, tiles, times, w) {
  const y = YAKU[key]; if (!y) return [];
  const [pp, tims] = await Promise.all([ykPic(key), ykTiles(tiles)]);
  const por = pp && portrait(pp.im, pp.fk); if (!por) return [];
  await within(fonts(), 900);
  const cv = FX.canvas(w || 854, Math.round((w || 854) * 9 / 16)), sc = ykScene(y, por, tims, cv);
  return (times || []).map(t => { sc.draw(t); const c = FX.canvas(cv.width, cv.height); c.getContext('2d').drawImage(cv, 0, 0); return c; });
}
// エフェクトOFF（または絵がない）ときの役満カットイン：ゲームの CSS カットイン（.cutin）と同じ作り＋牌の列＋「役満」の判
async function ykCSS(y, img, tims) {
  let o;
  try {
    o = document.createElement('div'); o.className = 'cutin'; o.style.pointerEvents = 'auto'; o.style.cursor = 'pointer';
    o.innerHTML = '<div class="ci-bg"></div><div class="ci-band"><div class="ci-img"></div><div class="ci-lines"></div></div><div class="ci-title"></div>';
    const im = o.querySelector('.ci-img'), tt = o.querySelector('.ci-title'), band = o.querySelector('.ci-band'), bg = o.querySelector('.ci-bg');
    if (img) { im.style.backgroundImage = `url(${img.src})`; im.style.backgroundSize = 'contain'; im.style.backgroundRepeat = 'no-repeat'; }
    tt.appendChild(pxText(y.title, { size: 16, scale: 4, color: '#ffffff', color2: '#ffc020', shadow: '#5a0000' }));
    const sb = pxText(y.sub, { size: 12, scale: 2, color: '#ffe8c0', shadow: '#000' }); sb.style.display = 'block'; sb.style.margin = '6px auto 0'; tt.appendChild(sb);
    const row = document.createElement('div'); row.style.cssText = 'position:absolute;left:50%;top:4%;transform:translateX(-50%);display:flex;gap:6px';
    (tims || []).forEach(t => { const e = document.createElement('img'); e.src = t.src; e.style.cssText = 'height:min(15vh,110px);width:auto;border-radius:6px;box-shadow:0 4px 10px #000;opacity:0'; row.appendChild(e); });
    const sp = document.createElement('div'); sp.style.cssText = 'position:absolute;left:50%;top:44%;width:min(34vh,230px);height:min(34vh,230px);margin:calc(min(34vh,230px)/-2) 0 0 calc(min(34vh,230px)/-2);background:#c8161d;border:6px solid #c8161d;outline:4px solid #fff3ea;outline-offset:-16px;color:#fff3ea;font:900 min(12vh,84px)/1.05 "Yu Mincho","YuMincho","Hiragino Mincho ProN","Noto Serif JP",serif;display:flex;align-items:center;justify-content:center;text-align:center;opacity:0;box-shadow:0 8px 30px rgba(0,0,0,.6)';
    sp.innerHTML = '役<br>満';
    o.append(row, sp); document.body.appendChild(o);
    let skip = false; const done = new Promise(r => o.addEventListener('click', () => { skip = true; r(); }));
    const W = ms => Promise.race([new Promise(r => setTimeout(r, ms)), done]);
    try { flash('rgba(255,255,255,.7)'); } catch (e) {} sfx('bang');
    bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'forwards' });
    band.animate([{ transform: 'translateX(-120%) skewY(-7deg)' }, { transform: 'translateX(0) skewY(-7deg)' }], { duration: 240, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'forwards' });
    [...row.children].forEach((e, i) => e.animate([{ opacity: 0, transform: `translateY(60vh) rotate(${(i - 2) * 25}deg)` }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 150 + i * 75, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'forwards' }));
    await W(240);
    im.animate([{ transform: 'scale(1.18) translateX(-4%)' }, { transform: 'scale(1.02) translateX(4%)' }], { duration: 1400, easing: 'ease-out', fill: 'forwards' });
    tt.animate([{ transform: 'translate(-50%,-50%) scale(3.2) rotate(-4deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', opacity: 1 }], { duration: 200, delay: 180, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => { if (skip) return; sfx('combo', 9); try { shake(12); flash('rgba(255,200,60,.35)'); } catch (e) {} }, 380);
    await W(1150);
    if (!skip) {
      band.animate([{ transform: 'translateX(0) skewY(-7deg)' }, { transform: 'translateX(130%) skewY(-7deg)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      tt.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' });
      sp.animate([{ opacity: 0, transform: 'rotate(-6deg) scale(2.6)' }, { opacity: 1, transform: 'rotate(-6deg) scale(1)' }], { duration: 170, delay: 120, easing: 'ease-in', fill: 'forwards' });
      setTimeout(() => { if (skip) return; sfx('hit', 400, 0); sfx('combo', 9); try { shake(18); flash('rgba(255,70,40,.4)'); } catch (e) {} }, 290);
      await W(1100);
    }
    o.style.pointerEvents = 'none';
    o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' });
    await new Promise(r => setTimeout(r, 190)); // .finished は画面が描かれないと終わらないので、時間で待つ
    return true;
  } catch (e) { console.error('[GFX] yakuman', e); return false; }
  finally { if (o) o.remove(); }
}
// 戦闘開始時の下ごしらえ：文字の読み込み、キャラ画像の切り出し、カットインのキャッシュ（最初のカットインでカクつかないように）
function prewarm() {
  const k = sys(), list = [];
  // 役満の絵（ドット版でも使う画像）を先に読み始める。エフェクトOFFの CSS 版でも使うので on() より前
  if (k === 'mahjong') ['ch_haku'].concat(Object.keys(YAKU).map(y => 'yk_' + y)).forEach(n => { const im = aibg(n); if (im && im.decode) im.decode().catch(() => {}); });
  if (!on()) return;
  let C = null; try { C = CHARS[k]; } catch (e) {}
  if (C && SPECIAL[k] && pic(C.img)) list.push([SPECIAL[k], C.img]);
  if (k === 'trump') { let pk = pic('ace_cut') ? 'ace_cut' : 'ch_ace'; try { if (window.CHR) { if (!CHR.sig('trump')) pk = ''; else pk = CHR.royalPic(); } } catch (e) {} if (pk && pic(pk)) list.push([ROYAL, pk]); }
  if (!list.length) return;
  fonts();
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 1200 }) : f => setTimeout(f, 300);
  let i = 0;
  const next = () => {
    const it = list[i++]; if (!it || cutting) return;
    try {
      const def = cutDef(it[0].style), por = portrait(it[1]), z = cutSize();
      if (def && por) { const c = FX.canvas(z.w, z.h), x = c.getContext('2d'), opt = { seed: SEED, theme: it[0].theme, portrait: por, title: it[0].title, sub: it[0].sub };
        [.3, .55].forEach(t => FX.drawFrame(x, def, Math.floor(def.frames * t), opt)); }
    } catch (e) {}
    idle(next);
  };
  idle(next);
}
function set(v) { ls.set(LSK, v ? '1' : '0'); if (!v) stopAll(); }

window.GFX = { on, set, play, cutin, stopAll, prewarm, attack, royalSlash, enemyHit, player, status, special, yakuman, yakumanStill,
  tables: { ELFX, ELTH, LVFX, ATKFX, STFX, SPECIAL, ROYAL, YAKU, FACE } };
})();
