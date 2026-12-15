// ---------------------------------------------------------------------------
// petalCoordinates.js
// All the geometry maths for the rose, pure functions — no three.js here.
//
//   • petalFrame / petalPoint  — 75 golden-angle petals. Each petal has a
//     curved centreline (vertical cup → arching → reflexed tip) and an
//     obovate outline; closed state wraps the bud, open state is the bloom.
//   • budPoint / buildBudWords — the closed rosebud shell, wrapped in rows.
//   • stemPoint / buildStemWords — the curved stem as a tube of text.
//   • leafFrame / leafPoint    — two pointed, folded leaves.
//
// Every word carries a small local basis (right / up) so the glyphs lie ON
// the petal, bud, stem and leaf surfaces instead of floating as billboards.
// ---------------------------------------------------------------------------
import {
  GOLDEN_ANGLE,
  PETALS,
  PETAL_COLS,
  PETAL_ROWS,
  LEAVES,
  LEAF_COLS,
  LEAF_ROWS,
  SEPALS,
  SEPAL_COLS,
  SEPAL_ROWS,
  STEM_COLS,
  STEM_ROWS,
  BUD_COLS,
  BUD_ROWS,
} from '../config.js'

export const PETAL_COUNT_PER = PETAL_COLS * PETAL_ROWS // 256
export const LEAF_COUNT_PER = LEAF_COLS * LEAF_ROWS // 320
const BUD_H = 0.95

// --- deterministic PRNG (mulberry32) ---------------------------------------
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

