// PS1 / N64 style wobble for three.js materials.
// Usage:  import { addWobble, tickWobble } from './ps1-wobble.js'
//         loader.load('model.glb', g => { addWobble(THREE, g.scene); scene.add(g.scene) })
//         every frame, before rendering:  tickWobble(performance.now() / 1000)
export const wobble = {
  grid:   { value: null },   // how many steps corners can land on, across half the screen. Lower = wobblier
  jitter: { value: 0.35 },   // idle shiver in grid steps. 0 = only wobbles when something moves
  warp:   { value: 1.0 },    // 1 = swimming PS1 textures, 0 = straight textures (N64)
  step:   { value: 0 },
};

export function addWobble(THREE, root, { x = 160, y = 120 } = {}) {
  if (!wobble.grid.value) wobble.grid.value = new THREE.Vector2(x, y);
  const patch = (mat) => {
    if (mat.userData.wobble) return;
    mat.userData.wobble = true;
    mat.onBeforeCompile = (s) => {
      s.uniforms.uGrid = wobble.grid; s.uniforms.uJitter = wobble.jitter;
      s.uniforms.uWarp = wobble.warp; s.uniforms.uStep = wobble.step;
      s.vertexShader = 'uniform vec2 uGrid; uniform float uJitter, uWarp, uStep; varying float vWarp;\n' +
        s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          vWarp = 1.0;
          if (gl_Position.w > 0.0) {
            // snap every corner to a coarse screen grid: this is the wobble
            vec3 q = floor(position * 200.0 + 0.5) + uStep * 7.13;
            vec2 r = fract(sin(vec2(dot(q, vec3(12.99, 78.23, 37.72)), dot(q, vec3(39.35, 11.14, 83.16)))) * 43758.5) - 0.5;
            vec2 p = gl_Position.xy / gl_Position.w * uGrid + r * 2.0 * uJitter;
            gl_Position.xy = floor(p + 0.5) / uGrid * gl_Position.w;
            // textures without perspective correction, like the PS1
            vWarp = mix(1.0, gl_Position.w, uWarp);
          }
          #ifdef USE_MAP
            vMapUv *= vWarp;
          #endif
          #ifdef USE_EMISSIVEMAP
            vEmissiveMapUv *= vWarp;
          #endif`);
      const C = THREE.ShaderChunk;
      s.fragmentShader = 'varying float vWarp;\n' + s.fragmentShader
        .replace('#include <map_fragment>', C.map_fragment.replaceAll('vMapUv', '(vMapUv / vWarp)'))
        .replace('#include <emissivemap_fragment>', C.emissivemap_fragment.replaceAll('vEmissiveMapUv', '(vEmissiveMapUv / vWarp)'));
    };
    mat.customProgramCacheKey = () => 'ps1-wobble';
    mat.needsUpdate = true;
  };
  root.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(patch); });
  return root;
}

// the idle shiver changes 8 times a second, like a choppy old console
export function tickWobble(seconds, fps = 8) { wobble.step.value = Math.floor(seconds * fps) % 64; }
