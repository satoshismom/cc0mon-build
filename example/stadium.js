// CC0mon Stadium: a small battle game built from the CC0mon Build. CC0, take it apart.
// The one lore rule: trainers never hurt a CC0mon and never fight. They send out a team of six, one at a time,
// and the CC0mon do the battling. Nobody dies here either: a tired CC0mon goes back to rest.
import * as THREE from 'three';
import { openPack, Pack, tickWobble } from '../kit/cc0mon.js';
import { openScreen } from '../kit/soft-screen.js';

const $ = (id) => document.getElementById(id);
const COLOR = { Fire: '#ff6a2b', Ice: '#8fe3ff', Grass: '#58d34b', Electric: '#ffe04a', Ghost: '#a08bff', Dragon: '#ff5470', Metal: '#b9c6d6', Toxic: '#a6f22c',
  Rock: '#c9a77a', Bug: '#b6d63c', Ocean: '#3d9bff', Earth: '#d08a4c', Underworld: '#e0284f', Mythic: '#ff7be0', Celestial: '#ffe9a6', Fossil: '#e8d8b0' };
const HEALTH = { Common: 100, Uncommon: 108, Rare: 116, Legendary: 128 };
const params = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = (list) => list[Math.floor(Math.random() * list.length)];
const show = (id) => { for (const s of ['pick', 'list', 'battle', 'over']) $(s).hidden = s !== id; resize(); };

// ---------- the pack ----------
if (window.CC0MON_READY) await window.CC0MON_READY;   // a page may bring its own way to load the files
const pack = window.CC0MON_EMBED ? new Pack(...window.CC0MON_EMBED) : await openPack('../');
const thumb = (c) => window.CC0MON_THUMB ? window.CC0MON_THUMB(c) : '../' + c.thumb;

// ---------- the picture ----------
const screen = openScreen($('view'), { height: 270, soft: params.has('soft') });   // WebGL, or plain drawing where that can't start
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0a0914'); scene.fog = new THREE.Fog('#0a0914', 15, 34);
const camera = new THREE.PerspectiveCamera(40, 1, .1, 80);
scene.add(new THREE.HemisphereLight('#dfe4ff', '#2a2036', 1.5));
const sun = new THREE.DirectionalLight('#fff3de', 2.1); sun.position.set(4, 9, 5); scene.add(sun);
const rimYou = new THREE.PointLight('#fff', 24, 11), rimThem = new THREE.PointLight('#fff', 24, 11); rimYou.position.set(-3, 2.6, 4.6); rimThem.position.set(3, 2.6, -4.6); scene.add(rimYou, rimThem);

