// ---------------------------------------------------------------------------
// textAtlas.js — packs all 117 phrases into one canvas texture so a single
// instanced draw call can show every word.
//
//   • 12 x 10 cells (120 ≥ 117 phrases), 512 x 128 px per cell (4:1).
//   • Script-aware font stacks: Latin uses an elegant serif (Cormorant /
//     Playfair / Georgia), while Arabic, Urdu, Devanagari, Bengali, CJK,
//     Hangul, Thai, Georgian … get native system fonts so no glyph is tofu.
//   • RTL strings are drawn with `ctx.direction = 'rtl'` so Arabic/Urdu/Persian
//     shape and order correctly.
//   • `redraw()` lets the scene re-render the atlas once webfonts arrive.
// ---------------------------------------------------------------------------
import * as THREE from 'three'

export const ATLAS_COLS = 12
export const ATLAS_ROWS = 10 // 120 cells ≥ 117 phrases
export const CELL_W = 512
export const CELL_H = 128 // 4:1 cells

const PAD_X = 26
const PAD_Y = 18

const SERIF_LATIN =
  '"Cormorant Garamond", "Playfair Display", Georgia, "Times New Roman", "Noto Serif", serif'

// per-script stacks — native fonts on Windows/macOS first, Noto as fallback
const SCRIPT_FONTS = {
  latin: SERIF_LATIN,
  arabic:
    '"Noto Naskh Arabic", "Geeza Pro", "Nirmala UI", "Segoe UI", Tahoma, "Arial", serif',
  devanagari:
    '"Noto Serif Devanagari", "Nirmala UI", Mangal, "Kohinoor Devanagari", "ITF Devanagari", serif',
  bengali: '"Noto Serif Bengali", "Nirmala UI", Vrinda, "Shonar Bangla", "Bangla MN", serif',
  gurmukhi: '"Noto Serif Gurmukhi", "Nirmala UI", Raavi, "Gurmukhi MN", serif',
  gujarati: '"Noto Serif Gujarati", "Nirmala UI", Shruti, "Gujarati MT", serif',
  tamil: '"Noto Serif Tamil", "Nirmala UI", Latha, "Tamil MN", serif',
  telugu: '"Noto Serif Telugu", "Nirmala UI", Gautami, "Telugu MN", serif',
  kannada: '"Noto Serif Kannada", "Nirmala UI", Tunga, "Kannada MN", serif',
  malayalam: '"Noto Serif Malayalam", "Nirmala UI", Kartika, "Malayalam MN", serif',
  sinhala: '"Noto Serif Sinhala", "Nirmala UI", "Iskoola Pota", "Sinhala MN", serif',
  oriya: '"Noto Serif Oriya", "Nirmala UI", Kalinga, "Oriya MN", serif',
  thai: '"Noto Serif Thai", "Leelawadee UI", Tahoma, "Thonburi", serif',
  lao: '"Noto Serif Lao", "Leelawadee UI", "DokChampa", "Lao MN", serif',
  khmer: '"Noto Serif Khmer", "Khmer UI", "Leelawadee UI", "Khmer MN", serif',
  myanmar: '"Noto Serif Myanmar", "Myanmar Text", Padauk, "Myanmar MN", serif',
  tibetan: '"Noto Serif Tibetan", "Microsoft Himalaya", Kailasa, "Tibetan Machine Uni", serif',
  georgian: '"Noto Serif Georgian", Sylfaen, "Segoe UI", "Georgian MN", serif',
  armenian: '"Noto Serif Armenian", Sylfaen, Mshtakan, "Armenian MN", serif',
  hebrew: '"Noto Serif Hebrew", "Times New Roman", "Arial Hebrew", "Segoe UI", serif',
  hangul:
    '"Noto Serif KR", "Malgun Gothic", "Apple SD Gothic Neo", "Nanum Myeongjo", "Batang", serif',
  sc: '"Noto Serif SC", "Songti SC", SimSun, "NSimSun", "Yu Mincho", "MS Mincho", serif',
  jp: '"Noto Serif JP", "Yu Mincho", "MS Mincho", "Hiragino Mincho ProN", "MS PMincho", serif',
  ethiopic: '"Noto Serif Ethiopic", Nyala, Kefa, "Abyssinica SIL", serif',
}

const RTL_RE = /[\u0590-\u08FF\u200F\u202B]/

