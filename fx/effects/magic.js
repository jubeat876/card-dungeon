/* 魔法 — elemental magic attack effects (one-shot, transparent background).
   Each spell is layered like a cel-shaded JRPG effect: dark smoke/base under, coloured body,
   white-hot core on top, then additive light (glow, flashes, sparks).
   All local helpers live inside this closure so they cannot collide with other effect files. */
(function () {
'use strict';
const TAU = FX.TAU, clamp = FX.clamp, lerp = FX.lerp, seg = FX.seg, pulse = FX.pulse, E = FX.ease, rgba = FX.rgba, mix = FX.mix;
const CAT = '魔法';
const LIGHT = [-.55, -.835];                       // unit vector toward the light (upper left)
const WHITE = { lit: '#ffffff', shade: '#ffffff', hi: '#ffffff', rim: '#ffffff', ridge: '#ffffff' };
const hash = (i, j, s) => FX.noise2(Math.floor(i), Math.floor(j), Math.floor(s)); // integer lattice → pure hash in [0,1)

/* ---------- helpers ---------- */
function pathPts(ctx, pts, close) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); if (close) ctx.closePath(); }
function poly(ctx, pts, col, a) { pathPts(ctx, pts, true); ctx.fillStyle = rgba(col, a); ctx.fill(); }
function ell(ctx, x, y, sy, fn) { ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); fn(); ctx.restore(); }
function ellBlob(ctx, x, y, r, sy, col, a, hard) { if (r > 0 && a > 0) ell(ctx, x, y, sy, () => FX.blob(ctx, 0, 0, r, col, a, hard)); }
function ellRing(ctx, x, y, r, w, sy, col, a) { if (r > 0 && a > 0) ell(ctx, x, y, sy, () => FX.softRing(ctx, 0, 0, r, w, col, a)); }
function ellLine(ctx, x, y, r, sy, w, col, a, a0 = 0, a1 = TAU) { if (r <= 0 || a <= 0) return; ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(x, y, r, r * sy, 0, a0, a1); ctx.stroke(); }
// tapered streak whose head is at (x,y), pointing along velocity (vx,vy)
function spark(ctx, x, y, vx, vy, len, w, col, a) { if (len <= 0 || a <= 0 || w <= 0) return; const ang = Math.atan2(vy, vx); FX.streak(ctx, x - Math.cos(ang) * len, y - Math.sin(ang) * len, ang, len, w, col, a); }
function glint(ctx, x, y, r, col, a, rot = 0) { if (r <= 0 || a <= 0) return; FX.blob(ctx, x, y, r * .7, col, a * .45); FX.star(ctx, x, y, r, col, a, 4, .09, rot); }
// noisy closed outline added to the current path (one puff of a cloud)
function blobPath(ctx, x, y, r, sd, ph, amp, n, sy = 1, freq = 1.4) {
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a);
    const v = FX.fbm(c * freq + ph, s * freq - ph * .7, sd, 3), rr = r * (1 + amp * (v * 2 - 1));
    i ? ctx.lineTo(x + c * rr, y + s * rr * sy) : ctx.moveTo(x + c * rr, y + s * rr * sy);
  }
  ctx.closePath();
}
// one flat colour layer over a set of puffs {x,y,r,sd,ph}: union filled once (no alpha build-up)
// L: {k: number | fn(p), dx, dy (× puff r), col, a, amp, n, sy}
function cloudLayer(ctx, puffs, L) {
  if (!(L.a > .003)) return;
  ctx.beginPath(); let any = false;
  for (const p of puffs) {
    const k = typeof L.k === 'function' ? L.k(p) : L.k, r = p.r * k;
    if (!(r > .6)) continue; any = true;
    blobPath(ctx, p.x + (L.dx || 0) * p.r, p.y + (L.dy || 0) * p.r, r, p.sd, p.ph, L.amp == null ? .36 : L.amp, L.n || 26, L.sy || 1);
  }
  if (any) { ctx.fillStyle = rgba(L.col, L.a); ctx.fill(); }
}
// licking flame tongue from (x,y) toward ang; noise-wobbled ribbon, wide at base, pointed tip; `up` bends it upward
function tongue(ctx, x, y, ang, len, w, sd, ph, wob, col, a, up = 0) {
  if (len < 1 || w < .5 || a <= 0) return;
  const n = 14, c = Math.cos(ang), s = Math.sin(ang), pts = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, off = (FX.noise2(k * 3 - ph, sd * .37, sd) * 2 - 1) * wob * len * k;
    pts.push([x + c * len * k - s * off, y + s * len * k + c * off - up * len * k * k]);
  }
  FX.ribbon(ctx, pts, k => w * Math.pow(1 - k, .85) * Math.min(1, .35 + k * 5), col, a);
}
// tapered ribbon along an ellipse arc (tornado / vortex streaks)
function ellArc(ctx, x, y, r, sy, a0, a1, w, col, a, n = 18) {
  if (r <= 0 || w <= 0 || a <= 0) return; const pts = [];
  for (let i = 0; i <= n; i++) { const an = a0 + (a1 - a0) * i / n; pts.push([x + Math.cos(an) * r, y + Math.sin(an) * r * sy]); }
  FX.ribbon(ctx, pts, k => w * Math.pow(Math.sin(Math.PI * k), .7), col, a);
}
// faceted crystal / stone spike from base (x,y) toward ang. two facets (lit + shade) + highlight facet, rim and ridge lines
function crystal(ctx, x, y, ang, len, w, C, a = 1, sh = .72, skew = 0) {
  if (len < 1 || w < .3 || a <= 0) return;
  const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
  const P = (u, v) => [x + c * u + nx * v, y + s * u + ny * v];
  const b1 = P(0, -w * .78), b2 = P(0, w * .78), s1 = P(len * sh, -w), s2 = P(len * sh, w), tp = P(len, 0), rb = P(0, w * skew * .5), rm = P(len * sh, w * skew);
  const litLeft = (s * LIGHT[0] - c * LIGHT[1]) > 0;
  poly(ctx, [b1, s1, tp, rm, rb], litLeft ? C.lit : C.shade, a);
  poly(ctx, [rb, rm, tp, s2, b2], litLeft ? C.shade : C.lit, a);
  const sL = litLeft ? s1 : s2; poly(ctx, [sL, tp, [lerp(sL[0], rm[0], .55), lerp(sL[1], rm[1], .55)]], C.hi, a * .9);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.lineWidth = C.lw ? C.lw : Math.max(1, w * .13);
  ctx.strokeStyle = rgba(C.rim, a * (C.rimA == null ? 1 : C.rimA)); pathPts(ctx, [b1, s1, tp, s2, b2]); ctx.stroke();
  ctx.lineWidth *= .7; ctx.strokeStyle = rgba(C.ridge, a * .85); pathPts(ctx, [rb, rm, tp]); ctx.stroke();
}
function rockVerts(r, n) { const v = []; for (let i = 0; i < n; i++) v.push([(i + r.range(-.3, .3)) / n * TAU, r.range(.62, 1)]); return v; }
function rockPath(ctx, x, y, rot, sz, verts, dx = 0, dy = 0, k = 1) {
  ctx.beginPath(); verts.forEach(([a, f], i) => { const px = x + dx + Math.cos(a + rot) * f * sz * k, py = y + dy + Math.sin(a + rot) * f * sz * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
}
// cel-shaded rock chunk: dark body, lit face toward the light (clipped), outline
function rock(ctx, x, y, rot, sz, verts, C, a = 1) {
  if (sz < .5 || a <= 0) return;
  rockPath(ctx, x, y, rot, sz, verts); ctx.fillStyle = rgba(C.shade, a); ctx.fill();
  ctx.save(); ctx.clip(); rockPath(ctx, x, y, rot, sz, verts, LIGHT[0] * sz * .38, LIGHT[1] * sz * .38, .88); ctx.fillStyle = rgba(C.lit, a); ctx.fill(); ctx.restore();
  rockPath(ctx, x, y, rot, sz, verts); ctx.strokeStyle = rgba(C.line, a); ctx.lineWidth = Math.max(1, sz * .13); ctx.lineJoin = 'round'; ctx.stroke();
}
// lightning: glow / body / white core (call inside FX.add)
function boltDraw(ctx, pts, w, th, a, core = '#ffffff') {
  if (pts.length < 2 || a <= 0) return;
  FX.polyline(ctx, pts, w * 4.2, th.glow, .2 * a);
  FX.polyline(ctx, pts, w * 2, th.main, .75 * a);
  FX.polyline(ctx, pts, w * .8, core, a);
}
// hash-jittered jagged line (deterministic per step)
function jag(x0, y0, x1, y1, n, amp, sd, st) {
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < n; i++) { const k = i / n, off = (hash(i, st, sd) * 2 - 1) * amp * Math.sin(Math.PI * k); pts.push([x0 + dx * k + nx * off, y0 + dy * k + ny * off]); }
  pts.push([x1, y1]); return pts;
}
// 3-layer fire on puffs with heat: dark rim → body → white-hot core
// p.inn (0 outer … 1 centre) keeps the white-hot core concentrated in the middle instead of spotting every puff
const INN = p => p.inn == null ? 1 : p.inn;
const FK = {
  edge: p => clamp(p.heat * 1.6),
  main: p => clamp(p.heat * 1.4 - .15) * (.5 + .32 * INN(p)),
  core: p => Math.pow(clamp(p.heat * 1.3 - .25), 1.3) * .66 * Math.pow(INN(p), 1.4)
};
function fireLayers(ctx, pp, th, tl) {
  cloudLayer(ctx, pp, { k: FK.edge, col: th.edge, a: 1 }); if (tl) tl(1, 1, th.edge);
  cloudLayer(ctx, pp, { k: FK.main, dx: -.05, dy: -.1, col: th.main, a: 1 }); if (tl) tl(.6, .8, th.main);
  cloudLayer(ctx, pp, { k: FK.core, dx: -.08, dy: -.15, col: th.core, a: 1 }); if (tl) tl(.28, .55, th.core);
}
// smoke: cool dark body, lighter top-left puffs, optional ember-lit underside
const smokeCols = th => ({ base: mix(th.dark, '#17151c', .45), hi: mix(mix(th.dark, '#17151c', .45), '#9a909e', .4), mid: mix(mix(th.dark, '#17151c', .45), '#9a909e', .19) });
function smokeLayers(ctx, pp, th, k, a, under = 0) {
  if (a <= 0) return; const c = smokeCols(th);
  cloudLayer(ctx, pp, { k, col: c.base, a: .92 * a });
  if (under > 0) cloudLayer(ctx, pp, { k: k * .62, dx: .06, dy: .32, col: th.edge, a: .75 * a * under });
  cloudLayer(ctx, pp, { k: k * .78, dx: -.1, dy: -.16, col: c.mid, a: .9 * a });
  cloudLayer(ctx, pp, { k: k * .46, dx: -.22, dy: -.34, col: c.hi, a: .85 * a });
}
function feather(ctx, x, y, ang, L, fill, line, a) {
  if (a <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(0, -L * .5);
  ctx.bezierCurveTo(L * .27, -L * .3, L * .21, L * .2, L * .03, L * .36);
  ctx.lineTo(-L * .02, L * .36);
  ctx.bezierCurveTo(-L * .22, L * .16, -L * .2, -L * .32, 0, -L * .5);
  ctx.fillStyle = rgba(fill, a); ctx.fill();
  ctx.strokeStyle = rgba(line, a); ctx.lineWidth = Math.max(1, L * .04); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -L * .44); ctx.quadraticCurveTo(L * .03, 0, 0, L * .52);
  ctx.moveTo(L * .18, -L * .04); ctx.lineTo(L * .05, L * .04); ctx.moveTo(-L * .16, L * .07); ctx.lineTo(-L * .04, L * .15); ctx.stroke();
  ctx.restore();
}
function snowflake(ctx, x, y, R, rot, w, col, a) {
  if (R <= 0 || a <= 0) return;
  ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const an = rot + i * TAU / 6, c = Math.cos(an), s = Math.sin(an);
    ctx.moveTo(x, y); ctx.lineTo(x + c * R, y + s * R);
    [[.36, .3], [.6, .22], [.8, .13]].forEach(([u, l]) => {
      const bx = x + c * R * u, by = y + s * R * u;
      for (const sg of [-1, 1]) { const b = an + sg * Math.PI / 3; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(b) * R * l, by + Math.sin(b) * R * l); }
    });
  }
  ctx.stroke();
}
function teardrop(ctx, x, y, r, len, fill, line, a) {
  if (r <= 0 || a <= 0) return;
  ctx.beginPath(); ctx.moveTo(x, y - len);
  ctx.bezierCurveTo(x + r * .25, y - len * .5, x + r, y - r * .9, x + r, y);
  ctx.arc(x, y, r, 0, Math.PI);
  ctx.bezierCurveTo(x - r, y - r * .9, x - r * .25, y - len * .5, x, y - len); ctx.closePath();
  ctx.fillStyle = rgba(fill, a); ctx.fill(); ctx.strokeStyle = rgba(line, a); ctx.lineWidth = Math.max(1, r * .22); ctx.stroke();
  FX.circle(ctx, x - r * .35, y - r * .3, r * .28, '#ffffff', .85 * a);
}

/* =====================================================================
   1. fire_burst 火炎 — fireball blooms into a roiling explosion
   ===================================================================== */