// --- tiny vector helpers ---------------------------------------------------
const DEG = Math.PI / 180
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
const lerp = (a, b, x) => a + (b - a) * x
const smooth = (x) => {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

// Orthonormal text frame on a parametric surface.
//   pointFn(s, v) → [x,y,z]      `ref` → direction the readable side faces
// Returns [right, up] with  right × up = normal (front face → ref).
function surfaceBasis(pointFn, s, v, ref) {
  const eps = 0.012
  const p0 = pointFn(s, v)
  const pu = pointFn(Math.min(1, s + eps), v)
  const pv = pointFn(s, v + eps)
  const up = norm(sub(pu, p0))
  let right = norm(sub(pv, p0))
  let n = cross(right, up)
  if (dot(n, ref) < 0) {
    right = [-right[0], -right[1], -right[2]]
    n = [-n[0], -n[1], -n[2]]
  }
  return [right, up]
}

// Surface normal (same convention as surfaceBasis)
function surfaceNormal(pointFn, s, v, ref) {
  const eps = 0.012
  const p0 = pointFn(s, v)
  const pu = pointFn(Math.min(1, s + eps), v)
  const pv = pointFn(s, v + eps)
  const up = norm(sub(pu, p0))
  const right = norm(sub(pv, p0))
  let n = norm(cross(right, up))
  if (dot(n, ref) < 0) n = [-n[0], -n[1], -n[2]]
  return n
}

// ===========================================================================
// 1. PETALS — golden-angle phyllotaxis rose
// ===========================================================================

// Petal outline: narrow claw at the base, broad rounded blade, soft tip.
export function petalOutline(s) {
  const x = clamp(s, 0.0001, 0.9999)
  return Math.max(0.055, Math.pow(Math.sin(Math.PI * Math.pow(x, 0.8)), 0.62))
}

// Build a petal centreline in the (radial, height) plane.
// The elevation angle bends smoothly from beta0 (at the base) to beta1 (tip).
const LINE_STEPS = 16
function buildCenterline(r0, y0, L, beta0, beta1) {
  const subSteps = 8
  const n = LINE_STEPS
  const pts = [{ r: r0, y: y0, ang: beta0 }]
  let r = r0
  let y = y0
  const ds = 1 / (n * subSteps)
  for (let j = 1; j <= n * subSteps; j++) {
    const sMid = (j - 0.5) / (n * subSteps)
    const a = beta0 + (beta1 - beta0) * Math.pow(sMid, 1.25)
    r += Math.cos(a) * L * ds
    y += Math.sin(a) * L * ds
    if (j % subSteps === 0) {
      const s = j / (n * subSteps)
      pts.push({ r, y, ang: beta0 + (beta1 - beta0) * Math.pow(s, 1.25) })
    }
  }
  return pts
}

function sampleLine(pts, s) {
  const f = clamp(s, 0, 1) * (pts.length - 1)
  const i = Math.min(pts.length - 2, Math.floor(f))
  const t = f - i
  const a = pts[i]
  const b = pts[i + 1]
  return {
    r: a.r + (b.r - a.r) * t,
    y: a.y + (b.y - a.y) * t,
    ang: a.ang + (b.ang - a.ang) * t,
  }
}

// Golden-angle petal i (0 = innermost, PETALS-1 = outermost)
export function petalFrame(i) {
  const p = PETALS > 1 ? i / (PETALS - 1) : 0
  const theta = i * GOLDEN_ANGLE
  // where the petal is attached on the receptacle
  const r0 = 0.03 + 0.12 * Math.pow(p, 1.2)
  const y0 = 0.1 + 0.16 * Math.pow(1 - p, 1.4)
  // petal length grows from the heart to the outer bowl
  const L = 0.58 + 0.26 * p
  // Every petal rises out of the receptacle, then opens: the innermost tips
  // curl INWARD over the heart (closing the spiral), the middle petals form
  // the dome, and the outer petals stay cupped upward as the bowl wall.
  const beta0 = lerp(68, 63, Math.pow(p, 0.9)) * DEG
  const beta1 = lerp(122, 26, smooth(Math.pow(p, 0.85))) * DEG
  // half breadth of the petal
  const W = 0.26 + 0.34 * p
  const cup = 0.62 // cross-section cupping
  const ruf = 0.05 // ruffle along the edge
  const openLine = buildCenterline(r0, y0, L, beta0, beta1)
  return { i, p, theta, r0, y0, L, W, cup, ruf, openLine }
}

// Point on the OPEN petal.  s: base → tip,  v: centre → edge (-1..1)
function openPetalPoint(frame, s, v) {
  const c = sampleLine(frame.openLine, s)
  const e = v * frame.W * petalOutline(s)
  const rr = Math.max(c.r, 0.12)
  const da = e / rr
  const lift =
    frame.cup * e * e * (0.35 + 0.65 * s) +
    frame.ruf * s * s * Math.pow(Math.abs(v), 1.5) * Math.sin(v * 3.4 + frame.i * 1.71)
  const nr = -Math.sin(c.ang)
  const ny = Math.cos(c.ang)
  const rad = Math.max(0.012, c.r + nr * lift)
  const y = c.y + ny * lift
  const a = frame.theta + da
  return [Math.cos(a) * rad, y, Math.sin(a) * rad]
}

// Point on the FOLDED petal — wrapped tightly around the bud shell.
function closedPetalPoint(frame, s, v) {
  const u = 0.035 + 0.93 * s
  const shell = 0.8 + 0.22 * frame.p
  const r0 = Math.max(budProfile(u) * shell, 0.02)
  const y = 0.04 + BUD_H * u
  const halfAng = (0.22 + 0.1 * frame.p) * petalOutline(s) + 0.025
  const lift = 0.05 * v * v * (0.4 + 0.6 * s)
  const rad = Math.max(0.012, r0 - lift)
  const a = frame.theta + v * halfAng + 0.3 * s
  return [Math.cos(a) * rad, y, Math.sin(a) * rad]
}

// Public helper (used in docs): interpolated petal point.
export function petalPoint(frame, u, v, open) {
  const a = openPetalPoint(frame, u, v)
  if (open >= 1) return a
  const b = closedPetalPoint(frame, u, v)
  return [lerp(b[0], a[0], open), lerp(b[1], a[1], open), lerp(b[2], a[2], open)]
}

export function petalNormal(frame, s, v) {
  const p = openPetalPoint(frame, s, v)
  return surfaceNormal((ss, vv) => openPetalPoint(frame, ss, vv), s, v, [
    p[0],
    p[1] - 0.05,
    p[2],
  ])
}

// Build every word slot on every petal.
// Returns { pos, closed, size, delay, openDelay, right, up, right0, up0, meta }
export function buildPetalWords(rand = rng(3131)) {
  const out = []
  for (let pi = 0; pi < PETALS; pi++) {
    const frame = petalFrame(pi)
    for (let row = 0; row < PETAL_ROWS; row++) {
      const s = (row + 0.5) / PETAL_ROWS
      // local spacing at the petal centre → keeps glyphs tangent to the curve
      const arcStep = (2 * frame.W * petalOutline(s)) / PETAL_COLS
      const pA = openPetalPoint(frame, s, 0)
      const pB = openPetalPoint(frame, Math.min(1, s + 1.02 / PETAL_ROWS), 0)
      const rowStep = Math.hypot(pB[0] - pA[0], pB[1] - pA[1], pB[2] - pA[2])
      // dense overlapping rows: the glyphs cover the petal like woven text
      // dense overlapping rows all the way to the tip (rowStep*8 keeps the
      // tips from thinning into wire-like rings; arcStep*4.2 lets the edge
      // feather softly over the petal silhouette)
      const w = Math.max(
        Math.min(Math.max(arcStep * 2.0, rowStep * 8.0), arcStep * 4.2),
        0.02
      )
      const h = w / 4
      for (let col = 0; col < PETAL_COLS; col++) {
        const v = ((col + 0.5) / PETAL_COLS) * 2 - 1
        const pos = openPetalPoint(frame, s, v)
        const closed = closedPetalPoint(frame, s, v)
        const [right, up] = surfaceBasis(
          (ss, vv) => openPetalPoint(frame, ss, vv),
          s,
          v,
          [pos[0], pos[1] - 0.05, pos[2]]
        )
        const [right0, up0] = surfaceBasis(
          (ss, vv) => closedPetalPoint(frame, ss, vv),
          s,
          v,
          [closed[0], 0, closed[2]]
        )
        // reveal: outer petals first (they replace the bud shell), tips later
        const delay = clamp(0.45 * (1 - frame.p) + 0.25 * s + 0.3 * rand(), 0, 0.98)
        // unfold: outer petals open first, inner petals unfurl last
        const openDelay = clamp((1 - frame.p) * 0.58 + 0.08 * rand(), 0, 0.95)
        out.push({
          pos,
          closed,
          size: [w, h],
          delay,
          openDelay,
          right,
          up,
          right0,
          up0,
          meta: { kind: 'petal', p: frame.p, s, v, frame },
        })
      }
    }
  }
  return out
}

// ===========================================================================
// 2. BUD — the closed rosebud shell (1600 words wrapped in rows)
// ===========================================================================

// Radius profile of the closed bud: narrow base, fat belly, rounded tip.
export function budProfile(u) {
  const x = clamp(u, 0, 1)
  return 0.4 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.08 + 0.9 * x))), 0.78)
}

