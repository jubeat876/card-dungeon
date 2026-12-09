/* fx/effects/physical.js — 物理 attack effects: slashes, thrust, blunt hits, claws, shockwave, gunshots, arrows.
   All one-shot, transparent background, deterministic per seed. Uses only core.js helpers + local helpers below. */
(function () {
'use strict';
const TAU = Math.PI * 2, PI = Math.PI, E = FX.ease, seg = FX.seg, lerp = FX.lerp, clamp = FX.clamp, rgba = FX.rgba, add = FX.add;
const CAT = '物理';

/* ================= local helpers ================= */
// curves: k (0..1) -> [x, y]
function ell(cx, cy, rx, ry, rot, a0, a1) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return k => { const a = a0 + (a1 - a0) * k, x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * c - y * s, cy + x * s + y * c]; };
}
// quadratic curve p0 -> p1 whose middle bulges by `bulge` px to the left of the travel direction
function bow(x0, y0, x1, y1, bulge) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, qx = (x0 + x1) / 2 - dy / L * bulge * 2, qy = (y0 + y1) / 2 + dx / L * bulge * 2;
  return k => { const u = 1 - k; return [u * u * x0 + 2 * u * k * qx + k * k * x1, u * u * y0 + 2 * u * k * qy + k * k * y1]; };
}
// tapered streak: pointed tail at (x,y), round head of width w at distance len along ang.
// (local version: core FX.streak's path only encloses the round head cap, so its body never fills)
function streak(ctx, x, y, ang, len, w, color, alpha) {
  if (len <= 0 || w <= 0 || alpha <= .003) return;
  const c = Math.cos(ang), s = Math.sin(ang), hx = x + c * len, hy = y + s * len;
  ctx.fillStyle = rgba(color, alpha); ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(hx + s * w / 2, hy - c * w / 2); ctx.arc(hx, hy, w / 2, ang - PI / 2, ang + PI / 2); ctx.closePath(); ctx.fill();
}
// unit tangent + left normal of a curve
function tan(f, k) { const a = f(k - 1e-3), b = f(k + 1e-3); let tx = b[0] - a[0], ty = b[1] - a[1]; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d; return { tx, ty, nx: -ty, ny: tx }; }

