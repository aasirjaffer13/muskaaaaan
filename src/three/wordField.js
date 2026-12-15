// ---------------------------------------------------------------------------
// wordField.js — assembles every word of the rose (bud, stem, leaves, petals)
// into ONE InstancedBufferGeometry, plus the small climax typography mesh.
//
// Per instance:
//   aPos / aClosed   open (final) and folded (bud) positions
//   aRight / aUp     text frame on the open surface
//   aRight0 / aUp0   text frame on the folded surface (bud)
//   aColor           pre-lit colour (gradient + key light + ambient occlusion)
//   aData            delay · type · atlasIndex · seed
//   aExtra           openDelay · hero flag (climax)
//   aSize            word width / height (4:1 atlas cells)
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import languageData from '../data/languageData.json'
import {
  COUNTS,
  COLORS,
  PETALS,
  CLIMAX_FEATURED,
  CLIMAX_SUPPORT_LANGS,
  CLIMAX_SUPPORT_RING,
  TOTAL_LANGUAGES,
  revealTime,
  sentencesAt,
  languagesAt,
} from '../config.js'
import {
  rng,
  buildBudWords,
  buildStemWords,
  buildLeafWords,
  buildPetalWords,
  petalNormal,
} from './petalCoordinates.js'
import { progress } from '../progress.js'

