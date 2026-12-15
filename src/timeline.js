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
  TOTAL_SENTENCES,
  sentencesAt,
  languagesAt,
} from './config.js'
import { progress } from './progress.js'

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

export function isFrozen() {
  return FROZEN !== null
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

// upper-bound count of reveal times ≤ t (the exact number of flower words
// that are fully formed at time t)
function countRevealed(times, t) {
  let lo = 0
  let hi = times.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (times[mid] <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}

// --- state -----------------------------------------------------------------
export function getState(t) {
  const uBud = ramp(t, TIMING.bud)
  const uStem = ramp(t, TIMING.stem)
  const uLeaf = ramp(t, TIMING.leaf)
  const uPetalIn = ramp(t, TIMING.petalIn)
  const uOpen = smoothstep(ramp(t, TIMING.open))
  const uClimax = ramp(t, TIMING.climax)
  const uDissolve = smoothstep(ramp(t, TIMING.dissolve))
  const uQuote = smoothstep(ramp(t, [16.4, 19.6]))
  const uFade = smoothstep(ramp(t, TIMING.fade))

  // glitch: short elegant spikes on phase transitions + a faint rumble while
  // the rose dissolves (kept subtle — never a gaming glitch).
  let glitch = 0
  for (const sp of GLITCH_SPIKES) {
    const d = (t - sp.t) / sp.sigma
    glitch += sp.amp * Math.exp(-d * d)
  }
  glitch += uDissolve * (1 - uDissolve) * 4 * 0.2
  glitch = clamp(glitch, 0, 1)

  // --- counters (exact, read from the geometry's own reveal schedule) ------
  const times = progress.revealTimes
  const flower =
    times && times.length
      ? countRevealed(times, t)
      : Math.round(sentencesAt(t))
  const climax = COUNTS.climax * clamp((uClimax - 0.02) / 0.16)
  const sentences = Math.min(TOTAL_SENTENCES, Math.round(flower + climax))
  const languages = Math.min(117, languagesAt(flower))

  // --- active phase --------------------------------------------------------
  let phase = PHASES[0]
  for (const p of PHASES) if (t >= p.start) phase = p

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
    rgbShift: 0.0002 + glitch * 0.00085,
    sentences,
    languages,
    total: TOTAL_SENTENCES,
    phase,
    progress: t / DURATION,
  }
}
