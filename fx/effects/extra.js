/* fx/effects/extra.js — EXTRA effects: beam, drain, summon gate, sakura slash, guard, counter, gravity, light rain,
   thorn bind, ultimate, miss, bubble, plus manga sound-effect lettering 擬音 (sfx_*).
   One-shot unless noted, transparent background, deterministic per seed. All helpers are local to this closure. */
(function () {
'use strict';
const TAU = FX.TAU, PI = Math.PI, sin = Math.sin, cos = Math.cos;
const clamp = FX.clamp, lerp = FX.lerp, seg = FX.seg, pulse = FX.pulse, E = FX.ease, rgba = FX.rgba, mix = FX.mix, add = FX.add;
const hash = (i, j, s) => FX.noise2(Math.floor(i), Math.floor(j), Math.floor(s));
const loopPh = o => o.frame / o.frames;
const smooth = k => k * k * (3 - 2 * k);

/* ================= local helpers ================= */
// tapered streak: pointed tail at (x,y), round head of width w at distance len along ang
function streak(ctx, x, y, ang, len, w, col, a) {
  if (len <= 0 || w <= 0 || a <= .003) return;
  const c = cos(ang), s = sin(ang), hx = x + c * len, hy = y + s * len;
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.moveTo(x, y);
  ctx.lineTo(hx + s * w / 2, hy - c * w / 2); ctx.arc(hx, hy, w / 2, ang - PI / 2, ang + PI / 2); ctx.closePath(); ctx.fill();
}
// spark whose head is at (x,y), moving along (vx,vy)
function spark(ctx, x, y, vx, vy, len, w, col, a) { const g = Math.atan2(vy, vx); streak(ctx, x - cos(g) * len, y - sin(g) * len, g, len, w, col, a); }
// glint: halo + theme star + white star + hot centre
function glint(ctx, x, y, r, th, a, rot = 0, thin = .1) {
  if (r <= .5 || a <= .003) return;
  add(ctx, () => {
    FX.blob(ctx, x, y, r * .8, th.glow, .5 * a);
    FX.star(ctx, x, y, r, th.main, .9 * a, 4, thin, rot);
    FX.star(ctx, x, y, r * .7, '#ffffff', a, 4, thin * .75, rot);
    FX.blob(ctx, x, y, r * .22, '#ffffff', a, .4);
  });
}
// alpha factor that fades things near the canvas border (keeps particles inside ~95%)
const edgeA = (x, y, S, m = .06) => clamp((Math.min(x, y, S - x, S - y) - S * .02) / (S * m));
// soft-erase bands along the canvas edges (fractions of S: [top, right, bottom, left]) so things entering from outside fade in instead of being cut
function fadeEdges(ctx, S, bands) {
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';
  bands.forEach((b, i) => {
    if (!b) return; const w = S * b, p = [[0, 0, 0, w], [S, 0, S - w, 0], [0, S, 0, S - w], [0, 0, w, 0]][i];
    const g = ctx.createLinearGradient(p[0], p[1], p[2], p[3]); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.25, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(i === 1 ? S - w : 0, i === 2 ? S - w : 0, i % 2 ? w : S, i % 2 ? S : w);
  });
  ctx.restore();
}
function ellPath(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot, 0, TAU); }
function ellBlob(ctx, x, y, rx, ry, col, a, hard = 0) { if (rx <= .5 || ry <= .3 || a <= .003) return; ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); FX.blob(ctx, 0, 0, rx, col, a, hard); ctx.restore(); }
function ellRing(ctx, x, y, rx, ry, w, col, a, rot = 0) { if (rx <= .5 || ry <= .2 || a <= .003 || w <= 0) return; ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ellPath(ctx, x, y, rx, ry, rot); ctx.stroke(); }
// soft ring squashed vertically by sy (or horizontally when sx given)
function ellSoft(ctx, x, y, r, w, sx, sy, col, a, rot = 0) { if (r <= .5 || a <= .003) return; ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy); FX.softRing(ctx, 0, 0, r, w, col, a); ctx.restore(); }
// ribbon with an explicit width per point
function ribbonW(ctx, pts, ws, col, a) {
  const n = pts.length; if (n < 2 || a <= .003) return; const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = Math.max(0, ws[i]) / 2; L.push([p[0] - dy * w, p[1] + dx * w]); R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); ctx.fill();
}
const bez = (P, k) => { const u = 1 - k, a = u * u * u, b = 3 * u * u * k, c = 3 * u * k * k, d = k * k * k; return [a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1]]; };
// quadratic bow from p0 to p1 bulging `bulge` px to the left of the travel direction; returns k -> [x,y]
function bow(x0, y0, x1, y1, bulge) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, qx = (x0 + x1) / 2 - dy / L * bulge * 2, qy = (y0 + y1) / 2 + dx / L * bulge * 2;
  return k => { const u = 1 - k; return [u * u * x0 + 2 * u * k * qx + k * k * x1, u * u * y0 + 2 * u * k * qy + k * k * y1]; };
}
function tanAt(f, k) { const a = f(k - 1e-3), b = f(k + 1e-3); let tx = b[0] - a[0], ty = b[1] - a[1]; const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d; return { tx, ty, nx: -ty, ny: tx }; }
// crescent ribbon along curve f from k0 (tail) to k1 (head). The curve is the cutting edge; `share` of the width lies on side sg.
function crescent(ctx, f, k0, k1, W, col, a, sg = 1, share = .15, peak = .62, n = 32) {
  if (a <= .003 || W <= .2 || k1 - k0 < .002) return;
  const pe = Math.log(.5) / Math.log(clamp(peak, .05, .95)), A = [], B = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, k = k0 + (k1 - k0) * u, p = f(k), q = tanAt(f, k), w = W * Math.pow(Math.sin(PI * Math.pow(u, pe)), .9);
    A.push([p[0] + q.nx * sg * w * share, p[1] + q.ny * sg * w * share]); B.push([p[0] - q.nx * sg * w * (1 - share), p[1] - q.ny * sg * w * (1 - share)]);
  }
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); A.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  for (let i = n; i >= 0; i--) ctx.lineTo(B[i][0], B[i][1]); ctx.closePath(); ctx.fill();
}
// same crescent drawn as quads, each filled with a gradient across the width (outer side → inner side).
// stops: [[pos, hex, alpha]]; lf(u) optional alpha along the length (u 0 tail .. 1 head)
function gradCrescent(ctx, f, k0, k1, W, stops, a, sg = 1, share = .15, peak = .62, lf = null, n = 28) {
  if (a <= .003 || W <= .2 || k1 - k0 < .002) return;
  const pe = Math.log(.5) / Math.log(clamp(peak, .05, .95)), A = [], B = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, k = k0 + (k1 - k0) * u, p = f(k), q = tanAt(f, k), w = W * Math.pow(Math.sin(PI * Math.pow(u, pe)), .9);
    A.push([p[0] + q.nx * sg * w * share, p[1] + q.ny * sg * w * share]); B.push([p[0] - q.nx * sg * w * (1 - share), p[1] - q.ny * sg * w * (1 - share)]);
  }
  for (let i = 0; i < n; i++) {
    const a0 = A[i], a1 = A[i + 1], b0 = B[i], b1 = B[i + 1], ax = (a0[0] + a1[0]) / 2, ay = (a0[1] + a1[1]) / 2, bx = (b0[0] + b1[0]) / 2, by = (b0[1] + b1[1]) / 2;
    if (Math.abs(ax - bx) + Math.abs(ay - by) < .2) continue;
    const la = a * (lf ? lf((i + .5) / n) : 1); if (la <= .003) continue;
    const g = ctx.createLinearGradient(ax, ay, bx, by); for (const s of stops) g.addColorStop(s[0], rgba(s[1], s[2] * la));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b0[0], b0[1]); ctx.closePath(); ctx.fill();
  }
}
// soft smoke / dust puff (normal blend)
function puff(ctx, x, y, r, col, a) {
  if (a <= .003 || r <= .5) return;
  const g = ctx.createRadialGradient(x, y - r * .15, r * .05, x, y, r);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(.55, rgba(col, a * .6)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}
function rockVerts(r, n) { const v = []; for (let i = 0; i < n; i++) v.push([(i + r.range(-.3, .3)) / n * TAU, r.range(.62, 1)]); return v; }
function rockPath(ctx, x, y, rot, sz, verts, dx = 0, dy = 0, k = 1) {
  ctx.beginPath(); verts.forEach(([a, f], i) => { const px = x + dx + cos(a + rot) * f * sz * k, py = y + dy + sin(a + rot) * f * sz * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
}
// cel-shaded rock: dark body, lit top-left face, outline
function rock(ctx, x, y, rot, sz, verts, C, a) {
  if (sz < .5 || a <= .01) return;
  rockPath(ctx, x, y, rot, sz, verts); ctx.fillStyle = rgba(C.shade, a); ctx.fill();
  ctx.save(); ctx.clip(); rockPath(ctx, x, y, rot, sz, verts, -sz * .3, -sz * .4, .85); ctx.fillStyle = rgba(C.lit, a); ctx.fill(); ctx.restore();
  rockPath(ctx, x, y, rot, sz, verts); ctx.strokeStyle = rgba(C.line, a); ctx.lineWidth = Math.max(1, sz * .14); ctx.lineJoin = 'round'; ctx.stroke();
}

/* =====================================================================
   1. beam ビーム — thick energy beam fired from the left edge across the canvas
   ===================================================================== */
FX.effect({
  id: 'beam', name: 'ビーム', cat: '魔法', frames: 24, themes: ['ice', 'fire', 'thunder', 'dark', 'holy', 'cosmic', 'poison'],
  draw(ctx, t, o) {
    const { S, cy, rng, th } = o, sd = o.seed * 37 + 11, fr = o.frame;
    const y0 = cy, xs = S * .1, xi = S * .8, Lb = xi - xs;
    const ripples = FX.particles(rng, 3, (r, i) => ({ ph: i / 3 + r.range(-.06, .06), sp: r.range(1.4, 1.8) }));
    const strk = FX.particles(rng, 16, r => ({ ph: r(), dy: r.range(-.55, .55), sp: r.range(2.2, 3.4), len: r.range(.06, .14) }));
    const charge = FX.particles(rng, 14, r => ({ a: r.range(-1.35, 1.35), d: r.range(.09, .17), t0: r.range(-.1, .04), len: r.range(.025, .05) }));
    const splash = FX.particles(rng, 36, r => ({ a: PI + clamp(r.gauss() * 1.7, -1.4, 1.4), v: r.range(.9, 2.2), t0: r.range(.19, .62), life: r.range(.1, .2), len: r.range(.03, .07), w: r.range(.007, .013), g: r.range(.3, 1.2) }));
    const motes = FX.particles(rng, 20, r => ({ x: r.range(.05, 1), dy: r.range(-1, 1), t0: r.range(.6, .74), life: r.range(.14, .24), vy: r.range(-.18, .18), sz: r.range(.006, .011) }));
    const tH0 = .12, tH1 = .21;                                          // head leaves the source / reaches the target
    const xh = lerp(xs, xi, E.outCubic(seg(t, tH0, tH1)));
    const open = E.outBack(seg(t, tH0 - .02, .3)), thin = 1 - E.inQuad(seg(t, .6, .86));
    const W = S * .082 * open * thin * (1 + .05 * sin(t * TAU * 7));     // half thickness
    const bA = 1 - seg(t, .8, .9);
    const hwAt = (x, sc, ph, na) => {
      let b = 0; for (const rp of ripples) { const xr = xs + ((rp.ph + t * rp.sp) % 1) * Lb; b += Math.exp(-Math.pow((x - xr) / (S * .03), 2)); }
      const taper = .55 + .45 * E.outQuad(seg(x, xs, xs + S * .18));
      return W * sc * taper * (1 + .32 * b + na * (FX.noise2(x / S * 9 - t * 26, ph, sd) - .5));
    };
    const layer = (sc, ph, na, col, a) => {
      if (a <= .003) return; const N = 44, top = [], bot = [];
      for (let i = 0; i <= N; i++) { const x = lerp(xs, xh, i / N), w = hwAt(x, sc, ph, na); top.push([x, y0 - w]); bot.push([x, y0 + w]); }
      ctx.beginPath(); top.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.arc(xh, y0, Math.max(.5, hwAt(xh, sc, ph, na)), -PI / 2, PI / 2);
      for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
      ctx.closePath(); ctx.fillStyle = rgba(col, a); ctx.fill();
    };

    // charge at the source
    if (t < tH0 + .06) add(ctx, () => {
      const g = E.outQuad(seg(t, 0, tH0)), fa = 1 - seg(t, tH0, tH0 + .06);
      FX.blob(ctx, xs, y0, S * (.04 + .07 * g), th.glow, (.5 + .3 * g) * fa);
      FX.blob(ctx, xs, y0, S * .04 * g, th.core, .95 * fa);
      charge.forEach(c => { const k = seg(t, c.t0, c.t0 + .14); if (k <= 0 || k >= 1) return; const d = c.d * S * (1 - E.inQuad(k)) + S * .02; spark(ctx, xs + cos(c.a) * d, y0 + sin(c.a) * d, -cos(c.a), -sin(c.a), c.len * S, S * .008, th.accent, sin(PI * k) * fa); });
      FX.ring(ctx, xs, y0, S * (.085 - .06 * g), S * .005, th.main, .7 * g * fa);
      FX.star(ctx, xs, y0, S * .09 * g, '#ffffff', .85 * fa, 4, .08, t * 4);
    });
    // beam body: soft glow, coloured sheath, white-hot core
    if (W > .3 && xh > xs + 1) {
      add(ctx, () => {                                     // soft halo: vertical gradient band + round glow at the head
        const gw = W * 2.6, g = ctx.createLinearGradient(0, y0 - gw, 0, y0 + gw);
        g.addColorStop(0, rgba(th.glow, 0)); g.addColorStop(.3, rgba(th.glow, .22 * bA)); g.addColorStop(.5, rgba(th.glow, .45 * bA)); g.addColorStop(.7, rgba(th.glow, .22 * bA)); g.addColorStop(1, rgba(th.glow, 0));
        const xm = Math.min(xh, xs + S * .2);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(xs, y0 - gw * .35); ctx.lineTo(xm, y0 - gw); ctx.lineTo(xh, y0 - gw); ctx.lineTo(xh, y0 + gw); ctx.lineTo(xm, y0 + gw); ctx.lineTo(xs, y0 + gw * .35); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.rect(xh, 0, S, S); ctx.clip(); ellBlob(ctx, xh, y0, gw, gw, th.glow, .45 * bA); ctx.restore();
        layer(1.45, 3, .16, th.glow, .22 * bA);
      });
      layer(1, 7, .22, th.edge, .95 * bA);
      layer(.76, 11, .2, th.main, bA);
      layer(.5, 15, .16, th.core, bA);
      add(ctx, () => {
        layer(.26, 19, .1, '#ffffff', .95 * bA);
        // ripples travelling along the beam
        ripples.forEach(rp => {
          const xr = xs + ((rp.ph + t * rp.sp) % 1) * Lb; if (xr > xh - S * .03 || xr < xs + S * .04) return;
          const hw = hwAt(xr, 1, 7, .1);
          ellRing(ctx, xr, y0, hw * .3, hw * 1.3, S * .018, th.glow, .4 * bA);
          ellRing(ctx, xr, y0, hw * .22, hw * 1.1, S * .008, th.core, .9 * bA);
        });
        // bright rim lines on the sheath
        [-1, 1].forEach(sg => { const P = []; for (let i = 0; i <= 30; i++) { const x = lerp(xs + S * .03, xh - S * .02, i / 30); P.push([x, y0 + sg * hwAt(x, .76, 11, .2) * .92]); } FX.polyline(ctx, P, S * .005, th.accent, .55 * bA); });
        // speed streaks inside the core
        strk.forEach(s => { const x = xs + ((s.ph + t * s.sp) % 1) * (xh - xs), L = s.len * S; if (x - L < xs) return; streak(ctx, x - L, y0 + s.dy * W, 0, L, S * .007, '#ffffff', .75 * bA); });
        if (t < tH1 + .02) { FX.blob(ctx, xh, y0, S * .09, th.core, .8); FX.blob(ctx, xh, y0, S * .16, th.glow, .4); }
      });
    }
    // lingering filament while the beam thins out
    const la = seg(t, .55, .7) * (1 - seg(t, .8, .93));
    if (la > 0) add(ctx, () => { FX.polyline(ctx, [[xs, y0], [xi, y0]], S * .02, th.glow, .3 * la); FX.polyline(ctx, [[xs, y0], [xi, y0]], S * .006 * (1 - seg(t, .8, .93)) + .5, '#ffffff', .85 * la); });
    add(ctx, () => {
      // source flare
      const sA = clamp(open) * thin, fl = hash(fr, 1, sd);
      if (t >= tH0 - .02 && sA > 0) {
        FX.blob(ctx, xs, y0, S * .11 * (.85 + .15 * fl), th.glow, .7 * sA);
        FX.blob(ctx, xs, y0, S * .065, th.core, .95 * sA); FX.blob(ctx, xs, y0, S * .035, '#ffffff', sA);
        FX.star(ctx, xs, y0, S * .095 * (.85 + .15 * fl), '#ffffff', .9 * sA, 4, .07, 0);
      }
      // impact on the right
      const iA = seg(t, tH1 - .025, tH1 + .005) * thin, fl2 = .8 + .4 * hash(fr, 7, sd);
      if (iA > 0) {
        FX.blob(ctx, xi, y0, S * .22 * fl2 * iA, th.glow, .65 * iA);
        // splash crown: flickering spikes spraying back off the target
        for (let j = 0; j < 9; j++) {
          const a = PI + (hash(fr, j, sd) - .5) * 2.9, L = S * (.07 + .13 * hash(fr, j + 20, sd)) * iA, tx = xi + cos(a) * (L + S * .03), ty = y0 + sin(a) * (L + S * .03);
          streak(ctx, tx, ty, a + PI, L, S * .04 * iA, th.main, .55 * iA); streak(ctx, tx, ty, a + PI, L * .8, S * .016 * iA, '#ffffff', .9 * iA);
        }
        FX.blob(ctx, xi, y0, S * .12 * iA, th.core, .95 * iA); FX.blob(ctx, xi, y0, S * .06 * iA, '#ffffff', iA, .3);
        FX.star(ctx, xi, y0, S * .17 * iA * fl2, '#ffffff', .85 * iA, 4, .06, .15 * sin(t * 20));
        FX.star(ctx, xi, y0, S * .11 * iA * fl2, th.main, .8 * iA, 4, .1, PI / 4);
      }
      const f = pulse(t, tH1 - .03, tH1 + .12);
      if (f > 0) { FX.blob(ctx, xi, y0, S * .28, th.core, .7 * f); FX.star(ctx, xi, y0, S * .3 * f, '#ffffff', .9 * f, 8, .04, .2); }
      [0, .14, .28].forEach(d => {
        const k = seg(t, tH1 + d, tH1 + d + .22); if (k <= 0 || k >= 1) return;
        const ry = S * lerp(.05, .24, E.outCubic(k)), ka = (1 - k) * thin;
        ctx.save(); ctx.translate(xi, y0); ctx.scale(.34, 1); FX.softRing(ctx, 0, 0, ry, S * .05 * (1 - k) + 1, th.main, .9 * ka); FX.ring(ctx, 0, 0, ry, S * .016 * (1 - k) + .6, th.core, ka); ctx.restore();
      });
      // splash spray bouncing back off the target
      splash.forEach(s => {
        const age = t - s.t0; if (age < 0 || age >= s.life) return;
        const k = age / s.life, d = 6, e = Math.exp(-d * age), ff = (1 - e) / d;
        const x = xi + cos(s.a) * s.v * S * ff, y = y0 + sin(s.a) * s.v * S * ff + s.g * S * age * age, vx = cos(s.a) * s.v * e, vy = sin(s.a) * s.v * e + 2 * s.g * age, a = (1 - k) * edgeA(x, y, S);
        spark(ctx, x, y, vx, vy, s.len * S * (1 - .5 * k) * 1.3, s.w * S * 2.2, th.glow, .45 * a);
        spark(ctx, x, y, vx, vy, s.len * S * (1 - .5 * k), s.w * S, k < .4 ? '#ffffff' : th.main, a);
      });
      // motes left behind
      motes.forEach(m => {
        const k = (t - m.t0) / m.life; if (k <= 0 || k >= 1) return;
        const x = xs + m.x * Lb, y = y0 + m.dy * S * .035 + m.vy * S * (t - m.t0), a = sin(PI * k);
        FX.blob(ctx, x, y, m.sz * S * 3, th.glow, .5 * a); FX.circle(ctx, x, y, m.sz * S * .6, th.core, a);
      });
    });
    fadeEdges(ctx, S, [.06, .1, .06, 0]);   // the beam itself enters from the left edge by design; keep the splash off the other edges
  }
});

/* =====================================================================
   2. drain ドレイン — motes and ribbons are pulled out of the target and stream to the left edge
   ===================================================================== */
FX.effect({
  id: 'drain', name: 'ドレイン', cat: '魔法', frames: 26, themes: ['blood', 'dark', 'nature', 'poison', 'holy', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cy, rng, th } = o, sd = o.seed * 29 + 5;
    const tx = S * .72, ty = cy, R = S * .13;
    const mk = (r, spread, b0, b1) => {
      const a = r() * TAU, d = Math.sqrt(r()) * spread, b = r.sign() * r.range(b0, b1) * S;
      const p0 = [tx + cos(a) * d * S * .75, ty + sin(a) * d * S * 1.15], p3 = [-S * .03, cy + r.range(-.18, .18) * S];
      return [p0, [p0[0] - r.range(.02, .12) * S, p0[1] + b], [lerp(p0[0], p3[0], r.range(.45, .65)), p3[1] + b * r.range(.4, .8)], p3];
    };
    const motes = FX.particles(rng, 46, r => ({ P: mk(r, .1, .04, .26), t0: r.range(.05, .62), life: r.range(.24, .36), sz: r.range(.008, .016), c: r() < .3 }));
    const ribs = FX.particles(rng, 9, r => ({ P: mk(r, .06, .1, .3), t0: r.range(.08, .46), life: r.range(.36, .48), w: r.range(.011, .019), wf: r.range(10, 16), ph: r() * TAU }));
    const A = seg(t, 0, .14) * (1 - seg(t, .7, .92));

    // dark shimmer at the target
    if (A > 0) {
      const haze = () => { ctx.beginPath(); for (let i = 0; i < 40; i++) { const an = i / 40 * TAU, v = FX.fbm(cos(an) * 1.3 + t * 2.5, sin(an) * 1.3 - t * 1.5, sd, 3), rr = R * (.8 + .55 * v); i ? ctx.lineTo(tx + cos(an) * rr * .9, ty + sin(an) * rr * 1.25) : ctx.moveTo(tx + cos(an) * rr * .9, ty + sin(an) * rr * 1.25); } ctx.closePath(); };
      haze();
      const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, R * 1.45);
      g.addColorStop(0, rgba(th.dark, .85 * A)); g.addColorStop(.6, rgba(th.dark, .7 * A)); g.addColorStop(1, rgba(th.dark, .1 * A));
      ctx.fillStyle = g; ctx.fill();
      add(ctx, () => { ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(th.edge, .3 * A); ctx.lineWidth = S * .025; ctx.stroke(); ctx.strokeStyle = rgba(th.main, .55 * A); ctx.lineWidth = S * .006; ctx.stroke(); });
      ctx.save(); ellPath(ctx, tx, ty, R * .95, R * 1.3); ctx.clip(); ctx.lineCap = 'round';
      for (let j = 0; j < 9; j++) {
        const yb = ty - R * 1.3 + (j + .5) / 9 * R * 2.6 + sin(t * TAU * 2 + j) * S * .008;
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) { const x = tx - R + i / 16 * 2 * R, y = yb + sin(x / S * 40 + t * 30 + j * 1.7) * S * .008; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        if (j % 2) { ctx.strokeStyle = rgba(th.dark, .55 * A); ctx.lineWidth = S * .009; ctx.stroke(); }
        else add(ctx, () => { ctx.strokeStyle = rgba(th.glow, .28 * A); ctx.lineWidth = S * .005; ctx.stroke(); });
      }
      ctx.restore();
      add(ctx, () => {
        // broken rings being sucked inward + the life-light at the centre, dimming as it is drained
        ctx.setLineDash([S * .05, S * .035]); ctx.lineCap = 'round';
        for (let j = 0; j < 2; j++) {
          const k = (t * 2.2 + j / 2) % 1, rr = R * (1.6 - 1.2 * E.inQuad(k)), a = A * sin(PI * k);
          ctx.lineDashOffset = -t * S * .6 * (j ? 1 : -1);
          ellRing(ctx, tx, ty, rr * .85, rr * 1.15, S * .006, th.main, .5 * a);
        }
        ctx.setLineDash([]);
        const lc = 1 - .65 * seg(t, .15, .8), fl = .85 + .15 * hash(o.frame, 3, sd);
        FX.blob(ctx, tx, ty, S * .12 * lc * fl, th.glow, .55 * A); FX.blob(ctx, tx, ty, S * .045 * lc, th.core, .9 * A);
      });
    }
    add(ctx, () => {
      // ribbons of life force
      ribs.forEach(rb => {
        const l = (t - rb.t0) / rb.life; if (l <= 0 || l >= 1) return;
        const kh = E.inQuad(l) * 1.4, kt = kh - .42, a0 = Math.max(0, kt), a1 = Math.min(1, kh); if (a1 - a0 < .01) return;
        const pts = [], ws = [], N = 24;
        for (let i = 0; i <= N; i++) {
          const k = lerp(a0, a1, i / N), u = (k - kt) / (kh - kt), p = bez(rb.P, k), q = bez(rb.P, Math.min(1, k + .01)), dx = q[0] - p[0], dy = q[1] - p[1], dl = Math.hypot(dx, dy) || 1, off = sin(k * rb.wf - t * 18 + rb.ph) * S * .012;
          pts.push([p[0] - dy / dl * off, p[1] + dx / dl * off]); ws.push(rb.w * S * Math.pow(Math.sin(PI * clamp(u)), .7));
        }
        const a = Math.pow(Math.sin(PI * l), .5);
        ribbonW(ctx, pts, ws.map(w => w * 2.6), th.glow, .25 * a);
        ribbonW(ctx, pts, ws, th.main, .7 * a);
        ribbonW(ctx, pts, ws.map(w => w * .35), th.core, .9 * a);
      });
      // motes with short trails
      motes.forEach(m => {
        const l = (t - m.t0) / m.life; if (l <= 0 || l >= 1) return;
        const k = l * l, kt = Math.max(0, Math.pow(Math.max(0, l - .14), 2)), p = bez(m.P, k), a = seg(l, 0, .12);
        if (l < .16) { const g = Math.sin(PI * l / .16); FX.star(ctx, m.P[0][0], m.P[0][1], S * .03 * g, th.core, .8 * g, 4, .12); }
        const pts = [], ws = [];
        for (let i = 0; i <= 8; i++) { const kk = lerp(kt, k, i / 8); pts.push(bez(m.P, kk)); ws.push(m.sz * S * 1.5 * i / 8); }
        const col = m.c ? th.accent : th.main;
        ribbonW(ctx, pts, ws, col, .75 * a);
        FX.blob(ctx, p[0], p[1], m.sz * S * 3.4, th.glow, .5 * a);
        FX.circle(ctx, p[0], p[1], m.sz * S * .75, th.core, a);
      });
    });
    // everything melts away towards the left edge (the caster is off-screen)
    ctx.save(); ctx.globalCompositeOperation = 'destination-out';
    const gf = ctx.createLinearGradient(0, 0, S * .16, 0); gf.addColorStop(0, 'rgba(0,0,0,1)'); gf.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gf; ctx.fillRect(0, 0, S * .16, S); ctx.restore();
  }
});

/* =====================================================================
   3. summon_gate 召喚 — a lens-shaped rift of light opens, spirals particles, flashes and closes
   ===================================================================== */
FX.effect({
  id: 'summon_gate', name: '召喚', cat: '演出', frames: 28, themes: ['cosmic', 'holy', 'dark', 'fire', 'ice', 'nature'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 43 + 2, dir = rng.sign();
    const spir = FX.particles(rng, 36, r => ({ a0: r() * TAU, rm: r.range(.22, .44), spin: dir * r.range(2.2, 3.6), t0: r.range(.2, .56), life: r.range(.22, .34), sz: r.range(.006, .013), c: r() < .35 }));
    const stars = FX.particles(rng, 18, r => ({ x: r.range(-1, 1), y: r.range(-1, 1), ph: r(), sp: r.range(.8, 1.4) }));
    const swirl = FX.particles(rng, 6, r => ({ r: r.range(.35, .95), a0: r() * TAU, len: r.range(.8, 1.6), sp: r.range(3, 6) * dir }));
    const rays = FX.particles(rng, 14, (r, i) => ({ a: i / 14 * TAU + r.range(-.12, .12), len: r.range(.3, .46), w: r.range(.03, .06) }));
    const glit = FX.particles(rng, 16, r => ({ a: r() * TAU, d: r.range(.12, .38), t0: r.range(.6, .76), life: r.range(.15, .22), s: r.range(.5, 1) }));
    const H0 = S * .36, W0 = S * .12;
    const kL = E.outCubic(seg(t, 0, .14)), kO = E.outBack(seg(t, .1, .3)), kC = E.inCubic(seg(t, .64, .8));
    const hh = H0 * kL * (1 - .55 * kC), hw = (S * .006 + W0 * kO * (1 + .04 * sin(t * TAU * 3))) * (1 - kC);
    const A = seg(t, 0, .04) * (1 - seg(t, .76, .84));
    const lens = (w, h, jit) => {
      const N = 40, P = [];
      const prof = k => 1 - Math.pow(2 * k - 1, 2);
      for (let i = 0; i <= N; i++) { const k = i / N, n = jit ? (FX.noise2(k * 8, t * 9, sd) - .5) * jit : 0; P.push([cx + w * prof(k) * (1 + n), cy - h + 2 * h * k]); }
      for (let i = N - 1; i > 0; i--) { const k = i / N, n = jit ? (FX.noise2(k * 8 + 20, t * 9, sd) - .5) * jit : 0; P.push([cx - w * prof(k) * (1 + n), cy - h + 2 * h * k]); }
      ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    };
    if (A > 0 && hh > 1) {
      add(ctx, () => {
        ellBlob(ctx, cx, cy, hw * 2.4 + S * .07, hh * 1.12, th.glow, .45 * A);
        streak(ctx, cx, cy - hh + S * .02, -PI / 2, S * .09 * A, S * .02, th.main, .6 * A);
        streak(ctx, cx, cy + hh - S * .02, PI / 2, S * .09 * A, S * .02, th.main, .6 * A);
      });
      // interior: deep colour falling into a bright slit of light
      lens(hw, hh, 0); ctx.save(); ctx.clip();
      const gi = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
      gi.addColorStop(0, rgba(th.edge, A)); gi.addColorStop(.3, rgba(mix(th.dark, th.edge, .45), A)); gi.addColorStop(.5, rgba(mix(th.dark, th.main, .35), A)); gi.addColorStop(.7, rgba(mix(th.dark, th.edge, .45), A)); gi.addColorStop(1, rgba(th.edge, A));
      ctx.fillStyle = gi; ctx.fillRect(cx - hw - 2, cy - hh - 2, hw * 2 + 4, hh * 2 + 4);
      add(ctx, () => {
        ctx.lineCap = 'round';
        swirl.forEach(s => { ctx.strokeStyle = rgba(th.main, .5 * A); ctx.lineWidth = S * .007; ctx.beginPath(); const a = s.a0 + t * s.sp; ctx.ellipse(cx, cy, hw * s.r, hh * s.r * .9, 0, a, a + s.len); ctx.stroke(); });
        stars.forEach(s => { const k = (s.ph + t * s.sp) % 1, x = cx + s.x * hw * k, y = cy + s.y * hh * k * .9; FX.circle(ctx, x, y, S * .006 * (.4 + k), '#ffffff', .9 * Math.sin(PI * k) * A); });
        ellBlob(ctx, cx, cy, hw * .7, hh * .85, th.core, .65 * A);
        ellBlob(ctx, cx, cy, hw * .2 + 1, hh * .75, '#ffffff', .95 * A);
      });
      ctx.restore();
      // glowing rim with a flickering, ragged edge
      ctx.lineJoin = 'round';
      lens(hw, hh, .22); ctx.strokeStyle = rgba(th.edge, .95 * A); ctx.lineWidth = S * .026; ctx.stroke();
      add(ctx, () => {
        lens(hw, hh, .22); ctx.strokeStyle = rgba(th.main, .9 * A); ctx.lineWidth = S * .014; ctx.stroke();
        lens(hw, hh, .1); ctx.strokeStyle = rgba('#ffffff', A); ctx.lineWidth = S * .006; ctx.stroke();
      });
      glint(ctx, cx, cy - hh, S * .06 * (.7 + .3 * kO), th, A, 0, .08);
      glint(ctx, cx, cy + hh, S * .06 * (.7 + .3 * kO), th, A, 0, .08);
    }
    add(ctx, () => {
      // particles spiralling out of the gate
      spir.forEach(p => {
        const k = (t - p.t0) / p.life; if (k <= 0 || k >= 1) return;
        const pos = q => { const r = lerp(.02, p.rm, E.outCubic(q)) * S, a = p.a0 + p.spin * q; return [cx + cos(a) * r, cy + sin(a) * r * .92]; };
        const [x, y] = pos(k), [x0, y0] = pos(Math.max(0, k - .08)), a = Math.sin(PI * k) * edgeA(x, y, S);
        FX.blob(ctx, x, y, p.sz * S * 3, th.glow, .5 * a);
        spark(ctx, x, y, x - x0, y - y0, Math.hypot(x - x0, y - y0) + p.sz * S, p.sz * S * 1.4, p.c ? th.accent : th.main, a);
        FX.circle(ctx, x, y, p.sz * S * .5, '#ffffff', a);
      });
      // the big flash
      const f = pulse(t, .5, .66), kr = seg(t, .52, .64);
      if (f > 0) {
        FX.blob(ctx, cx, cy, S * .48, th.glow, .7 * f); FX.blob(ctx, cx, cy, S * .3, th.core, .9 * f, .2); FX.blob(ctx, cx, cy, S * .14, '#ffffff', f);
        rays.forEach(r => FX.shard(ctx, cx + cos(r.a) * r.len * S * .5 * E.outCubic(kr), cy + sin(r.a) * r.len * S * .5 * E.outCubic(kr), r.a, r.len * S * E.outCubic(kr), r.w * S, th.main, .8 * f));
        FX.star(ctx, cx, cy, S * .46 * f, '#ffffff', f, 4, .035);
      }
      const k = seg(t, .53, .82);
      if (k > 0 && k < 1) { const r = S * lerp(.08, .43, E.outCubic(k)); FX.softRing(ctx, cx, cy, r, S * .035 * (1 - k) + 1, th.main, .8 * (1 - k)); FX.ring(ctx, cx, cy, r, S * .006 * (1 - k) + .5, th.core, 1 - k); }
    });
    // closing glint and lingering glitter
    const g = pulse(t, .72, .9); glint(ctx, cx, cy, S * .12 * g, th, g, 0, .07);
    glit.forEach(p => { const k = (t - p.t0) / p.life; if (k <= 0 || k >= 1) return; const s = Math.sin(PI * k); glint(ctx, cx + cos(p.a) * p.d * S, cy + sin(p.a) * p.d * S - k * S * .03, S * .04 * p.s * s, th, s, PI / 4); });
  }
});

/* =====================================================================
   4. sakura_slash 桜吹雪 — 和-style sword cut and a storm of cherry blossoms
   ===================================================================== */
const SAKURA = { core: '#fff7fa', main: '#ffb8d0', edge: '#ee5f98', dark: '#4d0f2a', glow: '#ffc8dd', accent: '#ffffff' };
// single sakura petal: base at (0,0), notched tip at (0,-L)
function petalPath(ctx, L) {
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(L * .42, -L * .16, L * .52, -L * .72, L * .17, -L);
  ctx.lineTo(0, -L * .84); ctx.lineTo(-L * .17, -L);
  ctx.bezierCurveTo(-L * .52, -L * .72, -L * .42, -L * .16, 0, 0); ctx.closePath();
}
function petalFill(ctx, L, P, back, a) {
  petalPath(ctx, L); ctx.fillStyle = rgba(back ? mix(P.main, P.edge, .42) : P.main, a); ctx.fill();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, L * .6); g.addColorStop(0, rgba(P.edge, .75 * a)); g.addColorStop(1, rgba(P.edge, 0));
  ctx.fillStyle = g; ctx.fill();
  if (!back) { ctx.beginPath(); ctx.ellipse(L * .07, -L * .62, L * .13, L * .22, .2, 0, TAU); ctx.fillStyle = rgba(P.core, .7 * a); ctx.fill(); }
  petalPath(ctx, L); ctx.lineWidth = Math.max(.7, L * .055); ctx.strokeStyle = rgba(mix(P.edge, P.dark, .25), .6 * a); ctx.stroke();
}
// tumbling petal: flip = cos of the flip phase (perspective squash; <0 shows the back side)
function sakuraPetal(ctx, x, y, L, rot, flip, P, a) {
  if (a <= .01 || L < .5) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(Math.max(.1, Math.abs(flip)), 1); ctx.translate(0, L * .5);
  petalFill(ctx, L, P, flip < 0, a); ctx.restore();
}
function sakuraFlower(ctx, x, y, R, rot, flip, P, a, stamen) {
  if (a <= .01 || R < .5) return;
  const back = flip < 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(Math.max(.16, Math.abs(flip)), 1);
  for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(i * TAU / 5); petalFill(ctx, R, P, back, a); ctx.restore(); }
  if (!back) {
    FX.circle(ctx, 0, 0, R * .2, P.edge, .9 * a);
    ctx.strokeStyle = rgba(P.edge, .9 * a); ctx.lineWidth = Math.max(.6, R * .045); ctx.beginPath();
    for (let j = 0; j < 7; j++) { const an = j / 7 * TAU + .3; ctx.moveTo(0, 0); ctx.lineTo(cos(an) * R * .4, sin(an) * R * .4); }
    ctx.stroke();
    for (let j = 0; j < 7; j++) { const an = j / 7 * TAU + .3; FX.circle(ctx, cos(an) * R * .42, sin(an) * R * .42, R * .07, stamen, a); }
  } else FX.circle(ctx, 0, 0, R * .16, mix(P.edge, P.dark, .3), .9 * a);
  ctx.restore();
}
FX.effect({
  id: 'sakura_slash', name: '桜吹雪', cat: '物理', frames: 24, themes: ['neutral', 'blood', 'holy', 'ice', 'dark'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, mir = rng.sign();
    const P = o.theme === 'neutral' ? SAKURA : th, stamen = o.theme === 'neutral' ? '#ffd86b' : P.accent;
    const f = bow(S * .12, S * .3, S * .86, S * .72, -S * .14);
    const petals = FX.particles(rng, 54, r => ({ k: r.range(.04, .96), vt: r.range(-.3, 1.4), vn: r.gauss() * 1.8, L: r.range(.03, .05), rot: r() * TAU, spin: r.range(-9, 9), fl: r() * TAU, fls: r.range(8, 18) * r.sign(), life: r.range(.45, .74), wob: r() * TAU, fw: r.range(6, 11) }));
    const flowers = FX.particles(rng, 10, r => ({ k: r.range(.12, .88), vt: r.range(.2, .9), vn: r.gauss() * 1.3, L: r.range(.036, .05), rot: r() * TAU, spin: r.range(-5, 5), fl: r() * TAU, fls: r.range(5, 10) * r.sign(), life: r.range(.5, .76), wob: r() * TAU, fw: r.range(5, 8) }));
    const twk = FX.particles(rng, 10, r => ({ k: r.range(.1, .9), off: r.range(-.05, .05), t0: r.range(.14, .42), life: r.range(.1, .18), s: r.range(.5, 1) }));
    const TA = .03, TB = .17, head = E.outCubic(seg(t, TA, TB)), tail = .98 * E.inQuad(seg(t, .1, .46));
    const W = S * (.08 * E.outQuad(seg(t, TA, .09)) * (1 - E.inOutQuad(seg(t, .2, .5))) + .004);
    const al = 1 - seg(t, .36, .54), sg = -1;   // the curve is the cutting edge; the body trails on the inner side
    ctx.save(); ctx.translate(cx, cy); ctx.scale(mir, 1); ctx.translate(-cx, -cy);
    // anticipation glint at the start of the cut
    const g0 = pulse(t, -.04, .12), p0 = f(0); glint(ctx, p0[0], p0[1], S * .09 * g0, P, g0, .3);
    // the cut: soft pink aura, then a gradient body from a white razor edge into deep pink
    const lf = u => Math.pow(seg(u, 0, .4), .8);
    add(ctx, () => gradCrescent(ctx, f, tail, head, W * 2.6, [[0, P.glow, 0], [.14, P.glow, .55], [.4, P.edge, .3], [1, P.edge, 0]], al, sg, .2, .7, lf));
    crescent(ctx, f, tail, head, W * 1.05, P.edge, .55 * al, sg, .12, .7);
    gradCrescent(ctx, f, tail, head, W, [[0, '#ffffff', 1], [.12, P.core, 1], [.3, P.main, 1], [.62, P.edge, .9], [1, P.edge, .15]], al, sg, .06, .7, lf);
    add(ctx, () => crescent(ctx, f, tail, head, S * .011, '#ffffff', al, sg, .5, .55));
    // hairline left in the air after the cut
    const hl = seg(t, .15, .2) * (1 - seg(t, .3, .5));
    if (hl > 0) add(ctx, () => crescent(ctx, f, .02, .98, S * .007, '#ffffff', .9 * hl, sg, .5, .5));
    const fl = pulse(t, .08, .3), pm = f(.5);
    if (fl > 0) add(ctx, () => { FX.blob(ctx, pm[0], pm[1], S * .22, P.glow, .5 * fl); FX.star(ctx, pm[0], pm[1], S * .26 * fl, '#ffffff', .85 * fl, 4, .05, .55); });
    // petal storm
    const teOf = k => TA + (TB - TA) * (1 - Math.cbrt(1 - k));
    const fly = (p, flower) => {
      const age = t - teOf(p.k); if (age <= 0 || age >= p.life) return;
      const b = f(p.k), q = tanAt(f, p.k), d = 3.2, ff = (1 - Math.exp(-d * age)) / d;
      const x = b[0] + (q.tx * p.vt + q.nx * p.vn) * S * ff + S * .2 * age + sin(p.wob + age * p.fw) * S * .018;
      const y = b[1] + (q.ty * p.vt + q.ny * p.vn) * S * ff + S * .32 * age * age;
      const ex = cx + (x - cx) * mir, a = seg(age, 0, .03) * (1 - seg(age / p.life, .62, 1)) * edgeA(ex, y, S);
      const rot = p.rot + p.spin * age, flp = cos(p.fl + p.fls * age);
      if (flower) sakuraFlower(ctx, x, y, p.L * S, rot, flp, P, a, stamen); else sakuraPetal(ctx, x, y, p.L * S, rot, flp, P, a);
    };
    petals.forEach(p => fly(p, false)); flowers.forEach(p => fly(p, true));
    twk.forEach(w => { const k = (t - w.t0) / w.life; if (k <= 0 || k >= 1) return; const p = f(w.k), s = Math.sin(PI * k); glint(ctx, p[0], p[1] + w.off * S, S * .045 * w.s * s, P, s, .3); });
    ctx.restore();
    fadeEdges(ctx, S, [.06, .07, .07, .07]);   // petals drifting out melt away rather than being cut
  }
});