/** A small painted picture used as a texture: hard pixels, no smoothing. */
function paint(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const grain = (g, n, base, spread) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = (Math.random() - .5) * spread; g.fillStyle = `rgb(${base.map((b) => Math.max(0, b + v | 0)).join()})`; g.fillRect(x, y, 1, 1); } };
const padYou = new THREE.MeshLambertMaterial(), padThem = new THREE.MeshLambertMaterial();
function buildArena() {
  const stone = paint(64, (g, n) => { grain(g, n, [62, 56, 78], 16); g.fillStyle = '#231f33'; for (let i = 0; i < n; i += 16) { g.fillRect(0, i, n, 1); for (let j = (i / 16 % 2) * 8; j < n; j += 16) g.fillRect(j, i, 1, 16); } });
  const floorMap = stone.clone(); floorMap.repeat.set(7, 7);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9.4, 20), new THREE.MeshLambertMaterial({ map: floorMap })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const outer = new THREE.Mesh(new THREE.CircleGeometry(40, 20), new THREE.MeshBasicMaterial({ color: '#0a0914' })); outer.rotation.x = -Math.PI / 2; outer.position.y = -.05; scene.add(outer);
  const padMap = paint(32, (g, n) => { grain(g, n, [205, 200, 215], 46); g.fillStyle = '#8b86a0'; for (let i = 0; i < n; i += 8) { g.fillRect(i, 0, 1, n); g.fillRect(0, i, n, 1); } }); padYou.map = padThem.map = padMap;
  for (const [m, z] of [[padYou, 2.5], [padThem, -2.5]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, .12, 10), m); p.position.set(0, .06, z); scene.add(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, .05, 4, 10), new THREE.MeshBasicMaterial({ color: '#0c0b16' })); ring.rotation.x = Math.PI / 2; ring.position.set(0, .12, z); scene.add(ring); }
  const line = new THREE.Mesh(new THREE.BoxGeometry(17, .02, .12), new THREE.MeshBasicMaterial({ color: '#cfc7e6' })); line.position.y = .02; scene.add(line);
  const wallMap = stone.clone(); wallMap.repeat.set(26, 1);
  for (let k = 0; k < 4; k++) { const r = 9.4 + k * 1.5, h = .9; const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true), new THREE.MeshLambertMaterial({ map: wallMap, side: THREE.BackSide })); w.position.y = h / 2 + k * h; scene.add(w);
    const s = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.5, 24), new THREE.MeshLambertMaterial({ color: '#2c2740' })); s.rotation.x = -Math.PI / 2; s.position.y = h + k * h; scene.add(s); }
  const names = Object.keys(COLOR);
  names.forEach((e, i) => { const a = i / 16 * Math.PI * 2 + .1, r = 14.6; const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.9), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: paint(24, (g) => {
    g.fillStyle = COLOR[e]; g.fillRect(0, 0, 24, 24); g.fillStyle = '#0a0914'; g.fillRect(3, 3, 18, 18); g.fillStyle = COLOR[e]; g.fillRect(9, 6, 6, 12); g.fillRect(6, 9, 12, 6); }) }));
    flag.position.set(Math.sin(a) * r, 6.1, Math.cos(a) * r); flag.lookAt(0, 5, 0); scene.add(flag); });
  for (const a of [.8, 2.35, 3.95, 5.5]) { const g = new THREE.Group(); const pole = new THREE.Mesh(new THREE.BoxGeometry(.25, 9, .25), new THREE.MeshLambertMaterial({ color: '#3b3654' })); pole.position.y = 4.5; g.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, .9, .3), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false })); lamp.position.y = 9; lamp.rotation.x = .4; g.add(lamp); g.position.set(Math.sin(a) * 15.5, 0, Math.cos(a) * 15.5); g.lookAt(0, 0, 0); scene.add(g); }
}

// ---------- the crowd: trainers in the stands, each squashed into one mesh so phones keep up ----------
const crowd = [];
function flatten(model) {
  model.updateMatrixWorld(true); const pos = [], nor = [], uv = [], idx = []; let mat = null; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  model.traverse((o) => { if (!o.isMesh) return; mat = o.material; const g = o.geometry, base = pos.length / 3; nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < g.attributes.position.count; i++) idx.push(base + i); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return [g, mat];
}
async function seatCrowd() {
  const fans = [...pack.trainers].sort(() => Math.random() - .5).slice(0, 14); const made = [];
  for (const f of fans) { const c = await pack.spawn(f); c.mixer.stopAllAction(); made.push(flatten(c.model)); }
  for (let row = 0; row < (screen.soft ? 1 : 3); row++) for (let i = 0; i < 22; i++) { if (Math.random() < .12) continue; const [g, m] = made[(i * 5 + row * 3) % made.length], a = (i + row * .5) / 22 * Math.PI * 2, r = 10.1 + row * 1.5;
    const p = new THREE.Mesh(g, m); p.scale.setScalar(.78); p.position.set(Math.sin(a) * r, .9 + row * .9, Math.cos(a) * r); p.rotation.y = a + Math.PI; p.userData = { y: p.position.y, t: Math.random() * 6 }; scene.add(p); crowd.push(p); }
}
let cheer = 0;

// ---------- sound: a few console blips, made on the spot ----------
let audio = null, soundOn = params.get('sound') !== '0';
$('sound').onclick = () => { soundOn = !soundOn; $('sound').textContent = soundOn ? '♪ on' : '♪ off'; $('sound').setAttribute('aria-pressed', soundOn); };
function blip(kind) {
  if (!soundOn || !audio) return; const t = audio.currentTime, out = audio.createGain(); out.connect(audio.destination);
  const tone = (type, from, to, len, vol, at = 0) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(from, t + at); o.frequency.exponentialRampToValueAtTime(to, t + at + len); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.001, t + at + len); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + len); };
  const noise = (len, vol, cut, at = 0) => { const n = audio.sampleRate * len | 0, b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0); let h = 0; for (let i = 0; i < n; i++) { if (i % 6 === 0) h = Math.random() * 2 - 1; d[i] = h * (1 - i / n) ** 2; } const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(t + at); };
  ({ tap: () => tone('square', 520, 620, .05, .05), send: () => { tone('square', 260, 1300, .22, .06); noise(.35, .16, 3000, .2); }, hit: () => { noise(.22, .34, 1500); tone('triangle', 170, 45, .2, .4); }, big: () => { noise(.6, .42, 900); tone('sawtooth', 120, 32, .55, .22); noise(.18, .25, 5000); },
    charge: () => [0, .08, .16, .24].forEach((a, i) => tone('square', 180 * 1.26 ** i, 220 * 1.26 ** i, .09, .05, a)), guard: () => tone('triangle', 700, 340, .18, .2), rest: () => [440, 370, 311, 247].forEach((f, i) => tone('square', f, f * .97, .16, .05, i * .13)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, f, .15, .06, i * .12)) })[kind]?.();
}

