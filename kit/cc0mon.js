// CC0mon Build helper for three.js. CC0: use it, change it, sell it, no credit needed.
//
//   import * as THREE from 'three'
//   import { openPack } from './kit/cc0mon.js'
//   const pack   = await openPack('./')                    // folder or web address that holds catalog.json
//   const blobby = await pack.spawn('Blobby')              // name, number or id
//   scene.add(blobby.object)
//   blobby.play('walk')                                    // loops
//   await blobby.play('attack')                            // plays once, then goes back to idle
//   every frame:  blobby.update(secondsSinceLastFrame)
import * as THREE from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { addWobble, tickWobble, wobble } from './ps1-wobble.js';
export { addWobble, tickWobble, wobble };

/** Clips that repeat. Every other clip plays once. */
export const LOOPS = new Set(['idle', 'walk', 'run']);
/** Clips that stay on their last picture instead of going back to idle. */
export const HOLDS = new Set(['faint']);

export async function openPack(base = './') {
  const root = new URL(base.endsWith('/') ? base : base + '/', document.baseURI).href;
  const res = await fetch(root + 'catalog.json');
  if (!res.ok) throw new Error(`No catalog.json at ${root} (${res.status}). Pass the folder that holds it.`);
  return new Pack(await res.json(), async (info) => (await fetch(root + info.file)).arrayBuffer());
}

export class Pack {
  /** readGlb(info) must return the GLB of one catalog entry as an ArrayBuffer. */
  constructor(catalog, readGlb) {
    this.catalog = catalog; this.characters = catalog.characters; this.readGlb = readGlb;
    this.trainers = this.characters.filter((c) => c.kind === 'trainer');
    this.cc0mon = this.characters.filter((c) => c.kind === 'cc0mon');
    this.loader = new GLTFLoader(); this.cache = new Map();
  }

  /** get('Blobby'), get('Vigil'), get('Vigil #244'), get('trainer-244'), get('cc0mon-060'), get(60). A bare number means a CC0mon. */
  get(key) {
    if (key && typeof key === 'object') return key;
    const k = String(key).trim().toLowerCase().replace(/\s*#\d+$/, '');
    const hit = this.characters.find((c) => c.id === k)
      || this.cc0mon.find((c) => c.name.toLowerCase() === k || String(c.number) === k)
      || this.trainers.find((c) => c.name.toLowerCase() === k);
    if (!hit) throw new Error(`Nobody called "${key}" in the catalog`);
    return hit;
  }

  /** find({ kind: 'cc0mon', energy: 'Fire', rarity: 'Legendary' }) returns every match. */
  find(want = {}) {
    const low = (v) => String(v).toLowerCase();
    return this.characters.filter((c) => Object.entries(want).every(([k, v]) => low(c[k]) === low(v)));
  }

  /** How hard a move of one energy lands on another: 2 if it is the defender's enemy energy, otherwise 1. */
  matchup(attackEnergy, defenderEnergy) { return this.catalog.enemy_energy[defenderEnergy] === attackEnergy ? 2 : 1; }

  /** Loads one character. Loading the same one again is instant and shares its memory. */
  async spawn(key, { wobble: wob = true } = {}) {
    const info = this.get(key);
    if (!this.cache.has(info.id)) this.cache.set(info.id, this.readGlb(info).then((b) => this.loader.parseAsync(b, '')));
    const gltf = await this.cache.get(info.id);
    const model = gltf.scene.clone(true);
    if (wob) addWobble(THREE, model);
    return new Character(info, model, gltf.animations);
  }
}

export class Character {
  constructor(info, model, clips) {
    this.info = info; this.model = model;
    // Move, turn and scale this.object. Clips only touch the joints inside it.
    this.object = new THREE.Group(); this.object.name = info.id; this.object.add(model);
    // In the art 66 creatures stand side-on (fish, snakes, horses). Turn them so that +Z is always where the nose points.
    model.rotation.y = -THREE.MathUtils.degToRad(info.heading || 0);
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = Object.fromEntries(clips.map((c) => [c.name, this.mixer.clipAction(c)]));
    this.playing = null; this.done = null;
    this.mixer.addEventListener('finished', () => { const d = this.done; this.done = null; if (!HOLDS.has(this.playing)) this.play('idle'); d?.(); });
    this.play('idle');
  }
  get clips() { return Object.keys(this.actions); }
  get height() { return this.info.size[1]; }
  /** Returns a promise that ends with the clip (at once for looping clips). */
  play(name, { speed = 1, fade = 0.15, loop = LOOPS.has(name) } = {}) {
    const next = this.actions[name];
    if (!next) return Promise.resolve(false);
    if (loop && this.playing === name) return Promise.resolve(true);
    this.done?.(); this.done = null;
    const old = this.actions[this.playing];
    next.reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = true; next.timeScale = speed; next.play();
    if (old && old !== next) next.crossFadeFrom(old, fade, false);
    this.playing = name;
    return loop ? Promise.resolve(true) : new Promise((ok) => { this.done = () => ok(true); });
  }
  /** How fast to move the object so the feet of 'walk' or 'run' don't slide, in units a second. */
  speed(clip = 'walk') { return this.info.speeds?.[clip] || (clip === 'run' ? 2.4 : 1); }
  /** The part with this name (head, hand_R, weapon ...), or null. Attach things to it or read its position. */
  joint(name) { return this.model.getObjectByName(name) || null; }
  /** Turns on the spot to face a point in the world. */
  face(x, z) { this.object.rotation.y = Math.atan2(x - this.object.position.x, z - this.object.position.z); }
  update(seconds) { this.mixer.update(seconds); }
}
