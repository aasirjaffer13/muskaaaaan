// ---------------------------------------------------------------------------
// petalCoordinates.js
// All the geometry maths for the rose: a phyllotaxis (golden-angle) petal
// system, the closed-bud cloud, the curved stem and the two leaves.
// Pure functions — no three.js side effects.
// ---------------------------------------------------------------------------
import {
  GOLDEN_ANGLE,
  PETALS,
  PETAL_COLS,
  PETAL_ROWS,
  LEAVES,
  LEAF_COLS,
  LEAF_ROWS,
} from '../config.js'

export const PETAL_COUNT_PER = PETAL_COLS * PETAL_ROWS // 256
export const LEAF_COUNT_PER = LEAF_COLS * LEAF_ROWS //   320

// deterministic PRNG (mulberry32) so every run builds the same flower
export function rng(seed = 1337) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- petal frames ----------------------------------------------------------
// i: 0 … PETALS-1.  The golden angle spins each petal around the axis,
// `scale` ramps so inner (younger) petals are small and tight, outer ones
// broad and open.
export function petalFrame(i) {
  const t = PETALS > 1 ? i / (PETALS - 1) : 0
  return {
    i,
    theta: i * GOLDEN_ANGLE,
    scale: 0.5 + 0.5 * Math.pow(t, 0.65),
    ring: t,
  }
}

// Point on a petal surface.
//   u ∈ [0,1]  base → tip
//   v ∈ [-1,1] centre → edge
//   open ∈ [0,1] closed bud → fully open bloom
export function petalPoint(frame, u, v, open) {
  const p = frame.ring // 0 = innermost petal, 1 = outermost
  const th = frame.theta

  // --- radius from the flower axis -----------------------------------------
  // closed: every petal wraps the same tight teardrop
  const rClosed = 0.05 + 0.26 * Math.sin(Math.PI * Math.min(u * 0.95, 1)) + 0.04 * u
  const rClosedP = rClosed * (0.6 + 0.4 * p)
  // open: nested rings — inner petals stay short and raised, outer ones
  // reach far out and settle low. This is what gives the rose its layers.
  const baseR = 0.08 + 0.42 * Math.pow(p, 0.85)
  const len = 0.6 + 0.38 * p
  const rOpen = baseR + len * u
  let r = rClosedP + (rOpen - rClosedP) * open

  // --- angular half-width grows toward the tip -----------------------------
  const halfW = (0.13 + 0.2 * u) * (0.75 + 0.35 * p)
  const a = th + v * halfW

  // --- height ---------------------------------------------------------------
  // closed: wraps up into the bud.  open: a raised heart in the middle,
  // arching petals around it, skirt at the rim.
  const yAttach = open * (0.1 + 0.42 * Math.pow(1 - p, 1.6))
  const arch = 0.3 + 0.22 * p
  const yOpen = yAttach + arch * Math.sin(Math.PI * u * 0.75) - 0.42 * Math.pow(u, 2.6)
  const yClosed = -0.02 + 0.66 * p * Math.pow(u, 0.75) - 0.1 * p * u * u
  let y = yClosed + (yOpen - yClosed) * open

  // cupped cross-section: the edges lift (more when open)
  y += (0.05 + 0.13 * open) * v * v * (0.3 + 0.7 * u) * (0.6 + 0.4 * p)

  // gentle ruffle along the edge
  r += 0.022 * Math.sin(v * 5.0 + th * 3.0) * open * u

  return [Math.cos(a) * r, y, Math.sin(a) * r]
}

// Distance across the petal at parameter u (open state) — used to size words.
export function petalWidthAt(frame, u, open = 1) {
  const a = petalPoint(frame, u, -1, open)
  const b = petalPoint(frame, u, 1, open)
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
}

// Arc length of one row segment at parameter u (open state).
export function petalRowLen(frame, u, open = 1) {
  const a = petalPoint(frame, u, 0, open)
  const b = petalPoint(frame, Math.min(1, u + 1 / PETAL_ROWS), 0, open)
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
}

// Build every word slot of every petal: { pos, closed, size, delay }.
export function buildPetalWords() {
  const out = []
  for (let p = 0; p < PETALS; p++) {
    const frame = petalFrame(p)
    for (let row = 0; row < PETAL_ROWS; row++) {
      const u = (row + 0.5) / PETAL_ROWS
      const rowLen = Math.max(petalRowLen(frame, u), 0.004)
      const width = Math.max(petalWidthAt(frame, u), 0.01)
      const colStep = width / PETAL_COLS
      // horizontal overlap gives a dense, feathered petal surface
      const w = Math.max(Math.min(colStep * 2.4, rowLen * 4), 0.008)
      const h = w / 4 // atlas cells are 4:1
      for (let col = 0; col < PETAL_COLS; col++) {
        const v = ((col + 0.5) / PETAL_COLS) * 2 - 1
        const pos = petalPoint(frame, u, v, 1)
        const closed = petalPoint(frame, u, v, 0)
        // stagger: outer petals + petal tips open first
        const delay = 0.55 * frame.ring + 0.3 * u + 0.15 * ((p * 7 + col) % 5) / 5
        out.push({
          pos,
          closed,
          size: [Math.max(w, h * 2), Math.max(h, 0.004)],
          delay: Math.min(delay, 0.999),
        })
      }
    }
  }
  return out
}