/* =====================================================================
   5. guard ガード — an arc shield flashes in front, sparks deflect off it, a ring spreads
   ===================================================================== */
FX.effect({
  id: 'guard', name: 'ガード', cat: '補助', frames: 18, themes: ['neutral', 'holy', 'ice', 'fire', 'thunder', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, fr = o.frame;
    const R = S * .4, ox = cx + S * .24, oy = cy + S * .01, span = .8;
    const ha = PI + rng.range(-.16, .16), hx = ox + cos(ha) * R, hy = oy + sin(ha) * R;
    const spk = FX.particles(rng, 36, r => ({ a: ha + clamp(r.gauss() * 1.6, -1.45, 1.45), v: r.range(1, 2.6), t0: r.range(0, .05), life: r.range(.18, .36), len: r.range(.045, .09), w: r.range(.007, .013), g: r.range(.4, 1.4) }));
    const cracks = FX.particles(rng, 6, (r, i) => { const sg = i % 2 ? 1 : -1, L = r.range(.18, .5), pts = []; for (let j = 0; j <= 5; j++) pts.push([ha + sg * L * j / 5, j ? r.range(-1, 1) : 0]); return pts; });
    const shed = FX.particles(rng, 14, r => ({ a: PI + r.range(-span, span), t0: r.range(.34, .6), life: r.range(.16, .26), vx: r.range(-.12, -.03), vy: r.range(-.14, -.03), sz: r.range(.006, .011) }));
    const ti = .1;
    const kS = E.outBack(seg(t, ti - .03, ti + .08)), sA = seg(t, ti - .03, ti + .01) * (1 - seg(t, .42, .82)) * (t > .4 ? (fr % 2 ? .7 : 1) : 1);
    const Rr = R * (.92 + .08 * kS);
    // incoming hit
    const ki = seg(t, -.04, ti);
    if (ki > 0 && ki < 1) add(ctx, () => { const x = lerp(hx - S * .2, hx, ki); streak(ctx, x - S * .15, hy, 0, S * .15, S * .03, th.glow, .5); streak(ctx, x - S * .12, hy, 0, S * .12, S * .012, '#ffffff', .9); });
    // the shield: glassy band, brightest at its front face
    const band = (R1, wIn, wOut, a0, a1, fill) => {
      const N = 40, prof = u => Math.pow(Math.sin(PI * u), .55); ctx.beginPath();
      for (let i = 0; i <= N; i++) { const u = i / N, a = lerp(a0, a1, u), r = R1 + wOut * prof(u); i ? ctx.lineTo(ox + cos(a) * r, oy + sin(a) * r) : ctx.moveTo(ox + cos(a) * r, oy + sin(a) * r); }
      for (let i = N; i >= 0; i--) { const u = i / N, a = lerp(a0, a1, u), r = R1 - wIn * prof(u); ctx.lineTo(ox + cos(a) * r, oy + sin(a) * r); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    if (sA > 0) add(ctx, () => {
      const wi = S * .09, wo = S * .03, g = ctx.createRadialGradient(ox, oy, Rr - wi, ox, oy, Rr + wo);
      g.addColorStop(0, rgba(th.glow, 0)); g.addColorStop(.45, rgba(th.glow, .25 * sA)); g.addColorStop(.72, rgba(th.main, .7 * sA)); g.addColorStop(.8, rgba('#ffffff', .95 * sA)); g.addColorStop(.88, rgba(th.main, .6 * sA)); g.addColorStop(1, rgba(th.glow, 0));
      band(Rr, wi, wo, PI - span, PI + span, g);
      const g2 = ctx.createRadialGradient(ox, oy, Rr - S * .16, ox, oy, Rr + S * .06);
      g2.addColorStop(0, rgba(th.glow, 0)); g2.addColorStop(.75, rgba(th.glow, .3 * sA)); g2.addColorStop(1, rgba(th.glow, 0));
      band(Rr, S * .16, S * .06, PI - span * 1.05, PI + span * 1.05, g2);
      // ripple of light running along the shield from the hit point
      const kr = E.outCubic(seg(t, ti, ti + .32));
      if (kr > 0 && kr < 1) [-1, 1].forEach(sgn => { const a = ha + sgn * kr * (span + .1); if (Math.abs(a - PI) > span - .05) return; FX.arcSlash(ctx, ox, oy, Rr - S * .01, a - .18, a + .18, S * .07, th.core, .9 * (1 - kr) * sA); });
      // stress cracks of light across the shield face
      const ca = 1 - seg(t, ti + .04, ti + .34);
      if (ca > 0 && t > ti - .01) cracks.forEach(c => { const P = c.map(([a, j]) => [ox + cos(a) * (Rr - S * .012 + j * S * .016), oy + sin(a) * (Rr - S * .012 + j * S * .016)]); FX.polyline(ctx, P, S * .014, th.main, .45 * ca * sA); FX.polyline(ctx, P, S * .005, '#ffffff', ca * sA); });
    });
    add(ctx, () => {
      // impact flash
      const f = pulse(t, ti - .03, ti + .2);
      if (f > 0) {
        FX.blob(ctx, hx, hy, S * .28, th.glow, .7 * f); FX.blob(ctx, hx, hy, S * .12, '#ffffff', f, .3);
        FX.star(ctx, hx, hy, S * .29 * f, '#ffffff', .9 * f, 4, .045, 0);
        FX.star(ctx, hx, hy, S * .16 * f, th.main, .9 * f, 4, .1, PI / 4);
      }
      // rings spreading in the shield plane
      [[ti, .36, .34, .05], [ti + .07, .5, .24, .035]].forEach(([t0, d, rmax, w]) => {
        const k = seg(t, t0, t0 + d); if (k <= 0 || k >= 1) return; const r = S * lerp(.04, rmax, E.outCubic(k));
        ellSoft(ctx, hx, hy, r, S * w * (1 - k) + 1, .36, 1, th.main, .85 * (1 - k)); ellRing(ctx, hx, hy, r * .36, r, S * .006 * (1 - k) + .5, th.core, 1 - k);
      });
      // deflected sparks
      spk.forEach(s => {
        const age = t - ti - s.t0; if (age < 0 || age >= s.life) return;
        const k = age / s.life, d = 5, e = Math.exp(-d * age), ff = (1 - e) / d;
        const x = hx + cos(s.a) * s.v * S * ff, y = hy + sin(s.a) * s.v * S * ff + s.g * S * age * age, a = (1 - k * k) * edgeA(x, y, S);
        spark(ctx, x, y, cos(s.a) * s.v * e, sin(s.a) * s.v * e + 2 * s.g * age, s.len * S * (1 - .4 * k) * 1.8, s.w * S * 1.8, th.glow, .5 * a);
        spark(ctx, x, y, cos(s.a) * s.v * e, sin(s.a) * s.v * e + 2 * s.g * age, s.len * S * (1 - .4 * k), s.w * S * .7, k < .45 ? '#ffffff' : th.accent, a);
      });
      // motes shed by the fading shield
      shed.forEach(m => { const k = (t - m.t0) / m.life; if (k <= 0 || k >= 1) return; const x = ox + cos(m.a) * Rr + m.vx * S * k, y = oy + sin(m.a) * Rr + m.vy * S * k, a = sin(PI * k); FX.blob(ctx, x, y, m.sz * S * 3, th.glow, .45 * a); FX.circle(ctx, x, y, m.sz * S * .6, th.core, a); });
    });
  }
});

/* =====================================================================
   6. counter カウンター — parry flash (two crossing glints), then a sharp return slash
   ===================================================================== */
FX.effect({
  id: 'counter', name: 'カウンター', cat: '物理', frames: 20, themes: ['neutral', 'fire', 'blood', 'thunder', 'ice', 'dark'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, mir = rng.sign();
    const px = cx - S * .1, py = cy - S * .08;
    const clash = FX.particles(rng, 16, r => ({ a: r() * TAU, v: r.range(.8, 1.7), life: r.range(.12, .22), len: r.range(.03, .06), w: r.range(.005, .01), g: r.range(.2, .8) }));
    const cutSp = FX.particles(rng, 26, r => ({ k: r.range(.15, .9), v: r.range(.8, 1.8), n: r.range(-.5, 1.2) * r.sign(), life: r.range(.16, .3), len: r.range(.04, .08) }));
    const f = bow(S * .12, S * .78, S * .9, S * .2, S * .07);
    const TS = .32, TE = .42;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(mir, 1); ctx.translate(-cx, -cy);
    // parry: two crossing white glints
    const kp = E.outExpo(seg(t, -.03, .07)), pa = 1 - E.inQuad(seg(t, .1, .3));
    if (pa > 0) add(ctx, () => {
      const L = S * .42 * kp * (1 - .35 * seg(t, .1, .3));
      FX.blob(ctx, px, py, S * .2 * kp, th.glow, .7 * pa); FX.blob(ctx, px, py, S * .07, '#ffffff', pa, .3);
      [-.42, .42].forEach(a => { FX.shard(ctx, px, py, a, L * 1.15, S * .05 * pa, th.glow, .5 * pa); FX.shard(ctx, px, py, a, L, S * .022 * pa, '#ffffff', pa); FX.shard(ctx, px, py, a + PI / 2, L * .2, S * .014 * pa, '#ffffff', .8 * pa); });
      const kr = seg(t, .02, .3); if (kr < 1) { FX.softRing(ctx, px, py, S * lerp(.04, .2, E.outCubic(kr)), S * .02 * (1 - kr) + 1, th.main, .8 * (1 - kr)); }
      clash.forEach(s => { const age = t - .02; if (age < 0 || age >= s.life) return; const k = age / s.life, d = 6, e = Math.exp(-d * age), ff = (1 - e) / d, x = px + cos(s.a) * s.v * S * ff, y = py + sin(s.a) * s.v * S * ff + s.g * S * age * age; spark(ctx, x, y, cos(s.a) * e, sin(s.a) * e + 2 * s.g * age, s.len * S * (1 - k * .5), s.w * S, k < .4 ? '#ffffff' : th.accent, 1 - k); });
    });
    // tiny glint where the return slash starts (anticipation)
    const ga = pulse(t, .18, .36), sp0 = f(0);
    if (ga > 0) { add(ctx, () => FX.blob(ctx, sp0[0], sp0[1], S * .09 * ga, th.glow, .5 * ga)); glint(ctx, sp0[0], sp0[1], S * .12 * ga, th, ga, .2 + t * 2); }
    // return slash
    const head = E.outExpo(seg(t, TS, TE)), tail = .98 * E.inQuad(seg(t, TE + .03, .76));
    const W = S * .1 * E.outQuad(seg(t, TS, TS + .04)) * (1 - E.inQuad(seg(t, TE + .02, .8)));
    const al = 1 - seg(t, .6, .82);
    if (head > 0 && W > .2) {
      const lf = u => Math.pow(seg(u, 0, .45), .8), sg = 1;   // +normal is the convex (cutting) side of this bow
      add(ctx, () => gradCrescent(ctx, f, tail, head, W * 2.7, [[0, th.glow, 0], [.12, th.glow, .5], [.4, th.edge, .25], [1, th.edge, 0]], al, sg, .2, .66, lf));
      crescent(ctx, f, tail, head, W * 1.04, th.edge, .5 * al, sg, .12, .66);
      gradCrescent(ctx, f, tail, head, W, [[0, '#ffffff', 1], [.1, th.core, 1], [.28, th.main, 1], [.6, th.edge, .9], [1, th.edge, .1]], al, sg, .06, .66, lf);
      add(ctx, () => crescent(ctx, f, tail, head, S * .011, '#ffffff', al, sg, .5, .55));
    }
    // sharp cut flash
    const cf = pulse(t, TE - .03, TE + .14), pm = f(.5);
    if (cf > 0) add(ctx, () => {
      FX.blob(ctx, pm[0], pm[1], S * .3, th.glow, .55 * cf);
      const q = tanAt(f, .5), a = Math.atan2(q.ty, q.tx); FX.shard(ctx, pm[0], pm[1], a, S * .95 * cf, S * .03, '#ffffff', .9 * cf);
      FX.star(ctx, pm[0], pm[1], S * .22 * cf, '#ffffff', cf, 4, .06, a + PI / 4);
    });
    // sparks thrown off the cut
    add(ctx, () => cutSp.forEach(s => {
      const te = TS + (TE - TS) * s.k * .6, age = t - te; if (age < 0 || age >= s.life) return;
      const b = f(s.k), q = tanAt(f, s.k), dx = q.tx + q.nx * s.n, dy = q.ty + q.ny * s.n, dl = Math.hypot(dx, dy), k = age / s.life, d = 5, e = Math.exp(-d * age), ff = (1 - e) / d;
      const x = b[0] + dx / dl * s.v * S * ff, y = b[1] + dy / dl * s.v * S * ff + S * .6 * age * age;
      const ea = (1 - k) * edgeA(cx + (x - cx) * mir, y, S);
      spark(ctx, x, y, dx * e, dy * e + 1.2 * age, s.len * S * (1 - .5 * k) * 1.3, S * .02, th.glow, .45 * ea);
      spark(ctx, x, y, dx * e, dy * e + 1.2 * age, s.len * S * (1 - .5 * k), S * .009, k < .4 ? '#ffffff' : th.accent, ea);
    }));
    ctx.restore();
  }
});

/* =====================================================================
   7. gravity 重力 — a dark sphere forms above and crushes down; rings flatten, rubble is pulled in
   ===================================================================== */
FX.effect({
  id: 'gravity', name: '重力', cat: '魔法', frames: 26, themes: ['dark', 'cosmic', 'earth', 'poison'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 53 + 1, fr = o.frame;
    const sy0 = cy - S * .19, gy = cy + S * .22, R0 = S * .11;
    const motes = FX.particles(rng, 22, r => ({ a: r() * TAU, d: r.range(.16, .3), t0: r.range(-.06, .22), life: r.range(.14, .22), sz: r.range(.006, .012), c: r() < .35 }));
    const rings = [0, 1, 2].map(i => ({ tilt: (i - 1) * .6 + rng.range(-.1, .1), sp: rng.range(1.2, 2) * (i % 2 ? -1 : 1), sc: 1.4 + i * .22, ph: rng() * TAU }));
    const lines = FX.particles(rng, 14, r => ({ x: r.range(-.34, .34), d: r.range(0, .06), len: r.range(.12, .24), w: r.range(.005, .012) }));
    const rubble = FX.particles(rng, 12, r => { const sgn = r.sign(); return { x: sgn * r.range(.14, .4), y: r.range(-.025, .045), sz: r.range(.022, .042), rot: r() * TAU, spin: r.range(-5, 5), t0: r.range(.44, .52), pull: r.range(.3, .42), verts: rockVerts(r, r.int(5, 7)), lift: r.range(.03, .08) }; });
    const pebbles = FX.particles(rng, 22, r => ({ a: r() * TAU, d: r.range(.3, .46), t0: r.range(.48, .7), life: r.range(.16, .26), sz: r.range(.005, .01) }));
    const cracks = FX.particles(rng, 8, (r, i) => { const a = i / 8 * TAU + r.range(-.25, .25), L = r.range(.16, .3), pts = []; for (let j = 0; j <= 5; j++) { const u = j / 5, an = a + (j ? r.range(-.25, .25) : 0); pts.push([cos(an) * L * u, sin(an) * L * u]); } return pts; });
    const tc = .36, ti = .46;
    const grow = E.outBack(seg(t, 0, .3)), fall = E.inCubic(seg(t, tc, ti));
    const ks = E.outCubic(seg(t, ti, ti + .1)), kGone = E.inQuad(seg(t, ti + .04, ti + .3));
    const Rs = R0 * grow, sY = lerp(sy0, gy, fall);
    const C = { shade: mix(th.dark, '#3a3540', .5), lit: mix(mix(th.dark, '#6a6270', .5), th.main, .35), line: mix(th.dark, '#000000', .5) };
    const crA = seg(t, ti - .01, ti + .03) * (1 - seg(t, .76, .96)), kcr = E.outCubic(seg(t, ti, ti + .12));

    // crater shadow and cracks
    if (crA > 0) {
      const g = ctx.createRadialGradient(cx, gy, 0, cx, gy, S * .3 * kcr + 1);
      g.addColorStop(0, rgba(th.dark, .85 * crA)); g.addColorStop(.6, rgba(th.dark, .45 * crA)); g.addColorStop(1, rgba(th.dark, 0));
      ctx.save(); ctx.translate(cx, gy); ctx.scale(1, .24); ctx.translate(-cx, -gy); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, gy, S * .3 * kcr + 1, 0, TAU); ctx.fill(); ctx.restore();
      const cl = E.outCubic(seg(t, ti, ti + .08));
      cracks.forEach(pts => { const P = pts.map(p => [cx + p[0] * S * cl, gy + p[1] * S * cl * .24]); FX.polyline(ctx, P, S * .012, mix(th.dark, '#000000', .5), .9 * crA); add(ctx, () => FX.polyline(ctx, P, S * .005, th.main, .8 * crA * (1 - seg(t, ti + .1, .8)))); });
    }
    // ground rings: outward shock on impact, then rings contracting inward (pull)
    add(ctx, () => {
      const k = seg(t, ti, ti + .3);
      if (k > 0 && k < 1) rings.forEach((r, i) => { const rx = lerp(R0 * r.sc, S * (.3 + .06 * i), E.outCubic(k)); ellSoft(ctx, cx, gy, rx, S * .03 * (1 - k) + 1, 1, .2, th.main, .75 * (1 - k)); ellRing(ctx, cx, gy, rx, rx * .2, S * .005, th.core, .8 * (1 - k)); });
      for (let j = 0; j < 3; j++) {
        const kk = seg(t, ti + .1 + j * .08, ti + .34 + j * .08); if (kk <= 0 || kk >= 1) continue;
        const rx = S * lerp(.42, .04, E.inQuad(kk)), a = Math.sin(PI * kk);
        ellSoft(ctx, cx, gy, rx, S * .02, 1, .22, th.edge, .7 * a); ellRing(ctx, cx, gy, rx, rx * .22, S * .004, th.main, .8 * a);
      }
    });
    // rubble pulled into the crater
    rubble.forEach(rb => {
      const kp = seg(t, rb.t0, rb.t0 + .06), kpull = E.inQuad(seg(t, rb.t0 + .04, rb.t0 + rb.pull)); if (kp <= 0 || kpull >= 1) return;
      const jx = (hash(fr, rb.rot * 100, sd) - .5) * S * .006;
      const x = cx + rb.x * S * (1 - kpull) + jx, y = gy + rb.y * S * (1 - kpull) - rb.lift * S * Math.sin(PI * kp) * (1 - kpull), sz = rb.sz * S * (1 - .6 * kpull) * E.outBack(kp);
      const ra = 1 - seg(kpull, .75, 1);
      add(ctx, () => FX.blob(ctx, x, y, sz * 1.6, th.glow, .35 * ra));
      if (kpull > .05) add(ctx, () => spark(ctx, x, y, -Math.sign(rb.x), 0, S * .08 * kpull, sz * .6, th.main, .6 * (1 - kpull)));
      rock(ctx, x, y, rb.rot + rb.spin * t, sz, rb.verts, C, ra);
    });
    add(ctx, () => pebbles.forEach(p => { const k = (t - p.t0) / p.life; if (k <= 0 || k >= 1) return; const r = p.d * S * (1 - E.inQuad(k)), x = cx + cos(p.a) * r, y = gy + sin(p.a) * r * .22; spark(ctx, x, y, -cos(p.a), -sin(p.a) * .22, S * .03, p.sz * S * 1.4, th.main, sin(PI * k)); }));
    // pressure lines driven down onto the target
    add(ctx, () => lines.forEach(l => { const k = seg(t, tc - .04 + l.d, tc + .14 + l.d); if (k <= 0 || k >= 1) return; const y = lerp(S * .1, gy, E.inQuad(k)), y0 = Math.max(S * .05, y - l.len * S * Math.sin(PI * k)), L = y - y0; if (L > 1) streak(ctx, cx + l.x * S, y0, PI / 2, L, l.w * S, th.main, .7 * Math.sin(PI * k)); }));
    // motes converging while the sphere forms
    add(ctx, () => motes.forEach(m => { const k = (t - m.t0) / m.life; if (k <= 0 || k >= 1 || t > tc) return; const r = (m.d * (1 - E.inQuad(k)) + .03) * S, x = cx + cos(m.a) * r, y = sy0 + sin(m.a) * r; spark(ctx, x, y, -cos(m.a), -sin(m.a), S * .045, m.sz * S * 1.3, m.c ? th.accent : th.main, Math.sin(PI * k) * edgeA(x + cos(m.a) * S * .045, y + sin(m.a) * S * .045, S, .1)); }));
    // distortion rings around the sphere: tilted orbits that squash flat as it falls
    const sph = (x, y, R, sx, syy, A) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, syy);
      add(ctx, () => FX.blob(ctx, 0, 0, R * 2.1, th.glow, .45 * A));
      FX.softRing(ctx, 0, 0, R * 1.32, R * .2, th.dark, .6 * A);
      const g = ctx.createRadialGradient(-R * .15, -R * .15, 0, 0, 0, R);
      g.addColorStop(0, rgba('#000000', A)); g.addColorStop(.55, rgba(th.dark, A)); g.addColorStop(.86, rgba(mix(th.dark, th.edge, .55), A)); g.addColorStop(1, rgba(th.edge, .9 * A));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      add(ctx, () => {
        FX.softRing(ctx, 0, 0, R * .95, R * .12, th.main, .8 * A); FX.ring(ctx, 0, 0, R * 1.01, Math.max(.8, S * .005), th.core, .9 * A); FX.ring(ctx, 0, 0, R * 1.22, Math.max(.6, S * .003), th.main, .5 * A);
        ctx.lineCap = 'round'; ctx.strokeStyle = rgba(th.edge, .55 * A); ctx.lineWidth = R * .07;
        for (let j = 0; j < 3; j++) { const a = j * TAU / 3 + t * 9; ctx.beginPath(); ctx.arc(0, 0, R * .62, a, a + 1.2); ctx.stroke(); }
      });
      ctx.restore();
    };
    if (t < ti + .32 && Rs > .5) {
      const orb = (front) => add(ctx, () => rings.forEach(r => {
        if (t >= ti) return;
        const rx = Rs * r.sc * (1 + .35 * fall), q = lerp(.28 + .16 * sin(t * TAU * r.sp + r.ph), .08, fall), tl = lerp(r.tilt, 0, fall), a = grow > .05 ? 1 : 0;
        ctx.save(); ctx.translate(cx, sY); ctx.rotate(tl); ctx.strokeStyle = rgba(th.main, .7 * a); ctx.lineWidth = S * .006; ctx.beginPath(); ctx.ellipse(0, 0, rx, rx * q, 0, front ? 0 : PI, front ? PI : TAU); ctx.stroke();
        ctx.strokeStyle = rgba(th.glow, .25 * a); ctx.lineWidth = S * .018; ctx.stroke(); ctx.restore();
      }));
      orb(false);
      if (t < ti) sph(cx, sY, Rs, lerp(1, .84, fall), lerp(1, 1.22, fall), 1);
      else sph(cx, gy - R0 * .2 * (1 - ks), R0 * (1 - kGone), 1 + .9 * ks, 1 - .72 * ks, 1 - seg(kGone, .7, 1));
      orb(true);
    }
    // impact: flat, heavy flash
    add(ctx, () => {
      const f = pulse(t, ti - .02, ti + .16);
      if (f > 0) { ellBlob(ctx, cx, gy, S * .42, S * .12, th.glow, .55 * f); ellBlob(ctx, cx, gy, S * .3 * (.6 + .4 * f), S * .06, th.core, .85 * f); FX.shard(ctx, cx, gy, 0, S * .85 * f, S * .022, '#ffffff', .9 * f); }
    });
  }
});