// --- seeded language order -------------------------------------------------
export function buildLanguageOrder() {
  const rand = rng(9001)
  const order = languageData.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

// --- colour helpers (THREE.Color converts sRGB hex → linear working space) -
const lin = (hex) => {
  const c = new THREE.Color(hex)
  return [c.r, c.g, c.b]
}
const mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (x) => {
  x = clamp01(x)
  return x * x * (3 - 2 * x)
}
const scale3 = (c, s) => [c[0] * s, c[1] * s, c[2] * s]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// key light: high, from the front-left — gives petals their volume
const LIGHT = norm([-0.42, 0.78, 0.46])
// soft fill from the opposite front side so no petal falls into black
const FILL = norm([0.62, 0.18, 0.72])

// hemispheric ambient + key + fill, multiplied by a cavity occlusion term
function lit(n, ao = 1) {
  const amb = 0.7 + 0.14 * n[1]
  const key = 0.5 * Math.max(0, dot(n, LIGHT))
  const fill = 0.24 * Math.max(0, dot(n, FILL))
  return Math.min(amb + key + fill, 1.38) * ao
}

// --- palette (linear) ------------------------------------------------------
const C = {
  budDeep: lin(COLORS.budDeep),
  budPink: lin(COLORS.budPink),
  budHighlight: lin(COLORS.budHighlight),
  crimson: lin(COLORS.petalCrimson),
  ruby: lin(COLORS.petalRuby),
  rose: lin(COLORS.petalRose),
  pink: lin(COLORS.petalPink),
  magenta: lin(COLORS.petalMagenta),
  highlight: lin(COLORS.petalHighlight),
  stemDark: lin(COLORS.stemDark),
  stem: lin(COLORS.stem),
  stemLight: lin(COLORS.stemLight),
  leafDark: lin(COLORS.leafDark),
  leaf: lin(COLORS.leaf),
  leafLight: lin(COLORS.leafLight),
  leafHighlight: lin(COLORS.leafHighlight),
  climax: lin(COLORS.climax),
  climaxSoft: lin(COLORS.climaxSoft),
}

// --- per-word colours ------------------------------------------------------
function petalColor(it, rand) {
  const { p, s, v, frame } = it.meta
  const n = petalNormal(frame, s, v)
  let col = mix(C.crimson, C.ruby, smooth(s / 0.24))
  col = mix(col, C.rose, smooth((s - 0.12) / 0.34))
  col = mix(col, C.pink, smooth((s - 0.46) / 0.4) * 0.94)
  // inner heart richer pink, outer petals lean magenta-rose
  col = mix(col, C.pink, (1 - p) * 0.26)
  col = mix(col, C.magenta, p * 0.14)
  // luminous rims & tips: a crisp glowing contour along the petal edge
  const edgeBand = smooth((Math.abs(v) - 0.6) / 0.4)
  const rim = Math.pow(smooth((s - 0.32) / 0.68), 1.35) * edgeBand
  col = mix(col, C.highlight, rim * 0.82)
  // each petal has its own tone so neighbouring layers read as separate sheets
  const pt = (frame.i * 0.6180339887) % 1
  col = scale3(col, 0.76 + 0.42 * pt)
  // subtle per-word shimmer
  col = scale3(col, 0.95 + rand() * 0.1)
  // cavity occlusion toward the petal base + deeper heart
  const ao = (0.6 + 0.4 * smooth(s)) * (0.8 + 0.2 * smooth(p / 0.4))
  return scale3(col, lit(n, ao))
}

function budColor(it, rand) {
  const { u, normal } = it.meta
  let col = mix(C.budDeep, C.ruby, smooth(u * 1.12))
  col = mix(col, C.budPink, smooth((u - 0.4) / 0.48) * 0.92)
  col = mix(col, C.budHighlight, smooth((u - 0.8) / 0.2) * 0.62)
  col = scale3(col, 0.9 + rand() * 0.2)
  return scale3(col, lit(normal, 0.8 + 0.2 * u))
}

function stemColor(it, rand) {
  const { f, a, normal } = it.meta
  const t = clamp01(0.18 + 0.52 * f + 0.16 * Math.sin(a * 2 + f * 11))
  let col = mix(C.stemDark, C.stem, t)
  col = mix(col, C.stemLight, smooth((f - 0.72) / 0.28) * 0.45)
  col = scale3(col, 0.88 + rand() * 0.22)
  return scale3(col, lit(normal, 0.8 + 0.2 * f))
}

function leafColor(it, rand) {
  const { u, v, normal } = it.meta
  let col = mix(C.leafDark, C.leaf, smooth(u * 1.15))
  col = mix(col, C.leafLight, smooth((u - 0.45) / 0.55) * 0.6)
  col = mix(col, C.leafHighlight, smooth((Math.abs(v) - 0.55) / 0.45) * 0.32)
  col = scale3(col, 0.9 + rand() * 0.2)
  // midrib crease slightly darker
  const rib = 0.82 + 0.18 * Math.abs(v)
  return scale3(col, lit(normal, rib * (0.88 + 0.12 * smooth(u))))
}

const TYPE = { bud: 0, stem: 1, leaf: 2, petal: 3, climax: 4 }

// ===========================================================================
// Main flower — bud + stem + leaves + petals in one instanced geometry
// ===========================================================================
export function buildFlowerGeometry() {
  const order = buildLanguageOrder()
  const rand = rng(4242)

  const groups = [
    { type: TYPE.bud, items: buildBudWords(COUNTS.bud, rng(2024)) },
    { type: TYPE.stem, items: buildStemWords(COUNTS.stem, rng(777)) },
    { type: TYPE.leaf, items: buildLeafWords(COUNTS.leaf / 2, rng(909)) },
    { type: TYPE.petal, items: buildPetalWords(rng(3131)) },
  ]

  const total = groups.reduce((n, g) => n + g.items.length, 0)

  const pos = new Float32Array(total * 3)
  const closed = new Float32Array(total * 3)
  const right = new Float32Array(total * 3)
  const up = new Float32Array(total * 3)
  const right0 = new Float32Array(total * 3)
  const up0 = new Float32Array(total * 3)
  const dir = new Float32Array(total * 3)
  const color = new Float32Array(total * 3)
  const data = new Float32Array(total * 4)
  const size = new Float32Array(total * 2)
  const extra = new Float32Array(total * 2)
  const revealTimes = new Float32Array(total)

  let n = 0
  let langCursor = 0
  for (const g of groups) {
    for (const it of g.items) {
      const i3 = n * 3
      const i4 = n * 4
      const i2 = n * 2

      pos[i3] = it.pos[0]
      pos[i3 + 1] = it.pos[1]
      pos[i3 + 2] = it.pos[2]

      const c = it.closed || it.pos
      closed[i3] = c[0]
      closed[i3 + 1] = c[1]
      closed[i3 + 2] = c[2]

      // text frames on the surface
      const rO = it.right
      const uO = it.up
      const rC = it.right0 || it.right
      const uC = it.up0 || it.up
      right[i3] = rO[0]
      right[i3 + 1] = rO[1]
      right[i3 + 2] = rO[2]
      up[i3] = uO[0]
      up[i3 + 1] = uO[1]
      up[i3 + 2] = uO[2]
      right0[i3] = rC[0]
      right0[i3 + 1] = rC[1]
      right0[i3 + 2] = rC[2]
      up0[i3] = uC[0]
      up0[i3 + 1] = uC[1]
      up0[i3 + 2] = uC[2]

      // dissolve drift: outward from the flower axis, lifting into the dark
      const ang = rand() * Math.PI * 2
      const horiz = 0.35 + rand() * 0.9
      const d = norm([Math.cos(ang) * horiz, 0.22 + rand() * 0.95, Math.sin(ang) * horiz])
      dir[i3] = d[0]
      dir[i3 + 1] = d[1]
      dir[i3 + 2] = d[2]

      // colour
      let col
      if (g.type === TYPE.bud) col = budColor(it, rand)
      else if (g.type === TYPE.stem) col = stemColor(it, rand)
      else if (g.type === TYPE.leaf) col = leafColor(it, rand)
      else col = petalColor(it, rand)
      color[i3] = col[0]
      color[i3 + 1] = col[1]
      color[i3 + 2] = col[2]

      // language: only from the pool unlocked at the moment this word forms
      const tReveal = revealTime(g.type, it.delay)
      revealTimes[n] = tReveal
      const langCount = Math.max(1, languagesAt(Math.round(sentencesAt(tReveal))))
      const langIdx = order[(langCursor + Math.floor(rand() * langCount)) % langCount]
      langCursor++

      data[i4] = it.delay
      data[i4 + 1] = g.type
      data[i4 + 2] = langIdx
      data[i4 + 3] = rand()

      size[i2] = it.size[0]
      size[i2 + 1] = it.size[1]

      extra[i2] = it.openDelay || 0
      extra[i2 + 1] = 0
      n++
    }
  }

  // exact counter data for the DOM overlays
  revealTimes.sort()
  progress.revealTimes = revealTimes

  const geo = new THREE.InstancedBufferGeometry()
  geo.instanceCount = total
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]),
      3
    )
  )
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3))
  geo.setAttribute('aClosed', new THREE.InstancedBufferAttribute(closed, 3))
  geo.setAttribute('aRight', new THREE.InstancedBufferAttribute(right, 3))
  geo.setAttribute('aUp', new THREE.InstancedBufferAttribute(up, 3))
  geo.setAttribute('aRight0', new THREE.InstancedBufferAttribute(right0, 3))
  geo.setAttribute('aUp0', new THREE.InstancedBufferAttribute(up0, 3))
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3))
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3))
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4))
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2))
  geo.setAttribute('aExtra', new THREE.InstancedBufferAttribute(extra, 2))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30)

  return { geometry: geo, total, revealTimes }
}

