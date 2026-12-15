// ---------------------------------------------------------------------------
// Language_of_Love — master configuration
// Every timing, colour, count, camera key and piece of copy lives here so the
// whole 24 s film is deterministic and repeatable.
// ---------------------------------------------------------------------------

export const DURATION = 24 // seconds, master loop length

// --- sprite budget (must sum to TOTAL_SENTENCES) ---------------------------
export const TOTAL_SENTENCES = 22186
export const TOTAL_LANGUAGES = 117

export const COUNTS = {
  bud: 1600, //   wrapped bud cloud before the petals arrive
  stem: 700, //   words wrapped around the stem tube
  leaf: 640, //   2 leaves x 320 words
  petal: 19200, // 75 petals x 16 x 16 words
  climax: 46, //  big readable phrases flashing in front of the rose
}
// 1600 + 700 + 640 + 19200 + 46 = 22186

// --- rose system -----------------------------------------------------------
export const PETALS = 75
export const PETAL_COLS = 8
export const PETAL_ROWS = 32 // 8 x 32 = 256 words per petal
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)) // 137.507…° (phyllotaxis)

export const STEM_COLS = 5
export const STEM_ROWS = 140 // 5 x 140 = 700

export const BUD_COLS = 32
export const BUD_ROWS = 50 // 32 x 50 = 1600

export const LEAVES = 2
export const LEAF_COLS = 4
export const LEAF_ROWS = 55 // 4 x 55 = 220 words per leaf
export const SEPALS = 5 //   green calyx under the bloom
export const SEPAL_COLS = 4
export const SEPAL_ROWS = 10 // 4 x 10 = 40 per sepal
export const LEAF_COUNT = LEAVES * LEAF_COLS * LEAF_ROWS + SEPALS * SEPAL_COLS * SEPAL_ROWS // 440 + 200 = 640

// --- phase timeline --------------------------------------------------------
// Each phase: [start, end] in seconds.
export const TIMING = {
  bud: [0.12, 3.7], //   words gather from the centre into the closed bud
  stem: [4.0, 7.4], //   green words travel down from the bud, wrapping the stem
  leaf: [5.4, 8.0], //   two leaves unfurl outward
  petalIn: [7.5, 10.3], // petals appear (still folded into a bud)
  open: [8.8, 13.6], //  outer petals unfold first, inner petals last
  climax: [11.8, 15.7], // big readable phrases drift in front of the rose
  dissolve: [16.0, 21.4], // rose detaches into floating glowing particles
  quoteTitle: [16.5, 17.9], // "I LOVE YOU MUSKAN"
  quoteSub: [17.6, 18.8], //   "22,186 words. 117 languages. One feeling."
  quoteDed: [18.4, 19.5], //   "made with love, for muskan."
  fade: [21.9, 23.95], // everything fades to black
}

export const PHASES = [
  { id: 'bud', label: 'bud', start: 0, end: 4, color: '#ff6aa2' },
  { id: 'stem', label: 'stem', start: 4, end: 8, color: '#3ddc84' },
  { id: 'bloom', label: 'bloom', start: 8, end: 16, color: '#ff3d7f' },
  { id: 'quote', label: 'quote', start: 16, end: 24, color: '#d7a6b8' },
]

// gentle glitch spikes on the phase transitions (kept subtle & elegant)
export const GLITCH_SPIKES = [
  { t: 4.0, amp: 0.42, sigma: 0.22 },
  { t: 8.0, amp: 0.6, sigma: 0.26 },
  { t: 16.0, amp: 0.55, sigma: 0.28 },
  { t: 22.0, amp: 0.26, sigma: 0.34 },
]

// --- palette ---------------------------------------------------------------
export const COLORS = {
  bg: '#000000',

  // bud
  budDeep: '#a0113b',
  budPink: '#ff96c1',
  budHighlight: '#ffe6ef',

  // petals: crimson crevices → ruby → rose → luminous pink rims
  petalCrimson: '#8c0f30',
  petalRuby: '#d91446',
  petalRose: '#ff4f8b',
  petalPink: '#ffa3c6',
  petalMagenta: '#dd2580',
  petalHighlight: '#ffe8f0',

  // stem & leaves: several greens
  stemDark: '#167a47',
  stem: '#2ecb7b',
  stemLight: '#a8ffcc',
  leafDark: '#147546',
  leaf: '#3ad182',
  leafLight: '#9cf7be',
  leafHighlight: '#dcffe8',

  // climax typography
  climax: '#fff7f9',
  climaxSoft: '#ffd3e2',

  // ui
  uiPink: '#ff4d8d',
  uiGreen: '#3ddc84',
}