// ---------- time: everything waits on the game clock, so it can pause and be tested ----------
let now = 0; const waits = new Set(); const tweens = new Set();
const wait = (s) => new Promise((ok) => waits.add({ at: now + s, ok }));
const tween = (s, fn) => new Promise((ok) => tweens.add({ t0: now, s, fn, ok }));
const smooth = (x) => x * x * (3 - 2 * x);

// ---------- camera ----------
const shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), p: new THREE.Vector3(), l: new THREE.Vector3(), speed: 3, shake: 0 };
function cut(pos, look, { speed = 3, snap = false } = {}) { shot.pos.set(...pos); shot.look.set(...look); shot.speed = speed; if (snap) { shot.p.copy(shot.pos); shot.l.copy(shot.look); } }
const SHOTS = { wide: [[4.7, 3.1, 10.3], [-.35, .8, -.2]], side: [[8.4, 2.1, .3], [0, .95, 0]], you: [[2.3, 1.5, -.9], [-.1, .95, 2.6]], them: [[-2.3, 1.5, .9], [.1, .95, -2.6]],
  youTrainer: [[.7, 1.55, 2.6], [-1.6, 1.15, 5.6]], themTrainer: [[-.7, 1.55, -2.6], [1.6, 1.15, -5.6]], pick: [[0, 1.75, 9.5], [0, .68, 2.5]] };
const view = (name, opt) => {   // on a narrow screen the side view steps back until both pads fit
  if (name === 'side') { const d = Math.max(8.4, 3.8 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect)); SHOTS.side = [[d, d > 9 ? 3.5 : 2.1, .3], [0, .95, 0]]; }
  cut(...SHOTS[name], opt); };

// ---------- bits that fly ----------
const bits = []; const bitShapes = [new THREE.TetrahedronGeometry(.07), new THREE.BoxGeometry(.075, .075, .075), new THREE.OctahedronGeometry(.06)];
function burst(at, color, count = 18, power = 3) { for (let i = 0; i < count; i++) { const m = new THREE.Mesh(pick(bitShapes), new THREE.MeshBasicMaterial({ color: i % 4 ? color : '#fff' })); m.position.copy(at); m.scale.setScalar(rnd(.6, 1.6));
  bits.push({ m, v: new THREE.Vector3(rnd(-1, 1), rnd(.2, 1.5), rnd(-1, 1)).multiplyScalar(power), life: rnd(.45, .9), t: 0 }); scene.add(m); } }
function popNumber(at, text, color) { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'); g.font = '24px Pixel, monospace'; g.textAlign = 'center'; g.fillStyle = '#000'; for (const [x, y] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) g.fillText(text, 64 + x, 28 + y); g.fillStyle = color; g.fillText(text, 64, 28);
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(2.2, .55, 1); s.position.copy(at); scene.add(s);
  tween(1, (x) => { s.position.y = at.y + .8 * (1 - (1 - x) ** 3); s.visible = x < .85 || (x * 40 | 0) % 2; }).then(() => { scene.remove(s); t.dispose(); s.material.dispose(); }); }
const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: '#fff' })); orb.visible = false; scene.add(orb);
async function throwOrb(from, to, color, time = .55, arc = 1.6) { orb.material.color.set(color); orb.visible = true; await tween(time, (x) => { orb.position.lerpVectors(from, to, x); orb.position.y += Math.sin(x * Math.PI) * arc; orb.rotation.set(x * 9, x * 7, 0); }); orb.visible = false; }