/* =====================================================================
   8. light_rain 光の矢 — arrows of light rain down diagonally and stab around the centre
   ===================================================================== */
function lightArrow(ctx, x, y, ang, L, S, th, a) {
  if (a <= .003 || L <= 1) return;
  const c = cos(ang), s = sin(ang);
  streak(ctx, x - c * L * 1.8, y - s * L * 1.8, ang, L * 1.8, S * .05, th.glow, .28 * a);
  streak(ctx, x - c * L, y - s * L, ang, L, S * .022, th.main, .85 * a);
  streak(ctx, x - c * L * .85, y - s * L * .85, ang, L * .85, S * .009, '#ffffff', a);
  // fletching
  const fx = x - c * L * .8, fy = y - s * L * .8;
  [-2.55, 2.55].forEach(d => streak(ctx, fx + cos(ang + d) * S * .04, fy + sin(ang + d) * S * .04, ang + d + PI, S * .04, S * .011, th.main, .85 * a));
  // arrowhead with barbs
  const hl = S * .06, hw = S * .026, nx = -s, ny = c;
  const pts = [[x + c * hl * .55, y + s * hl * .55], [x - c * hl * .45 + nx * hw, y - s * hl * .45 + ny * hw], [x - c * hl * .2, y - s * hl * .2], [x - c * hl * .45 - nx * hw, y - s * hl * .45 - ny * hw]];
  FX.blob(ctx, x, y, S * .055, th.glow, .6 * a);
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = rgba(th.main, a); ctx.fill();
  ctx.lineWidth = S * .004; ctx.strokeStyle = rgba('#ffffff', a); ctx.lineJoin = 'round'; ctx.stroke();
  FX.shard(ctx, x - c * hl * .05, y - s * hl * .05, ang, hl * .8, hw * .7, '#ffffff', a);
}
FX.effect({
  id: 'light_rain', name: '光の矢', cat: '魔法', frames: 24, themes: ['holy', 'neutral', 'ice', 'thunder', 'cosmic', 'fire'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, mir = rng.sign(), N = 26;
    const ang = PI / 2 - .4, dc = cos(ang), ds = sin(ang);
    const arrows = FX.particles(rng, N, (r, i) => ({ x: cx + r.range(-.28, .28) * S, y: cy + S * .1 + r.range(-.1, .12) * S, t0: -.06 + i / N * .56 + r.range(-.015, .015), dur: r.range(.09, .12), L: r.range(.18, .25), sp: FX.particles(r, 4, rr => ({ a: -PI / 2 + rr.range(-1, 1), v: rr.range(.5, 1.1), len: rr.range(.02, .04) })) })).sort((a, b) => a.y - b.y);
    const motes = FX.particles(rng, 16, r => ({ x: r.range(-.3, .3), y: r.range(-.02, .2), t0: r.range(.25, .7), life: r.range(.2, .3), sz: r.range(.006, .012) }));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(mir, 1); ctx.translate(-cx, -cy);
    // ground glow builds as arrows land
    const gA = seg(t, .06, .3) * (1 - seg(t, .62, .92));
    add(ctx, () => ellBlob(ctx, cx, cy + S * .12, S * .38, S * .11, th.glow, .35 * gA));
    arrows.forEach(ar => {
      const tl = ar.t0 + ar.dur, D = (ar.y + S * .15) / ds;
      if (t >= ar.t0 && t < tl) {                          // falling
        const k = (t - ar.t0) / ar.dur, d = D * (1 - k);
        add(ctx, () => lightArrow(ctx, ar.x - dc * d, ar.y - ds * d, ang, ar.L * S, S, th, 1));
      } else if (t >= tl) {                                // stuck in the ground, dissolving from the tail
        const k = seg(t, tl, tl + .26); if (k >= 1) return;
        const L = ar.L * S * .55 * (1 - E.inQuad(k)), bx = ar.x + dc * S * .01, by = ar.y + ds * S * .01;
        add(ctx, () => {
          streak(ctx, bx - dc * L, by - ds * L, ang, L, S * .032, th.glow, .45 * (1 - k));
          streak(ctx, bx - dc * L, by - ds * L, ang, L, S * .016, th.main, .8 * (1 - k));
          streak(ctx, bx - dc * L, by - ds * L, ang, L, S * .007, '#ffffff', (1 - k));
          const kg = seg(t, tl, tl + .12);
          if (kg < 1) {
            FX.blob(ctx, ar.x, ar.y, S * .07 * (1 - kg), th.core, .8 * (1 - kg));
            FX.star(ctx, ar.x, ar.y, S * .08 * (1 - kg * .5), '#ffffff', 1 - kg, 4, .08, 0);
            ellRing(ctx, ar.x, ar.y, S * lerp(.015, .08, E.outCubic(kg)), S * lerp(.005, .024, E.outCubic(kg)), S * .006 * (1 - kg) + .5, th.main, .9 * (1 - kg));
          }
          ar.sp.forEach(s => { const age = t - tl, kk = age / .16; if (kk >= 1) return; const x = ar.x + cos(s.a) * s.v * S * age, y = ar.y + sin(s.a) * s.v * S * age + S * 1.2 * age * age; spark(ctx, x, y, cos(s.a), sin(s.a) + 2.4 * age, s.len * S, S * .006, '#ffffff', 1 - kk); });
        });
      }
    });
    add(ctx, () => motes.forEach(m => { const k = (t - m.t0) / m.life; if (k <= 0 || k >= 1) return; const x = cx + m.x * S, y = cy + m.y * S - k * S * .08, a = Math.sin(PI * k); FX.blob(ctx, x, y, m.sz * S * 2.6, th.glow, .5 * a); FX.star(ctx, x, y, m.sz * S * 2.2, '#ffffff', a, 4, .15); }));
    ctx.restore();
    fadeEdges(ctx, S, [.2, .09, 0, .09]);   // arrows materialise out of the sky instead of being cut by the frame
  }
});