FX.effect({
  id: 'fire_burst', name: '火炎', cat: CAT, frames: 24, themes: ['fire', 'dark', 'holy'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 31 + 3, NP = 13;
    const puffs = FX.particles(rng, NP, (r, i) => ({ a: i / NP * TAU + r.range(-.3, .3), d: Math.sqrt(r()) * .6, r: r.range(.36, .54), rise: r.range(.03, .09), sd: sd + i * 7, ph: r() * 9, cool: r.range(-.07, .07) }));
    const tongues = FX.particles(rng, 10, (r, i) => ({ a: i / 10 * TAU + r.range(-.25, .25), len: r.range(.95, 1.3), w: r.range(.32, .46), t0: r.range(.11, .16), dur: r.range(.24, .36), sd: sd + 60 + i * 3, wob: r.range(.1, .2) }));
    const embers = FX.particles(rng, 30, r => ({ a: r() * TAU, sp: r.range(.14, .36), up: r.range(.06, .18), t0: r.range(.13, .34), life: r.range(.32, .55), sz: r.range(.005, .011), fl: r() * TAU }));
    const sparks = FX.particles(rng, 14, r => ({ a: r() * TAU, sp: r.range(.25, .35), len: r.range(.05, .1) }));
    const charge = FX.particles(rng, 8, (r, i) => ({ a: i / 8 * TAU + r.range(-.3, .3), d: r.range(.22, .34) }));
    const tb = .12;
    const R = S * (lerp(.09, .27, E.outCubic(seg(t, tb, .34))) + .03 * seg(t, .34, 1));
    const ox = cx, oy = cy + S * .05 - S * .1 * E.inOutQuad(seg(t, .2, 1));

    if (t < tb + .03) {                                   // charge-up orb
      const kc = seg(t, -.06, tb), ro = S * .07 * E.outBack(kc);
      FX.add(ctx, () => {
        FX.blob(ctx, ox, oy, ro * 3.5 + S * .03, th.glow, .65 * kc);
        charge.forEach(c => { const d = c.d * S * (1 - E.inQuad(kc)) + ro; spark(ctx, ox + Math.cos(c.a) * d, oy + Math.sin(c.a) * d, -Math.cos(c.a), -Math.sin(c.a), S * .06, S * .012, th.accent, .9 * Math.sin(kc * Math.PI)); });
      });
      const orb = [{ x: ox, y: oy, r: ro, sd, ph: t * 8, heat: 1 }];
      fireLayers(ctx, orb, th);
    }
    if (t < tb) return;
    const pp = puffs.map(p => {
      const dd = p.d * (1 + .3 * seg(t, .2, 1)), inn = 1 - p.d / .6, sw = seg(t, .3, 1) * .5 * (p.a > Math.PI ? 1 : -1);   // outer smoke curls as it rises
      return { x: ox + Math.cos(p.a + sw * .3) * dd * R, y: oy + Math.sin(p.a + sw * .3) * dd * R * .82 - p.rise * S * seg(t, .25, 1), r: p.r * R, sd: p.sd, ph: p.ph + t * 4.5, inn, heat: 1 - seg(t, .27 + p.cool * .4 + .32 * inn, .52 + p.cool * .4 + .3 * inn) };
    });
    FX.add(ctx, () => FX.blob(ctx, ox, oy, R * 1.75, th.glow, .6 * (1 - seg(t, .16, .8))));
    smokeLayers(ctx, pp, th, (.85 + .32 * seg(t, .28, 1)) * (1 - .3 * seg(t, .8, 1)), seg(t, .24, .42) * (1 - seg(t, .7, 1)), 1 - seg(t, .4, .75));
    const tg = tongues.map(g => { const k = seg(t, g.t0, g.t0 + g.dur); return (k <= 0 || k >= 1) ? null : { g, L: g.len * R * E.outQuad(clamp(k * 2.4)), W: g.w * R * Math.pow(1 - k, .7) }; }).filter(Boolean);
    const tl = (fw, fl, col) => tg.forEach(({ g, L, W }) => tongue(ctx, ox + Math.cos(g.a) * R * .2, oy + Math.sin(g.a) * R * .16, g.a, L * fl, W * fw, g.sd, t * 6, g.wob, col, 1, .2));
    fireLayers(ctx, pp, th, tl);
    FX.add(ctx, () => {
      const f = pulse(t, .09, .26);
      FX.blob(ctx, ox, oy, R * 1.1, th.core, .45 * (1 - seg(t, .14, .6)));
      if (f > 0) { FX.blob(ctx, ox, oy, S * .45 * (.5 + .5 * f), th.core, .8 * f); FX.star(ctx, ox, oy, S * .44 * f, '#ffffff', .85 * f, 4, .05, .2); }
      const ks = seg(t, tb, .34);
      if (ks > 0 && ks < 1) {
        FX.softRing(ctx, ox, oy, S * lerp(.1, .42, E.outCubic(ks)), S * .035 * (1 - ks) + 1, th.glow, .75 * (1 - ks));
        sparks.forEach(p => { const d = S * .06 + p.sp * S * E.outCubic(ks); spark(ctx, ox + Math.cos(p.a) * d, oy + Math.sin(p.a) * d, Math.cos(p.a), Math.sin(p.a), p.len * S * (1 - ks), S * .011, th.accent, 1 - ks); });
      }
      embers.forEach(e => {
        const k = (t - e.t0) / e.life; if (k <= 0 || k >= 1) return;
        const pos = q => [ox + Math.cos(e.a) * e.sp * S * E.outCubic(q), oy + Math.sin(e.a) * e.sp * S * E.outCubic(q) * .6 - e.up * S * q];
        const [x, y] = pos(k), [x0, y0] = pos(Math.max(0, k - .08)), a = Math.pow(1 - k, .7) * (.55 + .45 * Math.sin(e.fl + t * 47));
        FX.blob(ctx, x, y, e.sz * S * 3.2, th.glow, .5 * a);
        spark(ctx, x, y, x - x0, y - y0, Math.hypot(x - x0, y - y0) + e.sz * S, e.sz * S * 1.4, th.accent, a);
        FX.circle(ctx, x, y, e.sz * S * .55, th.core, a);
      });
    });
  }
});

/* =====================================================================
   2. fire_pillar 火柱 — twisting column of fire erupts from the ground
   ===================================================================== */
FX.effect({
  id: 'fire_pillar', name: '火柱', cat: CAT, frames: 24, themes: ['fire', 'dark', 'holy'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 17 + 5;
    const gy = cy + S * .34, H = S * .66, hw0 = S * .13;
    const embers = FX.particles(rng, 34, r => ({ a0: r() * TAU, rad: r.range(.07, .17), sp: r.range(.35, 1), t0: r.range(.16, .62), life: r.range(.22, .36), spin: r.sign() * r.range(3, 7), sz: r.range(.005, .011), fl: r() * 9 }));
    const licks = FX.particles(rng, 8, (r, i) => ({ k: r.range(.12, .75), side: i % 2 ? 1 : -1, t0: r.range(.26, .58), dur: r.range(.12, .2), len: r.range(.09, .15), sd: sd + 40 + i * 3 }));
    const tips = FX.particles(rng, 5, (r, i) => ({ off: (i - 2) * .38 + r.range(-.1, .1), len: r.range(.09, .15), sd: sd + 80 + i * 3, wob: r.range(.15, .28) }));
    const base = FX.particles(rng, 10, (r, i) => ({ a: i / 10 * TAU + r.range(-.2, .2), len: r.range(.06, .11), sd: sd + 120 + i * 3, w: r.range(.028, .042) }));
    const smoke = FX.particles(rng, 9, (r, i) => ({ k: lerp(.2, .82, i / 8), x: r.range(-.05, .05), r: r.range(.07, .1), sd: sd + 200 + i * 5, ph: r() * 9 }));
    const streaks = FX.particles(rng, 10, r => ({ k0: r(), x: r.range(-.6, .6), sp: r.range(1.6, 2.6), len: r.range(.06, .12) }));

    const up = E.outExpo(seg(t, .15, .32)), thin = 1 - E.inQuad(seg(t, .64, .9)), lift = E.inQuad(seg(t, .66, .92));
    const h = H * up, k0 = lift * .95;
    const xc = k => cx + (FX.noise2(k * 1.8 - t * 3, 3.3, sd) - .5) * S * .08 * k;
    const wk = k => hw0 * thin * (.8 + .4 * Math.pow(1 - k, 5) + .22 * k * k) * Math.sqrt(Math.max(0, 1 - Math.pow(k, 6)));
    const yk = k => gy - h * k;
    const gA = seg(t, -.05, .12) * (1 - seg(t, .7, .96));

    // ground: scorch, glow, magic ring, eruption shock ring
    ell(ctx, cx, gy, .3, () => { ctx.beginPath(); ctx.arc(0, 0, S * .22 * gA, 0, TAU); ctx.fillStyle = rgba(th.dark, .5 * gA); ctx.fill(); });
    FX.add(ctx, () => {
      ellBlob(ctx, cx, gy, S * .34, .3, th.glow, .7 * gA);
      ellLine(ctx, cx, gy, S * .24 * E.outBack(seg(t, -.04, .16)), .3, S * .008, th.main, .8 * gA);
      ellLine(ctx, cx, gy, S * .2 * E.outBack(seg(t, 0, .18)), .3, S * .004, th.core, .7 * gA);
      const ks = seg(t, .15, .42); if (ks > 0 && ks < 1) ellRing(ctx, cx, gy, S * lerp(.12, .44, E.outCubic(ks)), S * .04 * (1 - ks) + 1, .3, th.core, .8 * (1 - ks));
    });
    // smoke column left behind (under the fire)
    const smA = 1 - seg(t, .82, 1);
    if (t > .45 && smA > 0) {                            // smoke appears from the top down as the fire burns out
      const pp = smoke.map(s => { const tA = .48 + (.82 - s.k) * .32, g = E.outCubic(seg(t, tA, tA + .16)), ss = seg(t, tA, 1); return { x: cx + s.x * S + (FX.noise2(s.k * 3, t * 2, sd) - .5) * S * .07, y: gy - H * s.k - ss * S * .07, r: s.r * S * g * (1 + ss * .6), sd: s.sd, ph: s.ph + t * 3 }; });
      smokeLayers(ctx, pp, th, 1 - .3 * seg(t, .85, 1), smA, .6 * (1 - seg(t, .6, .85)));
    }
    // back embers
    const emb = front => embers.forEach(e => {
      const k = (t - e.t0) / e.life; if (k <= 0 || k >= 1) return;
      const an = e.a0 + e.spin * k; if ((Math.cos(an) > 0) !== front) return;
      const r = e.rad * S * (1 + .6 * k), x = cx + Math.sin(an) * r, y = gy - (.1 + e.sp * .85) * H * k, a = (front ? 1 : .5) * Math.pow(1 - k, .6) * (.6 + .4 * Math.sin(e.fl + t * 50));
      FX.blob(ctx, x, y, e.sz * S * 3, th.glow, .45 * a); spark(ctx, x, y, Math.cos(an) * e.spin * .02, -1, e.sz * S * 3, e.sz * S * 1.3, th.accent, a);
    });
    FX.add(ctx, () => emb(false));
    // column
    if (h > 2 && thin > 0 && k0 < .98) {
      FX.add(ctx, () => ellBlob(ctx, cx, gy - h * .5, hw0 * 3, h * .62 / (hw0 * 3), th.glow, .45 * thin));
      const column = (sc, ka, kb, col, sdo) => {
        if (kb - ka < .02) return;
        const n = 30, Lp = [], Rp = [];
        for (let i = 0; i <= n; i++) {
          const u = i / n, k = lerp(ka, kb, u), y = yk(k), x = xc(k);
          const w = wk(k) * sc * Math.sqrt(Math.max(0, 1 - Math.pow(u, 4))) * Math.min(1, .45 + u * 7);
          const el = FX.fbm(k * 5 - t * 9, 1.7 + sdo, sd, 3) * 2 - 1, er = FX.fbm(k * 5 - t * 9, 6.1 + sdo, sd, 3) * 2 - 1;
          Lp.push([x - w * (1 + .5 * el), y]); Rp.push([x + w * (1 + .5 * er), y]);
        }
        pathPts(ctx, Lp.concat(Rp.reverse()), true); ctx.fillStyle = rgba(col, 1); ctx.fill();
      };
      const tipK = .8, tipLayer = (fw, fl, col) => tips.forEach(p => tongue(ctx, xc(tipK) + p.off * wk(tipK) * .8, yk(tipK), -Math.PI / 2 + p.off * .45, p.len * S * up * thin * fl, hw0 * .62 * thin * fw, p.sd, t * 7, p.wob, col, 1));
      const lickLayer = (fw, fl, col) => licks.forEach(l => { const q = seg(t, l.t0, l.t0 + l.dur); if (q <= 0 || q >= 1 || l.k < k0) return; tongue(ctx, xc(l.k) + l.side * wk(l.k) * .8, yk(l.k), -Math.PI / 2 + l.side * .85, l.len * S * Math.sin(q * Math.PI) * fl, S * .045 * thin * fw, l.sd, t * 6, .2, col, 1, .4); });
      column(1, k0, 1, th.edge, 0); tipLayer(1, 1, th.edge); lickLayer(1, 1, th.edge);
      column(.66, k0 + .02, .9, th.main, 3); tipLayer(.6, .75, th.main); lickLayer(.55, .7, th.main);
      column(.32, k0 + .04, .74, th.core, 6);
      FX.add(ctx, () => {
        for (let b = 0; b < 3; b++) {                // helical bands → twisting motion
          let run = []; const flush = () => { if (run.length > 1) FX.polyline(ctx, run, S * .012 * thin, th.accent, .55); run = []; };
          for (let i = 0; i <= 36; i++) {
            const k = lerp(k0 + .03, .86, i / 36), an = b * TAU / 3 + k * TAU * 1.4 - t * TAU * 3.2;
            if (Math.cos(an) > .05) run.push([xc(k) + wk(k) * .85 * Math.sin(an), yk(k)]); else flush();
          }
          flush();
        }
        streaks.forEach(s => { const k = (s.k0 + t * s.sp) % 1; if (k < k0 + .05 || k > .85) return; FX.streak(ctx, xc(k) + wk(k) * s.x, yk(k) + s.len * S, -Math.PI / 2, s.len * S, S * .012 * thin, th.core, .6); });
      });
    }
    // ground flames ring
    const bA = seg(t, 0, .12) * (1 - seg(t, .68, .88));
    if (bA > 0) {
      const bl = (fw, fl, col) => base.forEach(b => { const fx = .7 + .3 * FX.noise2(t * 9, b.sd, b.sd); tongue(ctx, cx + Math.cos(b.a) * S * .18, gy + Math.sin(b.a) * S * .054, -Math.PI / 2 + Math.cos(b.a) * .35, b.len * S * bA * fx * fl, b.w * S * fw, b.sd, t * 8, .25, col, 1); });
      bl(1, 1, th.edge); bl(.55, .7, th.main); bl(.25, .45, th.core);
    }
    FX.add(ctx, () => {
      emb(true);
      const f = pulse(t, .13, .3); if (f > 0) { ellBlob(ctx, cx, gy, S * .3, .45, th.core, .8 * f); FX.blob(ctx, cx, gy - S * .1, S * .2, th.core, .5 * f); }
    });
  }
});

/* =====================================================================
   3. ice_spike 氷柱 — faceted ice spikes burst up, gleam, then shatter
   ===================================================================== */
