// The lens: the world is drawn in high range, bright things bleed a little light, and the result is
// developed like film (soft shoulder, warm lights, a gentle vignette).
import * as THREE from 'three';

const FULLSCREEN = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LEVELS = 5;

export function createLens(renderer) {
  const options = { type: THREE.HalfFloatType, colorSpace: THREE.NoColorSpace };
  const film = new THREE.WebGLRenderTarget(4, 4, { ...options, samples: 4 });
  const halos = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }));

  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const camera = new THREE.Camera();
  const pass = (fragmentShader, uniforms, blending = THREE.NoBlending) => {
    const material = new THREE.ShaderMaterial({ vertexShader: FULLSCREEN, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending });
    const mesh = new THREE.Mesh(triangle, material);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { scene, uniforms };
  };

  const shrink = pass(
    `uniform sampler2D uImage; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
    vec3 tap(vec2 o) {
      vec3 c = min(texture2D(uImage, vUv + o * uTexel).rgb, vec3(14.0));
      if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.95, 2.4, l); }
      return c;
    }
    void main() {
      vec3 c = tap(vec2(0.0)) * 0.25;
      c += (tap(vec2(-1.0, -1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0, 1.0))) * 0.125;
      c += (tap(vec2(-2.0, 0.0)) + tap(vec2(2.0, 0.0)) + tap(vec2(0.0, -2.0)) + tap(vec2(0.0, 2.0))) * 0.0625;
      gl_FragColor = vec4(c, 1.0);
    }`,
    { uImage: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
  );
  const spread = pass(
    `uniform sampler2D uImage; uniform vec2 uTexel; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(uImage, vUv).rgb * 4.0;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(uImage, vUv + vec2(float(x), float(y)) * uTexel * 1.3).rgb;
      gl_FragColor = vec4(c / 13.0 * 0.8, 1.0);
    }`,
    { uImage: { value: null }, uTexel: { value: new THREE.Vector2() } },
    THREE.AdditiveBlending,
  );
  const develop = pass(
    `uniform sampler2D uFilm, uHalo; uniform float uExposure, uHalation, uFade; uniform vec2 uSize; varying vec2 vUv;
    vec3 shoulder(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() {
      vec3 c = texture2D(uFilm, vUv).rgb + texture2D(uHalo, vUv).rgb * uHalation;
      c *= uExposure;
      vec2 q = (vUv - 0.5) * vec2(uSize.x / uSize.y, 1.0) / 1.25;
      c *= 1.0 - 0.42 * pow(dot(q, q), 1.25);
      c = shoulder(c);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.14);
      c = mix(c, c * vec3(1.035, 1.0, 0.955), l);
      c = pow(max(c, 0.0), vec3(1.0 / 2.2));
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 200.0;
      gl_FragColor = vec4(c * uFade, 1.0);
    }`,
    { uFilm: { value: film.texture }, uHalo: { value: halos[0].texture }, uExposure: { value: 0.86 }, uHalation: { value: 0.34 }, uFade: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) } },
  );

  const draw = (step, target, clear = true) => {
    renderer.setRenderTarget(target);
    renderer.autoClear = clear;
    renderer.render(step.scene, camera);
  };

  return {
    exposure: develop.uniforms.uExposure,
    fade: develop.uniforms.uFade,
    resize(width, height) {
      film.setSize(width, height);
      halos.forEach((halo, i) => halo.setSize(Math.max(2, width >> (i + 1)), Math.max(2, height >> (i + 1))));
      develop.uniforms.uSize.value.set(width, height);
    },
    render(scene, eye) {
      renderer.setRenderTarget(film);
      renderer.autoClear = true;
      renderer.render(scene, eye);
      let source = film;
      halos.forEach((halo, i) => {
        shrink.uniforms.uImage.value = source.texture;
        shrink.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
        shrink.uniforms.uFirst.value = i === 0 ? 1 : 0;
        draw(shrink, halo);
        source = halo;
      });
      for (let i = LEVELS - 1; i > 0; i -= 1) {
        spread.uniforms.uImage.value = halos[i].texture;
        spread.uniforms.uTexel.value.set(1 / halos[i].width, 1 / halos[i].height);
        draw(spread, halos[i - 1], false);
      }
      draw(develop, null);
      renderer.autoClear = true;
    },
  };
}