// crescent ribbon along f from k0 (tail) to k1 (head). Width peaks at `peak` of the visible piece.
// share = part of the width on the outer side; sg = +1 if the outer side is the left normal.
// outer (A) / inner (B) edge points of a ribbon. The offset on the concave side is clamped to the local
// radius of curvature so fat ribbons on tight curves never fold over themselves.
function ribbonPts(f, k0, k1, W, peak, share, sg, jag, tipPow, n) {
  const pe = Math.log(.5) / Math.log(clamp(peak, .05, .95)), A = [], B = [], tp = tipPow || .9, h = Math.max(1e-3, (k1 - k0) / n * .5);
  for (let i = 0; i <= n; i++) {
    const u = i / n, k = k0 + (k1 - k0) * u, p = f(k), q = tan(f, k);
    let w = W * Math.pow(Math.sin(PI * Math.pow(u, pe)), tp); if (jag) w *= jag(k);
    const pa = f(k - h), pb = f(k + h), qa = tan(f, k - h), qb = tan(f, k + h), ds = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1e-6;
    const kap = Math.atan2(qa.tx * qb.ty - qa.ty * qb.tx, qa.tx * qb.tx + qa.ty * qb.ty) / ds; // signed curvature (+ = turning left)
    let wo = w * share, wi = w * (1 - share);
    if (Math.abs(kap) > 1e-6) { const rc = .9 / Math.abs(kap); if (Math.sign(kap) === sg) wo = Math.min(wo, rc); else wi = Math.min(wi, rc); }
    const ox = q.nx * sg, oy = q.ny * sg;
    A.push([p[0] + ox * wo, p[1] + oy * wo]); B.push([p[0] - ox * wi, p[1] - oy * wi]);
  }
  return { A, B };
}
function bladePath(ctx, f, k0, k1, W, peak, share, sg, jag, tipPow, nSeg) {
  const { A, B } = ribbonPts(f, k0, k1, W, peak, share, sg, jag, tipPow, nSeg || 34);
  ctx.beginPath(); ctx.moveTo(A[0][0], A[0][1]);
  for (let i = 1; i < A.length; i++) ctx.lineTo(A[i][0], A[i][1]);
  for (let i = B.length - 1; i >= 0; i--) ctx.lineTo(B[i][0], B[i][1]);
  ctx.closePath();
}
function blade(ctx, f, k0, k1, W, color, alpha, peak, share, sg, jag, tipPow, nSeg) {
  if (alpha <= .003 || W <= .2 || k1 - k0 < .002) return;
  bladePath(ctx, f, k0, k1, W, peak, share, sg, jag, tipPow, nSeg); ctx.fillStyle = rgba(color, alpha); ctx.fill();
}
// crescent ribbon drawn as quads, each filled with a gradient running across the width (outer edge -> inner edge).
// stops: [[pos 0..1 (0 = outer edge), hex, alpha]]; lf(u) = alpha along the length (u: 0 tail .. 1 head). Use in additive mode.
function gradBlade(ctx, f, k0, k1, W, peak, share, sg, stops, al, lf, jag, tipPow, nSeg) {
  if (al <= .003 || W <= .2 || k1 - k0 < .002) return;
  const n = nSeg || 30, { A, B } = ribbonPts(f, k0, k1, W, peak, share, sg, jag, tipPow, n);
  for (let i = 0; i < n; i++) {
    const a0 = A[i], a1 = A[i + 1], b0 = B[i], b1 = B[i + 1];
    const ax = (a0[0] + a1[0]) / 2, ay = (a0[1] + a1[1]) / 2, bx = (b0[0] + b1[0]) / 2, by = (b0[1] + b1[1]) / 2;
    if (Math.abs(ax - bx) + Math.abs(ay - by) < .15) continue;
    const la = al * (lf ? lf((i + .5) / n) : 1); if (la <= .003) continue;
    const g = ctx.createLinearGradient(ax, ay, bx, by);
    for (const s of stops) g.addColorStop(s[0], rgba(s[1], s[2] * la));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b0[0], b0[1]); ctx.closePath(); ctx.fill();
  }
}
// light slash: faint rim (normal blend, reads on light bg) + halo + gradient body with a white-hot cutting edge
// opt: sg (outer side), peak, ext (part of width outside the path), sym (lance: bright centre line), fade (tail fade length), jag, smear, rim
function lightBlade(ctx, o, f, k0, k1, W, al, opt) {
  opt = opt || {};
  if (al <= .004 || W <= .25 || k1 - k0 < .002) return;
  const th = o.th, S = o.S, sg = opt.sg || 1, pk = opt.peak == null ? .62 : opt.peak, ext = opt.ext == null ? .14 : opt.ext, jag = opt.jag, sym = !!opt.sym;
  const fd = opt.fade == null ? .45 : opt.fade, lf = fd > 0 ? (u => Math.pow(seg(u, 0, fd), .8)) : null, tp = opt.tip || .9, n = opt.n || 44;
  const aura = opt.aura == null ? 1 : opt.aura, mid = FX.mix(th.main, th.edge, .5);
  add(ctx, () => {
    if (sym) {
      if (aura > 0) gradBlade(ctx, f, k0, k1, W * 3.4, pk, .5, sg, [[0, th.glow, 0], [.3, th.edge, .1], [.5, th.glow, .2], [.7, th.edge, .1], [1, th.glow, 0]], al * aura, lf, jag, .7, n);
      gradBlade(ctx, f, k0, k1, W * 2, pk, .5, sg, [[0, th.glow, 0], [.3, th.glow, .22], [.5, th.glow, .35], [.7, th.glow, .22], [1, th.glow, 0]], al * (opt.smear == null ? 1 : opt.smear), lf, jag, tp, n);
      gradBlade(ctx, f, k0, k1, W, pk, .5, sg, [[0, th.edge, .2], [.16, th.edge, .9], [.3, mid, 1], [.42, th.main, 1], [.5, '#ffffff', 1], [.58, th.main, 1], [.7, mid, 1], [.84, th.edge, .9], [1, th.edge, .2]], al, lf, jag, tp, n);
    } else {
      const sm = opt.smear == null ? 1 : opt.smear, hw = 1.5;
      // aura: wide soft bloom around the cutting edge (a little outside, mostly inward)
      if (aura > 0) { const aw = 2.2; gradBlade(ctx, f, k0, k1, W * aw, pk, clamp((ext + .3) / aw, 0, 1), sg, [[0, th.glow, 0], [.14, th.glow, .2], [.36, th.edge, .13], [.7, th.edge, .04], [1, th.edge, 0]], al * aura, lf, jag, .7, n); }
      // halo: tighter glow hugging the cutting edge
      if (sm > 0) gradBlade(ctx, f, k0, k1, W * hw, pk, clamp((ext + .15) / hw, 0, 1), sg, [[0, th.glow, 0], [.1, th.glow, .35], [.28, th.edge, .12], [.6, th.edge, 0]], al * sm, lf, jag, tp, n);
      // body: white razor edge -> core -> main -> saturated edge colour -> transparent
      const hot = opt.hot || 0; // extra white-hot width at the impact moment (0..1)
      gradBlade(ctx, f, k0, k1, W, pk, ext, sg, [[0, '#ffffff', 1], [.05 + .08 * hot, th.core, 1], [.12 + .1 * hot, th.main, .95], [.22 + .1 * hot, mid, .92], [.36 + .08 * hot, th.edge, .9], [.64, th.edge, .45], [1, th.edge, 0]], al, lf, jag, tp, n);
      // razor edge line: keeps the outer edge crisp and extends the tips
      if (opt.line !== false) blade(ctx, f, k0, k1, S * (opt.lineW || .009), '#ffffff', al * .9, .55, .5, sg, null, 1.2);
    }
  });
  // rim: theme-coloured outline painted BEHIND the light (destination-over), so it only shows where the light is thin.
  // Gives the shape a coloured edge that reads on black and on light backgrounds without washing the body out.
  if (opt.rim !== false) {
    ctx.save(); ctx.globalCompositeOperation = 'destination-over';
    blade(ctx, f, k0, k1, W * (sym ? 1.3 : 1.14), opt.rimColor || th.edge, al * (opt.rimA == null ? .6 : opt.rimA), pk, sym ? .5 : (ext + .07) / 1.14, sg, jag, tp, n);
    ctx.restore();
  }
}
// sparks: [{x,y,vx,vy,t0,life,len,w,g}] px, velocities in px per unit t. Fades near the canvas edge.
function sparks(ctx, o, list, t, cA, cB, drag) {
  const d = drag || 4, lim = o.S * .47;
  add(ctx, () => {
    for (const s of list) {
      const age = t - s.t0; if (age < 0 || age >= s.life) continue;
      const k = age / s.life, e = Math.exp(-d * age), f = (1 - e) / d, g = s.g || 0;
      const x = s.x + s.vx * f, y = s.y + s.vy * f + g * age * age;
      const vx = s.vx * e, vy = s.vy * e + 2 * g * age, v = Math.hypot(vx, vy), v0 = Math.hypot(s.vx, s.vy) || 1;
      const ang = Math.atan2(vy, vx), len = s.len * (.25 + .75 * Math.min(1, v / v0)) * (1 - .35 * k);
      const ed = Math.hypot(x - o.cx, y - o.cy); // radial: also safe inside rotated local frames
      const a = (1 - k * k) * (s.a == null ? 1 : s.a) * (1 - seg(ed, lim - o.S * .08, lim));
      if (a <= .01) continue;
      const c = Math.cos(ang), sn = Math.sin(ang);
      streak(ctx, x - c * len, y - sn * len, ang, len, s.w * 1.7, cA, a * .6);
      streak(ctx, x - c * len * .8, y - sn * len * .8, ang, len * .8, s.w * .6, cB, a);
    }
  });
}
// bright 4-point glint with halo
function glint(ctx, x, y, r, th, a, rot, pts) {
  // keep the star's points inside the canvas (minus a 3% margin), whatever the current transform is
  const m = ctx.getTransform(), X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f, cw = ctx.canvas.width, ch = ctx.canvas.height;
  const room = (Math.min(X, cw - X, Y, ch - Y) - .03 * Math.min(cw, ch)) / (Math.hypot(m.a, m.b) || 1);
  r = Math.min(r, room);
  if (r <= .5 || a <= .003) return;
  add(ctx, () => {
    FX.blob(ctx, x, y, r * .85, th.glow, .5 * a);
    FX.star(ctx, x, y, r, th.main, .9 * a, pts || 4, .1, rot || 0);
    FX.star(ctx, x, y, r * .72, '#ffffff', a, pts || 4, .075, rot || 0);
    FX.blob(ctx, x, y, r * .24, '#ffffff', a, .35);
  });
}
// shock ring (optionally squashed / rotated for perspective)
function shockRing(ctx, x, y, r, w, th, a, sx, sy, rot, col) {
  if (r <= .5 || a <= .003 || w <= 0) return;
  add(ctx, () => {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx || 1, sy || 1);
    FX.softRing(ctx, 0, 0, r, w, col || th.main, a * .8);
    FX.ring(ctx, 0, 0, r, Math.max(w * .3, .9), th.core, a);
    ctx.restore();
  });
}
// soft smoke puff (normal blend)
function puff(ctx, x, y, r, col, a) {
  if (a <= .003 || r <= .5) return;
  const g = ctx.createRadialGradient(x, y - r * .15, r * .05, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(.5, rgba(col, a * .55)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
// lumpy dust cloud from 3 puffs
function dust(ctx, x, y, r, col, a, ph) {
  puff(ctx, x, y, r, col, a);
  puff(ctx, x + Math.cos(ph) * r * .55, y + Math.sin(ph) * r * .3, r * .7, col, a * .8);
  puff(ctx, x - Math.cos(ph + 1) * r * .5, y - r * .25, r * .62, col, a * .7);
}
// comic-style jagged burst
function mkBurst(rng, n, lo, hi) { return FX.particles(rng, n, r => ({ l: r.range(lo, hi), v: r.range(.36, .52), j: r.range(-.25, .25) })); }
function burstPath(ctx, x, y, r, sp, rot) {
  const n = sp.length; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const s = sp[i], a = rot + (i + s.j) / n * TAU, b = rot + (i + .5) / n * TAU;
    const px = x + Math.cos(a) * r * s.l, py = y + Math.sin(a) * r * s.l;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    ctx.lineTo(x + Math.cos(b) * r * s.v, y + Math.sin(b) * r * s.v);
  }
  ctx.closePath();
}
// comic burst (edge colour spikes, main inner layer, white core) with a growing centre hole for dissipation
function comicBurst(ctx, th, S, x, y, R, Ri, bo, bi, rot, rot2, hole, a) {
  if (R <= 1 || a <= .003) return;
  const fillB = (r, sp, ro, col, al, hr) => {
    ctx.save();
    if (hr > .5) { ctx.beginPath(); ctx.rect(x - S, y - S, S * 2, S * 2); ctx.moveTo(x + hr, y); ctx.arc(x, y, hr, 0, TAU, true); ctx.clip('evenodd'); }
    burstPath(ctx, x, y, r, sp, ro); ctx.fillStyle = rgba(col, al); ctx.fill(); ctx.restore();
  };
  add(ctx, () => {
    const solid = 1 - clamp(hole / R); // glow fades as the burst breaks up
    if (solid > 0) FX.blob(ctx, x, y, R * 1.02, th.glow, .5 * a * solid);
    ctx.save(); ctx.shadowColor = rgba(th.glow, a); ctx.shadowBlur = S * .04;
    fillB(R, bo, rot, th.edge, a, hole); ctx.restore();
    fillB(R * .84, bo, rot, th.main, .95 * a, hole * .84);
    fillB(R * .6, bo, rot + .12, th.core, .7 * a, hole * .6);
    if (Ri > 1 && hole < Ri) { fillB(Ri, bi, rot2, '#ffffff', a, hole * .6); FX.blob(ctx, x, y, Ri * .85, '#ffffff', a, .3); }
  });
}
// irregular rock / debris chunk
function chunk(ctx, x, y, sz, rot, sh, col, a) {
  if (a <= .003) return;
  ctx.fillStyle = rgba(col, a); ctx.beginPath();
  for (let i = 0; i < sh.length; i++) { const an = rot + i / sh.length * TAU; ctx.lineTo(x + Math.cos(an) * sz * sh[i], y + Math.sin(an) * sz * sh[i]); }
  ctx.closePath(); ctx.fill();
}
// sparks emitted along a slash curve as its head passes (head = outCubic over [ta, tb])
function cutSparks(list, f, sg, ta, tb, S, g) {
  return list.map(s => {
    const p = f(s.k), q = tan(f, s.k), ox = q.nx * sg, oy = q.ny * sg, dx = q.tx + ox * s.n, dy = q.ty + oy * s.n, dl = Math.hypot(dx, dy) || 1;
    return { x: p[0], y: p[1], vx: dx / dl * s.v * S, vy: dy / dl * s.v * S, t0: ta + (tb - ta) * (1 - Math.cbrt(1 - s.k)), life: s.life, len: s.len * S, w: s.w * S * .011, g: g == null ? S * .5 : g };
  });
}
const sparkDefs = (rng, n, lo, hi) => FX.particles(rng, n, r => ({ k: r.range(lo, hi), v: r.range(.6, 1.5), n: r.range(-.25, 1.1), life: r.range(.2, .4), w: r.range(.8, 1.4), len: r.range(.05, .1) }));
const radial = (rng, n, vlo, vhi, llo, lhi) => FX.particles(rng, n, r => ({ a: r() * TAU, v: r.range(vlo, vhi), life: r.range(llo, lhi), w: r.range(.6, 1.4), len: r.range(.04, .11), t0: r.range(0, .03) }));
const radialList = (defs, x, y, t0, S, g, sc) => defs.map(s => ({ x, y, vx: Math.cos(s.a) * s.v * S * (sc || 1), vy: Math.sin(s.a) * s.v * S * (sc || 1), t0: t0 + (s.t0 || 0), life: s.life, len: s.len * S * (sc || 1), w: s.w * S * .011 * Math.sqrt(sc || 1), g: g || 0 }));

/* ================= 1. 斬撃 slash ================= */
FX.effect({
  id: 'slash', name: '斬撃', cat: CAT, frames: 16, size: 256, fps: 24,
  themes: ['neutral', 'fire', 'ice', 'thunder', 'dark', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const mir = rng.sign(), rot = -.62 + rng.range(-.16, .16), sq = rng.range(.5, .58);
    const a0 = -PI * rng.range(1.1, 1.16), a1 = rng.range(.3, .42);
    const sd = sparkDefs(rng, 20, .2, .98);
    // size the swept arc so it spans ~82% of the canvas, and centre it
    const g0 = ell(0, 0, 1, sq, rot, a0, a1); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i <= 24; i++) { const p = g0(i / 24); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const R = S * .82 / Math.max(x1 - x0, y1 - y0), ox = cx - (x0 + x1) / 2 * R, oy = cy - (y0 + y1) / 2 * R + S * .02;
    const f = ell(ox, oy, R, R * sq, rot, a0, a1);
    const TA = -.05, TB = .27, headAt = tt => E.outCubic(seg(tt, TA, TB));
    const head = headAt(t), tail = .62 * E.inQuad(seg(t, .12, .85));
    const W = S * (.21 * E.outQuad(seg(t, TA, .1)) * (1 - E.inOutQuad(seg(t, .26, .8))) + .005);
    const hot = 1 - seg(t, .12, .4);
    const al = 1 - E.inQuad(seg(t, .45, .92));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(mir, 1); ctx.translate(-cx, -cy);
    // afterimage: thin speed arcs trailing inside the cut
    add(ctx, () => {
      for (let j = 1; j <= 3; j++) {
        const s = 1 - j * .09, fj = ell(ox, oy, R * s, R * sq * s, rot, a0 + j * .1, a1 - j * .05), hj = headAt(t - j * .025);
        const aj = al * (.75 - j * .17) * (1 - seg(t, .2, .6));
        blade(ctx, fj, tail + j * .05, hj, S * .02, th.main, aj, .6, .5, -1);
      }
    });
    lightBlade(ctx, o, f, tail, head, W, al, { sg: -1, peak: .64, ext: .1, hot, smear: 1 + .5 * hot, lineW: .012 });
    // glint riding the sword tip
    const hp = f(Math.min(head, 1)), ga = 1 - seg(t, .2, .36);
    glint(ctx, hp[0], hp[1], S * .15 * (.6 + .4 * ga), th, ga, .3);
    sparks(ctx, o, cutSparks(sd, f, -1, TA, TB, S), t, th.main, th.accent);
    ctx.restore();
  }
});

/* ================= 2. 十字斬り slash_x ================= */
FX.effect({
  id: 'slash_x', name: '十字斬り', cat: CAT, frames: 20, size: 256, fps: 24,
  themes: ['neutral', 'fire', 'ice', 'thunder', 'dark', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const rot = rng.range(-.16, .16), mir = rng.sign();
    const sd = [sparkDefs(rng, 9, .1, .95), sparkDefs(rng, 9, .1, .95)];
    const bs = radial(rng, 20, .7, 1.5, .2, .42);
    const D = S * .36, B = S * .12, TC = .2;
    const defs = [{ f: bow(-D, -D * 1.05, D, D * 1.05, B), ts: 0 }, { f: bow(D, -D * 1.05, -D, D * 1.05, B), ts: .15 }];
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(mir, 1);
    const lo = { S, cx: 0, cy: 0, th };
    defs.forEach((d, i) => {
      const ta = d.ts - .03, tb = d.ts + .14;
      const hd = E.outCubic(seg(t, ta, tb)), tl = .45 * E.inQuad(seg(t, d.ts + .14, .92));
      const W = S * (.18 * E.outQuad(seg(t, ta, d.ts + .06)) * (1 - E.inOutQuad(seg(t, .36, .9))) + .005);
      const al = 1 - E.inQuad(seg(t, .55, .96)), hot = 1 - seg(t, d.ts + .08, d.ts + .3);
      if (t > ta) {
        lightBlade(ctx, o, d.f, tl, hd, W, al, { sg: 1, peak: .6, ext: .1, hot, smear: 1 + .5 * hot, lineW: .011 });
        const hp = d.f(hd), ga = 1 - seg(t, d.ts + .1, d.ts + .2);
        glint(ctx, hp[0], hp[1], S * .12, th, ga, .4);
      }
      sparks(ctx, lo, cutSparks(sd[i], d.f, 1, ta, tb, S), t, th.main, th.accent);
    });
    // flash at the crossing: big for 2-3 frames, then a shrinking glint
    const sc = E.outBack(seg(t, TC - .03, TC + .06)), fd = 1 - E.inQuad(seg(t, TC + .02, TC + .3));
    if (t >= TC - .03 && fd > 0) {
      const fl = 1 - E.outQuad(seg(t, TC, TC + .14));
      add(ctx, () => { FX.blob(ctx, 0, 0, S * .42 * sc, th.glow, .5 * fl); FX.blob(ctx, 0, 0, S * .2 * sc, '#ffffff', .95 * fl, .2); });
      glint(ctx, 0, 0, S * .42 * sc * (1 - .75 * E.outQuad(seg(t, TC + .02, TC + .3))), th, fd, 0);
      glint(ctx, 0, 0, S * .2 * sc * (1 - .7 * seg(t, TC, TC + .25)), th, fd, PI / 4);
    }
    const k = seg(t, TC, TC + .4);
    if (k > 0 && k < 1) shockRing(ctx, 0, 0, S * (.06 + .34 * E.outCubic(k)), S * .03 * (1 - k) + .5, th, (1 - k) * (1 - k));
    sparks(ctx, lo, radialList(bs, 0, 0, TC, S, S * .3), t, th.main, th.accent);
    ctx.restore();
  }
});

/* ================= 3. 乱れ斬り flurry ================= */
FX.effect({
  id: 'flurry', name: '乱れ斬り', cat: CAT, frames: 24, size: 256, fps: 24,
  themes: ['neutral', 'wind', 'fire', 'ice', 'thunder', 'dark'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const n = rng.int(7, 9), a00 = rng() * PI;
    const cuts = FX.particles(rng, n, (r, i) => {
      const a = a00 + i * 2.4 + r.range(-.25, .25), L = S * r.range(.36, .41), ox = S * r.range(-.04, .04), oy = S * r.range(-.04, .04);
      const c = Math.cos(a), s = Math.sin(a), b = S * r.range(.04, .07) * r.sign();
      return { f: bow(cx + ox - c * L, cy + oy - s * L, cx + ox + c * L, cy + oy + s * L, b), sg: b > 0 ? 1 : -1, ts: i / n * .46 + r.range(0, .02) - .035, w: S * r.range(.075, .095), sd: sparkDefs(r, 3, .3, .8) };
    });
    const ba = rng.range(.5, .85) * rng.sign(), bc = Math.cos(ba), bsn = Math.sin(ba), BL = S * .42;
    const big = bow(cx - bc * BL, cy - bsn * BL, cx + bc * BL, cy + bsn * BL, S * .11);
    const bsd = sparkDefs(rng, 10, .1, .95), bs = radial(rng, 22, .7, 1.5, .2, .4), TB = .55, TF = .62;
    // thin cuts
    for (const c of cuts) {
      const ta = c.ts, tb = c.ts + .065;
      if (t < ta) continue;
      const hd = E.outCubic(seg(t, ta, tb)), tl = .85 * E.inQuad(seg(t, ta + .045, ta + .22));
      const W = c.w * (1 - .65 * seg(t, ta + .06, ta + .2)), al = 1 - seg(t, ta + .1, ta + .22);
      // lingering hairline of every cut
      const ha = .4 * seg(t, ta + .05, ta + .12) * (1 - seg(t, .6, .8));
      if (ha > 0) add(ctx, () => blade(ctx, c.f, .06, .94, S * .008, th.main, ha, .5, .5, 1));
      lightBlade(ctx, o, c.f, tl, hd, W, al, { sg: c.sg, ext: .12, hot: 1 - seg(t, ta + .04, ta + .14), fade: .35, lineW: .009 });
      sparks(ctx, o, cutSparks(c.sd, c.f, c.sg, ta, tb, S), t, th.main, th.accent);
    }
    // finishing big slash
    if (t >= TB - .02) {
      const hd = E.outCubic(seg(t, TB - .02, TB + .09)), tl = .5 * E.inQuad(seg(t, TB + .08, .96));
      const W = S * (.2 * E.outQuad(seg(t, TB - .02, TB + .05)) * (1 - E.inOutQuad(seg(t, .7, .96))) + .004), al = 1 - E.inQuad(seg(t, .78, .98));
      const hot = 1 - seg(t, TB + .05, TB + .3);
      lightBlade(ctx, o, big, tl, hd, W, al, { sg: 1, peak: .62, ext: .1, hot, smear: 1 + .5 * hot, lineW: .011 });
      const hp = big(hd); glint(ctx, hp[0], hp[1], S * .12, th, 1 - seg(t, TB + .06, TB + .14), .3);
      sparks(ctx, o, cutSparks(bsd, big, 1, TB - .02, TB + .09, S), t, th.main, th.accent);
    }
    // burst
    if (t >= TF - .02) {
      const sc = E.outBack(seg(t, TF - .02, TF + .05)), fd = 1 - E.inQuad(seg(t, TF + .02, TF + .3)), fl = 1 - E.outQuad(seg(t, TF, TF + .13)), k = seg(t, TF, TF + .38);
      add(ctx, () => { FX.blob(ctx, cx, cy, S * .44 * sc, th.glow, .5 * fl); FX.blob(ctx, cx, cy, S * .2 * sc, '#ffffff', .95 * fl, .2); });
      glint(ctx, cx, cy, S * .4 * sc * (1 - .7 * E.outQuad(seg(t, TF + .02, TF + .3))), th, fd, ba);
      glint(ctx, cx, cy, S * .2 * sc * (1 - .6 * k), th, fd, ba + PI / 4);
      if (k < 1) shockRing(ctx, cx, cy, S * (.06 + .37 * E.outCubic(k)), S * .035 * (1 - k) + .5, th, (1 - k) * (1 - k));
    }
    sparks(ctx, o, radialList(bs, cx, cy, TF, S, S * .3), t, th.main, th.accent);
  }
});

/* ================= 4. 居合 iai ================= */
FX.effect({
  id: 'iai', name: '居合', cat: CAT, frames: 24, size: 256, fps: 24,
  themes: ['neutral', 'blood', 'dark', 'ice', 'thunder', 'holy'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const ang = rng.range(-.16, .16), mir = rng.sign(), L = S * .45, T = .42;
    const spk = FX.particles(rng, 28, r => ({ u: r.range(-.9, .9), vx: r.range(-.2, 1.3), vy: r.sign() * r.range(.15, .9), v: r.range(.6, 1.3), d: r.range(0, .05), life: r.range(.2, .42), w: r.range(.8, 1.4), len: r.range(.05, .1) }));
    const motes = FX.particles(rng, 7, r => ({ u: r.range(-.85, .85), off: r.range(-.03, .03), ph: r() * TAU, s: r.range(.5, 1) }));
    const lines = FX.particles(rng, 9, r => ({ off: r.range(-.15, .15), len: r.range(.15, .38), v: r.range(.3, .8), x: r.range(-.42, .02), w: r.range(.5, 1.4) }));
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.scale(mir, 1);
    const lo = { S, cx: 0, cy: 0, th };
    const f = k => [lerp(-L, L, k), 0];
    // --- phase 1: razor line + stillness
    const a1 = 1 - seg(t, T, T + .06);
    if (a1 > 0) {
      const w = S * (.022 + .035 * (1 - seg(t, 0, .07))) * (1 + .35 * seg(t, .15, T));
      add(ctx, () => { ctx.save(); ctx.scale(1, .14); FX.blob(ctx, 0, 0, L * 1.02, th.glow, (.6 * (1 - seg(t, 0, .12)) + .2 + .25 * seg(t, .15, T)) * a1); ctx.restore(); });
      lightBlade(ctx, o, f, 0, 1, w, a1, { sym: true, peak: .5, smear: .9, fade: 0 });
      const ga = 1 - seg(t, 0, .22); glint(ctx, L * .78, 0, S * .1 * (.5 + .5 * ga), th, ga, 0);
      add(ctx, () => { for (const m of motes) { const a = .7 * m.s * (.55 + .45 * Math.sin(m.ph + t * 14)) * seg(t, .04, .14) * a1; FX.star(ctx, m.u * L, m.off * S, S * .022 * m.s, '#ffffff', a, 4, .2, 0); } });
    }
    // --- phase 2: the delayed cut flares and splits
    if (t >= T - .01) {
      const fl = E.outExpo(seg(t, T - .01, T + .05)), sh = 1 - E.inQuad(seg(t, T + .04, T + .3));
      const f2 = k => [lerp(-L * 1.03, L * 1.03, k), 0];
      // flash band
      add(ctx, () => { ctx.save(); ctx.scale(1, .24); FX.blob(ctx, 0, 0, S * .5, '#ffffff', .9 * (1 - E.outQuad(seg(t, T, T + .2)))); FX.blob(ctx, 0, 0, S * .5, th.glow, .6 * (1 - seg(t, T, T + .35))); ctx.restore(); });
      // lens flare of the cut
      lightBlade(ctx, o, f2, 0, 1, S * .2 * fl * sh + .5, 1 - seg(t, T + .15, T + .32), { sym: true, peak: .5, fade: 0 });
      // the two lips of the cut: open apart and slide against each other
      const ko = E.outCubic(seg(t, T + .02, T + .5)), d = S * .085 * ko, sl = S * .035 * ko, ea = 1 - E.inQuad(seg(t, T + .2, T + .58)), ew = S * .075 * (1 - .5 * seg(t, T + .05, T + .55));
      if (ea > 0) {
        add(ctx, () => { ctx.save(); ctx.scale(1, Math.max(.02, d * 1.3 / L)); FX.blob(ctx, 0, 0, L, th.main, .28 * ea); ctx.restore(); });
        for (const s of [-1, 1]) {
          const fe = k => [lerp(-L * .93, L * .93, k) - s * sl, s * d * Math.sin(PI * k)];
          lightBlade(ctx, o, fe, 0, 1, ew, ea, { sg: -s, peak: .5, ext: .12, fade: 0, smear: .7, lineW: .011 });
        }
      }
      // vertical glint at the centre
      const gp = FX.pulse(t, T - .01, T + .24); glint(ctx, 0, 0, S * .36 * gp, th, gp, 0);
      // speed lines along the cut
      add(ctx, () => { for (const s of lines) { const k = seg(t, T, T + .4); if (k <= 0 || k >= 1) continue; const x = (s.x + s.v * k * .5) * S, len = s.len * S * (1 - k); if (x + len > S * .46) continue; streak(ctx, x, s.off * S, 0, len, S * .006 * s.w, th.main, .75 * (1 - k)); } });
    }
    sparks(ctx, lo, spk.map(s => ({ x: s.u * L, y: 0, vx: s.vx * s.v * S, vy: s.vy * s.v * S, t0: T + s.d, life: s.life, len: s.len * S, w: s.w * S * .011, g: S * .3 })), t, th.main, th.accent);
    ctx.restore();
  }
});

/* ================= 5. 突き thrust ================= */
FX.effect({
  id: 'thrust', name: '突き', cat: CAT, frames: 16, size: 256, fps: 24,
  themes: ['neutral', 'holy', 'ice', 'thunder', 'fire', 'wind'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const side = rng.sign(), ang = rng.range(-.26, .26);
    const st = FX.particles(rng, 24, r => ({ a: r.range(-1, 1), d: r.range(.02, .14), len: r.range(.12, .3), w: r.range(.5, 1.3), v: r.range(.4, 1.1), t0: r.range(-.05, .16) }));
    const spk = FX.particles(rng, 18, r => ({ a: r.gauss() * 1.1, v: r.range(.7, 1.6), life: r.range(.18, .38), w: r.range(.7, 1.3), len: r.range(.05, .11) }));
    const ndl = FX.particles(rng, 7, r => ({ a: r.gauss() * 1.5, l: r.range(.12, .24), w: r.range(.012, .022) }));
    const srot = rng.range(-.12, .12);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(side, 1); ctx.rotate(ang);
    const lo = { S, cx: 0, cy: 0, th };
    const TH = .12, p = E.outQuart(seg(t, -.02, .14)), back = S * .05 * E.inOutQuad(seg(t, .35, .8));
    const tip = lerp(-.3, .07, p) * S - back, tail = Math.max(-.46 * S, tip - S * .72);
    const al = 1 - E.inQuad(seg(t, .32, .72)), W = S * .11 * (1 - .55 * seg(t, .3, .72));
    // cone of displaced air behind the tip
    const cA = (1 - seg(t, .2, .6)) * seg(t, -.05, .08);
    if (cA > 0) { const c0 = Math.max(-S * .46, tip - S * .5), fc = k => [lerp(c0, tip, k), 0]; add(ctx, () => gradBlade(ctx, fc, 0, 1, S * .4, .3, .5, 1, [[0, th.glow, 0], [.3, th.glow, .22], [.5, th.main, .4], [.7, th.glow, .22], [1, th.glow, 0]], cA, u => seg(u, 0, .6))); }
    // speed-streak cone converging on the tip
    add(ctx, () => {
      for (const s of st) {
        const age = t - s.t0; if (age < 0) continue; const k = age / .34; if (k >= 1) continue;
        const a = PI + s.a * .42, d = (s.d + s.v * age) * S, len = s.len * S * (.6 + .4 * k);
        const cf = Math.cos(a), b = tip * cf, R = S * .44, fmax = -b + Math.sqrt(Math.max(0, b * b - tip * tip + R * R)), far = Math.min(d + len, fmax);
        if (far - d < 3) continue;
        const x0 = tip + cf * far, y0 = Math.sin(a) * far, aa = Math.sin(PI * k) * al;
        streak(ctx, x0, y0, a + PI, far - d, S * .011 * s.w, th.main, .7 * aa);
        streak(ctx, x0, y0, a + PI, far - d, S * .004 * s.w, '#ffffff', aa);
      }
    });
    // mach rings shed by the tip
    for (let j = 0; j < 2; j++) {
      const tj = TH - .04 + j * .08, k = seg(t, tj, tj + .38); if (k <= 0 || k >= 1) continue;
      shockRing(ctx, tip - S * (.04 + .2 * E.outQuad(k)), 0, S * (.04 + .15 * E.outCubic(k)), S * .025 * (1 - k) + .5, th, Math.pow(1 - k, 1.5) * .85, .32, 1);
    }
    // the lance of light + spearhead
    const f = k => [lerp(tail, tip, k), 0];
    lightBlade(ctx, o, f, 0, 1, W, al, { sym: true, peak: .72, fade: .22, rimA: .35, tip: .55 });
    add(ctx, () => {
      ctx.save(); ctx.shadowColor = rgba(th.glow, al); ctx.shadowBlur = S * .05;
      FX.shard(ctx, tip - S * .08, 0, 0, S * .2, S * .1 * (W / (S * .11)), th.main, .9 * al); ctx.restore();
      FX.shard(ctx, tip - S * .07, 0, 0, S * .16, S * .04 * (W / (S * .11)), '#ffffff', al);
    });
    // star-shaped impact at the tip
    const tx = S * .07 - back, sc = E.outBack(seg(t, TH - .04, TH + .06)), sf = 1 - E.inQuad(seg(t, TH + .06, .55)), ss = sc * (1 - .5 * seg(t, TH + .06, .55));
    if (t >= TH - .04 && sc > .01 && sf > 0) {
      const fl = 1 - E.outQuad(seg(t, TH, TH + .16));
      add(ctx, () => {
        FX.blob(ctx, tx, 0, S * .34 * sc, th.glow, .55 * sf);
        FX.blob(ctx, tx, 0, S * .18 * sc, '#ffffff', .95 * fl, .25);
        // forward needle burst
        const nk = E.outCubic(seg(t, TH - .02, TH + .2)), na = 1 - seg(t, TH + .04, TH + .22);
        if (na > 0) for (const n of ndl) { const r0 = S * (.04 + .1 * nk), m = r0 + S * n.l * .5; FX.shard(ctx, tx + Math.cos(n.a) * m, Math.sin(n.a) * m, n.a, S * n.l, S * n.w * 1.4, th.main, .9 * na); FX.shard(ctx, tx + Math.cos(n.a) * m, Math.sin(n.a) * m, n.a, S * n.l * .8, S * n.w * .55, '#ffffff', na); }
        ctx.save(); ctx.shadowColor = rgba(th.glow, sf); ctx.shadowBlur = S * .04;
        FX.star(ctx, tx, 0, S * .27 * ss, th.main, .85 * sf, 8, .08, srot + PI / 8); ctx.restore();
        FX.star(ctx, tx, 0, S * .17 * ss, th.core, .9 * sf, 8, .06, srot + PI / 8);
      });
      glint(ctx, tx, 0, S * .38 * ss, th, sf, srot);
    }
    sparks(ctx, lo, spk.map(s => ({ x: S * .07, y: 0, vx: Math.cos(s.a) * s.v * S, vy: Math.sin(s.a) * s.v * S, t0: TH - .01, life: s.life, len: s.len * S, w: s.w * S * .011, g: 0 })), t, th.main, th.accent);
    ctx.restore();
  }
});

/* ================= 6. 打撃 impact ================= */
FX.effect({
  id: 'impact', name: '打撃', cat: CAT, frames: 16, size: 256, fps: 24,
  themes: ['neutral', 'fire', 'thunder', 'earth', 'ice', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const bo = mkBurst(rng, 13, .72, 1.12), bi = mkBurst(rng, 11, .65, 1.1), rot = rng() * TAU, rot2 = rng() * TAU;
    const spk = FX.particles(rng, 24, r => ({ a: r() * TAU, v: r.range(.8, 1.7), life: r.range(.25, .5), w: r.range(.8, 1.5), len: r.range(.07, .14), t0: r.range(0, .04) }));
    const deb = FX.particles(rng, 9, r => ({ a: r() * TAU, v: r.range(.45, .95), rot: r() * TAU, vr: r.range(-14, 14), sz: r.range(.013, .024), life: r.range(.45, .75), sh: [r.range(.6, 1), r.range(.5, 1), r.range(.6, 1), r.range(.5, 1), r.range(.6, 1)] }));
    const a0 = rng() * TAU, du = FX.particles(rng, 7, (r, i) => ({ a: a0 + i / 7 * TAU + r.range(-.3, .3), d: r.range(.14, .2), s: r.range(.06, .085), t0: r.range(.05, .12), ph: r() * TAU }));
    const rays = FX.particles(rng, 12, r => ({ a: r() * TAU, w: r.range(.012, .03), l: r.range(.75, 1) }));
    const dustC = FX.mix(th.main, '#a39d97', .35), debC = FX.mix(th.edge, '#c9c1b8', .25);
    // dust puffs (behind; subtle and short-lived)
    for (const d of du) {
      const k = clamp((t - d.t0) / .55); if (k <= 0 || k >= 1) continue;
      const rr = S * d.s * (.7 + 1 * E.outCubic(k)), dd = S * (d.d + .14 * E.outCubic(k));
      dust(ctx, cx + Math.cos(d.a) * dd, cy + Math.sin(d.a) * dd * .8 - S * .03 * k, rr, dustC, .12 * Math.pow(1 - k, 1.5) * seg(k, 0, .15), d.ph);
    }
    // debris
    for (const d of deb) {
      const k = t / d.life; if (k >= 1) continue;
      const f = (1 - Math.exp(-3 * t)) / 3, dd = S * (.05 + d.v * f * 1.4), x = cx + Math.cos(d.a) * dd, y = cy + Math.sin(d.a) * dd + S * .9 * t * t;
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > S * .46) continue;
      chunk(ctx, x, y, S * d.sz, d.rot + d.vr * t, d.sh, debC, (1 - k * k) * seg(t, 0, .04));
      add(ctx, () => FX.circle(ctx, x - S * d.sz * .25, y - S * d.sz * .25, S * d.sz * .35, th.main, .7 * (1 - k)));
    }
    // shockwave ring
    const rk = seg(t, .16, .86);
    if (rk > 0 && rk < 1) shockRing(ctx, cx, cy, S * (.2 + .25 * E.outCubic(rk)), S * .06 * (1 - rk) + .6, th, 1 - E.inQuad(rk));
    // radial action lines
    const la = 1 - seg(t, .14, .4), lr = E.outExpo(seg(t, -.02, .12));
    if (la > 0) add(ctx, () => { for (const r of rays) { const r0 = S * (.2 + .12 * seg(t, .1, .4)), r1 = S * .46 * r.l * lr; if (r1 - r0 < 2) continue; const m = (r0 + r1) / 2; FX.shard(ctx, cx + Math.cos(r.a) * m, cy + Math.sin(r.a) * m, r.a, r1 - r0, S * r.w * 1.2, th.core, .85 * la); } });
    // comic burst: pops out big, holds for ~4 frames, then a hole opens from the centre and eats it into spikes
    const sc = E.outBack(seg(t, -.03, .1)), R1 = S * .37 * sc * (1 + .1 * seg(t, .12, .55));
    comicBurst(ctx, th, S, cx, cy, R1, S * .24 * sc * (1 - seg(t, .18, .42)), bo, bi, rot, rot2, R1 * .97 * E.outQuad(seg(t, .27, .6)), 1 - seg(t, .48, .64));
    // white flash
    const fa = Math.pow(1 - seg(t, 0, .14), 1.6);
    add(ctx, () => FX.blob(ctx, cx, cy, S * .45, '#ffffff', .7 * fa));
    sparks(ctx, o, radialList(spk, cx, cy, 0, S, S * .7).map(s => (s.x += s.vx * .06, s.y += s.vy * .06, s)), t, th.main, th.accent, 3.2);
  }
});

/* ================= 7. 爪 claw ================= */
FX.effect({
  id: 'claw', name: '爪', cat: CAT, frames: 16, size: 256, fps: 24,
  themes: ['blood', 'neutral', 'dark', 'poison', 'fire', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th, seed } = o;
    const mir = rng.sign(), dirA = rng.range(.78, .98), cs = Math.cos(dirA), sn = Math.sin(dirA);
    const rk = [-1, 0, 1].map((i, j) => ({ i, L: S * (i ? rng.range(.31, .35) : .39), sh: S * (i * .045 + rng.range(-.02, .02)), ts: j * .045, ns: rng() * 50, fo: rng.sign() }));
    const drops = FX.particles(rng, 18, r => ({ j: r.int(0, 2), k: r.range(.2, .85), v: r.range(.2, .6), n: r.range(-1, 1), life: r.range(.4, .7), sz: r.range(.6, 1.3) }));
    const W = S * .1, gap = S * .13, B = S * .06;
    const P = (x, y) => [cx + mir * (x * cs - y * sn), cy + x * sn + y * cs];
    const liquid = o.theme === 'blood' || o.theme === 'poison' || o.theme === 'water';
    const curves = rk.map(r => { const a = P(-r.L + r.sh, r.i * gap), b = P(r.L + r.sh, r.i * gap); return bow(a[0], a[1], b[0], b[1], B); });
    const fibers = rk.map(r => { const a = P(-r.L * .8 + r.sh + S * .03, r.i * gap + r.fo * W * .42), b = P(r.L * .85 + r.sh, r.i * gap + r.fo * W * .42); return bow(a[0], a[1], b[0], b[1], B * .9); });
    const plist = [];
    // flash where the claws bite
    const fp = FX.pulse(t, .02, .26);
    if (fp > 0) add(ctx, () => { FX.blob(ctx, cx, cy, S * .34, th.glow, .3 * fp); FX.blob(ctx, cx, cy, S * .12, '#ffffff', .5 * fp); });
    // rakes
    rk.forEach((r, j) => {
      const f = curves[j], ta = r.ts - .03, tb = r.ts + .15;
      const hd = E.outCubic(seg(t, ta, tb)), tl = .6 * E.inQuad(seg(t, r.ts + .12, .9));
      const Wr = W * E.outQuad(seg(t, ta, r.ts + .06)) * (1 - E.inOutQuad(seg(t, .3, .86))) + S * .003, al = 1 - E.inQuad(seg(t, .5, .95));
      const jag = k => clamp(.5 + .75 * FX.noise2(k * 8 + r.ns, 1.3, seed) + .45 * (FX.noise2(k * 26 + r.ns, 7.7, seed) - .5), .15, 1.4);
      const jag2 = k => clamp(.3 + 1.1 * FX.noise2(k * 11 + r.ns, 4.1, seed) - .4 * FX.noise2(k * 30, 9.3, seed), 0, 1.2);
      if (t > ta) {
        blade(ctx, f, tl, hd, Wr * 1.6, th.dark, .65 * al, .55, .5, 1, jag, .9, 56);
        lightBlade(ctx, o, f, tl, hd, Wr, al, { sym: true, peak: .55, smear: .7, jag, n: 56, fade: .2, rimA: .35 });
        lightBlade(ctx, o, fibers[j], tl, hd, Wr * .4, al * .8, { sym: true, peak: .5, smear: .4, jag: jag2, n: 40, fade: .3, rim: false });
        const hp = f(hd); glint(ctx, hp[0], hp[1], S * .08, th, 1 - seg(t, r.ts + .1, r.ts + .2), .2);
      }
      drops.filter(d => d.j === j).forEach(d => {
        const p = f(d.k), q = tan(f, d.k);
        plist.push({ x: p[0], y: p[1], vx: (q.tx * .8 + q.nx * d.n) * d.v * S, vy: (q.ty * .8 + q.ny * d.n) * d.v * S, t0: ta + (tb - ta) * (1 - Math.cbrt(1 - d.k)), life: d.life, sz: d.sz });
      });
    });
    // droplets (liquid themes) or energy sparks
    if (liquid) {
      for (const d of plist) {
        const age = t - d.t0; if (age < 0 || age >= d.life) continue;
        const k = age / d.life, e = Math.exp(-3 * age), ff = (1 - e) / 3, g = S * 1.6;
        const x = d.x + d.vx * ff, y = d.y + d.vy * ff + g * age * age, vx = d.vx * e, vy = d.vy * e + 2 * g * age, an = Math.atan2(vy, vx);
        const r = S * .011 * d.sz * (1 - .4 * k), len = r * 2 + Math.hypot(vx, vy) * .025, a = 1 - k * k;
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > S * .46) continue;
        streak(ctx, x - Math.cos(an) * len, y - Math.sin(an) * len, an, len, r * 2, th.edge, a);
        add(ctx, () => FX.circle(ctx, x - r * .2, y - r * .2, r * .45, th.main, a * .8));
      }
    } else {
      sparks(ctx, o, plist.map(d => ({ x: d.x, y: d.y, vx: d.vx * 1.6, vy: d.vy * 1.6, t0: d.t0, life: d.life * .6, len: S * .05, w: S * .01 * d.sz, g: S * .4 })), t, th.main, th.accent);
    }
  }
});