// ---------- the two sides ----------
class Fighter {   // one CC0mon in one battle. The numbers are this game's own, not CC0mon canon.
  constructor(info) { this.info = info; this.max = HEALTH[info.rarity] || 100; this.hp = this.max; this.charge = 0; this.guard = false; }
}
class Side {
  constructor(name, z) { this.name = name; this.z = z; this.team = []; this.trainer = null; this.out = null; this.body = null; }
  get card() { return $(this.z > 0 ? 'youCard' : 'themCard'); }
  get spot() { return new THREE.Vector3(0, .12, this.z * 2.5); }
  get stand() { return new THREE.Vector3(-1.9 * this.z, 0, this.z * 5.6); }
  get left() { return this.team.filter((f) => f.hp > 0); }
}
const you = new Side('You', 1), them = new Side('Rival', -1); const cast = new Set();
const enter = (c) => { scene.add(c.object); cast.add(c); return c; }, leave = (c) => { if (c) { scene.remove(c.object); cast.delete(c); } };
const when = (c, clip, event, or) => c.info.events?.[clip]?.[event] ?? (c.info.clips[clip] || 1) * or;   // the second at which a clip throws, lands ...
/** Writes a name and tells the style sheet how long its longest word is, so a long name is drawn a little smaller instead of cut off. */
const name = (e, t, whole) => { e.textContent = t; e.style.setProperty('--n', whole ? t.length : Math.max(...t.split(' ').map((w) => w.length))); return e; };
const BIG = 1.22; const say = (t) => { $('say').textContent = t; };

function teamFor(trainer) { const own = pack.find({ kind: 'cc0mon', energy: trainer.energy }).sort(() => Math.random() - .5).slice(0, 3); const rest = pack.cc0mon.filter((c) => !own.includes(c)).sort(() => Math.random() - .5).slice(0, 6 - own.length); return [...own, ...rest]; }
function drawCard(side) { const f = side.out, c = side.card; if (!f) return; c.style.setProperty('--c', COLOR[f.info.energy]); name(c.querySelector('b'), f.info.name); c.querySelector('i').textContent = f.info.energy; c.style.setProperty('--m', f.info.energy.length);
  const b = c.querySelector('span'); b.style.width = f.hp / f.max * 100 + '%'; b.style.background = f.hp / f.max > .5 ? 'var(--go)' : f.hp / f.max > .22 ? '#ffd24a' : 'var(--hot)';
  c.querySelector('.pips').innerHTML = side.team.map((m) => `<u class="${m.hp > 0 ? '' : 'out'}"></u>`).join('') + `<s>${'★'.repeat(f.charge)}${'☆'.repeat(3 - f.charge)}</s>`; }

async function sendOut(side, fighter) {
  const color = COLOR[fighter.info.energy]; const coming = pack.spawn(fighter.info);
  view(side === you ? 'youTrainer' : 'themTrainer', { snap: true }); say(`${side === you ? 'You send' : side.trainer.info.name + ' sends'} out ${fighter.info.name}!`);
  const c = await coming; side.trainer.play('send_out'); await wait(when(side.trainer, 'send_out', 'release', .5));
  const hand = new THREE.Vector3(); (side.trainer.joint(side.trainer.info.send_hand === 'left' ? 'hand_L' : 'hand_R') || side.trainer.joint('chest') || side.trainer.model).getWorldPosition(hand); blip('send');
  view(side === you ? 'you' : 'them', { speed: 5 }); (side === you ? padYou : padThem).color.set(color).multiplyScalar(.42); (side === you ? rimYou : rimThem).color.set(color);
  await throwOrb(hand, side.spot.clone().setY(.5), color); burst(side.spot.clone().setY(.7), color, 22, 3.2);
  side.out = fighter; side.card.hidden = false; side.body = enter(c); c.object.position.copy(side.spot); c.object.rotation.y = side.z > 0 ? Math.PI : 0; drawCard(side);
  await tween(.28, (x) => { const s = BIG * (x < .7 ? x / .7 * 1.15 : 1.15 - (x - .7) / .3 * .15); c.object.scale.setScalar(Math.max(.01, s)); }); await wait(.45);
}
async function bringBack(side) { const c = side.body; if (!c) return; burst(c.object.position.clone().setY(.7), '#ffffff', 10, 2); await tween(.22, (x) => c.object.scale.setScalar(Math.max(.01, BIG * (1 - x)))); leave(c); side.body = null; }

