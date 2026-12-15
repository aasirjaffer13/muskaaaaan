// ---------------------------------------------------------------------------
// wordShaders.js
// Custom ShaderMaterial for the 22,186 instanced words.
//   • per-instance atlas lookup, tint, billboard-with-slight-tilt
//   • phase-driven reveal / bloom-open / dissolve (all fed by the timeline)
//   • glitch: block displacement in the vertex stage + UV tearing and
//     RGB channel shift in the fragment stage
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { ATLAS_COLS, ATLAS_ROWS, CELL_W, CELL_H } from './textAtlas.js'

const vertexShader = /* glsl */ `
precision highp float;

attribute vec3  aPos;      // open / final position
attribute vec3  aClosed;   // position while the flower is still a bud
attribute vec3  aDir;      // dissolve direction
attribute vec3  aColor;    // tint
attribute vec4  aData;     // x delay · y type · z atlasIndex · w seed
attribute vec2  aSize;     // plane width / height

uniform float uTime;
uniform float uBud;
uniform float uStem;
uniform float uLeaf;
uniform float uPetalIn;
uniform float uOpen;
uniform float uClimax;
uniform float uDissolve;
uniform float uGlitch;

varying vec2  vUv;
varying vec3  vColor;
varying float vAlpha;
varying float vSeed;

float easeOut(float x) { return 1.0 - pow(1.0 - x, 3.0); }
float hash(float n)    { return fract(sin(n) * 43758.5453123); }
vec2  rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
}

void main() {
  float type   = aData.y;
  float delay  = aData.x;
  float seed   = aData.w;
  float atlas  = aData.z;

  vec3  pos   = aPos;
  float scale = 1.0;
  float alpha = 1.0;

  if (type < 0.5) {
    // ---- bud: words fly out from the exact centre ------------------------
    float p = easeOut(clamp((uBud - delay * 0.6) / 0.4, 0.0, 1.0));
    pos = mix(vec3(0.0), aPos, p);
    // once the petals open they take over the heart of the rose
    float handover = 1.0 - smoothstep(0.45, 0.98, uOpen);
    scale = p * (0.55 + 0.45 * handover);
    alpha = handover;
  } else if (type < 1.5) {
    // ---- stem: climbs bottom → top ---------------------------------------
    scale = easeOut(clamp((uStem - delay * 0.7) / 0.3, 0.0, 1.0));
  } else if (type < 2.5) {
    // ---- leaves unfurl ----------------------------------------------------
    scale = easeOut(clamp((uLeaf - delay * 0.6) / 0.4, 0.0, 1.0));
  } else if (type < 3.5) {
    // ---- petals: appear closed, then open out ----------------------------
    float appear = easeOut(clamp((uPetalIn - delay * 0.5) / 0.5, 0.0, 1.0));
    pos = mix(aClosed, aPos, uOpen);
    scale = appear * (0.35 + 0.65 * appear);
    alpha = appear;
  } else {
    // ---- climax: big readable words flashing in front ---------------------
    float local = clamp((uClimax - delay * 0.75) / 0.25, 0.0, 1.0);
    float env = smoothstep(0.0, 0.3, local) * (1.0 - smoothstep(0.6, 1.0, local));
    scale = env;
    alpha = env;
  }

  // ---- dissolve: scatter into particles ---------------------------------
  if (uDissolve > 0.001 && type < 3.5) {
    float d = clamp((uDissolve - delay * 0.45) / 0.55, 0.0, 1.0);
    float e = easeOut(d);
    pos += aDir * e * (1.6 + seed * 2.4);
    pos.y += e * e * (0.6 + seed);
    alpha *= 1.0 - smoothstep(0.15, 1.0, d);
    scale *= 1.0 - 0.55 * e;
  }

  // ---- to world space (so the climax disc can ride with the camera) ------
  vec3 world = (modelMatrix * vec4(pos, 1.0)).xyz;

  // ---- glitch: block displacement in world space ------------------------
  if (uGlitch > 0.002) {
    vec3 cell = floor((world + 6.0) * 7.0);
    float h = hash(cell.x + cell.y * 7.31 + cell.z * 13.7 + floor(uTime * 22.0) * 31.1);
    float amt = uGlitch * (0.06 + 0.42 * step(0.72, hash(h * 91.7)));
    world += (vec3(hash(h * 3.1), hash(h * 5.7), hash(h * 9.3)) - 0.5) * amt;
  }

  // ---- billboard in view space with a small personal tilt ----------------
  vec3 vp = (viewMatrix * vec4(world, 1.0)).xyz;
  float roll = (seed - 0.5) * 0.9 + sin(seed * 40.0) * 0.12;
  vec2 corner = rot2(position.xy * aSize * scale, roll);
  // slight lean out of the screen plane so words feel laid on the surface
  corner.x += position.y * aSize.y * scale * (seed - 0.5) * 1.6;
  corner.y += position.x * aSize.x * scale * (hash(seed * 17.0) - 0.5) * 0.5;
  vp.xy += corner;

  // ---- atlas UV ----------------------------------------------------------
  float col = mod(atlas, ${ATLAS_COLS}.0);
  float row = floor(atlas / ${ATLAS_COLS}.0);
  vec2 cellUV = vec2(col / ${ATLAS_COLS}.0, 1.0 - (row + 1.0) / ${ATLAS_ROWS}.0);
  vUv = cellUV + uv * vec2(1.0 / ${ATLAS_COLS}.0, 1.0 / ${ATLAS_ROWS}.0);

  vColor = aColor;
  vAlpha = alpha;
  vSeed = seed;

  gl_Position = projectionMatrix * vec4(vp, 1.0);
}
`