/* ================= 8. 衝撃波 shockwave ================= */
FX.effect({
  id: 'shockwave', name: '衝撃波', cat: CAT, frames: 20, size: 256, fps: 24,
  themes: ['earth', 'neutral', 'fire', 'ice', 'thunder', 'dark'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const gx = cx, gy = cy + S * .12, sy = .36, RM = S * .43, DUR = .62;
    const chips = FX.particles(rng, 18, r => ({ a: r() * TAU, f: r.range(.15, .8), vy: r.range(1, 1.7), vo: r.range(.15, .5), vr: r.range(-15, 15), rot: r() * TAU, sz: r.range(.014, .026), sh: [r.range(.8, 1.3), r.range(.35, .7), r.range(.7, 1.1), r.range(.3, .6)], lt: r() }));
    const du = FX.particles(rng, 18, r => ({ a: r() * TAU, f: r.range(.3, .85), s: r.range(.055, .085), rise: r.range(.04, .1), life: r.range(.38, .58), ph: r() * TAU }));
    const cur = FX.particles(rng, 70, r => ({ a: r() * TAU, h: r.range(.35, 1), w: r.range(.6, 1.4) }));
    const crown = FX.particles(rng, 9, r => ({ a: -PI / 2 + r.gauss() * 1.1, l: r.range(.12, .26), w: r.range(.025, .045), v: r.range(.6, 1) }));
    const tAt = fr => DUR * (1 - Math.cbrt(1 - fr));
    const dustC = FX.mix(th.main, '#988f86', .6), chipC = FX.mix(th.edge, '#8a8178', .5);
    const k0 = seg(t, 0, DUR), r0 = RM * E.outCubic(k0), H = S * (.19 * Math.pow(1 - k0, .8) + .03);
    // ground glow + centre flash
    add(ctx, () => {
      ctx.save(); ctx.translate(gx, gy); ctx.scale(1, sy);
      FX.blob(ctx, 0, 0, Math.max(1, r0 * 1.05), th.glow, .4 * (1 - k0));
      FX.blob(ctx, 0, 0, S * .18, th.edge, .55 * (1 - seg(t, .1, .7)));
      FX.blob(ctx, 0, 0, S * .38, '#ffffff', .95 * Math.pow(1 - seg(t, 0, .2), 1.5));
      ctx.restore();
    });
    // crown of light splashing up from the impact point
    const ck = seg(t, -.02, .3);
    if (ck < 1) add(ctx, () => { for (const c of crown) { const len = S * c.l * E.outCubic(ck) * c.v, x1 = gx + Math.cos(c.a) * len * .25, y1 = gy + Math.sin(c.a) * len * .25; FX.shard(ctx, x1 + Math.cos(c.a) * len * .5, y1 + Math.sin(c.a) * len * .5, c.a, len, S * c.w * (1 - ck), th.main, .9 * (1 - ck)); FX.shard(ctx, x1 + Math.cos(c.a) * len * .5, y1 + Math.sin(c.a) * len * .5, c.a, len * .8, S * c.w * .4 * (1 - ck), '#ffffff', 1 - ck); } });
    // follower ring
    const k1 = seg(t, .1, .1 + DUR);
    if (k1 > 0 && k1 < 1) shockRing(ctx, gx, gy, RM * .78 * E.outCubic(k1), S * .018 * (1 - k1) + .5, th, .6 * (1 - E.inQuad(k1)), 1, sy);
    // main wave: bright base ring + a short wall of light rising off it
    const wa = 1 - E.inQuad(seg(t, .25, .92));
    if (wa > 0 && r0 > 1) {
      const w = S * (.075 - .04 * k0);
      add(ctx, () => { for (let m = 1; m <= 8; m++) { ctx.save(); ctx.translate(gx, gy - H * m / 8); ctx.scale(1, sy); FX.softRing(ctx, 0, 0, r0, w * .7, m < 4 ? th.main : th.glow, wa * .42 * Math.pow(1 - m / 9, 1.3)); ctx.restore(); } });
      shockRing(ctx, gx, gy, r0, w, th, wa, 1, sy);
      add(ctx, () => { ctx.save(); ctx.translate(gx, gy); ctx.scale(1, sy); FX.ring(ctx, 0, 0, r0, Math.max(1, S * .012 * (1 - k0)), '#ffffff', wa); ctx.restore(); });
      // curtain streaks (front half brighter: it is nearer the viewer)
      add(ctx, () => { for (const c of cur) { const s = Math.sin(c.a), front = s > 0 ? 1 : .45, h = H * 1.2 * c.h * (.55 + .45 * front); const x = gx + Math.cos(c.a) * r0, y = gy + s * r0 * sy; streak(ctx, x, y - h, PI / 2, h, S * .013 * c.w, th.main, .9 * wa * front); streak(ctx, x, y - h * .6, PI / 2, h * .6, S * .005 * c.w, '#ffffff', .9 * wa * front); } });
    }
    // dust kicked up behind the front
    for (const d of du) {
      const age = t - tAt(d.f); if (age < 0 || age >= d.life) continue; const k = age / d.life;
      const x = gx + Math.cos(d.a) * RM * d.f, y = gy + Math.sin(d.a) * RM * d.f * sy - S * d.rise * E.outQuad(k);
      dust(ctx, x, y, S * d.s * (.45 + .8 * E.outCubic(k)), dustC, .36 * Math.pow(1 - k, 1.3) * seg(k, 0, .12), d.ph);
    }
    // rock chips thrown up
    for (const c of chips) {
      const age = t - tAt(c.f); if (age < 0) continue; const land = c.vy / 4.5; if (age >= land) continue;
      const ux = Math.cos(c.a), uy = Math.sin(c.a) * sy, rr = RM * c.f;
      const x = gx + ux * (rr + c.vo * S * age), y = gy + uy * (rr + c.vo * S * age) - c.vy * S * age + 4.5 * S * age * age;
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) > S * .46) continue;
      const a = 1 - seg(age, land * .75, land), rr2 = c.rot + c.vr * age;
      chunk(ctx, x, y, S * c.sz, rr2, c.sh, chipC, a);
      add(ctx, () => FX.shard(ctx, x - S * c.sz * .2, y - S * c.sz * .25, rr2, S * c.sz * 1.1, S * c.sz * .45, th.main, .55 * a * (.4 + .6 * c.lt)));
    }
  }
});