function budPoint(u, a) {
  const r = Math.max(budProfile(u) * 1.035, 0.01)
  return [Math.cos(a) * r, 0.04 + BUD_H * u, Math.sin(a) * r]
}

export function buildBudWords(count, rand = rng(2024)) {
  const out = []
  const rowStep = BUD_H / BUD_ROWS
  for (let row = 0; row < BUD_ROWS; row++) {
    const u = (row + 0.5) / BUD_ROWS
    const y = 0.04 + BUD_H * u
    const prof = Math.max(budProfile(u) * 1.036, 0.012)
    const profB = Math.max(budProfile(Math.min(1, u + 0.5 / BUD_ROWS)) * 1.036, 0.012)
    const slope = (profB - prof) / rowStep // dr/dy along the bud profile
    const arcStep = (2 * Math.PI * prof) / BUD_COLS
    const w = Math.max(
      Math.min(Math.max(arcStep * 2.7, rowStep * 9.0), arcStep * 3.0),
      0.028
    )
    const h = w / 4
    for (let col = 0; col < BUD_COLS; col++) {
      // wrap rows with a gentle spiral seam
      const a = (col / BUD_COLS) * Math.PI * 2 + row * 0.23 + u * 1.4
      const rad = prof * (1 + 0.016 * Math.sin(col * 2.1 + row * 0.7))
      const pos = [Math.cos(a) * rad, y, Math.sin(a) * rad]
      // profile tangent (slope, 1) → outward surface normal (1, -slope)
      const normal = norm([Math.cos(a), -slope, Math.sin(a)])
      const up = norm([Math.cos(a) * slope, 1, Math.sin(a) * slope])
      const right = norm(cross(up, normal))
      const delay = clamp(0.35 * u + 0.72 * Math.pow(rand(), 0.9), 0, 0.96)
      out.push({
        pos,
        size: [w, h],
        right,
        up,
        delay,
        meta: { kind: 'bud', u, a, normal },
      })
    }
  }
  return out.slice(0, count)
}