/* =====================================================================
   9. thorn_bind 茨 — thorny vines burst up, coil around the centre, squeeze, then wither
   ===================================================================== */
FX.effect({
  id: 'thorn_bind', name: '茨', cat: '魔法', frames: 28, themes: ['nature', 'dark', 'poison', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, sd = o.seed * 61 + 4, NV = 5, NS = 46;
    const gy = cy + S * .36;
    const vines = FX.particles(rng, NV, (r, i) => ({
      gx: cx + (i - (NV - 1) / 2) / (NV - 1) * S * .46 + r.range(-.03, .03) * S, top: cy - S * r.range(.24, .31), a0: r() * TAU,
      turns: r.range(1.1, 1.45) * (i % 2 ? 1 : -1), Rc: r.range(.17, .22) * S, w0: r.range(.026, .034) * S, t0: .02 + i * .035 + r.range(0, .03), nz: r() * 50,
      frags: FX.particles(r, 8, rr => ({ u: rr.range(.15, 1), vx: rr.range(-.15, .15), rot: rr() * TAU, spin: rr.range(-8, 8), sz: rr.range(.012, .022) }))
    }));
    const dirt = FX.particles(rng, 18, r => ({ v: r.int(0, NV - 1), a: -PI / 2 + r.range(-1.1, 1.1), sp: r.range(.4, .9), sz: r.range(.008, .016), life: r.range(.18, .3) }));
    const motes = FX.particles(rng, 16, r => ({ a: r() * TAU, d: r.range(.04, .2), t0: r.range(.3, .55), life: r.range(.16, .24), sz: r.range(.006, .012) }));
    const kq = E.outBack(seg(t, .3, .4)), squeeze = 1 - .14 * kq;
    const wk = seg(t, .54, .72), crumble = E.inQuad(seg(t, .6, .84));
    const withered = mix(th.dark, '#7a6a55', .45);
    const body = mix(mix(th.edge, th.dark, .32), withered, wk), dark = mix(th.dark, '#000000', .3), hi = mix(th.main, withered, wk);
    const midc = mix(mix(th.edge, th.main, .2), withered, wk), thornc = mix(mix(th.edge, th.main, .4), withered, wk);
    const VP = (v, u) => {
      const a = v.a0 + v.turns * TAU * u, Rr = v.Rc * (1 - .3 * u) * squeeze, k = smooth(seg(u, 0, .24));
      const nz = (FX.noise2(u * 6, v.nz, sd) - .5) * S * .03;
      return [lerp(v.gx, cx + sin(a) * Rr, k) + nz, lerp(gy, v.top, u) + cos(a) * Rr * .2 * k, cos(a) * k];
    };
    const runs = [[], []];                                  // [back runs, front runs]
    vines.forEach(v => {
      const grow = E.outCubic(seg(t, v.t0, v.t0 + .26)), um = grow * (1 - crumble); if (um < .01) return;
      const pts = []; for (let i = 0; i <= NS; i++) { const u = um * i / NS; pts.push({ u, p: VP(v, u) }); }
      const wOf = u => v.w0 * (1 - .62 * u) * Math.min(1, (um - u) / .07 + .05) * (1 - .35 * wk);
      let cur = [], side = null;
      const flush = () => { if (cur.length > 1) runs[side ? 1 : 0].push({ v, pts: cur, wOf, um }); cur = []; };
      pts.forEach((q, i) => { const s = q.p[2] >= 0; if (side !== null && s !== side) { const last = cur[cur.length - 1]; flush(); cur.push(last); } side = s; cur.push(q); });
      flush();
    });
    const drawRun = (r, front) => {
      const P = r.pts.map(q => [q.p[0], q.p[1]]), Wd = r.pts.map(q => r.wOf(q.u));
      const bc = front ? body : mix(body, th.dark, .5), hc = front ? hi : mix(hi, th.dark, .5);
      // thorns (under the stem so their bases are hidden): dark-outlined, lit hooks
      ctx.fillStyle = rgba(front ? thornc : mix(thornc, th.dark, .6), 1);
      ctx.strokeStyle = rgba(dark, 1); ctx.lineWidth = S * .006; ctx.lineJoin = 'miter';
      ctx.beginPath();
      r.pts.forEach((q, i) => {
        const j = Math.round(q.u * 40); if (i === 0 || i === r.pts.length - 1 || Math.abs(q.u * 40 - j) > 40 / NS / 2 || j < 3) return;
        const a = r.pts[i - 1].p, b = r.pts[i + 1].p, dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, tx = dx / dl, ty = dy / dl, sg = j % 2 ? 1 : -1, nx = -ty * sg, ny = tx * sg;
        const w = r.wOf(q.u), L = S * .042 * (1 - .45 * q.u) * (1 - .4 * wk), x = q.p[0], y = q.p[1];
        ctx.moveTo(x - tx * S * .011, y - ty * S * .011); ctx.lineTo(x + nx * (w * .5 + L) + tx * L * .6, y + ny * (w * .5 + L) + ty * L * .6); ctx.lineTo(x + tx * S * .011, y + ty * S * .011); ctx.closePath();
      });
      ctx.stroke(); ctx.fill();
      ribbonW(ctx, P, Wd.map(w => w + S * .008), dark, 1);
      ribbonW(ctx, P, Wd, bc, 1);
      ribbonW(ctx, P.map((p, i) => [p[0] - Wd[i] * .1, p[1] - Wd[i] * .14]), Wd.map(w => w * .58), front ? midc : mix(midc, th.dark, .5), .85);
      ribbonW(ctx, P.map((p, i) => [p[0] - Wd[i] * .16, p[1] - Wd[i] * .24]), Wd.map(w => w * .18), hc, .7);
    };
    // dirt bursts where the vines break the ground
    vines.forEach((v, i) => {
      const k = seg(t, v.t0, v.t0 + .3); if (k <= 0 || k >= 1) return;
      puff(ctx, v.gx, gy - S * .02 * k, S * (.03 + .05 * E.outCubic(k)), mix(th.dark, '#3a3530', .5), .7 * (1 - k));
    });
    dirt.forEach(d => { const v = vines[d.v], age = t - v.t0; if (age < 0 || age >= d.life) return; const k = age / d.life, x = v.gx + cos(d.a) * d.sp * S * age, y = gy + sin(d.a) * d.sp * S * age + S * 2.2 * age * age; FX.circle(ctx, x, y, d.sz * S * (1 - k * .5), mix(th.dark, '#4a4038', .5), 1 - k); });
    runs[0].forEach(r => drawRun(r, false));
    // binding glow at the core
    const bA = pulse(t, .3, .62);
    if (bA > 0) add(ctx, () => {
      ellBlob(ctx, cx, cy, S * .2, S * .28, th.glow, .45 * bA);
      const kr = seg(t, .32, .48); if (kr < 1) ellSoft(ctx, cx, cy, S * lerp(.28, .1, E.outCubic(kr)), S * .02 * (1 - kr) + 1, 1, 1.3, th.main, .55 * Math.sin(PI * kr));
    });
    runs[1].forEach(r => drawRun(r, true));
    if (bA > 0) add(ctx, () => runs[1].forEach(r => ribbonW(ctx, r.pts.map(q => [q.p[0], q.p[1]]), r.pts.map(q => r.wOf(q.u) * .5), th.glow, .35 * bA)));
    const sq = pulse(t, .33, .47); if (sq > 0) glint(ctx, cx, cy, S * .16 * sq, th, sq, PI / 4, .07);
    add(ctx, () => motes.forEach(m => { const k = (t - m.t0) / m.life; if (k <= 0 || k >= 1) return; const x = cx + cos(m.a) * m.d * S, y = cy + sin(m.a) * m.d * S * 1.3 - k * S * .06, a = Math.sin(PI * k); FX.blob(ctx, x, y, m.sz * S * 3, th.glow, .5 * a); FX.circle(ctx, x, y, m.sz * S * .6, th.accent, a); }));
    // withered fragments falling as the vines crumble from the tips
    vines.forEach(v => v.frags.forEach(fg => {
      const tf = .6 + .24 * Math.sqrt(clamp(1 - fg.u)), age = t - tf; if (age < 0 || age > .14 || fg.u > E.outCubic(seg(tf, v.t0, v.t0 + .26))) return;
      const p = VP(v, fg.u), k = age / .14, x = p[0] + fg.vx * S * age, y = p[1] + S * 3 * age * age;
      FX.shard(ctx, x, y, fg.rot + fg.spin * age, fg.sz * S * 1.6, fg.sz * S * .7, withered, (1 - k) * edgeA(x, y, S));
    }));
  }
});