/* ================= 9. 射撃 gunshot ================= */
FX.effect({
  id: 'gunshot', name: '射撃', cat: CAT, frames: 20, size: 256, fps: 24,
  themes: ['fire', 'neutral', 'thunder', 'ice', 'holy'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const n = rng.int(4, 6), dir = rng.range(-.45, .35) + (rng.chance(.5) ? 0 : PI), dvx = Math.cos(dir), dvy = Math.sin(dir);
    const hits = [];
    for (let i = 0; i < n; i++) {
      let x = cx, y = cy;
      for (let tr = 0; tr < 14; tr++) { const a = rng() * TAU, d = Math.sqrt(rng()) * S * .23; x = cx + Math.cos(a) * d; y = cy + Math.sin(a) * d; if (!hits.some(h => Math.hypot(h.x - x, h.y - y) < S * .14)) break; }
      hits.push({ x, y, ts: .03 + i * (.56 / n) + rng.range(-.012, .012), rot: rng() * TAU, sz: rng.range(.85, 1.15), b: mkBurst(rng, 7, .7, 1.2),
        sp: FX.particles(rng, 11, r => ({ a: dir + PI + r.gauss() * 1.3, v: r.range(.7, 1.7), life: r.range(.12, .28), w: r.range(.7, 1.3), len: r.range(.05, .1) })),
        sm: FX.particles(rng, 3, r => ({ dx: r.range(-.025, .025), dy: r.range(-.02, .02), s: r.range(.04, .065), rise: r.range(.05, .1), life: r.range(.32, .48), dl: r.range(.02, .06), ph: r() * TAU })) });
    }
    const gf = 1 - seg(t, .86, 1), smokeC = FX.mix(th.main, '#b5afa8', .8);
    // scorch + smoke (normal blend)
    for (const h of hits) {
      const age = t - h.ts; if (age < 0) continue;
      FX.blob(ctx, h.x, h.y, S * .03 * h.sz, th.dark, .5 * (1 - seg(age, .1, .4)) * gf, .3);
      for (const s of h.sm) { const k = (age - s.dl) / s.life; if (k <= 0 || k >= 1) continue; dust(ctx, h.x + s.dx * S - dvx * S * .04 * k, h.y + s.dy * S - S * s.rise * E.outQuad(k), S * s.s * (.5 + .9 * E.outCubic(k)), smokeC, .3 * Math.pow(1 - k, 1.3) * seg(k, 0, .15) * gf, s.ph); }
    }
    // light
    for (const h of hits) {
      const age = t - h.ts;
      if (age >= -.055 && age < .01) { // tracer
        const k = clamp((age + .055) / .055), hx = h.x - dvx * S * .1 * (1 - k), hy = h.y - dvy * S * .1 * (1 - k), len = S * .2;
        add(ctx, () => { streak(ctx, hx - dvx * len, hy - dvy * len, dir, len, S * .022, th.main, .55); streak(ctx, hx - dvx * len * .75, hy - dvy * len * .75, dir, len * .75, S * .008, '#ffffff', .95); });
      }
      if (age < 0) continue;
      const k = seg(age, 0, .15);
      add(ctx, () => FX.blob(ctx, h.x, h.y, S * .06 * h.sz, th.edge, .9 * (1 - seg(age, .04, .3)) * gf)); // hot ember
      if (k < 1) {
        add(ctx, () => {
          FX.blob(ctx, h.x, h.y, S * .3 * h.sz, th.glow, .6 * (1 - k));
          ctx.save(); ctx.shadowColor = rgba(th.glow, 1 - k); ctx.shadowBlur = S * .03;
          ctx.fillStyle = rgba(th.edge, 1 - k); burstPath(ctx, h.x, h.y, S * .17 * h.sz * (.75 + .45 * k), h.b, h.rot); ctx.fill(); ctx.restore();
          ctx.fillStyle = rgba(th.main, 1 - k); burstPath(ctx, h.x, h.y, S * .135 * h.sz * (.75 + .45 * k), h.b, h.rot); ctx.fill();
          FX.blob(ctx, h.x, h.y, S * .11 * h.sz * (1 - .4 * k), '#ffffff', Math.pow(1 - k, 1.1), .35);
        });
        glint(ctx, h.x, h.y, S * .3 * h.sz * (1 - .55 * k), th, 1 - k, h.rot);
      }
      const rk = seg(age, 0, .24); if (rk < 1) shockRing(ctx, h.x, h.y, S * (.04 + .14 * E.outCubic(rk)) * h.sz, S * .026 * (1 - rk) + .5, th, 1 - rk);
      sparks(ctx, o, h.sp.map(s => ({ x: h.x, y: h.y, vx: Math.cos(s.a) * s.v * S, vy: Math.sin(s.a) * s.v * S, t0: h.ts, life: s.life, len: s.len * S, w: s.w * S * .011, g: S * 1.4 })), t, th.main, th.accent, 5);
    }
  }
});

