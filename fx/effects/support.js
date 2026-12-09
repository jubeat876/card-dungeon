/* fx/effects/support.js — 補助・状態・演出 effects.
   heal, heal_all, revive, atk_up, def_up, spd_up, debuff, barrier, aura, magic_circle(+_front), charge,
   status_poison / sleep / confuse / paralysis / charm, levelup, dissolve.
   Loops use ph = frame / frames (0 … (n-1)/n) instead of t, so the last frame flows into the first without a repeated frame.
   Everything deterministic per seed; only core.js helpers + the local helpers below. */
(function () {
'use strict';
const TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const clamp = FX.clamp, lerp = FX.lerp, seg = FX.seg, pulse = FX.pulse, rgba = FX.rgba, mix = FX.mix, E = FX.ease;
const frac = x => x - Math.floor(x);
const loopPh = o => o.frame / o.frames;
const env = (t, a, b, c, d) => Math.min(seg(t, a, b), 1 - seg(t, c, d)); // fade in a→b, fade out c→d

/* ================= scratch layers (for masked beams) ================= */
const LAYERS = {};
function layer(o, key) {
  let c = LAYERS[key];
  if (!c || c.width !== o.W || c.height !== o.H) c = LAYERS[key] = FX.canvas(o.W, o.H);
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, c.width, c.height);
  return x;
}
function stamp(ctx, L, a = 1, op = 'lighter') { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = op; ctx.globalAlpha = clamp(a); ctx.drawImage(L.canvas, 0, 0); ctx.restore(); }

/* ================= small drawing helpers ================= */
function inEll(ctx, x, y, sy, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); fn(); ctx.restore(); }
function ellGlow(ctx, x, y, rx, ry, col, a, hard = 0) { if (a > 0 && rx > 0 && ry > 0) inEll(ctx, x, y, ry / rx, () => FX.blob(ctx, 0, 0, rx, col, a, hard)); }
function ellRing(ctx, x, y, rx, ry, w, col, a) { if (a > 0 && rx > 0 && ry > 0) inEll(ctx, x, y, ry / rx, () => FX.softRing(ctx, 0, 0, rx, w, col, a)); }
function ellLine(ctx, x, y, rx, ry, w, col, a) { if (a <= 0 || rx <= 0 || ry <= 0 || w <= 0) return; ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke(); }
function mote(ctx, x, y, r, col, core, a) { if (a <= 0 || r <= 0) return; FX.blob(ctx, x, y, r * 3.2, col, a * .4); FX.blob(ctx, x, y, r * 1.3, core, a, .45); }
// soft "+" glint (heal sparkle): one stroked path so the centre is not double-bright
function plusGlint(ctx, x, y, r, th, a, col) {
  if (r <= 0 || a <= 0) return; col = col || th.main;
  FX.blob(ctx, x, y, r * 1.7, th.glow, a * .4);
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = r * .46;
  ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
  const q = r * .7; ctx.strokeStyle = rgba(th.core, a); ctx.lineWidth = r * .2;
  ctx.beginPath(); ctx.moveTo(x - q, y); ctx.lineTo(x + q, y); ctx.moveTo(x, y - q); ctx.lineTo(x, y + q); ctx.stroke();
}
function twinkle(ctx, x, y, r, col, core, a, rot = 0) {
  if (r <= 0 || a <= 0) return;
  FX.blob(ctx, x, y, r * .8, col, a * .5);
  FX.star(ctx, x, y, r, col, a, 4, .13, rot);
  FX.star(ctx, x, y, r * .5, core, a, 4, .2, rot);
}
// vertical light column with soft top/bottom ends (drawn on a scratch layer, then added)
function beam(ctx, o, x, y0, y1, w, th, a, fadeTop = .3) {
  if (w <= .5 || a <= 0 || y1 <= y0) return;
  const L = layer(o, 'beam'), g = L.createLinearGradient(x - w, 0, x + w, 0);
  g.addColorStop(0, rgba(th.glow, 0)); g.addColorStop(.22, rgba(th.glow, .3)); g.addColorStop(.4, rgba(th.main, .8));
  g.addColorStop(.5, rgba(th.core, 1)); g.addColorStop(.6, rgba(th.main, .8)); g.addColorStop(.78, rgba(th.glow, .3)); g.addColorStop(1, rgba(th.glow, 0));
  L.fillStyle = g; L.fillRect(x - w, y0, 2 * w, y1 - y0);
  L.globalCompositeOperation = 'destination-in';
  const m = L.createLinearGradient(0, y0, 0, y1);
  m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(fadeTop, 'rgba(0,0,0,1)'); m.addColorStop(.88, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  L.fillStyle = m; L.fillRect(x - w, y0, 2 * w, y1 - y0);
  stamp(ctx, L, a);
}

/* ---- paths ---- */
function polyPath(ctx, x, y, r, n, rot) { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; ctx.lineTo(x + cos(a) * r, y + sin(a) * r); } ctx.closePath(); }
function starPath(ctx, x, y, r, n, inner, rot) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot - PI / 2 + i * PI / n, rr = i % 2 ? r * inner : r; ctx.lineTo(x + cos(a) * rr, y + sin(a) * rr); } ctx.closePath(); }
// heart centred on its bounding box, half-height ≈ .85 s
function heartPath(ctx, s) {
  ctx.beginPath();
  for (let i = 0; i < 48; i++) { const u = i / 48 * TAU; ctx.lineTo(s * 16 * Math.pow(sin(u), 3) / 17, -s * ((13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u)) / 17 + .155)); }
  ctx.closePath();
}
// thick letter Z as one polygon (w × h, stroke k)
function zPath(ctx, w, h, k) {
  const a = w / 2, b = h / 2, d = k * 1.25; ctx.beginPath();
  ctx.moveTo(-a, -b); ctx.lineTo(a, -b); ctx.lineTo(a, -b + k); ctx.lineTo(-a + d, b - k); ctx.lineTo(a, b - k);
  ctx.lineTo(a, b); ctx.lineTo(-a, b); ctx.lineTo(-a, b - k); ctx.lineTo(a - d, -b + k); ctx.lineTo(-a, -b + k); ctx.closePath();
}
// feather along local y (tip at -L/2)
function featherPath(ctx, L, W) {
  ctx.beginPath(); ctx.moveTo(0, -L / 2);
  ctx.bezierCurveTo(W * 1.1, -L * .3, W * .8, L * .2, W * .08, L * .38);
  ctx.lineTo(0, L / 2); ctx.lineTo(-W * .08, L * .38);
  ctx.bezierCurveTo(-W * .7, L * .22, -W * .9, -L * .22, 0, -L / 2); ctx.closePath();
}
function petalPath(ctx, L, W) { ctx.beginPath(); ctx.moveTo(0, -L / 2); ctx.quadraticCurveTo(W, -L * .05, 0, L / 2); ctx.quadraticCurveTo(-W, -L * .05, 0, -L / 2); ctx.closePath(); }
// flame tongue: round bottom (radius w) at (x,y), tip len above, tip shifted by lean
function tonguePath(ctx, x, y, w, len, lean) {
  ctx.beginPath(); ctx.moveTo(x + lean, y - len);
  ctx.bezierCurveTo(x + lean * .5 + w * .3, y - len * .5, x + w, y - w * .9, x + w, y);
  ctx.ellipse(x, y, w, w * .55, 0, 0, PI);
  ctx.bezierCurveTo(x - w, y - w * .9, x + lean * .5 - w * .3, y - len * .5, x + lean, y - len);
  ctx.closePath();
}
function tongue(ctx, x, y, w, len, lean, col, a) { if (w <= .2 || a <= 0) return; tonguePath(ctx, x, y, w, len, lean); ctx.fillStyle = rgba(col, a); ctx.fill(); }
// chevron (^ when up, v when down) with vertical arm thickness k
function chevPath(ctx, x, y, w, h, k, up) {
  const s = up ? 1 : -1; ctx.beginPath();
  ctx.moveTo(x, y - s * h / 2); ctx.lineTo(x + w / 2, y + s * (h / 2 - k)); ctx.lineTo(x + w / 2, y + s * h / 2);
  ctx.lineTo(x, y - s * (h / 2 - k)); ctx.lineTo(x - w / 2, y + s * h / 2); ctx.lineTo(x - w / 2, y + s * (h / 2 - k)); ctx.closePath();
}
// glossy arrow: additive glow, gradient body (tip → tail), bright rim. cols = [tip, mid, tail, glow, rim]
function chevron(ctx, x, y, w, h, k, up, cols, a, outline, glowA = .5) {
  if (a <= 0 || w <= 0) return;
  const [cTip, cMid, cTail, cGlow, cRim] = cols, s = up ? 1 : -1;
  FX.add(ctx, () => inEll(ctx, x, y, .7, () => FX.blob(ctx, 0, 0, w * .85, cGlow, glowA * a)));
  ctx.save(); ctx.globalAlpha = clamp(a); ctx.lineJoin = 'round';
  const g = ctx.createLinearGradient(x, y - s * h / 2, x, y + s * h / 2);
  g.addColorStop(0, cTip); g.addColorStop(.5, cMid); g.addColorStop(1, cTail);
  chevPath(ctx, x, y, w, h, k, up);
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = Math.max(1.5, k * .38); ctx.stroke(); }
  ctx.fillStyle = g; ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = cRim; ctx.lineWidth = Math.max(1, k * .16); ctx.stroke();
  ctx.restore();
}
function bubble(ctx, x, y, r, rim, fill, hi, dark, a) {
  if (r <= 0 || a <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(a);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.strokeStyle = rgba(dark, .75); ctx.lineWidth = Math.max(1, r * .28); ctx.stroke();
  const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
  g.addColorStop(0, rgba(fill, .3)); g.addColorStop(.72, rgba(fill, .55)); g.addColorStop(1, rgba(rim, 1));
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = rgba(hi, .95); ctx.beginPath(); ctx.ellipse(x - r * .36, y - r * .38, r * .24, r * .16, -.7, 0, TAU); ctx.fill();
  ctx.restore();
}
function heart(ctx, x, y, s, rot, P, a, glowBoost = 0) {
  if (s <= 0 || a <= 0) return;
  FX.add(ctx, () => FX.blob(ctx, x, y, s * 2.1, P.glow, (.3 + .35 * glowBoost) * a));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = clamp(a); ctx.lineJoin = 'round';
  heartPath(ctx, s); ctx.strokeStyle = P.deep; ctx.lineWidth = s * .22; ctx.stroke();
  const g = ctx.createLinearGradient(0, -s * .85, 0, s * .85); g.addColorStop(0, P.light); g.addColorStop(.42, P.main); g.addColorStop(1, P.deep);
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(-s * .46, -s * .36, s * .18, s * .1, -.65, 0, TAU); ctx.fill();
  ctx.restore();
}

/* ---- character silhouette (not drawn) for aura-type effects: feet at cy+.36S, crown at cy-.16S ---- */
function bodyPt(o, side, v) { // v: 0 feet → 1 crown
  const S = o.S, fy = o.cy + .36 * S, H = .52 * S;
  const hw = v < .78 ? .085 + .05 * sin(PI * clamp((v - .15) / .63)) : Math.max(.01, .07 * Math.sqrt(Math.max(0, 1 - Math.pow((v - .88) / .12, 2))));
  return [o.cx + side * (hw + .018) * S, fy - v * H];
}
function makeTongues(r, n, S) {
  return FX.particles(r, n, r => {
    const head = r.chance(.28), side = r.sign(), v = head ? r.range(.8, 1) : Math.pow(r(), .7) * .8;
    return { side, v, off: r(), k: r.pick([2, 3]), w: r.range(.02, .032) * S * (head ? 1.15 : 1), len: r.range(.1, .17) * S * (.55 + .7 * v),
      rise: r.range(.08, .17) * S * (head ? 1.4 : 1), inw: r.range(.01, .05) * S, lean: head ? r.range(-.25, .25) : -side * r.range(.05, .35) };
  });
}
function drawTongues(ctx, o, list, ageOf, inten) {
  if (inten <= 0) return; const th = o.th;
  list.forEach(p => {
    const a = ageOf(p); if (a <= 0 || a >= 1) return;
    const [bx, by] = bodyPt(o, p.side, p.v), x = bx - p.side * p.inw * a, y = by - p.rise * a;
    const s0 = Math.pow(sin(PI * a), .6) * (1 - .3 * a), al = inten * Math.pow(sin(PI * a), .9);
    const s = Math.min(s0, (y - .04 * o.S) / (p.len * 1.3)), ln = p.lean * p.len; // keep tips inside the canvas
    if (s <= 0) return;
    tongue(ctx, x, y, p.w * 1.6 * s0, p.len * 1.3 * s, ln * 1.2 * s / s0, th.edge, .32 * al);
    tongue(ctx, x, y, p.w * s0, p.len * s, ln * s / s0, th.main, .42 * al);
    tongue(ctx, x, y + p.w * .25 * s0, p.w * .45 * s0, p.len * .6 * s, ln * .6 * s / s0, th.core, .5 * al);
  });
}
// hollow body glow (brighter rim, clearer centre)
function auraShell(ctx, o, a) {
  if (a <= 0) return; const { S, cx, cy, th } = o;
  inEll(ctx, cx, cy + .08 * S, 1.6, () => {
    const r = .22 * S, g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(th.glow, .04 * a)); g.addColorStop(.55, rgba(th.glow, .16 * a)); g.addColorStop(.8, rgba(th.main, .24 * a)); g.addColorStop(1, rgba(th.glow, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  });
}

/* =====================================================================
   1. heal 回復
   ===================================================================== */
FX.effect({
  id: 'heal', name: '回復', cat: '補助', frames: 24, themes: ['nature', 'holy', 'water', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .3 * S;
    const motes = FX.particles(rng, 46, r => ({ x: r.gauss() * .2 * S, t0: r.range(0, .52), life: r.range(.3, .45), h: r.range(.28, .56) * S, sw: r.range(.01, .03) * S, fq: r.range(.8, 2), ph: r() * TAU, sz: r.range(.007, .015) * S, gold: r.chance(.5) }));
    const glints = FX.particles(rng, 11, (r, i) => ({ x: r.range(-.22, .22) * S, y: r.range(-.32, .16) * S, t0: .1 + i * .045 + r.range(0, .04), life: r.range(.2, .28), sz: r.range(.03, .055) * S, gold: i % 2, tw: i % 3 === 2 }));
    const rays = FX.particles(rng, 14, r => ({ x: r.gauss() * .15 * S, t0: r.range(.02, .45), life: r.range(.25, .4), len: r.range(.12, .26) * S, w: r.range(.008, .016) * S, h: r.range(.3, .5) * S }));
    const A = env(t, 0, .12, .5, .92), C = env(t, .04, .28, .45, .9);
    FX.add(ctx, () => {
      ellGlow(ctx, cx, gy, .3 * S, .08 * S, th.glow, .55 * A);
      ellGlow(ctx, cx, gy, .16 * S, .04 * S, th.core, .5 * A);
      ellLine(ctx, cx, gy, .25 * S, .065 * S, .004 * S, th.main, .4 * A);
      inEll(ctx, cx, cy + .02 * S, 1.8, () => FX.blob(ctx, 0, 0, .21 * S, th.glow, .26 * C));
      ellGlow(ctx, cx, cy - .02 * S, .09 * S, .34 * S, th.main, .22 * C);
      rays.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const y = gy - E.outQuad(k) * p.h, a = sin(PI * k);
        FX.streak(ctx, cx + p.x, y + p.len, -PI / 2, p.len, p.w, th.main, .5 * a);
        FX.streak(ctx, cx + p.x, y + p.len * .7, -PI / 2, p.len * .7, p.w * .4, th.core, .7 * a);
      });
      for (let i = 0; i < 2; i++) {
        const k = seg(t, .08 + i * .2, .6 + i * .2); if (k <= 0 || k >= 1) continue;
        const y = gy - E.outCubic(k) * .52 * S, rx = (.25 - .07 * k) * S, ry = rx * .28, a = sin(PI * Math.pow(k, .6)) * (1 - .25 * i);
        ellRing(ctx, cx, y, rx, ry, .035 * S, th.glow, .5 * a); ellLine(ctx, cx, y, rx, ry, .005 * S, th.core, .55 * a);
        ctx.strokeStyle = rgba(th.core, .8 * a); ctx.lineWidth = .009 * S; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, .15, PI - .15); ctx.stroke();
      }
      motes.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        mote(ctx, cx + p.x + sin(p.ph + k * p.fq * TAU) * p.sw, gy - .02 * S - E.outQuad(k) * p.h, p.sz, p.gold ? th.accent : th.main, th.core, sin(PI * k));
      });
      const b = pulse(t, .18, .72); FX.blob(ctx, cx, cy, .17 * S, th.main, .3 * b); FX.blob(ctx, cx, cy, .07 * S, th.core, .35 * b);
      glints.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const s = sin(PI * k), x = cx + p.x, y = cy + p.y - k * .05 * S;
        if (p.tw) twinkle(ctx, x, y, p.sz * 1.2 * (.35 + .65 * s), th.accent, th.core, s);
        else plusGlint(ctx, x, y, p.sz * (.35 + .65 * s), th, s, p.gold ? th.accent : th.main);
      });
    });
  }
});