/* =====================================================================
   10. ultimate 奥義 — full flash, giant cross slash, god rays, shockwaves, glittering debris
   ===================================================================== */
FX.effect({
  id: 'ultimate', name: '奥義', cat: '演出', frames: 32, themes: ['holy', 'fire', 'blood', 'dark', 'ice', 'cosmic', 'thunder'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, fr = o.frame;
    const rot0 = rng.range(-.12, .12);
    const rays = FX.particles(rng, 18, (r, i) => ({ a: i / 18 * TAU + r.range(-.08, .08), w: r.range(.05, .11), len: r.range(.38, .47), c: i % 2 }));
    const debris = FX.particles(rng, 46, r => ({ a: r() * TAU, v: r.range(.5, 1.5), t0: r.range(.2, .3), life: r.range(.45, .72), sz: r.range(.009, .022), tw: r.range(25, 45), ph: r() * TAU, shard: r() < .5, rot: r() * TAU, spin: r.range(-8, 8), g: r.range(.15, .45) }));
    const conv = FX.particles(rng, 22, r => ({ a: r() * TAU, d: r.range(.22, .32), len: r.range(.06, .12), t0: r.range(-.06, .04) }));
    const slashes = [{ a: PI / 4 + rot0, t0: .08 }, { a: -PI / 4 + rot0, t0: .14 }];
    // anticipation: energy converging
    add(ctx, () => {
      conv.forEach(c => { const k = seg(t, c.t0, c.t0 + .1); if (k <= 0 || k >= 1) return; const d = c.d * S * (1 - E.inQuad(k)) + S * .02; spark(ctx, cx + cos(c.a) * d, cy + sin(c.a) * d, -cos(c.a), -sin(c.a), c.len * S, S * .01, th.main, Math.sin(PI * k)); });
      const g = seg(t, 0, .12) * (1 - seg(t, .12, .2)); if (g > 0) { FX.blob(ctx, cx, cy, S * .14 * g, th.glow, .7 * g); FX.star(ctx, cx, cy, S * .14 * g, '#ffffff', g, 4, .08, rot0); }
    });
    // god rays
    const kr = E.outCubic(seg(t, .19, .3)), rA = seg(t, .19, .23) * (1 - seg(t, .5, .86));
    if (rA > 0) add(ctx, () => {
      const rr = rot0 + t * .35;
      rays.forEach(r => {
        const a = r.a + rr, L = r.len * S * kr; if (L < 2) return;
        const g = ctx.createLinearGradient(cx, cy, cx + cos(a) * L, cy + sin(a) * L);
        g.addColorStop(0, rgba(th.core, .8 * rA)); g.addColorStop(.3, rgba(r.c ? th.main : th.glow, .45 * rA)); g.addColorStop(1, rgba(th.glow, 0));
        ctx.fillStyle = g;
        [[1, 1], [.45, .9]].forEach(([wk, ak]) => { const w = r.w * wk; ctx.globalAlpha = ak; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cos(a - w) * L, cy + sin(a - w) * L); ctx.quadraticCurveTo(cx + cos(a) * L * 1.04, cy + sin(a) * L * 1.04, cx + cos(a + w) * L, cy + sin(a + w) * L); ctx.closePath(); ctx.fill(); });
        ctx.globalAlpha = 1;
      });
    });
    // whole-canvas flash: a plateaued radial wash that fills the frame but reaches zero just inside the edges (no visible square on a game screen)
    const F = pulse(t, .17, .34);
    if (F > 0) add(ctx, () => {
      const R = S * .485, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, rgba('#ffffff', .95 * F)); g.addColorStop(.35, rgba(th.core, .85 * F)); g.addColorStop(.62, rgba(th.glow, .6 * F)); g.addColorStop(.85, rgba(th.glow, .22 * F)); g.addColorStop(1, rgba(th.glow, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    });
    // the cross slash
    const sA = 1 - seg(t, .5, .74);
    slashes.forEach(s => {
      const k1 = E.outExpo(seg(t, s.t0, s.t0 + .06)); if (k1 <= 0 || sA <= 0) return;
      const Lh = S * .45, k0 = .5 * E.inQuad(seg(t, .4, .74)), kb = Math.min(1 - k0, k1); if (kb - k0 < .01) return;
      const W = S * .062 * (1 + .45 * E.outQuad(seg(t, .3, .6))) * (1 - E.inQuad(seg(t, .5, .74))) * Math.min(1, k1 * 3);
      // drawn in the slash's own frame: x along the cut, y across it (gradients run across the width)
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(s.a);
      const xa = -Lh + 2 * Lh * k0, xb = -Lh + 2 * Lh * kb;
      const lens = w => { const N = 20; ctx.beginPath(); for (let i = 0; i <= N; i++) { const u = i / N; ctx.lineTo(lerp(xa, xb, u), -w * Math.pow(Math.sin(PI * u), .6)); } for (let i = N; i >= 0; i--) { const u = i / N; ctx.lineTo(lerp(xa, xb, u), w * Math.pow(Math.sin(PI * u), .6)); } ctx.closePath(); };
      const grad = (w, stops, a) => { const g = ctx.createLinearGradient(0, -w, 0, w); stops.forEach(([p, c, al]) => g.addColorStop(p, rgba(c, al * a))); return g; };
      add(ctx, () => { ellBlob(ctx, (xa + xb) / 2, 0, (xb - xa) * .5, W * 2.6, th.glow, .5 * sA); ellBlob(ctx, (xa + xb) / 2, 0, (xb - xa) * .42, W * 1.4, th.glow, .35 * sA); });
      lens(W); ctx.fillStyle = grad(W, [[0, th.edge, .2], [.18, th.edge, .95], [.36, th.main, 1], [.5, th.core, 1], [.64, th.main, 1], [.82, th.edge, .95], [1, th.edge, .2]], sA); ctx.fill();
      add(ctx, () => { lens(W * .3 + 1); ctx.fillStyle = rgba('#ffffff', sA); ctx.fill(); });
      ctx.restore();
    });
    add(ctx, () => {
      // centre flare
      const cA = seg(t, .16, .22) * (1 - seg(t, .3, .8));
      if (cA > 0) { FX.blob(ctx, cx, cy, S * .26, th.glow, .7 * cA); FX.blob(ctx, cx, cy, S * .1, '#ffffff', cA, .3); FX.star(ctx, cx, cy, S * .4 * cA, '#ffffff', .9 * cA, 4, .04, rot0); FX.star(ctx, cx, cy, S * .26 * cA, th.main, .8 * cA, 4, .06, rot0 + PI / 4); }
      // shockwave rings
      [.2, .28, .4].forEach((t0, j) => { const k = seg(t, t0, t0 + .34); if (k <= 0 || k >= 1) return; const r = S * lerp(.06, .45 - j * .04, E.outCubic(k)); FX.softRing(ctx, cx, cy, r, S * (.045 - j * .01) * (1 - k) + 1, j === 1 ? th.accent : th.main, .8 * (1 - k)); FX.ring(ctx, cx, cy, r, S * .006 * (1 - k) + .5, th.core, 1 - k); });
      // glittering debris (slow fade)
      debris.forEach(d => {
        const age = t - d.t0; if (age < 0 || age >= d.life) return;
        const k = age / d.life, dr = 2.6, ff = (1 - Math.exp(-dr * age)) / dr, x = cx + cos(d.a) * d.v * S * ff, y = cy + sin(d.a) * d.v * S * ff + d.g * S * age * age;
        const tw = .55 + .45 * sin(d.ph + age * d.tw), a = Math.pow(1 - k, 1.4) * edgeA(x, y, S) * tw;
        if (d.shard) { FX.blob(ctx, x, y, d.sz * S * 2.2, th.glow, .35 * a); FX.shard(ctx, x, y, d.rot + d.spin * age, d.sz * S * 2.6, d.sz * S * 1.1, th.main, a); FX.shard(ctx, x, y, d.rot + d.spin * age, d.sz * S * 1.6, d.sz * S * .5, '#ffffff', a); }
        else { FX.blob(ctx, x, y, d.sz * S * 2.6, th.glow, .55 * a); FX.star(ctx, x, y, d.sz * S * 2.6, th.main, a, 4, .12, PI / 4 * (fr % 2)); FX.star(ctx, x, y, d.sz * S * 1.8, '#ffffff', a, 4, .1, PI / 4 * (fr % 2)); }
      });
    });
  }
});