FX.effect({
  id: 'ice_spike', name: '氷柱', cat: CAT, frames: 24, themes: ['ice', 'neutral', 'water'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 19 + 1;
    const ox = cx, oy = cy + S * .2, ts = .58;
    const C = { lit: mix(th.main, th.core, .5), shade: mix(th.edge, th.main, .22), hi: '#ffffff', rim: th.core, ridge: '#ffffff' };
    const defs = [[-90, .55, .08], [-60, .41, .068], [-120, .42, .068], [-34, .29, .055], [-146, .29, .055], [-12, .17, .044], [-168, .17, .044], [-76, .26, .05], [-105, .24, .05]];
    const spikes = defs.map((d, i) => ({ ang: (d[0] + rng.range(-6, 6)) * Math.PI / 180, len: d[1] * S * rng.range(.92, 1.05), w: d[2] * S, t0: .13 + i * .012, skew: rng.range(-.4, .4), i }));
    const frags = [];
    spikes.forEach(s => { for (let j = 0; j < 4; j++) frags.push({ s, u: (j + .5) / 4, da: rng.range(-.6, .6), sp: rng.range(.08, .2), spin: rng.range(-1, 1) * 7, len: s.len * rng.range(.2, .3), w: s.w * rng.range(.45, .75), gl: rng() < .35 }); });
    const mist = FX.particles(rng, 9, (r, i) => ({ x: r.range(-.3, .3), y: r.range(-.05, .03), r: r.range(.06, .1), dx: r.range(-.1, .1), sd: sd + i * 5, ph: r() * 9 }));
    const glitter = FX.particles(rng, 24, r => ({ x: r.range(-.36, .36), y: r.range(-.42, .04), tw: r.range(.6, .88), sz: r.range(.018, .036), rot: r() * .8 }));
    const gather = FX.particles(rng, 12, (r, i) => ({ a: i / 12 * TAU + r.range(-.2, .2), d: r.range(.25, .4) }));
    const order = spikes.slice().sort((a, b) => b.len - a.len);
    const grow = s => E.outBack(seg(t, s.t0, s.t0 + .1));

    // ground frost patch
    const fA = seg(t, .02, .2) * (1 - seg(t, .7, 1)), fr = S * .3 * (.45 + .55 * E.outCubic(seg(t, 0, .3)));
    if (fA > 0) {
      FX.add(ctx, () => ellBlob(ctx, ox, oy, fr * 1.3, .3, th.glow, .45 * fA));
      const pf = [{ x: ox, y: oy, r: fr, sd, ph: 1 }];
      cloudLayer(ctx, pf, { k: 1, col: th.main, a: .45 * fA, sy: .28, amp: .3 });
      cloudLayer(ctx, pf, { k: .7, col: th.core, a: .4 * fA, sy: .28, amp: .3, dy: -.02 });
    }
    // gathering frost
    const kg = seg(t, -.06, .15);
    if (kg < 1) FX.add(ctx, () => {
      FX.blob(ctx, ox, oy - S * .04, S * .12 * kg, th.glow, .8 * kg);
      gather.forEach(g => { const d = g.d * S * (1 - E.inQuad(kg)); spark(ctx, ox + Math.cos(g.a) * d, oy - S * .04 + Math.sin(g.a) * d * .6, -Math.cos(g.a), -Math.sin(g.a) * .6, S * .05, S * .01, th.accent, Math.sin(kg * Math.PI)); });
    });
    if (t < ts) {
      FX.add(ctx, () => order.forEach(s => { const g = grow(s); if (g > 0) FX.shard(ctx, ox + Math.cos(s.ang) * s.len * g * .5, oy + Math.sin(s.ang) * s.len * g * .5, s.ang, s.len * g * 1.05, s.w * 4, th.glow, .28); }));
      order.forEach(s => { const g = grow(s); if (g > 0) crystal(ctx, ox, oy, s.ang, s.len * g, s.w * Math.min(1, g * 1.4), C, 1, .72, s.skew); });
      FX.add(ctx, () => {
        const wf = seg(t, .51, ts);
        order.forEach(s => {
          const g = grow(s); if (g <= 0) return;
          const u = seg(t, .3 + s.i * .012, .48 + s.i * .012), L = s.len * g, c = Math.cos(s.ang), sn = Math.sin(s.ang);
          if (u > 0 && u < 1) { const a0 = Math.max(0, u - .3); FX.streak(ctx, ox + c * L * a0, oy + sn * L * a0, s.ang, L * (u - a0), s.w * .55, '#ffffff', .85 * Math.sin(u * Math.PI)); }
          if (wf > 0) crystal(ctx, ox, oy, s.ang, L, s.w, WHITE, wf * .85, .72, s.skew);
        });
        const tg = pulse(t, .27, .45), m = spikes[0]; if (tg > 0) glint(ctx, ox + Math.cos(m.ang) * m.len, oy + Math.sin(m.ang) * m.len, S * .09 * tg, '#ffffff', tg, t * 3);
        const f = pulse(t, .11, .26); if (f > 0) { FX.blob(ctx, ox, oy - S * .08, S * .3, th.core, .7 * f); FX.star(ctx, ox, oy - S * .12, S * .3 * f, '#ffffff', .8 * f, 4, .06); }
      });
    } else {
      const lt = seg(t, ts, ts + .36), e = E.outCubic(lt);
      FX.add(ctx, () => {
        const f = pulse(t, ts - .04, ts + .14); if (f > 0) FX.blob(ctx, ox, oy - S * .16, S * .4, th.core, .75 * f);
        if (lt < 1) FX.softRing(ctx, ox, oy - S * .16, S * lerp(.08, .42, E.outCubic(lt)), S * .03 * (1 - lt) + 1, th.glow, .7 * (1 - lt));
      });
      frags.forEach(f => {
        const s = f.s, c = Math.cos(s.ang), sn = Math.sin(s.ang), x0 = ox + c * s.len * f.u, y0 = oy + sn * s.len * f.u;
        const fa = Math.atan2(y0 - (oy - S * .2), x0 - ox) + f.da;   // fly away from the cluster centre
        const x = clamp(x0 + Math.cos(fa) * f.sp * S * e, S * .06, S * .94), y = clamp(y0 + Math.sin(fa) * f.sp * S * e + S * .16 * lt * lt, S * .06, S * .94);
        const a = 1 - E.inQuad(lt), rot = s.ang + f.spin * lt, L = f.len * (1 - .45 * lt);
        crystal(ctx, x - Math.cos(rot) * L / 2, y - Math.sin(rot) * L / 2, rot, L, f.w * (1 - .3 * lt), C, a, .6, 0);
        if (f.gl) FX.add(ctx, () => glint(ctx, x, y, S * .03 * (.5 + .5 * Math.sin(lt * 20 + f.u * 9)), '#ffffff', a));
      });
    }
    // mist in front
    const mA = seg(t, .12, .3) * (1 - seg(t, .68, 1));
    if (mA > 0) {
      const mp = mist.map(m => ({ x: ox + (m.x + m.dx * t) * S, y: oy + m.y * S - t * S * .04, r: m.r * S * (1 + .6 * t), sd: m.sd, ph: m.ph + t * 2 }));
      cloudLayer(ctx, mp, { k: 1, col: mix(th.main, th.core, .35), a: .26 * mA, amp: .3 });
      cloudLayer(ctx, mp, { k: .6, dy: -.15, col: th.core, a: .28 * mA, amp: .3 });
    }
    FX.add(ctx, () => glitter.forEach(g => { const a = pulse(t, g.tw - .07, g.tw + .07); if (a > 0) glint(ctx, ox + g.x * S, oy + g.y * S, g.sz * S * (.6 + .4 * a), '#ffffff', a, g.rot); }));
  }
});

/* =====================================================================
   4. blizzard 吹雪 — snow & ice shards spiral inward, frost bloom
   ===================================================================== */
FX.effect({
  id: 'blizzard', name: '吹雪', cat: CAT, frames: 28, themes: ['ice', 'wind', 'neutral'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sy = .6;
    const snow = FX.particles(rng, 130, r => ({ a0: r() * TAU, r0: r.range(.14, .46), t0: r.range(-.12, .52), life: r.range(.22, .36), spin: r.range(.5, .8) * TAU, sz: r.range(.006, .016), z: r.range(-.15, .12) }));
    const shards = FX.particles(rng, 18, r => ({ a0: r() * TAU, r0: r.range(.2, .42), t0: r.range(-.08, .45), life: r.range(.25, .35), spin: r.range(.45, .7) * TAU, len: r.range(.04, .07), rs: r.range(5, 10) * r.sign(), r1: r() * TAU }));
    const arcs = FX.particles(rng, 18, r => ({ a0: r() * TAU, r: r.range(.14, .45), span: r.range(1.2, 2.4), sp: r.range(1.3, 2.1) * TAU, w: r.range(.016, .04), yo: r.range(-.19, .12), t0: r.range(-.1, .5), life: r.range(.25, .4), c: r() < .5 }));
    const mistB = FX.particles(rng, 5, r => ({ a0: r() * TAU, r: r.range(.22, .4), span: r.range(2, 3), sp: r.range(1, 1.5) * TAU, yo: r.range(-.08, .08) }));
    const burst = FX.particles(rng, 22, r => ({ a: r() * TAU, sp: r.range(.18, .4), len: r.range(.03, .055), rs: r.range(-8, 8), w: r.range(.008, .014) }));
    const tw = FX.particles(rng, 16, r => ({ a: r() * TAU, d: r.range(.1, .4), tw: r.range(.76, .94), sz: r.range(.018, .032) }));
    const tb = .7, C = { lit: mix(th.main, th.core, .5), shade: mix(th.edge, th.main, .3), hi: '#ffffff', rim: th.core, ridge: '#ffffff' };
    const shrinkAt = tt => 1 - .82 * E.inQuad(seg(tt, .3, tb)), shrink = shrinkAt(t);
    const orbit = (a0, r0, t0, life, spin, q) => { const tt = t0 + q * life, rr = r0 * S * (1 - .3 * q) * shrinkAt(tt), an = a0 + spin * q + tt * TAU * 1.6; return [cx + Math.cos(an) * rr, cy + Math.sin(an) * rr * sy, Math.sin(an)]; };
    const pre = t < tb + .03;

    FX.add(ctx, () => FX.blob(ctx, cx, cy, S * .42 * shrink, th.glow, .25 * seg(t, 0, .3) * (1 - seg(t, tb, .9))));
    // swirling snow-mist bands
    if (pre) mistB.forEach(m => { const an = m.a0 + m.sp * t, r = m.r * S * shrink; ellArc(ctx, cx, cy + m.yo * S * shrink, r, sy, an, an + m.span, S * .07 * shrink, th.core, .13 * seg(t, -.1, .2)); });
    // wind ribbons
    arcs.forEach(a => {
      const q = (t - a.t0) / a.life; if (q <= 0 || q >= 1 || !pre) return;
      const al = Math.sin(q * Math.PI), an = a.a0 + a.sp * t, r = a.r * S * shrink * (1 - .2 * q);
      FX.add(ctx, () => ellArc(ctx, cx, cy + a.yo * S * shrink, r, sy, an, an + a.span, a.w * S * 2.4, th.glow, .3 * al));
      ellArc(ctx, cx, cy + a.yo * S * shrink, r, sy, an, an + a.span, a.w * S, a.c ? th.core : mix(th.main, th.core, .4), .75 * al);
    });
    // snow (back to front by depth sign)
    snow.forEach(p => {
      const q = (t - p.t0) / p.life; if (q <= 0 || q >= 1) return;
      const zo = p.z * S * shrink, [x, y1, d] = orbit(p.a0, p.r0, p.t0, p.life, p.spin, q), [x0, y01] = orbit(p.a0, p.r0, p.t0, p.life, p.spin, Math.max(0, q - .07)), y = y1 + zo, y0 = y01 + zo;
      const a = Math.min(1, q * 6) * (1 - seg(q, .85, 1)) * (.55 + .45 * d) * (1 - seg(t, tb - .05, tb + .01)), sz = p.sz * S * (1 + .35 * d);
      if (a <= 0) return;
      spark(ctx, x, y, x - x0, y - y0, Math.hypot(x - x0, y - y0), sz * 1.3, th.main, .5 * a);
      FX.circle(ctx, x, y, sz * .75, th.core, a);
    });
    shards.forEach(p => {
      const q = (t - p.t0) / p.life; if (q <= 0 || q >= 1) return;
      const [x, y, d] = orbit(p.a0, p.r0, p.t0, p.life, p.spin, q), a = Math.min(1, q * 5) * (1 - seg(q, .85, 1)) * (1 - seg(t, tb - .05, tb + .01)), L = p.len * S * (1 + .3 * d), rot = p.r1 + p.rs * q;
      if (a <= 0) return;
      crystal(ctx, x - Math.cos(rot) * L / 2, y - Math.sin(rot) * L / 2, rot, L, L * .22, C, a, .6, 0);
    });
    // compression + frost bloom
    FX.add(ctx, () => {
      const kc = seg(t, .45, tb); if (t < tb + .04) FX.blob(ctx, cx, cy, S * .1 * (.4 + kc), th.core, .7 * kc);
      const f = pulse(t, tb - .04, tb + .12); if (f > 0) { FX.blob(ctx, cx, cy, S * .42, th.core, .75 * f); FX.star(ctx, cx, cy, S * .45 * f, '#ffffff', .8 * f, 4, .05, .4); }
      const kr = seg(t, tb, .92); if (kr > 0 && kr < 1) { FX.softRing(ctx, cx, cy, S * lerp(.06, .44, E.outCubic(kr)), S * .035 * (1 - kr) + 1, th.glow, .7 * (1 - kr)); ellLine(ctx, cx, cy, S * lerp(.05, .4, E.outCubic(kr)), 1, S * .006 * (1 - kr) + .5, th.core, .8 * (1 - kr)); }
    });
    const kb = seg(t, tb, tb + .12), bf = 1 - seg(t, .82, 1);
    if (kb > 0 && bf > 0) {
      const Rb = S * .24 * E.outBack(kb), rot = .2 + t * .6;
      FX.add(ctx, () => { FX.blob(ctx, cx, cy, Rb * 1.5, th.glow, .45 * bf); snowflake(ctx, cx, cy, Rb, rot, S * .028, th.glow, .35 * bf); });
      for (let i = 0; i < 6; i++) { const an = rot + i * TAU / 6; crystal(ctx, cx + Math.cos(an) * Rb * .12, cy + Math.sin(an) * Rb * .12, an, Rb * .95, Rb * .13, C, bf, .62, 0); crystal(ctx, cx, cy, an + TAU / 12, Rb * .5, Rb * .09, C, bf, .6, 0); }
      FX.add(ctx, () => { snowflake(ctx, cx, cy, Rb * 1.05, rot, S * .008, '#ffffff', .85 * bf); FX.star(ctx, cx, cy, Rb * .3, '#ffffff', bf, 6, .45, rot); });
    }
    const lb = seg(t, tb, 1);
    if (lb > 0 && lb < 1) burst.forEach(b => {
      const d = S * .05 + b.sp * S * E.outCubic(lb), x = cx + Math.cos(b.a) * d, y = cy + Math.sin(b.a) * d * .85, rot = b.a + b.rs * lb, L = b.len * S;
      crystal(ctx, x - Math.cos(rot) * L / 2, y - Math.sin(rot) * L / 2, rot, L, b.w * S, C, 1 - E.inQuad(lb), .6, 0);
    });
    FX.add(ctx, () => tw.forEach(g => { const a = pulse(t, g.tw - .06, g.tw + .06); if (a > 0) glint(ctx, cx + Math.cos(g.a) * g.d * S, cy + Math.sin(g.a) * g.d * S * .8, g.sz * S, '#ffffff', a); }));
  }
});

/* =====================================================================
   5. thunder 落雷 — lightning strikes from the top edge to the centre
   ===================================================================== */