// ===========================================================================
// Climax typography — 7 featured phrases + 39 supporting phrases
// ===========================================================================
export function buildClimaxGeometry() {
  const langIndex = new Map(languageData.map((l, i) => [l.lang, i]))
  const rand = rng(555)
  const entries = []

  for (const f of CLIMAX_FEATURED) {
    entries.push({
      lang: f.lang,
      x: f.x,
      y: f.y,
      z: f.z,
      w: f.w,
      rot: f.rot,
      delay: f.delay,
      hero: 1,
      color: C.climax,
    })
  }
  const RING = CLIMAX_SUPPORT_RING
  for (const name of CLIMAX_SUPPORT_LANGS) {
    // drifting around the frame edges, behind the featured lines
    let ang = rand() * Math.PI * 2
    const rr = RING.rMin + rand() * (RING.rMax - RING.rMin)
    // keep the top-left HUD corner (stats) and the stem/leaves clear
    for (let tries = 0; tries < 7; tries++) {
      const sx = Math.cos(ang) * rr * 1.06
      const sy = Math.sin(ang) * rr * 0.88
      const hud = sx < -0.16 && sy > 0.08
      const stem = Math.abs(sx) < 0.3 && sy < -0.28
      if (!hud && !stem) break
      ang += (Math.PI * 2) / 7
    }
    entries.push({
      lang: name,
      x: Math.cos(ang) * rr * 1.06,
      y: Math.sin(ang) * rr * 0.88,
      z: -0.5 + rand() * 0.5,
      w: RING.wMin + rand() * (RING.wMax - RING.wMin),
      rot: (rand() - 0.5) * 0.24,
      delay: rand() * 0.98,
      hero: 0,
      color: C.climaxSoft,
    })
  }

  const count = entries.length
  const zero3 = () => new Float32Array(count * 3)
  const pos = zero3()
  const right = zero3()
  const up = zero3()
  const dir = zero3()
  const color = zero3()
  const data = new Float32Array(count * 4)
  const size = new Float32Array(count * 2)
  const extra = new Float32Array(count * 2)

  for (let i = 0; i < count; i++) {
    const e = entries[i]
    const i3 = i * 3
    const i4 = i * 4
    const i2 = i * 2
    pos[i3] = e.x
    pos[i3 + 1] = e.y
    pos[i3 + 2] = e.z
    right[i3] = 1
    up[i3 + 1] = 1
    color[i3] = e.color[0]
    color[i3 + 1] = e.color[1]
    color[i3 + 2] = e.color[2]

    data[i4] = e.delay
    data[i4 + 1] = TYPE.climax
    data[i4 + 2] = langIndex.get(e.lang) ?? 0
    data[i4 + 3] = rand()

    size[i2] = e.w
    size[i2 + 1] = e.w / 4

    extra[i2] = e.rot
    extra[i2 + 1] = e.hero
  }

  const geo = new THREE.InstancedBufferGeometry()
  geo.instanceCount = count
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]),
      3
    )
  )
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3))
  geo.setAttribute('aClosed', new THREE.InstancedBufferAttribute(pos.slice(), 3))
  geo.setAttribute('aRight', new THREE.InstancedBufferAttribute(right, 3))
  geo.setAttribute('aUp', new THREE.InstancedBufferAttribute(up, 3))
  geo.setAttribute('aRight0', new THREE.InstancedBufferAttribute(right, 3))
  geo.setAttribute('aUp0', new THREE.InstancedBufferAttribute(up, 3))
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3))
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3))
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4))
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2))
  geo.setAttribute('aExtra', new THREE.InstancedBufferAttribute(extra, 2))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30)

  // sanity: every featured language must exist in the dataset
  const missing = CLIMAX_FEATURED.filter((f) => !langIndex.has(f.lang)).map((f) => f.lang)
  if (missing.length) console.warn('[climax] missing languages:', missing)

  return { geometry: geo, count, entries, petals: PETALS, totalLanguages: TOTAL_LANGUAGES }
}