/* =====================================================================
   11. miss ミス — a quick dodge: whoosh afterimage streaks and a small dust puff
   ===================================================================== */
FX.effect({
  id: 'miss', name: 'ミス', cat: '演出', frames: 16, themes: ['neutral', 'wind', 'ice', 'dark'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, mir = rng.sign();
    const lines = FX.particles(rng, 7, (r, i) => { const thick = i < 2; return { y: thick ? (i ? .02 : -.12) + r.range(-.02, .02) : r.range(-.24, .2), x0: thick ? -.4 : r.range(-.44, -.2), x1: thick ? .36 : r.range(.12, .42), bend: thick ? r.range(.05, .08) : r.range(.01, .03), d: thick ? i * .05 - .05 : r.range(-.02, .16), w: thick ? .014 : r.range(.005, .01), thick }; });
    const ghosts = [0, 1].map(i => ({ x: -.13 + i * .1, t0: i * .05 - .04, dashes: FX.particles(rng, 16, (r, j) => ({ y: lerp(-.95, .95, j / 15) + r.range(-.03, .03), l: r.range(.5, 1.4), off: r.range(-.3, .3), sp: r.range(.6, 1.4) })) }));
    const dust = FX.particles(rng, 7, r => ({ x: r.range(-.07, .07), r: r.range(.035, .06), vx: r.range(-.3, -.05), vy: r.range(-.14, -.04), t0: r.range(.04, .12) }));
    const specks = FX.particles(rng, 10, r => ({ a: PI + r.range(-.2, 1), v: r.range(.4, .9), t0: r.range(.05, .12), life: r.range(.2, .32), sz: r.range(.004, .008) }));
    const dustC = mix(th.dark, '#cfc9c0', .62);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(mir, 1); ctx.translate(-cx, -cy);
    // dust kicked up where the dodge pushed off
    const dx = cx - S * .16, dy = cy + S * .27;
    dust.forEach(p => { const k = seg(t, p.t0, p.t0 + .6); if (k <= 0 || k >= 1) return; const e = E.outCubic(k); puff(ctx, dx + p.x * S + p.vx * S * e * .5, dy + p.vy * S * e * .6, p.r * S * (.5 + .9 * e), dustC, .55 * (1 - k)); });
    specks.forEach(p => { const age = t - p.t0; if (age < 0 || age >= p.life) return; const k = age / p.life, x = dx + cos(p.a) * p.v * S * age, y = dy + sin(p.a) * p.v * S * age * .5 + S * 1.2 * age * age; FX.circle(ctx, x, y, p.sz * S, dustC, 1 - k); });
    add(ctx, () => {
      // afterimage: a body-shaped column of horizontal dashes that slides off and dissolves
      ghosts.forEach(g => {
        const k = seg(t, g.t0, g.t0 + .36); if (k <= 0 || k >= 1) return;
        const a = (1 - E.inQuad(k)) * .8, gx = cx + g.x * S, gy = cy - S * .03, H = S * .26;
        g.dashes.forEach(d => {
          const prof = d.y < -.62 ? Math.sqrt(Math.max(0, 1 - Math.pow((d.y + .8) / .2, 2))) * .55 : Math.sqrt(Math.max(0, 1 - Math.pow((d.y + .1) / 1.05, 4)));
          const w = S * .075 * prof; if (w < 1) return;
          const x = gx + d.off * w + S * .16 * E.outCubic(k) * d.sp, L = w * 2 * d.l * (1 + 1.5 * k);
          streak(ctx, x - L / 2, gy + d.y * H, 0, L, S * .014 * (1 - .5 * k), th.glow, .5 * a);
          streak(ctx, x - L * .4, gy + d.y * H, 0, L * .8, S * .006, '#ffffff', a);
        });
      });
      // whoosh lines
      lines.forEach(l => {
        const head = E.outCubic(seg(t, l.d, l.d + .3)), tail = E.inQuad(seg(t, l.d + .08, l.d + .62)); if (head - tail < .01) return;
        const f = k => [cx + lerp(l.x0, l.x1, k) * S, cy + l.y * S - Math.sin(PI * k) * l.bend * S];
        const P = [], Wd = []; for (let i = 0; i <= 20; i++) { const u = i / 20, k = lerp(tail, head, u); P.push(f(k)); Wd.push(Math.pow(Math.sin(PI * Math.pow(u, .7)), .8)); }
        if (l.thick) { ribbonW(ctx, P, Wd.map(w => w * S * .07), th.glow, .22); ribbonW(ctx, P, Wd.map(w => w * S * .03), th.main, .5); }
        ribbonW(ctx, P, Wd.map(w => w * l.w * S), '#ffffff', .9);
        // little wind curl where the fastest lines end
        if (l.thick) {
          const kc = seg(t, l.d + .22, l.d + .5); if (kc > 0 && kc < 1) { const e = f(1), r = S * .035; ctx.strokeStyle = rgba('#ffffff', .85 * (1 - kc)); ctx.lineWidth = S * .008; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(e[0], e[1] - r, r, PI / 2, PI / 2 - TAU * .8 * E.outCubic(kc), true); ctx.stroke(); }
        }
      });
    });
    ctx.restore();
  }
});