const fragmentShader = /* glsl */ `
precision highp float;

uniform sampler2D uAtlas;
uniform float uTime;
uniform float uGlitch;
uniform float uRGB;      // rgb shift amount
uniform float uCutout;   // alpha test threshold
uniform float uBoost;    // extra emissive so the bloom catches the words

varying vec2  vUv;
varying vec3  vColor;
varying float vAlpha;
varying float vSeed;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

void main() {
  vec2 uv = vUv;

  // ---- pixel-block distortion during glitches ---------------------------
  // vUv is in atlas space; luv is local to this word's cell (0..1).
  if (uGlitch > 0.002) {
    vec2 luv = fract(vUv * vec2(${ATLAS_COLS}.0, ${ATLAS_ROWS}.0));

    // horizontal band tearing: slices of the word jump sideways
    float band = floor(luv.y * 18.0) + floor(uTime * 22.0) * 7.0;
    float h = hash(band + vSeed * 31.0);
    if (h < uGlitch * 0.55) {
      uv.x += (h - 0.5) * 0.028 * uGlitch;
    }

    // whole pixel blocks drop out or jump
    vec2 blk = floor(luv * vec2(20.0, 9.0));
    float b = hash(blk.x * 1.7 + blk.y * 13.0 + floor(uTime * 20.0) * 3.1 + vSeed * 17.0);
    if (b < uGlitch * 0.1) discard;
    if (b > 1.0 - uGlitch * 0.3) {
      uv += (vec2(hash(b * 7.0), hash(b * 11.0)) - 0.5) * vec2(0.02, 0.004) * uGlitch;
    }
  }

  // ---- RGB channel shift -------------------------------------------------
  float shift = uRGB * (0.35 + 0.65 * uGlitch);
  float cr = texture2D(uAtlas, uv + vec2(shift, 0.0)).a;
  float cg = texture2D(uAtlas, uv).a;
  float cb = texture2D(uAtlas, uv - vec2(shift, 0.0)).a;

  vec3 tint = vColor * vec3(cr, cg, cb);
  float a = max(cr, max(cg, cb)) * vAlpha;

  if (a < uCutout) discard;

  gl_FragColor = vec4(tint * (1.0 + uBoost), a);
}
`

export function createWordMaterial(atlasTexture) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uAtlas: { value: atlasTexture },
      uTime: { value: 0 },
      uBud: { value: 0 },
      uStem: { value: 0 },
      uLeaf: { value: 0 },
      uPetalIn: { value: 0 },
      uOpen: { value: 0 },
      uClimax: { value: 0 },
      uDissolve: { value: 0 },
      uGlitch: { value: 0 },
      uRGB: { value: 0.012 },
      uCutout: { value: 0.28 },
      uBoost: { value: 0.35 },
    },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.FrontSide,
  })
}

// push the timeline state into the material uniforms
export function updateWordMaterial(mat, s) {
  const u = mat.uniforms
  u.uTime.value = s.t
  u.uBud.value = s.uBud
  u.uStem.value = s.uStem
  u.uLeaf.value = s.uLeaf
  u.uPetalIn.value = s.uPetalIn
  u.uOpen.value = s.uOpen
  u.uClimax.value = s.uClimax
  u.uDissolve.value = s.uDissolve
  u.uGlitch.value = s.glitch
  u.uRGB.value = s.rgbShift
  u.uCutout.value = 0.28 * (1 - s.uDissolve * 0.92)
  u.uBoost.value = 0.16 + s.uOpen * 0.14
}
