# CC0mon Build: guide for AI agents

You have 520 finished low poly game characters: all 260 CC0mon (creatures) and all 260 CC0mon Trainers (people who send them out), matched to the two on-chain collections. Every one is a GLB file with its moves inside. All of it is CC0: use it in anything, change it, sell it, no permission and no credit needed (LICENSE.txt).

Reading this on the web? Every path below is relative to this page's own address, so you can fetch the catalog and single models from there, or pass that address to `openPack`. To work offline, download the zip.

Read this page once, then build. Don't open catalog.json with a file reader, it is about 431 KB on purpose: search it with code (part 2).

## 1. What is here

| Path | What it is |
|---|---|
| `catalog.json` | Everything about all 520: name, number, energy, rarity, bio, file, size, joints, clips and their lengths |
| `catalog.csv` | The same in short, one line each, easy to grep |
| `models/cc0mon/060_Blobby.glb` | One file per CC0mon, `number_Name.glb` |
| `models/trainers/244_Vigil.glb` | One file per trainer, named the same way |
| `thumbs/...` | A 128 pixel picture of each, same file name with `.png`. Look at these to choose |
| `kit/cc0mon.js` | three.js helper: find, load, play clips |
| `kit/ps1-wobble.js`, `kit/retro-screen.js` | The wobbly, chunky PS1 look for three.js |
| `kit/soft-screen.js` | `openScreen(canvas)`: that look with WebGL, or drawn without a graphics card where a browser can't start WebGL |
| `kit/blender_cc0mon.py` | Blender helper: add a character, play a clip, set up a scene |
| `kit/vendor/` | three.js r188 and its GLB loader, so pages work with no internet and no install |
| `example/index.html`, `stadium.js` | CC0mon Stadium, a whole battle game made only from this pack |
| `example/wander.html` | The smallest useful game: walk about, meet CC0mon. Start from this one |
| `play-offline.html` | The stadium in one file that opens by double click |

Smaller downloads (one energy, or only CC0mon or trainers) have no `example/` or `play-offline.html`, and their catalog lists only who is inside. Pick characters from it before you copy the samples below.

## 2. Find characters

Fields: `id` (`cc0mon-060`, `trainer-244`), `kind` (`cc0mon` or `trainer`), `number` (1 to 260 in each collection), `name`, `energy`, `rarity` (Common, Uncommon, Rare, Legendary), `bio` (one or two sentences, good for dialogue and personality), `enemy_energy`, `file`, `thumb`, `size` [width, height, depth], `box`, `triangles`, `joints`, `clips` {name: seconds}, `heading`, `speeds`, `events`, `special` (what its special clip is), `body` (CC0mon) and `send_hand` (trainers), `art` (trainers: the number of the original drawing).

```sh
grep -i ',Dragon,Legendary' catalog.csv          # CC0mon and trainers
grep -i '^trainer.*,Ghost,' catalog.csv
python3 -c "import json;[print(c['id'],c['name'],c['file']) for c in json.load(open('catalog.json'))['characters'] if c['energy']=='Fire' and c['kind']=='cc0mon']"
```

Two names are used twice (Vilewing 86 and 229, Gazebleed 215 and 228), so store `id`, never the name.

A trainer's `number` is the one in its name on chain, as in "Vigil #244". Many tokens share one trainer, so it is not a token id. CC0mon numbers work the same way.

The 16 energies: Bug, Celestial, Dragon, Earth, Electric, Fire, Fossil, Ghost, Grass, Ice, Metal, Mythic, Ocean, Rock, Toxic, Underworld.

## 3. How the models are built

- glTF 2.0 binary. Y is up. The front faces **+Z**. Feet or belly are at Y = 0, and the middle is near X = 0, Z = 0.
- Trainers are about 1.9 units tall (1.5 to 2.4). CC0mon are 1 to 1.7 tall. For real metres, 1 unit = 1 metre looks right.
- **Side-on creatures**: trainers and most CC0mon look toward +Z, but 66 CC0mon stand side-on like their art (fish, snakes, horses). `heading` in the catalog is where the nose points, in degrees from +Z toward +X (0 is +Z, 270 is -X). To make one face +Z, turn the model by minus `heading` around Y. `kit/cc0mon.js` and `kit/blender_cc0mon.py` already do this, plain imports in other engines do not.
- 700 to 4,400 triangles, one material, two tiny textures in the file: colour, and glow (the self-lit parts, wired as emissive).
- Parts are separate meshes on named joints: `hips chest head jaw arm_R forearm_R hand_R thigh_L shin_L foot_L tail wing_L weapon staff cape hat pet fx` and so on. `_R` and `_L` are the character's own right and left. There is no skin and there are no bones: clips turn the parts themselves.
- Not everyone has every part. Check `joints` first, and have a plan for a missing `head` or `hand_R`.
- To put something in a hand, attach it to `hand_R` or `hand_L`.

## 4. Clips