async function land(att, def, power, big) {
  const f = def.out, a = att.out, m = pack.matchup(a.info.energy, f.info.energy); let d = Math.round(power * rnd(.9, 1.1) * (m > 1 ? 1.6 : 1) * (f.guard ? .45 : 1)); f.hp = Math.max(0, f.hp - d);
  const at = def.body.object.position.clone().setY(def.body.height * BIG * .6); burst(at, COLOR[a.info.energy], big ? 34 : 14, big ? 4.6 : 3); popNumber(at.clone().setY(at.y + .7), String(d), m > 1 ? '#ffd24a' : '#fff'); blip(big ? 'big' : 'hit'); shot.shake = calm ? 0 : big ? .3 : .12; drawCard(def);
  const word = m > 1 ? ` ${a.info.energy} hits ${f.info.energy} hard!` : f.guard ? ' It was ready for it.' : ''; f.guard = false; if (word) say($('say').textContent + word);
  def.body.play('hit'); await wait(.35);
}
async function doMove(att, def, move) {
  const a = att.out, c = att.body; a.guard = false;
  if (move === 'guard') { a.guard = true; a.charge = Math.min(3, a.charge + 2); say(`${a.info.name} braces and powers up.`); view(att === you ? 'you' : 'them'); blip('guard'); burst(c.object.position.clone().setY(.4), '#8fe3ff', 10, 1.5); drawCard(att); await tween(.5, (x) => c.object.scale.set(BIG * (1 + .08 * Math.sin(x * Math.PI)), BIG * (1 - .12 * Math.sin(x * Math.PI)), BIG)); return wait(.35); }
  if (move === 'strike') {
    say(`${a.info.name} goes in!`); view('side', { speed: 4 }); const from = c.object.position.clone(), reach = (c.info.size[2] + def.body.info.size[2]) / 2 * BIG + .15, to = def.spot.clone().setZ(def.z * 2.5 + att.z * reach);
    c.play('walk', { speed: 3 }); await tween(.42, (x) => c.object.position.lerpVectors(from, to, smooth(x))); const swing = c.play('attack', { speed: 1.15 }); await wait(when(c, 'attack', 'contact', .45) / 1.15); a.charge = Math.min(3, a.charge + 1); drawCard(att);
    await land(att, def, 31, false); await Promise.race([swing, wait(.45)]); c.play('walk', { speed: 3 }); await tween(.38, (x) => c.object.position.lerpVectors(to, from, smooth(x))); c.play('idle'); return wait(.15);
  }
  a.charge = 0; drawCard(att); say(`${a.info.name} uses ${a.info.special}!`); view(att === you ? 'you' : 'them', { speed: 6 }); blip('charge'); const full = c.play('special'); const t = when(c, 'special', 'release', .5), color = COLOR[a.info.energy];
  const glow = tween(t, (x) => { if (Math.random() < .35) burst(c.object.position.clone().add(new THREE.Vector3(rnd(-.8, .8), rnd(0, .5), rnd(-.5, .5))), color, 1, 1.2); }); await glow; view('side', { speed: 7 });
  const s = c.object.position.clone().setY(c.height * BIG * .55), e = def.spot.clone().setY(def.body.height * BIG * .5); orb.scale.setScalar(2.6); await throwOrb(s, e, color, .32, .25); orb.scale.setScalar(1); await land(att, def, 64, true); await Promise.race([full, wait(.4)]);
}
async function rest(side) { const c = side.body; say(`${side.out.info.name} is worn out and heads back to rest.`); view(side === you ? 'you' : 'them'); blip('rest'); cheer = 2.5; (side === you ? them : you).trainer.play('celebrate'); side.trainer.play(side.left.length ? 'idle' : 'dejected'); await Promise.race([c.play('faint'), wait(1.7)]); await bringBack(side); }

