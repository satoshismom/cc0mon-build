// The same chunky picture without a graphics card. Some browsers can't start WebGL (graphics acceleration is off,
// a driver is blocked, an update is waiting). This draws the scene on a plain 2D canvas instead, triangle by
// triangle, the way old consoles did. It knows what the CC0mon Build uses: meshes with one texture, flat colours,
// sprites, fog, hemisphere, ambient, directional and point lights. No shadows and no see-through materials.
//
//   import { openScreen } from './kit/soft-screen.js'
//   const screen = openScreen(canvas, { height: 240 })      // WebGL when it works, this file when it doesn't
//   screen.resize(width, height)
//   screen.loop((t) => { ...; screen.render(scene, camera) })   // t in milliseconds. loop(null) stops
//   screen.canvas                                               // may be a new element, if the old one couldn't be used
import * as THREE from 'three';
import { RetroScreen } from './retro-screen.js';
import { wobble } from './ps1-wobble.js';

/** WebGL if it starts, plain drawing if not. onSwap runs when the picture moves to a new canvas later on. */
export function openScreen(canvas, { height = 240, soft = false, onSwap = () => {} } = {}) {
  const box = { canvas, soft: false, lines: height, at: [0, 0], frame: null, why: '' };   // why: what the browser said when WebGL didn't start
  const plain = () => {
    if (box.gl) { const fresh = box.canvas.cloneNode(false); box.canvas.replaceWith(fresh); box.canvas = fresh; }   // a canvas that held WebGL can't be drawn on
    box.gl = null; box.soft = true; box.inner = new SoftScreen(box.canvas, { height: box.lines }); if (box.at[0]) box.inner.resize(...box.at); if (box.frame) box.inner.loop(box.frame);
  };
  const heard = (e) => { box.why ||= e.statusMessage || ''; }; canvas.addEventListener('webglcontextcreationerror', heard); const log = console.error;
  if (!soft) for (const more of [{}, { antialias: false, powerPreference: 'low-power' }]) {
    try { console.error = () => {}; box.gl = new THREE.WebGLRenderer({ canvas, ...more }); break; } catch (e) { box.gl = null; box.why ||= String(e.message || e); } finally { console.error = log; }
  }
  canvas.removeEventListener('webglcontextcreationerror', heard);
  if (box.gl) { const gl = box.gl; box.inner = new RetroScreen(gl, { height }); box.inner.loop = (f) => gl.setAnimationLoop(f);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (box.gl !== gl) return; gl.setAnimationLoop(null); box.why = 'the 3D picture was taken away while it ran'; plain(); onSwap(box); }); } else plain();
  return Object.assign(box, {
    resize(w, h) { box.at = [w, h]; box.inner.lines = box.lines; box.inner.resize(w, h); },
    render(scene, camera) { box.inner.render(scene, camera); },
    loop(f) { box.frame = f; box.inner.loop(f); },
  });
}

const FULL = 4095, TO_LINEAR = new Uint16Array(256), TO_STEP = new Float32Array(FULL + 1);
for (let i = 0; i < 256; i++) { const c = i / 255; TO_LINEAR[i] = Math.round((c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * FULL); }
for (let i = 0; i <= FULL; i++) { const c = i / FULL; TO_STEP[i] = c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + .5) / 16 - .5);
const SHAKE = new Float32Array(4096); { let s = 7; for (let i = 0; i < 4096; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; SHAKE[i] = (s >> 8 & 0xffff) / 0xffff - .5; } }

/** A texture as plain numbers in linear light: 4 per pixel, the last one 0 where it is see-through. */
const pixels = new WeakMap();
function read(tex) {
  if (!tex?.image) return null; const src = tex.source; let t = pixels.get(src); if (t && t.v === tex.version) return t;
  const im = tex.image, w = im.width, h = im.height; if (!w) return null; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, w, h).data, out = new Uint16Array(w * h * 4);
  for (let i = 0; i < d.length; i += 4) { out[i] = TO_LINEAR[d[i]]; out[i + 1] = TO_LINEAR[d[i + 1]]; out[i + 2] = TO_LINEAR[d[i + 2]]; out[i + 3] = d[i + 3] > 127 ? 1 : 0; }
  t = { w, h, d: out, v: tex.version }; pixels.set(src, t); return t;
}