Same names in every file, 30 keys a second, all in place (your code moves the character).

**CC0mon**

| Clip | Length | What it is |
|---|---|---|
| `idle` | 2.4 s, loops | Standing, breathing |
| `walk` | 0.7 to 1.6 s, loops | How that body gets around: steps, hops, slithers, swims, hovers, flies |
| `attack` | 1.2 s, once | One strike. It lands at `events.attack.contact` |
| `hit` | 0.8 s, once | Takes a blow |
| `faint` | 2.0 s, once, holds its last picture | Ends lying down or slumped |
| `celebrate` | 2.4 s, once | Wins |
| `special` | 2.8 s, once | Its signature move, named in `special` ("The Royal Flop"). It peaks at `events.special.release` |

**Trainers**

| Clip | Length | What it is |
|---|---|---|
| `idle` | 2.4 s, loops | Standing |
| `walk` / `run` | 1.07 s / 0.67 s, loops | On the spot |
| `send_out` | 2.0 s, once | Sends a CC0mon out with `send_hand`. Make it appear at `events.send_out.release`, 0.76 s |
| `celebrate` | 2.4 s, once | Their CC0mon won |
| `dejected` | 2.6 s, once | Their CC0mon lost |
| `special` | 3.0 s, once | A flourish that suits the trainer, described in `special` |

Every one-time clip except `faint` ends where `idle` begins, so they chain without a jump. Blend about 0.15 s between clips. To keep feet from sliding, move the character at `speeds.walk` or `speeds.run` units a second, or play the clip faster by the same factor as you move faster.

## 5. Quick start: three.js, no install

Save this as `my-game.html` in the pack folder, run `python3 -m http.server 8000` there, and open `http://localhost:8000/my-game.html`. Opening the file by double click will not work, because browsers block loading from `file://`.

```html
<!doctype html><meta charset="utf-8"><title>CC0mon</title>
<style>body{margin:0;background:#000}canvas{width:100vw;height:100vh;display:block;image-rendering:pixelated}</style>
<canvas id="view"></canvas>
<script type="importmap">{"imports":{"three":"./kit/vendor/three.js"}}</script>
<script type="module">
import * as THREE from 'three';
import { openPack, tickWobble } from './kit/cc0mon.js';
import { RetroScreen } from './kit/retro-screen.js';

const pack = await openPack('./');
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view') });
const screen = new RetroScreen(renderer, { height: 240 });          // draws small, dithers, scales up
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0a0914');
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100); camera.position.set(0, 1.8, 6.5); camera.lookAt(0, 0.8, 0);
scene.add(new THREE.HemisphereLight('#ffffff', '#30303c', 1.6));
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(3, 5, 4); scene.add(sun);

const trainer = await pack.spawn('Vigil'); trainer.object.position.x = -1.3; scene.add(trainer.object);
const blobby = await pack.spawn('Blobby'); blobby.object.position.x = 1.2; scene.add(blobby.object);
const everyone = [trainer, blobby];
trainer.play('send_out').then(() => blobby.play('celebrate'));     // one-time clips end by themselves and go back to idle

const fit = () => { screen.resize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', fit); fit();
let last = performance.now();
renderer.setAnimationLoop((t) => {
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
  tickWobble(t / 1000); everyone.forEach((c) => c.update(dt)); screen.render(scene, camera);
});
</script>
```

What `kit/cc0mon.js` gives you:

| Call | Does |
|---|---|
| `await openPack(folderOrAddress)` | Reads the catalog |
| `pack.find({ kind: 'cc0mon', energy: 'Fire', rarity: 'Legendary' })` | List of catalog entries |
| `pack.get('Blobby')`, `get('Vigil #244')`, `get('trainer-244')`, `get(60)` | One entry. A bare number means a CC0mon |
| `await pack.spawn(key)` | A living character: put `c.object` in your scene, call `c.update(dt)` every frame |
| `c.play('attack')` | Plays a clip. Returns a promise that ends with it. `{ speed, loop, fade }` optional |
| `c.speed('walk')` | Units a second to move `c.object` so the feet don't slide |
| `c.joint('hand_R')`, `c.face(x, z)`, `c.height`, `c.clips`, `c.info` | A part, turn toward a point, facts |
| `pack.matchup('Ocean', 'Fire')` | 2 when the first energy hits the second hard, otherwise 1 |

With a bundler: `npm install three`, copy `kit/` into your source, and serve `catalog.json`, `models/` and `thumbs/` as static files. Then `openPack('/where/you/put/them/')`. Ship only the models you use.

## 6. The look

The house style is a PlayStation 1 game: dark places, strong colours, big hard pixels, everything a bit wobbly, nothing shiny.