/* =====================================================================
   12. bubble 泡 — glossy soap bubbles burst out, wobble and pop
   ===================================================================== */
function bubbleDraw(ctx, x, y, r, sx, sy, th, a) {
  if (r <= .8 || a <= .01) return;
  const iA = mix(th.main, '#ff9be6', .45), iB = mix(th.main, '#a6ffcf', .45);
  ctx.save(); ctx.translate(x, y); ctx.scale(sx, sy);
  add(ctx, () => {
    const g = ctx.createRadialGradient(-r * .2, -r * .2, r * .1, 0, 0, r);
    g.addColorStop(0, rgba(th.glow, .05 * a)); g.addColorStop(.72, rgba(th.main, .1 * a)); g.addColorStop(.93, rgba(th.main, .42 * a)); g.addColorStop(1, rgba(th.edge, .05 * a));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, r * .07); ctx.strokeStyle = rgba(th.main, .6 * a); ctx.beginPath(); ctx.arc(0, 0, r * .97, 0, TAU); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * .1); ctx.strokeStyle = rgba(iA, .55 * a); ctx.beginPath(); ctx.arc(0, 0, r * .93, .15 * PI, .85 * PI); ctx.stroke();
    ctx.strokeStyle = rgba(iB, .45 * a); ctx.beginPath(); ctx.arc(0, 0, r * .93, 1.05 * PI, 1.5 * PI); ctx.stroke();
  });
  ctx.lineWidth = Math.max(.8, r * .035); ctx.strokeStyle = rgba(th.edge, .5 * a); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  // gloss: big crescent highlight, small dot, soft bottom reflection
  ctx.lineCap = 'round'; ctx.strokeStyle = rgba('#ffffff', .92 * a); ctx.lineWidth = Math.max(1, r * .13); ctx.beginPath(); ctx.arc(0, 0, r * .7, 1.08 * PI, 1.42 * PI); ctx.stroke();
  FX.circle(ctx, r * .08, -r * .62, Math.max(.6, r * .07), '#ffffff', .9 * a);
  ctx.strokeStyle = rgba('#ffffff', .4 * a); ctx.lineWidth = Math.max(.8, r * .06); ctx.beginPath(); ctx.arc(0, 0, r * .74, .12 * PI, .38 * PI); ctx.stroke();
  ctx.restore();
}
FX.effect({
  id: 'bubble', name: '泡', cat: '魔法', frames: 24, themes: ['water', 'poison', 'cosmic', 'ice', 'nature'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const B = FX.particles(rng, 22, (r, i) => { const big = i < 4; return { a: i / 22 * TAU + r.range(-.25, .25), sp: (big ? r.range(.25, .7) : r.range(.7, 1.5)), r: r.range(.03, .064) * (big ? 1.45 : 1), t0: r.range(0, .14), tp: r.range(.34, .9), wf: r.range(16, 26), ph: r() * TAU, rise: r.range(.05, .14), n: r.int(5, 8), dph: r() * TAU }; }).sort((a, b) => a.r - b.r);
    const drops = FX.particles(rng, 14, r => ({ a: r() * TAU, v: r.range(.6, 1.2), sz: r.range(.006, .012), life: r.range(.16, .26) }));
    const pos = (b, age) => { const d = 4, ff = (1 - Math.exp(-d * age)) / d; return [cx + cos(b.a) * b.sp * S * ff + sin(b.ph + age * 6) * S * .008, cy + sin(b.a) * b.sp * S * ff * .85 - b.rise * S * age]; };
    // initial burst splash
    add(ctx, () => {
      const k = seg(t, 0, .2); if (k < 1) { FX.blob(ctx, cx, cy, S * .16 * (1 - k * .5), th.glow, .6 * (1 - k)); FX.softRing(ctx, cx, cy, S * lerp(.04, .3, E.outCubic(k)), S * .012 * (1 - k) + 1, th.main, .7 * (1 - k)); FX.ring(ctx, cx, cy, S * lerp(.04, .3, E.outCubic(k)), S * .004, th.core, .8 * (1 - k)); }
      drops.forEach(d => { const age = t; if (age >= d.life) return; const k2 = age / d.life, x = cx + cos(d.a) * d.v * S * age, y = cy + sin(d.a) * d.v * S * age + S * .8 * age * age; FX.circle(ctx, x, y, d.sz * S * (1 - k2 * .5), th.core, 1 - k2); });
    });
    B.forEach(b => {
      const age = t - b.t0; if (age < 0) return;
      const [x, y] = pos(b, age);
      if (t < b.tp) {
        const g = E.outBack(seg(age, 0, .1)), w = .07 * sin(b.ph + age * b.wf) * (1 - .4 * seg(age, 0, .5));
        bubbleDraw(ctx, x, y, b.r * S * g, 1 + w, 1 - w, th, seg(age, 0, .03) * edgeA(x, y, S, .03));
      } else {
        const k = seg(t, b.tp, b.tp + .1); if (k >= 1) return;
        const [px, py] = pos(b, b.tp - b.t0), R = b.r * S;
        add(ctx, () => {
          FX.ring(ctx, px, py, R * (1 + .5 * E.outCubic(k)), Math.max(.6, R * .06 * (1 - k)), th.main, .9 * (1 - k));
          if (k < .4) FX.star(ctx, px, py, R * .9 * (1 - k / .4), '#ffffff', 1 - k / .4, 4, .12, b.dph);
          for (let j = 0; j < b.n; j++) { const an = b.dph + j / b.n * TAU, d = R * (1 + .9 * E.outCubic(k)); FX.circle(ctx, px + cos(an) * d, py + sin(an) * d + R * .4 * k * k, Math.max(.6, R * .09 * (1 - k)), j % 2 ? th.core : th.main, 1 - k); }
        });
      }
    });
  }
});

/* =====================================================================
   擬音 — manga sound-effect lettering (cat 演出)
   ===================================================================== */
