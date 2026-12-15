// ---------------------------------------------------------------------------
// Language_of_Love — master configuration
// Every timing, colour, count and piece of copy lives here so the whole
// 24s reel is deterministic and repeatable.
// ---------------------------------------------------------------------------

export const DURATION = 24 // seconds, master loop length

// --- sprite budget (must sum to TOTAL_SENTENCES) ---------------------------
export const TOTAL_SENTENCES = 22186
export const TOTAL_LANGUAGES = 117

export const COUNTS = {
  bud: 1600, //   pink words that form the closed bud
  stem: 700, //   green words climbing the curved stem
  leaf: 640, //   2 leaves x 320 words
  petal: 19200, // 75 petals x 8 x 32 words
  climax: 46, //  big readable flash words
}
// 1600 + 700 + 640 + 19200 + 46 = 22186

// --- petal system (phyllotaxis / golden angle) -----------------------------
export const PETALS = 75
export const PETAL_COLS = 16
export const PETAL_ROWS = 16
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)) // 137.507…°

export const LEAVES = 2
export const LEAF_COLS = 16
export const LEAF_ROWS = 20

// --- phase timeline --------------------------------------------------------
// Each phase: [start, end] in seconds.
export const TIMING = {
  bud: [0.15, 3.7], //   words spawn from the centre into a bud
  stem: [4.0, 7.6], //   words climb the curved stem
  leaf: [5.6, 8.2], //   the two leaves unfurl
  petalIn: [7.6, 10.4], // petals appear (still closed)
  open: [9.1, 13.9], //  petals open — the bloom
  climax: [11.9, 15.4], // big readable words flash in front
  dissolve: [16.0, 21.6], // flower scatters into particles
  quoteIn: [16.4, 17.8], // final line fades in
  fade: [22.0, 24.0], //  global fade to black
}

export const PHASES = [
  { id: 'bud', label: 'bud', start: 0, end: 4, color: '#ff5f9e' },
  { id: 'stem', label: 'stem', start: 4, end: 8, color: '#3ddc84' },
  { id: 'bloom', label: 'bloom', start: 8, end: 16, color: '#ff2d78' },
  { id: 'quote', label: 'quote', start: 16, end: 24, color: '#9aa0a6' },
]

// glitch spikes sit on the phase transitions
export const GLITCH_SPIKES = [
  { t: 4.0, amp: 0.85, sigma: 0.3 },
  { t: 8.0, amp: 1.0, sigma: 0.34 },
  { t: 13.0, amp: 0.7, sigma: 0.26 },
  { t: 16.0, amp: 1.1, sigma: 0.36 },
  { t: 22.0, amp: 0.6, sigma: 0.4 },
]

// --- palette ---------------------------------------------------------------
export const COLORS = {
  bg: '#000000',
  bud: '#ff8fbe',
  petalInner: '#ff74a6',
  petalOuter: '#b3123f',
  stem: '#2fae6b',
  leaf: '#39c07a',
  climax: '#ffe9f2',
  uiPink: '#ff4d8d',
  uiGreen: '#3ddc84',
}

// --- copy ------------------------------------------------------------------
export const TITLE = 'Language_of_Love - React · Three.js'
export const HOST = 'localhost:5173'

export const CAPTION_LINE_1 = 'pov: i wrote “i love you” 22,000 times…'
export const CAPTION_LINE_2 = 'in 117 languages'

// The final quote — her line.  Change these two strings freely.
export const QUOTE_SMALL = 'in 117 languages, 22,186 times —'
export const QUOTE_LINE = 'i love you, muskan'
// The dedication shown under the quote.
export const DEDICATION = 'for muskan, always'

// --- code panel ------------------------------------------------------------
export const CODE_TYPING_DURATION = 14 // seconds to type languageData.json
export const CODE_VISIBLE_LINES = 10

// --- camera path -----------------------------------------------------------
// Pre-bloom keys …
const preKeys = [
  { t: 0.0, pos: [0.0, 0.55, 5.6], target: [0, 0.15, 0] },
  { t: 4.0, pos: [0.9, 0.3, 5.3], target: [0, 0.1, 0] },
  { t: 7.9, pos: [1.5, -0.55, 5.5], target: [0, -1.15, 0] },
]

// … a slow orbit that zooms in for the bloom / climax …
const orbitKeys = []
for (let i = 1; i <= 8; i++) {
  const p = i / 8 // 0 → 1 across 8s → 16s
  const t = 8 + p * 8
  const ang = 0.55 + p * 2.6
  const rad = 5.4 - Math.sin(p * Math.PI) * 3.1 - p * 0.5
  const y = -0.35 + p * 1.95
  orbitKeys.push({
    t,
    pos: [Math.sin(ang) * rad, y, Math.cos(ang) * rad],
    target: [0, 0.1 + p * 0.2, 0],
  })
}

// … and the pull-back while the flower dissolves.
const postKeys = [
  { t: 20.0, pos: [0.7, 0.85, 5.3], target: [0, 0.0, 0] },
  { t: 24.0, pos: [0.0, 0.6, 6.4], target: [0, 0.0, 0] },
]

export const CAMERA_KEYS = [...preKeys, ...orbitKeys, ...postKeys]
export const CAMERA_FOV = 42

// climax words are laid out on a disc in front of the flower
export const CLIMAX_LANGS = [
  'German', 'Guarani', 'Esperanto', 'Korean', 'Hindi',
  'Spanish', 'French', 'Italian', 'Arabic', 'Urdu',
  'Japanese', 'Chinese (Simplified)', 'Indonesian', 'Swahili', 'Tagalog',
  'Cebuano', 'Turkish', 'Polish', 'Croatian', 'Hungarian',
  'Finnish', 'Swedish', 'Irish', 'Catalan', 'Basque',
  'Malay', 'Maori', 'Hawaiian', 'Afrikaans', 'Latin',
  'Quechua', 'Haitian Creole', 'Amharic', 'Georgian', 'Armenian',
  'Tamil', 'Malayalam', 'Sanskrit', 'Burmese', 'Thai',
  'Vietnamese', 'Russian', 'Greek', 'Dutch', 'Portuguese',
  'Persian',
]