export function scriptOf(text) {
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text)) return 'arabic'
  if (/[\u0590-\u05FF]/.test(text)) return 'hebrew'
  if (/[\u0900-\u097F]/.test(text)) return 'devanagari'
  if (/[\u0980-\u09FF]/.test(text)) return 'bengali'
  if (/[\u0A00-\u0A7F]/.test(text)) return 'gurmukhi'
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gujarati'
  if (/[\u0B80-\u0BFF]/.test(text)) return 'tamil'
  if (/[\u0C00-\u0C7F]/.test(text)) return 'telugu'
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kannada'
  if (/[\u0D00-\u0D7F]/.test(text)) return 'malayalam'
  if (/[\u0D80-\u0DFF]/.test(text)) return 'sinhala'
  if (/[\u0B00-\u0B7F]/.test(text)) return 'oriya'
  if (/[\u0E00-\u0E7F]/.test(text)) return 'thai'
  if (/[\u0E80-\u0EFF]/.test(text)) return 'lao'
  if (/[\u1780-\u17FF]/.test(text)) return 'khmer'
  if (/[\u1000-\u109F]/.test(text)) return 'myanmar'
  if (/[\u0F00-\u0FFF]/.test(text)) return 'tibetan'
  if (/[\u10A0-\u10FF]/.test(text)) return 'georgian'
  if (/[\u0530-\u058F]/.test(text)) return 'armenian'
  if (/[\u1200-\u137F]/.test(text)) return 'ethiopic'
  if (/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/.test(text)) return 'hangul'
  // Han characters (with possible kana): Japanese kana → jp stack
  if (/[\u3040-\u30FF]/.test(text)) return 'jp'
  if (/[\u4E00-\u9FFF]/.test(text)) return 'sc'
  return 'latin'
}

export function fontForText(text) {
  return SCRIPT_FONTS[scriptOf(text)] || SERIF_LATIN
}

export function isRTL(text) {
  return RTL_RE.test(text)
}

export function fitText(ctx, text) {
  let size = 96
  const stack = fontForText(text)
  const maxW = CELL_W - PAD_X * 2
  const maxH = CELL_H - PAD_Y * 2
  let w = 0
  let asc = 0
  let desc = 0
  for (let tries = 0; tries < 14; tries++) {
    ctx.font = `600 ${size}px ${stack}`
    const m = ctx.measureText(text)
    w = m.width
    asc = m.actualBoundingBoxAscent || size * 0.72
    desc = m.actualBoundingBoxDescent || size * 0.22
    const fitW = w > maxW ? maxW / w : 1
    const fitH = asc + desc > maxH ? maxH / (asc + desc) : 1
    const s = Math.min(fitW, fitH)
    if (s >= 0.995) break
    size = Math.max(18, Math.floor(size * s * 0.985))
  }
  return { size, stack, w, asc, desc }
}

export function createTextAtlas(texts) {
  const canvas = document.createElement('canvas')
  canvas.width = ATLAS_COLS * CELL_W
  canvas.height = ATLAS_ROWS * CELL_H
  const ctx = canvas.getContext('2d')

  const stats = []

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    stats.length = 0

    for (let i = 0; i < texts.length && i < ATLAS_COLS * ATLAS_ROWS; i++) {
      const text = texts[i]
      if (!text || !text.trim()) {
        stats.push({ i, text, size: 0, rendered: false })
        continue
      }
      const col = i % ATLAS_COLS
      const row = (i / ATLAS_COLS) | 0
      const cx = col * CELL_W + CELL_W / 2
      const cy = row * CELL_H + CELL_H / 2

      const fit = fitText(ctx, text)
      const prevDir = ctx.direction
      ctx.direction = isRTL(text) ? 'rtl' : 'ltr'
      // centre the glyph bounding box vertically on the cell centre
      ctx.fillText(text, cx, Math.round(cy + (fit.asc - fit.desc) / 2))
      ctx.direction = prevDir

      stats.push({
        i,
        text,
        size: fit.size,
        width: Math.round(fit.w),
        script: scriptOf(text),
        rendered: fit.w > 0,
      })
    }
  }

  draw()

  const tex = new THREE.CanvasTexture(canvas)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.anisotropy = 8
  tex.colorSpace = THREE.NoColorSpace
  tex.needsUpdate = true
  tex.userData.stats = stats
  tex.userData.canvas = canvas
  // re-render the atlas (e.g. once the display webfont has loaded)
  tex.userData.redraw = () => {
    draw()
    tex.needsUpdate = true
  }
  return tex
}