// --- copy ------------------------------------------------------------------
export const TITLE = 'Language_of_Love - React · Three.js'
export const HOST = 'localhost:5173'

export const CAPTION_LINE_1 = 'pov: i wrote "i love you" 22,000 times...'
export const CAPTION_LINE_2 = 'in 117 languages.'

// --- the dedication (phase 4) ----------------------------------------------
// Her name and capitalization are intentional — do not change them.
export const QUOTE_LINE_1 = 'I LOVE YOU'
export const QUOTE_LINE_2 = 'MUSKAN'
export const QUOTE_SUB = '22,186 words. 117 languages. One feeling.'
export const DEDICATION = 'made with love, for muskan.'

// --- code panel ------------------------------------------------------------
export const CODE_TYPING_DURATION = 14 // seconds to type languageData.json
export const CODE_VISIBLE_LINES = 10

// --- language schedule -----------------------------------------------------
// Languages are introduced progressively as the rose is built, so the
// "languages" counter reflects the scripts that are actually on screen.
// [sentences, languages]
const LANG_STEPS = [
  [0, 0],
  [240, 10],
  [900, 24],
  [1600, 38],
  [2300, 55],
  [2940, 66],
  [8000, 86],
  [15000, 104],
  [22140, 117],
]

export function languagesAt(sentences) {
  const n = Math.max(0, Math.min(22140, sentences))
  for (let i = 1; i < LANG_STEPS.length; i++) {
    const [n1, c1] = LANG_STEPS[i]
    const [n0, c0] = LANG_STEPS[i - 1]
    if (n <= n1) {
      const f = n1 === n0 ? 1 : (n - n0) / (n1 - n0)
      return Math.max(0, Math.ceil(c0 + (c1 - c0) * f))
    }
  }
  return TOTAL_LANGUAGES
}

// sentence counter formulas (shared by the shader-derived progress and the UI)
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const ramp01 = (t, [a, b]) => clamp01((t - a) / (b - a))

export function sentencesAt(t) {
  return (
    COUNTS.bud * clamp01((ramp01(t, TIMING.bud) - 0.4) / 0.6) +
    COUNTS.stem * clamp01((ramp01(t, TIMING.stem) - 0.7) / 0.3) +
    COUNTS.leaf * clamp01((ramp01(t, TIMING.leaf) - 0.6) / 0.4) +
    COUNTS.petal * clamp01((ramp01(t, TIMING.petalIn) - 0.5) / 0.5)
  )
}

// The moment a word of a given type/delay is counted (≈ 72 % grown with the
// easeOut used by the shader, i.e. clearly visible on screen) — inverse of
// the shader's reveal formulas `clamp((u - span*delay) / width)` at
// p = 0.35. Used both for the counters and to hand each word its language.
const REVEAL_P = 0.35
export function revealTime(type, delay) {
  let t0
  let t1
  let span
  let width
  if (type === 0) {
    ;[t0, t1] = TIMING.bud
    span = 0.6
    width = 0.4
  } else if (type === 1) {
    ;[t0, t1] = TIMING.stem
    span = 0.7
    width = 0.3
  } else if (type === 2) {
    ;[t0, t1] = TIMING.leaf
    span = 0.6
    width = 0.4
  } else {
    ;[t0, t1] = TIMING.petalIn
    span = 0.5
    width = 0.5
  }
  const uFull = span * delay + REVEAL_P * width
  return t0 + Math.min(uFull, 1) * (t1 - t0)
}

// --- camera path -----------------------------------------------------------
// A slow, golden-hour orbit: close on the bud → pull back for stem & leaves →
// rise and orbit the bloom → push in for the 13s climax → drift back while
// the rose dissolves.
const preKeys = [
  { t: 0.0, pos: [0.0, 0.74, 4.25], target: [0, 0.5, 0] },
  { t: 3.6, pos: [0.42, 0.7, 4.35], target: [0, 0.48, 0] },
  { t: 4.3, pos: [0.95, 0.52, 4.95], target: [0, 0.1, 0] },
  { t: 5.6, pos: [1.55, 0.05, 5.5], target: [0, -0.7, 0] },
  { t: 6.7, pos: [1.92, -0.12, 5.55], target: [0, -0.85, 0] },
  { t: 7.6, pos: [2.0, 0.42, 5.0], target: [0, 0.15, 0] },
]

