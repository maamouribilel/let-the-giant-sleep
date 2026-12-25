// Every solid thing in the world wears the same shader: three.js's Lambert lighting, taught four
// more things. The ground (and all that stands on it) lifts with her breath, plants lean with the
// wind, the sun is hidden by far hills as well as near ones, and distance fades into evening air.
import * as THREE from 'three';
import { BED } from '../giant/anatomy.js';
import { CHEST, CHEST_RISE, MOUTH } from '../giant/herBreath.js';
import { GRID } from '../world/land.js';

/** Shared by every material, so one write a frame reaches the whole world. */
export const air = {
  uTime: { value: 0 },
  uFullness: { value: 1 },
  uFlow: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.7, 0.3, 0.5) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uFogColor: { value: new THREE.Color(0.8, 0.7, 0.7) },
  uFogSun: { value: new THREE.Color(1, 0.8, 0.5) },
  uFog: { value: new THREE.Vector2(0.001, 1) },
  uNight: { value: 0 },
  uSunMap: { value: null },
  uSunBlend: { value: 0 },
  /** The shadow of her arm while it is in the air: from the elbow to the fingers, and how dark. */
  uArmFrom: { value: new THREE.Vector2() },
  uArmTo: { value: new THREE.Vector2() },
  uArmDark: { value: 0 },
};

const float = (n) => (Number.isInteger(n) ? `${n}.0` : String(n));

export const AIR_GLSL = /* glsl */ `
uniform float uTime, uFullness, uFlow, uNight, uSunBlend;
uniform vec3 uSunDir, uSunColor, uFogColor, uFogSun;
uniform vec2 uFog;
uniform sampler2D uSunMap;
uniform vec2 uArmFrom, uArmTo;
uniform float uArmDark;
float armShade(vec2 p) {
  vec2 run = uArmTo - uArmFrom, off = p - uArmFrom;
  float t = clamp(dot(off, run) / max(dot(run, run), 1.0), 0.0, 1.0);
  return 1.0 - uArmDark * smoothstep(62.0, 22.0, length(off - run * t));
}
const vec2 GRID_MIN = vec2(${float(GRID.minX)}, ${float(GRID.minZ)});
const vec2 GRID_SIZE = vec2(${float(GRID.cols * GRID.cell)}, ${float(GRID.rows * GRID.cell)});
vec2 gridUv(vec2 p) { return (p - GRID_MIN + ${float(GRID.cell / 2)}) / GRID_SIZE; }
float chestLift(vec2 p) {
  vec2 d = (p - vec2(${float(CHEST.x)}, ${float(CHEST.z)})) / vec2(${float(CHEST.rx)}, ${float(CHEST.rz)});
  return uFullness * ${float(CHEST_RISE)} * exp(-dot(d, d) * 1.4);
}
vec2 windFrom(vec2 p) { return normalize(p - vec2(${float(MOUTH.x)}, ${float(MOUTH.z)}) + 0.001) * uFlow; }
vec3 throughAir(vec3 color, vec3 world) {
  vec3 ray = world - cameraPosition;
  float far = length(ray);
  float low = exp(-max(world.y, 0.0) * 0.014);
  float veil = 1.0 - exp(-far * uFog.x * (0.42 + 0.95 * low));
  float toSun = pow(max(dot(ray / far, uSunDir), 0.0), 5.0);
  return mix(color, mix(uFogColor, uFogSun, toSun), veil * uFog.y);
}
float bedEdge(vec2 p) {
  vec2 q = abs(p) - vec2(${float(BED.halfX - BED.corner)}, ${float(BED.halfZ - BED.corner)});
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${float(BED.corner)};
}
`;

const PROJECT = /* glsl */ `
vec4 worldP = vec4(transformed, 1.0);
vec2 anchor = vec2(0.0);
#ifdef USE_INSTANCING
  worldP = instanceMatrix * worldP;
  anchor = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
#endif
worldP = modelMatrix * worldP;
#ifndef USE_INSTANCING
  anchor = worldP.xz;
#endif
#ifdef SWAY
  float swayHeight = max(position.y, 0.0) * SWAY;
  float flutter = sin(uTime * 2.3 + anchor.x * 0.31 + anchor.y * 0.27) * 0.18 + sin(uTime * 3.9 + anchor.x * 0.7) * 0.08;
  vec2 lean = windFrom(anchor) * (1.0 + flutter) + vec2(flutter, flutter * 0.6) * 0.35;
  worldP.xz += lean * swayHeight * swayHeight * 0.11;
#endif
#ifndef STILL
  worldP.y += chestLift(anchor);
#endif
vec4 mvPosition = viewMatrix * worldP;
gl_Position = projectionMatrix * mvPosition;
`;

/**
 * Dress a material for the world. Options:
 *   still   it already moves with the ground (an actor), so the shader must not lift it again
 *   sway    how far it leans in the wind per metre of height squared
 *   skyborne  it hangs in the open air, out of the shadows of the hills
 *   backlit how much sun shines through it from behind (leaves, cloth, wool)
 *   color   GLSL that may change `diffuseColor` (and `emissiveExtra`), with vWorld in reach
 *   header  GLSL declarations for `color`
 *   shape   GLSL that may move `transformed` before it is placed, with vertexHeader's declarations
 *   vertex  GLSL run once `worldP` is known
 *   uniforms  extra uniforms for them
 */
export function dress(material, options = {}) {
  material.fog = false;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, options.uniforms);
    const defines = `${options.still ? '#define STILL\n' : ''}${options.sway ? `#define SWAY ${float(options.sway)}\n` : ''}`;
    shader.vertexShader = `${defines}varying vec3 vWorld;\n${AIR_GLSL}\n${options.vertexHeader ?? ''}\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${options.shape ?? ''}`)
      .replace('#include <project_vertex>', `${PROJECT}\nvWorld = worldP.xyz;\n${options.vertex ?? ''}`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = worldP;');
    if (material.isMeshDepthMaterial) return;
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
      'getDirectionalLightInfo( directionalLight, directLight );',
      'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= farSun;',
    );
    shader.fragmentShader = `varying vec3 vWorld;\n${AIR_GLSL}\n${options.header ?? ''}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 emissiveExtra = vec3(0.0);\n${options.color ?? ''}`)
      .replace(
        '#include <lights_fragment_begin>',
        `vec4 sunMap = texture2D(uSunMap, gridUv(vWorld.xz));
        ${options.skyborne ? 'float farSun = 1.0; float openSky = 1.0;' : 'float farSun = mix(sunMap.r, sunMap.g, uSunBlend) * armShade(vWorld.xz); float openSky = sunMap.b;'}
        ${lights}`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= mix(0.45, 1.0, openSky);
        vec3 gaze = normalize(vWorld - cameraPosition);
        float through = pow(max(dot(gaze, uSunDir), 0.0), 3.0) * ${float(options.backlit ?? 0)} * farSun;
        emissiveExtra += diffuseColor.rgb * uSunColor * through;`,
      )
      .replace('#include <opaque_fragment>', 'outgoingLight += emissiveExtra;\n#include <opaque_fragment>\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWorld);');
  };
  material.customProgramCacheKey = () => JSON.stringify([options.still, options.skyborne, options.sway, options.backlit, options.color, options.header, options.shape, options.vertex, options.vertexHeader]);
  return material;
}

/** A dressed Lambert material. `look` goes to three.js, `options` to dress(). */
export const cloth = (look, options) => dress(new THREE.MeshLambertMaterial(look), options);

/** The matching material for a caster's shadow, so the shadow leans and lifts with it. */
export const shadowCloth = (options) => dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), options);