FX.effect({
  id: 'thunder', name: '落雷', cat: CAT, frames: 20, themes: ['thunder', 'dark', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 13 + 9;
    const px = cx, py = cy + S * .16, x0 = cx + rng.range(-.12, .12) * S, y0 = S * .025;
    const bolts = [0, 1, 2].map(() => FX.bolt(rng, x0 + rng.range(-.04, .04) * S, y0, px + rng.range(-.01, .01) * S, py, { depth: 7, rough: .2, branch: .5 }));
    const sparks = FX.particles(rng, 24, r => ({ a: -Math.PI / 2 + r.range(-1.5, 1.5), sp: r.range(.5, 1.1), len: r.range(.03, .07), t0: r.range(.1, .17), g: r.range(1.2, 2.2), life: r.range(.25, .4) }));
    const puffs = FX.particles(rng, 6, (r, i) => ({ x: r.range(-.1, .1), y: r.range(-.04, 0), r: r.range(.05, .08), sd: sd + i * 5, ph: r() * 9 }));
    const W = S * .013;
    const st = o.frame;
    let bi = -1, ba = 0, flash = 0;
    if (t >= .09 && t < .2) { bi = 0; ba = 1; flash = 1; } else if (t >= .2 && t < .27) { bi = 1; ba = .85; flash = .55; } else if (t >= .33 && t < .44) { bi = 2; ba = .65; flash = .35; }
    const decay = 1 - seg(t, .1, .8);

    // scorch smoke (under)
    const smA = seg(t, .25, .4) * (1 - seg(t, .7, 1));
    if (smA > 0) { const ss = seg(t, .25, 1), pp = puffs.map(p => ({ x: px + p.x * S * (1 + ss), y: py + p.y * S - ss * S * .14, r: p.r * S * (.8 + ss * .8), sd: p.sd, ph: p.ph + t * 3 })); smokeLayers(ctx, pp, th, 1, .6 * smA); }
    FX.add(ctx, () => {
      // anticipation: glow at the top + stepped leader
      if (t < .12) {
        const k = seg(t, 0, .1); FX.blob(ctx, x0, y0 + S * .03, S * .22, th.glow, .35 + .3 * k);
        const m = bolts[0].main, n = Math.max(2, Math.floor(m.length * (.25 + .45 * k)));
        FX.polyline(ctx, m.slice(0, n), W * 2.2, th.glow, .3); FX.polyline(ctx, m.slice(0, n), W * .7, th.core, .6);
      }
      // ground glow and rings
      ellBlob(ctx, px, py, S * .3, .4, th.glow, .7 * decay * seg(t, .08, .12));
      const k1 = seg(t, .1, .42); if (k1 > 0 && k1 < 1) { ellRing(ctx, px, py, S * lerp(.04, .4, E.outCubic(k1)), S * .035 * (1 - k1) + 1, .3, th.main, .9 * (1 - k1)); ellLine(ctx, px, py, S * lerp(.04, .38, E.outCubic(k1)), .3, S * .006 * (1 - k1) + .5, '#ffffff', 1 - k1); }
      const k2 = seg(t, .21, .55); if (k2 > 0 && k2 < 1) ellRing(ctx, px, py, S * lerp(.03, .3, E.outCubic(k2)), S * .025 * (1 - k2) + 1, .3, th.accent, .7 * (1 - k2));
      // flash
      if (flash > 0) {
        FX.blob(ctx, cx, cy, S * .56, th.glow, .3 * flash);
        FX.blob(ctx, px, py, S * .32, th.core, .85 * flash);
        FX.blob(ctx, (x0 + px) / 2, (y0 + py) / 2, S * .3, th.glow, .35 * flash);
        FX.star(ctx, px, py, S * .29 * flash, '#ffffff', .9 * flash, 4, .05);
        FX.star(ctx, px, py, S * .2 * flash, '#ffffff', .7 * flash, 4, .05, Math.PI / 4);
      }
      if (bi >= 0) {
        const b = bolts[bi]; boltDraw(ctx, b.main, W * (bi === 2 ? .7 : 1), th, ba);
        b.branches.forEach(br => boltDraw(ctx, br, W * .5, th, ba * .8));
        FX.blob(ctx, px, py, S * .12, '#ffffff', ba);
      } else if (t > .27 && t < .33) FX.blob(ctx, px, py, S * .18, th.core, .6);
      // flying sparks
      sparks.forEach(p => {
        const q = (t - p.t0) / p.life; if (q <= 0 || q >= 1) return;
        const vx = Math.cos(p.a) * p.sp, vy = Math.sin(p.a) * p.sp, tt = q * p.life;
        const x = px + vx * S * tt, y = py + (vy * tt + p.g * tt * tt) * S;
        spark(ctx, x, y, vx, vy + 2 * p.g * tt, p.len * S * (1 - q * .5), S * .009, q < .5 ? '#ffffff' : th.main, 1 - q);
      });
      // after-flicker: little arcs crawling at the impact point
      const af = (1 - seg(t, .3, .88)) * seg(t, .12, .2) * (st % 2 ? 1 : .45);
      if (af > 0) for (let j = 0; j < 3; j++) {
        const a1 = hash(st, j * 3, sd) * TAU, a2 = a1 + (hash(st, j * 3 + 1, sd) - .5) * 2.4, r1 = S * (.04 + .14 * hash(st, j * 3 + 2, sd)), r2 = S * (.05 + .16 * hash(j, st * 3, sd));
        const pts = jag(px + Math.cos(a1) * r1, py + Math.sin(a1) * r1 * .35, px + Math.cos(a2) * r2, py + Math.sin(a2) * r2 * .35 - S * .03, 7, S * .03, sd + j, st);
        boltDraw(ctx, pts, W * .45, th, af);
      }
      if (t > .1) FX.blob(ctx, px, py, S * .1, th.core, .5 * decay);
    });
  }
});

/* =====================================================================
   6. chain_lightning 雷撃 — arcs crawl around an electric sphere
   ===================================================================== */
FX.effect({
  id: 'chain_lightning', name: '雷撃', cat: CAT, frames: 24, themes: ['thunder', 'dark', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 101 + 7, st = o.frame;
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return v.map(x => x / n); };
    const arcs = FX.particles(rng, 9, r => {
      const ax = norm([r.gauss(), r.gauss(), r.gauss() + .01]), u = norm(cross(Math.abs(ax[0]) < .9 ? [1, 0, 0] : [0, 1, 0], ax)), v = cross(ax, u);
      return { u, v, s0: r() * TAU, span: r.range(1.2, 2.4), sp: r.range(2.5, 5) * r.sign(), lift: r.range(.08, .3) };
    });
    const inner = FX.particles(rng, 4, (r, i) => ({ a: i / 4 * TAU + r.range(-.4, .4), sp: r.range(2, 4) * r.sign() }));
    const conv = FX.particles(rng, 14, (r, i) => ({ a: i / 14 * TAU + r.range(-.2, .2), d: r.range(.24, .34) }));
    const out = FX.particles(rng, 18, r => ({ a: r() * TAU, sp: r.range(.25, .42), len: r.range(.04, .08) }));
    const Rm = S * .16, td = .76;
    const R = Rm * E.outBack(seg(t, .02, .17)) * (1 + .5 * E.outCubic(seg(t, td, .9))), sa = 1 - seg(t, td, .9);
    const act = seg(t, .12, .2) * (1 - seg(t, td - .02, td + .04));
    const W = S * .011;

    const arcPts = (A, i) => {
      const m = 16, pts = [];
      for (let j = 0; j <= m; j++) {
        const k = j / m, s = A.s0 + A.sp * t + A.span * k, inner = j > 0 && j < m;
        const rad = R * (1 + A.lift * Math.sin(Math.PI * k) + (inner ? (hash(j, i * 31 + st * 7, sd) - .5) * .2 : 0));
        const X = (Math.cos(s) * A.u[0] + Math.sin(s) * A.v[0]) * rad, Y = (Math.cos(s) * A.u[1] + Math.sin(s) * A.v[1]) * rad, Z = Math.cos(s) * A.u[2] + Math.sin(s) * A.v[2];
        const jx = inner ? (hash(j, i * 31 + st * 7, sd + 1) - .5) * S * .025 : 0, jy = inner ? (hash(j, i * 31 + st * 7, sd + 2) - .5) * S * .025 : 0;
        pts.push([cx + X + jx, cy + Y + jy, Z]);
      }
      return pts;
    };
    const runs = (pts, front) => { const out = []; let cur = []; pts.forEach(p => { if ((p[2] >= 0) === front) cur.push(p); else { if (cur.length > 1) out.push(cur); cur = []; } }); if (cur.length > 1) out.push(cur); return out; };
    const all = arcs.map((A, i) => ({ pts: arcPts(A, i), on: hash(i, st, sd + 5) > .22, a: .65 + .35 * hash(i, st, sd + 6) }));

    FX.add(ctx, () => {
      const kc = seg(t, -.05, .16);
      if (kc < 1) conv.forEach(c => { const d = c.d * S * (1 - E.inQuad(kc)) + R; spark(ctx, cx + Math.cos(c.a) * d, cy + Math.sin(c.a) * d, -Math.cos(c.a), -Math.sin(c.a), S * .065, S * .01, th.main, Math.sin(kc * Math.PI)); });
      if (R <= 1) return;
      FX.blob(ctx, cx, cy, R * 2.6, th.glow, .32 * sa);
      if (act > 0) all.forEach(A => { if (A.on) runs(A.pts, false).forEach(r => { FX.polyline(ctx, r, W * 2, th.glow, .25 * act * A.a); FX.polyline(ctx, r, W * .7, th.main, .55 * act * A.a); }); });
      const g = ctx.createRadialGradient(cx - R * .25, cy - R * .3, 0, cx, cy, R * 1.06);
      g.addColorStop(0, rgba(th.core, .6 * sa)); g.addColorStop(.45, rgba(th.main, .22 * sa)); g.addColorStop(.82, rgba(th.edge, .4 * sa)); g.addColorStop(.95, rgba(th.main, .8 * sa)); g.addColorStop(1, rgba(th.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, TAU); ctx.fill();
      FX.blob(ctx, cx, cy, R * (.45 + .1 * hash(st, 1, sd)), '#ffffff', .75 * sa);
      if (act > 0) inner.forEach((f, q) => {             // plasma filaments inside the sphere
        const a = f.a + f.sp * t, pts = jag(cx, cy, cx + Math.cos(a) * R * .9, cy + Math.sin(a) * R * .9, 6, R * .25, sd + 40 + q, st);
        FX.polyline(ctx, pts, W * .9, th.main, .6 * act); FX.polyline(ctx, pts, W * .35, '#ffffff', .8 * act);
      });
      if (act > 0) {
        all.forEach(A => { if (A.on) runs(A.pts, true).forEach(r => boltDraw(ctx, r, W, th, act * A.a)); });
        if (t > .22 && t < td) {                                 // arcs jumping off the sphere
          const n = 1 + Math.floor(hash(st, 5, sd) * 2.6);
          for (let q = 0; q < n; q++) {
            const ph = hash(st, q + 9, sd) * TAU, rr = S * (.3 + .13 * hash(st, q + 19, sd)), rg = FX.rng(o.seed * 977 + st * 13 + q);
            const b = FX.bolt(rg, cx + Math.cos(ph) * R * .95, cy + Math.sin(ph) * R * .95, cx + Math.cos(ph + .25) * rr, cy + Math.sin(ph + .25) * rr, { depth: 5, rough: .3, branch: .4 });
            boltDraw(ctx, b.main, W * .7, th, act); b.branches.forEach(br => boltDraw(ctx, br, W * .4, th, act * .7));
            glint(ctx, cx + Math.cos(ph + .25) * rr, cy + Math.sin(ph + .25) * rr, S * .035, '#ffffff', act);
          }
        }
      }
      const kd = seg(t, td - .02, td + .2);
      if (kd > 0 && kd < 1) {
        const f = pulse(t, td - .04, td + .1); FX.blob(ctx, cx, cy, S * .45, th.core, .8 * f); FX.star(ctx, cx, cy, S * .44 * f, '#ffffff', f, 4, .05, .3);
        FX.softRing(ctx, cx, cy, S * lerp(.15, .45, E.outCubic(kd)), S * .03 * (1 - kd) + 1, th.main, .8 * (1 - kd));
        out.forEach(p => { const d = Rm + p.sp * S * E.outCubic(kd) * .7; spark(ctx, cx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d, Math.cos(p.a), Math.sin(p.a), p.len * S * (1 - kd), S * .01, p.a > 3 ? th.core : th.accent, 1 - kd); });
      }
    });
  }
});

/* =====================================================================
   7. tornado 竜巻 — rotating funnel of wind streaks with debris
   ===================================================================== */
FX.effect({
  id: 'tornado', name: '竜巻', cat: CAT, frames: 28, themes: ['wind', 'nature', 'earth'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 7 + 2, sy = .28, NL = 13;
    const gy = cy + S * .31, ty = cy - S * .33;
    const streaks = FX.particles(rng, NL * 3, (r, i) => ({ lv: Math.floor(i / 3) / (NL - 1) + r.range(-.03, .03), a0: r() * TAU, span: r.range(1.3, 2.5), w: r.range(.6, 1.2), c: r() < .45, rj: r.range(.86, 1.16) }));
    const debris = FX.particles(rng, 20, (r, i) => ({ k0: r.range(0, .7), a0: r() * TAU, sp: r.range(.85, 1.25), leaf: i % 3 !== 0, sz: r.range(.022, .038), spin: r.range(4, 10) * r.sign(), ro: r.range(1.05, 1.35), rise: r.range(.25, .5), verts: rockVerts(r, 6), r0: r() * TAU }));
    const dust = FX.particles(rng, 10, (r, i) => ({ a: i / 10 * TAU + r.range(-.2, .2), d: r.range(.1, .22), r: r.range(.045, .075), sd: sd + i * 5, ph: r() * 9 }));
    const grow = E.outCubic(seg(t, .04, .32)), fade = 1 - seg(t, .72, .97), widen = 1 + .35 * seg(t, .7, 1);
    const rad = k => S * (.03 + .25 * Math.pow(k, 1.5)) * widen;
    const yk = k => lerp(gy, ty, k);
    const xk = k => cx + S * .055 * Math.sin(k * 2.8 + t * TAU * 1.2) * k + S * .012 * Math.sin(t * TAU * 2 + 1) * (1 - k);
    const rot = k => t * TAU * 2.4 * (1.4 - .5 * k);
    const dustC = mix(th.dark, '#9a8f80', .55), RC = { lit: mix(dustC, '#ffffff', .25), shade: mix(th.dark, dustC, .4), line: th.dark };

    FX.add(ctx, () => { ellBlob(ctx, cx, gy, S * .3, .3, th.glow, .35 * seg(t, 0, .15) * fade); const kr = seg(t, 0, .3); if (kr < 1) ellRing(ctx, cx, gy, S * lerp(.06, .4, E.outCubic(kr)), S * .03 * (1 - kr) + 1, sy, th.main, .7 * (1 - kr)); });
    const debrisPass = front => debris.forEach(d => {
      const k = d.k0 + d.rise * t; if (k > grow || k > 1) return;
      const an = d.a0 + rot(k) * d.sp * .8; if ((Math.sin(an) > 0) !== front) return;
      const fl = 1 + .3 * seg(t, .72, 1), r = rad(k) * d.ro * fl, x = xk(k) + Math.cos(an) * r, y = yk(k) + Math.sin(an) * r * sy;
      const a = fade * clamp((.9 - k) * 8) * (front ? 1 : .6), sz = d.sz * S * (front ? 1.1 : .85);
      if (a <= 0) return;
      if (d.leaf) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(d.r0 + d.spin * t); ctx.scale(1, .35 + .65 * Math.abs(Math.sin(d.spin * t * 1.3 + d.r0)));
        ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.quadraticCurveTo(0, -sz * .75, sz, 0); ctx.quadraticCurveTo(0, sz * .75, -sz, 0);
        ctx.fillStyle = rgba(mix(th.edge, th.accent, .45), a); ctx.fill(); ctx.strokeStyle = rgba(th.dark, a * .9); ctx.lineWidth = Math.max(1, sz * .1); ctx.stroke(); ctx.lineWidth = Math.max(1, sz * .12); ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.lineTo(sz * .8, 0); ctx.stroke(); ctx.restore();
      } else rock(ctx, x, y, d.r0 + d.spin * t, sz * .6, d.verts, RC, a);
    });
    const arcPass = front => streaks.forEach(s => {
      const k = s.lv; if (k < 0 || k > grow) return;
      const y = yk(k), x = xk(k), r = rad(k) * s.rj * (1 + .15 * seg(k, .8, 1)), a = s.a0 + rot(k), w = S * (.006 + .02 * k) * s.w;
      const al = fade * Math.min(1, (grow - k) * 8 + .2) * (1 - .5 * seg(k, .9, 1));
      if (front) { ctx.save(); ctx.beginPath(); ctx.rect(0, y, o.W, o.H); ctx.clip(); FX.add(ctx, () => ellArc(ctx, x, y, r, sy, a, a + s.span, w * 2.2, th.glow, .25 * al)); ellArc(ctx, x, y, r, sy, a, a + s.span, w, s.c ? th.core : th.main, .9 * al); ctx.restore(); }
      else ellArc(ctx, x, y, r, sy, a, a + s.span, w * .8, th.edge, .5 * al);
    });
    debrisPass(false);
    arcPass(false);
    // funnel body
    if (grow > .02) {
      const L = [], Rr = [], n = 20;
      for (let i = 0; i <= n; i++) { const k = grow * i / n; L.push([xk(k) - rad(k), yk(k)]); Rr.push([xk(k) + rad(k), yk(k)]); }
      pathPts(ctx, L.concat(Rr.reverse()), true); ctx.fillStyle = rgba(mix(th.main, th.edge, .45), .18 * fade); ctx.fill();
      FX.add(ctx, () => { for (let i = 0; i <= 10; i++) { const k = grow * i / 10; ellBlob(ctx, xk(k), yk(k), rad(k) * 1.1, .55, th.glow, .07 * fade); } });
    }
    // dust swirl at the base
    const dA = seg(t, .02, .2) * (1 - seg(t, .7, .98));
    if (dA > 0) {
      const pp = dust.map(d => { const an = d.a + t * 5; return { x: cx + Math.cos(an) * d.d * S * widen, y: gy + Math.sin(an) * d.d * S * .3 - S * .02, r: d.r * S * (1 + .4 * seg(t, .5, 1)), sd: d.sd, ph: d.ph + t * 3 }; });
      cloudLayer(ctx, pp, { k: 1, col: dustC, a: .55 * dA });
      cloudLayer(ctx, pp, { k: .65, dx: -.12, dy: -.22, col: mix(dustC, '#ffffff', .3), a: .5 * dA });
    }
    arcPass(true);
    debrisPass(true);
    // loose swirling cloud at the top softens the funnel rim
    if (grow > .9) { const k = 1, a = rot(1) * .8; for (let j = 0; j < 3; j++) ellArc(ctx, xk(k), yk(k) - S * .01 * j, rad(k) * (1.12 + j * .1), sy * .9, a + j * 2.1, a + j * 2.1 + 2.2, S * .035, j === 1 ? th.core : th.main, .3 * fade * seg(grow, .9, 1)); }
  }
});