// ---------- choosing a move ----------
const AUTO = params.has('auto');
function ask() { return new Promise((ok) => {
  const box = $('moves'), f = you.out, use = (m) => { box.innerHTML = ''; blip('tap'); ok(m); };
  const main = () => { box.className = ''; box.innerHTML = ''; const add = (name, small, on, run) => { const b = document.createElement('button'); b.innerHTML = `${name}<small>${small}</small>`; b.disabled = !on; b.style.setProperty('--c', COLOR[f.info.energy]); b.onclick = run; box.append(b); return b; };
    const weak = pack.matchup(f.info.energy, them.out.info.energy) > 1; add('Strike', weak ? 'hits hard!' : f.info.energy, true, () => use('strike')).focus({ preventScroll: true }); add('Special', f.charge >= 3 ? f.info.special : `needs ${3 - f.charge}★`, f.charge >= 3, () => use('special')); add('Brace', 'block, +2★', true, () => use('guard')); add('Swap', `${you.left.length - 1} waiting`, you.left.length > 1, swap); };
  const swap = () => { blip('tap'); box.className = 'swap'; box.innerHTML = ''; you.team.forEach((m, i) => { const b = document.createElement('button'); b.innerHTML = `<img alt="" src="${thumb(m.info)}"><span></span>`; name(b.lastChild, m.info.name); b.disabled = m.hp <= 0; b.style.setProperty('--c', COLOR[m.info.energy]); b.onclick = () => (m === f ? main() : use({ swap: m })); box.append(b); }); };
  if (AUTO) return setTimeout(() => use(brain(you, them)), 0);
  view('wide'); main(); say(`What should ${f.info.name} do?`);
}); }
function brain(me, foe) { if (me.out.charge >= 3 && Math.random() < .85) return 'special'; if (me.out.charge < 3 && Math.random() < .2) return 'guard'; const better = me.left.find((f) => f !== me.out && pack.matchup(f.info.energy, foe.out.info.energy) > 1); if (better && pack.matchup(foe.out.info.energy, me.out.info.energy) > 1 && Math.random() < .5) return { swap: better }; return 'strike'; }
addEventListener('keydown', (e) => { const n = '1234'.indexOf(e.key); if (n >= 0 && !$('battle').hidden) $('moves').children[n]?.click(); if (!$('pick').hidden && !e.target.closest?.('input, select')) { if (e.key === 'ArrowLeft') $('prev').click(); if (e.key === 'ArrowRight') $('next').click(); } });

// ---------- a whole match ----------
async function turn(side, foe, move) { if (move.swap) { say(`${side.out.info.name}, take a break!`); await bringBack(side); await sendOut(side, move.swap); } else await doMove(side, foe, move); }
async function match() {
  while (true) {
    const mine = await ask(), theirs = brain(them, you); const order = mine.swap || mine === 'guard' ? [[you, them, mine], [them, you, theirs]] : theirs.swap || theirs === 'guard' || Math.random() < .4 ? [[them, you, theirs], [you, them, mine]] : [[you, them, mine], [them, you, theirs]];
    for (const [side, foe, move] of order) { if (!side.out || side.out.hp <= 0) continue; await turn(side, foe, move);
      if (foe.out.hp <= 0) { await rest(foe); if (!foe.left.length) return side; const next = foe.left.find((f) => pack.matchup(f.info.energy, side.out.info.energy) > 1) || foe.left[0]; await sendOut(foe, next); break; } }
  }
}
async function fade(on) { $('fade').style.opacity = on ? 1 : 0; await wait(.4); }
async function walkIn(side) { const c = side.trainer, to = side.stand, from = to.clone().setZ(side.z * 9); c.object.position.copy(from); c.face(to.x, to.z); const pace = from.distanceTo(to) / 1.9; c.play('walk', { speed: Math.min(3, pace / c.speed('walk')) }); await tween(1.9, (x) => c.object.position.lerpVectors(from, to, x)); c.play('idle'); const a = c.object.rotation.y; c.face(0, -side.z * 2.5); const b = c.object.rotation.y; let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; await tween(.25, (x) => { c.object.rotation.y = a + d * x; }); }
async function play() {
  if (!audio) { try { audio = new AudioContext(); } catch { /* no sound then */ } }
  await fade(true); show('battle'); $('battle').hidden = true; resize(); you.trainer = choice.body; you.team = choice.team.map((i) => new Fighter(i));
  const rival = pick(pack.trainers.filter((t) => t !== choice.info)); them.trainer = enter(await pack.spawn(rival)); them.team = teamFor(rival).map((i) => new Fighter(i)); you.trainer.object.scale.setScalar(1.05); them.trainer.object.scale.setScalar(1.05);
  for (const s of [you, them]) { s.out = s.body = null; } padYou.color.set('#4a4363'); padThem.color.set('#4a4363'); say(''); $('moves').innerHTML = ''; for (const s of [you, them]) s.card.hidden = true; $('battle').hidden = false;
  say(`${rival.name}, ${/^[EIOU]/.test(rival.energy) ? 'an' : 'a'} ${rival.energy} trainer, walks in!`); view('themTrainer', { snap: true }); await Promise.all([fade(false), walkIn(them), walkIn(you)]); cheer = 1.5;
  await sendOut(them, them.team[0]); await sendOut(you, you.team[0]); view('wide', { speed: 2.4 });
  const won = await match(); const lost = won === you ? them : you; view(won === you ? 'youTrainer' : 'themTrainer', { speed: 4 }); won.trainer.play('celebrate', { loop: true }); won.body?.play('celebrate', { loop: true }); lost.trainer.play('dejected', { loop: true }); cheer = 9; blip('win'); await wait(1.2);
  $('overText').textContent = won === you ? 'You win!' : `Good match! ${won.trainer.info.name} wins this one.`; document.documentElement.style.setProperty('--e', COLOR[won.trainer.info.energy]); show('over'); window.STADIUM.over = won.name; $('again').focus();
}
$('again').onclick = async () => { blip('tap'); await fade(true); for (const s of [you, them]) { leave(s.trainer); leave(s.body); } show('none'); await choose(0); show('pick'); view('pick', { snap: true }); fade(false); };