// ===========================================================================
// 3. STEM — a curved tube wrapped in green text (grows from bud downward)
// ===========================================================================

export function stemPoint(f) {
  const y = -2.55 + 2.57 * f
  const x = 0.16 * Math.sin(f * 2.6 + 0.3) * (0.35 + 0.65 * f) - 0.02
  const z = 0.1 * Math.cos(f * 2.0 + 0.2) * (1 - 0.4 * f)
  return [x, y, z]
}

export function stemRadius(f) {
  return 0.066 - 0.014 * f + 0.004 * Math.sin(f * 22)
}

function stemFrame(f) {
  const c = stemPoint(f)
  const eps = 0.012
  const a = stemPoint(Math.max(0, f - eps))
  const b = stemPoint(Math.min(1, f + eps))
  const T = norm(sub(b, a)) // tangent toward the top (bud)
  const r1 = norm(cross(T, [0.3, 0, 1]))
  const r2 = norm(cross(T, r1))
  return { c, T, r1, r2, radius: stemRadius(f) }
}

export function buildStemWords(count, rand = rng(777)) {
  const out = []
  for (let row = 0; row < STEM_ROWS; row++) {
    const f = (row + 0.5) / STEM_ROWS
    const fr = stemFrame(f)
    const frN = stemFrame(Math.min(1, f + 0.5 / STEM_ROWS))
    const rowStep = Math.max(0.008, Math.hypot(...sub(frN.c, fr.c)))
    const arcStep = (2 * Math.PI * fr.radius) / STEM_COLS
    const w = Math.max(
      Math.min(Math.max(arcStep * 2.3, rowStep * 9.0), arcStep * 3.0),
      0.03
    )
    const h = w / 4
    for (let col = 0; col < STEM_COLS; col++) {
      // helical wrap around the stem
      const a = (col / STEM_COLS) * Math.PI * 2 + f * 6.2 + 0.4
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const normal = norm([
        fr.r1[0] * ca + fr.r2[0] * sa,
        fr.r1[1] * ca + fr.r2[1] * sa,
        fr.r1[2] * ca + fr.r2[2] * sa,
      ])
      const pos = [
        fr.c[0] + normal[0] * fr.radius,
        fr.c[1] + normal[1] * fr.radius,
        fr.c[2] + normal[2] * fr.radius,
      ]
      const up = fr.T
      const right = norm(cross(up, normal))
      // grows top → bottom (out of the bud, travelling downward)
      const delay = clamp((1 - f) * 0.84 + rand() * 0.06, 0, 0.98)
      out.push({
        pos,
        size: [w, h],
        right,
        up,
        delay,
        meta: { kind: 'stem', f, a, normal },
      })
    }
  }
  return out.slice(0, count)
}

// ===========================================================================
// 4. LEAVES — two pointed leaves with a folded blade
// ===========================================================================

export function leafOutline(u) {
  const x = clamp(u, 0.0001, 0.9999)
  return Math.pow(Math.sin(Math.PI * Math.pow(x, 0.78)), 1.05)
}

export function leafFrame(index) {
  // attach points along the stem; blades point to opposite front quadrants
  const f = index === 0 ? 0.34 : 0.55
  const base = stemPoint(f)
  const yaw = index === 0 ? 0.66 : Math.PI - 0.6 // XZ-plane angle of the blade
  return {
    index,
    base,
    yaw,
    L: index === 0 ? 1.22 : 1.02,
    W: index === 0 ? 0.36 : 0.29,
    lift: index === 0 ? 0.2 : 0.16,
    droop: index === 0 ? 0.42 : 0.36,
    roll: index === 0 ? 0.14 : -0.12,
  }
}