/* =====================================================================
   8. wind_cutter 風刃 — three spinning crescent blades slice through
   ===================================================================== */
FX.effect({
  id: 'wind_cutter', name: '風刃', cat: CAT, frames: 20, themes: ['wind', 'neutral', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const blades = [0, 1, 2].map(i => ({ t0: i * .1, dur: .68, y0: (i - 1) * .24 + rng.range(-.03, .03), y1: -(i - 1) * .16 + rng.range(-.03, .03), cyo: rng.range(-.05, .05), spin: rng.range(2.2, 2.8), r: rng.range(.12, .135), sa: [-.75, .1, .8][i] + rng.range(-.1, .1) }));
    const wisps = FX.particles(rng, 14, r => ({ b: r.int(0, 2), u: r.range(.12, .9), off: r.range(-.1, .1), life: r.range(.24, .36), cr: r.range(.03, .055), dir: r.sign(), rot: r() * TAU, turns: r.range(1, 1.8) }));
    const B = (b, u) => { const P0 = [S * .2, cy + b.y0 * S], P1 = [cx, cy + b.cyo * S], P2 = [S * .8, cy + b.y1 * S], v = 1 - u; return [v * v * P0[0] + 2 * u * v * P1[0] + u * u * P2[0], v * v * P0[1] + 2 * u * v * P1[1] + u * u * P2[1]]; };
    const uOf = lt => lt * .8 + .2 * E.inOutQuad(lt);

    const drawBlade = (b, lt) => {
      if (lt <= 0 || lt >= 1) return;
      const u = uOf(lt), [x, y] = B(b, u), [x2, y2] = B(b, Math.min(1, u + .02)), dir = Math.atan2(y2 - y, x2 - x);
      const a = Math.min(1, lt * 7) * (1 - seg(lt, .7, 1)), r = b.r * S * (.4 + .6 * E.outBack(Math.min(1, lt * 3.5))), rot = b.spin * TAU * lt;
      ctx.save(); ctx.translate(x, y); ctx.rotate(dir); ctx.scale(1, .8);
      FX.add(ctx, () => {
        FX.softRing(ctx, 0, 0, r * .95, r * .25, th.glow, .22 * a);
        for (let j = 3; j >= 1; j--) FX.arcSlash(ctx, 0, 0, r, rot - j * .5, rot - j * .5 + 3.5, r * .46, th.main, .16 * a, .5);
        FX.arcSlash(ctx, 0, 0, r, rot - .1, rot + 3.6, r * .7, th.glow, .45 * a, .5);
        FX.arcSlash(ctx, 0, 0, r, rot, rot + 3.5, r * .46, th.main, .95 * a, .5);
        FX.arcSlash(ctx, 0, 0, r * 1.1, rot + .25, rot + 3.25, r * .16, '#ffffff', a, .5);
      });
      ctx.restore();
    };
    // slash marks through the centre
    FX.add(ctx, () => blades.forEach(b => {
      const tc = b.t0 + b.dur * .5, k = seg(t, tc - .02, tc + .34); if (k <= 0 || k >= 1) return;
      const ang = b.sa, L = S * .7, ext = E.outExpo(Math.min(1, k * 4)), wd = S * .05 * Math.pow(1 - k, 1.2);
      const sx = cx - Math.cos(ang) * L / 2, sy2 = cy - Math.sin(ang) * L / 2, pts = [];
      for (let i = 0; i <= 12; i++) { const q = i / 12 * ext; pts.push([sx + Math.cos(ang) * L * q, sy2 + Math.sin(ang) * L * q]); }
      const prof = q => Math.pow(Math.sin(Math.PI * q), .6);
      FX.ribbon(ctx, pts, q => wd * 2.6 * prof(q), th.glow, .4 * (1 - k));
      FX.ribbon(ctx, pts, q => wd * prof(q), th.main, 1 - k);
      FX.ribbon(ctx, pts, q => wd * .4 * prof(q), '#ffffff', 1 - k * .7);
      const f = pulse(t, tc - .03, tc + .08); if (f > 0) { FX.blob(ctx, cx, cy, S * .2, th.core, .6 * f); glint(ctx, cx, cy, S * .14 * f, '#ffffff', f, ang); }
    }));
    // wisps: curls of wind that unroll and vanish
    FX.add(ctx, () => wisps.forEach(w => {
      const b = blades[w.b], ts = b.t0 + b.dur * w.u, l = seg(t, ts, Math.min(ts + w.life, .97)); if (l <= 0 || l >= 1) return;
      const [bx, by] = B(b, uOf(w.u)), x = bx - S * .04 * l, y = by + w.off * S - S * .02 * l, n = 22, pts = [];
      const u1 = E.outQuad(Math.min(1, l * 1.6)), u0 = E.inQuad(l);
      for (let i = 0; i <= n; i++) { const q = lerp(u0, u1, i / n), an = w.rot + w.dir * q * w.turns * TAU, rr = w.cr * S * (1 - q * .75); pts.push([x + Math.cos(an) * rr + q * S * .05, y + Math.sin(an) * rr * .6]); }
      FX.ribbon(ctx, pts, q => S * .012 * Math.sin(Math.PI * q), th.main, .7 * (1 - l * .5));
      FX.ribbon(ctx, pts, q => S * .004 * Math.sin(Math.PI * q), '#ffffff', .8 * (1 - l));
    }));
    // blades with afterimages
    blades.forEach(b => drawBlade(b, (t - b.t0) / b.dur));
  }
});

/* =====================================================================
   9. water_splash 水流 — a torrent crashes down: crown splash, droplets, foam
   ===================================================================== */
FX.effect({
  id: 'water_splash', name: '水流', cat: CAT, frames: 26, themes: ['water', 'ice', 'poison'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 37 + 3;
    const px = cx, py = cy + S * .17, ti = .26;
    const P0 = [S * .14, S * .2], P1 = [S * .48, S * .1], P2 = [px, py - S * .05];
    const NPt = 13;
    const petals = FX.particles(rng, NPt, (r, i) => ({ a: i / NPt * TAU + r.range(-.15, .15), h: r.range(.18, .29), lean: r.range(.3, .55), w: r.range(.11, .14) }));
    const drops = FX.particles(rng, 38, r => ({ vx: r.range(-.62, .62), vy: r.range(1, 2.05), t0: r.range(.26, .34), sz: r.range(.01, .021) }));
    const foam = FX.particles(rng, 26, (r, i) => ({ a: i / 26 * TAU + r.range(-.08, .08), rf: r.range(.92, 1.08), r: r.range(.04, .055), sd: sd + i * 3, ph: r() * 9 }));
    const dome = FX.particles(rng, 11, (r, i) => ({ a: i / 11 * TAU + r.range(-.2, .2), d: r.range(.15, .75), r: r.range(.38, .55), sd: sd + 100 + i * 5, ph: r() * 9 }));
    const headP = FX.particles(rng, 6, (r, i) => ({ a: i / 6 * TAU + r.range(-.3, .3), d: r.range(.15, .45), r: r.range(.45, .62), sd: sd + 200 + i * 5, ph: r() * 9 }));
    const dashes = FX.particles(rng, 12, r => ({ u0: r(), off: r.range(-.35, .3), len: r.range(.05, .1), sp: r.range(1.2, 2) }));
    const bez = u => { const v = 1 - u; return [v * v * P0[0] + 2 * u * v * P1[0] + u * u * P2[0], v * v * P0[1] + 2 * u * v * P1[1] + u * u * P2[1]]; };
    const nrm = u => { const a = bez(Math.max(0, u - .01)), b = bez(Math.min(1, u + .01)), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [dy / d, -dx / d]; }; // points to the upper side
    const deep = mix(th.edge, th.dark, .2), body = th.main, hiC = mix(th.main, th.core, .65);
    const waterCloud = (pp, a) => {                       // cel water mass: deep → body → highlight → foam
      cloudLayer(ctx, pp, { k: 1, col: deep, a: .95 * a, amp: .3 });
      cloudLayer(ctx, pp, { k: .8, dx: -.06, dy: -.12, col: body, a: .95 * a, amp: .3 });
      cloudLayer(ctx, pp, { k: .45, dx: -.2, dy: -.3, col: hiC, a: .9 * a, amp: .3 });
      cloudLayer(ctx, pp, { k: .2, dx: -.3, dy: -.5, col: '#ffffff', a: .9 * a, amp: .3 });
    };

    // torrent: thick curving water jet with highlight bands and a foaming head
    const kh = seg(t, -.05, ti), uH = kh * .55 + .45 * kh * kh, uT = E.inQuad(seg(t, .12, .4));
    if (uH > uT + .01 && uT < .99) {
      const n = 30, Wm = S * .15;
      const at = shift => { const pts = []; for (let i = 0; i <= n; i++) { const u = lerp(uT, uH, i / n), p = bez(u), nn = nrm(u), wob = Math.sin(u * 14 - t * 30) * S * .01; pts.push([p[0] + nn[0] * (wob + shift), p[1] + nn[1] * (wob + shift)]); } return pts; };
      const wf = sc => k => Wm * sc * (.22 + .78 * Math.pow(k, .6));
      FX.add(ctx, () => FX.ribbon(ctx, at(0), wf(1.6), th.glow, .3));
      FX.ribbon(ctx, at(0), wf(1), deep, .95);
      FX.ribbon(ctx, at(Wm * .1), wf(.7), body, .95);
      FX.ribbon(ctx, at(Wm * .22), wf(.22), hiC, .9);
      FX.ribbon(ctx, at(Wm * .4), wf(.08), '#ffffff', .85);
      FX.add(ctx, () => dashes.forEach(d => { const u = lerp(uT, uH, (d.u0 + t * d.sp) % 1), p = bez(u), nn = nrm(u), q = bez(Math.max(0, u - .03)), w = (.1 + .9 * Math.pow((u - uT) / (uH - uT + 1e-6), .75)); FX.streak(ctx, q[0] + nn[0] * d.off * Wm * w, q[1] + nn[1] * d.off * Wm * w, Math.atan2(p[1] - q[1], p[0] - q[0]), d.len * S, S * .011, th.core, .7); }));
      const hp = bez(uH), hs = Wm * .55 * seg(t, -.02, .08) * (1 - seg(t, ti + .02, ti + .1));
      if (hs > 1) waterCloud(headP.map(h => ({ x: hp[0] + Math.cos(h.a) * h.d * hs, y: hp[1] + Math.sin(h.a) * h.d * hs, r: h.r * hs, sd: h.sd, ph: h.ph + t * 6 })), 1);
    }
    const kc = seg(t, ti, .8);
    // splash crown (back petals, water dome, front petals)
    if (kc > 0 && kc < 1) {
      const rb = S * (.05 + .16 * E.outCubic(kc)), gh = E.outCubic(seg(kc, 0, .3)) * (1 - E.inQuad(seg(kc, .4, 1)));
      const petal = p => {
        const bx = px + Math.cos(p.a) * rb, by = py + Math.sin(p.a) * rb * .32, h = p.h * S * gh, lean = p.lean * (.6 + .6 * kc);
        if (h < 2) return;
        const tip = [bx + Math.cos(p.a) * lean * h, by - h + Math.sin(p.a) * lean * h * .3], ctl = [bx + Math.cos(p.a) * lean * h * .1, by - h * .75], pts = [];
        for (let i = 0; i <= 12; i++) { const u = i / 12, v = 1 - u; pts.push([v * v * bx + 2 * u * v * ctl[0] + u * u * tip[0], v * v * by + 2 * u * v * ctl[1] + u * u * tip[1]]); }
        const w = p.w * S * (1 - kc * .45), back = Math.sin(p.a) < 0, sh = pts.map(q => [q[0] - w * .1, q[1] - w * .05]), hl = pts.map(q => [q[0] - w * .22, q[1]]);
        FX.ribbon(ctx, pts, k => w * (1 - k * .8) * Math.min(1, .7 + k * 4), back ? mix(deep, th.dark, .3) : deep, .95);
        FX.ribbon(ctx, sh, k => w * .62 * (1 - k * .85), back ? deep : body, .95);
        if (!back) FX.ribbon(ctx, hl, k => w * .16 * Math.sin(Math.PI * k), hiC, .9);
        FX.circle(ctx, tip[0], tip[1], S * .014 * (1 - kc * .4), back ? body : hiC, .95);
      };
      petals.filter(p => Math.sin(p.a) < 0).forEach(petal);
      const Rd = S * .2 * E.outCubic(seg(t, ti - .02, ti + .12)) * (1 - .75 * E.inQuad(seg(t, .4, .78)));
      if (Rd > 1) waterCloud(dome.map(d => ({ x: px + Math.cos(d.a) * d.d * Rd * 1.2, y: py - S * .03 + Math.sin(d.a) * d.d * Rd * .45 - Rd * .15, r: d.r * Rd * .75, sd: d.sd, ph: d.ph + t * 5 })), 1);
      petals.filter(p => Math.sin(p.a) >= 0).forEach(petal);
    }
    // foam ring
    const kf = seg(t, ti, .95), fa = 1 - seg(t, .6, .95);
    if (kf > 0 && fa > 0) {
      const rf = S * (.1 + .26 * E.outCubic(kf)), pp = foam.map(f => ({ x: px + Math.cos(f.a) * rf * f.rf, y: py + Math.sin(f.a) * rf * f.rf * .3, r: f.r * S * (1 - kf * .55), sd: f.sd, ph: f.ph + t * 4 }));
      cloudLayer(ctx, pp, { k: 1.15, col: body, a: .8 * fa, amp: .32 });
      cloudLayer(ctx, pp, { k: .8, dy: -.18, col: th.core, a: .95 * fa, amp: .32 });
      for (let j = 0; j < 2; j++) { const kr = seg(t, .42 + j * .14, 1); if (kr > 0 && kr < 1) ellLine(ctx, px, py, S * lerp(.14, .45, E.outCubic(kr)), .3, S * .007 * (1 - kr) + .5, body, .75 * (1 - kr)); }
    }
    // droplets
    drops.forEach(d => {
      const tt = t - d.t0; if (tt <= 0) return;
      const x = px + d.vx * S * tt, y = py - S * .04 + (-d.vy * tt + 4 * tt * tt) * S, vy = -d.vy + 8 * tt;
      if (y > py + S * .06 || tt > .7) return;
      const a = 1 - seg(tt, .4, .7), r = d.sz * S;
      spark(ctx, x, y, d.vx, vy, r * 3.2, r * 1.7, body, .9 * a); FX.circle(ctx, x, y, r * .85, deep, a); FX.circle(ctx, x - r * .1, y - r * .1, r * .65, body, a); FX.circle(ctx, x - r * .3, y - r * .3, r * .3, '#ffffff', a);
    });
    FX.add(ctx, () => { const f = pulse(t, ti - .03, ti + .12); if (f > 0) { ellBlob(ctx, px, py, S * .36, .5, th.glow, .6 * f); glint(ctx, px, py - S * .1, S * .22 * f, '#ffffff', f); } });
  }
});