// [t, azimuth (rad), radius, camera y, target y]
// (radius is now the horizontal distance from the flower axis; y is raised so
//  the bloom is seen from ~28–32° above, showing the spiral heart like the
//  reference photograph)
const ORBIT_KEYS = [
  [8.0, 0.45, 4.55, 1.3, 0.2],
  [9.2, 0.85, 3.95, 1.85, 0.32],
  [10.4, 1.3, 3.5, 2.3, 0.4],
  [11.4, 1.72, 3.02, 2.45, 0.44],
  [12.4, 2.08, 2.76, 2.4, 0.43],
  [13.2, 2.38, 2.68, 2.3, 0.42],
  [14.4, 2.78, 2.84, 2.2, 0.4],
  [15.4, 3.08, 3.3, 2.0, 0.34],
  [16.2, 3.32, 3.95, 1.8, 0.26],
]

const orbitKeys = ORBIT_KEYS.map(([t, ang, rad, y, ty]) => ({
  t,
  pos: [Math.sin(ang) * rad, y, Math.cos(ang) * rad],
  target: [0, ty, 0],
}))

// continue the orbit slowly while the flower dissolves & the message arrives
const postKeys = [
  { t: 18.6, pos: [Math.sin(3.78) * 5.1, 1.28, Math.cos(3.78) * 5.1], target: [0, 0.22, 0] },
  { t: 21.2, pos: [Math.sin(4.22) * 5.7, 1.45, Math.cos(4.22) * 5.7], target: [0, 0.3, 0] },
  { t: 24.0, pos: [Math.sin(4.62) * 6.3, 1.35, Math.cos(4.62) * 6.3], target: [0, 0.34, 0] },
]

export const CAMERA_KEYS = [...preKeys, ...orbitKeys, ...postKeys]
export const CAMERA_FOV = 42

// --- climax typography -----------------------------------------------------
// The seven featured phrases are choreographed inside the safe frame at
// 1.95 units in front of the camera (visible half-frame ≈ ±0.40 x ±0.38).
// x, y: position · w: word width · z: depth offset · rot: roll in radians
// (the disc sits 1.95 units in front of the lens at fov 42° → visible half
//  frame ≈ ±0.80 x ±0.75)
export const CLIMAX_FEATURED = [
  // (x, y) in the camera plane at 1.95 units · safe zone below the stats HUD.
  // Delays are tuned so 4 hero phrases are mid-life at t≈13.0s without
  // colliding vertically (word ink height ≈ w / 8.5).
  { lang: 'German', x: 0.05, y: 0.29, w: 0.84, z: 0.0, rot: -0.012, delay: 0.02 },
  { lang: 'Guarani', x: -0.25, y: 0.05, w: 0.6, z: 0.07, rot: 0.016, delay: 0.1 },
  { lang: 'Esperanto', x: 0.18, y: 0.17, w: 0.62, z: -0.06, rot: -0.014, delay: 0.18 },
  { lang: 'Korean', x: 0.18, y: -0.02, w: 0.5, z: 0.08, rot: 0.012, delay: 0.26 },
  { lang: 'Hindi', x: -0.03, y: -0.12, w: 1.0, z: 0.03, rot: 0.0, delay: 0.5 },
  { lang: 'Arabic', x: 0.2, y: -0.31, w: 0.52, z: 0.11, rot: -0.014, delay: 0.66 },
  { lang: 'Urdu', x: -0.04, y: 0.17, w: 0.78, z: 0.0, rot: 0.005, delay: 0.82 },
]

// supporting phrases: ring around the centre, mostly near the frame edges
export const CLIMAX_SUPPORT_RING = { rMin: 0.84, rMax: 1.34, wMin: 0.22, wMax: 0.4 }

// supporting phrases drifting around the edges (39 → total 46 = COUNTS.climax)
export const CLIMAX_SUPPORT_LANGS = [
  'Spanish', 'French', 'Italian', 'Japanese', 'Chinese (Simplified)',
  'Indonesian', 'Swahili', 'Tagalog', 'Cebuano', 'Turkish',
  'Polish', 'Croatian', 'Hungarian', 'Finnish', 'Swedish',
  'Irish', 'Catalan', 'Basque', 'Malay', 'Maori',
  'Hawaiian', 'Afrikaans', 'Latin', 'Quechua', 'Haitian Creole',
  'Amharic', 'Georgian', 'Armenian', 'Tamil', 'Malayalam',
  'Sanskrit', 'Burmese', 'Thai', 'Vietnamese', 'Russian',
  'Greek', 'Dutch', 'Portuguese', 'Persian',
]

// all climax languages (featured first) — kept for docs / sanity checks
export const CLIMAX_LANGS = [
  ...CLIMAX_FEATURED.map((c) => c.lang),
  ...CLIMAX_SUPPORT_LANGS,
]
