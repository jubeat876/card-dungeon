/* Special-move cut-ins (カットイン). 1280x720 @30fps overlays, transparent outside the band.
   Everything is laid out in a virtual space 720 px high (width follows the aspect), so any output size works.
   Portrait: o.portrait (user image) or FX.portrait(o.p.char || default kind). */
(function () {
'use strict';
const FX = window.FX; if (!FX) return;
const TAU = Math.PI * 2, E = FX.ease, seg = FX.seg, clamp = FX.clamp, lerp = FX.lerp, mix = FX.mix, rgba = FX.rgba;
const MINCHO = '"Yu Mincho","YuMincho","Hiragino Mincho ProN","Noto Serif JP","MS PMincho",serif';
const GOTHIC = '"Yu Gothic","YuGothic","Hiragino Kaku Gothic ProN","Noto Sans JP","Meiryo",sans-serif';
const ALL = ['fire', 'ice', 'thunder', 'wind', 'water', 'holy', 'dark', 'poison', 'blood', 'nature', 'earth', 'cosmic', 'neutral'];
const themesFirst = (...f) => [...f, ...ALL.filter(k => !f.includes(k))];

/* ---------------- shared helpers ---------------- */
function view(ctx, o) { const k = o.H / 720; ctx.scale(k, k); o.k = k; return { W: o.W / k, H: 720, k }; }
const CACHE = new Map();
function cached(key, make) { let v = CACHE.get(key); if (!v) { v = make(); CACHE.set(key, v); while (CACHE.size > 48) CACHE.delete(CACHE.keys().next().value); } return v; }
function getPortrait(o, kind, hi) {
  if (o.portrait) return o.portrait;
  if (!FX.portrait) return null;
  kind = kind || o.p.char || 'swordsman';
  if (kind === 'eyes') return FX.portrait('eyes', 1280, 420, o.theme, o.seed);
  return hi ? FX.portrait(kind, 900, 1200, o.theme, o.seed) : FX.portrait(kind, 600, 800, o.theme, o.seed);
}
const isStandin = img => !!(img && img.fxKind);
const isBust = img => isStandin(img) && img.fxKind !== 'eyes';
const focusOf = img => img.fxFocus || { x: .5, y: .32 };
const eyesOf = img => img.fxEyes || { x: .5, y: .3, w: .4 };
const handOf = img => img.fxHand || { x: .5, y: .74 };
// draw img with normalised point (fx,fy) at (px,py), uniform scale sc; flip mirrors around px
function placeAt(ctx, img, fx, fy, px, py, sc, flip) {
  const w = img.width * sc, h = img.height * sc;
  ctx.save(); ctx.translate(px, py); if (flip) ctx.scale(-1, 1); ctx.drawImage(img, -fx * w, -fy * h, w, h); ctx.restore();
}
// cover-fit img into rect (never stretched), focal point placed at (ax,ay) of the rect, clamped so the rect stays covered
function cover(ctx, img, x, y, w, h, a = {}) {
  const sc = Math.max(w / img.width, h / img.height) * (a.zoom || 1), dw = img.width * sc, dh = img.height * sc;
  const fx = a.fx == null ? .5 : a.fx, fy = a.fy == null ? .5 : a.fy;
  const ax = a.flip ? 1 - (a.ax == null ? .5 : a.ax) : (a.ax == null ? .5 : a.ax), ay = a.ay == null ? .5 : a.ay;
  let dx = x + w * ax - fx * dw + (a.dx || 0) * (a.flip ? -1 : 1), dy = y + h * ay - fy * dh + (a.dy || 0);
  dx = clamp(dx, x + w - dw, x); dy = clamp(dy, y + h - dh, y);
  ctx.save(); if (a.flip) { ctx.translate(2 * x + w, 0); ctx.scale(-1, 1); } ctx.drawImage(img, dx, dy, dw, dh); ctx.restore();
}
// portrait inside a band: stand-ins are placed by their face (no hard crop edge), user images are cover-fitted into the region
function bandPortrait(ctx, img, region, a) {
  if (!img) return;
  if (isBust(img)) {
    const b = img.fxBand || { x: focusOf(img).x, y: focusOf(img).y, h: .42 };
    placeAt(ctx, img, b.x, b.y, a.px, a.py, region.h * (a.fit || 1) / (b.h * img.height) * (a.zoom || 1), a.flip); return;
  }
  ctx.save(); ctx.beginPath(); ctx.rect(region.x, region.y, region.w, region.h); ctx.clip();
  const f = isStandin(img) ? focusOf(img) : { x: .5, y: .3 };
  cover(ctx, img, region.x, region.y, region.w, region.h, { fx: f.x, fy: f.y, ax: .5, ay: .45, zoom: (a.zoom || 1) * 1.04, flip: isStandin(img) ? a.flip : !!a.flipUser, dx: a.dx || 0 });
  ctx.restore();
}
// native-resolution close-up of a stand-in bust (eyes / hand), sized w x h; null for user images
function closeUp(o, img, at, w, h, span) {
  if (!isBust(img) || !FX.portrait) return null;
  const base = at === 'eyes' ? eyesOf(img).w * 600 : 260, s0 = Math.max(w / 600, h / 800), s = span * w / base;
  return FX.portrait(img.fxKind, Math.round(w), Math.round(h), o.theme, o.seed, { at, zoom: Math.max(1, Math.round(s / s0 * 20) / 20) });
}
// black (or tinted) silhouette of an image, cached per image
const SIL = new WeakMap();
function silhouette(img, col) {
  let m = SIL.get(img); if (!m) { m = {}; SIL.set(img, m); }
  if (!m[col]) { const c = FX.canvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); m[col] = c; }
  return m[col];
}
// scratch canvas (same pixel size as the output) for per-frame compositing
function scratch(o, id) {
  const c = cached('scr|' + id + '|' + o.W + 'x' + o.H, () => FX.canvas(o.W, o.H)), x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, c.width, c.height); x.scale(o.k, o.k);
  return [c, x];
}
const hasLatin = s => /[A-Za-z0-9]/.test(s);
function fitSize(ctx, str, font, maxW, maxSize, spacing = 0, weight = 900) {
  ctx.save(); ctx.font = `${weight} 100px ${font}`; if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = (spacing * 100) + 'px';
  const w = ctx.measureText(str).width; ctx.restore();
  return Math.max(10, Math.min(maxSize, maxW / Math.max(1, w) * 100));
}
// the big title: metallic gradient fill, dark inner outline, coloured outer outline + glow
function drawTitle(ctx, o, str, x, y, size, a = {}) {
  if (!str) return;
  const th = o.th, font = a.font || MINCHO, sw = a.sw || Math.max(4, size * .085), sp = (a.spacing || 0) * size;
  const g = ctx.createLinearGradient(0, -size * .55, 0, size * .5), cs = a.colors || ['#ffffff', th.core, th.main, mix(th.main, th.edge, .65)];
  g.addColorStop(0, cs[0]); g.addColorStop(.44, cs[1]); g.addColorStop(.56, cs[2]); g.addColorStop(1, cs[3]);
  ctx.save(); ctx.globalAlpha *= a.alpha == null ? 1 : a.alpha;
  FX.text(ctx, str, x + (a.align ? 0 : sp / 2), y, { size, font, weight: 900, skew: a.skew, rot: a.rot, scale: a.scale, spacing: sp, align: a.align,
    stroke2: a.outer || th.edge, stroke: a.inner || mix(th.dark, '#000000', .55), strokeW: sw,
    glow: a.glow === false ? null : (a.glow || th.glow), glowBlur: (a.glowBlur || size * .4) * (o.k || 1), fill: a.fill || g });
  ctx.restore();
}
// slam-in title (big → normal with a white impact flash and a glow echo)
function slamTitle(ctx, o, t, t0, str, x, y, size, a = {}) {
  if (t < t0 || !str) return;
  const d = a.dur || .07, k = seg(t, t0, t0 + d), e = E.outQuart(k), base = a.scale || 1;
  drawTitle(ctx, o, str, x, y, size, Object.assign({}, a, { scale: base * lerp(a.from || 2.4, 1, e), alpha: clamp(k * 3) * (a.alpha == null ? 1 : a.alpha) }));
  const f = seg(t, t0 + d, t0 + d + .13);
  if (k >= 1 && f < 1) {
    const al = (a.alpha == null ? 1 : a.alpha) * (1 - f), sp = (a.spacing || 0) * size, xx = x + (a.align ? 0 : sp / 2);
    FX.add(ctx, () => {
      FX.text(ctx, str, xx, y, { size, font: a.font || MINCHO, weight: 900, skew: a.skew, rot: a.rot, scale: base * (1 + E.outCubic(f) * .45), spacing: sp, align: a.align, fill: rgba(o.th.glow, .5 * al) });
      FX.text(ctx, str, xx, y, { size, font: a.font || MINCHO, weight: 900, skew: a.skew, rot: a.rot, scale: base, spacing: sp, align: a.align, fill: rgba('#ffffff', .75 * al * al) });
    });
  }
}
function drawSub(ctx, o, x, y, size, a = {}) {
  if (!o.sub) return;
  ctx.save(); ctx.globalAlpha *= a.alpha == null ? 1 : a.alpha; size *= 1.15;
  const s = Math.min(size, fitSize(ctx, o.sub, a.font || GOTHIC, a.maxW || 600, size, .25, 700));
  FX.text(ctx, o.sub, x, y, { size: s, font: a.font || GOTHIC, weight: 700, spacing: s * .25, align: a.align || 'center', skew: a.skew, rot: a.rot, stroke: a.stroke || 'rgba(0,0,0,.85)', strokeW: Math.max(3, s * .22), fill: a.fill || '#ffffff', glow: o.th.glow, glowBlur: 10 * (o.k || 1) });
  ctx.restore();
}
function shake(o, t, t0, amp, dur = .12) { const k = seg(t, t0, t0 + dur); if (k <= 0 || k >= 1) return [0, 0]; const r = FX.rng(o.seed * 99 + o.frame * 7 + 1), a = amp * (1 - k) * (1 - k); return [(r() * 2 - 1) * a, (r() * 2 - 1) * a]; }
// glowing straight line (edge lines of bands)
function glowLine(ctx, x0, y0, x1, y1, w, col, core, a = 1) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(col, .22 * a); ctx.lineWidth = w * 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = rgba(col, .6 * a); ctx.lineWidth = w * 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = rgba(core, a); ctx.lineWidth = w * .7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
function boltPath(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); }
function drawBolt(ctx, b, th, a, wMul = 1) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  [[16, th.glow, .18], [7, th.main, .55], [2.6, th.core, 1]].forEach(([w, c, al]) => {
    ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = w * wMul; boltPath(ctx, b.main); ctx.stroke();
    ctx.lineWidth = w * wMul * .55; b.branches.forEach(br => { boltPath(ctx, br); ctx.stroke(); });
  });
}
function halftone(ctx, col) {
  return cached('tone|' + col, () => { const c = FX.canvas(10, 10), x = c.getContext('2d'); x.fillStyle = col; x.beginPath(); x.arc(2.5, 2.5, 1.6, 0, TAU); x.arc(7.5, 7.5, 1.6, 0, TAU); x.fill(); return c; });
}

/* ======================================================================
   1. band_diag 斜め帯
   ====================================================================== */
FX.cutin({
  id: 'band_diag', name: '斜め帯', frames: 42, fps: 30, params: { char: 'swordsman' },
  themes: themesFirst('fire', 'ice', 'thunder', 'dark', 'holy', 'blood'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 31 + 7);
    const streaks = FX.particles(R, 46, r => ({ y: r.range(-.48, .48), len: r.range(160, 620), w: r.range(2, 7), sp: r.range(.7, 1.6), x0: r(), a: r.range(.18, .6), hot: r() < .3 }));
    const sparks = FX.particles(R, 22, r => ({ x0: r(), y: r.range(-.7, .7), sp: r.range(.8, 1.6), s: r.range(2, 4.5) }));
    if (t >= .97) return;
    const img = getPortrait(o);
    const ang = -.12, BH = 290, BL = W * 1.7;
    const open = E.outExpo(seg(t, .04, .15)), out = seg(t, .82, .95);
    const h = BH * open * (1 - E.inCubic(seg(t, .83, .92)));
    const exitX = -E.inExpo(out) * W * 1.1;
    const [sx, sy] = shake(o, t, .17, 10);
    ctx.save(); ctx.translate(W / 2 + sx, H * .54 + sy); ctx.rotate(ang);
    // accent strips sliding the other way (graphic layering)
    const sk = E.outExpo(seg(t, .06, .2)) * (1 - E.inExpo(out)), sa = 1 - seg(t, .84, .9);
    if (sk > 0 && sa > 0) {
      const off = (1 - sk) * W * 1.2;
      ctx.fillStyle = rgba(th.main, .85 * sa); ctx.fillRect(-W * .62 + off, -BH / 2 - 44, W * .78, 9);
      ctx.fillStyle = rgba(mix(th.dark, '#000000', .3), .85 * sa); ctx.fillRect(-W * .1 - off, BH / 2 + 28, W * .7, 22);
      ctx.fillStyle = rgba(th.core, .9 * sa); ctx.fillRect(W * .18 - off * 1.4, BH / 2 + 56, W * .4, 4);
    }
    if (h > .5) {
      ctx.save(); ctx.beginPath(); ctx.rect(-BL / 2, -h / 2, BL, h); ctx.clip();
      const g = ctx.createLinearGradient(0, -BH / 2, 0, BH / 2);
      g.addColorStop(0, mix(th.edge, th.main, .35)); g.addColorStop(.28, th.edge); g.addColorStop(.72, mix(th.dark, '#000000', .2)); g.addColorStop(1, mix(th.dark, '#000000', .55));
      ctx.fillStyle = g; ctx.fillRect(-BL / 2, -BH / 2, BL, BH);
      const px = W * .2 + (1 - E.outCubic(seg(t, .05, .22))) * 760 - 50 * t + exitX * .6;
      FX.add(ctx, () => {
        FX.blob(ctx, px, -10, 360, th.main, .5); FX.blob(ctx, px, -10, 150, th.core, .3);
        streaks.forEach(s => { const x = ((s.x0 - t * s.sp * 2.4) % 1 + 1) % 1 * (BL + 800) - BL / 2 - 400; FX.streak(ctx, x + s.len, s.y * BH, Math.PI, s.len, s.w, s.hot ? th.core : th.main, s.a); });
      });
      // dark gradient at the left so the title reads
      const g2 = ctx.createLinearGradient(-W / 2, 0, W * .05, 0); g2.addColorStop(0, 'rgba(0,0,0,.45)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2; ctx.fillRect(-BL / 2, -BH / 2, BL / 2 + W * .05, BH);
      bandPortrait(ctx, img, { x: -W * .02, y: -BH / 2, w: W * .56, h: BH }, { px, py: 0, fit: 1, flip: true, zoom: 1 + .05 * t });
      FX.add(ctx, () => {
        sparks.forEach(s => { const x = ((s.x0 - t * s.sp * 1.6) % 1 + 1) % 1 * BL - BL / 2; FX.blob(ctx, x, s.y * BH * .5, s.s * 4, th.glow, .5); FX.circle(ctx, x, s.y * BH * .5, s.s * .6, th.core, 1); });
        streaks.slice(0, 7).forEach(s => { const x = ((s.x0 * 1.7 - t * s.sp * 3.4) % 1 + 1) % 1 * (BL + 1200) - BL / 2 - 600; FX.streak(ctx, x + s.len * 1.6, s.y * BH * .9, Math.PI, s.len * 1.6, s.w * .7, '#ffffff', .35); });
      });
      // white flash on open
      const fl = 1 - seg(t, .05, .12); if (fl > 0 && t > .04) { ctx.fillStyle = rgba('#ffffff', .7 * fl * fl); ctx.fillRect(-BL / 2, -BH / 2, BL, BH); }
      ctx.restore();
    }
    // edge lines (with leading sweep before the band opens)
    const lk = E.outExpo(seg(t, 0, .08)), x1 = lerp(-BL / 2, BL / 2, lk), la = 1 - seg(t, .9, .96);
    FX.add(ctx, () => {
      glowLine(ctx, -BL / 2, -h / 2 - 2, x1, -h / 2 - 2, 4, th.main, '#ffffff', la);
      glowLine(ctx, -BL / 2, h / 2 + 2, x1, h / 2 + 2, 4, th.main, '#ffffff', la);
      if (h > 20) { glowLine(ctx, -BL / 2, -h / 2 - 16, BL / 2, -h / 2 - 16, 1.5, th.main, th.core, .7 * la * open); glowLine(ctx, -BL / 2, h / 2 + 16, BL / 2, h / 2 + 16, 1.5, th.main, th.core, .7 * la * open); }
      if (t < .12) { const a = 1 - seg(t, .06, .12); FX.blob(ctx, x1, 0, 160, th.glow, .8 * a); FX.star(ctx, x1, 0, 220, '#ffffff', a, 4, .05, 0); }
    });
    // title + sub
    const ta = 1 - seg(t, .84, .92), tx = -W * .245 + exitX;
    const size = fitSize(ctx, o.title, MINCHO, W * .42, 140);
    slamTitle(ctx, o, t, .15, o.title, tx, 14, size, { skew: -.16, alpha: ta, scale: 1 + .04 * seg(t, .22, .84) });
    if (t > .2) { const a = seg(t, .2, .26) * ta; drawSub(ctx, o, tx, -size * .5 - 34, 26, { alpha: a, maxW: W * .4, skew: -.16 }); }
    ctx.restore();
  }
});