/* =====================================================================
   10. rock_burst 岩石 — stone spikes erupt, rocks fly, dust rolls
   ===================================================================== */
FX.effect({
  id: 'rock_burst', name: '岩石', cat: CAT, frames: 24, themes: ['earth', 'fire', 'nature'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 29 + 4, st = o.frame;
    const gy = cy + S * .24;
    const stone = { lit: mix(th.main, th.core, .28), shade: mix(th.edge, th.dark, .3), hi: mix(th.main, th.core, .65), rim: th.dark, ridge: mix(th.main, th.core, .55), rimA: .95 };
    const RC = { lit: stone.lit, shade: stone.shade, line: th.dark };
    const defs = [[0, .56, .1, 0], [-.15, .42, .085, -.25], [.16, .43, .085, .22], [-.28, .28, .065, -.45], [.29, .29, .065, .42]];
    const spikes = defs.map((d, i) => ({ x: cx + (d[0] + rng.range(-.02, .02)) * S, h: d[1] * S * rng.range(.92, 1.04), w: d[2] * S, ang: -Math.PI / 2 + d[3] + rng.range(-.06, .06), t0: .12 + i * .025, skew: rng.range(-.3, .3), bands: [rng.range(.22, .35), rng.range(.48, .6)] }));
    const chunks = FX.particles(rng, 18, r => ({ x: r.range(-.28, .28), vx: r.range(-.6, .6), vy: r.range(1.1, 2.05), t0: r.range(.12, .2), sz: r.range(.022, .045), rot: r() * TAU, spin: r.range(-12, 12), verts: rockVerts(r, r.int(5, 7)) }));
    const dust = FX.particles(rng, 13, (r, i) => { const u = i / 12 - .5; return { x: u * .56 + r.range(-.02, .02), r: r.range(.06, .085) * (1.25 - Math.abs(u)), vx: u * .14, up: (1 - Math.abs(u) * 1.6) * r.range(.06, .12), t0: r.range(.13, .2), sd: sd + i * 5, ph: r() * 9 }; });
    const cracks = FX.particles(rng, 9, (r, i) => { const a = i / 9 * TAU + r.range(-.2, .2), len = r.range(.18, .32), pts = []; for (let j = 0; j <= 5; j++) { const d = len * j / 5, aa = a + (j ? r.range(-.25, .25) : 0); pts.push([Math.cos(aa) * d, Math.sin(aa) * d * .3]); } return pts; });
    const sink = i => E.inQuad(seg(t, .66 + i * .015, .86 + i * .015));
    const shake = t < .16 ? (hash(st, 1, sd) - .5) * S * .016 * seg(t, 0, .1) : 0;
    ctx.save(); ctx.translate(shake, 0);

    // ground cracks with magic glow
    const cA = seg(t, 0, .1) * (1 - seg(t, .7, .95)), cg = E.outCubic(seg(t, 0, .14));
    if (cA > 0) {
      const crk = (w, col, a) => { ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); cracks.forEach(pts => { const n = Math.max(2, Math.ceil(pts.length * cg)); pts.slice(0, n).forEach((p, i) => i ? ctx.lineTo(cx + p[0] * S, gy + p[1] * S) : ctx.moveTo(cx + p[0] * S, gy + p[1] * S)); }); ctx.stroke(); };
      ellBlob(ctx, cx, gy, S * .3, .3, th.dark, .35 * cA);
      crk(S * .014, th.dark, .9 * cA);
      const gl = cA * (1 - seg(t, .22, .5));
      FX.add(ctx, () => { ellBlob(ctx, cx, gy, S * .3, .3, th.glow, .5 * gl); crk(S * .012, th.glow, .5 * gl); crk(S * .005, th.accent, .9 * gl); });
    }
    // spikes (clipped at the ground line)
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, o.W, gy + S * .01); ctx.clip();
    spikes.slice().sort((a, b) => a.h - b.h).reverse().forEach((s, i) => {
      const g = E.outBack(seg(t, s.t0, s.t0 + .12)) * (1 - sink(i)); if (g <= 0) return;
      const c = Math.cos(s.ang), sn = Math.sin(s.ang), off = s.h * (1 - g), bx = s.x - c * off, by = gy + S * .02 - sn * off;
      crystal(ctx, bx, by, s.ang, s.h, s.w, stone, 1, .55, s.skew);
      ctx.strokeStyle = rgba(th.dark, .55); ctx.lineWidth = Math.max(1, S * .005); ctx.beginPath();
      s.bands.forEach(u => { const ww = s.w * (u < .55 ? 1 : .8) * .9, mx = bx + c * s.h * u, my = by + sn * s.h * u; ctx.moveTo(mx + sn * ww, my - c * ww); ctx.lineTo(mx - sn * ww * .2, my + c * ww * .2 + S * .01); ctx.lineTo(mx - sn * ww, my + c * ww); });
      ctx.stroke();
    });
    ctx.restore();
    // rubble at the base
    FX.add(ctx, () => { const f = pulse(t, .1, .3); if (f > 0) ellBlob(ctx, cx, gy, S * .4, .35, th.glow, .7 * f); });
    // flying chunks
    chunks.forEach(c => {
      const tt = t - c.t0; if (tt <= 0) return;
      const x = cx + c.x * S + c.vx * S * tt * .5, y = gy - (c.vy * tt - 3.2 * tt * tt) * S; if (y > gy + S * .03) return;
      const a = 1 - seg(tt, .45, .62);
      rock(ctx, x, y, c.rot + c.spin * tt, c.sz * S, c.verts, RC, a);
    });
    // dust (in front)
    const dA = seg(t, .13, .25) * (1 - seg(t, .72, 1));
    if (dA > 0) {
      const dk = seg(t, .13, 1), pp = dust.map(d => ({ x: cx + (d.x + d.vx * E.outCubic(dk)) * S, y: gy - S * .01 - E.outCubic(dk) * S * Math.max(0, d.up), r: d.r * S * (.5 + .8 * E.outCubic(dk)), sd: d.sd, ph: d.ph + t * 3 }));
      const dc = mix(th.dark, th.edge, .5);
      cloudLayer(ctx, pp, { k: 1, col: dc, a: .8 * dA });
      cloudLayer(ctx, pp, { k: .74, dx: -.1, dy: -.18, col: mix(th.edge, th.main, .45), a: .8 * dA });
      cloudLayer(ctx, pp, { k: .4, dx: -.24, dy: -.36, col: mix(th.main, th.core, .3), a: .75 * dA });
    }
    ctx.restore();
  }
});

/* =====================================================================
   11. holy_cross 聖光 — pillar of light, radiant cross, rings and feathers
   ===================================================================== */
FX.effect({
  id: 'holy_cross', name: '聖光', cat: CAT, frames: 28, themes: ['holy', 'neutral', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const gy = cy + S * .3, ccy = cy - S * .02;
    const feathers = FX.particles(rng, 9, r => ({ x: r.range(-.32, .32), y0: r.range(-.42, -.2), sp: r.range(.25, .4), sw: r.range(.03, .07), ph: r() * TAU, sz: r.range(.05, .075), t0: r.range(.24, .38), rot0: r.range(-.6, .6) }));
    const motes = FX.particles(rng, 26, r => ({ a: r() * TAU, rr: r.range(.05, .3), sp: r.range(.25, .5), t0: r.range(.2, .6), life: r.range(.3, .4), sz: r.range(.012, .024) }));
    const rays = FX.particles(rng, 16, (r, i) => ({ a: i / 16 * TAU + r.range(-.08, .08), len: r.range(.16, .27), w: r.range(.014, .026) }));
    const ticks = 24;
    const fadeAll = 1 - seg(t, .82, 1);

    // descending column
    const kd = E.inQuad(seg(t, -.03, .15)), fy = lerp(S * .06, gy, kd), cw = S * (.025 + .085 * E.outCubic(seg(t, .1, .26)) - .045 * seg(t, .28, .45)) * (1 - E.inQuad(seg(t, .55, .85)));
    if (cw > .5) FX.add(ctx, () => {
      const col = (w, a) => { const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0); g.addColorStop(0, rgba(th.glow, 0)); g.addColorStop(.3, rgba(th.main, .5 * a)); g.addColorStop(.5, rgba(th.core, a)); g.addColorStop(.7, rgba(th.main, .5 * a)); g.addColorStop(1, rgba(th.glow, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - w * .35, S * .04); ctx.lineTo(cx + w * .35, S * .04); ctx.lineTo(cx + w, fy); ctx.lineTo(cx - w, fy); ctx.closePath(); ctx.fill(); };
      col(cw * 2.6, .35); col(cw, .9); col(cw * .35, 1);
      ellBlob(ctx, cx, fy, cw * 2.5, .5, th.core, .7);
    });
    // golden magic circle on the ground
    const kr = E.outBack(seg(t, .12, .3)), rA = seg(t, .12, .2) * fadeAll * (1 - seg(t, .7, .95));
    if (rA > 0) FX.add(ctx, () => {
      const R = S * .3 * kr;
      ellBlob(ctx, cx, gy, R * 1.2, .3, th.glow, .45 * rA);
      ellLine(ctx, cx, gy, R, .3, S * .009, th.edge, .9 * rA); ellLine(ctx, cx, gy, R, .3, S * .004, th.core, rA);
      ellLine(ctx, cx, gy, R * .8, .3, S * .004, th.main, .9 * rA);
      ctx.strokeStyle = rgba(th.core, .9 * rA); ctx.lineWidth = S * .005; ctx.beginPath();
      for (let i = 0; i < ticks; i++) { const a = i / ticks * TAU + t * 1.5, c = Math.cos(a), s = Math.sin(a); ctx.moveTo(cx + c * R * .83, gy + s * R * .83 * .3); ctx.lineTo(cx + c * R * (i % 3 ? .9 : .97), gy + s * R * (i % 3 ? .9 : .97) * .3); }
      ctx.stroke();
    });
    // radiant cross / star
    const kc = E.outBack(seg(t, .2, .36)) * (1 - .75 * E.inQuad(seg(t, .66, .9))), cA = seg(t, .2, .24) * (1 - seg(t, .7, .92));
    const arm = (a, L, w, col, al) => { const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c; ctx.fillStyle = rgba(col, al); ctx.beginPath(); ctx.moveTo(cx + nx * w, ccy + ny * w); ctx.lineTo(cx + c * L, ccy + s * L); ctx.lineTo(cx - nx * w, ccy - ny * w); ctx.lineTo(cx - c * w * .5, ccy - s * w * .5); ctx.closePath(); ctx.fill(); };
    const arms = [[-Math.PI / 2, .3], [Math.PI / 2, .4], [0, .24], [Math.PI, .24]];
    if (cA > 0 && kc > 0) FX.add(ctx, () => {
      const rr = t * .5;
      FX.blob(ctx, cx, ccy, S * .38 * kc, th.glow, .5 * cA);
      rays.forEach(r => { const a = r.a + rr; FX.streak(ctx, cx + Math.cos(a) * S * .05, ccy + Math.sin(a) * S * .05, a, r.len * S * kc, r.w * S, th.main, .45 * cA); });
      ellLine(ctx, cx, ccy, S * .14 * kc, 1, S * .012, th.edge, .8 * cA); ellLine(ctx, cx, ccy, S * .14 * kc, 1, S * .005, th.core, cA);
      arms.forEach(([a, L]) => arm(a, L * S * kc * 1.12, S * .06 * kc, th.glow, .5 * cA));
    });
    if (cA > 0 && kc > 0) {                               // solid golden cross body (normal blend so it reads over the beam)
      arms.forEach(([a, L]) => arm(a, L * S * kc * 1.04, S * .042 * kc, th.edge, .95 * cA));
      for (let i = 0; i < 4; i++) arm(Math.PI / 4 + i * Math.PI / 2, S * .11 * kc, S * .02 * kc, th.edge, .9 * cA);
      arms.forEach(([a, L]) => arm(a, L * S * kc, S * .03 * kc, th.main, cA));
      for (let i = 0; i < 4; i++) arm(Math.PI / 4 + i * Math.PI / 2, S * .095 * kc, S * .012 * kc, th.main, cA);
      FX.add(ctx, () => { arms.forEach(([a, L]) => arm(a, L * S * kc * .9, S * .012 * kc, '#ffffff', cA)); FX.blob(ctx, cx, ccy, S * .08 * kc, '#ffffff', cA); });
    }
    // expanding golden rings
    FX.add(ctx, () => [.22, .34].forEach((t0, j) => { const k = seg(t, t0, t0 + .32); if (k <= 0 || k >= 1) return; const r = S * lerp(.06, .43 - j * .04, E.outCubic(k)); FX.softRing(ctx, cx, ccy, r, S * .03 * (1 - k) + 1, th.glow, .6 * (1 - k)); ellLine(ctx, cx, ccy, r, 1, S * .006 * (1 - k) + .5, th.core, 1 - k); }));
    // impact flash
    FX.add(ctx, () => { const f = pulse(t, .12, .3); if (f > 0) { FX.blob(ctx, cx, ccy, S * .4, th.core, .7 * f); FX.star(ctx, cx, ccy, S * .4 * f, '#ffffff', .8 * f, 4, .04); } });
    // feathers drifting down
    feathers.forEach(f => {
      const l = seg(t, f.t0, f.t0 + .6); if (l <= 0 || l >= 1) return;
      const x = cx + f.x * S + Math.sin(f.ph + l * 5) * f.sw * S, y = ccy + f.y0 * S + f.sp * S * l, a = Math.sin(l * Math.PI) * fadeAll, ang = f.rot0 + Math.sin(f.ph + l * 5) * .5;
      FX.add(ctx, () => FX.blob(ctx, x, y, f.sz * S * 1.1, th.glow, .4 * a));
      feather(ctx, x, y, ang, f.sz * S, th.core, th.edge, .95 * a);
    });
    // light motes rising from the circle
    FX.add(ctx, () => motes.forEach(m => { const l = (t - m.t0) / m.life; if (l <= 0 || l >= 1) return; const x = cx + Math.cos(m.a) * m.rr * S, y = gy + Math.sin(m.a) * m.rr * S * .3 - m.sp * S * l; glint(ctx, x, y, m.sz * S * (.7 + .3 * Math.sin(l * 12)), l < .5 ? '#ffffff' : th.main, Math.sin(l * Math.PI)); }));
  }
});

/* =====================================================================
   12. dark_vortex 闇 — black-violet vortex, tendrils, implosion, violet burst
   ===================================================================== */
