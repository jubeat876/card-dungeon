/* FX core: registry, math, colour themes, drawing helpers, renderers and file encoders (PNG sheet, APNG, ZIP).
   Every effect is a pure function of (t, seed, theme, params): the same inputs always draw the same frame. */
(function (G) {
'use strict';
const FX = G.FX = { effects: [], cutins: [], byId: {} };
const TAU = Math.PI * 2;
FX.TAU = TAU;

/* ---------- random ---------- */
FX.rng = function (seed) {
  let a = (seed >>> 0) || 1;
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  f.chance = p => f() < p;
  f.gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += f(); return u / 2 - 1; }; // ~[-1,1], bell-ish
  return f;
};

/* ---------- math ---------- */
FX.clamp = (v, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v;
FX.lerp = (a, b, t) => a + (b - a) * t;
FX.seg = (t, a, b) => FX.clamp((t - a) / (b - a)); // local 0..1 progress of t inside [a,b]
FX.pulse = (t, a, b) => { const k = FX.seg(t, a, b); return Math.sin(k * Math.PI); }; // 0→1→0 inside [a,b]
FX.ease = {
  linear: t => t,
  inQuad: t => t * t, outQuad: t => t * (2 - t), inOutQuad: t => t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  inCubic: t => t * t * t, outCubic: t => 1 - Math.pow(1 - t, 3), inOutCubic: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  outQuart: t => 1 - Math.pow(1 - t, 4), inQuart: t => t * t * t * t,
  outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t), inExpo: t => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: t => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - .75) * (TAU / 3)) + 1
};
// value noise + fbm (deterministic per seed)
FX.noise2 = function (x, y, seed = 0) {
  const h = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 982451653); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
FX.fbm = function (x, y, seed = 0, oct = 4) { let s = 0, amp = .5, f = 1; for (let i = 0; i < oct; i++) { s += amp * FX.noise2(x * f, y * f, seed + i * 17); f *= 2; amp *= .5; } return s / (1 - Math.pow(.5, oct)); };