/* =====================================================================
   2. heal_all 全体回復
   ===================================================================== */
FX.effect({
  id: 'heal_all', name: '全体回復', cat: '補助', frames: 28, themes: ['nature', 'holy', 'water'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .32 * S, top = .06 * S;
    const drops = FX.particles(rng, 50, r => {
      const y0 = top + r.range(0, .3) * S;
      return { x: cx + r.range(-.42, .42) * S, y0, t0: r.range(0, .5), life: r.range(.32, .46), v: Math.min(r.range(.3, .6) * S, gy - y0 - .03 * S), sw: r.range(.008, .03) * S, fq: r.range(.5, 1.4), ph: r() * TAU,
        sz: r.range(.006, .012) * S, petal: r.chance(.4), rot: r() * TAU, spin: r.range(3, 7) * r.sign(), col: r.pick(['main', 'accent', 'glow']) };
    });
    const pops = FX.particles(rng, 14, r => ({ x: cx + r.range(-.4, .4) * S, t0: r.range(.3, .72), life: r.range(.16, .24), h: r.range(.04, .12) * S, sz: r.range(.022, .04) * S, gold: r.chance(.5) }));
    const shafts = FX.particles(rng, 7, r => ({ x: cx + r.range(-.38, .38) * S, w: r.range(.035, .08) * S, t0: r.range(0, .2), sl: r.range(-.05, .05) * S, a: r.range(.5, 1) }));
    // soft light shafts from above (scratch layer: horizontal soft edges, then a vertical fade mask)
    const L = layer(o, 'shafts'); let anyShaft = false;
    shafts.forEach(p => {
      const a = .26 * p.a * env(t, p.t0, p.t0 + .2, .5, .85); if (a <= 0) return; anyShaft = true;
      const g = L.createLinearGradient(p.x + p.sl * .5 - p.w, 0, p.x + p.sl * .5 + p.w, 0);
      g.addColorStop(0, rgba(th.glow, 0)); g.addColorStop(.5, rgba(th.glow, a)); g.addColorStop(1, rgba(th.glow, 0));
      L.fillStyle = g; L.beginPath(); L.moveTo(p.x - p.w * .7, top); L.lineTo(p.x + p.w * .7, top); L.lineTo(p.x + p.sl + p.w * 1.1, gy); L.lineTo(p.x + p.sl - p.w * 1.1, gy); L.closePath(); L.fill();
    });
    if (anyShaft) {
      L.globalCompositeOperation = 'destination-in';
      const m = L.createLinearGradient(0, top - .04 * S, 0, gy); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.3, 'rgba(0,0,0,1)'); m.addColorStop(.75, 'rgba(0,0,0,.45)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      L.fillStyle = m; L.fillRect(0, 0, o.W, o.H); stamp(ctx, L, 1);
    }
    FX.add(ctx, () => {
      ellGlow(ctx, cx, top + .06 * S, .36 * S, .12 * S, th.glow, .16 * env(t, 0, .15, .45, .8));
      const ga = env(t, .08, .45, .7, .97);
      ellGlow(ctx, cx, gy, .44 * S, .075 * S, th.glow, .55 * ga);
      ellGlow(ctx, cx, gy, .3 * S, .035 * S, th.core, .45 * ga);
      ellLine(ctx, cx, gy, .4 * S, .065 * S, .006 * S, th.main, .5 * ga);
      const kr = seg(t, .5, .92); if (kr > 0 && kr < 1) ellRing(ctx, cx, gy, (.2 + .24 * E.outCubic(kr)) * S, (.04 + .045 * E.outCubic(kr)) * S, .03 * S, th.main, .5 * sin(PI * kr));
      drops.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const x = p.x + sin(p.ph + k * p.fq * TAU) * p.sw, y = p.y0 + p.v * k, a = env(k, 0, .18, .72, 1), c = th[p.col];
        if (!p.petal) { mote(ctx, x, y, p.sz, c, th.core, a); return; }
        const sp = p.spin * k;
        FX.blob(ctx, x, y, p.sz * 4, c, .35 * a);
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + sp); ctx.scale(1, .3 + .7 * Math.abs(cos(sp * 1.3)));
        petalPath(ctx, p.sz * 4.6, p.sz * 2.3); ctx.fillStyle = rgba(c, .85 * a); ctx.fill();
        petalPath(ctx, p.sz * 2.6, p.sz * 1); ctx.fillStyle = rgba(th.core, .8 * a); ctx.fill();
        ctx.restore();
      });
      pops.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const s = sin(PI * k); plusGlint(ctx, p.x, gy - .01 * S - p.h * E.outQuad(k), p.sz * (.4 + .6 * s), th, s, p.gold ? th.accent : th.main);
      });
    });
  }
});

