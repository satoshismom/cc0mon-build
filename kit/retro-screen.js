// The chunky picture: draws small, limits the colours like a PS1, dithers, then scales up with hard pixels.
//   const screen = new RetroScreen(renderer, { height: 240 })
//   every frame:  screen.render(scene, camera)      (instead of renderer.render)
//   on resize:    screen.resize(width, height)
import * as THREE from 'three';
export class RetroScreen {
  constructor(renderer, { height = 240, colors = 32, dither = 1 } = {}) {
    this.renderer = renderer; this.lines = height;
    this.target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, size: { value: new THREE.Vector2() }, colors: { value: colors - 1 }, dither: { value: dither } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec2 size; uniform float colors, dither; varying vec2 vUv;
        float bayer(vec2 p){ ivec2 i = ivec2(mod(p, 4.)); int n = i.x + i.y * 4;
          int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[n]) + .5) / 16. - .5; }
        void main(){ vec3 c = texture2D(map, vUv).rgb;
          c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
          c = floor(c * colors + .5 + bayer(floor(vUv * size)) * dither) / colors;
          gl_FragColor = vec4(c, 1.); }`,
      depthTest: false, depthWrite: false, toneMapped: false });
    this.scene = new THREE.Scene(); this.camera = new THREE.Camera();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material); quad.frustumCulled = false; this.scene.add(quad);
    const s = renderer.getSize(new THREE.Vector2()); this.resize(s.x, s.y);
  }
  resize(width, height) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); this.renderer.setSize(width, height, false);
    const h = Math.min(this.lines, height), w = Math.max(1, Math.round(h * width / height));
    this.target.setSize(w, h); this.material.uniforms.size.value.set(w, h);
  }
  render(scene, camera) {
    this.renderer.setRenderTarget(this.target); this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera);
  }
}