// ---------- choosing a trainer ----------
let first = 'Vigil'; try { first = pack.get(params.get('trainer') || first).id; } catch { /* unknown name: start with Vigil */ }
const choice = { n: Math.max(0, pack.trainers.findIndex((t) => t.id === first || t.name === first)), info: null, body: null, team: [] };
function tile(c, use) { const b = document.createElement('button'), i = document.createElement('img'), s = document.createElement('span'); i.alt = ''; i.loading = 'lazy'; i.width = i.height = 128; i.src = thumb(c); name(s, c.name); b.title = `${c.name}, ${c.energy}, ${c.rarity}`; b.style.setProperty('--c', COLOR[c.energy]); b.append(i, s); b.onclick = () => { blip('tap'); use(c); }; return b; }
/** The full list, to pick a trainer or a team member from. */
let fill = () => {};
function list(kind, use, taken = []) {
  const all = (kind === 'trainer' ? pack.trainers : pack.cc0mon).filter((c) => !taken.includes(c)).map((c) => [c, null]); const close = () => { $('list').hidden = true; $('pick').hidden = false; };
  fill = () => { const q = $('find').value.trim().toLowerCase().replace(/^#?0*/, ''), e = $('only').value; const hit = all.filter(([c]) => (!e || c.energy === e) && (!q || c.name.toLowerCase().includes(q) || String(c.number) === q)); for (const h of hit) h[1] ??= tile(h[0], (c) => { close(); use(c); }); $('tiles').replaceChildren(...hit.map((h) => h[1])); if (!hit.length) $('tiles').textContent = 'Nobody by that name.'; };
  $('find').value = ''; $('only').value = ''; $('shut').onclick = () => { blip('tap'); close(); }; $('pick').hidden = true; $('list').hidden = false; fill(); $('tiles').scrollTop = 0; }
$('only').append(...pack.catalog.energies.map((e) => new Option(e, e))); $('find').oninput = $('only').oninput = () => fill();
$('all').onclick = () => { blip('tap'); list('trainer', (t) => choose(pack.trainers.indexOf(t) - choice.n)); };
function drawTeam() { $('team').replaceChildren(...choice.team.map((c, i) => tile(c, () => list('cc0mon', (n) => { choice.team[i] = n; drawTeam(); }, choice.team)))); for (const c of choice.team) pack.spawn(c); }
let asking = 0;
async function choose(step) { choice.n = (choice.n + step + pack.trainers.length) % pack.trainers.length; const mine = ++asking, info = pack.trainers[choice.n]; name($('whoName'), info.name, true); name($('whoEnergy'), `#${String(info.number).padStart(3, '0')} ${info.energy}, ${info.rarity}`, true); $('bio').textContent = info.bio; document.documentElement.style.setProperty('--e', COLOR[info.energy]);
  const c = await pack.spawn(info); if (mine !== asking) return; leave(choice.body); choice.info = info; choice.body = enter(c); c.object.position.set(0, .12, 2.5); c.object.scale.setScalar(1.05); c.object.rotation.y = 0; rimYou.color.set(COLOR[info.energy]); if (step || c.info !== choice.last) c.play('special'); choice.last = info; choice.team = teamFor(info); drawTeam(); }
$('prev').onclick = () => { blip('tap'); choose(-1); }; $('next').onclick = () => { blip('tap'); choose(1); }; $('shuffle').onclick = () => { blip('tap'); choice.team = teamFor(choice.info); drawTeam(); };
$('start').onclick = () => { if (busy) return; busy = true; play().finally(() => { busy = false; }); }; let busy = false;

// ---------- the loop ----------
function resize() { screen.lines = Math.round(270 * Math.max(1, innerHeight / innerWidth) ** .7); screen.resize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; const tiny = camera.aspect < .8 && innerHeight <= 500; camera.fov = camera.aspect < 1 ? Math.min(74, 40 / camera.aspect ** .85) + (tiny ? 7 : 0) : 40; const choosing = !$('pick').hidden || !$('list').hidden, side = choosing && innerHeight <= 520 && camera.aspect > 1 ? .27 : 0; const up = choosing ? (tiny ? .2 : camera.aspect < .8 ? .17 : side ? .03 : .1) : tiny ? .19 : innerHeight < 800 && camera.aspect < .8 ? .12 : innerHeight < 520 ? .06 : 0; if (up) camera.setViewOffset(innerWidth, innerHeight, innerWidth * side, innerHeight * up, innerWidth, innerHeight); else camera.clearViewOffset(); camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
const off = new THREE.Vector3(); let flash = 0;
function step(dt) {
  now += dt; tickWobble(now); for (const c of cast) c.update(dt);
  for (const t of [...tweens]) { const x = Math.min(1, (now - t.t0) / t.s); t.fn(x); if (x >= 1) { tweens.delete(t); t.ok(); } } for (const w of [...waits]) if (now >= w.at) { waits.delete(w); w.ok(); }
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.v.y -= 7 * dt; b.m.position.addScaledVector(b.v, dt); if (b.m.position.y < .05) { b.m.position.y = .05; b.v.y *= -.4; } b.m.rotation.x += dt * 8; b.m.rotation.y += dt * 6; if (b.t > b.life) { scene.remove(b.m); b.m.material.dispose(); bits.splice(i, 1); } }
  cheer = Math.max(0, cheer - dt); for (const p of crowd) { const q = now * (cheer ? 9 : 2.2) + p.userData.t; p.position.y = p.userData.y + (cheer ? Math.max(0, Math.sin(q)) * .32 : Math.sin(q) * .02); p.visible = p.position.distanceToSquared(camera.position) > 9; }
  if (!$('pick').hidden && choice.body) choice.body.object.rotation.y = Math.sin(now * .7) * .55;
  const k = 1 - Math.exp(-shot.speed * dt); shot.p.lerp(shot.pos, k); shot.l.lerp(shot.look, k); shot.shake *= Math.exp(-7 * dt); off.set(Math.sin(now * .5) * .12 + rnd(-1, 1) * shot.shake, Math.sin(now * .37) * .06 + rnd(-1, 1) * shot.shake, 0); camera.position.copy(shot.p).add(off); camera.lookAt(shot.l); screen.render(scene, camera);
}
window.STADIUM = { step, you, them, choice, over: null, pack, screen };   // for tests
buildArena(); padYou.color.set('#4a4363'); padThem.color.set('#4a4363'); view('pick', { snap: true }); await choose(0); await document.fonts?.ready; $('note').textContent = ''; show('pick'); $('fade').style.opacity = 0; seatCrowd();
if (!params.has('manual')) {   // draws only while it can be seen, also inside another page
  let last = 0, drawn = 0, on = false; const run = (t) => { const dt = Math.min(.05, (t - last) / 1000); last = t; step(Math.max(0, dt)); if (++drawn === 3 && parent !== window) parent.postMessage('cc0mon-stadium-ready', '*'); };
  new IntersectionObserver((e) => { const now = e[e.length - 1].isIntersecting; if (now === on) return; on = now; last = performance.now(); screen.loop(on ? run : null); }).observe(document.documentElement);
}
if (AUTO) $('start').click();
window.ok = 1;