/* =====================================================================
   3. revive 蘇生
   ===================================================================== */
FX.effect({
  id: 'revive', name: '蘇生', cat: '補助', frames: 28, themes: ['holy', 'nature', 'neutral', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .32 * S, sy = cy - .05 * S;
    const feathers = FX.particles(rng, 9, (r, i) => ({ x: (lerp(-.34, .34, (i + .5) / 9) + r.range(-.03, .03)) * S, y0: r.range(.06, .3) * S, t0: r.range(.12, .42), life: r.range(.42, .52), fall: r.range(.16, .3) * S, sw: r.range(.03, .06) * S, fq: r.range(.7, 1.2), ph: r() * TAU, L: r.range(.075, .11) * S, tilt: r.range(.25, .5), base: r.range(.5, 1.1) * r.sign() }));
    const motes = FX.particles(rng, 26, r => ({ x: r.gauss() * .07 * S, t0: r.range(.06, .6), life: r.range(.25, .4), h: r.range(.25, .55) * S, sz: r.range(.005, .011) * S }));
    const sparks = FX.particles(rng, 18, r => ({ a: r() * TAU, v: r.range(.16, .32) * S, w: r.range(.008, .014) * S, len: r.range(.04, .09) * S, t0: r.range(.28, .34) }));
    const bk = E.outCubic(seg(t, .02, .22)) * (1 - E.inQuad(seg(t, .48, .8))), bw = S * (.04 + .1 * bk) * (bk > 0 ? 1 : 0);
    const bBot = lerp(.06 * S, gy + .03 * S, E.outQuad(seg(t, 0, .1)));
    FX.add(ctx, () => ellGlow(ctx, cx, (bBot + .02 * S) / 2, .2 * S, Math.max(1, (bBot - .02 * S) / 2), th.glow, .22 * bk));
    beam(ctx, o, cx, .02 * S, bBot, bw, th, Math.min(1, bk * 2), .25);
    FX.add(ctx, () => {
      const ga = env(t, .06, .16, .6, .92);
      ellGlow(ctx, cx, gy, .3 * S, .075 * S, th.glow, .55 * ga); ellGlow(ctx, cx, gy, .14 * S, .035 * S, th.core, .6 * ga);
      const ki = seg(t, .08, .45); if (ki > 0 && ki < 1) { const rx = (.1 + .3 * E.outCubic(ki)) * S; ellRing(ctx, cx, gy, rx, rx * .25, .03 * S, th.main, .7 * (1 - ki)); ellLine(ctx, cx, gy, rx, rx * .25, .005 * S, th.core, .8 * (1 - ki)); }
      motes.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; mote(ctx, cx + p.x, gy - E.outQuad(k) * p.h, p.sz, th.main, th.core, sin(PI * k)); });
      // radiant star
      const ks = seg(t, .26, .9);
      if (ks > 0 && ks < 1) {
        const g = E.outBack(seg(t, .26, .42)), a = 1 - E.inQuad(seg(t, .52, .9)), R = .28 * S * g, rot = (t - .26) * .5;
        FX.blob(ctx, cx, sy, R * 1.05, th.glow, .45 * a);
        FX.star(ctx, cx, sy, R, th.main, .7 * a, 4, .07, rot);
        FX.star(ctx, cx, sy, R * .58, th.main, .6 * a, 4, .11, rot + PI / 4);
        FX.star(ctx, cx, sy, R * .66, th.core, a, 4, .07, rot);
        FX.star(ctx, cx, sy, R * .34, th.core, a, 4, .13, rot + PI / 4);
        FX.blob(ctx, cx, sy, R * .24, th.core, a, .35);
        const kr = seg(t, .26, .48), rr = (.05 + .34 * E.outCubic(kr)) * S, ra = Math.pow(1 - kr, 1.5);
        if (kr < 1) { FX.softRing(ctx, cx, sy, rr, .022 * S, th.glow, .65 * ra); FX.ring(ctx, cx, sy, rr, .004 * S, th.core, .7 * ra); }
      }
      sparks.forEach(p => {
        const k = seg(t, p.t0, p.t0 + .34); if (k <= 0 || k >= 1) return;
        const d = .03 * S + p.v * E.outCubic(k), x = cx + cos(p.a) * d, y = sy + sin(p.a) * d;
        FX.streak(ctx, x - cos(p.a) * p.len, y - sin(p.a) * p.len, p.a, p.len * (1 - k * .6), p.w * (1 - k * .5), th.main, 1 - k);
        FX.blob(ctx, x, y, p.w * 1.2, th.core, 1 - k);
      });
      // light feathers
      feathers.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const w = p.ph + k * p.fq * TAU, x = cx + p.x + sin(w) * p.sw, y = p.y0 + p.fall * k, a = env(k, 0, .15, .6, 1);
        FX.blob(ctx, x, y, p.L * .75, th.glow, .35 * a);
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.base + cos(w) * p.tilt);
        featherPath(ctx, p.L, p.L * .27); ctx.fillStyle = rgba(th.main, .6 * a); ctx.fill();
        featherPath(ctx, p.L * .8, p.L * .12); ctx.fillStyle = rgba(th.core, .5 * a); ctx.fill();
        ctx.strokeStyle = rgba(th.core, .9 * a); ctx.lineWidth = Math.max(.8, p.L * .035); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -p.L * .42); ctx.lineTo(0, p.L * .5); ctx.stroke();
        ctx.restore();
      });
    });
  }
});

/* =====================================================================
   4. atk_up 攻撃力アップ
   ===================================================================== */
FX.effect({
  id: 'atk_up', name: '攻撃力アップ', cat: '補助', frames: 22, themes: ['fire', 'blood', 'thunder'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .34 * S;
    const tongues = makeTongues(rng, 20, S);
    const sparks = FX.particles(rng, 24, r => ({ x: r.gauss() * .22 * S, t0: r.range(.05, .55), life: r.range(.25, .4), h: r.range(.25, .5) * S, sz: r.range(.005, .011) * S, sw: r.range(-.04, .04) * S }));
    const fa = env(t, .02, .16, .5, .9) * .75;
    FX.add(ctx, () => {
      ellGlow(ctx, cx, gy, .3 * S, .07 * S, th.glow, .5 * env(t, 0, .1, .45, .8));
      const kb = seg(t, .02, .4); if (kb < 1) { const rx = (.12 + .26 * E.outCubic(kb)) * S; ellRing(ctx, cx, gy, rx, rx * .26, .03 * S, th.main, .7 * (1 - kb)); ellLine(ctx, cx, gy, rx, rx * .26, .005 * S, th.core, .8 * (1 - kb)); }
      auraShell(ctx, o, fa);
      drawTongues(ctx, o, tongues, p => frac(t * 2.2 + p.off), fa);
      sparks.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; const y = gy - E.outQuad(k) * p.h; FX.streak(ctx, cx + p.x + p.sw * k, y + .03 * S, -PI / 2, .03 * S, p.sz * 1.4, th.main, sin(PI * k)); mote(ctx, cx + p.x + p.sw * k, y, p.sz, th.accent, th.core, sin(PI * k)); });
    });
    const COLS = [[-.19, .72, .1], [0, 1, 0], [.19, .72, .05]];
    COLS.forEach(([dx, s, d]) => {
      for (let j = 0; j < 3; j++) {
        const t0 = .03 + d + j * .14, k = seg(t, t0, t0 + .55); if (k <= 0 || k >= 1) continue;
        const y = gy - .1 * S - E.outQuad(k) * .56 * S, sc = s * (.5 + .5 * E.outBack(seg(k, 0, .3))), a = env(k, 0, .1, .55, 1);
        FX.add(ctx, () => FX.streak(ctx, cx + dx * S, y + .16 * S * sc, -PI / 2, .14 * S * sc, .09 * S * sc, th.edge, .35 * a * (1 - k)));
        chevron(ctx, cx + dx * S, y, .22 * S * sc, .13 * S * sc, .05 * S * sc, true, [th.core, th.main, th.edge, th.glow, th.core], a, mix(th.edge, th.dark, .45));
      }
    });
  }
});

/* =====================================================================
   5. def_up 防御力アップ
   ===================================================================== */
