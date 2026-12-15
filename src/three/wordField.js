// ---------------------------------------------------------------------------
// wordField.js — assembles every word (bud, stem, leaves, petals, climax)
// into one InstancedBufferGeometry so the whole flower is a single draw call.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import languageData from '../data/languageData.json'
import {
  COUNTS,
  CLIMAX_LANGS,
  COLORS,
} from '../config.js'
import {
  rng,
  buildBudWords,
  buildStemWords,
  buildLeafWords,
  buildPetalWords,
} from './petalCoordinates.js'

// --- language assignment ---------------------------------------------------
// seeded shuffle of 0..116, then round-robin → every language appears
// ~190 times and no region clumps together.
export function buildLanguageOrder() {
  const rand = rng(9001)
  const order = languageData.map((_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

const hexToVec3 = (hex) => {
  const c = new THREE.Color(hex)
  return [c.r, c.g, c.b]
}

const mix3 = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

// --- main flower -----------------------------------------------------------
export function buildFlowerGeometry() {
  const order = buildLanguageOrder()
  const rand = rng(4242)

  const bud = buildBudWords(COUNTS.bud, rng(2024))
  const stem = buildStemWords(COUNTS.stem, rng(777))
  const leaves = buildLeafWords(COUNTS.leaf / 2)
  const petals = buildPetalWords()

  const groups = [
    { type: 0, items: bud },
    { type: 1, items: stem },
    { type: 2, items: leaves },
    { type: 3, items: petals },
  ]

  const total = groups.reduce((n, g) => n + g.items.length, 0)

  const pos = new Float32Array(total * 3)
  const closed = new Float32Array(total * 3)
  const dir = new Float32Array(total * 3)
  const color = new Float32Array(total * 3)
  const data = new Float32Array(total * 4)
  const size = new Float32Array(total * 2)

  const budColor = hexToVec3(COLORS.bud)
  const stemColor = hexToVec3(COLORS.stem)
  const leafColor = hexToVec3(COLORS.leaf)
  const inner = hexToVec3(COLORS.petalInner)
  const outer = hexToVec3(COLORS.petalOuter)

  let n = 0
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

      // dissolve direction: outward from the flower axis + a twist
      const ang = rand() * Math.PI * 2
      const up = 0.25 + rand() * 0.9
      dir[i3] = Math.cos(ang) * (0.5 + rand())
      dir[i3 + 1] = up
      dir[i3 + 2] = Math.sin(ang) * (0.5 + rand())

      // tint
      let col
      if (g.type === 0) col = budColor
      else if (g.type === 1) col = stemColor
      else if (g.type === 2) col = leafColor
      else {
        // pink at the raised heart of the bloom, deep red in the rim and
        // the crevices between petals — plus a little per-word shimmer
        const rr = Math.min(1, Math.hypot(it.pos[0], it.pos[2]) / 1.45)
        const yy = Math.min(1, Math.max(0, (it.pos[1] + 0.1) / 0.8))
        const t = Math.min(
          1,
          Math.max(0, 0.02 + 0.34 * rr + 0.24 * (1 - yy) + (rand() - 0.5) * 0.12)
        )
        col = mix3(inner, outer, t)
      }
      color[i3] = col[0]
      color[i3 + 1] = col[1]
      color[i3 + 2] = col[2]

      data[i4] = it.delay
      data[i4 + 1] = g.type
      data[i4 + 2] = order[n % order.length]
      data[i4 + 3] = rand()

      size[i2] = it.size[0]
      size[i2 + 1] = it.size[1]
      n++
    }
  }

  const geo = new THREE.InstancedBufferGeometry()
  geo.instanceCount = total
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
  ]), 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
  ]), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3))
  geo.setAttribute('aClosed', new THREE.InstancedBufferAttribute(closed, 3))
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3))
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3))
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4))
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30)

  return { geometry: geo, total }
}

// --- climax words ----------------------------------------------------------
// Small separate mesh whose positions are re-centred on the camera every
// frame, so the big readable phrases always flash across the screen.
export function buildClimaxGeometry() {
  const langIndex = new Map(languageData.map((l, i) => [l.lang, i]))
  const indices = CLIMAX_LANGS.map((name) => langIndex.get(name)).filter((v) => v !== undefined)
  const rand = rng(555)
  const count = indices.length

  const pos = new Float32Array(count * 3)
  const closed = new Float32Array(count * 3)
  const dir = new Float32Array(count * 3)
  const color = new Float32Array(count * 3)
  const data = new Float32Array(count * 4)
  const size = new Float32Array(count * 2)
  const climax = hexToVec3(COLORS.climax)

  // scattered across a zone wider than the screen, like the reel's climax
  for (let i = 0; i < count; i++) {
    const i3 = i * 3
    const i4 = i * 4
    const i2 = i * 2
    const cx = (rand() * 2 - 1) * 1.1
    const cy = (rand() * 2 - 1) * 1.35
    const cz = (rand() * 2 - 1) * 0.35

    pos[i3] = cx
    pos[i3 + 1] = cy
    pos[i3 + 2] = cz
    closed[i3] = pos[i3]
    closed[i3 + 1] = pos[i3 + 1]
    closed[i3 + 2] = pos[i3 + 2]

    color[i3] = climax[0]
    color[i3 + 1] = climax[1]
    color[i3 + 2] = climax[2]

    data[i4] = rand() * 0.85 // stagger
    data[i4 + 1] = 4 // type: climax
    data[i4 + 2] = indices[i]
    data[i4 + 3] = rand()

    const w = 0.42 + rand() * 0.42
    size[i2] = w
    size[i2 + 1] = w / 4
  }

  const geo = new THREE.InstancedBufferGeometry()
  geo.instanceCount = count
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
  ]), 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
  ]), 2))
  geo.setIndex([0, 1, 2, 0, 2, 3])
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3))
  geo.setAttribute('aClosed', new THREE.InstancedBufferAttribute(closed, 3))
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3))
  geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3))
  geo.setAttribute('aData', new THREE.InstancedBufferAttribute(data, 4))
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 2))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30)

  return { geometry: geo, count }
}