FX.effect({
  id: 'dark_vortex', name: '闇', cat: CAT, frames: 28, themes: ['dark', 'poison', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 23 + 8;
    const tendrils = FX.particles(rng, 9, (r, i) => ({ a0: i / 9 * TAU + r.range(-.3, .3), r0: r.range(.38, .45), t0: r.range(.04, .32), life: r.range(.24, .32), twist: r.range(1.8, 2.6), w: r.range(.04, .058), wf: r.range(7, 11) }));
    const motes = FX.particles(rng, 30, r => ({ a0: r() * TAU, r0: r.range(.22, .44), t0: r.range(.04, .44), life: r.range(.16, .26), sz: r.range(.006, .012), c: r() < .4 }));
    const rays = FX.particles(rng, 20, (r, i) => ({ a: i / 20 * TAU + r.range(-.1, .1), len: r.range(.28, .43), w: r.range(.025, .05), c: i % 3 === 0 }));
    const sparks = FX.particles(rng, 24, r => ({ a: r() * TAU, sp: r.range(.25, .4), len: r.range(.04, .08) }));
    const residue = FX.particles(rng, 16, (r, i) => ({ a: i / 16 * TAU + r.range(-.12, .12), d: r.range(.09, .12), r: r.range(.055, .075), sd: sd + i * 5, ph: r() * 9 }));
    const armW = [1, .45, .8, .4, .9, .5];
    const ti = .5, tb = .62;
    const ki = E.inCubic(seg(t, ti, tb)), Rv = S * .26 * E.outBack(seg(t, 0, .2)) * (1 - ki), rot = t * TAU * 1.4 + ki * TAU * 1.2;
    const kb = seg(t, tb, .86);

    FX.add(ctx, () => FX.blob(ctx, cx, cy, S * .3 * (1 - ki) + S * .05, th.glow, .45 * (t < tb ? seg(t, 0, .15) : 0)));
    // tendrils (behind the disk rim, dark with violet glow)
    tendrils.forEach(d => {
      const l = seg(t, d.t0, d.t0 + d.life); if (l <= 0 || l >= 1 || Rv < 2) return;
      const u0 = E.inQuad(l) * .9, u1 = E.outCubic(Math.min(1, l * 1.8)), pts = [];
      for (let i = 0; i <= 16; i++) { const u = lerp(u0, u1, i / 16), r = lerp(d.r0 * S, Rv * .35, u), a = d.a0 + rot * .4 + d.twist * u + Math.sin(u * d.wf + t * 12) * .12; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      const wf = k => d.w * S * Math.pow(Math.sin(Math.PI * k), .7) * (1.2 - k * .6);
      FX.add(ctx, () => FX.ribbon(ctx, pts, k => wf(k) * 2.4, th.main, .45));
      FX.ribbon(ctx, pts, wf, th.dark, .95);
      FX.add(ctx, () => FX.ribbon(ctx, pts, k => wf(k) * .22, th.accent, .7));
    });
    if (Rv > 1) {
      // dark disk with ragged rim
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Rv * 1.12);
      g.addColorStop(0, rgba(th.dark, 1)); g.addColorStop(.55, rgba(th.dark, .97)); g.addColorStop(.82, rgba(mix(th.dark, th.edge, .5), .88)); g.addColorStop(1, rgba(th.edge, 0));
      ctx.beginPath(); blobPath(ctx, cx, cy, Rv * 1.05, sd, rot * .5, .2, 40); ctx.fillStyle = g; ctx.fill();
      FX.add(ctx, () => {
        armW.forEach((aw, j) => {
          const pts = [], off = (hash(j, 3, sd) - .5) * .6; for (let i = 0; i <= 18; i++) { const u = i / 18, r = Rv * (.22 + .85 * u), a = j / 6 * TAU + off + rot + (1 - u) * (2.4 + aw); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
          FX.ribbon(ctx, pts, u => Rv * .17 * aw * Math.pow(Math.sin(Math.PI * u), .8) * (.4 + .6 * u), aw > .7 ? th.edge : th.main, aw > .7 ? .75 : .35);
          if (aw > .7) FX.ribbon(ctx, pts, u => Rv * .025 * Math.sin(Math.PI * u), th.main, .7);
        });
        FX.softRing(ctx, cx, cy, Rv * .97, Rv * .1, th.main, .75); ellLine(ctx, cx, cy, Rv * .98, 1, S * .004, th.accent, .8);
      });
      ctx.beginPath(); blobPath(ctx, cx, cy, Rv * .5, sd + 9, -rot * .8, .3, 30); ctx.fillStyle = rgba(th.dark, .55); ctx.fill();
      FX.circle(ctx, cx, cy, Rv * .24, '#000000', 1);
      FX.add(ctx, () => { ellLine(ctx, cx, cy, Rv * .25, 1, S * .005, th.core, .9); FX.softRing(ctx, cx, cy, Rv * .27, Rv * .06, th.main, .7); });
    }
    // motes being sucked in
    FX.add(ctx, () => motes.forEach(m => { const l = (t - m.t0) / m.life; if (l <= 0 || l >= 1 || t > tb) return; const r = m.r0 * S * (1 - E.inQuad(l)) * (1 - ki * .5), a = m.a0 + l * 3; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; spark(ctx, x, y, -Math.cos(a) + Math.sin(a) * .8, -Math.sin(a) - Math.cos(a) * .8, m.sz * S * 4, m.sz * S * 1.4, m.c ? th.accent : th.main, Math.sin(l * Math.PI)); }));
    // implosion: contracting dark ring + focus lines
    const kim = seg(t, ti - .04, tb);
    if (kim > 0 && kim < 1) { FX.softRing(ctx, cx, cy, S * .46 * (1 - E.inQuad(kim)) + 1, S * .05, th.dark, .7 * kim); FX.add(ctx, () => FX.focusLines(ctx, FX.rng(o.seed * 3 + o.frame), cx, cy, S * .3 * (1 - kim) + S * .05, S * .43, 26, th.main, .5 * Math.sin(kim * Math.PI), 8)); }
    // dark residue wisps flung out by the burst, curling up and thinning away
    const rk = seg(t, tb, 1), ra = seg(t, tb + .04, tb + .1) * (1 - seg(t, .78, .97));
    if (ra > 0) { const pp = residue.map(p => { const d = p.d * S * (1 + 1.6 * E.outCubic(rk)), a = p.a + rk * .6; return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * .9 - rk * S * .06, r: p.r * S * (1 + rk * .3) * (1 - .7 * seg(t, .76, 1)), sd: p.sd, ph: p.ph + t * 3 }; }); cloudLayer(ctx, pp, { k: 1, col: th.dark, a: .85 * ra }); cloudLayer(ctx, pp, { k: .6, dx: -.12, dy: -.25, col: th.edge, a: .75 * ra }); cloudLayer(ctx, pp, { k: .25, dx: -.2, dy: -.4, col: th.main, a: .6 * ra }); }
    // violet burst
    if (kb > 0 && kb < 1) FX.add(ctx, () => {
      const f = pulse(t, tb - .02, tb + .1);
      FX.blob(ctx, cx, cy, S * .4, th.main, .8 * f); FX.blob(ctx, cx, cy, S * .16, th.core, f);
      rays.forEach(r => {                                  // spikes: wide at the centre, needle tip outward
        const L = r.len * S * E.outExpo(kb), w = r.w * S * (1 - kb) * 1.4, c = Math.cos(r.a), s = Math.sin(r.a), tx = cx + c * (L + S * .04), ty = cy + s * (L + S * .04);
        FX.streak(ctx, tx, ty, r.a + Math.PI, L, w * 2.2, th.glow, (1 - kb) * .4); FX.streak(ctx, tx, ty, r.a + Math.PI, L, w, r.c ? th.accent : th.main, (1 - kb) * .95); FX.streak(ctx, tx - c * L * .2, ty - s * L * .2, r.a + Math.PI, L * .8, w * .35, th.core, 1 - kb);
      });
      FX.softRing(ctx, cx, cy, S * lerp(.06, .44, E.outCubic(kb)), S * .04 * (1 - kb) + 1, th.main, .85 * (1 - kb)); ellLine(ctx, cx, cy, S * lerp(.05, .42, E.outCubic(kb)), 1, S * .006 * (1 - kb) + .5, th.accent, 1 - kb);
      sparks.forEach(p => { const d = S * .05 + p.sp * S * E.outCubic(kb); spark(ctx, cx + Math.cos(p.a) * d, cy + Math.sin(p.a) * d, Math.cos(p.a), Math.sin(p.a), p.len * S * (1 - kb), S * .01, p.a > 3 ? th.core : th.accent, 1 - kb); });
    });
    if (t > tb - .06 && t < tb + .02) FX.add(ctx, () => glint(ctx, cx, cy, S * .08, th.core, 1));
  }
});

/* =====================================================================
   13. poison_cloud 毒霧 — bubbling toxic cloud, popping bubbles, drips
   ===================================================================== */
FX.effect({
  id: 'poison_cloud', name: '毒霧', cat: CAT, frames: 28, themes: ['poison', 'dark', 'nature'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 41 + 6, NP = 12;
    const puffs = FX.particles(rng, NP, (r, i) => { const a = i / NP * TAU + r.range(-.2, .2), d = r.range(.2, 1); return { ox: Math.cos(a) * d * .27, oy: Math.sin(a) * d * .12, r: r.range(.1, .145) * (1.15 - d * .35), sd: sd + i * 5, ph: r() * 9, t0: d * .12 + r.range(0, .04), bob: r() * TAU }; });
    const bubbles = FX.particles(rng, 14, r => ({ p: r.int(0, NP - 1), a: r.range(-2.8, -.3), d: r.range(.45, .8), t0: r.range(.16, .66), grow: r.range(.08, .13), rb: r.range(.022, .04), drops: [r() * TAU, r() * TAU, r() * TAU, r() * TAU] }));
    const drips = FX.particles(rng, 6, r => ({ x: r.range(-.22, .22), t0: r.range(.2, .58), w: r.range(.012, .019), len: r.range(.04, .07) }));
    const motes = FX.particles(rng, 22, r => ({ x: r.range(-.36, .36), y: r.range(-.12, .18), sp: r.range(.1, .22), t0: r.range(.1, .7), life: r.range(.22, .35), sz: r.range(.005, .011), c: r() < .5 }));
    const rise = FX.particles(rng, 7, (r, i) => ({ x: r.range(-.2, .2), t0: .2 + i * .075 + r.range(-.02, .02), life: r.range(.26, .34), r: r.range(.032, .045), dx: r.range(-.05, .05), sd: sd + 200 + i * 7, ph: r() * 9 }));
    const fog = FX.particles(rng, 8, (r, i) => ({ u: (i / 7 - .5) * 2, r: r.range(.06, .085), sd: sd + 400 + i * 5, ph: r() * 9 }));
    const ga = 1 - seg(t, .74, .98), ox = cx, oy = cy - S * .04 - S * .05 * seg(t, .72, 1), sp = 1 + .3 * E.inQuad(seg(t, .68, 1));
    const pp = puffs.map(p => { const g = E.outBack(seg(t, p.t0, p.t0 + .2)); return { x: ox + p.ox * S * sp + Math.sin(p.bob + t * 6) * S * .008, y: oy + p.oy * S * sp + Math.cos(p.bob + t * 5) * S * .006, r: p.r * S * g * (1 + .1 * seg(t, .3, .7)) * (1 - .3 * seg(t, .7, 1)), sd: p.sd, ph: p.ph + t * 3 }; });
    rise.forEach(w => { const l = seg(t, w.t0, Math.min(w.t0 + w.life, .97)); if (l <= 0 || l >= 1) return; pp.push({ x: ox + (w.x + w.dx * l) * S + Math.sin(l * 7 + w.ph) * S * .012, y: oy - S * .1 - E.outQuad(l) * S * .2, r: w.r * S * Math.sin(Math.PI * Math.min(1, l * 1.6 + .25)) * (1 - .5 * l), sd: w.sd, ph: w.ph + t * 4 }); });
    const hi = mix(th.main, th.core, .55);

    FX.add(ctx, () => FX.blob(ctx, ox, oy, S * .44, th.glow, .35 * ga * seg(t, 0, .2)));
    // low creeping fog under the cloud
    const fk = E.outCubic(seg(t, .1, .8)), fA = seg(t, .1, .22) * (1 - seg(t, .7, .95));
    if (fA > 0) { const fp = fog.map(f => ({ x: ox + f.u * S * lerp(.12, .3, fk), y: oy + S * (.13 + .02 * Math.abs(f.u)), r: f.r * S * (.6 + .5 * fk), sd: f.sd, ph: f.ph + t * 3 })); cloudLayer(ctx, fp, { k: 1, col: th.dark, a: .7 * fA, sy: .45 }); cloudLayer(ctx, fp, { k: .7, dy: -.3, col: th.edge, a: .6 * fA, sy: .45 }); }
    // drips under the cloud
    drips.forEach(d => {
      const l = seg(t, d.t0, d.t0 + .36); if (l <= 0 || l >= 1) return;
      const x = ox + d.x * S, top = oy + S * .1, r = d.w * S;
      if (l < .45) { const s = E.outQuad(l / .45); teardrop(ctx, x, top + S * .02 + s * d.len * S, r * (.6 + .4 * s), S * .02 + s * d.len * S + r, th.main, th.edge, ga); }
      else { const f = (l - .45) / .55, y = top + S * .02 + d.len * S + f * f * S * .22; teardrop(ctx, x, y, r, r * 3.2, th.main, th.edge, ga * (1 - seg(f, .6, 1))); }
    });
    // cloud
    if (ga > 0) {
      cloudLayer(ctx, pp, { k: 1.07, dy: .1, col: th.dark, a: .85 * ga });
      cloudLayer(ctx, pp, { k: 1, col: th.edge, a: .95 * ga });
      cloudLayer(ctx, pp, { k: .84, dx: -.04, dy: -.1, col: th.main, a: .95 * ga });
      cloudLayer(ctx, pp, { k: .44, dx: -.2, dy: -.32, col: hi, a: .9 * ga });
      // cartoon gas swirls turning on the surface
      ctx.lineCap = 'round';
      [0, 3, 7].forEach((j, n) => { const p = pp[j]; if (!p || p.r < 3) return; const a0 = t * TAU * (n % 2 ? -.8 : .8) + j, rr = p.r * .42; ctx.strokeStyle = rgba(mix(th.edge, th.dark, .3), .75 * ga); ctx.lineWidth = S * .007; ctx.beginPath(); for (let i = 0; i <= 14; i++) { const q = i / 14, a = a0 + q * 4.4 * (n % 2 ? -1 : 1), r = rr * (1 - q * .7); i ? ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .8) : ctx.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * .8); } ctx.stroke(); });
      FX.add(ctx, () => FX.blob(ctx, ox, oy - S * .03, S * .2, th.glow, .18 * ga));
    }
    // bubbles that grow and pop
    bubbles.forEach(b => {
      const p = pp[b.p], l = seg(t, b.t0, b.t0 + b.grow + .07); if (l <= 0 || l >= 1 || p.r < 2) return;
      const x = p.x + Math.cos(b.a) * b.d * p.r, y = p.y + Math.sin(b.a) * b.d * p.r, R = b.rb * S;
      if (l < .7) {
        const r = R * E.outBack(l / .7);
        FX.circle(ctx, x, y, r, mix(th.main, th.core, .25), .8 * ga); ctx.strokeStyle = rgba(th.edge, ga); ctx.lineWidth = Math.max(1, r * .18); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        FX.circle(ctx, x - r * .35, y - r * .38, r * .27, '#ffffff', .9 * ga);
        ctx.strokeStyle = rgba('#ffffff', .55 * ga); ctx.lineWidth = Math.max(1, r * .1); ctx.beginPath(); ctx.arc(x, y, r * .66, .3, 1.25); ctx.stroke();
      } else {
        const k = (l - .7) / .3;
        FX.add(ctx, () => { ellLine(ctx, x, y, R * (1 + k * 1.2), 1, Math.max(1, R * .2 * (1 - k)), th.glow, (1 - k) * ga); b.drops.forEach(a => FX.circle(ctx, x + Math.cos(a) * R * (1 + k * 1.8), y + Math.sin(a) * R * (1 + k * 1.8), R * .18 * (1 - k), th.core, (1 - k) * ga)); });
      }
    });
    // sickly motes
    FX.add(ctx, () => motes.forEach(m => { const l = (t - m.t0) / Math.min(m.life, .97 - m.t0); if (l <= 0 || l >= 1) return; const x = ox + m.x * S + Math.sin(l * 6 + m.x * 20) * S * .015, y = oy + m.y * S - m.sp * S * l, a = Math.sin(l * Math.PI); FX.blob(ctx, x, y, m.sz * S * 3, m.c ? th.accent : th.glow, .45 * a); FX.circle(ctx, x, y, m.sz * S * .6, th.core, a); }));
  }
});