/* ======================================================================
   2. band_eyes 目元帯
   ====================================================================== */
FX.cutin({
  id: 'band_eyes', name: '目元帯', frames: 40, fps: 30, params: { char: 'eyes' },
  themes: themesFirst('fire', 'ice', 'thunder', 'dark', 'holy', 'cosmic', 'blood'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 17 + 3);
    const streaks = FX.particles(R, 26, r => ({ y: r.range(-.5, .5), len: r.range(200, 700), w: r.range(1, 3), sp: r.range(.6, 1.4), x0: r(), a: r.range(.15, .4) }));
    if (t >= .97) return;
    let img = getPortrait(o);
    if (img && img.fxHuman) img = getPortrait(o, 'eyes'); // human stand-ins: use the detailed eyes close-up
    const cy = H * .4, BH = 210;
    const lw = W * E.outExpo(seg(t, 0, .07)) * (1 - E.inQuart(seg(t, .88, .95)));
    const h = BH * E.outExpo(seg(t, .05, .15)) * (1 - E.inCubic(seg(t, .82, .9)));
    if (h > .5 && img) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, cy - h / 2, W, h); ctx.clip();
      ctx.fillStyle = mix(th.dark, '#000000', .5); ctx.fillRect(0, cy - BH / 2, W, BH);
      const z = 1 + .07 * E.outCubic(seg(t, .1, .85)), drift = -30 * t;
      let sc, f, src = img;
      const cu = closeUp(o, img, 'eyes', W, BH, .5);
      if (cu) { src = cu; f = { x: .5, y: .5 }; sc = z * 1.03; }
      else if (img.fxKind === 'eyes') { f = { x: .5, y: (img.fxIris ? img.fxIris[0].y : .55) }; sc = Math.max(W / img.width, BH / img.height) * 1.02 * z; }
      else { const e = eyesOf(img); f = { x: e.x, y: e.y }; sc = Math.max(W * .62 / (e.w * img.width), BH / img.height) * z; }
      const fl = isStandin(img) ? false : !!o.p.flip;
      placeAt(ctx, src, f.x, f.y, W / 2 + drift, cy, sc, fl);
      // shine sweeping across the eyes
      const gk = seg(t, .26, .5);
      if (gk > 0 && gk < 1) FX.add(ctx, () => {
        const gx = lerp(-300, W + 300, E.inOutCubic(gk));
        ctx.save(); ctx.translate(gx, cy); ctx.transform(1, 0, -.6, 1, 0, 0);
        const g = ctx.createLinearGradient(-90, 0, 90, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, rgba('#ffffff', .55)); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(-90, -BH, 180, BH * 2); ctx.fillStyle = rgba(th.core, .5); ctx.fillRect(40, -BH, 14, BH * 2); ctx.restore();
      });
      // glints on the irises
      if (img.fxIris) FX.add(ctx, () => img.fxIris.forEach((ir, i) => {
        const ix = W / 2 + drift + (ir.x - f.x) * img.width * sc, iy = cy + (ir.y - f.y) * img.height * sc;
        const gx = lerp(-300, W + 300, E.inOutCubic(gk)), p = gk > 0 && gk < 1 ? Math.max(0, 1 - Math.abs(gx - ix) / 160) : 0;
        const hold = seg(t, .5, .56) * (1 - seg(t, .8, .86)) * .45;
        const a = Math.max(p, hold);
        if (a > 0) { FX.blob(ctx, ix - 22 * sc, iy - 24 * sc, 60 * sc + 40 * a, th.glow, .6 * a); FX.star(ctx, ix - 22 * sc, iy - 24 * sc, (70 + 60 * p) * sc, '#ffffff', a, 4, .06, .25 + i * .2); }
      }));
      FX.add(ctx, () => streaks.forEach(s => { const x = ((s.x0 - t * s.sp * 1.5) % 1 + 1) % 1 * (W + 900) - 450; FX.streak(ctx, x + s.len, cy + s.y * BH, Math.PI, s.len, s.w, th.main, s.a); }));
      // top/bottom shade (letterbox feel)
      const g = ctx.createLinearGradient(0, cy - BH / 2, 0, cy + BH / 2);
      g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.2, 'rgba(0,0,0,0)'); g.addColorStop(.8, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
      ctx.fillStyle = g; ctx.fillRect(0, cy - BH / 2, W, BH);
      const fl2 = 1 - seg(t, .07, .15); if (fl2 > 0) { ctx.fillStyle = rgba('#ffffff', .75 * fl2 * fl2); ctx.fillRect(0, cy - BH / 2, W, BH); }
      ctx.restore();
    }
    const x0 = W / 2 - lw / 2, x1 = W / 2 + lw / 2, la = 1 - seg(t, .92, .96);
    FX.add(ctx, () => { glowLine(ctx, x0, cy - h / 2, x1, cy - h / 2, 3.2, th.main, '#ffffff', la); glowLine(ctx, x0, cy + h / 2, x1, cy + h / 2, 3.2, th.main, '#ffffff', la); });
    // title under the band
    const ta = 1 - seg(t, .84, .92), size = fitSize(ctx, o.title, MINCHO, W * .8, 120, .06);
    const ty = cy + BH / 2 + 34 + size * .55;
    ctx.save(); ctx.translate(W / 2, ty); ctx.scale(1 + seg(t, .84, .92) * .5, 1 - seg(t, .84, .92) * .6);
    slamTitle(ctx, o, t, .15, o.title, 0, 0, size, { alpha: ta, spacing: .06, from: 2.1 });
    ctx.restore();
    if (t > .22) drawSub(ctx, o, W / 2, cy - BH / 2 - 30, 24, { alpha: seg(t, .22, .28) * ta, maxW: W * .6 });
  }
});

/* ======================================================================
   3. focus_zoom 集中線 (full screen)
   ====================================================================== */
FX.cutin({
  id: 'focus_zoom', name: '集中線', frames: 40, fps: 30, params: { char: 'brawler' },
  themes: themesFirst('fire', 'thunder', 'blood', 'dark', 'ice', 'holy'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th;
    if (t >= .97) return;
    const img = getPortrait(o, null, true);
    const fade = seg(t, 0, .05) * (1 - seg(t, .86, .92));
    const outZ = 1 + E.inCubic(seg(t, .82, .92)) * .35;
    const cx = W / 2, cy = H * .44;
    const [sx, sy] = shake(o, t, .18, 16, .14);
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(cx + sx, cy + sy); ctx.scale(outZ, outZ); ctx.translate(-cx, -cy);
    const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, W * .72);
    g.addColorStop(0, th.edge); g.addColorStop(.35, mix(th.dark, th.edge, .35)); g.addColorStop(1, mix(th.dark, '#000000', .55));
    ctx.fillStyle = g; ctx.fillRect(-W * .2, -H * .2, W * 1.4, H * 1.4);
    const fr = FX.rng(o.seed * 13 + Math.floor(o.frame / 2) * 7 + 1), inner = 300 - 40 * E.outCubic(seg(t, .15, .3)) + 12 * Math.sin(t * 40);
    FX.add(ctx, () => { FX.blob(ctx, cx, cy, 420, th.glow, .55); FX.blob(ctx, cx, cy, 180, th.core, .35); });
    FX.focusLines(ctx, fr, cx, cy, inner, W * 1.1, 120, th.core, .5, 12);
    FX.focusLines(ctx, fr, cx, cy, inner * 1.2, W * 1.1, 60, th.main, .55, 16);
    if (img) {
      const zin = lerp(.28, 1, E.outExpo(seg(t, .02, .19))) * (1 + .07 * seg(t, .19, .86));
      let sc, f;
      if (isBust(img)) { f = focusOf(img); sc = H * 1.08 / img.height; } else { f = isStandin(img) ? focusOf(img) : { x: .5, y: .35 }; sc = Math.max(H * .95 / img.height, W * .45 / img.width); }
      const fy = H * .41;
      placeAt(ctx, img, f.x, f.y, cx, fy + (1 - zin) * 40, sc * zin, !!o.p.flip && !isStandin(img));
    }
    // title
    const size = fitSize(ctx, o.title, MINCHO, W * .86, 150, .04);
    const ty = H * .8;
    if (t > .18) { ctx.fillStyle = rgba('#000000', .45 * seg(t, .18, .24)); ctx.fillRect(-W, ty - size * .62, W * 3, size * 1.24); }
    slamTitle(ctx, o, t, .17, o.title, cx, ty, size, { spacing: .04, skew: -.08, from: 2.8 });
    if (t > .24) drawSub(ctx, o, cx, ty - size * .62 - 26, 26, { alpha: seg(t, .24, .3), maxW: W * .5 });
    ctx.restore();
    // impact + exit flashes
    const f1 = (t >= .17 ? Math.pow(1 - seg(t, .2, .27), 2) : 0) * .7, f2 = seg(t, .84, .87) * Math.pow(1 - seg(t, .87, .95), 2) * .75;
    const fa = Math.max(f1 * fade, f2);
    if (fa > 0) { ctx.fillStyle = rgba(mix('#ffffff', th.core, .3), fa); ctx.fillRect(0, 0, W, H); }
  }
});

/* ======================================================================
   4. shatter ガラス割れ
   ====================================================================== */
function shardsFor(seed, W, H, px, py, rays, rings) {
  return cached('shards|' + seed + '|' + W + '|' + px + '|' + rays + '|' + rings.join(), () => {
    const r = FX.rng(seed * 4241 + 9), n = rays, ang = [], pts = [];
    for (let i = 0; i < n; i++) ang.push((i + r.range(-.32, .32)) / n * TAU);
    for (let i = 0; i < n; i++) { pts.push([]); for (let j = 0; j < rings.length; j++) { const rr = rings[j] * (j ? r.range(.82, 1.18) : 0), a = ang[i] + (j ? r.range(-.06, .06) : 0); pts[i].push([px + Math.cos(a) * rr, py + Math.sin(a) * rr]); } }
    const out = [], maxD = Math.hypot(W, H);
    for (let i = 0; i < n; i++) for (let j = 0; j < rings.length - 1; j++) {
      const a = pts[i][j], b = pts[(i + 1) % n][j], c = pts[(i + 1) % n][j + 1], d = pts[i][j + 1];
      const polys = j === 0 ? [[a, c, d]] : (r() < .5 ? [[a, b, c], [a, c, d]] : [[a, b, c, d]]);
      polys.forEach(pp => {
        const cxx = pp.reduce((s, q) => s + q[0], 0) / pp.length, cyy = pp.reduce((s, q) => s + q[1], 0) / pp.length;
        const dist = Math.hypot(cxx - px, cyy - py), dir = Math.atan2(cyy - py, cxx - px);
        out.push({ pts: pp, cx: cxx, cy: cyy, d: dist / maxD, dir, v: r.range(.6, 1.4), rot: r.range(-3, 3), spin: r.range(1, 3.5), shade: r.range(-.12, .2) });
      });
    }
    return out;
  });
}
function shatterBand(ctx, o, t, W, H, img, exitK) {
  const th = o.th, cy = H * .52, BH = 320, sl = .08;
  const top = x => cy - BH / 2 - sl * (x - W / 2), bot = x => cy + BH / 2 - sl * (x - W / 2);
  ctx.save(); ctx.beginPath(); ctx.moveTo(-10, top(-10)); ctx.lineTo(W + 10, top(W + 10)); ctx.lineTo(W + 10, bot(W + 10)); ctx.lineTo(-10, bot(-10)); ctx.closePath(); ctx.clip();
  const g = ctx.createLinearGradient(0, cy - BH / 2 - 60, 0, cy + BH / 2 + 60);
  g.addColorStop(0, mix(th.dark, '#000000', .4)); g.addColorStop(.5, mix(th.edge, th.dark, .45)); g.addColorStop(1, mix(th.dark, '#000000', .6));
  ctx.fillStyle = g; ctx.fillRect(-10, cy - BH, W + 20, BH * 2);
  const fr = FX.rng(o.seed * 5 + Math.floor(o.frame / 2) * 3 + 2), pxp = W * .3;
  FX.add(ctx, () => { FX.blob(ctx, pxp, cy, 380, th.main, .45); FX.focusLines(ctx, fr, pxp, cy, 200, W, 70, th.core, .3, 10); });
  bandPortrait(ctx, img, { x: 0, y: cy - BH / 2, w: W * .55, h: BH }, { px: pxp + 30 * t, py: cy, fit: 1, zoom: 1 + .06 * t });
  ctx.restore();
  FX.add(ctx, () => { glowLine(ctx, -10, top(-10), W + 10, top(W + 10), 3.5, th.main, '#ffffff', 1); glowLine(ctx, -10, bot(-10), W + 10, bot(W + 10), 3.5, th.main, '#ffffff', 1); });
  const size = fitSize(ctx, o.title, MINCHO, W * .44, 140);
  const tx = W * .73, ty = cy - sl * (tx - W / 2) + 10;
  slamTitle(ctx, o, t, .22, o.title, tx, ty, size, { rot: -Math.atan(sl), skew: -.1 });
  if (t > .28) drawSub(ctx, o, tx, ty - size * .55 - 30, 26, { alpha: seg(t, .28, .34), maxW: W * .4, rot: -Math.atan(sl) });
}
FX.cutin({
  id: 'shatter', name: 'ガラス割れ', frames: 46, fps: 30, params: { char: 'beast' },
  themes: themesFirst('ice', 'dark', 'blood', 'thunder', 'fire', 'cosmic'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th;
    if (t >= .97) return;
    const img = getPortrait(o);
    const ip = [W * .56, H * .46];
    const glass = shardsFor(o.seed, Math.round(W), H, ip[0], ip[1], 13, [0, 70, 170, 300, 470, 720, 1500]);
    // --- the band (revealed behind the glass, shatters on exit)
    const exitK = seg(t, .8, .96);
    if (t >= .075) {
      if (exitK <= 0) shatterBand(ctx, o, t, W, H, img, 0);
      else {
        const [bc, bx] = scratch(o, 'shatterband'); shatterBand(bx, o, t, W, H, img, exitK);
        const bs = shardsFor(o.seed + 7, Math.round(W), H, W * .5, H * .52, 12, [0, 90, 200, 340, 520, 1400]);
        bs.forEach(s => {
          if (!s.pts.some(p => Math.abs(p[1] - H * .52) < 230)) return; // only pieces that carry the band
          const k = clamp((exitK - s.d * .5) / .62); if (k >= 1) return;
          const e = E.inQuad(k), dist = e * (220 + 380 * s.v);
          ctx.save(); ctx.globalAlpha = 1 - E.inCubic(k);
          ctx.translate(s.cx + Math.cos(s.dir) * dist, s.cy + Math.sin(s.dir) * dist * .7 + e * e * 260); ctx.rotate(s.rot * e * .5); ctx.translate(-s.cx, -s.cy);
          ctx.beginPath(); s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
          ctx.save(); ctx.clip(); ctx.scale(1 / o.k, 1 / o.k); ctx.drawImage(bc, 0, 0); ctx.restore();
          ctx.restore();
        });
        const fl = FX.pulse(t, .79, .86); if (fl > 0) FX.add(ctx, () => { FX.blob(ctx, W * .5, H * .52, 500, th.glow, .7 * fl); FX.star(ctx, W * .5, H * .52, 500, '#ffffff', fl, 4, .03, .3); });
      }
    }
    // --- the glass pane cracking and falling away
    const inA = seg(t, 0, .025), crack = E.outCubic(seg(t, .01, .075));
    FX.add(ctx, () => { if (t < .12) { const a = 1 - seg(t, .03, .12); FX.blob(ctx, ip[0], ip[1], 420, th.glow, .9 * a * inA); FX.star(ctx, ip[0], ip[1], 380, '#ffffff', a * inA, 4, .04, .3); } });
    const refl = ctx.createLinearGradient(0, 0, W, H);
    refl.addColorStop(0, rgba(th.dark, .6)); refl.addColorStop(.42, rgba(mix(th.dark, th.edge, .35), .5)); refl.addColorStop(.5, rgba(mix(th.main, '#ffffff', .4), .5)); refl.addColorStop(.58, rgba(mix(th.dark, th.edge, .3), .5)); refl.addColorStop(1, rgba(th.dark, .62));
    glass.forEach(s => {
      const tb = .08 + s.d * .13, k = seg(t, tb, tb + .26); if (k >= 1) return;
      const e = E.inQuad(k), spin = Math.cos(s.spin * e * Math.PI);
      ctx.save(); ctx.globalAlpha = inA * (1 - seg(k, .55, 1));
      ctx.translate(s.cx + Math.cos(s.dir) * e * 260 * s.v, s.cy + Math.sin(s.dir) * e * 120 * s.v + e * e * 900); ctx.rotate(s.rot * e); ctx.scale(1, .25 + .75 * Math.abs(spin)); ctx.translate(-s.cx, -s.cy);
      ctx.beginPath(); s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
      ctx.fillStyle = refl; ctx.fill();
      if (s.shade > 0) { ctx.fillStyle = rgba('#ffffff', s.shade * (k > 0 ? 1.5 : .5)); ctx.fill(); }
      const ca = s.d < crack * .8 ? 1 : 0;
      if (ca) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(th.main, .6); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = rgba('#ffffff', .95); ctx.lineWidth = 1.6; ctx.stroke(); }
      ctx.restore();
    });
  }
});