/* ---------- colour ---------- */
FX.hex = function (h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
FX.rgba = (h, a = 1) => { const [r, g, b] = FX.hex(h); return `rgba(${r},${g},${b},${FX.clamp(a)})`; };
FX.mix = (h1, h2, t) => { const a = FX.hex(h1), b = FX.hex(h2); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// Themes: core (hottest, near white), main, edge (darker rim), dark (smoke/shadow), glow (halo), accent (sparks)
FX.themes = {
  neutral: { name: '白銀', core: '#ffffff', main: '#dfe9ff', edge: '#7f9cff', dark: '#1b2340', glow: '#b9ccff', accent: '#ffffff' },
  fire:    { name: '炎',   core: '#fff7d6', main: '#ff9a1f', edge: '#e0300e', dark: '#3b0a02', glow: '#ffb347', accent: '#ffe066' },
  ice:     { name: '氷',   core: '#ffffff', main: '#9fe8ff', edge: '#2f8fe0', dark: '#06213d', glow: '#7fd6ff', accent: '#e6fbff' },
  thunder: { name: '雷',   core: '#ffffff', main: '#fff36b', edge: '#c9a400', dark: '#231c00', glow: '#fff59a', accent: '#b8f1ff' },
  wind:    { name: '風',   core: '#ffffff', main: '#b8ffd8', edge: '#2fbf7a', dark: '#06301d', glow: '#a6ffcf', accent: '#f0fff6' },
  water:   { name: '水',   core: '#f2fbff', main: '#59b8ff', edge: '#1a5fd0', dark: '#041733', glow: '#7cc7ff', accent: '#d8f1ff' },
  holy:    { name: '光',   core: '#ffffff', main: '#fff2b0', edge: '#e8b631', dark: '#3a2a05', glow: '#fff0a0', accent: '#ffffff' },
  dark:    { name: '闇',   core: '#f3d9ff', main: '#a24dff', edge: '#4b0f9e', dark: '#0d0019', glow: '#8a3cff', accent: '#ff5ad1' },
  poison:  { name: '毒',   core: '#f2ffd9', main: '#9be33a', edge: '#5b2a8c', dark: '#160a22', glow: '#b7ff5a', accent: '#d07bff' },
  blood:   { name: '紅',   core: '#ffe3e3', main: '#ff3344', edge: '#8c0010', dark: '#1f0003', glow: '#ff5566', accent: '#ffd0d0' },
  nature:  { name: '森',   core: '#f4ffe6', main: '#7fe36b', edge: '#2e8c2a', dark: '#0b240a', glow: '#b6ff8f', accent: '#fff6a8' },
  earth:   { name: '大地', core: '#fff1d6', main: '#d9a35b', edge: '#7a4a1c', dark: '#24150a', glow: '#ffcf80', accent: '#fff0c0' },
  cosmic:  { name: '星',   core: '#ffffff', main: '#8fb4ff', edge: '#ff6ad5', dark: '#05031a', glow: '#b49cff', accent: '#fff6a0' }
};
FX.themeList = Object.keys(FX.themes);
FX.theme = k => FX.themes[k] || FX.themes.neutral;

/* ---------- drawing helpers (all take ctx first) ---------- */
// run fn with additive blending ("lighter") — light-type effects should be drawn this way
FX.add = function (ctx, fn) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; fn(); ctx.restore(); };
// run fn with a coloured glow (canvas shadow). blur in px.
FX.glow = function (ctx, color, blur, fn) { ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur; fn(); ctx.restore(); };
// soft round light: radial gradient from color (alpha) to transparent
FX.blob = function (ctx, x, y, r, color, alpha = 1, hard = 0) {
  if (r <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, FX.rgba(color, alpha)); if (hard > 0) g.addColorStop(FX.clamp(hard, 0, .99), FX.rgba(color, alpha)); g.addColorStop(1, FX.rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
};
FX.circle = function (ctx, x, y, r, color, alpha = 1) { if (r <= 0) return; ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
FX.ring = function (ctx, x, y, r, w, color, alpha = 1) { if (r <= 0 || w <= 0) return; ctx.strokeStyle = FX.rgba(color, alpha); ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); };
// soft ring (gradient band) — shockwaves
FX.softRing = function (ctx, x, y, r, w, color, alpha = 1) {
  if (r <= 0 || w <= 0) return; const r0 = Math.max(0, r - w), r1 = r + w;
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  g.addColorStop(0, FX.rgba(color, 0)); g.addColorStop(.5, FX.rgba(color, alpha)); g.addColorStop(1, FX.rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r1, 0, TAU); ctx.arc(x, y, r0, 0, TAU, true); ctx.fill();
};
// tapered spark/streak: from (x,y) along angle, length len, width w at the head tapering to 0 at the tail
FX.streak = function (ctx, x, y, ang, len, w, color, alpha = 1) {
  if (len <= 0 || w <= 0) return; const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
  const hx = x + c * len, hy = y + s * len;
  ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(hx - nx * w / 2, hy - ny * w / 2); ctx.arc(hx, hy, w / 2, ang - Math.PI / 2, ang + Math.PI / 2); ctx.closePath(); ctx.fill();
};
// diamond/needle shard centered at x,y
FX.shard = function (ctx, x, y, ang, len, w, color, alpha = 1) {
  const c = Math.cos(ang), s = Math.sin(ang);
  ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath();
  ctx.moveTo(x + c * len / 2, y + s * len / 2); ctx.lineTo(x - s * w / 2, y + c * w / 2); ctx.lineTo(x - c * len / 2, y - s * len / 2); ctx.lineTo(x + s * w / 2, y - c * w / 2); ctx.closePath(); ctx.fill();
};
// 4- (or n-) pointed glint star
FX.star = function (ctx, x, y, r, color, alpha = 1, points = 4, thin = .12, rot = 0) {
  if (r <= 0) return; ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = rot + i * Math.PI / points, rr = i % 2 ? r * thin : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
};
// crescent / slash ribbon along a circular arc from a0 to a1 (radians). width peaks at the middle (taper both ends).
FX.arcSlash = function (ctx, cx, cy, r, a0, a1, width, color, alpha = 1, skew = .5) {
  const n = 40, outer = [], inner = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, a = a0 + (a1 - a0) * k;
    const prof = Math.pow(Math.sin(Math.PI * Math.pow(k, Math.log(.5) / Math.log(FX.clamp(skew, .05, .95)))), .8); // asymmetric bump
    const w = width * prof;
    outer.push([cx + Math.cos(a) * (r + w / 2), cy + Math.sin(a) * (r + w / 2)]);
    inner.push([cx + Math.cos(a) * (r - w / 2), cy + Math.sin(a) * (r - w / 2)]);
  }
  ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath(); outer.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]); ctx.closePath(); ctx.fill();
};
// ribbon along any polyline pts [[x,y],...] with width function wf(k) (k 0..1 along path)
FX.ribbon = function (ctx, pts, wf, color, alpha = 1) {
  if (pts.length < 2) return; const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dy = q[1] - o[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = wf(i / (pts.length - 1)) / 2; L.push([p[0] - dy * w, p[1] + dx * w]); R.push([p[0] + dy * w, p[1] - dx * w]);
  }
  ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]); ctx.closePath(); ctx.fill();
};
FX.polyline = function (ctx, pts, w, color, alpha = 1) { if (pts.length < 2) return; ctx.strokeStyle = FX.rgba(color, alpha); ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
// jagged lightning path between two points (midpoint displacement). returns {main:[[x,y]..], branches:[[...],...]}
FX.bolt = function (rng, x0, y0, x1, y1, opt = {}) {
  const depth = opt.depth || 6, rough = opt.rough || .28, branchP = opt.branch == null ? .35 : opt.branch;
  const split = (a, b, d, out, br) => {
    if (d === 0) { out.push(b); return; }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1);
    const off = (rng() * 2 - 1) * len * rough, m = [(a[0] + b[0]) / 2 + nx * off, (a[1] + b[1]) / 2 + ny * off];
    if (br && d >= 3 && rng() < branchP) { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) + rng.sign() * rng.range(.3, .9), bl = len * rng.range(.4, .8); const end = [m[0] + Math.cos(ang) * bl, m[1] + Math.sin(ang) * bl]; const bo = [m]; split(m, end, d - 2, bo, false); br.push(bo); }
    split(a, m, d - 1, out, br); split(m, b, d - 1, out, br);
  };
  const main = [[x0, y0]], branches = []; split([x0, y0], [x1, y1], depth, main, branches); return { main, branches };
};
// precompute n particles with gen(rng, i) → object (deterministic per seed)
FX.particles = function (rng, n, gen) { const a = []; for (let i = 0; i < n; i++) a.push(gen(rng, i)); return a; };
// big stylised text (for cut-ins): fill + thick outline + optional glow / skew
FX.text = function (ctx, str, x, y, o = {}) {
  ctx.save(); ctx.translate(x, y); if (o.skew) ctx.transform(1, 0, o.skew, 1, 0, 0); if (o.rot) ctx.rotate(o.rot); if (o.scale) ctx.scale(o.scale, o.scale);
  ctx.font = `${o.weight || 900} ${o.size || 64}px ${o.font || '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP",serif'}`;
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle'; if (o.spacing && 'letterSpacing' in ctx) ctx.letterSpacing = o.spacing + 'px';
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = o.glowBlur || 24; }
  if (o.stroke2) { ctx.strokeStyle = o.stroke2; ctx.lineWidth = (o.strokeW || 8) * 2.2; ctx.strokeText(str, 0, 0); }
  if (o.stroke) { ctx.strokeStyle = o.stroke; ctx.lineWidth = o.strokeW || 8; ctx.strokeText(str, 0, 0); }
  ctx.shadowBlur = 0; ctx.fillStyle = o.fill || '#fff'; ctx.fillText(str, 0, 0); ctx.restore();
};
// focus/speed lines radiating from (cx,cy) — manga 集中線. inner = clear radius.
FX.focusLines = function (ctx, rng, cx, cy, inner, outer, n, color, alpha = 1, wMax = 10) {
  ctx.fillStyle = FX.rgba(color, alpha);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, w = rng.range(.002, .012) * (wMax / 10), r0 = inner * rng.range(.9, 1.5);
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a - w) * outer, cy + Math.sin(a - w) * outer); ctx.lineTo(cx + Math.cos(a + w) * outer, cy + Math.sin(a + w) * outer); ctx.closePath(); ctx.fill();
  }
};
// horizontal (angle) speed lines across a rect band
FX.speedLines = function (ctx, rng, x, y, w, h, n, ang, color, alpha = 1, shift = 0) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(ang);
  const D = Math.hypot(w, h);
  for (let i = 0; i < n; i++) {
    const yy = rng.range(-D / 2, D / 2), len = rng.range(.15, .6) * D, th = rng.range(1, 4), xx = ((rng.range(-D, D) + shift * D * rng.range(.6, 1.4)) % (2 * D) + 2 * D) % (2 * D) - D;
    ctx.fillStyle = FX.rgba(color, alpha * rng.range(.3, 1)); ctx.fillRect(xx - len / 2, yy - th / 2, len, th);
  }
  ctx.restore();
};

