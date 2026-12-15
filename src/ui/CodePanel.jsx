import { useEffect, useMemo, useRef } from 'react'
import { subscribe } from '../timeline.js'
import languageData from '../data/languageData.json'
import { CODE_TYPING_DURATION, CODE_VISIBLE_LINES } from '../config.js'

// --- file contents ---------------------------------------------------------
function buildJsonLines() {
  const out = ['[']
  for (const e of languageData) {
    out.push(`{ "lang": "${e.lang}", "text": "${e.text}" },`)
  }
  out[out.length - 1] = out[out.length - 1].replace(/,$/, '')
  out.push(']')
  out.push('')
  out.push('// 117 languages → 22,186 words')
  return out
}

const PETAL_LINES = [
  '// petalCoordinates.js — phyllotaxis rose builder',
  "import { GOLDEN_ANGLE, PETALS, PETAL_COLS, PETAL_ROWS } from './config.js'",
  '',
  '// each petal is spun by the golden angle (137.507°)',
  'export function petalFrame(i) {',
  '  const t = i / (PETALS - 1)',
  '  return {',
  '    theta: i * GOLDEN_ANGLE,',
  '    scale: 0.5 + 0.5 * Math.pow(t, 0.65),',
  '  }',
  '}',
  '',
  '// u: base → tip   v: centre → edge   open: bud → bloom',
  'export function petalPoint(frame, u, v, open) {',
  '  const rClosed = 0.05 + 0.26 * Math.sin(Math.PI * u * 0.95)',
  '  const rOpen   = 0.14 + 1.32 * u * frame.scale',
  '  const r = lerp(rClosed, rOpen, open)',
  '  const a = frame.theta + v * (0.30 + 0.62 * u)',
  '  return [Math.cos(a) * r, height(u, open), Math.sin(a) * r]',
  '}',
  '',
  '// 75 petals × 8 × 32 words = 19,200 sprites on the bloom',
  'export const WORDS_ON_PETALS = PETALS * PETAL_COLS * PETAL_ROWS',
]

const SHADER_LINES = [
  '// wordShaders.js — glitch + rgb shift for all 22,186 words',
  'const fragmentShader = /* glsl */ `',
  '  uniform sampler2D uAtlas;',
  '  uniform float uGlitch;',
  '  uniform float uRGB;',
  '',
  '  void main() {',
  '    vec2 uv = vUv;',
  '',
  '    // pixel-block tearing during phase transitions',
  '    float band = floor(uv.y * 26.0) + floor(uTime * 24.0) * 7.0;',
  '    float h = hash(band + vSeed * 31.0);',
  '    if (h < uGlitch * 0.55) uv.x += (h - 0.5) * 0.35 * uGlitch;',
  '',
  '    // rgb channel split',
  '    float shift = uRGB * uGlitch;',
  '    float cr = texture2D(uAtlas, uv + vec2(shift, 0.0)).a;',
  '    float cg = texture2D(uAtlas, uv).a;',
  '    float cb = texture2D(uAtlas, uv - vec2(shift, 0.0)).a;',
  '',
  '    gl_FragColor = vec4(vColor * vec3(cr, cg, cb), max(cr, cg, cb));',
  '  }',
  '`',
]

const TABS = [
  { id: 'json', label: 'languageData.json', lang: 'JSON', lines: null },
  { id: 'petal', label: 'petalCoordinates.js', lang: 'JS', lines: PETAL_LINES },
  { id: 'shader', label: 'wordShaders.js', lang: 'GLSL', lines: SHADER_LINES },
]

// --- syntax highlighting ---------------------------------------------------
const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function highlight(line, lang) {
  const esc = escapeHtml(line)
  if (lang === 'JSON') {
    return esc.replace(/("(?:[^"\\]|\\.)*")/g, '<span class="tok-str">$1</span>')
  }
  if (/^\s*\/\//.test(line)) return `<span class="tok-com">${esc}</span>`
  return esc
    .replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '<span class="tok-str">$1</span>')
    .replace(
      /\b(const|let|var|function|return|export|import|from|for|if|else|uniform|attribute|varying|void|float|vec2|vec3|vec4|texture2D|precision|highp)\b/g,
      '<span class="tok-kw">$1</span>'
    )
    .replace(/(\/\/.*)$/g, '<span class="tok-com">$1</span>')
}

// --- caret maths -----------------------------------------------------------
function caretAt(t, lines) {
  const p = Math.min(t / CODE_TYPING_DURATION, 1)
  const f = Math.min(1 + p * (lines.length - 1), lines.length - 0.0001)
  const current = Math.min(Math.floor(f), lines.length - 1)
  const frac = f - current
  const chars =
    current === lines.length - 1
      ? lines[current].length
      : Math.floor(frac * lines[current].length)
  return { current, chars }
}

// --- component -------------------------------------------------------------
export default function CodePanel() {
  const bodyRef = useRef()
  const lnRef = useRef()
  const langRef = useRef()
  const tabRefs = useRef([])
  const activeTab = useRef(0)
  const lastRender = useRef({ current: -1, chars: -1, tab: -1 })

  const jsonLines = useMemo(buildJsonLines, [])
  const files = useMemo(() => [jsonLines, PETAL_LINES, SHADER_LINES], [jsonLines])

  const render = (lines, current, chars, lang) => {
    const body = bodyRef.current
    if (!body) return
    const start = Math.max(0, current - (CODE_VISIBLE_LINES - 1))
    let html = ''
    for (let i = start; i <= current && i < lines.length; i++) {
      const raw = lines[i]
      const isCur = i === current
      let content
      if (isCur) {
        content = highlight(raw.slice(0, chars), lang) + '<span class="cursor"></span>'
      } else {
        content = highlight(raw, lang)
      }
      html += `<div class="cl${isCur ? ' cur' : ''}"><span class="ln">${
        i + 1
      }</span><span class="lc">${content || '&nbsp;'}</span></div>`
    }
    body.innerHTML = html
  }

  useEffect(
    () =>
      subscribe((t) => {
        const tab = activeTab.current
        const lines = files[tab]
        const lang = TABS[tab].lang
        const { current, chars } = caretAt(t, lines)
        const last = lastRender.current

        if (current !== last.current || chars !== last.chars || tab !== last.tab) {
          render(lines, current, chars, lang)
          last.current = current
          last.chars = chars
          last.tab = tab
        }
        if (lnRef.current) {
          lnRef.current.textContent = `Ln ${current + 1}, Col ${Math.min(
            chars + 1,
            lines[current].length + 1
          )}`
        }
        if (langRef.current) langRef.current.textContent = lang
      }),
    [files]
  )

  const selectTab = (i) => {
    activeTab.current = i
    lastRender.current.tab = -1 // force the next frame to repaint
    tabRefs.current.forEach((el, j) => el && el.classList.toggle('active', i === j))
  }

  return (
    <div className="code-panel">
      <div className="tabs">
        {TABS.map((tab, i) => (
          <button
            key={tab.id}
            className={`tab${i === 0 ? ' active' : ''}`}
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            onClick={() => selectTab(i)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="code-body" ref={bodyRef} />
      <div className="status-bar">
        <span className="status-dot" />
        <span>live</span>
        <span ref={langRef}>JSON</span>
        <span>UTF-8</span>
        <span ref={lnRef}>Ln 1, Col 1</span>
      </div>
    </div>
  )
}