/** Corners of a mesh, ready to draw. Big flat pieces are cut up first, so lamps and fog fall on them properly. */
const shapes = new WeakMap();
function shape(geo, cut) {
  let s = shapes.get(geo); if (s) return s; const p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv; const P = [], N = [], U = [], I = [];
  for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); if (n) N.push(n.getX(i), n.getY(i), n.getZ(i)); else N.push(0, 1, 0); if (u) U.push(u.getX(i), u.getY(i)); else U.push(0, 0); }
  const far = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]), mids = new Map();
  const mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mids.get(k); if (m === undefined) { m = P.length / 3; for (let i = 0; i < 3; i++) { P.push((P[a * 3 + i] + P[b * 3 + i]) / 2); N.push((N[a * 3 + i] + N[b * 3 + i]) / 2); } U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2); mids.set(k, m); } return m; };
  const tri = (a, b, c) => { const x = far(a, b), y = far(b, c), z = far(c, a), m = Math.max(x, y, z); if (!cut || m <= cut) { I.push(a, b, c); return; } if (m === x) { const k = mid(a, b); tri(a, k, c); tri(k, b, c); } else if (m === y) { const k = mid(b, c); tri(a, b, k); tri(a, k, c); } else { const k = mid(c, a); tri(a, b, k); tri(k, b, c); } };
  const ix = geo.index; for (let i = 0, e = ix ? ix.count : p.count; i < e; i += 3) ix ? tri(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)) : tri(i, i + 1, i + 2);
  const count = P.length / 3, H = new Uint16Array(count); for (let i = 0; i < count; i++) { let h = 17; for (let k = 0; k < 3; k++) h = Math.imul(h ^ Math.floor(P[i * 3 + k] * 200 + .5), 0x45d9f3b); H[i] = (h >>> 9) & 4095; }
  geo.boundingSphere ?? geo.computeBoundingSphere(); s = { count, P: new Float32Array(P), N: new Float32Array(N), U: new Float32Array(U), I: new Uint32Array(I), H }; shapes.set(geo, s); return s;
}
const quad = new THREE.PlaneGeometry(1, 1);

export class SoftScreen {
  constructor(canvas, { height = 240, colors = 32, dither = 1 } = {}) {
    this.canvas = canvas; this.lines = height; this.steps = colors - 1; this.dither = dither; this.g = canvas.getContext('2d', { alpha: false }); this.cost = 0; this.skip = 0;
    this.room = 0; this.m = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.frustum = new THREE.Frustum(); this.ball = new THREE.Sphere(); this.resize(canvas.width || 300, canvas.height || 150);
    canvas.style.imageRendering = 'pixelated';
  }
  resize(width, height) {
    const h = Math.max(1, Math.round(Math.min(this.lines, height))), w = Math.max(1, Math.round(h * width / height)); if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; this.rgb = new Uint16Array(w * h * 3); this.z = new Float32Array(w * h); this.image = this.g.createImageData(w, h); this.out = new Uint32Array(this.image.data.buffer);
    this.levels = Array.from({ length: 16 }, (_, b) => { const t = new Uint8Array(FULL + 1); for (let i = 0; i <= FULL; i++) t[i] = Math.max(0, Math.min(255, Math.round(Math.floor(TO_STEP[i] * this.steps + .5 + BAYER[b] * this.dither) / this.steps * 255))); return t; });
    this.last = null;
  }
  /** Calls f every frame, or every second or third one on a slow computer. */
  loop(f) {
    cancelAnimationFrame(this.raf); if (!f) { this.raf = 0; return; } let n = 0;
    const tick = (t) => { this.raf = requestAnimationFrame(tick); if (n++ % (this.skip + 1)) return; const a = performance.now(); f(t); this.cost += (performance.now() - a - this.cost) * .1; this.skip = this.cost > 24 ? 2 : this.cost > 10 ? 1 : 0; };
    this.raf = requestAnimationFrame(tick);
  }
  /** Space for the corners of the biggest mesh so far. */
  grow(n) { if (n <= this.room) return; this.room = n = n + 512; for (const k of ['sx', 'sy', 'sw', 'lr', 'lg', 'lb', 'fo', 'tu', 'tv', 'cx', 'cy']) this[k] = new Float32Array(n); }

