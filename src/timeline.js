// ---------------------------------------------------------------------------
// Master timeline.  One clock drives the WebGL scene AND every DOM overlay,
// so the reel is perfectly repeatable:  t = (now - start) % DURATION
// ---------------------------------------------------------------------------
import {
  DURATION,
  TIMING,
  GLITCH_SPIKES,
  PHASES,
  COUNTS,
  TOTAL_LANGUAGES,
} from './config.js'

let startMs = performance.now()

// optional debug/still helper:  ?t=13.2  freezes the reel on that second
const frozenParam = new URLSearchParams(window.location.search).get('t')
const FROZEN =
  frozenParam !== null && frozenParam !== '' && Number.isFinite(Number(frozenParam))
    ? ((Number(frozenParam) % DURATION) + DURATION) % DURATION
    : null

export function resetClock() {
  startMs = performance.now()
}

export function getTime() {
  if (FROZEN !== null) return FROZEN
  return ((performance.now() - startMs) / 1000) % DURATION
}

// --- tiny math helpers -----------------------------------------------------
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const lerp = (a, b, x) => a + (b - a) * x
export const smoothstep = (x) => x * x * (3 - 2 * x)
export const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3)
export const ramp = (t, [a, b]) => clamp((t - a) / (b - a))

// --- pub/sub (one shared rAF loop for all DOM overlays) --------------------
const subscribers = new Set()
let rafId = 0

function loop() {
  const t = getTime()
  const s = getState(t)
  for (const fn of subscribers) fn(t, s)
  rafId = requestAnimationFrame(loop)
}

export function subscribe(fn) {
  subscribers.add(fn)
  if (!rafId) rafId = requestAnimationFrame(loop)
  return () => {
    subscribers.delete(fn)
    if (!subscribers.size && rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }
}

// --- state -----------------------------------------------------------------
// How much of each group is fully revealed.  The reveal formula in the
// vertex shader is  p = clamp((u - delay * span) / width)  with delay
// uniform on [0,1], so the visible fraction is clamp((u - width) / span).
function revealed(u, span, width) {
  return clamp((u - width) / span)
}

export function getState(t) {
  const uBud = ramp(t, TIMING.bud)
  const uStem = ramp(t, TIMING.stem)
  const uLeaf = ramp(t, TIMING.leaf)
  const uPetalIn = ramp(t, TIMING.petalIn)
  const uOpen = smoothstep(ramp(t, TIMING.open))
  const uClimax = ramp(t, TIMING.climax)
  const uDissolve = smoothstep(ramp(t, TIMING.dissolve))
  const uQuote = smoothstep(ramp(t, TIMING.quoteIn))
  const uFade = smoothstep(ramp(t, TIMING.fade))

  // glitch: spikes on every phase transition + a base rumble while dissolving
  let glitch = 0
  for (const s of GLITCH_SPIKES) {
    const d = (t - s.t) / s.sigma
    glitch += s.amp * Math.exp(-d * d)
  }
  glitch += uDissolve * (1 - uDissolve) * 4 * 0.55 // peaks mid-dissolve
  glitch = clamp(glitch, 0, 1)

  // --- counters ------------------------------------------------------------
  const n =
    COUNTS.bud * revealed(uBud, 0.6, 0.4) +
    COUNTS.stem * revealed(uStem, 0.3, 0.7) +
    COUNTS.leaf * revealed(uLeaf, 0.4, 0.6) +
    COUNTS.petal * revealed(uPetalIn, 0.5, 0.5) +
    COUNTS.climax * clamp((uClimax - 0.05) / 0.3)
  const sentences = Math.min(
    COUNTS.bud + COUNTS.stem + COUNTS.leaf + COUNTS.petal + COUNTS.climax,
    Math.round(n)
  )

  const langProgress = Math.pow(clamp((t - 0.4) / 6.0), 0.75)
  const languages = Math.min(TOTAL_LANGUAGES, Math.floor(TOTAL_LANGUAGES * langProgress))

  // --- active phase --------------------------------------------------------
  let phase = PHASES[0]
  for (const p of PHASES) if (t >= p.start) phase = p

  const total = COUNTS.bud + COUNTS.stem + COUNTS.leaf + COUNTS.petal + COUNTS.climax

  return {
    t,
    uBud,
    uStem,
    uLeaf,
    uPetalIn,
    uOpen,
    uClimax,
    uDissolve,
    uQuote,
    uFade,
    glitch,
    rgbShift: 0.0009 + glitch * 0.0026,
    sentences,
    languages,
    total,
    phase,
    progress: t / DURATION,
  }
}