// --- closed bud cloud ------------------------------------------------------
// Teardrop of points around the centre; each word spawns from (0,0,0).
export function buildBudWords(count, rand = rng(2024)) {
  const out = []
  for (let i = 0; i < count; i++) {
    const u = rand() // height fraction
    const y = -0.14 + 0.74 * Math.pow(u, 0.8)
    // radius profile: fat in the middle, pinched at top and bottom
    const profile = Math.sin(Math.PI * Math.pow(u, 0.9))
    const r = 0.03 + 0.24 * profile * (0.5 + 0.5 * rand())
    const a = rand() * Math.PI * 2
    const w = 0.1 + 0.04 * rand()
    out.push({
      pos: [Math.cos(a) * r, y, Math.sin(a) * r],
      size: [w, w / 4],
      delay: rand() * 0.95,
    })
  }
  return out
}

// --- stem ------------------------------------------------------------------
// A gentle S-curve climbing from below the frame up to the flower base.
export function stemPoint(f) {
  const y = -2.55 + 2.15 * f
  const x = 0.20 * Math.sin(f * 2.4 + 0.4) * (0.4 + 0.6 * f)
  const z = 0.14 * Math.cos(f * 1.9) * (1 - f * 0.5)
  return [x, y, z]
}

export function buildStemWords(count, rand = rng(777)) {
  const out = []
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1)
    const base = stemPoint(f)
    // braid the words around the curve so it reads as a woven vine
    const a = f * Math.PI * 11 + rand() * 0.6
    const rr = 0.05 * (0.6 + 0.4 * Math.sin(f * Math.PI))
    const w = 0.115 + 0.05 * rand()
    out.push({
      pos: [base[0] + Math.cos(a) * rr, base[1], base[2] + Math.sin(a) * rr],
      size: [w, w / 4],
      delay: f * 0.9 + rand() * 0.08, // grows bottom → top
    })
  }
  return out
}

// --- leaves ----------------------------------------------------------------
export function leafFrame(index) {
  // two opposite leaves at different heights
  const base = index === 0 ? [-0.06, -1.72, 0.02] : [0.1, -1.15, -0.04]
  const yaw = index === 0 ? 2.5 : -0.7
  const pitch = index === 0 ? -0.25 : -0.12
  return { base, yaw, pitch }
}

export function leafPoint(frame, u, v) {
  const L = 0.98
  const halfW = 0.34 * Math.sin(Math.PI * Math.pow(Math.min(u, 0.999), 0.85))
  // local space: +X along the leaf, +Z across it, +Y is "up"
  const lx = u * L
  const lz = v * halfW
  const ly = -0.30 * u * u + 0.10 * Math.abs(v) * u

  // yaw around Y so each leaf points its own way
  const cy = Math.cos(frame.yaw)
  const sy = Math.sin(frame.yaw)
  let x = lx * cy + lz * sy
  let z = -lx * sy + lz * cy
  let y = ly

  // roll around the leaf's length axis so the blade tilts
  const cp = Math.cos(frame.pitch)
  const sp = Math.sin(frame.pitch)
  const y2 = y * cp - z * sp
  const z2 = y * sp + z * cp

  return [frame.base[0] + x, frame.base[1] + y2, frame.base[2] + z2]
}

export function buildLeafWords(countPerLeaf) {
  const out = []
  for (let li = 0; li < LEAVES; li++) {
    const frame = leafFrame(li)
    for (let row = 0; row < LEAF_ROWS; row++) {
      const u = (row + 0.5) / LEAF_ROWS
      const a = leafPoint(frame, u, -1)
      const b = leafPoint(frame, u, 1)
      const colStep = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0.01) / LEAF_COLS
      const segLen = 0.98 / LEAF_ROWS
      const w = Math.max(Math.min(colStep * 1.9, segLen * 4), 0.012)
      const h = w / 4
      for (let col = 0; col < LEAF_COLS; col++) {
        const v = ((col + 0.5) / LEAF_COLS) * 2 - 1
        const p = leafPoint(frame, u, v)
        out.push({
          pos: p,
          size: [Math.max(w, 0.02), Math.max(h, 0.005)],
          delay: 0.75 * u + 0.2 * ((row * 3 + col) % 4) / 4,
        })
      }
    }
  }
  return out.slice(0, countPerLeaf * LEAVES)
}