/* ================= 10. クリティカル critical ================= */
FX.effect({
  id: 'critical', name: 'クリティカル', cat: CAT, frames: 18, size: 256, fps: 24,
  themes: ['holy', 'neutral', 'fire', 'blood', 'thunder', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const rot = rng() * TAU;
    const rays = FX.particles(rng, 26, r => ({ a: r() * TAU, w: r.range(.006, .017), l: r.range(.75, 1), d: r.range(0, .04) }));
    const spk = FX.particles(rng, 18, r => ({ a: r() * TAU, v: r.range(.9, 1.6), life: r.range(.25, .45), w: r.range(.8, 1.4), len: r.range(.06, .12), t0: r.range(.03, .08) }));
    const twk = FX.particles(rng, 9, r => ({ a: r() * TAU, d: r.range(.14, .36), t0: r.range(.22, .62), life: r.range(.22, .35), s: r.range(.5, 1) }));
    // bloom (screen-flash feel in the first frames)
    const bl = 1 - E.outQuad(seg(t, 0, .2));
    add(ctx, () => { FX.blob(ctx, cx, cy, S * .48, th.glow, .7 * bl); FX.blob(ctx, cx, cy, S * .4, '#ffffff', .9 * bl, .25); });
    // radial speed lines bursting outwards
    const ro = E.outExpo(seg(t, -.02, .1)), la = 1 - seg(t, .1, .3);
    if (la > 0) add(ctx, () => { for (const r of rays) { const r1 = S * .455 * r.l * ro, r0 = S * (.2 + .24 * E.outQuad(seg(t, .02 + r.d, .3))); if (r1 - r0 < 2) continue; const m = (r0 + r1) / 2; FX.shard(ctx, cx + Math.cos(r.a) * m, cy + Math.sin(r.a) * m, r.a, r1 - r0, S * r.w, '#ffffff', .9 * la); } });
    // chromatic rings (colour-split triple ring)
    const cols = [th.edge, th.main, th.accent];
    add(ctx, () => {
      for (let j = 0; j < 3; j++) {
        const k = seg(t, .04 + j * .03, .62 + j * .07); if (k <= 0 || k >= 1) continue;
        const r = S * (.1 + .34 * E.outCubic(k)), w = S * .03 * (1 - k) + .7, a = Math.pow(1 - k, 1.3), off = S * .018 * (1 - .5 * k), dx = Math.cos(rot + j * TAU / 3) * off, dy = Math.sin(rot + j * TAU / 3) * off;
        FX.softRing(ctx, cx + dx, cy + dy, r, w * 1.5, cols[j], a * .85); FX.ring(ctx, cx + dx, cy + dy, r, Math.max(1, w * .45), FX.mix(cols[j], '#ffffff', .55), a);
      }
    });
    // star burst
    const sc = E.outBack(seg(t, -.03, .13)), sf = 1 - E.inQuad(seg(t, .3, .9)), R = S * .41 * sc * (1 - .5 * E.outQuad(seg(t, .15, .9))), rr = rot + t * .6;
    if (sf > 0 && R > 1) add(ctx, () => {
      FX.blob(ctx, cx, cy, R * .7, th.glow, .6 * sf);
      ctx.save(); ctx.shadowColor = rgba(th.glow, sf); ctx.shadowBlur = S * .05;
      FX.star(ctx, cx, cy, R, th.main, .95 * sf, 8, .07, rr); ctx.restore();
      FX.star(ctx, cx, cy, R * .8, '#ffffff', sf, 8, .05, rr);
      FX.star(ctx, cx, cy, R * .62, th.accent, .9 * sf, 4, .1, rr + PI / 8);
      FX.blob(ctx, cx, cy, R * .3, '#ffffff', sf, .35);
    });
    // lingering twinkles
    for (const w of twk) { const k = (t - w.t0) / w.life; if (k <= 0 || k >= 1) continue; const p = Math.sin(PI * k); glint(ctx, cx + Math.cos(w.a) * S * w.d, cy + Math.sin(w.a) * S * w.d, S * .07 * w.s * p, th, p, rot); }
    sparks(ctx, o, radialList(spk, cx, cy, 0, S, S * .3).map(s => (s.x += s.vx * .05, s.y += s.vy * .05, s)), t, th.main, th.accent, 3.5);
  }
});