FX.effect({
  id: 'def_up', name: '防御力アップ', cat: '補助', frames: 24, themes: ['water', 'ice', 'neutral', 'earth'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, R = .37 * S, x0 = cx, y0 = cy + .01 * S, rot = -PI / 2;
    const bits = FX.particles(rng, 16, r => ({ a: r() * TAU, rr: r.range(.5, 1), t0: r.range(.62, .74), life: r.range(.18, .26), h: r.range(.05, .14) * S, sz: r.range(.014, .026) * S, spin: r.range(-3, 3) }));
    const rc = R / 4.2, cells = [];
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
      const x = (i + (j & 1 ? .5 : 0)) * rc * Math.sqrt(3), y = j * rc * 1.5, d = Math.hypot(x, y);
      if (d < R * 1.02) cells.push({ x, y, d, off: rng() });
    }
    const V = []; for (let i = 0; i <= 6; i++) { const a = rot + i * TAU / 6; V.push([x0 + cos(a) * R, y0 + sin(a) * R]); }
    const half = (side, p) => { // trace from top vertex down one side, p 0..1 over 3 edges
      const idx = side > 0 ? [0, 1, 2, 3] : [6, 5, 4, 3], pts = [V[idx[0]]], f = p * 3;
      for (let e = 0; e < 3; e++) { const q = clamp(f - e); if (q <= 0) break; const A = V[idx[e]], B = V[idx[e + 1]]; pts.push([lerp(A[0], B[0], q), lerp(A[1], B[1], q)]); }
      return pts;
    };
    const tp = E.inOutQuad(seg(t, 0, .26)), fade = 1 - E.inQuad(seg(t, .68, .96)), flash = pulse(t, .56, .78);
    const fillA = seg(t, .12, .32) * fade, sc = (.86 + .14 * E.outBack(seg(t, 0, .32))) * (1 + .035 * flash);
    const sk = seg(t, .3, .6), sPos = lerp(-1.35, 1.35, E.inOutQuad(sk)) * R;
    FX.add(ctx, () => {
      ellGlow(ctx, x0, y0, R * 1.15, R * 1.15, th.glow, .18 * fillA * (1 + flash));
      ctx.save(); ctx.translate(x0, y0); ctx.scale(sc, sc); ctx.translate(-x0, -y0);
      if (fillA > 0) {
        polyPath(ctx, x0, y0, R, 6, rot);
        const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, R); g.addColorStop(0, rgba(th.main, .05 * fillA)); g.addColorStop(.65, rgba(th.glow, .12 * fillA)); g.addColorStop(1, rgba(th.main, .4 * fillA));
        ctx.fillStyle = g; ctx.fill();
      }
      ctx.save(); polyPath(ctx, x0, y0, R * .965, 6, rot); ctx.clip();
      ctx.lineJoin = 'round';
      cells.forEach(c => {
        const rv = seg(t, .06 + c.d / R * .2, .16 + c.d / R * .2), proj = (c.x + c.y) / Math.SQRT2;
        const sw = sk > 0 && sk < 1 ? Math.max(0, 1 - Math.abs(proj - sPos) / (.3 * R)) : 0;
        const tw = Math.pow(Math.max(0, sin(TAU * (t * 1.5 + c.off))), 6);
        const a = rv * fade * (.2 + .15 * tw + .55 * flash + .7 * sw); if (a <= 0) return;
        polyPath(ctx, x0 + c.x, y0 + c.y, rc * .9, 6, rot);
        if (sw + flash > .05) { ctx.fillStyle = rgba(th.glow, .18 * (sw + flash) * rv * fade); ctx.fill(); }
        ctx.strokeStyle = rgba(th.main, Math.min(1, a)); ctx.lineWidth = .006 * S; ctx.stroke();
      });
      if (fillA > 0) { // glassy sheen, upper left
        const gs = ctx.createLinearGradient(x0 - R, y0 - R, x0, y0); gs.addColorStop(0, rgba(th.core, .3 * fillA)); gs.addColorStop(.55, rgba(th.core, .06 * fillA)); gs.addColorStop(.56, rgba(th.core, 0));
        ctx.fillStyle = gs; ctx.fillRect(x0 - R, y0 - R, R * 2, R * 2);
      }
      if (sk > 0 && sk < 1) {
        ctx.translate(x0, y0); ctx.rotate(PI / 4);
        const bw = .24 * R, g = ctx.createLinearGradient(sPos - bw, 0, sPos + bw, 0), a = sin(PI * sk);
        g.addColorStop(0, rgba(th.core, 0)); g.addColorStop(.5, rgba(th.core, .55 * a)); g.addColorStop(.62, rgba(th.glow, .25 * a)); g.addColorStop(1, rgba(th.glow, 0));
        ctx.fillStyle = g; ctx.fillRect(sPos - bw, -R * 1.5, 2 * bw, 3 * R);
        ctx.fillStyle = rgba(th.core, .35 * a); ctx.fillRect(sPos + bw * .7, -R * 1.5, bw * .12, 3 * R);
      }
      ctx.restore();
      // outline (traced in, then solid)
      const oa = fade * (1 + .6 * flash);
      [1, -1].forEach(sd => {
        const pts = half(sd, tp); if (pts.length < 2) return;
        FX.polyline(ctx, pts, .036 * S, th.glow, .3 * oa); FX.polyline(ctx, pts, .014 * S, th.main, .85 * oa); FX.polyline(ctx, pts, .005 * S, th.core, Math.min(1, oa));
        if (tp < 1) { const e = pts[pts.length - 1]; FX.blob(ctx, e[0], e[1], .05 * S, th.glow, .6); FX.blob(ctx, e[0], e[1], .018 * S, th.core, 1); }
      });
      if (tp >= 1) { polyPath(ctx, x0, y0, R * .88, 6, rot); ctx.strokeStyle = rgba(th.main, .35 * oa); ctx.lineWidth = .004 * S; ctx.stroke(); }
      V.slice(0, 6).forEach((v, i) => { const on = seg(tp, i === 3 ? .95 : (i === 0 ? 0 : (i < 3 ? i : 6 - i) / 3 - .02), 1); if (on > 0) { FX.blob(ctx, v[0], v[1], .03 * S, th.glow, .5 * oa * on); FX.blob(ctx, v[0], v[1], .011 * S, th.core, Math.min(1, oa) * on); } });
      ctx.restore();
      bits.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const x = x0 + cos(p.a) * p.rr * R, y = Math.max(.05 * S, y0 + sin(p.a) * p.rr * R - p.h * E.outQuad(k)), a = 1 - k;
        FX.blob(ctx, x, y, p.sz * 1.6, th.glow, .4 * a);
        polyPath(ctx, x, y, p.sz * (1 - .4 * k), 6, rot + p.spin * k); ctx.strokeStyle = rgba(th.core, a); ctx.lineWidth = .005 * S; ctx.stroke();
      });
    });
  }
});

/* =====================================================================
   6. spd_up 素早さアップ
   ===================================================================== */
FX.effect({
  id: 'spd_up', name: '素早さアップ', cat: '補助', frames: 20, themes: ['wind', 'thunder', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .34 * S;
    const winds = FX.particles(rng, 8, (r, i) => { const t0 = i * .062 + r.range(0, .04); return { ph: i / 8 * TAU * 1.7 + r.range(-.3, .3), t0, life: Math.min(r.range(.48, .56), .96 - t0), R: r.range(.2, .26) * S, turns: r.range(1.2, 1.5), w: r.range(.018, .028) * S, H: r.range(.5, .6) * S, len: r.range(.42, .55) }; });
    const leaves = FX.particles(rng, 9, r => ({ ph: r() * TAU, t0: r.range(.05, .45), life: r.range(.4, .5), R: r.range(.18, .3) * S, H: r.range(.4, .58) * S, turns: r.range(.7, 1.1), sz: r.range(.02, .03) * S, spin: r.range(4, 9) }));
    const lines = FX.particles(rng, 16, r => ({ x: r.range(-.3, .3) * S, y: r.range(-.1, .3) * S, t0: r.range(0, .7), life: r.range(.14, .22), len: r.range(.12, .24) * S, w: r.range(.004, .009) * S }));
    const body = mix(th.main, th.edge, .5);
    const helix = (p, u) => { const a = p.ph + u * p.turns * TAU, rr = p.R * (.8 + .35 * u); return [cx + cos(a) * rr, gy - .02 * S - u * p.H + sin(a) * rr * .24, sin(a)]; };
    FX.add(ctx, () => {
      const ga = env(t, 0, .1, .6, .92);
      ellGlow(ctx, cx, gy, .3 * S, .07 * S, th.edge, .5 * ga); ellGlow(ctx, cx, gy, .15 * S, .035 * S, th.main, .4 * ga); ellLine(ctx, cx, gy, .22 * S, .055 * S, .006 * S, body, .7 * ga);
      lines.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; const y = cy + p.y - E.outQuad(k) * .3 * S; FX.streak(ctx, cx + p.x, y + p.len, -PI / 2, p.len, p.w, body, .8 * sin(PI * k)); });
      winds.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const head = E.outQuad(k) * (1 + p.len), tail = head - p.len, u0 = Math.max(0, tail), u1 = Math.min(1, head); if (u1 - u0 < .02) return;
        const n = 28, pts = [], W = [];
        for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n), h = helix(p, u), lf = (u - tail) / p.len; pts.push([h[0], h[1]]); W.push(p.w * Math.pow(sin(PI * Math.pow(clamp(lf), .7)), .8) * (.4 + .6 * (h[2] * .5 + .5))); }
        const wf = kk => W[Math.round(kk * n)], a = env(k, 0, .12, .78, 1);
        FX.ribbon(ctx, pts, kk => wf(kk) * 2.8, th.edge, .35 * a); FX.ribbon(ctx, pts, wf, body, .9 * a); FX.ribbon(ctx, pts, kk => wf(kk) * .4, th.core, .95 * a);
      });
      leaves.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return;
        const h = helix(p, E.outQuad(k)), a = env(k, 0, .15, .7, 1) * (.55 + .45 * (h[2] * .5 + .5));
        FX.blob(ctx, h[0], h[1], p.sz * 1.4, th.edge, .4 * a); FX.shard(ctx, h[0], h[1], p.spin * k, p.sz * 1.4, p.sz * .55 * Math.abs(cos(p.spin * k * .7)) + 1, th.main, a);
      });
    });
    for (let j = 0; j < 3; j++) {
      const t0 = .14 + j * .15, k = seg(t, t0, t0 + .44); if (k <= 0 || k >= 1) continue;
      const y = gy - .12 * S - E.outQuad(k) * .52 * S, sc = .5 + .5 * E.outBack(seg(k, 0, .3)), a = env(k, 0, .1, .6, 1);
      FX.add(ctx, () => FX.streak(ctx, cx, y + .2 * S * sc, -PI / 2, .18 * S * sc, .1 * S * sc, th.edge, .35 * a * (1 - k)));
      chevron(ctx, cx, y, .2 * S * sc, .11 * S * sc, .045 * S * sc, true, [th.core, body, th.edge, th.glow, th.core], a, mix(th.edge, th.dark, .4));
    }
  }
});

/* =====================================================================
   7. debuff 能力ダウン
   ===================================================================== */
