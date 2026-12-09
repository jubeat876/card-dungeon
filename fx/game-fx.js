/* 五界の札使い ― エフェクト／カットインのつなぎ（GFX）
   - 光・粒子・斬撃だけをコードで描く（fx/core.js・fx/effects/*.js・fx/cutins/cutins.js はライブラリをそのままコピー）。
   - キャラの絵は必ずゲームの ChatGPT 画像（BGPIC）を使う。コード製の立ち絵（portraits.js）は読み込まない。
     絵が無いとき（ドット版は BGPIC が空）は、ゲーム本来の CSS カットイン cutIn() に戻す。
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
const TXT = [...new Set([ROYAL, ...Object.values(SPECIAL)].map(s => s.title + s.sub).join('') + '奥義')].join('');
let fontP = null;
function fonts() {
  if (fontP) return fontP;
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
// ゲームの画像 → カットイン用の絵（キャラは顔まわりを正方形に切り出し、横長の ace_cut はそのまま）
const PCACHE = new WeakMap();
function portrait(p) {
  const key = typeof p === 'string' ? p : '';
  const img = key ? pic(key) : p;
  if (!img) return null;
  let c = PCACHE.get(img); if (c) return c;
  const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height; if (!nw || !nh) return null;
  if (nw / nh > 1.3) { const k = Math.min(1, 960 / nw); c = FX.canvas(Math.round(nw * k), Math.round(nh * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); }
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
  const th = charTheme(ev), lv = Math.max(0, Math.min(7, ev.lv | 0));
  let [id, k] = LVFX[lv];
  if (sys() === 'hana' && lv <= 3) id = 'sakura_slash';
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
// 戦闘開始時の下ごしらえ：文字の読み込み、キャラ画像の切り出し、カットインのキャッシュ（最初のカットインでカクつかないように）
function prewarm() {
  if (!on()) return;
  const k = sys(), list = [];
  let C = null; try { C = CHARS[k]; } catch (e) {}
  if (C && SPECIAL[k] && pic(C.img)) list.push([SPECIAL[k], C.img]);
  if (k === 'trump') { const pk = pic('ace_cut') ? 'ace_cut' : 'ch_ace'; if (pic(pk)) list.push([ROYAL, pk]); }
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

window.GFX = { on, set, play, cutin, stopAll, prewarm, attack, royalSlash, enemyHit, player, status, special,
  tables: { ELFX, ELTH, LVFX, ATKFX, STFX, SPECIAL, ROYAL } };
})();