/* ================= 11. 矢 arrow ================= */
FX.effect({
  id: 'arrow', name: '矢', cat: CAT, frames: 16, size: 256, fps: 24,
  themes: ['neutral', 'wind', 'fire', 'ice', 'holy', 'poison'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const mir = rng.sign(), ang = rng.range(.42, .68);
    const fea = FX.particles(rng, 11, r => ({ a: r() * TAU, v: r.range(.18, .4), rot: r() * TAU, vr: r.range(-5, 5), sz: r.range(.028, .045), life: r.range(.5, .8), t0: r.range(0, .06), sw: r() * TAU }));
    const spk = FX.particles(rng, 14, r => ({ a: PI + r.gauss() * 1.5, v: r.range(.7, 1.5), life: r.range(.15, .32), w: r.range(.7, 1.2), len: r.range(.05, .09) }));
    const rays = FX.particles(rng, 10, r => ({ a: r() * TAU, l: r.range(.1, .2), w: r.range(.014, .024) }));
    const wob = rng() * TAU, sw = mir * Math.cos(ang), sv = Math.sin(ang);
    const TH = .1, fl = seg(t, 0, TH), hit = t >= TH, age = t - TH;
    const hx0 = cx + S * .035 * sw, hy0 = cy + S * .035 * sv; // impact point in world space
    ctx.save(); ctx.translate(cx, cy); ctx.scale(mir, 1); ctx.rotate(ang);
    const lo = { S, cx: 0, cy: 0, th };
    const tip = hit ? S * .035 : lerp(-.06, .035, fl) * S, A = S * 1.32; // A: arrow size unit
    // motion streak
    const ma = 1 - seg(t, TH, TH + .14);
    if (ma > 0) {
      const tl = Math.max(-.47 * S, tip - S * .62), len = tip - tl;
      add(ctx, () => { streak(ctx, tl, 0, 0, len, S * .12, th.glow, .4 * ma); streak(ctx, tl, 0, 0, len, S * .05, th.main, .75 * ma); streak(ctx, tl + len * .25, 0, 0, len * .75, S * .016, '#ffffff', .95 * ma); });
    }
    // the arrow itself (light)
    const aa = 1 - E.inQuad(seg(t, .38, .72));
    if (aa > 0) {
      const k = hit ? seg(age, 0, .4) : 0, wy = hit ? Math.sin(age * 70 + wob) * A * .03 * (1 - k) : 0;
      const hx = tip, bx = tip - A * .08, tx = tip - A * .29;
      const shaft = () => { ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(tx, wy); ctx.stroke(); };
      const head = (s) => { ctx.beginPath(); ctx.moveTo(hx, 0); ctx.lineTo(bx, -A * .036 * s); ctx.lineTo(bx + A * .016, 0); ctx.lineTo(bx, A * .036 * s); ctx.closePath(); ctx.fill(); };
      const fletch = (s) => { for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx + A * .1, wy * .75); ctx.quadraticCurveTo(tx + A * .04, wy + sd * A * .018, tx - A * .005, wy + sd * A * .048 * s); ctx.lineTo(tx + A * .03, wy); ctx.closePath(); ctx.fill(); } };
      add(ctx, () => {
        ctx.lineCap = 'round';
        ctx.save(); ctx.shadowColor = rgba(th.glow, aa); ctx.shadowBlur = S * .06;
        ctx.strokeStyle = rgba(th.main, aa); ctx.lineWidth = A * .026; shaft();
        ctx.fillStyle = rgba(th.main, aa); head(1.3); fletch(1.15);
        ctx.restore();
        ctx.strokeStyle = rgba('#ffffff', aa); ctx.lineWidth = A * .01; shaft();
        ctx.fillStyle = rgba('#ffffff', aa); head(.8); ctx.fillStyle = rgba(th.core, aa * .9); fletch(.65);
      });
    }
    if (hit) {
      // flash, light burst and rings
      const k = seg(age, 0, .42), fa = 1 - seg(age, 0, .2);
      add(ctx, () => {
        FX.blob(ctx, S * .03, 0, S * .4, th.glow, .55 * fa); FX.blob(ctx, S * .03, 0, S * .18, '#ffffff', 1 - seg(age, 0, .14), .3);
        const rk = E.outCubic(seg(age, 0, .2)), ra = 1 - seg(age, .04, .22);
        if (ra > 0) for (const r of rays) { const m = S * (.06 + .12 * rk) + S * r.l * .65; FX.shard(ctx, S * .03 + Math.cos(r.a) * m, Math.sin(r.a) * m, r.a, S * r.l * 1.3, S * r.w * 1.3, th.main, .9 * ra); FX.shard(ctx, S * .03 + Math.cos(r.a) * m, Math.sin(r.a) * m, r.a, S * r.l * 1.05, S * r.w * .5, '#ffffff', ra); }
      });
      glint(ctx, S * .03, 0, S * .36 * (1 - .6 * seg(age, .02, .24)), th, 1 - seg(age, .02, .26), 0);
      shockRing(ctx, S * .02, 0, S * (.05 + .25 * E.outCubic(k)), S * .035 * (1 - k) + .6, th, .85 * Math.pow(1 - k, 1.4), .38, 1);
      const k2 = seg(age, .01, .5);
      shockRing(ctx, S * .03, 0, S * (.06 + .36 * E.outCubic(k2)), S * .028 * (1 - k2) + .6, th, Math.pow(1 - k2, 1.5));
    }
    sparks(ctx, lo, spk.map(s => ({ x: S * .03, y: 0, vx: Math.cos(s.a) * s.v * S, vy: Math.sin(s.a) * s.v * S, t0: TH, life: s.life, len: s.len * S, w: s.w * S * .011, g: 0 })), t, th.main, th.accent);
    ctx.restore();
    // feather-light motes: drift outwards, then float down and sway (world space)
    if (hit) add(ctx, () => {
      for (const f of fea) {
        const fa = age - f.t0; if (fa < 0 || fa >= f.life) continue;
        const q = fa / f.life, d = S * (.04 + f.v * (1 - Math.exp(-5 * fa)) / 5 * 3);
        const x = hx0 + Math.cos(f.a) * d + Math.sin(fa * 9 + f.sw) * S * .015, y = hy0 + Math.sin(f.a) * d + S * .25 * fa * fa;
        const sz = S * f.sz * (1 - .3 * q), a = (1 - q) * seg(q, 0, .08) * .9, r = f.rot + f.vr * fa + Math.sin(fa * 9 + f.sw) * .6;
        ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(1, .3);
        FX.blob(ctx, 0, 0, sz, th.main, a * .8); FX.blob(ctx, 0, 0, sz * .55, '#ffffff', a);
        ctx.restore();
        FX.star(ctx, x, y, sz * .5, '#ffffff', a * .7, 4, .12, r);
      }
    });
  }
});

