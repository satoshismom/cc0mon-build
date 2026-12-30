// The page is built so that one part failing never takes the rest with it:
// 1. words, buttons and the download chooser need nothing; 2. the character list needs catalog.json; 3. the 3D views come last.
// The settings are in index.html: window.SITE (addresses, the 3D code) and window.PACKS (the zips).
const { address: HOME, files: FILES, spare: SPARE, code: CODE, main: MAIN } = window.SITE, PACKS = window.PACKS;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const COLOR = { Fire: '#ff6a2b', Ice: '#8fe3ff', Grass: '#58d34b', Electric: '#ffe04a', Ghost: '#a08bff', Dragon: '#ff5470', Metal: '#b9c6d6', Toxic: '#a6f22c', Rock: '#c9a77a', Bug: '#b6d63c', Ocean: '#3d9bff', Earth: '#d08a4c', Underworld: '#e0284f', Mythic: '#ff7be0', Celestial: '#ffe9a6', Fossil: '#e8d8b0' };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, PLAIN = new URLSearchParams(location.search).has('soft');   // ?soft draws without the graphics card, to try it out
let hush; const tell = (t) => { $('#said').textContent = t; clearTimeout(hush); hush = setTimeout(() => { $('#said').textContent = ''; }, 3200); };
/** Runs f once, when the thing is near the screen. */
const near = (thing, margin, f) => new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: margin }).observe(thing);