FX.effect({
  id: 'debuff', name: '能力ダウン', cat: '補助', frames: 24, themes: ['dark', 'poison', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .34 * S;
    const haze = FX.particles(rng, 14, r => ({ x: r.range(-.24, .24) * S, y: r.range(-.28, -.1) * S, r: r.range(.07, .12) * S, t0: r.range(0, .2), dr: r.range(.1, .2) * S, sw: r.range(-.03, .03) * S }));
    const drips = FX.particles(rng, 16, r => ({ x: r.range(-.28, .28) * S, y0: r.range(-.3, -.02) * S, t0: r.range(.12, .62), life: r.range(.2, .3), len: r.range(.07, .15) * S, w: r.range(.006, .012) * S, d: r.range(.18, .32) * S }));
    const motes = FX.particles(rng, 16, r => ({ x: r.range(-.26, .26) * S, y0: r.range(-.25, 0) * S, t0: r.range(.1, .6), life: r.range(.25, .35), d: r.range(.15, .3) * S, sz: r.range(.005, .01) * S }));
    const smoke = mix(th.dark, th.edge, .3);
    haze.forEach(p => { const a = env(t, p.t0, p.t0 + .22, .55, .95); if (a <= 0) return; FX.blob(ctx, cx + p.x + p.sw * t, cy + p.y + p.dr * E.inOutQuad(t), p.r * (1.1 + .4 * t), smoke, .78 * a, .25); });
    const sh = env(t, .45, .62, .75, .98);
    ellGlow(ctx, cx, gy, .28 * S, .06 * S, th.dark, .6 * sh);
    FX.add(ctx, () => {
      haze.forEach(p => { const a = env(t, p.t0, p.t0 + .22, .55, .95); if (a <= 0) return; FX.blob(ctx, cx + p.x + p.sw * t, cy + p.y + p.dr * E.inOutQuad(t), p.r * (1.25 + .4 * t), th.edge, .1 * a); });
      drips.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; const y = cy + p.y0 + E.inQuad(k) * p.d; FX.streak(ctx, cx + p.x, y - p.len, PI / 2, p.len, p.w, th.main, .65 * sin(PI * k)); });
      motes.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; mote(ctx, cx + p.x, cy + p.y0 + E.inQuad(k) * p.d, p.sz, th.glow, th.main, .8 * sin(PI * k)); });
      const kr = seg(t, .5, .85); if (kr > 0 && kr < 1) { const rx = (.3 - .12 * E.outQuad(kr)) * S; ellRing(ctx, cx, gy, rx, rx * .25, .025 * S, th.main, .55 * sin(PI * kr)); }
    });
    const COLS = [[-.19, .72, .1], [0, 1, 0], [.19, .72, .17]];
    COLS.forEach(([dx, s, d]) => {
      for (let j = 0; j < 2; j++) {
        const t0 = .06 + d + j * .18, k = seg(t, t0, t0 + .46); if (k <= 0 || k >= 1) continue;
        const y = cy - .28 * S + k * (.7 + .3 * k) * .62 * S, sc = s * (.55 + .45 * E.outBack(seg(k, 0, .3))), a = env(k, 0, .1, .78, 1);
        FX.add(ctx, () => FX.streak(ctx, cx + dx * S, y - .17 * S * sc * (.4 + k), PI / 2, .15 * S * sc * (.4 + k), .1 * S * sc, th.edge, .5 * a));
        chevron(ctx, cx + dx * S, y, .22 * S * sc, .13 * S * sc, .05 * S * sc, false, [mix(th.edge, th.main, .35), th.edge, th.dark, th.glow, th.main], a, th.dark, .3);
      }
    });
  }
});

/* =====================================================================
   8. barrier バリア (loop)
   ===================================================================== */
FX.effect({
  id: 'barrier', name: 'バリア', cat: '補助', frames: 24, loop: true, themes: ['neutral', 'water', 'holy', 'ice', 'cosmic', 'nature'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, ph = loopPh(o), x0 = cx, y0 = cy + .01 * S, R = .39 * S;
    const d = .22, rc = d / Math.sqrt(3), cells = [];
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      const u = (i + (j & 1 ? .5 : 0)) * d, v = j * rc * 1.5, rr = Math.hypot(u, v);
      if (rr < 1.02) cells.push({ u, v, rr, off: v * .45 + rng() * .3, k: rng.chance(.3) ? 2 : 1 });
    }
    const sparks = FX.particles(rng, 7, r => { const a = r() * TAU, rr = Math.sqrt(r()) * .9; return { u: cos(a) * rr, v: sin(a) * rr, off: r(), sz: r.range(.025, .04) * S }; });
    const map = (u, v) => { const rr = Math.hypot(u, v); if (rr < 1e-6) return [x0, y0]; const s = sin(Math.min(rr, 1) * PI / 2) / rr; return [x0 + u * s * R, y0 + v * s * R]; };
    const th0 = .55, dx = cos(th0), dy = sin(th0), sPos = lerp(-1.6, 1.6, ph), br = .9 + .1 * sin(TAU * ph), line = mix(th.main, th.edge, .35);
    FX.add(ctx, () => {
      ellGlow(ctx, x0, y0 + R * .96, R * .7, R * .12, th.glow, .35 * br);
      const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, R);
      g.addColorStop(0, rgba(th.glow, .03)); g.addColorStop(.7, rgba(th.glow, .08 * br)); g.addColorStop(.94, rgba(th.main, .3 * br)); g.addColorStop(1, rgba(th.glow, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x0, y0, R, 0, TAU); ctx.fill();
      ctx.lineJoin = 'round';
      cells.forEach(c => {
        const sh = Math.pow(Math.max(0, sin(TAU * (ph * c.k + c.off))), 6);
        const [mx, my] = map(c.u, c.v), pr = ((mx - x0) * dx + (my - y0) * dy) / R, sw = Math.max(0, 1 - Math.abs(pr - sPos) / .3);
        const a = (.13 + .14 * c.rr * c.rr + .45 * sh + .6 * sw) * br;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const an = -PI / 2 + k * PI / 3, q = map(c.u + cos(an) * rc * .86, c.v + sin(an) * rc * .86); k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.closePath();
        if (sh + sw > .04) { ctx.fillStyle = rgba(th.glow, .22 * (sh + sw)); ctx.fill(); }
        ctx.strokeStyle = rgba(line, Math.min(1, a * 1.1)); ctx.lineWidth = .006 * S; ctx.stroke();
      });
      ctx.save(); ctx.beginPath(); ctx.arc(x0, y0, R, 0, TAU); ctx.clip(); ctx.translate(x0, y0); ctx.rotate(th0);
      const bx = sPos * R, bw = .28 * R, gb = ctx.createLinearGradient(bx - bw, 0, bx + bw, 0);
      gb.addColorStop(0, rgba(th.glow, 0)); gb.addColorStop(.45, rgba(th.glow, .22)); gb.addColorStop(.55, rgba(th.core, .3)); gb.addColorStop(1, rgba(th.glow, 0));
      ctx.fillStyle = gb; ctx.fillRect(bx - bw, -R, 2 * bw, 2 * R);
      ctx.restore();
      FX.softRing(ctx, x0, y0, R, .04 * S, mix(th.glow, th.edge, .3), .55 * br); FX.ring(ctx, x0, y0, R, .007 * S, th.core, .75 * br);
      ctx.lineCap = 'round'; ctx.strokeStyle = rgba(th.core, .6); ctx.lineWidth = .016 * S;
      ctx.beginPath(); ctx.arc(x0, y0, R * .84, PI * 1.08, PI * 1.36); ctx.stroke();
      ctx.lineWidth = .01 * S; ctx.beginPath(); ctx.arc(x0, y0, R * .84, PI * 1.41, PI * 1.47); ctx.stroke();
      sparks.forEach(p => { const a = Math.pow(Math.max(0, sin(TAU * (ph + p.off))), 10); if (a < .02) return; const q = map(p.u, p.v); twinkle(ctx, q[0], q[1], p.sz * (.5 + .5 * a), th.main, th.core, a, PI / 4); });
    });
  }
});

/* =====================================================================
   9. aura オーラ (loop)
   ===================================================================== */
FX.effect({
  id: 'aura', name: 'オーラ', cat: '演出', frames: 24, loop: true,
  themes: ['fire', 'neutral', 'thunder', 'dark', 'holy', 'ice', 'wind', 'blood', 'cosmic', 'poison', 'water', 'nature', 'earth'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, ph = loopPh(o);
    const tongues = makeTongues(rng, 34, S);
    const embers = FX.particles(rng, 16, r => ({ x: r.range(-.2, .2) * S, y: r.range(.05, .35) * S, off: r(), k: r.pick([1, 2]), h: r.range(.18, .34) * S, sz: r.range(.005, .01) * S, sw: r.range(.01, .03) * S }));
    const fl = .85 + .15 * sin(TAU * ph * 2), fy = cy + .37 * S;
    FX.add(ctx, () => {
      ellGlow(ctx, cx, fy, .25 * S, .055 * S, th.glow, .5 * fl); ellLine(ctx, cx, fy, .19 * S, .042 * S, .006 * S, th.main, .5 * fl);
      // flame envelope: five big soft tongues whose tips flicker (integer frequencies → seamless)
      [[-.12, .4, .2, 2], [-.06, .5, .55, 3], [0, .58, .1, 2], [.06, .5, .8, 3], [.12, .4, .4, 2]].forEach(([dx, ln, f, k]) => {
        const w = sin(TAU * (ph * k + f)), L = (ln + .045 * w) * S, x = cx + dx * S, y = cy + .2 * S;
        tonguePath(ctx, x, y, .11 * S, L, -dx * S * .5 + .02 * S * w);
        const g = ctx.createLinearGradient(0, y + .11 * S, 0, y - L);
        g.addColorStop(0, rgba(th.edge, .12)); g.addColorStop(.45, rgba(th.main, .07)); g.addColorStop(1, rgba(th.glow, 0));
        ctx.fillStyle = g; ctx.fill();
      });
      auraShell(ctx, o, fl);
      drawTongues(ctx, o, tongues, p => frac(ph * p.k + p.off), 1);
      embers.forEach(p => { const a = frac(ph * p.k + p.off); mote(ctx, cx + p.x + sin(TAU * a) * p.sw, cy + p.y - a * p.h, p.sz, th.main, th.core, Math.pow(sin(PI * a), 1.2)); });
    });
  }
});

/* =====================================================================
   10. magic_circle 魔法陣 (loop, on the ground) / magic_circle_front (upright)
   ===================================================================== */