/* ================= 12. 連打 combo_hit ================= */
FX.effect({
  id: 'combo_hit', name: '連打', cat: CAT, frames: 20, size: 256, fps: 24,
  themes: ['neutral', 'fire', 'thunder', 'ice', 'holy', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const TS = [0, .09, .18, .27, .39];
    const hits = FX.particles(rng, 5, (r, i) => {
      const last = i === 4, a = r() * TAU, d = last ? S * .01 : S * r.range(.07, .13);
      return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, ts: TS[i], sc: last ? 1.9 : r.range(.9, 1.1), life: last ? .52 : .24, rot: r() * TAU,
        b1: mkBurst(r, last ? 14 : 9, .7, 1.15), b2: mkBurst(r, last ? 11 : 7, .65, 1.1), sp: radial(r, last ? 22 : 9, .7, 1.5, .14, last ? .4 : .24), rays: FX.particles(r, 14, q => ({ a: q() * TAU, w: q.range(.01, .022), l: q.range(.75, 1) })), last };
    });
    for (const h of hits) {
      const age = t - h.ts; if (age < -.001 || age >= h.life + .1) continue;
      const k = clamp(age / h.life), s = h.sc;
      // ring(s)
      if (k < 1) shockRing(ctx, h.x, h.y, S * s * (.05 + .13 * E.outCubic(k)), S * .022 * s * (1 - k) + .5, th, Math.pow(1 - k, 1.3));
      if (h.last) { const k2 = seg(age, .04, h.life); if (k2 > 0 && k2 < 1) shockRing(ctx, h.x, h.y, S * (.06 + .36 * E.outCubic(k2)), S * .015 * (1 - k2) + .4, th, .8 * (1 - k2)); }
      // radial lines for the finisher
      if (h.last) { const la = 1 - seg(age, .04, .2), lr = E.outExpo(seg(age, -.01, .07)); if (la > 0) add(ctx, () => { for (const r of h.rays) { const r0 = S * (.2 + .12 * seg(age, .03, .2)), r1 = S * .46 * r.l * lr; if (r1 - r0 < 2) continue; const m = (r0 + r1) / 2; FX.shard(ctx, h.x + Math.cos(r.a) * m, h.y + Math.sin(r.a) * m, r.a, r1 - r0, S * r.w, th.core, .85 * la); } }); }
      // burst that breaks into spikes
      const bsc = E.outBack(seg(age, -.025, .045)), R1 = S * (h.last ? .19 : .22) * s * bsc * (1 + .08 * seg(k, .15, .6));
      comicBurst(ctx, th, S, h.x, h.y, R1, S * (h.last ? .07 : .1) * s * bsc * (1 - seg(k, .15, .45)), h.b1, h.b2, h.rot, h.rot + .4, R1 * .97 * E.outQuad(seg(k, h.last ? .3 : .28, .66)), 1 - seg(k, .52, .72));
      // flash
      const fa = Math.pow(1 - seg(age, 0, h.last ? .15 : .08), 1.5);
      add(ctx, () => { FX.blob(ctx, h.x, h.y, S * .17 * s, '#ffffff', .8 * fa); FX.blob(ctx, h.x, h.y, S * .24 * Math.min(s, 1.6), th.glow, .4 * fa); });
      sparks(ctx, o, radialList(h.sp, h.x, h.y, h.ts, S, S * .5, h.last ? 1.1 : .75), t, th.main, th.accent);
    }
  }
});
})();