export function leafPoint(frame, u, v) {
  const uu = clamp(u, 0, 1)
  const width = frame.W * leafOutline(uu)
  const lx = uu * frame.L
  const e = v * width
  const sinU = Math.sin(Math.PI * Math.min(1, uu * 1.03))
  const arch = frame.lift * sinU - frame.droop * uu * uu
  // folded blade: edges lift, a soft midrib crease, a little roll
  const fold = 0.26 * (v * v) * Math.pow(Math.max(sinU, 0), 0.8) * frame.W
  const rollY = frame.roll * e * Math.sin(Math.PI * Math.pow(uu, 0.6))
  // sideways sweep so the tip bends gracefully
  const sweep = 0.12 * uu * uu * frame.W
  const D = [Math.cos(frame.yaw), 0, Math.sin(frame.yaw)] // along the blade
  const A = [-Math.sin(frame.yaw), 0, Math.cos(frame.yaw)] // across
  return [
    frame.base[0] + D[0] * lx + A[0] * (e + sweep),
    frame.base[1] + 0.03 + arch + fold + rollY,
    frame.base[2] + D[2] * lx + A[2] * (e + sweep),
  ]
}

// words of a leaf start tucked against the stem and flow out into the blade
function closedLeafPoint(frame, u, v) {
  const b = frame.base
  const D = [Math.cos(frame.yaw), 0, Math.sin(frame.yaw)]
  const A = [-Math.sin(frame.yaw), 0, Math.cos(frame.yaw)]
  const off = 0.04 * u + 0.015 * v
  return [b[0] + D[0] * off + A[0] * 0.01 * v, b[1] - 0.01 + 0.03 * u, b[2] + D[2] * off]
}

// 4b. SEPALS — five small green points forming the calyx under the bloom
export function sepalFrame(index) {
  const ang = (index / SEPALS) * Math.PI * 2 + 0.42
  const r = 0.055
  return {
    index,
    base: [Math.cos(ang) * r, 0.02 + (index % 2) * 0.015, Math.sin(ang) * r],
    yaw: ang,
    L: 0.42 + ((index * 3) % 5) * 0.022,
    W: 0.105,
    lift: 0.1,
    droop: 0.4,
    roll: index % 2 ? 0.12 : -0.1,
  }
}

function pushBlade(out, frame, kind, tag, cols, rows, rand, cap, delayFn) {
  for (let row = 0; row < rows; row++) {
    const u = (row + 0.5) / rows
    const arcStep = (2 * frame.W * leafOutline(u)) / cols
    const a0 = leafPoint(frame, u, 0)
    const a1 = leafPoint(frame, Math.min(1, u + 1.02 / rows), 0)
    const rowStep = Math.hypot(a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2])
    const w = Math.max(
      Math.min(Math.max(arcStep * 1.9, rowStep * 9.2), arcStep * cap),
      0.016
    )
    const h = w / 4
    for (let col = 0; col < cols; col++) {
      const v = ((col + 0.5) / cols) * 2 - 1
      const pos = leafPoint(frame, u, v)
      const closed = closedLeafPoint(frame, u, v)
      const [right, up] = surfaceBasis(
        (ss, vv) => leafPoint(frame, ss, vv),
        u,
        v,
        [0, 1, 0]
      )
      const n = surfaceNormal((ss, vv) => leafPoint(frame, ss, vv), u, v, [0, 1, 0])
      const delay = delayFn(u, rand)
      out.push({
        pos,
        closed,
        size: [w, h],
        right,
        up,
        delay,
        meta: { kind, u, v, leaf: frame.index, normal: n },
      })
    }
  }
}

export function buildLeafWords(_countPerLeaf, rand = rng(909)) {
  const out = []
  // two leaves: words flow from the stem outward into the blade
  for (let li = 0; li < LEAVES; li++) {
    pushBlade(
      out,
      leafFrame(li),
      'leaf',
      li,
      LEAF_COLS,
      LEAF_ROWS,
      rand,
      3.0,
      (u, r) => clamp(0.78 * u + 0.14 * r(), 0, 0.98)
    )
  }
  // five sepals: grow from the receptacle just before the buds open
  for (let si = 0; si < SEPALS; si++) {
    pushBlade(
      out,
      sepalFrame(si),
      'sepal',
      si,
      SEPAL_COLS,
      SEPAL_ROWS,
      rand,
      4.0,
      (u, r) => clamp(0.4 + 0.36 * u + 0.12 * r(), 0, 0.98)
    )
  }
  return out
}

export { smooth, mix3 }
