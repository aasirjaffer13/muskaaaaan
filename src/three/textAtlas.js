// ---------------------------------------------------------------------------
// textAtlas.js — packs all 117 phrases into one canvas texture so a single
// instanced draw call can show every word.
// ---------------------------------------------------------------------------
import * as THREE from 'three'

export const ATLAS_COLS = 12
export const ATLAS_ROWS = 10 // 120 cells ≥ 117 phrases
export const CELL_W = 512
export const CELL_H = 128 // 4:1 cells

const FONT_STACK =
  '"Times New Roman", Georgia, "Noto Serif", "Nirmala UI", "Malgun Gothic", "Noto Serif CJK KR", serif'

export function createTextAtlas(texts) {
  const canvas = document.createElement('canvas')
  canvas.width = ATLAS_COLS * CELL_W
  canvas.height = ATLAS_ROWS * CELL_H
  const ctx = canvas.getContext('2d')

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const padX = 26
  const padY = 18

  for (let i = 0; i < texts.length && i < ATLAS_COLS * ATLAS_ROWS; i++) {
    const col = i % ATLAS_COLS
    const row = (i / ATLAS_COLS) | 0
    const cx = col * CELL_W + CELL_W / 2
    const cy = row * CELL_H + CELL_H / 2

    // fit the phrase into the cell — start large, shrink until it fits
    let size = 96
    ctx.font = `500 ${size}px ${FONT_STACK}`
    let w = ctx.measureText(texts[i]).width
    const maxW = CELL_W - padX * 2
    if (w > maxW) {
      size = Math.max(26, Math.floor((size * maxW) / w))
      ctx.font = `500 ${size}px ${FONT_STACK}`
      w = ctx.measureText(texts[i]).width
    }
    // very short phrases: cap the glyph height so they don't tower
    const maxH = CELL_H - padY * 2
    if (size > maxH) {
      size = maxH
      ctx.font = `500 ${size}px ${FONT_STACK}`
    }
    ctx.fillText(texts[i], cx, cy + size * 0.04)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 8
  tex.needsUpdate = true
  tex.userData.maxAnisotropy = 8
  return tex
}