/* ======================================================================
   5. manga_panels 漫画コマ
   ====================================================================== */
FX.cutin({
  id: 'manga_panels', name: '漫画コマ', frames: 46, fps: 30, params: { char: 'heroine' },
  themes: themesFirst('blood', 'fire', 'ice', 'dark', 'thunder', 'neutral'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, ox = (W - 1280) / 2;
    if (t >= .97) return;
    const img = getPortrait(o, null, true);
    const eyesImg = (isBust(img) && FX.portrait) ? FX.portrait('eyes', 1280, 420, o.theme, o.seed) : img;
    const X = x => x + ox, sl = .18;
    const panels = [
      { pts: [[40, 86], [722, 86], [680, 322], [40, 322]], t0: 0, from: [-500, -60], kind: 'eyes' },
      { pts: [[40, 344], [676, 344], [626, 620], [40, 620]], t0: .09, from: [-420, 300], kind: 'hand' },
      { pts: [[746, 86], [1240, 86], [1240, 620], [650, 620]], t0: .18, from: [560, 0], kind: 'bust' }
    ];
    const outK = seg(t, .84, .95);
    const exitDir = [[-1, -.4], [-1, .5], [1, 0]];
    panels.forEach((P, i) => {
      const k = seg(t, P.t0, P.t0 + .07); if (k <= 0) return;
      const e = E.outExpo(k), ek = E.inCubic(clamp(outK * 1.3 - (2 - i) * .12));
      if (ek >= 1) return;
      const dx = P.from[0] * (1 - e) + exitDir[i][0] * ek * W * .9, dy = P.from[1] * (1 - e) + exitDir[i][1] * ek * H * .7;
      const pts = P.pts.map(p => [X(p[0]) + dx, p[1] + dy]);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), bx = Math.min(...xs), by = Math.min(...ys), bw = Math.max(...xs) - bx, bh = Math.max(...ys) - by;
      const path = () => { ctx.beginPath(); pts.forEach((p, j) => j ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
      ctx.save(); ctx.globalAlpha = clamp(k * 3);
      // white gutter
      path(); ctx.lineJoin = 'miter'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 18; ctx.stroke();
      ctx.save(); path(); ctx.clip();
      const g = ctx.createLinearGradient(bx, by, bx + bw * .3, by + bh);
      g.addColorStop(0, mix(th.edge, th.main, .2)); g.addColorStop(.6, mix(th.dark, th.edge, .4)); g.addColorStop(1, mix(th.dark, '#000000', .5));
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      const fr = FX.rng(o.seed * 7 + i * 101 + Math.floor(o.frame / 2) * 13);
      if (P.kind === 'hand') { FX.add(ctx, () => FX.speedLines(ctx, fr, bx, by, bw, bh, 50, -.5, th.core, .45, t * 3)); }
      ctx.fillStyle = ctx.createPattern(halftone(ctx, rgba('#000000', .35)), 'repeat'); ctx.fillRect(bx, by, bw, bh);
      if (img) {
        const push = 1 + .06 * seg(t, P.t0, .85);
        const cw = Math.max(...P.pts.map(p => p[0])) - Math.min(...P.pts.map(p => p[0])), chh = Math.max(...P.pts.map(p => p[1])) - Math.min(...P.pts.map(p => p[1]));
        const native = cu => { ctx.drawImage(cu, bx + bw / 2 - cw * push / 2, by + bh / 2 - chh * push / 2, cw * push, chh * push); };
        if (P.kind === 'eyes') {
          const cu = img.fxHuman ? null : closeUp(o, img, 'eyes', cw, chh, .72), im = eyesImg;
          if (cu) native(cu);
          else if (im.fxKind === 'eyes') cover(ctx, im, bx, by, bw, bh, { fx: .5, fy: im.fxIris ? im.fxIris[0].y : .55, zoom: 1.05 * push, dx: -20 * t });
          else { const ee = eyesOf(im), sc = Math.max(bw * .8 / (ee.w * im.width), bh / im.height) * push; placeAt(ctx, im, ee.x, ee.y, bx + bw * .5, by + bh * .52, sc, false); }
        } else if (P.kind === 'hand') {
          const cu = closeUp(o, img, 'hand', cw, chh, 1);
          if (cu) native(cu);
          else { const hh = handOf(img), sc = Math.max(bw / (.55 * img.width), bh / (.5 * img.height)) * push; placeAt(ctx, img, hh.x, hh.y, bx + bw * .52, by + bh * .5, sc, false); }
        } else {
          const f = focusOf(img), fl = isStandin(img) ? true : !!o.p.flip;
          FX.add(ctx, () => { FX.focusLines(ctx, fr, bx + bw * .5, by + bh * .38, 160, 900, 60, '#ffffff', .35, 10); FX.blob(ctx, bx + bw * .5, by + bh * .38, 300, th.glow, .45); });
          bandPortrait(ctx, img, { x: bx, y: by, w: bw, h: bh }, { px: bx + bw * .5, py: by + bh * .44, fit: .82, zoom: push, flip: fl, flipUser: fl });
        }
      }
      // pop flash
      const fl = 1 - seg(t, P.t0 + .03, P.t0 + .09); if (fl > 0) { ctx.fillStyle = rgba('#ffffff', .85 * fl * fl); ctx.fillRect(bx, by, bw, bh); }
      ctx.restore();
      path(); ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
    });
    // title on a black jagged burst
    const t0 = .27; if (t < t0) return;
    const size = fitSize(ctx, o.title, MINCHO, W * .62, 128, .04), ta = 1 - seg(t, .84, .92);
    const tx = W / 2 + 70, ty = 622;
    ctx.save(); ctx.translate(tx, ty); ctx.rotate(-.05);
    const bk = E.outBack(seg(t, t0, t0 + .06)) * (1 + seg(t, .84, .92) * .3);
    ctx.globalAlpha = ta;
    const bw = Math.min(W * .4, (o.title.length * size * 1.04 + 120) / 2) , bh = size * .95, jr = FX.rng(o.seed * 3 + 77);
    ctx.save(); ctx.scale(bk, bk); ctx.beginPath();
    for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, rr = i % 2 ? 1 : 1.18 + jr() * .22; ctx.lineTo(Math.cos(a) * bw * rr, Math.sin(a) * bh * rr); }
    ctx.closePath(); ctx.fillStyle = '#0b0b0f'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.lineJoin = 'miter'; ctx.stroke(); ctx.restore();
    slamTitle(ctx, o, t, t0 + .02, o.title, 0, 4, size, { spacing: .04, outer: '#ffffff', inner: '#000000', from: 1.9 });
    ctx.restore();
    if (t > .33) drawSub(ctx, o, X(1210), 60, 26, { alpha: seg(t, .33, .38) * ta, align: 'right', maxW: 480 });
  }
});

/* ======================================================================
   6. split_vs 左右分割
   ====================================================================== */
FX.cutin({
  id: 'split_vs', name: '左右分割', frames: 42, fps: 30, params: { char: 'knight' },
  themes: themesFirst('holy', 'fire', 'ice', 'thunder', 'blood', 'water'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 23 + 4);
    const streaks = FX.particles(R, 34, r => ({ y: r(), len: r.range(160, 520), w: r.range(2, 6), sp: r.range(.7, 1.5), x0: r(), a: r.range(.2, .6) }));
    const sparks = FX.particles(R, 40, r => ({ x: r.range(-.45, .45), v: r.range(200, 700), a: r.range(-2.6, -.5) + (r() < .5 ? 0 : Math.PI), s: r.range(2, 5), life: r.range(.5, 1) }));
    if (t >= .97) return;
    const img = getPortrait(o);
    const sl = -.12, seamY = x => 405 + sl * (x - W / 2), topY = x => 135 + sl * (x - W / 2), botY = x => 590 + sl * (x - W / 2);
    const inU = 1 - E.outExpo(seg(t, 0, .14)), inL = 1 - E.outExpo(seg(t, .02, .155)), outK = E.inExpo(seg(t, .82, .95));
    const ux = -W * 1.2 * inU + W * 1.3 * outK, lx = W * 1.2 * inL - W * 1.3 * outK;
    const meet = seg(t, .14, .27);
    // upper band: portrait
    ctx.save(); ctx.translate(ux, 0);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-20, topY(-20)); ctx.lineTo(W + 20, topY(W + 20)); ctx.lineTo(W + 20, seamY(W + 20)); ctx.lineTo(-20, seamY(-20)); ctx.closePath(); ctx.clip();
    let g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, mix(th.edge, th.dark, .2)); g.addColorStop(.5, mix(th.edge, th.dark, .5)); g.addColorStop(1, mix(th.dark, '#000000', .3));
    ctx.fillStyle = g; ctx.fillRect(-20, 0, W + 40, 520);
    g = ctx.createLinearGradient(0, 120, 0, 420); g.addColorStop(0, rgba(th.main, .35)); g.addColorStop(.5, rgba(th.main, 0)); g.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = g; ctx.fillRect(-20, 0, W + 40, 520);
    FX.add(ctx, () => { FX.blob(ctx, W * .27, 260, 360, th.main, .6); FX.blob(ctx, W * .27, 260, 150, th.core, .3); streaks.forEach(s => { const x = ((s.x0 + t * s.sp * 2) % 1) * (W + 700) - 350; FX.streak(ctx, x - s.len, lerp(120, 420, s.y), 0, s.len, s.w, th.core, s.a); }); });
    bandPortrait(ctx, img, { x: 0, y: 135, w: W * .6, h: 270 }, { px: W * .27 + 40 * t, py: 272, fit: 1.05, zoom: 1 + .05 * t });
    drawSub(ctx, o, W * .76, 250 + sl * (W * .26), 34, { alpha: seg(t, .2, .26), maxW: W * .4, skew: -.2, rot: Math.atan(sl) });
    ctx.restore();
    FX.add(ctx, () => glowLine(ctx, -20, topY(-20), W + 20, topY(W + 20), 3.5, th.main, '#ffffff', 1));
    ctx.restore();
    // lower band: title
    ctx.save(); ctx.translate(lx, 0);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-20, seamY(-20)); ctx.lineTo(W + 20, seamY(W + 20)); ctx.lineTo(W + 20, botY(W + 20)); ctx.lineTo(-20, botY(-20)); ctx.closePath(); ctx.clip();
    g = ctx.createLinearGradient(0, 380, 0, 640); g.addColorStop(0, mix(th.dark, '#000000', .2)); g.addColorStop(1, mix(th.dark, '#000000', .7));
    ctx.fillStyle = g; ctx.fillRect(-20, 300, W + 40, 420);
    ctx.save(); ctx.globalAlpha = .14; ctx.strokeStyle = th.main; ctx.lineWidth = 14;
    for (let i = -12; i < 30; i++) { const x = i * 56 - (t * 300) % 56; ctx.beginPath(); ctx.moveTo(x, 700); ctx.lineTo(x + 260, 300); ctx.stroke(); }
    ctx.restore();
    const size = fitSize(ctx, o.title, MINCHO, W * .72, 150, .05), cxT = W * .52, cyT = (seamY(cxT) + botY(cxT)) / 2 + 6;
    drawTitle(ctx, o, o.title, cxT, cyT, size, { skew: -.18, rot: Math.atan(sl), spacing: .05, scale: 1 + .12 * (1 - E.outBack(seg(t, .14, .24))) + .03 * seg(t, .24, .85) });
    ctx.restore();
    FX.add(ctx, () => glowLine(ctx, -20, botY(-20), W + 20, botY(W + 20), 3.5, th.main, '#ffffff', 1));
    ctx.restore();
    // meeting flash on the seam
    if (meet > 0 && meet < 1) {
      const a = 1 - meet;
      FX.add(ctx, () => {
        glowLine(ctx, -20, seamY(-20), W + 20, seamY(W + 20), 3 + 12 * a, th.main, '#ffffff', a);
        FX.blob(ctx, W / 2, seamY(W / 2), 520 * (.5 + meet), th.glow, .7 * a);
        sparks.forEach(s => { const k = clamp(meet / s.life); if (k >= 1) return; const x = W / 2 + s.x * W + Math.cos(s.a) * s.v * k, y = seamY(W / 2 + s.x * W) + Math.sin(s.a) * s.v * k * .5 + 300 * k * k, L = 46 * (1 - k) + 8, th2 = Math.atan2(Math.sin(s.a) * .5, Math.cos(s.a)); FX.streak(ctx, x - Math.cos(th2) * L, y - Math.sin(th2) * L, th2, L, s.s, th.core, 1 - k); });
      });
      ctx.fillStyle = rgba('#ffffff', .6 * a * a); ctx.beginPath(); ctx.moveTo(-20, topY(-20)); ctx.lineTo(W + 20, topY(W + 20)); ctx.lineTo(W + 20, botY(W + 20)); ctx.lineTo(-20, botY(-20)); ctx.closePath(); ctx.fill();
    } else if (t > .3 && outK < .02) FX.add(ctx, () => glowLine(ctx, -20, seamY(-20), W + 20, seamY(W + 20), 2.2, th.main, th.core, .8));
  }
});

/* ======================================================================
   7. iris_wipe 円形ワイプ
   ====================================================================== */
FX.cutin({
  id: 'iris_wipe', name: '円形ワイプ', frames: 42, fps: 30, params: { char: 'heroine' },
  themes: themesFirst('holy', 'cosmic', 'fire', 'ice', 'nature', 'water'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th;
    if (t >= .97) return;
    const img = getPortrait(o, null, true);
    const cx = W / 2, cy = 300, R0 = 232;
    const ck = seg(t, .82, .93);
    const r = R0 * E.outBack(seg(t, .02, .16)) * (1 - E.inCubic(ck)) * (1 + .08 * Math.sin(ck * Math.PI));
    const raysA = E.outCubic(seg(t, .04, .2)) * (1 - seg(t, .8, .9));
    // sunburst rays outside the circle
    if (raysA > 0) {
      const n = 28, rot = t * .9, L = 900;
      const g = ctx.createRadialGradient(cx, cy, r * .9, cx, cy, r + 620 * raysA);
      g.addColorStop(0, rgba(th.main, .75 * raysA)); g.addColorStop(.4, rgba(th.edge, .35 * raysA)); g.addColorStop(1, rgba(th.edge, 0));
      FX.add(ctx, () => {
        ctx.fillStyle = g; ctx.beginPath();
        for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, w = (i % 2 ? .035 : .06); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - w) * L, cy + Math.sin(a - w) * L); ctx.lineTo(cx + Math.cos(a + w) * L, cy + Math.sin(a + w) * L); ctx.closePath(); }
        ctx.fill();
        const sw = seg(t, .03, .22); if (sw < 1) FX.softRing(ctx, cx, cy, r + sw * 420, 30, th.glow, .8 * (1 - sw));
      });
    }
    if (r > 1) {
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
      const g = ctx.createRadialGradient(cx, cy - 40, 10, cx, cy, R0 * 1.1);
      g.addColorStop(0, mix(th.main, th.edge, .3)); g.addColorStop(.55, th.edge); g.addColorStop(1, mix(th.dark, '#000000', .4));
      ctx.fillStyle = g; ctx.fillRect(cx - R0 * 1.3, cy - R0 * 1.3, R0 * 2.6, R0 * 2.6);
      const fr = FX.rng(o.seed * 19 + Math.floor(o.frame / 2) * 5);
      FX.add(ctx, () => FX.focusLines(ctx, fr, cx, cy - 30, 150, R0 * 1.3, 50, th.core, .35, 10));
      if (img) bandPortrait(ctx, img, { x: cx - R0, y: cy - R0, w: R0 * 2, h: R0 * 2 }, { px: cx, py: cy + 10, fit: .92, zoom: 1 + .08 * seg(t, .1, .85), flipUser: !!o.p.flip });
      const fl = 1 - seg(t, .06, .13); if (fl > 0) { ctx.fillStyle = rgba('#ffffff', .8 * fl * fl); ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
      ctx.restore();
      FX.add(ctx, () => { FX.ring(ctx, cx, cy, r + 9, 10, th.main, .55); FX.ring(ctx, cx, cy, r, 5, '#ffffff', 1); });
      // rotating decorative ring with ticks
      const da = seg(t, .1, .2) * (1 - ck);
      if (da > 0) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-t * 1.2); ctx.globalAlpha = da;
        ctx.setLineDash([26, 10, 4, 10]); FX.ring(ctx, 0, 0, r + 30, 3, th.core, .9); ctx.setLineDash([]);
        ctx.fillStyle = rgba(th.core, .9); for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.fillRect(r + 40, -2, 16, 4); }
        ctx.restore();
      }
    }
    const size = fitSize(ctx, o.title, MINCHO, W * .8, 124, .05), ta = 1 - seg(t, .84, .92), ty = cy + R0 + 42;
    ctx.save(); ctx.translate(W / 2, ty); ctx.scale(1 + seg(t, .84, .92) * .4, 1);
    slamTitle(ctx, o, t, .14, o.title, 0, 0, size, { spacing: .05, alpha: ta });
    ctx.restore();
    if (t > .22) drawSub(ctx, o, W / 2, ty + size * .55 + 30, 26, { alpha: seg(t, .22, .28) * ta, maxW: W * .5 });
  }
});