  render(scene, camera) {
    scene.updateMatrixWorld(); if (!camera.parent) camera.updateMatrixWorld(); const { rgb, z, w, h } = this;
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.vp);
    const bg = scene.background?.isColor ? scene.background : { r: 0, g: 0, b: 0 }, R = Math.round(bg.r * FULL), G = Math.round(bg.g * FULL), B = Math.round(bg.b * FULL);
    for (let i = 0, k = 0; k < z.length; k++) { rgb[i++] = R; rgb[i++] = G; rgb[i++] = B; } z.fill(0);
    const f = scene.fog; this.fog = f ? [f.near, 1 / (f.far - f.near), f.color.r * FULL, f.color.g * FULL, f.color.b * FULL] : null;
    const L = this.lights = { sky: [], sun: [], lamp: [] }, solid = [], top = []; const v = new THREE.Vector3(), t = new THREE.Vector3();
    scene.traverseVisible((o) => {
      if (o.isMesh) solid.push(o); else if (o.isSprite) top.push(o); else if (o.isLight) { const c = o.color, k = o.intensity;
        if (o.isHemisphereLight) { v.setFromMatrixPosition(o.matrixWorld).normalize(); L.sky.push([v.x, v.y, v.z, c.r * k, c.g * k, c.b * k, o.groundColor.r * k, o.groundColor.g * k, o.groundColor.b * k]); }
        else if (o.isAmbientLight) L.sky.push([0, 1, 0, c.r * k, c.g * k, c.b * k, c.r * k, c.g * k, c.b * k]);
        else if (o.isDirectionalLight) { v.setFromMatrixPosition(o.matrixWorld).sub(t.setFromMatrixPosition(o.target.matrixWorld)).normalize(); L.sun.push([v.x, v.y, v.z, c.r * k, c.g * k, c.b * k]); }
        else if (o.isPointLight) { v.setFromMatrixPosition(o.matrixWorld); L.lamp.push([v.x, v.y, v.z, c.r * k, c.g * k, c.b * k, o.distance, o.decay]); } } });
    for (const o of solid) this.mesh(o, camera); for (const o of top) this.sprite(o, camera); this.show();
  }
  sprite(o, camera) {
    const e = o.matrixWorld.elements, c = camera.matrixWorld.elements, x = Math.hypot(e[0], e[1], e[2]), y = Math.hypot(e[4], e[5], e[6]);
    this.m.set(c[0] * x, c[4] * y, c[8], e[12], c[1] * x, c[5] * y, c[9], e[13], c[2] * x, c[6] * y, c[10], e[14], 0, 0, 0, 1); this.draw(shape(quad, 0), this.m, Array.isArray(o.material) ? o.material[0] : o.material, 2, true);
  }
  mesh(o, camera) {
    const g = o.geometry, mat = Array.isArray(o.material) ? o.material[0] : o.material; if (!mat.visible) return;
    if (!g.boundingSphere) g.computeBoundingSphere(); if (o.frustumCulled && !this.frustum.intersectsSphere(this.ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld))) return;
    this.draw(shape(g, mat.userData.wobble || mat.isMeshBasicMaterial ? 0 : 1.7), o.matrixWorld, mat, mat.side, false);
  }
  draw(s, world, mat, side, over) {
    this.grow(s.count + 8); const { sx, sy, sw, lr, lg, lb, fo, tu, tv, w, h } = this, { P, N, U, I, H, count } = s, a = world.elements, m = new THREE.Matrix4().multiplyMatrices(this.vp, world).elements;
    const map = read(mat.map), glow = read(mat.emissiveMap), wob = !!mat.userData.wobble, lit = !mat.isMeshBasicMaterial && !mat.isSpriteMaterial, fog = mat.fog !== false && this.fog && !over ? this.fog : null, c = mat.color, L = this.lights;
    const mx = mat.map ? (mat.map.matrixAutoUpdate && mat.map.updateMatrix(), mat.map.matrix.elements) : null, flip = mat.map?.flipY, mw = map ? map.w : 1, mh = map ? map.h : 1;
    const back = side === THREE.BackSide, both = side === THREE.DoubleSide, gx = wobble.grid.value?.x || 160, gy = wobble.grid.value?.y || 120, jit = wobble.jitter.value * 2, step = wobble.step.value * 61;
    const n = this.nm.getNormalMatrix(world).elements, plain = mat.isMeshStandardMaterial ? .014 : 0, PI1 = 1 / Math.PI, cr = lit ? (c.r + plain) * PI1 : c.r, cg = lit ? (c.g + plain) * PI1 : c.g, cb = lit ? (c.b + plain) * PI1 : c.b; let near = false;
    for (let i = 0, j = 0, k = 0; i < count; i++, j += 3, k += 2) {
      const x = P[j], y = P[j + 1], q = P[j + 2], W = m[3] * x + m[7] * y + m[11] * q + m[15]; let X = (m[0] * x + m[4] * y + m[8] * q + m[12]), Y = (m[1] * x + m[5] * y + m[9] * q + m[13]);
      if (W < .1) { near = true; sw[i] = -1; this.cx[i] = X; this.cy[i] = Y; } else { X /= W; Y /= W;
        if (wob) { X = Math.floor(X * gx + SHAKE[H[i] + step & 4095] * jit + .5) / gx; Y = Math.floor(Y * gy + SHAKE[H[i] + step + 1777 & 4095] * jit + .5) / gy; }
        sx[i] = (X + 1) * .5 * w; sy[i] = (1 - Y) * .5 * h; sw[i] = 1 / W; }
      if (lit) {
        let nx = n[0] * N[j] + n[3] * N[j + 1] + n[6] * N[j + 2], ny = n[1] * N[j] + n[4] * N[j + 1] + n[7] * N[j + 2], nz = n[2] * N[j] + n[5] * N[j + 1] + n[8] * N[j + 2]; const nl = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1) * (back ? -1 : 1); nx *= nl; ny *= nl; nz *= nl; let r = 0, g = 0, b = 0;
        for (const l of L.sky) { const e = (nx * l[0] + ny * l[1] + nz * l[2]) * .5 + .5, d = 1 - e; r += l[3] * e + l[6] * d; g += l[4] * e + l[7] * d; b += l[5] * e + l[8] * d; }
        for (const l of L.sun) { const e = nx * l[0] + ny * l[1] + nz * l[2]; if (e > 0) { r += l[3] * e; g += l[4] * e; b += l[5] * e; } }
        if (L.lamp.length) { const px = a[0] * x + a[4] * y + a[8] * q + a[12], py = a[1] * x + a[5] * y + a[9] * q + a[13], pz = a[2] * x + a[6] * y + a[10] * q + a[14];
          for (const l of L.lamp) { const dx = l[0] - px, dy = l[1] - py, dz = l[2] - pz, d2 = dx * dx + dy * dy + dz * dz, D = Math.sqrt(d2); let e = (nx * dx + ny * dy + nz * dz) / D; if (e <= 0 || (l[6] && D > l[6])) continue; e /= Math.max(D ** l[7], .01); if (l[6]) { const q4 = 1 - (D / l[6]) ** 4; e *= q4 * q4; } r += l[3] * e; g += l[4] * e; b += l[5] * e; } }
        lr[i] = r * cr; lg[i] = g * cg; lb[i] = b * cb;
      } else { lr[i] = cr; lg[i] = cg; lb[i] = cb; }
      fo[i] = fog ? Math.min(1, Math.max(0, (W - fog[0]) * fog[1])) : 0;
      if (mx) { const u = U[k], t = U[k + 1], uu = mx[0] * u + mx[3] * t + mx[6], vv = mx[1] * u + mx[4] * t + mx[7]; tu[i] = uu * mw; tv[i] = (flip ? 1 - vv : vv) * mh; } else tu[i] = tv[i] = 0;
    }
    const keep = both ? 0 : back ? -1 : 1;
    for (let i = 0; i < I.length; i += 3) { const p = I[i], q = I[i + 1], r = I[i + 2];
      if (near && (sw[p] < 0 || sw[q] < 0 || sw[r] < 0)) { if (!wob && !over) this.clip(p, q, r, count, m, P, U, map, glow, fog, keep); continue; }
      this.tri(p, q, r, map, glow, fog, keep, wob, over); }
  }
  /** A triangle that reaches behind the camera: keep the part in front. */
  clip(a, b, c, base, m, P, U, map, glow, fog, keep) {
    const { sx, sy, sw, cx, cy, w, h } = this, W = (i) => sw[i] > 0 ? 1 / sw[i] : m[3] * P[i * 3] + m[7] * P[i * 3 + 1] + m[11] * P[i * 3 + 2] + m[15], X = (i) => sw[i] > 0 ? (sx[i] / w * 2 - 1) / sw[i] : cx[i], Y = (i) => sw[i] > 0 ? (1 - sy[i] / h * 2) / sw[i] : cy[i], keepers = []; let next = base;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const wp = W(p), wq = W(q); if (wp >= .1) keepers.push(p); if ((wp >= .1) !== (wq >= .1)) { const t = (.1 - wp) / (wq - wp), k = next++, x = X(p) + (X(q) - X(p)) * t, y = Y(p) + (Y(q) - Y(p)) * t;
      for (const A of [this.lr, this.lg, this.lb, this.fo, this.tu, this.tv]) A[k] = A[p] + (A[q] - A[p]) * t; sx[k] = (x / .1 + 1) * .5 * w; sy[k] = (1 - y / .1) * .5 * h; sw[k] = 10; keepers.push(k); } }
    for (let i = 2; i < keepers.length; i++) this.tri(keepers[0], keepers[i - 1], keepers[i], map, glow, fog, keep, false, false);
  }
  tri(a, b, c, map, glow, fog, keep, flat, over) {
    const { sx, sy, sw, lr, lg, lb, fo, tu, tv, rgb, z, w, h } = this, x0 = sx[a], y0 = sy[a], x1 = sx[b], y1 = sy[b], x2 = sx[c], y2 = sy[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!area || (keep && area * keep > 0)) return;   // y points down, so the front is the negative side
    const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), end = Math.min(h, Math.ceil(Math.max(y0, y1, y2) - .5)); if (top >= end || Math.max(x0, x1, x2) < 0 || Math.min(x0, x1, x2) > w) return;
    const k = 1 / area, dx1 = x1 - x0, dy1 = y1 - y0, dx2 = x2 - x0, dy2 = y2 - y0;
    // every value is a flat slope over the screen: value = v0 + gx * (x - x0) + gy * (y - y0)
    const w0 = sw[a], w1 = sw[b] - w0, w2 = sw[c] - w0, zx = (w1 * dy2 - w2 * dy1) * k, zy = (w2 * dx1 - w1 * dx2) * k;
    const p0 = flat ? 1 : w0, p1 = flat ? 1 : sw[b], p2 = flat ? 1 : sw[c]; const S = (A) => { const v0 = A[a] * p0, d1 = A[b] * p1 - v0, d2 = A[c] * p2 - v0; g0 = v0; gx = (d1 * dy2 - d2 * dy1) * k; gy = (d2 * dx1 - d1 * dx2) * k; }; let g0 = 0, gx = 0, gy = 0;
    S(tu); const u0 = g0, ux = gx, uy = gy; S(tv); const v0 = g0, vx = gx, vy = gy; let R0, Rx = 0, Ry = 0, G0, Gx = 0, Gy = 0, B0, Bx = 0, By = 0, F0 = 0, Fx = 0, Fy = 0;
    if (flat) { R0 = (lr[a] + lr[b] + lr[c]) / 3; G0 = (lg[a] + lg[b] + lg[c]) / 3; B0 = (lb[a] + lb[b] + lb[c]) / 3; F0 = fog ? (fo[a] + fo[b] + fo[c]) / 3 : 0; }
    else { S(lr); R0 = g0; Rx = gx; Ry = gy; S(lg); G0 = g0; Gx = gx; Gy = gy; S(lb); B0 = g0; Bx = gx; By = gy; if (fog) { S(fo); F0 = g0; Fx = gx; Fy = gy; } }
    const fr = fog ? fog[2] : 0, fg = fog ? fog[3] : 0, fb = fog ? fog[4] : 0, D = map?.d, E = glow && map && glow.w === map.w && glow.h === map.h ? glow.d : null, tw = map ? map.w : 1, th = map ? map.h : 1, um = tw - 1, vm = th - 1, two = !(tw & um) && !(th & vm);
    const s01 = dy1 ? dx1 / dy1 : 0, s02 = dy2 ? dx2 / dy2 : 0, dy12 = y2 - y1, s12 = dy12 ? (x2 - x1) / dy12 : 0; const keepF = 1 - F0;
    for (let y = top; y < end; y++) {
      const yy = y + .5; let lo = 1e9, hi = -1e9, x;
      if ((y0 <= yy) !== (y1 <= yy)) { x = x0 + (yy - y0) * s01; if (x < lo) lo = x; if (x > hi) hi = x; } if ((y0 <= yy) !== (y2 <= yy)) { x = x0 + (yy - y0) * s02; if (x < lo) lo = x; if (x > hi) hi = x; } if ((y1 <= yy) !== (y2 <= yy)) { x = x1 + (yy - y1) * s12; if (x < lo) lo = x; if (x > hi) hi = x; }
      let from = Math.ceil(lo - .5), to = Math.ceil(hi - .5); if (from < 0) from = 0; if (to > w) to = w; if (from >= to) continue;
      const ax = from + .5 - x0, ay = yy - y0; let q = w0 + zx * ax + zy * ay, u = u0 + ux * ax + uy * ay, v = v0 + vx * ax + vy * ay, i = y * w + from;
      if (flat) { for (x = from; x < to; x++, i++, q += zx, u += ux, v += vx) { if (q <= z[i]) continue; const t = ((v & vm) * tw + (u & um)) * 4; let r = D[t] * R0, g = D[t + 1] * G0, b = D[t + 2] * B0; if (E) { r += E[t]; g += E[t + 1]; b += E[t + 2]; }
        if (F0 > 0) { r = r * keepF + fr * F0; g = g * keepF + fg * F0; b = b * keepF + fb * F0; } z[i] = q; const o = i * 3; rgb[o] = r > FULL ? FULL : r; rgb[o + 1] = g > FULL ? FULL : g; rgb[o + 2] = b > FULL ? FULL : b; } continue; }
      let R = R0 + Rx * ax + Ry * ay, G = G0 + Gx * ax + Gy * ay, B = B0 + Bx * ax + By * ay, F = F0 + Fx * ax + Fy * ay;
      for (x = from; x < to; x++, i++, q += zx, u += ux, v += vx, R += Rx, G += Gx, B += Bx, F += Fx) { if (!over && q <= z[i]) continue; const e = 1 / q; let r = R * e, g = G * e, b = B * e;
        if (D) { let p = Math.floor(u * e), s = Math.floor(v * e); if (two) { p &= um; s &= vm; } else { p = ((p % tw) + tw) % tw; s = ((s % th) + th) % th; } const t = (s * tw + p) * 4; if (!D[t + 3]) continue; r *= D[t]; g *= D[t + 1]; b *= D[t + 2]; if (E) { r += E[t]; g += E[t + 1]; b += E[t + 2]; } } else { r *= FULL; g *= FULL; b *= FULL; }
        if (fog) { const f = F * e, d = 1 - f; r = r * d + fr * f; g = g * d + fg * f; b = b * d + fb * f; } z[i] = q; const o = i * 3; rgb[o] = r > FULL ? FULL : r < 0 ? 0 : r; rgb[o + 1] = g > FULL ? FULL : g < 0 ? 0 : g; rgb[o + 2] = b > FULL ? FULL : b < 0 ? 0 : b; }
    }
  }
  /** Fewer colours, a dot pattern between them, and onto the canvas. */
  show() {
    const { rgb, out, w, h, levels } = this; for (let y = 0, i = 0, o = 0; y < h; y++) { const row = (h - 1 - y & 3) * 4, a = levels[row], b = levels[row + 1], c = levels[row + 2], d = levels[row + 3]; for (let x = 0; x < w; x++, o += 3) { const t = x & 1 ? (x & 2 ? d : b) : (x & 2 ? c : a); out[i++] = 0xff000000 | t[rgb[o + 2]] << 16 | t[rgb[o + 1]] << 8 | t[rgb[o]]; } }
    this.g.putImageData(this.image, 0, 0);
  }
}