// ---------- 1. words and buttons ----------
// the bar and the fading in work the same way as on the homepage
const bar = $('#nav'), links = $('#navLinks'); const edge = () => bar.classList.toggle('scrolled', scrollY > 40); addEventListener('scroll', edge, { passive: true }); edge();
$('#navToggle').onclick = () => links.classList.toggle('open'); for (const a of links.children) a.addEventListener('click', () => links.classList.remove('open'));
// the section being read is lit in the bar, like on the homepage
const lit = [...links.children].filter((a) => (a.getAttribute('href') || '').startsWith('#')), parts = lit.map((a) => $(a.getAttribute('href')));
const spy = () => { const y = innerHeight * .4; let on = -1; parts.forEach((p, i) => { const b = p.getBoundingClientRect(); if (b.top <= y && b.bottom > y) on = i; }); if (scrollY > 40 && scrollY + innerHeight > document.documentElement.scrollHeight - 4) on = lit.length - 1; lit.forEach((a, i) => { a.classList.toggle('active', i === on); if (i === on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };
addEventListener('scroll', spy, { passive: true });
// a jump lands in the same place even if something above it loads on the way: it is put right until the reader scrolls or presses anything
let aim = null, still = 0, end = 0; const settle = () => { if (aim && Date.now() > still) aim.scrollIntoView({ behavior: 'instant', block: 'start' }); }, drop = () => { aim = null; };
const jump = (to, ride) => { aim = to; still = Date.now() + ride; clearTimeout(end); for (const t of [ride + 50, ride + 700]) setTimeout(settle, t); end = setTimeout(drop, 8000); };
for (const a of $$('a[href^="#"]')) a.addEventListener('click', () => { const to = $(a.getAttribute('href')); if (to && to !== document.body) setTimeout(() => jump(to, calm ? 0 : 1400)); else drop(); });
for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, drop, { passive: true });
if (window.ResizeObserver) new ResizeObserver(settle).observe($('main'));
const first = /^#[a-z]+$/.test(location.hash) && $(location.hash); if (first && first !== document.body) jump(first, 0);
const fades = new IntersectionObserver((e) => { for (const x of e) if (x.isIntersecting) x.target.classList.add('visible'); }, { threshold: .15, rootMargin: '0px 0px -40px 0px' }); for (const x of $$('.fade-in')) fades.observe(x);

const IDEAS = {
  'Battle game': 'then build me a browser game where I pick a trainer, get a team of 6 CC0mon and battle a rival one at a time. Keep the PS1 look. Run it and check a screenshot before you show me.',
  'Walk around': 'then make a small PS1 style world where I walk around as a trainer and CC0mon wander about. When I get close to one, it celebrates.',
  'Blender scene': 'then use my Blender MCP to set up a scene: Vigil facing Wyvernax on a dark stone floor, one warm light, one blue light.',
  'Phone game': 'then make a one-button endless runner for phones starring Blobby. Save the best score.' };
let idea = 'Battle game'; const text = () => `Read ${HOME}AGENTS.md, ${IDEAS[idea]}`;
function ideas() { $('#ideas').replaceChildren(...Object.keys(IDEAS).map((k) => { const b = el('button', { type: 'button', textContent: k, className: k === idea ? 'api-tab active' : 'api-tab', onclick() { idea = k; ideas(); } }); b.setAttribute('aria-pressed', k === idea); return b; })); $('#prompt').textContent = text(); }
ideas();
$('#copy').onclick = () => navigator.clipboard.writeText(text()).then(() => tell('Copied. Paste it to your agent.'), () => tell('Select the text and copy it by hand.'));

// the download chooser: PACKS['kind|energy'] = [zip, CC0mon inside, trainers inside, MB]
const ens = $('#ens'); for (const e of ['', ...Object.keys(COLOR).sort()]) { const l = el('label', { className: 'energy-btn' }), i = el('input', { type: 'radio', name: 'energy', value: e, checked: !e }); if (e) l.style.setProperty('--c', COLOR[e]); l.append(i, e || 'All energies'); ens.append(l); }
function sum() {
  const who = $('[name=who]:checked').value, e = $('[name=energy]:checked').value, [zip, mon, tr, mb] = PACKS[`${who}|${e}`], all = !zip, n = mon + tr;
  const many = (k, one, more) => `${k} ${e ? e + ' ' : ''}${k === 1 ? one : more}`; $('#sumName').textContent = [mon && many(mon, 'CC0mon', 'CC0mon'), tr && many(tr, 'Trainer', 'Trainers')].filter(Boolean).join(' + ');
  $('#sumList').replaceChildren(...[`${n} GLB models, every one with its moves inside`, 'A picture of each one, and a searchable catalog with names, energies, rarity and bios', 'The guide for AI agents, the three.js kit and the Blender helper', all && 'CC0mon Stadium, the whole game, playable offline'].filter(Boolean).map((t) => el('li', { textContent: t })));
  const a = $('#take'); a.href = all ? MAIN : `${FILES}zips/${zip}`; a.textContent = `Download zip, ${mb} MB`; $('#sumFile').textContent = `${all ? 'cc0mon-build-main.zip' : zip}. A plain zip file, no sign-up.`;
}
$('#pick').onchange = sum; $('#pick').onsubmit = (e) => e.preventDefault(); sum();

/** Gets a file: twice from its own address, then from the second one. */
async function get(path) {
  let bad;
  for (const [url, pause] of [[FILES + path, 0], [FILES + path + '?again', 700], [SPARE + path, 0], [SPARE + path + '?again', 1500]]) {
    try { if (pause) await wait(pause); const r = await fetch(url); if (r.ok) return r; bad = new Error(`${path}: ${r.status}`); } catch (e) { bad = e; }
  }
  throw bad;
}

// ---------- the pixel art: tab icon and footer strip ----------
// One picture holds all 520 as drawn: 13 rows of 36 pixel CC0mon, then 13 rows of 50 pixel trainers, 20 in a row.
let sheet = null; const art = async () => sheet ??= createImageBitmap(await (await get('web/strip-1.webp')).blob());
/** Draws number n (0 to 519) in a square canvas, hard pixels, its feet on the floor. fit: how many of its own pixels the square is wide at least. */
function stamp(pic, n, size, fit) {
  const mon = n < 260, s = mon ? 36 : 50, k = n % 260, c = el('canvas', { width: s, height: s }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, k % 20 * 50, mon ? (k / 20 | 0) * 36 : 468 + (k / 20 | 0) * 50, s, s, 0, 0, s, s);
  const d = g.getImageData(0, 0, s, s).data; let x0 = s, x1 = 0, y0 = s, y1 = 0; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if (d[(y * s + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const w = x1 - x0, h = y1 - y0, side = Math.max(w, h, fit), big = 8, up = el('canvas', { width: w * big, height: h * big }), u = up.getContext('2d'); u.imageSmoothingEnabled = false; u.drawImage(c, x0, y0, w, h, 0, 0, w * big, h * big);
  const out = el('canvas'); if (!size) size = side * Math.ceil(64 / side); out.width = out.height = size; const o = out.getContext('2d'), q = size / side, whole = Number.isInteger(q); o.imageSmoothingEnabled = !whole; o.imageSmoothingQuality = 'high'; const X = whole ? Math.floor((side - w) / 2) * q : (size - w * q) / 2; o.drawImage(up, X, size - h * q, w * q, h * q); return out;
}
/** A new face in the tab on every load, like the homepage. The fixed one in the page stays if anything here fails. */
async function icon() { const c = stamp(await art(), Math.random() * 520 | 0, 0, 32), old = $('link[rel=icon]'), l = el('link', { rel: 'icon', type: 'image/png', href: c.toDataURL('image/png') }); old.replaceWith(l); }
(window.requestIdleCallback || ((f) => setTimeout(f, 400)))(() => icon().catch(() => {}));
async function strip() {
  const pic = await art(), size = Math.round(40 * Math.min(3, devicePixelRatio || 1)), order = Array.from({ length: 520 }, (_, i) => i); for (let i = 519; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const track = $('#footerMarquee'), extra = Math.min(520, Math.ceil(innerWidth / 52) + 60); track.style.setProperty('--far', `${-520 * 52}px`);   // the first ones come once more at the end, so the loop has no seam
  for (let i = 0; i < 520 + extra; i += 40) { track.append(...order.concat(order).slice(i, Math.min(i + 40, 520 + extra)).map((n) => { const c = stamp(pic, n, size, 36); if (list) { const who = list.find((x) => x.kind === (n < 260 ? 'cc0mon' : 'trainer') && x.number === n % 260 + 1); if (who) c.title = who.name; } return c; })); await wait(0); }
}
near($('.footer-marquee'), '1200px', () => strip().catch(() => {}));

// the few characters on the download and tool cards, and the dots between the links at the bottom
near($('#get'), '900px', () => { for (const f of $$('[data-face]')) f.classList.add('on'); });
const row = () => { let top = null; for (const a of $('.footer-links').children) { a.classList.toggle('starts', a.offsetTop !== top); top = a.offsetTop; } }; row(); document.fonts?.ready.then(row); if (window.ResizeObserver) new ResizeObserver(row).observe($('.footer-links')); else addEventListener('resize', row);

// ---------- 2. the character list ----------
let V = null, spawn = null, now = null, turn = .35, drag = null, ask = 0, chosen = null, list = null, pace = 16;
const no = (c) => `#${String(c.number).padStart(3, '0')}`;
const unpacked = async (c) => new Response((await get(`m/${c.id}.bin`)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();   // m/<id>.bin is the same GLB, packed with gzip
function clips() { $('#clips').replaceChildren(...now.clips.map((k) => { const b = el('button', { type: 'button', textContent: k.replace('_', ' '), onclick() { now.play(k).then(() => clips()); clips(); } }); if (k === 'special') b.title = now.info.special; b.setAttribute('aria-pressed', now.playing === k); return b; })); }
function picture(info, p) { const i = list.indexOf(info); p.hidden = false; p.style.backgroundImage = `url(${FILES}thumbs.webp)`; p.style.backgroundPosition = `${(i % 24) / 23 * 100}% ${(i / 24 | 0) / 21 * 100}%`; }
async function choose(info) {
  const mine = ++ask; chosen = info; for (const b of $('#grid').children) b.setAttribute('aria-current', b.dataset.id === info.id);
  $('#name').textContent = info.name; $('#bio').textContent = info.bio; $('#stage').style.setProperty('--e', COLOR[info.energy]); $('#one').textContent = `Download ${info.name}, ${Math.round(info.bytes / 1000)} KB`;
  $('#tag').textContent = [`${info.kind === 'trainer' ? 'Trainer' : 'CC0mon'} ${no(info)}`, info.energy, info.rarity, `Special: ${info.special}`].filter(Boolean).join(' · ');
  if (!V) return picture(info, $('#still'));
  try {
    const c = await spawn(info); if (mine !== ask) return; if (now) V.scene.remove(now.object); now = c; turn = .35; V.scene.add(c.object); $('#still').hidden = true;
    const h = Math.max(info.size[1], info.size[0] * .95, 1.2); V.camera.position.set(0, h * .75, h * 2.65); V.camera.lookAt(0, h * .48, 0); clips();
  } catch { if (mine === ask) { if (now) V.scene.remove(now.object); now = null; $('#clips').replaceChildren(); picture(info, $('#still')); } }
}
$('#one').onclick = async () => { const c = chosen; if (!c) return;
  try { const url = URL.createObjectURL(new Blob([await unpacked(c)], { type: 'model/gltf-binary' })), a = el('a', { href: url, download: c.file.split('/').pop() }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); tell(`${a.download} is in your downloads.`); } catch { tell('That did not load. Try again in a moment.'); } };
function browser(catalog) {
  list = catalog.characters; $('#energy').append(...catalog.energies.map((e) => new Option(e, e)));
  const tiles = list.map((c, i) => [c, i]).sort(([a], [b]) => a.kind.localeCompare(b.kind)).map(([c, i]) => { const b = el('button', { type: 'button', title: `${c.name} ${no(c)}`, onclick: () => choose(c) }), p = el('i'); b.dataset.id = c.id; b.style.setProperty('--c', COLOR[c.energy]); p.style.backgroundPosition = `${-(i % 24) * 72}px ${-(i / 24 | 0) * 72}px`; b.append(p, el('span', { textContent: c.name })); return [c, b]; });
  function filter() { const q = $('#q').value.trim().toLowerCase(), k = $('#kind').value, e = $('#energy').value, r = $('#rarity').value; const hit = tiles.filter(([c]) => (!k || c.kind === k) && (!e || c.energy === e) && (!r || c.rarity === r) && (!q || c.name.toLowerCase().includes(q) || String(c.number) === q.replace(/^#?0*/, ''))).map(([, b]) => b); $('#grid').replaceChildren(...(hit.length ? hit : [el('p', { textContent: 'Nobody by that name. Try a number or another energy.' })])); }
  for (const id of ['#q', '#kind', '#energy', '#rarity']) $(id).oninput = filter; filter();
  near($('#grid'), '600px', () => $('#grid').classList.add('on'));
}

// ---------- CC0mon Stadium, running in its frame ----------
/** Loads the game over its picture. It makes no sound and takes no keys until somebody clicks in it, and stops drawing off screen. */
function stadium(focus) {
  const f = el('iframe', { src: `${FILES}play.html${PLAIN ? '?soft' : ''}`, title: 'CC0mon Stadium, a game', allow: 'autoplay' }); $('#go').hidden = true; f.tabIndex = 0;
  const hear = (e) => { if (e.source !== f.contentWindow || e.data !== 'cc0mon-stadium-ready') return; removeEventListener('message', hear); clearTimeout(late); $('#game').classList.add('on'); if (focus) f.focus({ preventScroll: true }); }; addEventListener('message', hear);
  const late = setTimeout(() => { $('#game').classList.add('on'); }, 25000); $('#game').append(f);
}
$('#go').onclick = () => { $('#go').hidden = true; stadium(true); };
/** On a slow machine, or one that asks to save data, the game waits for a press. */
const arena = (easy) => near($('#game'), '500px', () => { if (easy && pace < (V.screen.soft ? 45 : 60) && !navigator.connection?.saveData) stadium(false); else $('#go').hidden = false; });

// ---------- 3. the 3D views ----------
/** The 3D code, in one file. If the usual way fails it is fetched as text and started from there. */
async function code() { try { return await import(FILES + CODE); } catch { const url = URL.createObjectURL(new Blob([await (await get(CODE)).text()], { type: 'text/javascript' })); return import(url); } }

function views({ THREE, Pack, tickWobble, openScreen }, catalog) {
  const pack = new Pack(catalog, unpacked);
  spawn = async (k) => { const info = pack.get(k); try { return await pack.spawn(info); } catch (e) { pack.cache.delete(info.id); throw e; } };
  /** A small 3D view that only draws while it is on screen. Where WebGL can't start it is drawn without the graphics card. */
  function view(canvas, lines, make) {
    const hands = (c) => v.hands?.(c), screen = openScreen(canvas, { height: lines, soft: PLAIN, onSwap: (s) => { seen.disconnect(); eye.disconnect(); seen.observe(s.canvas); eye.observe(s.canvas); hands(s.canvas); note(s); } }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 80);
    scene.add(new THREE.HemisphereLight('#dfe4ff', '#2c2438', 1.6)); const sun = new THREE.DirectionalLight('#fff3de', 2.2); sun.position.set(3, 6, 6); scene.add(sun);
    const v = { screen, scene, camera, frame: () => {}, aspect: 1 }; const fit = () => { const r = screen.canvas.getBoundingClientRect(); if (!r.width) return; screen.resize(r.width, r.height); camera.aspect = v.aspect = r.width / r.height; v.fit?.(); camera.updateProjectionMatrix(); };
    make(v); fit(); hands(screen.canvas); const seen = new ResizeObserver(fit); seen.observe(screen.canvas); let last = 0;
    const draw = (t) => { const gap = t - last, dt = Math.min(.05, Math.max(0, gap / 1000)); last = t; if (gap < 200) pace += (gap - pace) * .03; tickWobble(t / 1000); v.frame(dt, t / 1000); screen.render(scene, camera); };
    const eye = new IntersectionObserver((e) => screen.loop(e[e.length - 1].isIntersecting ? draw : null)); eye.observe(screen.canvas); return v;
  }
  const spots = (n, w, h, f) => { const c = el('canvas', { width: w, height: h }); f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, n); return t; };
  const floor = (v, size, n) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshLambertMaterial({ map: spots(n, 32, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const q = 44 + Math.random() * 14 | 0; g.fillStyle = `rgb(${q},${q - 6},${q + 14})`; g.fillRect(x, y, 1, 1); } g.fillStyle = '#17142a'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 0, 1, 32); }) })); m.rotation.x = -Math.PI / 2; v.scene.add(m); };

  // the parade
  view($('#parade'), 330, (v) => {
    v.scene.background = new THREE.Color('#0a0a0f'); v.scene.fog = new THREE.Fog('#0a0a0f', 13, 24); floor(v, 60, 30); const who = [];
    v.fit = () => { const tall = v.aspect < 1; v.camera.fov = tall ? 38 : 30; v.camera.position.set(0, 2.1, 13); v.camera.lookAt(0, tall ? 3 : 2.75, 0); };
    const names = [['Vigil', 1.6], [60, 2.6], ['Siphon', 0], [247, 1], ['Armand', 2.3], [7, .4], ['Dynamo', -1.2], ['Mycolyte', 1.7], ['Gutter', .2], ['Bonesteed', 2.5], ['Tally', 1.2], ['Ribbit', -.6], ['Skein', 2.4], ['Hareware', .8]], gap = 1.62, span = names.length * gap; let drawn = 0;
    names.forEach(async ([k, z], i) => { try { const c = await spawn(k); c.object.position.set(i * gap - span / 2, 0, z); c.object.rotation.y = Math.PI / 2 - .7; c.play(calm ? 'idle' : 'walk', { speed: calm ? 1 : Math.min(3.2, .62 / c.speed('walk')) }); c.update(Math.random()); v.scene.add(c.object); who.push(c); } catch { /* one missing walker leaves a gap, nothing more */ } });
    v.frame = (dt) => { for (const c of who) { c.update(calm ? 0 : dt); if (!calm) { c.object.position.x += dt * .62; if (c.object.position.x > span / 2) c.object.position.x -= span; } } if (who.length > 7 && ++drawn === 2) $('#hero').classList.add('live'); };
  });

  // the big one
  V = view($('#model'), 260, (v) => { v.scene.background = new THREE.Color('#0b0a14'); v.scene.fog = new THREE.Fog('#0b0a14', 9, 16); floor(v, 24, 12); v.frame = (dt) => { if (!now) return; now.update(dt); if (drag === null && !calm) turn += dt * .35; now.object.rotation.y = turn; };
    v.hands = (m) => { m.onpointerdown = (e) => { drag = e.clientX; m.setPointerCapture(e.pointerId); }; m.onpointermove = (e) => { if (drag !== null) { turn += (e.clientX - drag) * .012; drag = e.clientX; } }; m.onpointerup = m.onpointercancel = () => { drag = null; }; }; });
}
/** Says so when the page draws without the graphics card, and how to turn that on. */
function note(screen) { if (!screen.soft) return; const n = $('#note'); n.hidden = false; n.textContent = 'Drawn without your graphics card. For smoother 3D, turn on graphics acceleration in your browser\u2019s settings.'; if (screen.why) n.title = screen.why; }

const threeD = code().then((c) => [c], (e) => [null, e]);   // starts loading at once, beside the list
let catalog; try { catalog = await (await get('catalog.json')).json(); browser(catalog); } catch { $('#name').textContent = 'Not loaded'; $('#bio').textContent = 'The characters did not load. Reload the page to try again. The downloads below still work.'; }
if (catalog) {
  choose(list.find((c) => c.name === 'Vigil'));   // words and a picture at once, the moving model as soon as 3D is ready
  const [lib] = await threeD;
  try { if (!lib) throw new Error('code'); views(lib, catalog); note(V.screen); } catch { V = null; $('#note').hidden = false; $('#note').textContent = 'The 3D view did not load, so this is a picture. Reload the page to try again.'; }
  if (V) choose(chosen);
}
arena(!!V);
window.ok = 1;