/* =====================================================================
   14. explosion 大爆発 — flash, fireball, shockwave, debris, mushroom cloud
   ===================================================================== */
FX.effect({
  id: 'explosion', name: '大爆発', cat: CAT, frames: 28, themes: ['fire', 'cosmic', 'dark'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 53 + 2, NP = 16, NC = 10;
    const ex = cx, ey = cy + S * .07, gy = ey + S * .2;
    const puffs = FX.particles(rng, NP, (r, i) => {
      const cap = i < NC;
      return { a: i / NP * TAU + r.range(-.2, .2), d: Math.sqrt(r.range(.05, 1)) * .55, r: r.range(.34, .5), sd: sd + i * 9, ph: r() * 9, cool: r.range(-.06, .06), cap, ca: (i / NC) * TAU + r.range(-.2, .2), cr: r.range(.12, .19), mr: cap ? r.range(.085, .11) : r.range(.05, .07), sy: cap ? 0 : lerp(-.27, -.02, (i - NC) / (NP - NC - 1)) + r.range(-.02, .02), sx: r.range(-.03, .03) };
    });
    const debris = FX.particles(rng, 22, r => ({ a: -Math.PI / 2 + r.range(-2, 2), sp: r.range(.3, .45), g: r.range(.15, .3), w: r.range(.004, .008) }));
    const embers = FX.particles(rng, 26, r => ({ a: r() * TAU, sp: r.range(.2, .36), len: r.range(.03, .07) }));
    const dust = FX.particles(rng, 16, (r, i) => ({ a: i / 16 * TAU + r.range(-.1, .1), r: r.range(.045, .065), sd: sd + 300 + i * 3, ph: r() * 9, up: r.range(.01, .04) }));
    const R = S * .3 * E.outExpo(seg(t, .02, .22)), m = E.inOutCubic(seg(t, .26, .8));

    const pp = puffs.map(p => {
      const bx = ex + Math.cos(p.a) * p.d * R, by = ey + Math.sin(p.a) * p.d * R * .85;
      let mx, my; if (p.cap) { const a = p.ca + t * 2.6; mx = ex + Math.cos(a) * p.cr * S; my = ey - S * .32 + Math.sin(a) * S * .045; } else { mx = ex + p.sx * S; my = ey + p.sy * S; }
      return { x: lerp(bx, mx, m), y: lerp(by, my, m), r: lerp(p.r * R, p.mr * S, m) * (1 + .3 * seg(t, .5, 1)), sd: p.sd, ph: p.ph + t * 4, heat: 1 - seg(t, .2 + p.cool + (p.cap ? 0 : -.05), .62 + p.cool) };
    });
    // ground dust ring
    const kd = seg(t, .06, .8), dA = seg(t, .06, .14) * (1 - seg(t, .6, .95));
    if (dA > 0) {                                        // ground dust ring: rolling grey puffs, ember-lit near the blast early on
      const rr = S * lerp(.08, .29, E.outCubic(kd)), dp = dust.map(d => ({ x: ex + Math.cos(d.a) * rr, y: gy + Math.sin(d.a) * rr * .22 - S * d.up * kd, r: d.r * S * (1 + .8 * kd) * (.8 + .25 * Math.sin(d.a)), sd: d.sd, ph: d.ph + t * 3 }));
      const sc = smokeCols(th);
      cloudLayer(ctx, dp, { k: 1, col: sc.base, a: .85 * dA }); cloudLayer(ctx, dp, { k: .62, dx: .05, dy: .3, col: th.edge, a: .6 * dA * (1 - seg(t, .3, .6)) });
      cloudLayer(ctx, dp, { k: .76, dx: -.1, dy: -.2, col: sc.mid, a: .85 * dA }); cloudLayer(ctx, dp, { k: .42, dx: -.2, dy: -.38, col: sc.hi, a: .8 * dA });
    }
    FX.add(ctx, () => FX.blob(ctx, ex, ey - S * .1 * m - S * .04, S * .4 * (R / (S * .3) + .01), th.glow, .55 * (1 - seg(t, .15, .7))));
    // debris streaks (dark tails, hot heads)
    const kdb = seg(t, .04, .5);
    if (kdb > 0 && kdb < 1) debris.forEach(d => {
      const q = E.outCubic(kdb), pos = k => [ex + Math.cos(d.a) * d.sp * S * k, ey + Math.sin(d.a) * d.sp * S * k + d.g * S * k * k];
      const [x, y] = pos(q), [x0, y0] = pos(Math.max(0, q - .25)); if (y > gy + S * .03) return;
      FX.polyline(ctx, [[x0, y0], [x, y]], d.w * S * 1.4, th.dark, .85 * (1 - kdb));
      FX.add(ctx, () => { FX.blob(ctx, x, y, S * .02, th.glow, .6 * (1 - kdb)); FX.circle(ctx, x, y, d.w * S, th.accent, 1 - kdb); });
    });
    const sm = seg(t, .18, .34) * (1 - seg(t, .76, 1));
    smokeLayers(ctx, pp, th, 1.1 * (1 - .25 * seg(t, .8, 1)), sm, 1 - seg(t, .45, .85));
    if (t > .015) fireLayers(ctx, pp, th);
    FX.add(ctx, () => {
      const f = 1 - seg(t, 0, .14);
      if (f > 0) { FX.blob(ctx, ex, ey, S * (.22 + .18 * (1 - f)), th.core, f); FX.blob(ctx, ex, ey, S * .1, '#ffffff', f); FX.star(ctx, ex, ey, S * .4 * Math.sqrt(f), '#ffffff', f, 4, .035); FX.star(ctx, ex, ey, S * .26 * f, th.core, .8 * f, 4, .05, Math.PI / 4); }
      FX.blob(ctx, ex, ey - S * .05 * m, R * .9, th.core, .45 * (1 - seg(t, .1, .5)));
      const ks = seg(t, .03, .3);
      if (ks > 0 && ks < 1) { const r = S * lerp(.1, .42, E.outCubic(ks)); ellRing(ctx, ex, ey, r, S * .05 * (1 - ks) + 1, .78, th.glow, .6 * (1 - ks)); ellLine(ctx, ex, ey, r, .78, S * .01 * (1 - ks) + .5, th.core, .9 * (1 - ks)); ellRing(ctx, ex, gy, r * 1.05, S * .03, .24, th.main, .7 * (1 - ks)); }
      const ke = seg(t, .04, .38);
      if (ke > 0 && ke < 1) embers.forEach(e => { const d = S * .05 + e.sp * S * E.outCubic(ke); spark(ctx, ex + Math.cos(e.a) * d, ey + Math.sin(e.a) * d, Math.cos(e.a), Math.sin(e.a), e.len * S * (1 - ke), S * .01, th.accent, 1 - ke); });
    });
  }
});

/* =====================================================================
   15. meteor 隕石 — a burning meteor streaks in and impacts
   ===================================================================== */
FX.effect({
  id: 'meteor', name: '隕石', cat: CAT, frames: 28, themes: ['fire', 'cosmic', 'ice'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 61 + 5;
    const sx = S * .8, sy0 = S * .17, px = cx - S * .04, py = cy + S * .18, ti = .32;
    const dirA = Math.atan2(py - sy0, px - sx), dc = Math.cos(dirA), ds = Math.sin(dirA);
    const rockV = rockVerts(rng, 8);
    const trail = FX.particles(rng, 22, r => ({ u: r(), off: r.range(-1, 1), t0: r.range(0, ti - .05), life: r.range(.1, .18), sz: r.range(.005, .011), dv: r.range(.05, .15) }));
    const debris = FX.particles(rng, 18, r => ({ a: -Math.PI / 2 + r.range(-1.3, 1.3), sp: r.range(.6, 1.25), sz: r.range(.014, .032), verts: rockVerts(r, r.int(5, 7)), rot: r() * TAU, spin: r.range(-14, 14) }));
    const NB = 9, burstP = FX.particles(rng, NB, (r, i) => ({ a: -Math.PI + (i + .5) / NB * Math.PI + r.range(-.15, .15), d: r.range(.15, .55), r: r.range(.36, .55), sd: sd + i * 7, ph: r() * 9, cool: r.range(-.06, .06), rise: r.range(.04, .12) }));
    const cracks = FX.particles(rng, 7, (r, i) => ({ a: i / 7 * TAU + r.range(-.2, .2), len: r.range(.12, .22) }));
    const RC = { lit: mix(th.dark, th.edge, .45), shade: th.dark, line: mix(th.dark, '#000000', .5) };
    const lm = seg(t, 0, ti), km = .3 * lm + .7 * E.inQuad(lm), hx = lerp(sx, px, km), hy = lerp(sy0, py, km), hr = S * .066 * (.75 + .25 * lm);

    if (t < ti) {
      const ap = seg(t, 0, .05), Lt = Math.min(S * (.16 + .34 * seg(t, 0, .22)), Math.hypot(hx - sx, hy - sy0) + S * .07);
      FX.add(ctx, () => { FX.blob(ctx, hx, hy, hr * 3, th.glow, .5 * ap); const n = 10, pts = []; for (let i = 0; i <= n; i++) { const k = i / n; pts.push([hx - dc * Lt * (1 - k), hy - ds * Lt * (1 - k)]); } FX.ribbon(ctx, pts, k => hr * 3.2 * Math.pow(k, .9), th.glow, .35 * ap); });
      // fire mantle: a fat teardrop of flame wrapped round the rock, tapering into the tail
      const mantle = (fw, fl, col, a) => {
        const n = 18, pts = [], L = Lt * fl; for (let i = 0; i <= n; i++) { const k = i / n, sw = Math.sin(k * 7 - t * 46) * hr * .22 * (1 - k); pts.push([hx - dc * L * (1 - k) - ds * sw, hy - ds * L * (1 - k) + dc * sw]); }
        const wf = k => hr * 3 * fw * Math.pow(k, .55) * (1 + .1 * Math.sin(k * 23 + t * 60));
        FX.ribbon(ctx, pts, wf, col, a); FX.circle(ctx, hx, hy, wf(1) / 2, col, a);
      };
      mantle(1, 1, th.edge, ap); mantle(.74, .78, th.main, ap);
      const tl = (fw, fl, col) => { [[.2, .8, .5], [-.2, .75, .5]].forEach(([da, lm, wm], j) => tongue(ctx, hx, hy, dirA + Math.PI + da * .5, Lt * lm * fl, hr * 2.3 * wm * fw, sd + j * 11, t * 9, .12, col, ap)); };
      tl(1, 1, th.edge); tl(.7, .75, th.main);
      FX.add(ctx, () => { mantle(.45, .55, th.core, ap); mantle(.2, .35, '#ffffff', .8 * ap); });
      FX.add(ctx, () => trail.forEach(p => { const l = (t - p.t0) / p.life; if (l <= 0 || l >= 1) return; const k0 = E.inQuad(seg(p.t0, 0, ti)), bx = lerp(sx, px, k0), by = lerp(sy0, py, k0), x = bx - ds * p.off * hr * 1.2 + (-dc * .1 + p.off * .05) * S * l, y = by + dc * p.off * hr * 1.2 + (p.dv - ds * .1) * S * l, a = 1 - l; FX.blob(ctx, x, y, p.sz * S * 3, th.glow, .5 * a); FX.circle(ctx, x, y, p.sz * S * .7, th.accent, a); }));
      rock(ctx, hx, hy, t * 9, hr, rockV, RC, ap);
      FX.add(ctx, () => { FX.arcSlash(ctx, hx, hy, hr * 1.12, dirA - 1.5, dirA + 1.5, hr * .5, th.core, .95 * ap, .5); FX.blob(ctx, hx + dc * hr * .4, hy + ds * hr * .4, hr * 1.6, th.core, .5 * ap); });
      return;
    }
    // ---- impact ----
    const ki = seg(t, ti, 1), fadeEnd = 1 - seg(t, .76, 1);
    const crA = seg(t, ti, ti + .04) * (1 - seg(t, .7, .98));
    ell(ctx, px, py, .3, () => { ctx.beginPath(); ctx.arc(0, 0, S * .15, 0, TAU); ctx.fillStyle = rgba(th.dark, .8 * crA); ctx.fill(); });
    FX.add(ctx, () => {
      ellBlob(ctx, px, py, S * .18, .3, th.edge, .9 * crA * (1 - seg(t, .45, .9)));
      ctx.strokeStyle = rgba(th.main, .9 * crA * (1 - seg(t, .5, .9))); ctx.lineWidth = S * .007; ctx.lineCap = 'round'; ctx.beginPath();
      cracks.forEach(c => { const L = c.len * S * E.outCubic(seg(t, ti, ti + .1)); ctx.moveTo(px + Math.cos(c.a) * S * .1, py + Math.sin(c.a) * S * .03); ctx.lineTo(px + Math.cos(c.a + .1) * (S * .1 + L * .5), py + Math.sin(c.a + .1) * (S * .1 + L * .5) * .3); ctx.lineTo(px + Math.cos(c.a) * (S * .1 + L), py + Math.sin(c.a) * (S * .1 + L) * .3); });
      ctx.stroke();
    });
    const R = S * .25 * (.3 + .7 * E.outCubic(seg(t, ti, ti + .16))) + S * .03 * seg(t, .5, 1);
    const pp = burstP.map(p => ({ x: px + Math.cos(p.a) * p.d * R, y: py - S * .02 + Math.sin(p.a) * p.d * R * .9 - p.rise * S * seg(t, .45, 1) - S * .06 * seg(t, .4, 1), r: p.r * R, sd: p.sd, ph: p.ph + t * 4, heat: 1 - seg(t, .44 + p.cool, .78 + p.cool) }));
    smokeLayers(ctx, pp, th, (.9 + .4 * seg(t, .45, 1)) * (1 - .3 * seg(t, .85, 1)), seg(t, .44, .56) * fadeEnd, 1 - seg(t, .5, .8));
    fireLayers(ctx, pp, th);
    debris.forEach(d => {
      const tt = t - ti; if (tt <= 0) return;
      const x = px + Math.cos(d.a) * d.sp * S * tt * .6, y = py - S * .02 + (Math.sin(d.a) * d.sp * tt + 2.6 * tt * tt) * S; if (y > py + S * .04) return;
      const a = 1 - seg(tt, .35, .55);
      FX.add(ctx, () => FX.blob(ctx, x, y, d.sz * S * 2, th.glow, .5 * a));
      rock(ctx, x, y, d.rot + d.spin * tt, d.sz * S, d.verts, RC, a);
    });
    FX.add(ctx, () => {
      const f = pulse(t, ti - .03, ti + .13);
      if (f > 0) { FX.blob(ctx, px, py - S * .08, S * .3, th.core, .9 * f); FX.blob(ctx, px, py - S * .02, S * .14, '#ffffff', f); FX.star(ctx, px, py - S * .04, S * .34 * f, '#ffffff', f, 4, .04, Math.PI / 4); FX.star(ctx, px, py - S * .04, S * .22 * f, th.core, f, 4, .05); }
      const ks = seg(t, ti, ti + .3);
      if (ks > 0 && ks < 1) { const r = S * lerp(.06, .38, E.outCubic(ks)); ellRing(ctx, px, py, r, S * .04 * (1 - ks) + 1, .32, th.glow, .8 * (1 - ks)); ellLine(ctx, px, py, r, .32, S * .008 * (1 - ks) + .5, th.core, 1 - ks); FX.softRing(ctx, px, py - S * .05, r * .8, S * .025, th.glow, .4 * (1 - ks)); }
    });
  }
});
})();
