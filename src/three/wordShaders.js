// ---------------------------------------------------------------------------
// wordShaders.js
// Custom ShaderMaterial for the 22,186 instanced words.
//
//   • Glyphs lie ON the rose surfaces (petals, bud, stem, leaves) using a
//     per-instance basis that morphs from the folded bud frame to the open
//     petal frame, so petals read as real curved sheets of text.
//   • Climax phrases are billboarded in front of the camera.
//   • Everything is a pure function of the master-timeline uniforms.
//   • Glitch: quantised block displacement + atlas-UV tearing only on phase
//     transitions; gentle RGB channel separation; depth-based fading.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { ATLAS_COLS, ATLAS_ROWS } from './textAtlas.js'

const vertexShader = /* glsl */ `
precision highp float;

attribute vec3 aPos;      // open / final position
attribute vec3 aClosed;   // folded (bud) position
attribute vec3 aRight;    // text frame on the open surface
attribute vec3 aUp;
attribute vec3 aRight0;   // text frame on the folded surface
attribute vec3 aUp0;
attribute vec3 aDir;      // dissolve drift direction
attribute vec3 aColor;    // pre-lit tint (linear)
attribute vec4 aData;     // x: delay · y: type · z: atlasIndex · w: seed
attribute vec2 aSize;     // word width / height
attribute vec2 aExtra;    // x: open delay (petals) · y: hero flag (climax)

uniform float uTime;
uniform float uBud;
uniform float uStem;
uniform float uLeaf;
uniform float uPetalIn;
uniform float uOpen;
uniform float uClimax;
uniform float uDissolve;
uniform float uGlitch;
uniform float uRGB;

varying vec2  vUv;
varying vec3  vColor;
varying float vAlpha;
varying float vSeed;
varying float vDepth;
varying float vDissolve;

float easeOut(float x) {
  x = clamp(x, 0.0, 1.0);
  float f = 1.0 - x;
  return 1.0 - f * f * f;
}
float hash(float n) { return fract(sin(n) * 43758.5453123); }
vec3 hash31(float n) {
  return vec3(hash(n * 1.13 + 3.1), hash(n * 2.71 + 7.7), hash(n * 4.19 + 11.3));
}

void main() {
  float delay = aData.x;
  float type = aData.y;
  float atlas = aData.z;
  float seed = aData.w;

  vec3  pos = aPos;
  float scale = 1.0;
  float alpha = 1.0;
  float billboard = 0.0;
  float roll = 0.0;

  vec3 rightV = aRight;
  vec3 upV = aUp;

  if (type < 0.5) {
    // ---- BUD: words gather from the centre along the bud shell -----------
    float p = easeOut(clamp((uBud - delay * 0.6) / 0.4, 0.0, 1.0));
    pos = mix(vec3(0.0, 0.32, 0.0), aPos, p);
    // the petals take over the bud shell as they appear
    float hand = 1.0 - smoothstep(0.04, 0.42, uPetalIn);
    scale = p * (0.5 + 0.5 * smoothstep(0.0, 1.0, p));
    alpha = p * hand;
    rightV = aRight;
    upV = aUp;
  } else if (type < 1.5) {
    // ---- STEM: grows out of the bud, travelling downward ------------------
    float p = easeOut(clamp((uStem - delay * 0.7) / 0.3, 0.0, 1.0));
    scale = p;
    alpha = p;
    rightV = aRight;
    upV = aUp;
  } else if (type < 2.5) {
    // ---- LEAVES: flow out of the stem into the blade ----------------------
    float p = easeOut(clamp((uLeaf - delay * 0.6) / 0.4, 0.0, 1.0));
    pos = mix(aClosed, aPos, p);
    scale = 0.25 + 0.75 * p;
    alpha = p;
    rightV = aRight;
    upV = aUp;
  } else if (type < 3.5) {
    // ---- PETALS: appear folded, unfold in layers --------------------------
    float appear = easeOut(clamp((uPetalIn - delay * 0.5) / 0.5, 0.0, 1.0));
    float od = aExtra.x;
    // outer petals (od≈0.1) start first & finish around uOpen≈0.6;
    // inner petals (od≈0.6) stay folded until late and finish at uOpen=1
    float oStart = od * 0.45;
    float oSpan = 0.52 + 0.36 * od;
    float o = clamp((uOpen - oStart) / oSpan, 0.0, 1.0);
    o = o * o * (3.0 - 2.0 * o);
    pos = mix(aClosed, aPos, o);
    scale = appear * (0.5 + 0.5 * o);
    alpha = appear;
    // morph the text frame from the folded shell to the open petal
    rightV = normalize(mix(normalize(aRight0), normalize(aRight), o));
    upV = normalize(mix(normalize(aUp0), normalize(aUp), o));
    upV = normalize(upV - rightV * dot(rightV, upV));
  } else {
    // ---- CLIMAX: big phrases drifting in front of the camera --------------
    float l = (uClimax * 1.35 - delay) / 0.5;
    float env = smoothstep(0.0, 0.22, l) * (1.0 - smoothstep(0.68, 1.0, l));
    scale = env * (0.9 + 0.1 * smoothstep(0.0, 0.3, l));
    alpha = env * mix(0.46, 1.0, aExtra.y);
    billboard = 1.0;
    roll = aExtra.x;
  }

  // ---- world position -----------------------------------------------------
  vec3 world = (modelMatrix * vec4(pos, 1.0)).xyz;

  if (type > 3.5) {
    // gentle float for the climax phrases
    world.y += sin(uTime * 0.9 + seed * 30.0) * 0.006;
  }

  // ---- dissolve: detach into floating glowing particles -------------------
  if (uDissolve > 0.0001 && type < 3.5) {
    float d = clamp((uDissolve * 1.55 - delay * 0.35) / 0.6, 0.0, 1.0);
    float e = d * d * (3.0 - 2.0 * d);
    // organic swirl around the flower axis
    float sw = e * (0.35 + seed * 0.7);
    float cs = cos(sw);
    float sn = sin(sw);
    vec2 pr = vec2(world.x * cs - world.z * sn, world.x * sn + world.z * cs);
    // outward drift + upward lift so the glowing particles fill the frame
    float ph = seed * 57.0;
    world.x = pr.x + aDir.x * e * (0.7 + seed * 1.3) + sin(uTime * 0.65 + ph + world.y * 1.7) * 0.09 * e;
    world.z = pr.y + aDir.z * e * (0.7 + seed * 1.3) + cos(uTime * 0.55 + ph * 0.7 + world.x * 1.9) * 0.09 * e;
    world.y += e * (0.1 + 0.42 * seed) + aDir.y * e * (0.16 + 0.32 * seed) + sin(uTime * 0.8 + ph * 1.3) * 0.07 * e;
    // words shrink into tiny shimmering particles
    float twinkle = 0.72 + 0.28 * sin(uTime * 2.1 + ph * 1.9);
    scale *= mix(1.0, 0.48, e) * mix(1.0, twinkle, e);
    alpha *= mix(1.0, 0.88, e) * mix(1.0, twinkle, e * 0.55);
    vDissolve = e;
  } else {
    vDissolve = 0.0;
  }

  // ---- glitch: quantised block displacement (subtle, phase transitions) ---
  if (uGlitch > 0.002) {
    vec3 cell = floor((world + 8.0) * 3.2);
    float h = hash(cell.x * 1.31 + cell.y * 7.13 + cell.z * 13.7 + floor(uTime * 20.0) * 31.1);
    float amt = uGlitch * (0.018 + 0.16 * step(0.8, hash(h * 91.7))) * (1.0 - vDissolve * 0.75);
    world += (hash31(h * 53.0 + 1.0) - 0.5) * amt;
  }

  // ---- final placement ----------------------------------------------------
  vec3 mv;
  if (billboard > 0.5) {
    // view-space billboard with a small roll
    vec4 center = viewMatrix * vec4(world, 1.0);
    float cr = cos(roll);
    float sr = sin(roll);
    vec2 corner = vec2(position.x * aSize.x * scale, position.y * aSize.y * scale);
    corner = vec2(corner.x * cr - corner.y * sr, corner.x * sr + corner.y * cr);
    center.xy += corner;
    mv = center.xyz;
  } else {
    // glyphs lie on the surface: world = base + right·x·w + up·y·h
    vec3 p2 = world
      + rightV * (position.x * aSize.x * scale)
      + upV * (position.y * aSize.y * scale);
    mv = (viewMatrix * vec4(p2, 1.0)).xyz;
  }

  // ---- atlas UV (full-atlas space) ---------------------------------------
  float col = mod(atlas, ${ATLAS_COLS}.0);
  float row = floor(atlas / ${ATLAS_COLS}.0);
  vec2 cellUV = vec2(col / ${ATLAS_COLS}.0, 1.0 - (row + 1.0) / ${ATLAS_ROWS}.0);
  vUv = cellUV + uv * vec2(1.0 / ${ATLAS_COLS}.0, 1.0 / ${ATLAS_ROWS}.0);

  vColor = aColor;
  vAlpha = alpha;
  vSeed = seed;
  vDepth = -mv.z;

  gl_Position = projectionMatrix * vec4(mv, 1.0);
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
varying float vDepth;
varying float vDissolve;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

void main() {
  vec2 uv = vUv;

  // ---- pixel-block distortion during glitches ---------------------------
  // luv is local to this word's cell (0..1).
  if (uGlitch > 0.002) {
    vec2 luv = fract(vUv * vec2(${ATLAS_COLS}.0, ${ATLAS_ROWS}.0));

    // horizontal band tearing: slices of a word jump sideways
    float band = floor(luv.y * 14.0) + floor(uTime * 20.0) * 7.0;
    float h = hash(band + vSeed * 31.0);
    if (h < uGlitch * 0.45) {
      uv.x += (h - 0.5) * 0.02 * uGlitch;
    }

    // whole blocks drop out or jump
    vec2 blk = floor(luv * vec2(16.0, 8.0));
    float b = hash(blk.x * 1.7 + blk.y * 13.0 + floor(uTime * 20.0) * 3.1 + vSeed * 17.0);
    if (b < uGlitch * 0.07) discard;
    if (b > 1.0 - uGlitch * 0.22) {
      uv += (vec2(hash(b * 7.0), hash(b * 11.0)) - 0.5) * vec2(0.014, 0.003) * uGlitch;
    }
  }

  // ---- readable on both sides: mirror the glyph inside its cell on back faces
  if (!gl_FrontFacing) {
    float acol = floor(uv.x * ${ATLAS_COLS}.0);
    float alx = fract(uv.x * ${ATLAS_COLS}.0);
    uv.x = (acol + (1.0 - alx)) / ${ATLAS_COLS}.0;
    // keep glitch slices aligned with the un-mirrored cell
    vec2 luv = fract(uv * vec2(${ATLAS_COLS}.0, ${ATLAS_ROWS}.0));
    if (uGlitch > 0.002) {
      float band = floor(luv.y * 14.0) + floor(uTime * 20.0) * 7.0;
      float h2 = hash(band + vSeed * 31.0);
      if (h2 < uGlitch * 0.45) uv.x -= 2.0 * (h2 - 0.5) * 0.02 * uGlitch;
    }
  }

  // ---- RGB channel separation (subtle, slightly stronger on glitches) ----
  float shift = uRGB * (0.35 + 0.65 * uGlitch);
  float cr = texture2D(uAtlas, uv + vec2(shift, 0.0)).a;
  float cg = texture2D(uAtlas, uv).a;
  float cb = texture2D(uAtlas, uv - vec2(shift, 0.0)).a;

  // sharp coverage keeps the rose crisp and saturated (no dusty alpha haze)
  float cov = cg;
  vec3 fringe = vec3(cr, cg, cb) / max(cov, 0.001);
  vec3 tint = vColor * mix(vec3(1.0), fringe, 0.9);
  // detached particles warm up & brighten as they glow
  tint = mix(tint, tint * vec3(1.32, 1.16, 1.24) + 0.07, vDissolve);
  float a = smoothstep(0.15, 0.58, cov) * vAlpha;

  // ---- depth-based fading -------------------------------------------------
  a *= mix(1.0, 0.55, smoothstep(4.6, 8.0, vDepth));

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
      uCutout: { value: 0.24 },
      uBoost: { value: 0.25 },
    },
    transparent: true,
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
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
  u.uCutout.value = 0.24 * (1 - s.uDissolve * 0.38)
  // luminous petals & glowing particles catch the bloom
  u.uBoost.value = 0.18 + s.uOpen * 0.16 + s.uDissolve * 0.2
}