// invented rune: a few strokes in a [-.5,.5] box (y < 0 = outward)
function makeGlyph(g) {
  const s = [], stem = g.pick([-.18, 0, .18]);
  if (g.chance(.75)) s.push([[stem, -.45], [stem, .45]]);
  const n = g.int(1, 3);
  for (let i = 0; i < n; i++) {
    const y = g.pick([-.42, -.15, .15, .42]), kind = g.int(0, 6), dd = g.sign();
    if (kind === 0) s.push([[-.38, y], [.38, y]]);
    else if (kind === 1) s.push([[stem, y], [stem + dd * .36, y - .3]]);
    else if (kind === 2) { const x0 = g.range(-.2, .2), y0 = g.pick([-.25, 0, .25]), pts = []; for (let k = 0; k <= 10; k++) pts.push([x0 + cos(k / 10 * TAU) * .14, y0 + sin(k / 10 * TAU) * .14]); s.push(pts); }
    else if (kind === 3) s.push([[-.36, -.42], [0, .05], [.36, -.42]]);
    else if (kind === 4) s.push([[stem, y], [stem + dd * .34, y], [stem + dd * .34, y + (y < 0 ? .3 : -.3)]]);
    else if (kind === 5) s.push([[-.3, .42], [0, -.05], [.3, .42], [-.3, .42]]);
    else { const yc = g.pick([-.2, .2]), pts = []; for (let k = 0; k <= 8; k++) { const a = PI + k / 8 * PI; pts.push([cos(a) * .34, yc + sin(a) * .25 * (yc < 0 ? -1 : 1)]); } s.push(pts); }
  }
  return s;
}
function glyphRing(path, glyphs, N, rg, gh) {
  const P = glyphs.length;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, ca = cos(a), sa = sin(a), bx = ca * rg, by = sa * rg;
    const m = p => [bx + (-sa * p[0] - ca * p[1]) * gh, by + (ca * p[0] - sa * p[1]) * gh];
    const add = pts => pts.forEach((p, k) => { const q = m(p); k ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]); });
    const gl = glyphs[i % P];
    if (gl) gl.forEach(add); else add([[0, -.24], [.17, 0], [0, .24], [-.17, 0], [0, -.24]]);
  }
}
function drawMagicCircle(ctx, o, flat) {
  const { S, th } = o, ph = loopPh(o), R = .44 * S, x0 = o.cx, y0 = flat ? o.cy + .16 * S : o.cy, sq = flat ? .4 : 1, gl = mix(th.glow, th.edge, .45);
  const g = FX.rng(o.seed * 7717 + 31);
  const outerG = [makeGlyph(g), makeGlyph(g), makeGlyph(g), makeGlyph(g), null], innerG = [makeGlyph(g), makeGlyph(g)];
  const motes = FX.particles(o.rng, 26, r => { const a = r() * TAU, rr = Math.sqrt(r()) * .85; return { u: cos(a) * rr, v: sin(a) * rr, off: r(), k: r.pick([1, 2]), h: r.range(.12, .32) * S, sz: r.range(.005, .011) * S }; });
  const rot = TAU / 7 * ph, br = .88 + .12 * sin(TAU * ph), lw = .0062 * S;
  // static rings
  const P0 = new Path2D(), circ = (p, r) => { p.moveTo(r, 0); p.arc(0, 0, r, 0, TAU); };
  [.965, .83, .74, .44, .30, .1].forEach(k => circ(P0, k * R));
  // + rotating: rune bands and ticks (every element repeats each 2π/7, so one step per loop is seamless)
  const P1 = new Path2D();
  glyphRing(P1, outerG, 35, .895 * R, .085 * R); glyphRing(P1, innerG, 14, .37 * R, .085 * R);
  for (let i = 0; i < 70; i++) { const a = i / 70 * TAU, l = i % 10 === 0 ? .07 : .03; P1.moveTo(cos(a) * .83 * R, sin(a) * .83 * R); P1.lineTo(cos(a) * (.83 - l) * R, sin(a) * (.83 - l) * R); }
  // - rotating: heptagram {7/2}, vertex rings, inner {7/3}
  const P2 = new Path2D(), V = [];
  for (let i = 0; i < 7; i++) { const a = -PI / 2 + i / 7 * TAU; V.push([cos(a) * .74 * R, sin(a) * .74 * R]); }
  for (let i = 0; i <= 7; i++) { const q = V[(i * 2) % 7]; i ? P2.lineTo(q[0], q[1]) : P2.moveTo(q[0], q[1]); }
  V.forEach(q => { P2.moveTo(q[0] + .045 * R, q[1]); P2.arc(q[0], q[1], .045 * R, 0, TAU); });
  for (let i = 0; i <= 7; i++) { const a = -PI / 2 + ((i * 3) % 7) / 7 * TAU, x = cos(a) * .27 * R, y = sin(a) * .27 * R; i ? P2.lineTo(x, y) : P2.moveTo(x, y); }
  const strokeAll = (path, wm, am) => {
    ctx.strokeStyle = rgba(gl, .28 * am * br); ctx.lineWidth = lw * 4 * wm; ctx.stroke(path);
    ctx.strokeStyle = rgba(th.main, .6 * am * br); ctx.lineWidth = lw * 1.7 * wm; ctx.stroke(path);
    ctx.strokeStyle = rgba(th.core, .95 * am * br); ctx.lineWidth = lw * .75 * wm; ctx.stroke(path);
  };
  FX.add(ctx, () => {
    if (flat) ellGlow(ctx, x0, y0 - .1 * S, .36 * S, .2 * S, th.glow, .12 * br);
    ctx.save(); ctx.translate(x0, y0); ctx.scale(1, sq); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const gd = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.04);
    gd.addColorStop(0, rgba(th.glow, .22 * br)); gd.addColorStop(.45, rgba(th.glow, .07 * br)); gd.addColorStop(.9, rgba(th.glow, .12 * br)); gd.addColorStop(1, rgba(th.glow, 0));
    ctx.fillStyle = gd; ctx.beginPath(); ctx.arc(0, 0, R * 1.04, 0, TAU); ctx.fill();
    FX.softRing(ctx, 0, 0, R, .028 * S, gl, .5 * br);
    const OR = new Path2D(); circ(OR, R); strokeAll(OR, 1.6, 1);
    strokeAll(P0, 1, .85);
    // small constant offsets keep the rotation away from exactly 0 (Skia rasterizes axis-aligned transforms slightly differently → no pop at the loop seam)
    ctx.save(); ctx.rotate(rot + .06); strokeAll(P1, .85, 1); ctx.restore();
    ctx.save(); ctx.rotate(-rot - .06); strokeAll(P2, 1.1, 1); ctx.restore();
    const ca = TAU * ph;
    for (let i = 0; i < 8; i++) { ctx.strokeStyle = rgba(th.core, .75 * (1 - i / 8)); ctx.lineWidth = lw * 2.4; ctx.beginPath(); ctx.arc(0, 0, R, ca - (i + 1) * .09, ca - i * .09); ctx.stroke(); }
    FX.blob(ctx, 0, 0, .18 * R, th.core, .45 * br);
    ctx.restore();
    motes.forEach(p => {
      const a = frac(ph * p.k + p.off), al = Math.pow(sin(PI * a), 1.3);
      if (flat) mote(ctx, x0 + p.u * R, y0 + p.v * R * sq - a * p.h, p.sz, th.main, th.core, al);
      else mote(ctx, x0 + p.u * R * (1 + .15 * a), y0 + p.v * R * (1 + .15 * a) - a * p.h * .4, p.sz, th.main, th.core, al);
    });
  });
}
FX.effect({ id: 'magic_circle', name: '魔法陣', cat: '演出', frames: 24, loop: true, themes: ['neutral', 'holy', 'fire', 'dark', 'ice', 'cosmic', 'nature', 'blood'], draw(ctx, t, o) { drawMagicCircle(ctx, o, true); } });
FX.effect({ id: 'magic_circle_front', name: '魔法陣(正面)', cat: '演出', frames: 24, loop: true, themes: ['neutral', 'holy', 'fire', 'dark', 'ice', 'cosmic', 'nature', 'blood'], draw(ctx, t, o) { drawMagicCircle(ctx, o, false); } });

/* =====================================================================
   11. charge 溜め
   ===================================================================== */
FX.effect({
  id: 'charge', name: '溜め', cat: '演出', frames: 24, themes: ['neutral', 'fire', 'thunder', 'dark', 'holy', 'ice', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, FL = .78;
    const parts = FX.particles(rng, 40, r => ({ a: r() * TAU, r0: r.range(.28, .4) * S, t0: r.range(0, .55), d: r.range(.18, .26), w: r.range(.01, .02) * S, col: r.pick(['main', 'glow', 'core', 'accent', 'main']) }));
    const dots = FX.particles(rng, 20, r => ({ a: r() * TAU, r0: r.range(.2, .42) * S, t0: r.range(0, .58), d: r.range(.18, .3), sz: r.range(.006, .012) * S, sp: r.range(-1.5, 1.5) }));
    const burst = FX.particles(rng, 18, r => ({ a: r() * TAU, v: r.range(.24, .4) * S, w: r.range(.01, .018) * S, len: r.range(.06, .14) * S }));
    FX.add(ctx, () => {
      const gA = seg(t, 0, .5) * (1 - seg(t, FL, FL + .04));
      FX.blob(ctx, cx, cy, .4 * S, th.glow, .12 * gA);
      for (let i = 0; i < 3; i++) {
        const k = seg(t, .1 + i * .2, .34 + i * .2); if (k <= 0 || k >= 1) continue;
        const r = lerp(.4, .05, E.inQuad(k)) * S, a = Math.pow(sin(PI * k), 1.5) * .6;
        FX.softRing(ctx, cx, cy, r, .025 * S, th.glow, .45 * a); FX.ring(ctx, cx, cy, r, .003 * S, th.core, .45 * a);
      }
      parts.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.d); if (k <= 0 || k >= 1) return;
        const e = E.inQuad(k), r = lerp(p.r0, .025 * S, e), len = Math.min((.05 + .13 * e) * S, p.r0 - r + .05 * S), a = Math.min(1, k * 4) * (1 - seg(k, .85, 1));
        const hx = cx + cos(p.a) * r, hy = cy + sin(p.a) * r;
        FX.streak(ctx, cx + cos(p.a) * (r + len), cy + sin(p.a) * (r + len), p.a + PI, len, p.w * 1.8, th.glow, .35 * a);
        FX.streak(ctx, cx + cos(p.a) * (r + len), cy + sin(p.a) * (r + len), p.a + PI, len, p.w, th[p.col], a);
        FX.blob(ctx, hx, hy, p.w * 1.3, th.core, a);
      });
      dots.forEach(p => {
        const k = seg(t, p.t0, p.t0 + p.d); if (k <= 0 || k >= 1) return;
        const e = E.inQuad(k), r = lerp(p.r0, .02 * S, e), a = p.a + p.sp * e;
        mote(ctx, cx + cos(a) * r, cy + sin(a) * r, p.sz, th.main, th.core, Math.min(1, k * 4) * (1 - seg(k, .8, 1)));
      });
      if (t < FL) {
        const gr = E.inQuad(seg(t, 0, FL)), fl = 1 + .08 * sin(t * 90), rc = (.03 + .085 * gr) * S * fl;
        FX.blob(ctx, cx, cy, rc * 3.2, th.glow, .5); FX.blob(ctx, cx, cy, rc * 1.6, th.main, .8); FX.blob(ctx, cx, cy, rc, th.core, 1, .5);
        twinkle(ctx, cx, cy, rc * 2.6, th.main, th.core, .5 + .5 * gr, t * 3);
      } else {
        const fk = seg(t, FL, .97); if (fk >= 1) return;
        const fa = Math.pow(1 - fk, 2), e = E.outCubic(fk);
        FX.blob(ctx, cx, cy, (.2 + .22 * e) * S, th.glow, .8 * fa); FX.blob(ctx, cx, cy, (.1 + .08 * e) * S, th.core, fa, .3);
        FX.star(ctx, cx, cy, (.3 + .15 * e) * S, th.core, fa, 4, .05, PI / 4 * 0);
        FX.star(ctx, cx, cy, (.18 + .08 * e) * S, th.main, .8 * fa, 4, .08, PI / 4);
        FX.softRing(ctx, cx, cy, (.08 + .34 * e) * S, .035 * S, th.main, .8 * (1 - fk)); FX.ring(ctx, cx, cy, (.08 + .34 * e) * S, .006 * S, th.core, 1 - fk);
        burst.forEach(p => { const d = .04 * S + p.v * e; FX.streak(ctx, cx + cos(p.a) * (d - p.len), cy + sin(p.a) * (d - p.len), p.a, p.len * (1 - .5 * fk), p.w * (1 - .6 * fk), th.main, 1 - fk); });
      }
    });
  }
});