const SFX_FONT = '"Dela Gothic One","Hiragino Sans","Yu Gothic",sans-serif';
// one character: drop-shadow extrusion, outer border, black outline, gradient (array) or flat fill.
// Partly transparent glyphs are composed on a scratch canvas first so the stacked strokes fade as one piece.
let sfxScratch = null;
function sfxGlyph(ctx, ch, x, y, size, op) {
  const a = op.a == null ? 1 : op.a; if (a <= .01 || size < 2) return;
  if (a < .99) {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    if (!sfxScratch || sfxScratch.width !== W || sfxScratch.height !== H) sfxScratch = FX.canvas(W, H);
    const sx = sfxScratch.getContext('2d'); sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, W, H); sx.setTransform(ctx.getTransform());
    sfxGlyph(sx, ch, x, y, size, Object.assign({}, op, { a: 1 }));
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(sfxScratch, 0, 0); ctx.restore();
    return;
  }
  ctx.save(); ctx.translate(x, y); if (op.rot) ctx.rotate(op.rot); if (op.skx) ctx.transform(1, 0, op.skx, 1, 0, 0); ctx.scale(op.sx || 1, op.sy || 1);
  ctx.font = `${op.weight || 900} ${size}px ${op.font || SFX_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const ow = size * (op.outerW == null ? .32 : op.outerW), lw = size * (op.lineW == null ? .19 : op.lineW);
  if (op.shadow) { const dx = size * .05, dy = size * .07; ctx.strokeStyle = op.shadow; ctx.lineWidth = Math.max(ow, lw); ctx.strokeText(ch, dx, dy); }
  if (ow > 0) { ctx.strokeStyle = op.outer || '#ffffff'; ctx.lineWidth = ow; ctx.strokeText(ch, 0, 0); }
  ctx.strokeStyle = op.line || '#000000'; ctx.lineWidth = lw; ctx.strokeText(ch, 0, 0);
  let fill = op.fill || '#ffffff';
  if (Array.isArray(fill)) { const g = ctx.createLinearGradient(0, -size * .42, 0, size * .42); fill.forEach((c, i) => g.addColorStop(i / (fill.length - 1), c)); fill = g; }
  ctx.fillStyle = fill; ctx.fillText(ch, 0, 0);
  ctx.restore();
}
// slam-in scale: big → overshoot below 1 → settle at 1
const slamS = (t, t0, dur, from) => { const k = seg(t, t0, t0 + dur); return k <= 0 ? 0 : lerp(from, 1, E.outBack(k)); };
const shake = (o, i, amp) => [(hash(o.frame, i * 3, o.seed * 7) - .5) * 2 * amp, (hash(o.frame, i * 3 + 1, o.seed * 7) - .5) * 2 * amp];
// comic burst polygon
function burstPath(ctx, x, y, R, sp, rot, inner) {
  const n = sp.length; ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i + sp[i].j) / n * TAU, b = rot + (i + .5) / n * TAU;
    i ? ctx.lineTo(x + cos(a) * R * sp[i].l, y + sin(a) * R * sp[i].l) : ctx.moveTo(x + cos(a) * R * sp[i].l, y + sin(a) * R * sp[i].l);
    ctx.lineTo(x + cos(b) * R * inner, y + sin(b) * R * inner);
  }
  ctx.closePath();
}
// manga speed lines along angle ang through the canvas (two-tone so they read on dark and light backgrounds)
function mangaLines(ctx, S, cx, cy, list, ang, shift, col, a) {
  if (a <= .01) return; const c = cos(ang), s = sin(ang), lim = S * .46;
  list.forEach(l => {
    const along = ((l.v + shift * l.sp) % 2 + 2) % 2 - 1, x = cx + c * along * S * .55 - s * l.u * S, y = cy + s * along * S * .55 + c * l.u * S;
    const L = l.len * S, x0 = x - c * L / 2, y0 = y - s * L / 2, x1 = x + c * L / 2, y1 = y + s * L / 2;
    const ea = clamp((lim - Math.max(Math.hypot(x0 - cx, y0 - cy), Math.hypot(x1 - cx, y1 - cy))) / (S * .08) + .3);
    if (ea <= 0) return;
    streak(ctx, x0, y0, ang, L, l.w * S, col, a * ea * .85);
    streak(ctx, x0 + c * L * .15, y0 + s * L * .15, ang, L * .8, l.w * S * .4, '#ffffff', a * ea);
  });
}
const lineDefs = (rng, n) => FX.particles(rng, n, r => ({ u: r.range(-.42, .42), v: r.range(-1, 1), sp: r.range(.8, 1.4), len: r.range(.18, .42), w: r.range(.006, .016) }));

/* 13. sfx_zuba ズバッ — slash sound */
FX.effect({
  id: 'sfx_zuba', name: 'ズバッ', cat: '演出', frames: 18, themes: ['neutral', 'blood', 'fire', 'ice', 'thunder'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const ang = .42, gl = lineDefs(rng, 18);
    const chars = [{ ch: 'ズ', x: -.22, y: -.11, s: .33, r: -.16 }, { ch: 'バ', x: .05, y: .0, s: .35, r: -.1 }, { ch: 'ッ', x: .27, y: .13, s: .2, r: -.05 }];
    const fill = o.theme === 'neutral' ? ['#ffffff', '#ffffff', '#cfe0ff'] : ['#ffffff', th.core, th.main, th.edge];
    // slash behind the letters
    const f = bow(cx - S * .4, cy - S * .3, cx + S * .4, cy + S * .3, -S * .05);
    const head = E.outCubic(seg(t, -.04, .1)), tail = E.inQuad(seg(t, .05, .4)), W = S * .1 * (1 - seg(t, .12, .42));
    if (head > tail) {
      add(ctx, () => gradCrescent(ctx, f, tail, head, W * 2.4, [[0, th.glow, 0], [.15, th.glow, .5], [.45, th.edge, .25], [1, th.edge, 0]], 1, -1, .2));
      gradCrescent(ctx, f, tail, head, W, [[0, '#ffffff', 1], [.12, th.core, 1], [.3, th.main, 1], [.65, th.edge, .9], [1, th.edge, .1]], 1, -1, .06);
    }
    mangaLines(ctx, S, cx, cy, gl, ang, t * 1.6, th.edge, seg(t, -.02, .06) * (1 - seg(t, .45, .75)));
    const out = seg(t, .64, .96);
    chars.forEach((c, i) => {
      const t0 = .03 + i * .055, sc = slamS(t, t0, .12, 1.45); if (sc <= 0) return;
      const ko = E.inQuad(seg(out, i * .12, i * .12 + .7)), [jx, jy] = shake(o, i, S * .022 * (1 - seg(t, t0, t0 + .26)));
      // while oversized, each glyph is pulled toward the centre so the slam stays inside the canvas
      sfxGlyph(ctx, c.ch, cx + c.x * S / sc + jx + cos(ang) * S * .1 * ko, cy + c.y * S / sc + jy + sin(ang) * S * .1 * ko, c.s * S, { rot: c.r, skx: -.22, sx: sc * (1 + .25 * ko), sy: sc * (1 - .2 * ko), fill, a: seg(t, t0, t0 + .03) * (1 - ko), shadow: 'rgba(0,0,0,.45)' });
    });
  }
});

/* 14. sfx_doka ドカッ — hit sound */
FX.effect({
  id: 'sfx_doka', name: 'ドカッ', cat: '演出', frames: 16, themes: ['fire', 'thunder', 'neutral', 'blood'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const sp = FX.particles(rng, 14, r => ({ l: r.range(.82, 1), j: r.range(-.2, .2) })), rot = rng() * TAU;
    const chars = [{ ch: 'ド', x: -.18, y: -.03, s: .36, r: -.14 }, { ch: 'カ', x: .09, y: .02, s: .36, r: .05 }, { ch: 'ッ', x: .29, y: .14, s: .19, r: .12 }];
    const fill = o.theme === 'neutral' ? '#ffffff' : ['#ffffff', th.accent, th.main];
    // impact burst + focus lines behind
    const kb = E.outBack(seg(t, -.06, .08)), bA = 1 - seg(t, .4, .7), R = S * .37 * kb * (1 - .25 * seg(t, .4, .7));
    if (bA > 0 && R > 1) {
      add(ctx, () => FX.focusLines(ctx, FX.rng(o.seed * 13 + o.frame), cx, cy, S * .26, S * .45, 34, th.main, .8 * bA, 9));
      ctx.lineJoin = 'miter';
      burstPath(ctx, cx, cy, R, sp, rot, .62); ctx.fillStyle = rgba(th.edge, .95 * bA); ctx.fill(); ctx.lineWidth = S * .014; ctx.strokeStyle = rgba('#000000', .9 * bA); ctx.stroke();
      burstPath(ctx, cx, cy, R * .78, sp, rot, .6); ctx.fillStyle = rgba(th.main, bA); ctx.fill();
      add(ctx, () => { FX.blob(ctx, cx, cy, R * .55, th.core, .9 * bA, .3); });
    }
    const out = seg(t, .62, .94);
    chars.forEach((c, i) => {
      const t0 = i * .045 - .03, sc = slamS(t, t0, .1, 1.5); if (sc <= 0) return;
      const [jx, jy] = shake(o, i, S * .03 * (1 - seg(t, t0, t0 + .3))), g = 1 + .08 * E.outQuad(out);
      sfxGlyph(ctx, c.ch, cx + c.x * S * g / sc + jx, cy + c.y * S * g / sc + jy, c.s * S, { rot: c.r, skx: -.12, sx: sc * g, sy: sc * g, fill, a: seg(t, t0, t0 + .02) * (1 - out), shadow: 'rgba(0,0,0,.5)' });
    });
  }
});

/* 15. sfx_doon ドーン — explosion sound */
FX.effect({
  id: 'sfx_doon', name: 'ドーン', cat: '演出', frames: 20, themes: ['fire', 'thunder', 'dark', 'cosmic'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const puffs = FX.particles(rng, 13, (r, i) => ({ a: i / 13 * TAU + r.range(-.15, .15), d: r.range(.62, .78), r: r.range(.3, .42) }));
    const chars = [{ ch: 'ド', x: -.235, y: .02, s: .31, r: -.1 }, { ch: 'ー', x: .0, y: -.01, s: .29, r: -.06, sx: 1.2 }, { ch: 'ン', x: .225, y: -.03, s: .32, r: .04 }];
    const fill = o.theme === 'neutral' ? '#ffffff' : ['#ffffff', th.accent, th.main, th.edge];
    // explosion cloud behind
    const kb = E.outCubic(seg(t, -.05, .12)), bA = 1 - seg(t, .45, .78), R = S * .3 * kb * (1 + .12 * seg(t, .14, .78));
    if (bA > 0 && R > 1) {
      add(ctx, () => { FX.focusLines(ctx, FX.rng(o.seed * 17 + o.frame), cx, cy, S * .3, S * .45, 40, th.main, .7 * bA, 8); FX.blob(ctx, cx, cy, R * 1.4, th.glow, .5 * bA); });
      const cloud = (k, col, a, stroke) => { ctx.beginPath(); puffs.forEach(p => { const x = cx + cos(p.a) * p.d * R * k, y = cy + sin(p.a) * p.d * R * k * .82; ctx.moveTo(x + p.r * R * k, y); ctx.arc(x, y, p.r * R * k, 0, TAU); }); ctx.moveTo(cx + R * .75 * k, cy); ctx.arc(cx, cy, R * .75 * k, 0, TAU); if (stroke) { ctx.lineWidth = S * .028; ctx.strokeStyle = rgba('#000000', a); ctx.stroke(); } ctx.fillStyle = rgba(col, a); ctx.fill(); };
      cloud(1, th.edge, .95 * bA, true); cloud(.8, th.main, bA); add(ctx, () => FX.blob(ctx, cx, cy, R * .8, th.core, .85 * bA, .3));
      const k = seg(t, .02, .5); if (k < 1) add(ctx, () => { FX.softRing(ctx, cx, cy, S * lerp(.12, .4, E.outCubic(k)), S * .03 * (1 - k) + 1, th.main, .8 * (1 - k)); });
    }
    const out = seg(t, .68, 1);
    chars.forEach((c, i) => {
      const t0 = i * .06 - .02, sc = slamS(t, t0, .12, 1.45); if (sc <= 0) return;
      const [jx, jy] = shake(o, i, S * .03 * (1 - seg(t, .02, .5))), g = 1 + .03 * E.outQuad(out);
      sfxGlyph(ctx, c.ch, cx + (c.x - .008) * S * g / sc + jx, cy + c.y * S * g / sc + jy - S * .04 * out, c.s * S, { rot: c.r, skx: -.08, sx: sc * g * (c.sx || 1), sy: sc * g, fill, a: seg(t, t0, t0 + .03) * (1 - out), shadow: 'rgba(0,0,0,.5)' });
    });
  }
});

/* 16. sfx_gogogo ゴゴゴ — menacing rumble (loop) */
FX.effect({
  id: 'sfx_gogogo', name: 'ゴゴゴ', cat: '演出', frames: 20, loop: true, themes: ['dark', 'blood', 'poison', 'earth'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o, ph = loopPh(o);
    const wisps = FX.particles(rng, 14, r => ({ x: r.range(-.36, .36), off: r(), w: r.range(.05, .09), h: r.range(.22, .36), sw: r.range(.01, .03), k: r.pick([1, 2]) }));
    const motes = FX.particles(rng, 12, r => ({ x: r.range(-.38, .38), off: r(), sz: r.range(.006, .012) }));
    const chars = [{ x: -.2, y: -.22, s: .26, r: -.16 }, { x: .0, y: -.01, s: .29, r: -.1 }, { x: .21, y: .21, s: .32, r: -.04 }];
    // dark aura: rising smoky tongues (each wisp cycles with an integer frequency → seamless loop)
    const by = cy + S * .36;
    wisps.forEach(w => {
      const k = (ph * w.k + w.off) % 1, a = Math.sin(PI * k), x = cx + w.x * S + sin(TAU * (k + w.off)) * w.sw * S, y = by - k * S * .55, h = w.h * S * (.6 + .4 * a);
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(0, -h * .6); ctx.bezierCurveTo(w.w * S, -h * .2, w.w * S * .8, h * .4, 0, h * .5); ctx.bezierCurveTo(-w.w * S * .8, h * .4, -w.w * S, -h * .2, 0, -h * .6);
      ctx.fillStyle = rgba(th.dark, .55 * a); ctx.fill(); add(ctx, () => { ctx.lineWidth = S * .006; ctx.strokeStyle = rgba(th.edge, .5 * a); ctx.stroke(); }); ctx.restore();
    });
    add(ctx, () => {
      ellBlob(ctx, cx, cy, S * .34, S * .4, th.edge, .32 + .06 * sin(TAU * ph * 2));
      motes.forEach(m => { const k = (ph + m.off) % 1, x = cx + m.x * S, y = by - k * S * .7, a = Math.sin(PI * k); FX.circle(ctx, x, y, m.sz * S, th.main, .8 * a); });
    });
    const fill = [mix(th.main, '#ffffff', .25), th.edge, mix(th.edge, th.dark, .5)];
    chars.forEach((c, i) => {
      const [jx, jy] = shake(o, i, S * .008), br = 1 + .035 * sin(TAU * (ph * 2 + i / 3)), rj = (hash(o.frame, i + 9, o.seed) - .5) * .05;
      sfxGlyph(ctx, 'ゴ', cx + c.x * S + jx, cy + c.y * S + jy, c.s * S, { rot: c.r + rj, skx: -.15, sx: br, sy: br, fill, outer: mix(th.core, th.main, .3), outerW: .26, lineW: .16, shadow: rgba(th.dark, .7) });
    });
  }
});

/* 17. sfx_kiin キィン — metal clash: thin sharp letters with glints */
FX.effect({
  id: 'sfx_kiin', name: 'キィン', cat: '演出', frames: 18, themes: ['neutral', 'ice', 'thunder', 'holy'],
  draw(ctx, t, o) {
    const { S, cx, cy, rng, th } = o;
    const needles = FX.particles(rng, 22, r => ({ a: r() * TAU, r0: r.range(.1, .2), len: r.range(.12, .26), w: r.range(.006, .012) }));
    const tw = FX.particles(rng, 6, (r, i) => ({ x: r.range(-.35, .35), y: r.range(-.3, .3), t0: .12 + i * .08 + r.range(0, .04), s: r.range(.5, 1) }));
    const chars = [{ ch: 'キ', x: -.22, y: -.06, s: .4, r: -.1 }, { ch: 'ィ', x: .02, y: .05, s: .24, r: -.08 }, { ch: 'ン', x: .23, y: .06, s: .4, r: -.04 }];
    const fill = o.theme === 'neutral' ? ['#ffffff', '#e8f0ff', '#9fb6e8'] : ['#ffffff', th.core, th.main];
    const px = cx - S * .02, py = cy - S * .02;
    // clash: sharp radial needles + long horizontal flare
    const kf = seg(t, 0, .32), fA = 1 - kf;
    if (fA > 0) add(ctx, () => {
      FX.blob(ctx, px, py, S * .26, th.glow, .5 * fA);
      needles.forEach(n => { const r0 = (n.r0 + .1 * E.outCubic(kf)) * S, L = n.len * S * fA; FX.shard(ctx, px + cos(n.a) * (r0 + L / 2), py + sin(n.a) * (r0 + L / 2), n.a, L, n.w * S, '#ffffff', .85 * fA); });
      FX.shard(ctx, px, py, -.08, S * .86 * (1 - .3 * kf), S * .02 * fA, '#ffffff', fA); FX.shard(ctx, px, py, -.08, S * .66, S * .05 * fA, th.main, .45 * fA);
      FX.star(ctx, px, py, S * .2 * fA, '#ffffff', fA, 4, .05, -.08);
    });
    const out = seg(t, .66, 1);
    chars.forEach((c, i) => {
      const t0 = .03 + i * .04, sc = slamS(t, t0, .08, 1.5); if (sc <= 0) return;
      const ring = (1 - seg(t, t0, .6)) * S * .008 * (o.frame % 2 ? 1 : -1);    // high-frequency ringing vibration
      sfxGlyph(ctx, c.ch, cx + c.x * S + ring - S * .06 * out, cy + c.y * S, c.s * S, { rot: c.r, skx: -.32, sx: .68 * sc * (1 + .4 * out), sy: 1.22 * sc * (1 - .25 * out), fill, weight: 500, font: '"Hiragino Sans","Yu Gothic",sans-serif', lineW: .09, outerW: .17, a: seg(t, t0, t0 + .02) * (1 - out), shadow: 'rgba(0,0,0,.35)' });
    });
    // glints popping on the letters
    tw.forEach(w => { const k = seg(t, w.t0, w.t0 + .16); if (k <= 0 || k >= 1) return; const s = Math.sin(PI * k); glint(ctx, cx + w.x * S, cy + w.y * S, S * .07 * w.s * s, th, s, PI / 4 * (k > .5 ? 1 : 0), .07); });
    const g = pulse(t, .78, .98); glint(ctx, cx + S * .33, cy - S * .14, S * .1 * g, th, g, 0, .06);
  }
});

})();