- **Textures**: nearest filtering, no mipmaps, no smoothing. Never upscale or blur them.
- **Picture**: draw at about 240 to 300 lines, then scale up with hard pixels.
- **Wobble**: it is not stored in the files, the game adds it while drawing. In a vertex shader, snap every corner to a coarse screen grid: `p = clip.xy / clip.w; p = floor(p * grid + 0.5) / grid; clip.xy = p * clip.w`, with `grid` near (160, 120). Lower is wobblier. For swimming PS1 textures, also switch off perspective correction. `kit/ps1-wobble.js` does both for three.js.
- **Colours**: about 32 steps per channel with a 4 by 4 ordered dither.
- **Light**: one warm light, one weak cool one, some ambient. Keep the glow texture on, it is what makes eyes and fire pop.

## 7. Blender

By hand: File, Import, glTF 2.0, pick a GLB. In Blender the front faces **-Y** and up is Z. Set the scene to 30 frames a second first.

With code, or through a Blender MCP:

```python
import sys; sys.path.append(r"/full/path/to/pack/kit")
import blender_cc0mon as cc0
cc0.PACK = r"/full/path/to/pack"
vigil = cc0.add("Vigil", at=(-1.2, 0, 0))
blobby = cc0.add("Blobby", at=(1.2, 0, 0), turn=-20)
cc0.play(vigil, "send_out")          # one clip at a time per character
cc0.stage(); cc0.ps1_look()            # floor, lights, camera, 320 x 240 hard pixels
```

A plain import stacks every clip as a muted NLA track, one per part. `cc0.add` clears those and `cc0.play` puts the right clip on every part. Move, turn or scale the object that `cc0.add` returns, not the parts under it.

## 8. Other engines

- **Godot 4**: copy the GLBs you need into the project; each becomes a scene with an `AnimationPlayer`. Looping is off, so set `player.get_animation("walk").loop_mode = Animation.LOOP_LINEAR`. Set each material's texture filter to Nearest.
- **Unity**: Window, Package Manager, +, add package by name, `com.unity.cloud.gltfast`. Then drop GLBs into Assets. Set the textures' filter mode to Point if they look soft.
- **Unreal 5**: drag GLBs into the Content Browser, or File, Import Into Level to keep the parts and their hierarchy. Set the textures' filter to Nearest.

What was really run is in part 11.

## 9. The world, if you want to stay true to it

You are free to ignore all of this. The people who love CC0mon will notice if you keep it.

- A trainer never hurts a CC0mon, and trainers don't fight each other. A trainer has a team of 6 and sends them out one at a time. The CC0mon do the battling.
- Every energy has an enemy energy that hits it harder:
  Ocean hits Fire; Fire hits Ice; Fire hits Grass; Ocean hits Electric; Underworld hits Ghost; Metal hits Dragon; Electric hits Metal; Toxic hits Toxic; Fossil hits Rock; Grass hits Bug; Toxic hits Ocean; Ghost hits Earth; Celestial hits Underworld; Ghost hits Mythic; Underworld hits Celestial; Ice hits Fossil.
- Blobby (60) is a fan favourite: indestructible, and he does what he wants.
- There are no published battle numbers. Health and damage in `example/` were made up for that game.

## 10. Things that go wrong

- **Black or empty page**: you opened it from `file://`, or `openPack` points to a folder without `catalog.json`. Look at the browser console.
- **"Error creating WebGL context"**: that browser has graphics acceleration switched off. Use `openScreen` from `kit/soft-screen.js` in place of `WebGLRenderer` and `RetroScreen`: same picture, drawn by the processor.
- **Blurry characters**: the engine smoothed the textures. Set nearest or point filtering.
- **A character plays no clip**: you forgot `c.update(dt)` every frame.
- **It walks on the spot**: clips are in place. Move `c.object` yourself.
- **Moving a joint does nothing**: a playing clip sets it again each frame. Move it after `c.update(dt)`, or move `c.object`.
- **Slow on a phone**: every character is about 15 meshes. Keep moving ones under about 20. For a crowd, merge each still character into one mesh (`flatten()` in `example/stadium.js`).
- **Huge download**: load only the characters on screen. Each file is 115 to 589 KB, 271 on average.

## 11. Checked and not checked

Run on December 29, 2026:

- **three.js r188 in Chrome 158**: all 520 files load and all 3,640 clips play through `kit/cc0mon.js`. Both example games run at computer and phone screen sizes. The quick start in part 5 was run from a freshly unzipped pack.
- **Blender 5.3**: all 520 files open and every clip plays through `kit/blender_cc0mon.py`, and the lines in part 7 were run as written.
- **Khronos glTF validator**: all 520 files, no errors and no warnings.
- **Godot 3.5** (December 25, first version of the pack): a trainer and a CC0mon import with the right textures and all clips play. Its smooth texture filter has to be switched to nearest by hand.

Not run yet: Godot 4, Unity, Unreal, a Blender MCP, and a real phone. The steps for those come from their own guides, so check them as you go. In fast moves a boot or a hand can dip slightly into the ground or brush the body.

Before you say your game works, run it and look at a picture of the screen.