/* =====================================================================
   12. status icons (loops, upper part of the canvas = above the head)
   ===================================================================== */
FX.effect({
  id: 'status_poison', name: '毒状態', cat: '状態', frames: 20, loop: true, themes: ['poison', 'dark', 'nature'],
  draw(ctx, t, o) {
    const { S, cx, rng, th } = o, ph = loopPh(o), hx = cx, hy = .36 * S;
    const bub = FX.particles(rng, 7, (r, i) => ({ x: (lerp(-.15, .15, ((i * 3) % 7) / 6) + r.range(-.02, .02)) * S, off: i / 7 + r.range(-.02, .02), sz: r.range(.038, .06) * S, h: r.range(.19, .24) * S, sw: r.range(.012, .025) * S, fp: r() * TAU, alt: i % 2 }));
    const puffs = FX.particles(rng, 8, (r, i) => ({ x: (i / 7 - .5) * .3 * S + r.range(-.012, .012) * S, y: r.range(-.015, .02) * S - .025 * S * sin(PI * i / 7), r: r.range(.05, .07) * S, fp: r() * TAU }));
    const cloud = mix(th.dark, th.edge, .35);
    // poison cloud (normal blend so it reads on light backgrounds too)
    puffs.forEach(p => { const w = sin(TAU * ph + p.fp); FX.blob(ctx, hx + p.x, hy + .06 * S + p.y + w * .006 * S, p.r * (1.2 + .08 * w), cloud, .7, .35); });
    FX.add(ctx, () => puffs.forEach(p => { const w = sin(TAU * ph + p.fp); FX.blob(ctx, hx + p.x, hy + .06 * S + p.y, p.r * (1.4 + .1 * w), th.edge, .25); FX.blob(ctx, hx + p.x, hy + .045 * S + p.y, p.r * .7, th.main, .2 + .08 * w); }));
    bub.forEach(p => {
      const a = frac(ph + p.off), rise = E.outQuad(Math.min(1, a / .82)), x = hx + p.x + sin(TAU * a + p.fp) * p.sw, y = hy + .04 * S - rise * p.h;
      const rim = p.alt ? th.accent : th.main, fill = p.alt ? th.edge : th.main;
      if (a < .82) bubble(ctx, x, y, p.sz * (.3 + .7 * E.outBack(Math.min(1, a / .3))), rim, fill, th.core, th.dark, Math.min(1, a / .1));
      else {
        const k = (a - .82) / .18;
        FX.add(ctx, () => {
          FX.ring(ctx, x, y, p.sz * (1 + .7 * k), .01 * S * (1 - k), rim, 1 - k);
          for (let dd = 0; dd < 6; dd++) { const an = dd / 6 * TAU + p.fp, q = p.sz * (1.1 + 1.2 * k); FX.circle(ctx, x + cos(an) * q, y + sin(an) * q, .009 * S * (1 - k), rim, 1 - k); }
        });
      }
    });
  }
});

FX.effect({
  id: 'status_sleep', name: '睡眠', cat: '状態', frames: 24, loop: true, themes: ['neutral', 'ice', 'cosmic', 'water'],
  draw(ctx, t, o) {
    const { S, cx, rng, th } = o, ph = loopPh(o), hx = cx - .1 * S, hy = .38 * S;
    const dots = FX.particles(rng, 4, (r, i) => ({ x: r.range(-.12, .2) * S, y: r.range(-.2, .02) * S, off: i / 4 + r.range(0, .1), sz: r.range(.02, .03) * S }));
    const ages = [0, 1, 2].map(i => frac(ph + i / 3)).sort((a, b) => b - a);
    FX.add(ctx, () => dots.forEach(p => { const a = Math.pow(Math.max(0, sin(TAU * (ph + p.off))), 8); twinkle(ctx, hx + p.x, hy + p.y, p.sz * (.4 + .6 * a), th.glow, th.core, a); }));
    ages.forEach(a => {
      const x = hx + .3 * S * E.outQuad(a) + sin(TAU * a * 1.5) * .02 * S, y = hy - a * .27 * S, s = lerp(.05, .125, E.outQuad(a)) * S, rot = -.22 + .18 * sin(TAU * a), al = env(a, 0, .12, .72, 1);
      if (al <= 0) return;
      FX.add(ctx, () => FX.blob(ctx, x, y, s * 1.15, th.glow, .4 * al));
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = al; ctx.lineJoin = 'round';
      zPath(ctx, s * .9, s, s * .27); ctx.strokeStyle = th.edge; ctx.lineWidth = s * .18; ctx.stroke();
      const g = ctx.createLinearGradient(0, -s / 2, 0, s / 2); g.addColorStop(0, th.core); g.addColorStop(1, th.main); ctx.fillStyle = g; ctx.fill();
      ctx.restore();
    });
  }
});

FX.effect({
  id: 'status_confuse', name: '混乱', cat: '状態', frames: 18, loop: true, themes: ['holy', 'cosmic', 'thunder', 'fire'],
  draw(ctx, t, o) {
    const { S, cx, th } = o, ph = loopPh(o), hx = cx, hy = .27 * S, rx = .23 * S, ry = .075 * S, N = 3;
    FX.add(ctx, () => { ellRing(ctx, hx, hy, rx, ry, .02 * S, th.glow, .22); ellLine(ctx, hx, hy, rx, ry, .004 * S, th.main, .3); });
    const stars = []; for (let i = 0; i < N; i++) { const an = TAU * (ph / N + i / N); stars.push({ an, d: sin(an) }); }
    stars.sort((a, b) => a.d - b.d);
    stars.forEach(s => {
      const x = hx + cos(s.an) * rx, y = hy + s.d * ry, k = .82 + .22 * s.d, r = .066 * S * k, al = .7 + .3 * (s.d * .5 + .5);
      FX.add(ctx, () => {
        for (let j = 1; j <= 6; j++) { const a2 = s.an - j * .13; FX.blob(ctx, hx + cos(a2) * rx, hy + sin(a2) * ry, r * (.6 - j * .06), th.glow, .45 * (1 - j / 7) * al); }
        FX.blob(ctx, x, y, r * 1.6, th.glow, .45 * al);
      });
      ctx.save(); ctx.globalAlpha = al; ctx.lineJoin = 'round';
      starPath(ctx, x, y, r, 5, .48, -TAU / 5 * ph); ctx.strokeStyle = th.edge; ctx.lineWidth = r * .24; ctx.stroke();
      const g = ctx.createRadialGradient(x, y - r * .2, 0, x, y, r); g.addColorStop(0, th.core); g.addColorStop(.55, th.main); g.addColorStop(1, mix(th.main, th.edge, .5));
      ctx.fillStyle = g; ctx.fill();
      ctx.restore();
    });
  }
});