/* ---------- registry ---------- */
// FX.effect({id, name, cat, frames, size, fps, themes:[...], draw(ctx, t, o)})
//   o = {S, cx, cy, seed, rng (fresh per frame), th (theme colours), theme (key), p (params), frame, frames}
FX.effect = function (def) { def.kind = 'effect'; def.frames = def.frames || 16; def.size = def.size || 256; def.fps = def.fps || 24; def.themes = def.themes || ['neutral']; FX.effects.push(def); FX.byId[def.id] = def; return def; };
// FX.cutin({id, name, w, h, frames, fps, themes, draw(ctx, t, o)})  o adds W, H, portrait (canvas or null), title, sub
FX.cutin = function (def) { def.kind = 'cutin'; def.frames = def.frames || 36; def.w = def.w || 1280; def.h = def.h || 720; def.fps = def.fps || 30; def.themes = def.themes || ['fire']; FX.cutins.push(def); FX.byId[def.id] = def; return def; };

/* ---------- rendering ---------- */
FX.canvas = function (w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// draw one frame of def into ctx (ctx already sized). frame index i of n.
FX.drawFrame = function (ctx, def, i, opt = {}) {
  const n = opt.frames || def.frames, t = n > 1 ? i / (n - 1) : 0, seed = opt.seed == null ? 1 : opt.seed, theme = opt.theme || def.themes[0];
  const W = ctx.canvas.width, H = ctx.canvas.height, S = Math.min(W, H);
  const o = { S, W, H, cx: W / 2, cy: H / 2, seed, rng: FX.rng(seed * 7919 + 13), th: FX.theme(theme), theme, p: Object.assign({}, def.params || {}, opt.params || {}), frame: i, frames: n,
    portrait: opt.portrait || null, title: opt.title == null ? (def.title || '必殺') : opt.title, sub: opt.sub == null ? '' : opt.sub };
  ctx.save(); ctx.clearRect(0, 0, W, H);
  if (opt.bg) { ctx.fillStyle = opt.bg; ctx.fillRect(0, 0, W, H); }
  try { def.draw(ctx, t, o); } catch (e) { console.error('[FX] ' + def.id + ' frame ' + i + ': ' + e.message); }
  ctx.restore();
};
// render all frames → array of canvases. opt: {size | w,h, frames, seed, theme, params, portrait, title, sub, bg}
FX.render = function (def, opt = {}) {
  const n = opt.frames || def.frames, out = [];
  const w = opt.w || opt.size || (def.kind === 'cutin' ? def.w : def.size), h = opt.h || opt.size || (def.kind === 'cutin' ? def.h : def.size);
  for (let i = 0; i < n; i++) { const c = FX.canvas(w, h); FX.drawFrame(c.getContext('2d'), def, i, Object.assign({}, opt, { frames: n })); out.push(c); }
  return out;
};
// sprite sheet from frames; cols = frames per row (default all in one row)
FX.sheet = function (frames, cols) {
  cols = cols || frames.length; const fw = frames[0].width, fh = frames[0].height, rows = Math.ceil(frames.length / cols);
  const c = FX.canvas(fw * cols, fh * rows), x = c.getContext('2d'); frames.forEach((f, i) => x.drawImage(f, (i % cols) * fw, Math.floor(i / cols) * fh)); return c;
};
FX.scaleCanvas = function (src, w, h) { const c = FX.canvas(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return c; };

/* ---------- encoders ---------- */
FX.toBlob = c => new Promise(res => c.toBlob(b => res(b), 'image/png'));
FX.bytes = async c => new Uint8Array(await (await FX.toBlob(c)).arrayBuffer());
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
FX.crc32 = function (u8, crc = 0) { crc = crc ^ -1; for (let i = 0; i < u8.length; i++) crc = (crc >>> 8) ^ CRC[(crc ^ u8[i]) & 255]; return (crc ^ -1) >>> 0; };
function pngChunks(u8) { const out = []; let p = 8; const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); while (p < u8.length) { const len = dv.getUint32(p), type = String.fromCharCode(u8[p + 4], u8[p + 5], u8[p + 6], u8[p + 7]); out.push({ type, data: u8.subarray(p + 8, p + 8 + len) }); p += 12 + len; } return out; }
function chunk(type, data) { const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i); out.set(data, 8); dv.setUint32(8 + data.length, FX.crc32(out.subarray(4, 8 + data.length))); return out; }
// Animated PNG (APNG) from canvases of equal size. loops 0 = forever.
FX.apng = async function (frames, fps = 24, loops = 0) {
  const W = frames[0].width, H = frames[0].height, parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];
  let seq = 0, ihdr = null;
  const actl = new Uint8Array(8), adv = new DataView(actl.buffer); adv.setUint32(0, frames.length); adv.setUint32(4, loops);
  const den = 1000, num = Math.round(1000 / fps);
  for (let i = 0; i < frames.length; i++) {
    const ch = pngChunks(await FX.bytes(frames[i]));
    if (i === 0) { ihdr = ch.find(c => c.type === 'IHDR'); parts.push(chunk('IHDR', ihdr.data)); parts.push(chunk('acTL', actl)); }
    const fc = new Uint8Array(26), dv = new DataView(fc.buffer); dv.setUint32(0, seq++); dv.setUint32(4, W); dv.setUint32(8, H); dv.setUint32(12, 0); dv.setUint32(16, 0); dv.setUint16(20, num); dv.setUint16(22, den); fc[24] = 1; fc[25] = 0; // dispose BACKGROUND, blend SOURCE
    parts.push(chunk('fcTL', fc));
    ch.filter(c => c.type === 'IDAT').forEach(c => {
      if (i === 0) parts.push(chunk('IDAT', c.data));
      else { const d = new Uint8Array(4 + c.data.length); new DataView(d.buffer).setUint32(0, seq++); d.set(c.data, 4); parts.push(chunk('fdAT', d)); }
    });
  }
  parts.push(chunk('IEND', new Uint8Array(0)));
  return new Blob(parts, { type: 'image/png' });
};
// ZIP (stored, no compression — PNGs are already compressed). files: [{name, data: Uint8Array}]
FX.zip = function (files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const dosTime = 0, dosDate = (2026 - 1980) << 9 | 12 << 5 | 9;
  files.forEach(f => {
    const nm = enc.encode(f.name), crc = FX.crc32(f.data), h = new Uint8Array(30 + nm.length), dv = new DataView(h.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true); dv.setUint16(8, 0, true); dv.setUint16(10, dosTime, true); dv.setUint16(12, dosDate, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, f.data.length, true); dv.setUint32(22, f.data.length, true); dv.setUint16(26, nm.length, true); dv.setUint16(28, 0, true); h.set(nm, 30);
    parts.push(h, f.data);
    const c = new Uint8Array(46 + nm.length), cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, f.data.length, true); cv.setUint32(24, f.data.length, true); cv.setUint16(28, nm.length, true); cv.setUint32(42, off, true); c.set(nm, 46);
    central.push(c); off += h.length + f.data.length;
  });
  const csize = central.reduce((s, c) => s + c.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, csize, true); ev.setUint32(16, off, true);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
};
// checkerboard for previewing transparency
FX.checker = function (ctx, w, h, s = 16, a = '#2a2a2e', b = '#1f1f23') { ctx.fillStyle = a; ctx.fillRect(0, 0, w, h); ctx.fillStyle = b; for (let y = 0; y < h; y += s) for (let x = (y / s % 2) * s; x < w; x += s * 2) ctx.fillRect(x, y, s, s); };
})(window);