/* ======================================================================
   8. ink_brush 墨・筆
   ====================================================================== */
function inkStroke(o, W, H) {
  return cached('ink|' + o.seed + '|' + o.W + 'x' + o.H + '|' + o.th.edge, () => {
    const c = FX.canvas(o.W, o.H), x = c.getContext('2d'); x.scale(o.k, o.k);
    const r = FX.rng(o.seed * 911 + 5), sd = o.seed * 7 + 3, N = 90, x0 = -60, x1 = W + 40;
    const cyOf = u => 392 - 110 * (u - .5) + 22 * Math.sin(u * Math.PI * 1.3 + .4);
    const wOf = u => { const press = u < .06 ? .78 + .22 * E.outCubic(u / .06) : 1, tail = u > .72 ? 1 - .45 * E.inQuad((u - .72) / .28) : 1; return 340 * press * tail * (.94 + .06 * Math.sin(u * 9 + 1)); };
    const top = [], bot = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, xx = lerp(x0, x1, u), cy = cyOf(u), w = wOf(u);
      const n1 = (FX.fbm(u * 14, 1, sd, 3) - .5) * 34 + (FX.noise2(u * 70, 3, sd) - .5) * 10, n2 = (FX.fbm(u * 14, 7, sd, 3) - .5) * 34 + (FX.noise2(u * 70, 9, sd) - .5) * 10;
      top.push([xx, cy - w / 2 + n1]); bot.push([xx, cy + w / 2 + n2]);
    }
    x.fillStyle = '#09090c'; x.beginPath(); x.moveTo(top[0][0], top[0][1]);
    top.forEach(p => x.lineTo(p[0], p[1]));
    // ragged brush end: bristle fingers
    const eu = 1, ex = x1, ecy = cyOf(eu), ew = wOf(eu);
    for (let j = 0; j <= 10; j++) { const yy = ecy - ew / 2 + ew * j / 10, len = r.range(10, 120); x.lineTo(ex + len, yy + r.range(-4, 4)); x.lineTo(ex + r.range(-10, 10), yy + ew / 20); }
    for (let i = bot.length - 1; i >= 0; i--) x.lineTo(bot[i][0], bot[i][1]);
    x.closePath(); x.fill();
    // start blob (brush press)
    x.beginPath(); x.ellipse(x0 + 40, cyOf(0) + 6, 70, wOf(.02) * .55, -.2, 0, TAU); x.fill();
    // dry-brush streaks (gaps) mostly in the tail, a few faint ones in the body
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) {
      const tail = i < 46, u0 = tail ? r.range(.55, .95) : r.range(.08, .7), vy = r.range(-.48, .48), u1 = Math.min(1.05, u0 + (tail ? r.range(.1, .5) : r.range(.05, .2)));
      x.strokeStyle = `rgba(0,0,0,${tail ? r.range(.5, 1) : r.range(.12, .3)})`; x.lineWidth = tail ? r.range(1.5, 7) : r.range(1, 3); x.lineCap = 'round';
      x.beginPath(); for (let k = 0; k <= 8; k++) { const u = lerp(u0, u1, k / 8); x.lineTo(lerp(x0, x1, u), cyOf(u) + vy * wOf(u)); } x.stroke();
    }
    x.globalCompositeOperation = 'source-over';
    // splatters
    x.fillStyle = '#09090c';
    for (let i = 0; i < 46; i++) {
      const u = r() < .4 ? r.range(0, .18) : r(), side = r.sign(), d = r.range(.5, 1.25), xx = lerp(x0, x1, u) + r.range(-30, 30), yy = cyOf(u) + side * wOf(u) * (.5 + .12 * d) + side * r.range(0, 60);
      const rr = r.range(1.5, 9) * (r() < .15 ? 2 : 1);
      x.beginPath(); x.arc(xx, yy, rr, 0, TAU); x.fill();
      if (r() < .4) FX.streak(x, xx - rr * 4, yy, 0, rr * 4, rr * 1.6, '#09090c', 1);
    }
    // coloured bleed behind the ink (soft)
    const b = FX.canvas(Math.max(8, o.W >> 3), Math.max(8, o.H >> 3)), bx = b.getContext('2d');
    bx.drawImage(c, 0, 0, b.width, b.height); bx.globalCompositeOperation = 'source-in'; bx.fillStyle = o.th.edge; bx.fillRect(0, 0, b.width, b.height);
    return { ink: c, bleed: b };
  });
}
FX.cutin({
  id: 'ink_brush', name: '墨・筆', frames: 46, fps: 30, params: { char: 'swordsman' },
  themes: themesFirst('blood', 'fire', 'neutral', 'ice', 'dark', 'nature', 'wind'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 71 + 2);
    const jag = FX.particles(R, 30, r => r.range(-1, 1));
    if (t >= .97) return;
    const img = getPortrait(o);
    const ink = inkStroke(o, W, H);
    const head = lerp(-240, W + 260, E.outCubic(seg(t, 0, .19))), tail = lerp(-260, W + 300, E.inCubic(seg(t, .8, .95)));
    const edge = (x0, dir) => { const pts = []; for (let i = 0; i <= 24; i++) { const y = -20 + i * (H + 40) / 24; pts.push([x0 + jag[i] * 26 + (y - H / 2) * .35 * dir, y]); } return pts; };
    // reveal clip between the erasing tail and the painting head
    ctx.save(); ctx.beginPath();
    const hp = edge(head, 1), tp = edge(tail, 1);
    tp.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = hp.length - 1; i >= 0; i--) ctx.lineTo(hp[i][0], hp[i][1]); ctx.closePath(); ctx.clip();
    ctx.save(); ctx.scale(1 / o.k, 1 / o.k); ctx.drawImage(ink.ink, 0, 0); ctx.restore();
    // inside the ink: coloured wash + portrait (source-atop keeps it inside the stroke)
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    const px = W * .32 + 30 * seg(t, .1, .9);
    const g = ctx.createRadialGradient(px + 20, 360, 20, px, 380, 460); g.addColorStop(0, rgba(mix(th.main, th.edge, .4), .9)); g.addColorStop(.35, rgba(th.edge, .7)); g.addColorStop(.7, rgba(mix(th.edge, th.dark, .5), .35)); g.addColorStop(1, rgba(th.dark, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    bandPortrait(ctx, img, { x: W * .05, y: 220, w: W * .55, h: 330 }, { px, py: 392, fit: .95, zoom: 1 + .04 * t });
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.globalAlpha = .9; ctx.scale(1 / o.k, 1 / o.k); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(ink.bleed, -o.W * .01, -o.H * .01, o.W * 1.02, o.H * 1.02); ctx.restore();
    ctx.restore();
    // title: vertical 明朝 (horizontal for latin text), with a vermilion seal
    const ta = 1 - seg(t, .84, .93), str = o.title || '';
    const vertical = !hasLatin(str) && str.length > 0;
    const t0 = .17;
    let sealX, sealY;
    if (vertical) {
      // long titles wrap into two columns (right column first, top-aligned, like 縦書き)
      const n = [...str].length, cols = n > 5 ? 2 : 1, per = Math.ceil(n / cols), size = Math.min(118, 520 / (per * 1.04));
      const colX = c => W - 150 - c * size * 1.14, y0 = 352 - (per - 1) * size * 1.04 / 2;
      const x = colX(cols - 1), lastN = n - (cols - 1) * per;
      [...str].forEach((ch, i) => {
        const tc = t0 + i * .022; if (t < tc) return;
        const ci = Math.floor(i / per), x = colX(ci);
        const k = seg(t, tc, tc + .05), y = y0 + (i % per) * size * 1.04 - (1 - ta) * 30;
        const rot = /[ー－—～〜…‥()（）「」『』【】〔〕\-~]/.test(ch) ? Math.PI / 2 : 0, small = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ]/.test(ch);
        drawTitle(ctx, o, ch, x + (small ? size * .12 : 0), y - (small ? size * .1 : 0), size, { rot, scale: lerp(1.7, 1, E.outQuart(k)), alpha: clamp(k * 3) * ta, colors: ['#ffffff', '#ffffff', mix('#ffffff', th.main, .25), mix(th.main, '#ffffff', .4)], inner: '#000000', outer: mix(th.edge, '#000000', .3), glowBlur: size * .3 });
      });
      sealX = x; sealY = y0 + lastN * size * 1.04 + 18;
      if (t > .26 && o.sub) {
        const sc = [...o.sub], ss = Math.min(30, 440 / sc.length), sy0 = y0 - size * .4 + ss * .5;
        ctx.save(); ctx.globalAlpha = seg(t, .26, .32) * ta;
        sc.forEach((ch, i) => FX.text(ctx, ch, x - size * .62 - ss * .7, sy0 + i * ss * 1.08, { size: ss, font: MINCHO, weight: 700, rot: /[ー－—～〜…]/.test(ch) ? Math.PI / 2 : 0, stroke: '#000000', strokeW: ss * .25, fill: mix('#ffffff', th.main, .4) }));
        ctx.restore();
      }
    } else {
      const size = fitSize(ctx, str, MINCHO, W * .5, 120), x = W * .7, y = 560;
      slamTitle(ctx, o, t, t0, str, x, y, size, { alpha: ta, inner: '#000000', outer: mix(th.edge, '#000000', .3) });
      sealX = x + Math.min(W * .25, size * str.length * .32) + 60; sealY = y - size * .2;
      if (t > .26) drawSub(ctx, o, x, y + size * .6 + 24, 26, { alpha: seg(t, .26, .32) * ta, maxW: W * .5 });
    }
    // seal stamp 奥義
    const st = vertical ? t0 + [...str].length * .022 + .05 : .27;
    if (t > st) {
      const k = seg(t, st, st + .05), s = lerp(1.6, 1, E.outBack(k));
      ctx.save(); ctx.translate(Math.min(sealX, W - 60), Math.min(sealY + 40, H - 62)); ctx.rotate(-.06); ctx.scale(s, s); ctx.globalAlpha = clamp(k * 3) * ta;
      const sr = FX.rng(o.seed * 5 + 1);
      ctx.fillStyle = '#c8161d'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; ctx.lineTo(Math.cos(a) * 62 + sr.range(-3, 3), Math.sin(a) * 62 + sr.range(-3, 3)); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff3ea'; ctx.lineWidth = 3; ctx.strokeRect(-36, -36, 72, 72);
      const seal = [...(o.p.seal || '奥義')]; // 判の2文字（params.seal で変えられる）
      ctx.fillStyle = '#fff3ea'; ctx.font = `900 31px ${MINCHO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(seal[0] || '', 0, -16); ctx.fillText(seal[1] || '', 0, 17);
      ctx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { ctx.fillStyle = `rgba(0,0,0,${sr.range(.3, .9)})`; ctx.beginPath(); ctx.arc(sr.range(-44, 44), sr.range(-44, 44), sr.range(1, 3.5), 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
});

/* ======================================================================
   9. flame_back 炎背景
   ====================================================================== */
function flameTongue(ctx, x, by, w, h, sway, col, a) {
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.moveTo(x - w / 2, by);
  ctx.bezierCurveTo(x - w * .55, by - h * .45, x + sway * .4 - w * .18, by - h * .7, x + sway, by - h);
  ctx.bezierCurveTo(x + sway * .4 + w * .22, by - h * .62, x + w * .58, by - h * .4, x + w / 2, by);
  ctx.closePath(); ctx.fill();
}
FX.cutin({
  id: 'flame_back', name: '炎背景', frames: 44, fps: 30, params: { char: 'beast' },
  themes: themesFirst('fire', 'dark', 'holy', 'blood', 'ice', 'poison'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 59 + 8);
    const tongues = FX.particles(R, 30, (r, i) => ({ x: (i + r.range(-.4, .4)) / 30, w: r.range(90, 170), h: r.range(200, 340), sp: r.range(1.6, 2.8), ph: r(), sw: r.range(20, 60) }));
    const front = FX.particles(R, 9, (r, i) => ({ x: (i + r.range(-.3, .3)) / 9, w: r.range(60, 110), h: r.range(70, 150), sp: r.range(2, 3.2), ph: r(), sw: r.range(10, 30) }));
    const embers = FX.particles(R, 60, r => ({ x: r(), ph: r(), sp: r.range(.8, 1.8), wig: r.range(10, 40), s: r.range(1.5, 4), f: r.range(2, 5) }));
    const wisps = FX.particles(R, 14, r => ({ x: r(), ph: r(), sp: r.range(1.2, 2.2), w: r.range(26, 50), h: r.range(50, 90), r: r.range(.6, 1) }));
    if (t >= .97) return;
    const img = getPortrait(o);
    const BOT = 560, BH = 310;
    const open = E.outExpo(seg(t, .02, .16)), die = E.inCubic(seg(t, .8, .94));
    const top = BOT - BH * open * (1 - die);
    const flameH = open * (1 - die);
    ctx.save(); ctx.beginPath(); ctx.rect(-10, top - 170 * flameH, W + 20, BOT - top + 170 * flameH); ctx.clip();
    // band background
    if (BOT - top > 1) {
      const g = ctx.createLinearGradient(0, BOT - BH, 0, BOT);
      g.addColorStop(0, mix(th.dark, '#000000', .45)); g.addColorStop(.55, mix(th.dark, th.edge, .35)); g.addColorStop(1, th.edge);
      ctx.fillStyle = g; ctx.fillRect(-10, top, W + 20, BOT - top);
    }
    const cyc = (p, k) => ((t * p.sp + p.ph) % 1 + 1) % 1;
    FX.add(ctx, () => {
      tongues.forEach(p => {
        const a = cyc(p), life = Math.sin(a * Math.PI), x = p.x * (W + 120) - 60, h = p.h * (.55 + .45 * life) * flameH, sway = Math.sin((t * 3 + p.ph) * TAU) * p.sw * a;
        const by = BOT + 20 - a * 50;
        if (h < 2) return;
        flameTongue(ctx, x, by, p.w, h, sway, th.edge, .55 * (.4 + .6 * life));
        flameTongue(ctx, x, by, p.w * .66, h * .74, sway * .8, th.main, .55 * (.4 + .6 * life));
        flameTongue(ctx, x, by, p.w * .36, h * .45, sway * .6, th.core, .6 * life);
      });
      if (BOT - top > 2) glowLine(ctx, -10, top, W + 10, top, 2.2, th.main, th.core, .8 * (1 - seg(t, .86, .94)));
    });
    // detached flame wisps
    FX.add(ctx, () => wisps.forEach(p => {
      const a = ((t * p.sp + p.ph) % 1), life = Math.sin(a * Math.PI) * flameH; if (life <= .02) return;
      const x = p.x * W + Math.sin((a + p.ph) * TAU) * 20, y = BOT - 150 - a * 260 * p.r;
      flameTongue(ctx, x, y, p.w * (1 - a * .6), p.h * (1 - a * .5), Math.sin(a * 9) * 8, th.main, .45 * life);
      flameTongue(ctx, x, y, p.w * .5 * (1 - a * .6), p.h * .55 * (1 - a * .5), 0, th.core, .4 * life);
    }));
    ctx.restore();
    // portrait in front of the fire, rising out of it (only cut at the band floor, so the head can break the band)
    const rise = (1 - E.outCubic(seg(t, .04, .2))) * 300 + die * 260;
    ctx.save(); ctx.beginPath(); ctx.rect(-10, -400, W + 20, BOT + 400); ctx.clip();
    bandPortrait(ctx, img, { x: W * .45, y: top - 60, w: W * .55, h: BH + 60 }, { px: W * .74, py: BOT - BH * .55 + rise, fit: 1.12 * BH / (BH + 60), flip: true, zoom: 1 + .05 * t });
    FX.add(ctx, () => {
      front.forEach(p => { const a = cyc(p), life = Math.sin(a * Math.PI), x = p.x * W, h = p.h * life * flameH, sway = Math.sin((t * 4 + p.ph) * TAU) * p.sw; if (h < 2) return; flameTongue(ctx, x, BOT + 10, p.w, h, sway, th.edge, .5); flameTongue(ctx, x, BOT + 10, p.w * .5, h * .6, sway, th.main, .55); });
      glowLine(ctx, -10, BOT, W + 10, BOT, 3.5, th.main, th.core, open * (1 - seg(t, .9, .96)));
    });
    ctx.restore();
    // embers (may drift above the band)
    FX.add(ctx, () => embers.forEach(p => {
      const a = ((t * p.sp + p.ph) % 1), life = Math.sin(a * Math.PI) * open * (1 - seg(t, .88, .96));
      if (life <= 0) return;
      const x = p.x * W + Math.sin((a * p.f + p.ph) * TAU) * p.wig, y = BOT - a * 560;
      FX.blob(ctx, x, y, p.s * 5, th.glow, .45 * life); FX.circle(ctx, x, y, p.s * .7, th.core, life);
    }));
    // title
    const ta = 1 - seg(t, .84, .92), size = fitSize(ctx, o.title, MINCHO, W * .46, 140), tx = W * .29, ty = BOT - BH * .5;
    const [sx, sy] = shake(o, t, .17, 8);
    slamTitle(ctx, o, t, .15, o.title, tx + sx, ty + sy, size, { alpha: ta, skew: -.1, colors: ['#ffffff', th.core, th.main, th.edge] });
    if (t > .22) drawSub(ctx, o, tx, ty - size * .55 - 30, 26, { alpha: seg(t, .22, .28) * ta, maxW: W * .42 });
  }
});

/* ======================================================================
   10. thunder_flash 雷鳴 (full screen)
   ====================================================================== */
FX.cutin({
  id: 'thunder_flash', name: '雷鳴', frames: 46, fps: 30, params: { char: 'knight' },
  themes: themesFirst('thunder', 'dark', 'ice', 'holy', 'blood', 'cosmic'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th;
    const BR = FX.rng(o.seed * 37 + 1);
    const skyBolts = [0, 1, 2].map(i => { const x0 = W * BR.range(.15, .85); return FX.bolt(BR, x0, -20, x0 + BR.range(-260, 260), H * BR.range(.75, 1.05), { depth: 7, rough: .3, branch: .5 }); });
    const flashes = [[.05, .11], [.15, .2], [.24, .34]];
    if (t >= .97) return;
    const img = getPortrait(o, null, true);
    const black = seg(t, 0, .04) * (1 - seg(t, .86, .95)) * lerp(1, .8, seg(t, .4, .5));
    ctx.fillStyle = rgba('#020206', .94 * black); ctx.fillRect(0, 0, W, H);
    let I = 0, fi = -1;
    flashes.forEach(([a, b], i) => { if (t >= a && t < b) { const v = 1 - seg(t, a, b) * .85; if (v > I) { I = v; fi = i; } } });
    const stro = t < .38;
    if (stro && img) {
      const f = isStandin(img) ? focusOf(img) : { x: .5, y: .35 }, sc = isBust(img) ? H * 1.05 / img.height : Math.max(H / img.height, W * .4 / img.width);
      if (I > 0) {
        const b = skyBolts[fi];
        FX.add(ctx, () => { ctx.fillStyle = rgba(th.glow, .45 * I); ctx.fillRect(0, 0, W, H); FX.blob(ctx, b.main[0][0], 0, 700, th.glow, .8 * I); FX.blob(ctx, W / 2, H * .4, 500, th.core, .5 * I); drawBolt(ctx, b, th, I, 1.6); });
        placeAt(ctx, silhouette(img, '#000000'), f.x, f.y, W / 2, H * .42, sc, false);
      } else if (t > .05) { ctx.save(); ctx.globalAlpha = .22; placeAt(ctx, img, f.x, f.y, W / 2, H * .42, sc, false); ctx.restore(); }
    }
    // band
    const bt = .36, cy = H * .5, BH = 300;
    const h = BH * E.outExpo(seg(t, bt, bt + .08)) * (1 - E.inCubic(seg(t, .84, .92)));
    if (h > .5) {
      ctx.save(); ctx.beginPath(); ctx.rect(-10, cy - h / 2, W + 20, h); ctx.clip();
      const g = ctx.createLinearGradient(0, cy - BH / 2, 0, cy + BH / 2); g.addColorStop(0, mix(th.dark, '#000000', .3)); g.addColorStop(.5, mix(th.dark, th.edge, .35)); g.addColorStop(1, mix(th.dark, '#000000', .5));
      ctx.fillStyle = g; ctx.fillRect(-10, cy - BH / 2, W + 20, BH);
      const fr = FX.rng(o.seed * 41 + Math.floor(o.frame / 2) * 17 + 3);
      const crackle = [0, 1, 2].map(() => { const y0 = cy + fr.range(-.4, .4) * BH; return FX.bolt(fr, -20, y0, W + 20, y0 + fr.range(-80, 80), { depth: 7, rough: .18, branch: .45 }); });
      FX.add(ctx, () => { FX.blob(ctx, W * .3, cy, 360, th.main, .45); crackle.forEach((b, i) => drawBolt(ctx, b, th, i === 0 ? .9 : .45, i === 0 ? 1 : .6)); });
      bandPortrait(ctx, img, { x: 0, y: cy - BH / 2, w: W * .55, h: BH }, { px: W * .28 + 40 * seg(t, bt, .9), py: cy, fit: 1, zoom: 1 + .04 * t });
      const fl = 1 - seg(t, bt + .04, bt + .14); if (fl > 0) { ctx.fillStyle = rgba('#ffffff', .8 * fl); ctx.fillRect(-10, cy - BH / 2, W + 20, BH); }
      ctx.restore();
      FX.add(ctx, () => { glowLine(ctx, -10, cy - h / 2, W + 10, cy - h / 2, 4, th.main, '#ffffff', 1); glowLine(ctx, -10, cy + h / 2, W + 10, cy + h / 2, 4, th.main, '#ffffff', 1); });
      const ta = 1 - seg(t, .84, .9), size = fitSize(ctx, o.title, MINCHO, W * .44, 140), tx = W * .72;
      const [sx, sy] = shake(o, t, bt + .06, 12);
      slamTitle(ctx, o, t, bt + .05, o.title, tx + sx, cy + 8 + sy, size, { alpha: ta, skew: -.12 });
      if (t > bt + .12 && ta > 0) {
        const sr = FX.rng(o.seed * 3 + Math.floor(o.frame / 2) * 29), tw = Math.min(W * .44, size * [...o.title].length);
        FX.add(ctx, () => { for (let i = 0; i < 3; i++) { const x0 = tx + sr.range(-.5, .5) * tw, y0 = cy + 8 + sr.sign() * size * .5; drawBolt(ctx, FX.bolt(sr, x0, y0, x0 + sr.range(-80, 80), y0 + sr.sign() * sr.range(30, 80), { depth: 4, rough: .4, branch: 0 }), th, .8 * ta, .5); } });
        drawSub(ctx, o, tx, cy - size * .55 - 26 + 8, 26, { alpha: seg(t, bt + .12, bt + .18) * ta, maxW: W * .4 });
      }
    }
    const fo = seg(t, .83, .86) * Math.pow(1 - seg(t, .86, .94), 2); if (fo > 0) { ctx.fillStyle = rgba(mix('#ffffff', th.core, .5), .75 * fo); ctx.fillRect(0, 0, W, H); }
  }
});

/* ======================================================================
   11. cosmic 星空
   ====================================================================== */
function nebulaTex(th, seed) {
  return cached('neb|' + th.dark + th.edge + th.main + '|' + seed, () => {
    const w = 360, h = 96, c = FX.canvas(w, h), x = c.getContext('2d'), id = x.createImageData(w, h), d = id.data;
    const A = FX.hex(mix(th.dark, '#000000', .5)), B = FX.hex(mix(th.edge, th.dark, .35)), C = FX.hex(th.main), sd = seed * 13 + 1;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = FX.fbm(i / 46, j / 30, sd, 4), m = FX.fbm(i / 20 + 9, j / 14, sd + 5, 3);
      const v = clamp((n - .38) * 2.4), u = clamp((m - .55) * 3.2) * v, edgeFade = Math.sin(j / (h - 1) * Math.PI) * .5 + .5;
      const p = (j * w + i) * 4;
      for (let q = 0; q < 3; q++) d[p + q] = clamp((A[q] + (B[q] - A[q]) * v * edgeFade + (C[q] - A[q]) * u * .55) / 255) * 255;
      d[p + 3] = 255;
    }
    x.putImageData(id, 0, 0); return c;
  });
}
FX.cutin({
  id: 'cosmic', name: '星空', frames: 44, fps: 30, params: { char: 'mage' },
  themes: themesFirst('cosmic', 'dark', 'ice', 'holy', 'water', 'neutral'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 83 + 6);
    const BL = W * 1.4, BH = 290;
    const stars = FX.particles(R, 170, r => ({ x: r.range(-.5, .5) * BL, y: r.range(-.5, .5) * BH, s: Math.pow(r(), 3) * 2.6 + .6, tw: r.range(1, 3), ph: r(), v: r.range(20, 90), big: r() < .05 }));
    if (t >= .97) return;
    const img = getPortrait(o);
    const ang = .08, cx = W / 2, cy = H * .5;
    const rev = E.outCubic(seg(t, 0, .17)), ck = seg(t, .82, .92);
    const h = BH * (1 - E.inCubic(ck));
    const revX = lerp(-BL / 2, BL / 2 + 80, rev);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
    if (h > .5) {
      ctx.save(); ctx.beginPath(); ctx.rect(-BL / 2, -h / 2, revX + BL / 2, h); ctx.clip();
      const neb = nebulaTex(th, o.seed);
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(neb, -BL / 2 - 200 - 60 * t, -BH / 2 - 10, BL + 400, BH + 20);
      FX.add(ctx, () => {
        stars.forEach(s => {
          const a = .45 + .55 * Math.sin((t * s.tw + s.ph) * TAU), x = s.x - s.v * t;
          if (s.big) { FX.blob(ctx, x, s.y, 16, th.glow, .5 * a); FX.star(ctx, x, s.y, 14 + 6 * a, th.core, a, 4, .1, 0); }
          else { ctx.fillStyle = rgba(th.core, .4 + .6 * a); ctx.fillRect(x - s.s / 2, s.y - s.s / 2, s.s, s.s); }
        });
        // sweeping light streaks
        [[.2, .5, -.16, 1], [.46, .76, .22, .55]].forEach(([a0, a1, yy, al]) => {
          const k = seg(t, a0, a1); if (k <= 0 || k >= 1) return;
          const hx = lerp(-BL / 2, BL / 2, E.inOutCubic(k)), y = yy * BH, fa = al * Math.sin(k * Math.PI);
          const g = ctx.createLinearGradient(hx - 700, 0, hx, 0); g.addColorStop(0, rgba(th.main, 0)); g.addColorStop(1, rgba(th.core, fa));
          ctx.fillStyle = g; ctx.fillRect(hx - 700, y - 2, 700, 4);
          const g2 = ctx.createLinearGradient(hx - 500, 0, hx, 0); g2.addColorStop(0, rgba(th.glow, 0)); g2.addColorStop(1, rgba(th.glow, .35 * fa));
          ctx.fillStyle = g2; ctx.fillRect(hx - 500, y - 14, 500, 28);
          FX.blob(ctx, hx, y, 120, th.glow, .7 * fa); FX.star(ctx, hx, y, 150, '#ffffff', fa, 4, .04, 0);
        });
      });
      FX.add(ctx, () => { FX.blob(ctx, W * .23, 0, 300, th.glow, .45); FX.blob(ctx, W * .23, -20, 130, th.core, .25); });
      bandPortrait(ctx, img, { x: 0, y: -BH / 2, w: BL / 2, h: BH }, { px: W * .23, py: 6 * Math.sin(t * TAU), fit: 1, flip: true, zoom: 1 + .04 * t });
      ctx.restore();
      FX.add(ctx, () => {
        const x0 = -BL / 2, x1 = Math.min(BL / 2, revX);
        glowLine(ctx, x0, -h / 2, x1, -h / 2, 3, th.main, '#ffffff', 1); glowLine(ctx, x0, h / 2, x1, h / 2, 3, th.main, '#ffffff', 1);
        if (rev < 1) { const a = 1 - seg(t, .1, .19); glowLine(ctx, revX, -h / 2 - 30, revX, h / 2 + 30, 5, th.glow, '#ffffff', a); FX.blob(ctx, revX, 0, 200, th.glow, .6 * a); }
      });
    }
    // collapse into a twinkle
    const tw = FX.pulse(t, .88, .97); if (tw > 0) FX.add(ctx, () => { FX.blob(ctx, 0, 0, 220 * tw, th.glow, .8 * tw); FX.star(ctx, 0, 0, 340 * tw, '#ffffff', tw, 4, .03, 0); });
    // title: elegant spaced 明朝
    const ta = 1 - seg(t, .82, .9), size = fitSize(ctx, o.title, MINCHO, W * .44, 126, .14), tx = -W * .2;
    if (t > .16) {
      const k = seg(t, .16, .26);
      drawTitle(ctx, o, o.title, tx, 8, size, { spacing: .14, alpha: E.outCubic(k) * ta, scale: lerp(1.25, 1, E.outCubic(k)) + .03 * seg(t, .26, .85), colors: ['#ffffff', th.core, th.main, mix(th.main, th.edge, .5)], glowBlur: size * .55 });
      const sk = seg(t, .2, .34); if (sk > 0 && sk < 1) FX.add(ctx, () => { const tw2 = Math.min(W * .44, size * [...o.title].length * 1.14); const x = tx - tw2 / 2 + tw2 * E.inOutCubic(sk); FX.blob(ctx, x, 8, 70, th.glow, .7 * Math.sin(sk * Math.PI)); FX.star(ctx, x, 8, 90, '#ffffff', Math.sin(sk * Math.PI), 4, .05, .2); });
      drawSub(ctx, o, tx, 8 - size * .55 - 28, 24, { alpha: seg(t, .26, .32) * ta, maxW: W * .4 });
    }
    ctx.restore();
  }
});

/* ---------------- round-2 helpers ---------------- */
function hsl(hex) {
  const [r, g, b] = FX.hex(hex).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60; }
  return [h, s, l];
}
function hslHex(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return '#' + [f(0), f(8), f(4)].map(v => clamp(v, 0, 255).toString(16).padStart(2, '0')).join('');
}
// the most colourful theme colour (by chroma), made vivid; deg rotates the hue (afterimages)
function vivid(th, deg = 0, l = .6) {
  const best = [th.main, th.edge, th.glow, th.accent].map(hx => { const c = FX.hex(hx); return { hx, ch: Math.max(...c) - Math.min(...c) }; }).sort((a, b) => b.ch - a.ch)[0].hx;
  const [h, s, ll] = hsl(best); return hslHex(h + deg, Math.max(.78, s), l == null ? clamp(ll, .45, .62) : l);
}
// simple rune glyphs (strokes) for magic rings
function glyph(ctx, x, y, s, k) {
  ctx.beginPath(); const m = (a, b) => ctx.moveTo(x + a * s, y + b * s), l = (a, b) => ctx.lineTo(x + a * s, y + b * s);
  switch (k % 8) {
    case 0: m(0, -1); l(0, 1); m(0, -.6); l(.6, -.1); l(0, .3); break;
    case 1: m(-.6, 1); l(0, -1); l(.6, 1); m(-.35, .2); l(.35, .2); break;
    case 2: m(-.6, -.8); l(.6, .8); m(.6, -.8); l(-.6, .8); m(-.6, 0); l(.6, 0); break;
    case 3: m(0, -1); l(0, 1); m(-.6, -.6); l(0, -.1); l(.6, -.6); break;
    case 4: m(-.5, -1); l(-.5, 1); m(.5, -1); l(.5, 1); m(-.5, -.3); l(.5, .3); break;
    case 5: m(-.6, -.9); l(.6, -.9); l(-.6, .9); l(.6, .9); break;
    case 6: m(0, -1); l(.6, 0); l(0, 1); l(-.6, 0); l(0, -1); m(0, -.4); l(0, .4); break;
    default: m(-.6, .8); l(0, -1); l(.6, .8); m(0, -.2); l(0, 1); break;
  }
  ctx.stroke();
}
// colour-tinted copy that keeps the image's shading (for afterimages of opaque pictures), cached per image + colour
const TINT = new WeakMap();
function tinted(img, col) {
  let m = TINT.get(img); if (!m) { m = {}; TINT.set(img, m); }
  if (!m[col]) {
    const sc = Math.min(1, 900 / Math.max(img.width, img.height)), c = FX.canvas(Math.round(img.width * sc), Math.round(img.height * sc)), x = c.getContext('2d');
    x.drawImage(img, 0, 0, c.width, c.height); x.globalCompositeOperation = 'color'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0, c.width, c.height); m[col] = c;
  }
  return m[col];
}
// a stand-in portrait of a given kind (ignores the user image)
function standin(o, kind, hi, theme) {
  if (!FX.portrait) return null;
  theme = theme || o.theme;
  if (kind === 'eyes') return FX.portrait('eyes', 1280, 420, theme, o.seed);
  return hi ? FX.portrait(kind, 900, 1200, theme, o.seed) : FX.portrait(kind, 600, 800, theme, o.seed);
}
// draw a figure with its face band centred at (x,y) and the band height bandH; user images / eyes are cover-fitted into a rect
function figAt(ctx, src, meta, x, y, bandH, rw, flip) {
  if (isBust(meta)) { const b = meta.fxBand || { x: focusOf(meta).x, y: focusOf(meta).y, h: .42 }; placeAt(ctx, src, b.x, b.y, x, y, bandH / (b.h * meta.height), flip); return; }
  ctx.save(); ctx.beginPath(); ctx.rect(x - rw / 2, y - bandH / 2, rw, bandH); ctx.clip();
  const f = isStandin(meta) ? focusOf(meta) : { x: .5, y: .3 };
  cover(ctx, src, x - rw / 2, y - bandH / 2, rw, bandH, { fx: f.x, fy: f.y, ay: .45, flip: isStandin(meta) ? false : !!flip });
  ctx.restore();
}

/* ======================================================================
   12. vertical_slice 縦帯 — three tall bands slam down (eyes / face / weapon hand), vertical title strip
   ====================================================================== */
FX.cutin({
  id: 'vertical_slice', name: '縦帯', frames: 44, fps: 30, params: { char: 'swordsman' },
  themes: themesFirst('blood', 'fire', 'ice', 'thunder', 'dark', 'holy'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 61 + 5);
    const rain = FX.particles(R, 64, r => ({ b: r.int(0, 3), u: r(), len: r.range(90, 300), w: r.range(1.5, 4.5), sp: r.range(1.4, 2.6), y0: r(), a: r.range(.18, .5), hot: r() < .3 }));
    const sparks = FX.particles(R, 40, r => ({ b: r.int(0, 1) * 2, u: r.range(-.5, .5), v: r.range(160, 460), a: -Math.PI / 2 + r.range(-1.25, 1.25), s: r.range(2, 4.5), life: r.range(.45, 1) }));
    if (t >= .97) return;
    const img = getPortrait(o);
    const lean = .1, LAND = .05, cut = .32;
    const str = o.title || '', vertical = !hasLatin(str) && str.length > 0;
    // long titles wrap into two columns, preferably at a ・ or a space
    let colsT = [[...str]];
    if (vertical && [...str].length > 6) {
      const parts = str.split(/[・\s]+/).filter(Boolean);
      if (parts.length === 2 && Math.max(...parts.map(q => [...q].length)) <= 7) colsT = parts.map(q => [...q]);
      else { const a = [...str], h = Math.ceil(a.length / 2); colsT = [a.slice(0, h), a.slice(h)]; }
    }
    const cols = colsT.length, per = Math.max(...colsT.map(c => c.length), 1), chars = colsT.flat();
    const size = vertical ? Math.min(cols === 1 ? 112 : 96, 560 / (per * 1.04)) : fitSize(ctx, str, MINCHO, 560, 96);
    const subW = o.sub ? 44 : 0, tw = (vertical ? cols * size * 1.12 : size * 1.3) + 56 + subW;
    const B = [
      { cx: W * .16, w: 220, y1: 560, t0: .02, at: 'eyes' },
      { cx: W * .37, w: 280, y1: H + 40, t0: .1, at: 'face' },
      { cx: W * .585, w: 230, y1: 622, t0: .18, at: 'hand' },
      { cx: W - 40 - tw / 2, w: tw, y1: H + 40, t0: .26, title: true }
    ];
    const xl = (b, y) => b.cx - b.w / 2 + lean * (y - H / 2), xr = (b, y) => b.cx + b.w / 2 + lean * (y - H / 2);
    const sh = [0, 0]; B.forEach(b => { const s = shake(o, t, b.t0 + LAND, b.title ? 5 : 10, .1); sh[0] += s[0]; sh[1] += s[1]; });
    ctx.save(); ctx.translate(sh[0], sh[1]);
    B.forEach((b, i) => {
      const k = seg(t, b.t0, b.t0 + LAND); if (k <= 0) return;
      const ko = E.inCubic(seg(t, .8 + i * .025, .9 + i * .025)); if (ko >= 1) return;
      const dy = -(b.y1 + 100) * (1 - k * k) + (H + 80) * ko, moving = k < 1;
      const ybl = b.y1 - b.w / 2 * cut, ybr = b.y1 + b.w / 2 * cut;
      const P = [[xl(b, -20), -20 + dy], [xr(b, -20), -20 + dy], [xr(b, ybr), ybr + dy], [xl(b, ybl), ybl + dy]];
      const path = () => { ctx.beginPath(); P.forEach((q, j) => j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };
      const bx = Math.min(P[0][0], P[3][0]) - 10, bw = Math.max(P[1][0], P[2][0]) - bx + 10, by = -20 + dy, bh = Math.max(ybl, ybr) + 20;
      const land = 1 - seg(t, b.t0 + LAND, b.t0 + LAND + .09);
      ctx.save(); path(); ctx.clip();
      const g = ctx.createLinearGradient(0, by, 0, by + bh);
      if (b.title) { g.addColorStop(0, mix(th.dark, '#000000', .45)); g.addColorStop(1, mix(th.dark, '#000000', .8)); }
      else { g.addColorStop(0, mix(th.edge, th.dark, .2)); g.addColorStop(.6, mix(th.dark, th.edge, .3)); g.addColorStop(1, mix(th.dark, '#000000', .55)); }
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      if (!b.title && img) {
        const cyy = by + bh / 2, ccx = b.cx + lean * (cyy - dy - H / 2), push = 1 + .05 * seg(t, b.t0, .85), drift = 14 * seg(t, b.t0, .85);
        FX.add(ctx, () => FX.blob(ctx, ccx, cyy - bh * .12, b.w * 1.1, th.main, .4));
        const cw = Math.round(b.w + lean * bh + 24), chh = Math.round(bh + 24);
        const cu = isBust(img) ? closeUp(o, img, b.at === 'face' ? 'focus' : b.at, cw, chh, b.at === 'eyes' ? 1.1 : b.at === 'hand' ? 1.2 : 1.13) : null;
        if (cu) ctx.drawImage(cu, ccx - cw * push / 2, cyy - chh * push / 2 + drift, cw * push, chh * push);
        else {
          const ir = img.fxIris, f = img.fxKind === 'eyes' && ir
            ? (b.at === 'eyes' ? { fx: ir[0].x, fy: ir[0].y, zoom: 1.5 } : b.at === 'hand' ? { fx: ir[1].x, fy: ir[1].y, zoom: 1.5 } : { fx: .5, fy: .55, zoom: 1 })
            : (b.at === 'eyes' ? { fx: .5, fy: .26, zoom: 1.9 } : b.at === 'hand' ? { fx: .5, fy: .7, zoom: 1.4 } : { fx: .5, fy: .33, zoom: 1.1 });
          cover(ctx, img, ccx - cw / 2, by, cw, bh, { fx: f.fx, fy: f.fy, zoom: f.zoom * push, dy: drift, flip: !isStandin(img) && !!o.p.flip });
        }
      }
      FX.add(ctx, () => rain.forEach(r => {
        if (r.b !== i) return;
        const y = by + ((r.y0 + t * r.sp * 1.6) % 1) * (bh + r.len) - r.len, x = lerp(xl(b, y - dy), xr(b, y - dy), r.u);
        FX.streak(ctx, x, y, Math.PI / 2, r.len, r.w, r.hot ? th.core : th.main, r.a * (b.title ? .45 : 1));
      }));
      const sg = ctx.createLinearGradient(0, by, 0, by + bh); sg.addColorStop(0, 'rgba(0,0,0,.5)'); sg.addColorStop(.22, 'rgba(0,0,0,0)'); sg.addColorStop(.82, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.45)');
      ctx.fillStyle = sg; ctx.fillRect(bx, by, bw, bh);
      if (moving || land > 0) { ctx.fillStyle = rgba('#ffffff', moving ? .5 : .8 * land * land); ctx.fillRect(bx, by, bw, bh); }
      ctx.restore();
      // glowing edges; the leading (bottom) edge burns while the band falls
      const ea = 1 - ko;
      FX.add(ctx, () => {
        glowLine(ctx, P[0][0], P[0][1], P[3][0], P[3][1], 3, th.main, '#ffffff', ea); glowLine(ctx, P[1][0], P[1][1], P[2][0], P[2][1], 3, th.main, '#ffffff', ea);
        if (b.y1 < H) glowLine(ctx, P[3][0], P[3][1], P[2][0], P[2][1], moving ? 7 : 3 + 5 * land, th.main, '#ffffff', ea);
        if (moving) for (let j = 0; j < 7; j++) { const u = (j + .5) / 7, x = lerp(P[3][0], P[2][0], u), y = Math.min(H + 20, lerp(P[3][1], P[2][1], u)); FX.streak(ctx, x, y, -Math.PI / 2, 140 + 30 * (j % 3), 6, th.core, .5); }
      });
      // impact sparks thrown up from the bottom cut
      if (b.y1 < H && !moving) {
        const sk = seg(t, b.t0 + LAND, b.t0 + LAND + .22);
        if (sk > 0 && sk < 1) FX.add(ctx, () => sparks.forEach(s => {
          if (s.b !== i) return; const kk = clamp(sk / s.life); if (kk >= 1) return;
          const x0 = lerp(P[3][0], P[2][0], .5 + s.u), y0 = lerp(P[3][1], P[2][1], .5 + s.u), d = s.v * E.outCubic(kk);
          const x = x0 + Math.cos(s.a) * d, y = y0 + Math.sin(s.a) * d + 240 * kk * kk, L = 32 * (1 - kk) + 6;
          FX.streak(ctx, x - Math.cos(s.a) * L, y - Math.sin(s.a) * L, s.a, L, s.s, th.core, 1 - kk);
        }));
      }
      // the vertical title (columns right to left, characters dropping in one by one)
      if (b.title && str) {
        const ta = 1 - ko, mid = b.cx + subW / 2, tEnd = .3 + chars.length * .022 + .05;
        if (vertical) {
          const y0 = H / 2 - (per - 1) * size * 1.04 / 2 + dy, colX = c => mid + (cols - 1) * size * .56 - c * size * 1.12;
          let j = -1;
          colsT.forEach((col, ci) => col.forEach((ch, ri) => {
            j++; const tc = .3 + j * .022; if (t < tc) return;
            const y = y0 + ri * size * 1.04, x = colX(ci) + lean * (y - dy - H / 2);
            const rot = /[ー－—～〜…‥()（）「」『』【】〔〕\-~]/.test(ch) ? Math.PI / 2 : 0, small = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ]/.test(ch);
            slamTitle(ctx, o, t, tc, ch, x + (small ? size * .12 : 0), y - (small ? size * .1 : 0), size, { rot, alpha: ta, from: 1.9, dur: .05 });
          }));
        } else {
          ctx.save(); ctx.translate(mid, H / 2 + dy); ctx.rotate(Math.PI / 2 - Math.atan(lean));
          slamTitle(ctx, o, t, .3, str, 0, 0, size, { alpha: ta, from: 2, spacing: .04 });
          ctx.restore();
        }
        // a glint running down the finished title
        const gk = seg(t, tEnd, tEnd + .12);
        if (gk > 0 && gk < 1) FX.add(ctx, () => { const y = lerp(-40, H + 40, E.inOutCubic(gk)) + dy, x = mid + lean * (y - dy - H / 2); FX.blob(ctx, x, y, b.w * .7, th.glow, .5 * Math.sin(gk * Math.PI)); FX.star(ctx, x, y, b.w * .8, '#ffffff', Math.sin(gk * Math.PI), 4, .05, 0); });
        if (o.sub && t > .3) {
          const sc = [...o.sub], ss = Math.min(24, 440 / sc.length), sx = b.cx - b.w / 2 + 30, sy0 = H / 2 - (sc.length - 1) * ss * 1.08 / 2 + dy;
          ctx.save(); ctx.globalAlpha = seg(t, .3, .36) * ta;
          sc.forEach((ch, j) => { const y = sy0 + j * ss * 1.08; FX.text(ctx, ch, sx + lean * (y - dy - H / 2), y, { size: ss, font: GOTHIC, weight: 700, rot: /[ー－—～〜…]/.test(ch) ? Math.PI / 2 : 0, stroke: '#000000', strokeW: ss * .25, fill: mix('#ffffff', th.main, .35) }); });
          ctx.restore();
        }
      }
    });
    ctx.restore();
  }
});

/* ======================================================================
   13. afterimage 残像 — dash across leaving colour-shifted afterimages, stop with a flash, title slides in with motion blur
   ====================================================================== */
FX.cutin({
  id: 'afterimage', name: '残像', frames: 42, fps: 30, params: { char: 'ninja' },
  themes: themesFirst('wind', 'thunder', 'ice', 'cosmic', 'fire', 'dark'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 47 + 9);
    const streaks = FX.particles(R, 46, r => ({ y: r.range(-.48, .48), len: r.range(200, 700), w: r.range(1.5, 5), x0: r(), a: r.range(.15, .5), hot: r() < .3 }));
    const flecks = FX.particles(R, 28, r => ({ a: r() * TAU, v: r.range(220, 560), s: r.range(2, 5), life: r.range(.45, 1) }));
    if (t >= .97) return;
    const img = getPortrait(o, null, true);
    const ang = -.06, cy = H * .52, BH = 340, BL = W * 1.5, FS = isBust(img) ? 1.3 : 1;
    const h = BH * E.outExpo(seg(t, 0, .09)) * (1 - E.inCubic(seg(t, .86, .94)));
    const X = tt => tt < .5 ? lerp(-W * .5 - 460, W * .16, E.outQuart(seg(tt, .03, .19))) : lerp(W * .16, W * .5 + 600, E.inQuart(seg(tt, .8, .91)));
    const x = X(t), vel = clamp(Math.abs(x - X(t - .02)) / 60, 0, 3);
    const cols = [24, 48, 72, 96, 120].map(d => vivid(th, d));
    const stopF = t > .17 ? 1 - seg(t, .19, .32) : 0;
    const fx = isBust(img) ? (focusOf(img).x - img.fxBand.x) * img.width * BH * FS / (img.fxBand.h * img.height) : 0, fy = isBust(img) ? (focusOf(img).y - img.fxBand.y) * BH * FS / img.fxBand.h : -20;
    ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(ang);
    if (h > .5) {
      ctx.save(); ctx.beginPath(); ctx.rect(-BL / 2, -h / 2, BL, h); ctx.clip();
      const g = ctx.createLinearGradient(0, -BH / 2, 0, BH / 2);
      g.addColorStop(0, mix(th.dark, '#000000', .35)); g.addColorStop(.5, mix(th.dark, th.edge, .3)); g.addColorStop(1, mix(th.dark, '#000000', .6));
      ctx.fillStyle = g; ctx.fillRect(-BL / 2, -BH / 2, BL, BH);
      FX.add(ctx, () => {
        FX.blob(ctx, x, -10, 380, th.main, .4 + .2 * stopF);
        const run = t * 1.3 + (x + W) / BL * 1.6;
        streaks.forEach(s => { const sx = ((s.x0 - run) % 1 + 1) % 1 * (BL + 900) - BL / 2 - 450, L = s.len * (1 + vel * .8); FX.streak(ctx, sx + L, s.y * BH, Math.PI, L, s.w, s.hot ? th.core : th.main, s.a * (.6 + .4 * Math.min(1, vel))); });
      });
      if (img) {
        // afterimages: where the figure was a moment ago, each tinted a little further round the colour wheel
        // (busts: additive glowing silhouettes; opaque pictures: hue-tinted copies of the picture itself)
        const bust = isBust(img), PW = W * .42;
        for (let i = 5; i >= 1; i--) {
          const xi = X(t - i * .022), sep = clamp(Math.abs(x - xi) / 70); if (sep <= 0) continue;
          ctx.save(); ctx.globalCompositeOperation = bust ? 'lighter' : 'source-over'; ctx.globalAlpha = (bust ? .66 - i * .09 : .8 - i * .12) * sep;
          figAt(ctx, bust ? silhouette(img, cols[i - 1]) : tinted(img, cols[i - 1]), img, xi, 0, BH * FS, PW);
          ctx.restore();
        }
        figAt(ctx, img, img, x, 0, BH * FS, PW);
        if (!bust) FX.add(ctx, () => [-1, 1].forEach(s => glowLine(ctx, x + s * PW / 2, -BH / 2, x + s * PW / 2, BH / 2, 2.5, th.main, '#ffffff', .9)));
        if (stopF > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (bust ? .55 : .35) * stopF * stopF; figAt(ctx, silhouette(img, '#ffffff'), img, x, 0, BH * FS, PW); ctx.restore(); }
      }
      const fl = 1 - seg(t, .02, .1); if (fl > 0 && t > .01) { ctx.fillStyle = rgba('#ffffff', .6 * fl * fl); ctx.fillRect(-BL / 2, -BH / 2, BL, BH); }
      ctx.restore();
      FX.add(ctx, () => { glowLine(ctx, -BL / 2, -h / 2, BL / 2, -h / 2, 3.5, th.main, '#ffffff', 1); glowLine(ctx, -BL / 2, h / 2, BL / 2, h / 2, 3.5, th.main, '#ffffff', 1); });
    }
    // stop burst
    if (stopF > 0) FX.add(ctx, () => {
      const k = 1 - stopF, bx = x + fx, by = fy;
      FX.blob(ctx, bx, by, 380 * (.5 + k), th.glow, .55 * stopF); FX.star(ctx, bx, by, 520 * (.4 + .6 * k), '#ffffff', stopF, 4, .03, .15);
      FX.softRing(ctx, bx, by, 60 + 520 * E.outCubic(k), 26, th.main, .7 * stopF);
      flecks.forEach(f => { const kk = clamp(k / f.life); if (kk >= 1) return; const d = f.v * E.outCubic(kk), L = 40 * (1 - kk) + 8; FX.streak(ctx, bx + Math.cos(f.a) * (d - L), by + Math.sin(f.a) * (d - L) * .6, Math.atan2(Math.sin(f.a) * .6, Math.cos(f.a)), L, f.s, th.core, 1 - kk); });
    });
    // title: slides in from the left with a motion-blur smear, leaves to the right the same way
    const TX = tt => lerp(-W * .5 - 560, -W * .21, E.outExpo(seg(tt, .2, .28))) + E.inExpo(seg(tt, .84, .92)) * (W + 900);
    if (t > .2 && o.title) {
      const tx = TX(t), tv = tx - TX(t - .015), size = fitSize(ctx, o.title, MINCHO, W * .4, 130), ty = 18, tw = Math.min(W * .4, size * [...o.title].length);
      if (Math.abs(tv) > 3) FX.add(ctx, () => {
        const sgn = Math.sign(tv), n = 7;
        for (let j = n; j >= 1; j--) FX.text(ctx, o.title, tx - tv * j * .32, ty, { size, font: MINCHO, weight: 900, skew: -.2, fill: rgba(j % 2 ? th.main : th.glow, .32 * (1 - j / (n + 1))) });
        for (let j = 0; j < 9; j++) { const yy = ty + (j / 8 - .5) * size * .85, L = Math.min(900, Math.abs(tv) * (4 + (j * 7) % 5)); FX.streak(ctx, tx - sgn * tw / 2, yy, sgn > 0 ? Math.PI : 0, L, 3 + (j % 3) * 2, j % 3 ? th.main : th.core, .55); }
      });
      const land = seg(t, .28, .38);
      drawTitle(ctx, o, o.title, tx, ty, size, { skew: -.2, spacing: .02 });
      if (land > 0 && land < 1) FX.add(ctx, () => FX.text(ctx, o.title, tx, ty, { size, font: MINCHO, weight: 900, skew: -.2, scale: 1 + .3 * E.outCubic(land), fill: rgba('#ffffff', .6 * (1 - land) * (1 - land)) }));
      if (o.sub) drawSub(ctx, o, tx, ty - size * .55 - 30, 26, { alpha: seg(t, .3, .36), maxW: W * .4, skew: -.2 });
    }
    ctx.restore();
  }
});

/* ======================================================================
   14. ring_spin 回転リング — a magic ring spinning in perspective behind the bust, orbiting runes, light pillar, ribbon banner
   ====================================================================== */
function magicRing(ctx, r, th, a, gl) {
  FX.blob(ctx, 0, 0, r * 1.05, th.glow, .14 * a, .7); FX.softRing(ctx, 0, 0, r, 30, th.main, .35 * a);
  FX.ring(ctx, 0, 0, r * 1.02, 18, th.glow, .16 * a); FX.ring(ctx, 0, 0, r, 8, th.main, .95 * a); FX.ring(ctx, 0, 0, r, 3, '#ffffff', a);
  FX.ring(ctx, 0, 0, r * .86, 4, th.main, .75 * a); FX.ring(ctx, 0, 0, r * .62, 3, th.main, .6 * a);
  ctx.strokeStyle = rgba(th.core, .95 * a); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let j = 0; j < gl.length; j++) { ctx.save(); ctx.rotate(j / gl.length * TAU); ctx.translate(r * .93, 0); ctx.rotate(Math.PI / 2); glyph(ctx, 0, 0, 10, gl[j]); ctx.restore(); }
  ctx.strokeStyle = rgba(th.main, .7 * a); ctx.lineWidth = 3; ctx.beginPath();
  for (let tri = 0; tri < 2; tri++) for (let i = 0; i <= 3; i++) { const an = tri * Math.PI / 3 + i * TAU / 3 - Math.PI / 2; const px = Math.cos(an) * r * .84, py = Math.sin(an) * r * .84; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
  ctx.stroke();
  for (let i = 0; i < 6; i++) { const an = i * TAU / 6 - Math.PI / 2; FX.ring(ctx, Math.cos(an) * r * .84, Math.sin(an) * r * .84, 14, 3, th.core, .9 * a); }
  ctx.setLineDash([18, 12]); FX.ring(ctx, 0, 0, r * .42, 3, th.core, .7 * a); ctx.setLineDash([]);
}
function banner(ctx, th, hw, hh, a) {
  if (hw < 2) return;
  const tail = (s) => {
    ctx.fillStyle = rgba(mix(th.edge, '#000000', .55), a); ctx.beginPath();
    ctx.moveTo(s * (hw - 30), -hh + 22); ctx.lineTo(s * (hw + 96), -hh + 22); ctx.lineTo(s * (hw + 64), 14); ctx.lineTo(s * (hw + 96), hh + 22); ctx.lineTo(s * (hw - 30), hh + 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(mix(th.dark, '#000000', .5), a); ctx.beginPath(); ctx.moveTo(s * hw, hh - 4); ctx.lineTo(s * (hw + 26), hh + 22); ctx.lineTo(s * (hw - 4), hh + 22); ctx.closePath(); ctx.fill();
  };
  tail(-1); tail(1);
  const body = () => { ctx.beginPath(); ctx.moveTo(-hw, -hh); ctx.quadraticCurveTo(0, -hh - 18, hw, -hh); ctx.lineTo(hw, hh); ctx.quadraticCurveTo(0, hh - 18, -hw, hh); ctx.closePath(); };
  const g = ctx.createLinearGradient(0, -hh - 18, 0, hh);
  g.addColorStop(0, mix(th.edge, th.main, .25)); g.addColorStop(.5, th.edge); g.addColorStop(1, mix(th.edge, th.dark, .55));
  ctx.save(); ctx.globalAlpha *= a; body(); ctx.fillStyle = g; ctx.fill();
  ctx.save(); body(); ctx.clip();
  ctx.strokeStyle = rgba(th.core, .9); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-hw, -hh + 9); ctx.quadraticCurveTo(0, -hh - 9, hw, -hh + 9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-hw, hh - 9); ctx.quadraticCurveTo(0, hh - 27, hw, hh - 9); ctx.stroke();
  ctx.restore();
  body(); ctx.strokeStyle = rgba(mix(th.dark, '#000000', .5), 1); ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
FX.cutin({
  id: 'ring_spin', name: '回転リング', frames: 46, fps: 30, params: { char: 'mage' },
  themes: themesFirst('holy', 'cosmic', 'dark', 'ice', 'water', 'nature'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 53 + 2);
    const motes = FX.particles(R, 48, r => ({ x: r.range(-1, 1), ph: r(), sp: r.range(.5, 1.2), s: r.range(1.5, 4), wig: r.range(4, 18) }));
    const orbit = FX.particles(R, 12, (r, i) => ({ a: i / 12 * TAU + r.range(-.12, .12), k: r.int(0, 7), s: r.range(15, 21) }));
    const gl = FX.particles(R, 30, r => r.int(0, 7));
    if (t >= .97) return;
    const img = getPortrait(o, null, true);
    const cx = W / 2, ringY = 392, RR = 360, tilt = .3, rot0 = -.07;
    const inK = E.outBack(seg(t, .05, .2)), outK = seg(t, .82, .93);
    const rr = RR * inK * (1 - .85 * E.inCubic(outK)), ra = clamp(seg(t, .05, .1) * (1 - seg(t, .88, .93)));
    const spin = t * 2.2 + 7 * E.inQuad(outK);
    const pil = E.outCubic(seg(t, 0, .12)) * (1 - E.inQuad(seg(t, .87, .95))), pw = 150 * (1 + 1.4 * Math.pow(1 - seg(t, .1, .26), 2) * seg(t, .08, .12) + 1.6 * FX.pulse(t, .82, .9));
    const app = seg(t, .06, .16), gone = seg(t, .86, .93);
    // soft dark backdrop so the light reads on any background (transparent at the edges)
    const bd = app * (1 - gone);
    if (bd > 0) { const g = ctx.createRadialGradient(cx, 380, 60, cx, 380, 640); g.addColorStop(0, rgba(mix(th.dark, '#000000', .5), .78 * bd)); g.addColorStop(.6, rgba(mix(th.dark, '#000000', .6), .45 * bd)); g.addColorStop(1, rgba(th.dark, 0)); ctx.fillStyle = g; ctx.fillRect(Math.max(0, cx - 660), 0, Math.min(W, 1320), H); }
    // light pillar
    if (pil > 0) FX.add(ctx, () => {
      const top = H - (H + 60) * pil, g = ctx.createLinearGradient(cx - pw, 0, cx + pw, 0);
      g.addColorStop(0, rgba(th.main, 0)); g.addColorStop(.3, rgba(th.main, .28)); g.addColorStop(.46, rgba(th.core, .75)); g.addColorStop(.54, rgba(th.core, .75)); g.addColorStop(.7, rgba(th.main, .28)); g.addColorStop(1, rgba(th.main, 0));
      ctx.fillStyle = g; ctx.fillRect(cx - pw, top, pw * 2, H - top);
      FX.blob(ctx, cx, top + 20, pw * 1.3, th.glow, .5);
      motes.forEach(m => { const a = ((t * m.sp + m.ph) % 1), y = H - a * (H + 40), x = cx + m.x * pw * .8 + Math.sin((a * 3 + m.ph) * TAU) * m.wig; if (y < top) return; const al = Math.sin(a * Math.PI) * pil; FX.blob(ctx, x, y, m.s * 5, th.glow, .5 * al); FX.circle(ctx, x, y, m.s * .7, th.core, al); });
    });
    // the ring artwork is drawn once (per theme / seed / scale) and then rotated + squashed as an image
    const kk = o.k || 1, M = RR * 1.12, ringImg = cached('ring|' + o.theme + '|' + o.seed + '|' + kk, () => {
      const c = FX.canvas(Math.ceil(M * 2 * kk), Math.ceil(M * 2 * kk)), x = c.getContext('2d');
      x.scale(kk, kk); x.translate(M, M); x.globalCompositeOperation = 'lighter'; magicRing(x, RR, th, 1, gl); return c;
    });
    const ringPass = back => {
      if (rr < 2 || ra <= 0) return;
      ctx.save(); ctx.translate(cx, ringY); ctx.rotate(rot0);
      ctx.beginPath(); back ? ctx.rect(-RR * 1.4, -RR * 1.4, RR * 2.8, RR * 1.4) : ctx.rect(-RR * 1.4, 0, RR * 2.8, RR * 1.4); ctx.clip();
      ctx.scale(1, tilt); ctx.rotate(spin);
      const m = M * rr / RR;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ra * (back ? .75 : 1); ctx.drawImage(ringImg, -m, -m, m * 2, m * 2);
      ctx.restore();
    };
    const orbitPass = back => {
      if (ra <= 0) return;
      const orx = 430 * inK * (1 - .8 * E.inCubic(outK)), ory = 74 * inK, oyc = 448;
      FX.add(ctx, () => orbit.forEach(g => {
        const an = g.a + t * 1.9 + 4 * E.inQuad(outK), d = Math.sin(an); if ((d < 0) !== back) return;
        const x = cx + Math.cos(an) * orx, y = oyc + d * ory, sc = .75 + .35 * (d + 1) / 2, al = ra * (back ? .55 : 1);
        FX.blob(ctx, x, y, g.s * 3 * sc, th.glow, .55 * al); FX.ring(ctx, x, y, g.s * 1.3 * sc, 2.5, th.main, .8 * al);
        ctx.strokeStyle = rgba(th.core, al); ctx.lineWidth = 3; ctx.lineCap = 'round'; glyph(ctx, x, y, g.s * .62 * sc, g.k);
      }));
    };
    ringPass(true); orbitPass(true);
    // the bust, materialising out of the light
    if (img && app > 0) {
      const rise = (1 - E.outCubic(seg(t, .06, .24))) * 70 + E.inCubic(gone) * -30, push = 1 + .05 * seg(t, .1, .86);
      ctx.save(); ctx.globalAlpha = app * (1 - gone);
      if (isBust(img)) {
        const f = focusOf(img), sc = H * 1.1 / img.height * push;
        placeAt(ctx, img, f.x, f.y, cx, H * .37 + rise, sc, false);
        const wf = Math.max(1 - seg(t, .09, .2), gone); if (wf > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .85 * wf; placeAt(ctx, silhouette(img, mix(th.core, th.glow, .3)), f.x, f.y, cx, H * .37 + rise, sc, false); }
      } else {
        // medallion: a wide lens for the eyes close-up, a circle for user pictures
        const wide = img.fxKind === 'eyes', rx = wide ? 380 : 210, ry = wide ? 150 : 210, my = (wide ? 290 : 300) + rise;
        const lens = (dx = 0) => { ctx.beginPath(); ctx.ellipse(cx, my, rx + dx, ry + dx, 0, 0, TAU); };
        ctx.save(); lens(); ctx.clip();
        ctx.fillStyle = mix(th.dark, '#000000', .3); ctx.fillRect(cx - rx, my - ry, rx * 2, ry * 2);
        const f = isStandin(img) ? focusOf(img) : { x: .5, y: .3 };
        cover(ctx, img, cx - rx, my - ry, rx * 2, ry * 2, { fx: f.x, fy: f.y, zoom: push, flip: !isStandin(img) && !!o.p.flip });
        ctx.restore();
        FX.add(ctx, () => { ctx.lineWidth = 8; ctx.strokeStyle = rgba(th.main, .6); lens(6); ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; lens(); ctx.stroke(); });
      }
      ctx.restore();
    }
    ringPass(false); orbitPass(false);
    // flashes: ring ignition and collapse
    const f1 = FX.pulse(t, .14, .26), f2 = FX.pulse(t, .86, .94);
    if (f1 > 0 || f2 > 0) FX.add(ctx, () => { FX.blob(ctx, cx, ringY - 40, 520, th.glow, .6 * f1 + .8 * f2); FX.star(ctx, cx, ringY, 700 * (f1 + f2), '#ffffff', Math.max(f1 * .8, f2), 4, .02, 0); });
    // ribbon banner with the title
    if (t > .2 && o.title) {
      const size = fitSize(ctx, o.title, MINCHO, W * .66, 88, .06);
      ctx.save(); ctx.font = `900 ${size}px ${MINCHO}`; if ('letterSpacing' in ctx) ctx.letterSpacing = (size * .06) + 'px'; const tw = ctx.measureText(o.title).width; ctx.restore();
      const rk = seg(t, .84, .92), roll = rk * rk * (2.70158 * rk - 1.70158); // in-back
      const hwFull = clamp(tw / 2 + 80, W * .17, W * .4), un = E.outBack(seg(t, .2, .3));
      const hw = hwFull * un * (1 - roll), hh = 50, by = 620;
      ctx.save(); ctx.translate(cx, by); banner(ctx, th, hw, hh, clamp(un * 3) * (1 - roll));
      ctx.save(); ctx.beginPath(); ctx.rect(-hw, -hh - 30, hw * 2, hh * 2 + 60); ctx.clip();
      slamTitle(ctx, o, t, .27, o.title, 0, -2, size, { spacing: .06, from: 1.8, alpha: 1 - seg(t, .84, .9), colors: ['#ffffff', '#ffffff', th.core, mix(th.main, '#ffffff', .3)], inner: mix(th.dark, '#000000', .5), outer: mix(th.edge, '#000000', .4), glowBlur: size * .25 });
      ctx.restore();
      ctx.restore();
      if (o.sub) drawSub(ctx, o, cx, by - hh - 34, 24, { alpha: seg(t, .3, .36) * (1 - seg(t, .84, .9)), maxW: W * .5 });
    }
  }
});

/* ======================================================================
   15. combo_duo 連携 — two portraits in two crossing diagonal bands, a shared flash where they cross, centred title
   ====================================================================== */
const PARTNER = { swordsman: 'heroine', heroine: 'swordsman', mage: 'knight', knight: 'mage', brawler: 'ninja', ninja: 'brawler', gunner: 'swordsman', beast: 'dragon', dragon: 'beast', eyes: 'heroine' };
FX.cutin({
  id: 'combo_duo', name: '連携', frames: 46, fps: 30, params: { char: 'swordsman', char2: 'auto', tag: '連携' },
  themes: themesFirst('fire', 'thunder', 'holy', 'ice', 'blood', 'wind'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 67 + 3);
    const streaks = FX.particles(R, 60, r => ({ band: r.int(0, 1), y: r.range(-.46, .46), len: r.range(160, 560), w: r.range(1.5, 5), sp: r.range(.8, 1.6), x0: r(), a: r.range(.15, .5), hot: r() < .3 }));
    const sparks = FX.particles(R, 46, r => ({ a: r() * TAU, v: r.range(240, 680), s: r.range(2, 5.5), life: r.range(.45, 1) }));
    if (t >= .97) return;
    const k1 = o.p.char || 'swordsman', k2 = o.p.char2 && o.p.char2 !== 'auto' ? o.p.char2 : (PARTNER[k1] || 'heroine');
    const imgA = getPortrait(o), imgB = standin(o, k2);
    const ang = .3, BH = 250, L = W * 1.6, cx = W / 2, cy = H / 2;
    const inA = E.outExpo(seg(t, .02, .15)), inB = E.outExpo(seg(t, .07, .19)), out = E.inCubic(seg(t, .83, .95));
    const offA = -(1 - inA) * L + out * L, offB = (1 - inB) * L - out * L;
    const cross = t >= .18 ? 1 - seg(t, .18, .34) : 0;
    const [sx, sy] = shake(o, t, .19, 14, .14);
    ctx.save(); ctx.translate(sx, sy);
    const band = (a, off, img, side, bi, startT) => {
      if (t < startT) return;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.translate(off, 0);
      ctx.save(); ctx.beginPath(); ctx.rect(-L / 2, -BH / 2, L, BH); ctx.clip();
      const g = ctx.createLinearGradient(0, -BH / 2, 0, BH / 2);
      const c0 = bi ? mix(th.main, th.edge, .55) : mix(th.edge, th.dark, .15);
      g.addColorStop(0, c0); g.addColorStop(.35, mix(th.edge, th.dark, .45)); g.addColorStop(1, mix(th.dark, '#000000', .6));
      ctx.fillStyle = g; ctx.fillRect(-L / 2, -BH / 2, L, BH);
      const px = side * W * .3;
      FX.add(ctx, () => {
        FX.blob(ctx, px, -10, 330, th.main, .5); FX.blob(ctx, px, -10, 130, th.core, .25);
        streaks.forEach(s => { if (s.band !== bi) return; const x = ((s.x0 + side * t * s.sp * 2.2) % 1 + 1) % 1 * (L + 800) - L / 2 - 400; FX.streak(ctx, x, s.y * BH, side > 0 ? Math.PI : 0, s.len, s.w, s.hot ? th.core : th.main, s.a); });
      });
      if (img) bandPortrait(ctx, img, { x: px - W * .22, y: -BH / 2, w: W * .44, h: BH }, { px, py: 10, fit: 1.22, flip: side > 0, flipUser: side > 0, zoom: 1 + .05 * t });
      // fade toward the crossing so the title has a calm field
      const fg = ctx.createLinearGradient(px, 0, 0, 0); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(.55, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,.4)');
      ctx.fillStyle = fg; ctx.fillRect(side > 0 ? 0 : -L / 2, -BH / 2, L / 2, BH);
      const fl = 1 - seg(t, startT + .04, startT + .12); if (fl > 0) { ctx.fillStyle = rgba('#ffffff', .7 * fl * fl); ctx.fillRect(-L / 2, -BH / 2, L, BH); }
      ctx.restore();
      FX.add(ctx, () => { glowLine(ctx, -L / 2, -BH / 2, L / 2, -BH / 2, 3.5, th.main, '#ffffff', 1); glowLine(ctx, -L / 2, BH / 2, L / 2, BH / 2, 3.5, th.main, '#ffffff', 1); });
      ctx.restore();
    };
    band(ang, offA, imgA, -1, 0, .02);
    band(-ang, offB, imgB, 1, 1, .07);
    // the overlap of the two bands glows: shared flash, then a steady charge
    if (t > .16 && out < 1) {
      const glowA = .22 + .78 * cross, base = ctx.getTransform();
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(ang); ctx.translate(offA, 0); ctx.beginPath(); ctx.rect(-L / 2, -BH / 2, L, BH); ctx.clip();
      ctx.setTransform(base); ctx.translate(cx, cy); ctx.rotate(-ang); ctx.translate(offB, 0);
      FX.add(ctx, () => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 520); g.addColorStop(0, rgba(th.core, .9 * glowA)); g.addColorStop(.5, rgba(th.main, .45 * glowA)); g.addColorStop(1, rgba(th.main, .1 * glowA)); ctx.fillStyle = g; ctx.fillRect(-L / 2, -BH / 2, L, BH); });
      ctx.restore();
    }
    if (cross > 0) FX.add(ctx, () => {
      const k = 1 - cross;
      FX.blob(ctx, cx, cy, 560 * (.5 + k), th.glow, .85 * cross); FX.star(ctx, cx, cy, 760 * (.4 + .6 * k), '#ffffff', cross, 4, .025, 0); FX.star(ctx, cx, cy, 420 * (.4 + .6 * k), th.core, cross * .8, 4, .04, Math.PI / 4);
      FX.softRing(ctx, cx, cy, 40 + 600 * E.outCubic(k), 30, th.main, .8 * cross); FX.softRing(ctx, cx, cy, 20 + 380 * E.outCubic(k), 16, '#ffffff', .6 * cross);
      sparks.forEach(s => { const kk = clamp(k / s.life); if (kk >= 1) return; const d = s.v * E.outCubic(kk), Lx = 50 * (1 - kk) + 8, an = Math.atan2(Math.sin(s.a) * .7, Math.cos(s.a)); FX.streak(ctx, cx + Math.cos(an) * (d - Lx), cy + Math.sin(an) * (d - Lx), an, Lx, s.s, th.core, 1 - kk); });
    });
    // centred title (+ the 連携 tag and the sub line)
    const ta = 1 - seg(t, .84, .92), sc = 1 + .4 * E.inCubic(seg(t, .84, .92)), size = fitSize(ctx, o.title, MINCHO, W * .46, 128, .04);
    ctx.save(); ctx.translate(cx, cy + 4); ctx.scale(sc, sc);
    slamTitle(ctx, o, t, .2, o.title, 0, 0, size, { spacing: .04, from: 2.6, alpha: ta, skew: -.08 });
    const tag = o.p.tag == null ? '連携' : String(o.p.tag);
    if (tag && t > .26) {
      const k = E.outBack(seg(t, .26, .32)), ts = 26, tw = ts * ([...tag].length * 1.3) + 40, y = -size * .62 - 34;
      ctx.save(); ctx.globalAlpha = clamp(k * 3) * ta; ctx.translate(0, y); ctx.scale(k, k);
      ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.strokeStyle = th.main; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-tw / 2 - 14, 0); ctx.lineTo(-tw / 2, -22); ctx.lineTo(tw / 2, -22); ctx.lineTo(tw / 2 + 14, 0); ctx.lineTo(tw / 2, 22); ctx.lineTo(-tw / 2, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      FX.text(ctx, tag, 0, 1, { size: ts, font: GOTHIC, weight: 900, spacing: ts * .3, fill: '#ffffff', glow: th.glow, glowBlur: 8 * (o.k || 1) });
      ctx.restore();
    }
    ctx.restore();
    if (o.sub && t > .3) drawSub(ctx, o, cx, cy + size * .62 + 36, 26, { alpha: seg(t, .3, .36) * ta, maxW: W * .5 });
    ctx.restore();
  }
});

/* ======================================================================
   16. finisher_black 暗転 — full-screen black, one white slash, portrait in black/white + one accent colour, giant title, white-out
   ====================================================================== */
const INK = new WeakMap();
// high-contrast black/white version of an image; saturated light pixels become the accent colour (cached per image + accent)
function inkImage(img, acc) {
  let m = INK.get(img); if (!m) { m = {}; INK.set(img, m); }
  if (m[acc]) return m[acc];
  const sc = Math.min(1, 1200 / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
  const c = FX.canvas(w, h), x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  try {
    const id = x.getImageData(0, 0, w, h), d = id.data, A = FX.hex(acc);
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], L = (.3 * r + .59 * g + .11 * b) / 255, ch = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
      let v = clamp((L - .42) / .16); v = v * v * (3 - 2 * v);
      const sat = clamp((ch - .32) / .25) * clamp((L - .18) / .2), k = .55 + .6 * L;
      d[i] = lerp(v * 255, Math.min(255, A[0] * k), sat); d[i + 1] = lerp(v * 255, Math.min(255, A[1] * k), sat); d[i + 2] = lerp(v * 255, Math.min(255, A[2] * k), sat);
    }
    x.putImageData(id, 0, 0);
  } catch (e) { x.clearRect(0, 0, w, h); x.filter = 'grayscale(1) contrast(3)'; x.drawImage(img, 0, 0, w, h); x.filter = 'none'; }
  m[acc] = c; return c;
}
FX.cutin({
  id: 'finisher_black', name: '暗転', frames: 48, fps: 30, params: { char: 'swordsman' },
  themes: themesFirst('blood', 'fire', 'dark', 'ice', 'thunder', 'holy'),
  draw(ctx, t, o) {
    const { W, H } = view(ctx, o), th = o.th, R = FX.rng(o.seed * 73 + 4);
    const dust = FX.particles(R, 36, r => ({ x: r(), y: r(), s: r.range(1, 2.6), sp: r.range(10, 40), ph: r() }));
    const chips = FX.particles(R, 34, r => ({ u: r.range(.08, .92), side: r.sign(), v: r.range(80, 300), s: r.range(2, 5), life: r.range(.5, 1) }));
    if (t >= .97) return;
    const acc = vivid(th);
    // white-out: rises to full white, then fades away to nothing
    if (t >= .86) { const a = 1 - E.outQuad(seg(t, .86, .96)); if (a > 0) { ctx.fillStyle = rgba('#ffffff', a); ctx.fillRect(0, 0, W, H); } return; }
    // deliberate full-screen black
    ctx.fillStyle = rgba('#000000', E.outCubic(seg(t, 0, .05))); ctx.fillRect(0, 0, W, H);
    const [sx, sy] = shake(o, t, .14, 16, .12);
    ctx.save(); ctx.translate(sx, sy);
    const P0 = [-60, H * .86], P1 = [W + 60, H * .14], len = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), ux = (P1[0] - P0[0]) / len, uy = (P1[1] - P0[1]) / len, nx = -uy, ny = ux;
    const at = (u, w) => [P0[0] + ux * len * u + nx * w, P0[1] + uy * len * u + ny * w];
    const dr = E.inOutCubic(seg(t, .07, .14)), open = E.outExpo(seg(t, .15, .25)), held = seg(t, .25, .78);
    // faint dust in the dark
    FX.add(ctx, () => dust.forEach(d => { const a = .25 + .25 * Math.sin((t * 2 + d.ph) * TAU); FX.circle(ctx, d.x * W, ((d.y - t * d.sp / H * 30) % 1 + 1) % 1 * H, d.s, '#ffffff', a * seg(t, .05, .15)); }));
    // the white slit the slash opens
    if (open > 0) {
      const wmax = 150 * open * (1 + .06 * held);
      ctx.fillStyle = '#ffffff'; ctx.beginPath();
      for (let i = 0; i <= 48; i++) { const u = i / 48, q = at(u, wmax * Math.pow(Math.sin(Math.PI * u), .65)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      for (let i = 48; i >= 0; i--) { const u = i / 48, q = at(u, -wmax * Math.pow(Math.sin(Math.PI * u), .65)); ctx.lineTo(q[0], q[1]); }
      ctx.closePath(); ctx.fill();
    }
    // the portrait: black / white / one accent colour
    const pa = seg(t, .15, .21);
    if (pa > 0) {
      const mono = { core: '#ffffff', main: '#ffffff', edge: acc, dark: '#000000', glow: acc, accent: '#ffffff' };
      const kind = o.p.char || 'swordsman', push = 1 + .06 * seg(t, .15, .8);
      let img = null;
      if (o.portrait) img = inkImage(o.portrait, acc);
      else if (kind === 'eyes') img = inkImage(standin(o, 'eyes', false, mono), acc);
      else img = standin(o, kind, true, mono);
      if (img) {
        ctx.save(); ctx.globalAlpha = pa;
        if (isBust(img)) { const f = focusOf(img); placeAt(ctx, img, f.x, f.y, W * .58, H * .4, H * 1.2 / img.height * push, false); }
        else if (!o.portrait) placeAt(ctx, img, .5, .55, W / 2, H * .42, W * 1.05 / img.width * push, false);
        else placeAt(ctx, img, .5, .35, W * .58, H * .4, H * 1.05 / img.height * push, !!o.p.flip);
        ctx.restore();
      }
    }
    // the single slash line (and its flare as it cuts)
    if (dr > 0 && open < 1) {
      const hd = at(dr, 0), flare = FX.pulse(t, .13, .19);
      ctx.save(); ctx.lineCap = 'round';
      FX.add(ctx, () => {
        ctx.strokeStyle = rgba('#ffffff', .22 + .3 * flare); ctx.lineWidth = 22 + 40 * flare; ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(hd[0], hd[1]); ctx.stroke();
        ctx.strokeStyle = rgba(acc, .35 * (1 - open)); ctx.lineWidth = 9 + 14 * flare; ctx.stroke();
      });
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 + 8 * flare; ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(hd[0], hd[1]); ctx.stroke();
      if (dr < 1) FX.add(ctx, () => { FX.blob(ctx, hd[0], hd[1], 90, '#ffffff', .8); FX.star(ctx, hd[0], hd[1], 120, '#ffffff', 1, 4, .05, Math.atan2(uy, ux)); });
      ctx.restore();
    }
    // chips of light thrown off the slit edges as it opens
    const ck = seg(t, .15, .4);
    if (ck > 0 && ck < 1) FX.add(ctx, () => chips.forEach(c => { const kk = clamp(ck / c.life); if (kk >= 1) return; const w = 150 * open * Math.pow(Math.sin(Math.PI * c.u), .65), q = at(c.u, c.side * w), d = c.v * E.outCubic(kk), x = q[0] + nx * c.side * d, y = q[1] + ny * c.side * d + 90 * kk * kk; FX.streak(ctx, x - nx * c.side * 24 * (1 - kk), y - ny * c.side * 24 * (1 - kk), Math.atan2(ny * c.side, nx * c.side), 24 * (1 - kk) + 4, c.s, kk < .4 ? '#ffffff' : acc, 1 - kk); }));
    // thin accent hairlines along the slit edges
    if (open > 0) {
      const wmax = 150 * open * (1 + .06 * held);
      ctx.strokeStyle = rgba(acc, .9); ctx.lineWidth = 3;
      [1, -1].forEach(s => { ctx.beginPath(); for (let i = 0; i <= 48; i++) { const u = i / 48, q = at(u, s * (wmax * Math.pow(Math.sin(Math.PI * u), .65) + 6)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); });
    }
    // giant title: white with black inner outline, accent outer outline and an offset accent shadow
    const tk = seg(t, .28, .33);
    if (tk > 0 && o.title) {
      const size = fitSize(ctx, o.title, MINCHO, W * .9, 250, .02), ty = H * .79, sc = lerp(1.9, 1, E.outQuart(tk)) * (1 + .03 * seg(t, .33, .78)), al = clamp(tk * 3);
      ctx.save(); ctx.globalAlpha = al;
      FX.text(ctx, o.title, W / 2 + size * .05, ty + size * .05, { size, font: MINCHO, weight: 900, scale: sc, skew: -.1, spacing: size * .02, fill: acc, stroke: acc, strokeW: size * .12 });
      drawTitle(ctx, o, o.title, W / 2, ty, size, { scale: sc, skew: -.1, spacing: .02, colors: ['#ffffff', '#ffffff', '#f0f0f0', '#cfcfcf'], inner: '#000000', outer: '#000000', glow: false, sw: size * .06 });
      ctx.restore();
      const fl = seg(t, .33, .45); if (fl < 1 && t >= .33) FX.add(ctx, () => FX.text(ctx, o.title, W / 2, ty, { size, font: MINCHO, weight: 900, skew: -.1, spacing: size * .02, scale: 1 + .35 * E.outCubic(fl), fill: rgba('#ffffff', .7 * (1 - fl) * (1 - fl)) }));
      // accent bar wiping under the title
      const bk = E.outExpo(seg(t, .33, .42)), tw = Math.min(W * .9, size * [...o.title].length * 1.02);
      ctx.fillStyle = acc; ctx.fillRect(W / 2 - tw / 2, ty + size * .6, tw * bk, 7);
      if (o.sub) drawSub(ctx, o, W / 2 - tw / 2, ty - size * .62 - 22, 26, { alpha: seg(t, .36, .42), align: 'left', maxW: W * .5, fill: '#ffffff' });
    }
    ctx.restore();
    // white-out rising (whole screen)
    const wu = E.inQuad(seg(t, .78, .86));
    if (wu > 0) { FX.add(ctx, () => { const q = [W / 2, H / 2]; FX.blob(ctx, q[0], q[1], W * .9, '#ffffff', wu); }); ctx.fillStyle = rgba('#ffffff', wu); ctx.fillRect(0, 0, W, H); }
  }
});
})();