FX.effect({
  id: 'status_paralysis', name: '麻痺', cat: '状態', frames: 16, loop: true, themes: ['thunder', 'ice', 'neutral', 'wind'],
  draw(ctx, t, o) {
    const { S, cx, rng, th, frames } = o, frame = ((o.frame % frames) + frames) % frames, hx = cx, hy = .31 * S, NE = 26;
    // each spark: a sharp zig-zag (3–5 segments) pointing outward from the head, shown for 1–2 frames
    const ev = FX.particles(rng, NE, (r, i) => {
      const an = PI * .8 + (((i * 11) % NE) + r.range(.1, .9)) / NE * PI * 1.4, ex = hx + cos(an) * .19 * S, ey = hy + sin(an) * .12 * S, dir = an + r.range(-.7, .7), len = r.range(.08, .14) * S, n = r.int(3, 5);
      const c = cos(dir), s = sin(dir), pts = [[ex, ey]];
      for (let k = 1; k <= n; k++) { const off = k === n ? 0 : (k % 2 ? 1 : -1) * len * r.range(.14, .26); pts.push([ex + c * len * k / n - s * off, ey + s * len * k / n + c * off]); }
      const hasBr = r.chance(.5), m = pts[1 + Math.min(n - 2, r.int(0, n - 2))], bd = dir + r.sign() * r.range(.6, 1.1), bl = len * r.range(.3, .45), bj = r.range(-.25, .25);
      const br = hasBr ? [m, [m[0] + cos(bd + bj) * bl * .5, m[1] + sin(bd + bj) * bl * .5], [m[0] + cos(bd) * bl, m[1] + sin(bd) * bl]] : null;
      return { pts, br, f0: Math.floor(i * frames / NE + r.range(0, 1.2)) % frames, dur: r.pick([1, 2, 2]) };
    });
    const dots = FX.particles(rng, frames * 6, r => ({ an: r.range(PI * .85, PI * 2.15), rr: r.range(.75, 1.3), sz: r.range(.005, .01) * S, on: r.chance(.6) }));
    const zig = (pts, w, col, a) => { ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.lineJoin = 'miter'; ctx.miterLimit = 8; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
    FX.add(ctx, () => {
      const flick = .7 + .3 * ((frame * 5) % 3) / 2;
      ellGlow(ctx, hx, hy, .22 * S, .14 * S, th.glow, .08 * flick);
      ev.forEach(e => {
        const df = (frame - e.f0 + frames) % frames; if (df >= e.dur) return;
        const a = df === 0 ? 1 : .55;
        zig(e.pts, .03 * S, th.glow, .28 * a); zig(e.pts, .013 * S, th.main, .95 * a); zig(e.pts, .005 * S, th.core, a);
        if (e.br) { zig(e.br, .008 * S, th.main, .8 * a); zig(e.br, .003 * S, th.core, a); }
        FX.blob(ctx, e.pts[0][0], e.pts[0][1], .035 * S, th.glow, .5 * a);
        const q = e.pts[e.pts.length - 1]; FX.blob(ctx, q[0], q[1], .015 * S, th.core, .8 * a);
      });
      for (let i = 0; i < 6; i++) { const d = dots[frame * 6 + i]; if (!d.on) continue; mote(ctx, hx + cos(d.an) * .2 * S * d.rr, hy + sin(d.an) * .12 * S * d.rr, d.sz, th.main, th.core, 1); }
    });
  }
});

FX.effect({
  id: 'status_charm', name: '魅了', cat: '状態', frames: 24, loop: true, themes: ['cosmic', 'blood', 'dark', 'holy'],
  draw(ctx, t, o) {
    const { S, cx, rng, th } = o, ph = loopPh(o), hx = cx, hy = .27 * S;
    const P = { main: mix('#ff5fa2', th.main, .15), deep: mix('#d81b6a', th.edge, .25), light: mix('#ffe3f0', th.core, .3), glow: mix('#ff7ab8', th.glow, .3) };
    const small = FX.particles(rng, 5, (r, i) => ({ x: (i % 2 ? 1 : -1) * r.range(.11, .24) * S, off: i / 5 + r.range(-.03, .03), h: r.range(.16, .24) * S, sz: r.range(.026, .038) * S, sw: r.range(.012, .025) * S, fp: r() * TAU, tilt: r.range(-.35, .35) }));
    const glints = FX.particles(rng, 4, (r, i) => ({ x: r.range(-.22, .22) * S, y: r.range(-.18, .06) * S, off: i / 4 + r.range(0, .1), sz: r.range(.018, .028) * S }));
    const beat = Math.pow(Math.max(0, sin(TAU * ph * 2)), 3);
    small.forEach(p => {
      const a = frac(ph + p.off), x = hx + p.x + sin(TAU * a + p.fp) * p.sw, y = hy + .07 * S - E.outQuad(a) * p.h;
      heart(ctx, x, y, p.sz * (.4 + .6 * E.outBack(Math.min(1, a / .25))), p.tilt + .2 * sin(TAU * a), P, env(a, 0, .1, .7, 1));
    });
    heart(ctx, hx, hy, .075 * S * (1 + .14 * beat), 0, P, 1, beat);
    FX.add(ctx, () => glints.forEach(p => { const a = Math.pow(Math.max(0, sin(TAU * (ph + p.off))), 8); twinkle(ctx, hx + p.x, hy + p.y, p.sz * (.4 + .6 * a), P.glow, '#ffffff', a); }));
  }
});

/* =====================================================================
   13. levelup レベルアップ
   ===================================================================== */
FX.effect({
  id: 'levelup', name: 'レベルアップ', cat: '演出', frames: 28, themes: ['holy', 'neutral', 'cosmic', 'nature', 'fire'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, gy = cy + .34 * S, topY = .04 * S, K = 5, G = 1.5 * S;
    const COLS = ['core', 'main', 'accent', 'edge', 'edge', 'main', 'glow'];
    const conf = FX.particles(rng, 48, (r, i) => {
      const y0 = r.range(.3, .6) * S, vy = -Math.min(r.range(.4, 1.5) * S, (y0 - .1 * S) * K - G / K), side = i % 2 ? 1 : -1;
      return { x0: cx + r.range(-.04, .04) * S, y0, t0: r.range(.13, .34), vx: side * r.range(.25, 2) * S, vy, w: r.range(.02, .032) * S, h: r.range(.01, .016) * S, rot: r() * TAU, spin: r.range(-12, 12), flip: r.range(8, 16), fp: r() * TAU, col: r.pick(COLS), star: r.chance(.35), tw: r.range(20, 40) };
    });
    const glints = FX.particles(rng, 10, r => ({ x: r.gauss() * .06 * S, t0: r.range(.08, .5), life: r.range(.18, .3), h: r.range(.2, .5) * S, sz: r.range(.02, .035) * S }));
    const top = gy - (gy - topY) * E.outExpo(seg(t, .02, .16));
    const bw = S * (.05 + .09 * E.outQuad(seg(t, .02, .22))) * (1 - E.inQuad(seg(t, .32, .78)));
    beam(ctx, o, cx, top, gy + .02 * S, bw, th, 1 - seg(t, .6, .8), .3);
    FX.add(ctx, () => {
      const ga = env(t, 0, .06, .45, .85);
      ellGlow(ctx, cx, gy, .3 * S, .075 * S, th.glow, .6 * ga); ellGlow(ctx, cx, gy, .14 * S, .035 * S, th.core, .7 * ga);
      const kb = seg(t, .02, .35); if (kb < 1) { const rx = (.08 + .32 * E.outCubic(kb)) * S; ellRing(ctx, cx, gy, rx, rx * .25, .03 * S, th.main, .8 * (1 - kb)); }
      for (let i = 0; i < 3; i++) {
        const k = seg(t, .06 + i * .09, .46 + i * .09); if (k <= 0 || k >= 1) continue;
        const y = gy - E.outCubic(k) * (.56 - i * .06) * S, rx = (.1 + .2 * E.outQuad(k)) * S, a = sin(PI * Math.pow(k, .5));
        ellRing(ctx, cx, y, rx, rx * .26, .03 * S, th.glow, .6 * a); ellLine(ctx, cx, y, rx, rx * .26, .006 * S, th.core, .9 * a);
      }
      const kt = seg(t, .14, .42); if (kt > 0 && kt < 1) { const a = 1 - kt; twinkle(ctx, cx, topY + .1 * S, .11 * S * (1 - .4 * kt), th.main, th.core, a); }
      glints.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; const s = sin(PI * k); twinkle(ctx, cx + p.x, gy - p.h * E.outQuad(k), p.sz * s, th.main, th.core, s); });
      conf.forEach(p => {
        const tau = t - p.t0; if (tau <= 0) return;
        const a = env(tau, 0, .03, .4, .62); if (a <= 0) return;
        const ek = (1 - Math.exp(-K * tau)) / K, x = p.x0 + p.vx * ek, y = p.y0 + (p.vy - G / K) * ek + G / K * tau;
        const tw = .65 + .35 * sin(tau * p.tw + p.fp), c = th[p.col];
        if (p.star) { twinkle(ctx, x, y, p.w * 1.1, c, th.core, a * tw, p.rot + p.spin * tau * .3); return; }
        FX.blob(ctx, x, y, p.w * 1.3, c, .3 * a);
        ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot + p.spin * tau); ctx.scale(1, cos(p.flip * tau + p.fp));
        ctx.fillStyle = rgba(c, a * tw); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
    });
  }
});

/* =====================================================================
   14. dissolve 消滅
   ===================================================================== */
FX.effect({
  id: 'dissolve', name: '消滅', cat: '演出', frames: 28, themes: ['neutral', 'dark', 'holy', 'fire', 'ice', 'poison'],
  draw(ctx, t, o) {
    const { S, W, H, cx, cy, rng, th } = o, bx = cx, by = cy + .06 * S, rx = .19 * S, ry = .3 * S, top = by - ry - .02 * S, bot = by + ry + .02 * S;
    const F0 = .06, F1 = .56; // a glowing dissolve front sweeps the body top → bottom; fragments break off as it passes
    const inv = v => v < .5 ? Math.sqrt(v / 2) : 1 - Math.sqrt((1 - v) / 2); // inverse of inOutQuad
    const frags = FX.particles(rng, 90, r => {
      const a = r() * TAU, rr = Math.sqrt(r()), x = bx + cos(a) * rr * rx, y = by + sin(a) * rr * ry;
      return { x, y, t0: F0 + (F1 - F0) * inv(clamp((y - top) / (bot - top))) + r.range(0, .05), life: r.range(.3, .38), rise: Math.min(r.range(.18, .36) * S, y - .06 * S), sw: r.range(-.05, .05) * S,
        sz: r.range(.012, .026) * S, rot: r() * TAU, spin: r.range(-5, 5), shape: r.int(0, 2), col: r.pick(['core', 'main', 'glow', 'accent', 'main']) };
    });
    const wisps = FX.particles(rng, 12, r => ({ x: bx + r.range(-.16, .16) * S, y: by + r.range(-.2, .25) * S, t0: r.range(.1, .5), life: r.range(.22, .3), len: r.range(.06, .14) * S, w: r.range(.006, .011) * S, h: r.range(.12, .22) * S }));
    const front = lerp(top, bot, E.inOutQuad(seg(t, F0, F1))), inA = seg(t, 0, .08);
    FX.add(ctx, () => {
      const fl = env(t, 0, .05, .08, .3);
      ellGlow(ctx, bx, by, rx * 1.35, ry * 1.2, th.glow, .5 * fl); ellGlow(ctx, bx, by, rx * .85, ry * .85, th.core, .45 * fl);
      ellGlow(ctx, bx, bot - .02 * S, rx * 1.4, .05 * S, th.glow, .4 * env(t, 0, .1, .5, .85));
      if (t < F1 + .02) { // what is left of the body glows below the front
        ctx.save(); ctx.beginPath(); ctx.rect(0, front, W, H); ctx.clip();
        ellGlow(ctx, bx, by, rx * 1.15, ry * 1.08, th.glow, .3 * inA); ellGlow(ctx, bx, by, rx * .7, ry * .75, th.main, .18 * inA);
        ctx.restore();
      }
      const fa = env(t, F0, F0 + .05, F1 - .04, F1 + .02);
      if (fa > 0) { const dy = (front - by) / ry, hw = rx * Math.sqrt(Math.max(0, 1 - dy * dy)) + .025 * S; ellGlow(ctx, bx, front, hw * 1.35, .04 * S, th.glow, .55 * fa); ellGlow(ctx, bx, front, hw, .013 * S, th.core, .85 * fa); }
      frags.forEach(p => {
        const c = th[p.col];
        if (t < p.t0) { // still part of the body: a dim mosaic of light shards
          if (inA > 0) { FX.shard(ctx, p.x, p.y, p.rot, p.sz * 1.5, p.sz * .9, th.main, .22 * inA); }
          return;
        }
        const k = seg(t, p.t0, p.t0 + p.life); if (k >= 1) return;
        const x = p.x + p.sw * sin(k * PI * 1.2), y = p.y - p.rise * k * (.6 + .4 * k), s = p.sz * (1 - .45 * k), a = Math.pow(1 - seg(k, .3, 1), 1.2), r = p.rot + p.spin * k, hot = 1 - Math.min(1, k * 6);
        FX.blob(ctx, x, y, s * 2.8, th.glow, .32 * a * (1 + hot));
        if (p.shape === 0) FX.shard(ctx, x, y, r, s * 1.7, s * .85, c, a);
        else if (p.shape === 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.fillStyle = rgba(c, a); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore(); }
        else { polyPath(ctx, x, y, s * .75, 3, r); ctx.fillStyle = rgba(c, a); ctx.fill(); }
        FX.blob(ctx, x, y, s * (.5 + .6 * hot), th.core, a);
      });
      wisps.forEach(p => { const k = seg(t, p.t0, p.t0 + p.life); if (k <= 0 || k >= 1) return; const y = p.y - E.outQuad(k) * p.h; FX.streak(ctx, p.x, y + p.len, -PI / 2, p.len, p.w, th.main, .4 * sin(PI * k)); });
    });
  }
});

})();
