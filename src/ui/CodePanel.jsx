import { useEffect, useMemo, useRef } from 'react'
import { subscribe } from '../timeline.js'
import { CODE_TYPING_DURATION, CODE_VISIBLE_LINES } from '../config.js'

// The editor shows the REAL project files: Vite's `?raw` import inlines the
// exact source at build time, so the panel can never drift from the code.
import jsonRaw from '../data/languageData.json?raw'
import petalRaw from '../three/petalCoordinates.js?raw'
import shaderRaw from '../three/wordShaders.js?raw'

const splitLines = (src) => src.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')

// languageData.json — the real file, plus two footer comment lines
const JSON_LINES = (() => {
  const lines = splitLines(jsonRaw)
  lines.push('')
  lines.push('// 117 languages → 22,186 words')
  return lines
})()

const PETAL_LINES = splitLines(petalRaw)
const SHADER_LINES = splitLines(shaderRaw)

const TABS = [
  { id: 'json', label: 'languageData.json', lang: 'JSON', lines: JSON_LINES },
  { id: 'petal', label: 'petalCoordinates.js', lang: 'JS', lines: PETAL_LINES },
  { id: 'shader', label: 'wordShaders.js', lang: 'GLSL', lines: SHADER_LINES },
]

// typing speed in lines / second (the JSON tab finishes in CODE_TYPING_DURATION)
const LINES_PER_SEC = JSON_LINES.length / CODE_TYPING_DURATION

// --- syntax highlighting ---------------------------------------------------
const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const span = (cls, text) => `<span class="tok-${cls}">${escapeHtml(text)}</span>`

const JSON_TOKEN =
  /("(?:[^"\\]|\\.)*")(?=\s*:)|("(?:[^"\\]|\\.)*")|(-?\d+(?:\.\d+)?)|([{}[\],:])/g

const CODE_TOKEN =
  /(\/\/.*$)|(\/\*.*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|(\b(?:const|let|var|function|return|export|import|from|for|if|else|new|of|in|uniform|attribute|varying|void|float|vec2|vec3|vec4|mat2|mat3|mat4|sampler2D|texture2D|precision|highp|mediump|lowp|bool|int|discard|break|continue|true|false|null)\b)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*(?=\())|([{}()[\];,.])/g

function highlight(line, lang) {
  if (!line) return ''
  const trimmed = line.trimStart()
  if (trimmed.startsWith('//')) return span('com', line)
  if (lang === 'JSON') {
    let out = ''
    let last = 0
    let m
    JSON_TOKEN.lastIndex = 0
    while ((m = JSON_TOKEN.exec(line))) {
      out += escapeHtml(line.slice(last, m.index))
      if (m[1]) out += span('key', m[1])
      else if (m[2]) out += span('str', m[2])
      else if (m[3]) out += span('num', m[3])
      else out += span('punc', m[4])
      last = m.index + m[0].length
    }
    out += escapeHtml(line.slice(last))
    return out
  }
  let out = ''
  let last = 0
  let m
  CODE_TOKEN.lastIndex = 0
  while ((m = CODE_TOKEN.exec(line))) {
    out += escapeHtml(line.slice(last, m.index))
    if (m[1] || m[2]) out += span('com', m[1] || m[2])
    else if (m[3]) out += span('str', m[3])
    else if (m[4]) out += span('kw', m[4])
    else if (m[5]) out += span('num', m[5])
    else if (m[6]) out += span('fn', m[6])
    else out += span('punc', m[7])
    last = m.index + m[0].length
  }
  out += escapeHtml(line.slice(last))
  return out
}

// --- caret maths -----------------------------------------------------------
function caretAt(t, lines) {
  const f = 1 + t * LINES_PER_SEC
  if (f >= lines.length) {
    return { current: lines.length - 1, chars: lines[lines.length - 1].length }
  }
  const current = Math.floor(f)
  const frac = f - current
  const len = lines[current].length
  const chars = len === 0 ? 0 : Math.min(len, Math.floor(frac * len))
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

  const files = useMemo(() => [JSON_LINES, PETAL_LINES, SHADER_LINES], [])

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
        content =
          highlight(raw.slice(0, chars), lang) +
          '<span class="cursor"></span>' +
          highlight(raw.slice(chars), lang)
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
          lnRef.current.textContent = `Ln ${current + 1}, Col ${chars + 1}`
        }
        if (langRef.current) langRef.current.textContent = lang
      }),
    [files]
  )

  const selectTab = (i) => {
    // tabs are read-only while recording so nothing can interrupt playback
    if (document.documentElement.classList.contains('is-record')) return
    activeTab.current = i
    lastRender.current.tab = -1 // force the next frame to repaint
    tabRefs.current.forEach((el, j) => el && el.classList.toggle('active', i === j))
  }

  return (
    <div className="code-panel">
      <div className="tabs" role="tablist">
        {TABS.map((tab, i) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={i === 0}
            className={`tab${i === 0 ? ' active' : ''}`}
            ref={(el) => {
              tabRefs.current[i] = el
            }}
            onClick={() => selectTab(i)}
          >
            <i className="tab-icon" />
            {tab.label}
          </button>
        ))}
      </div>
      <div className="code-body" ref={bodyRef} />
      <div className="status-bar">
        <span className="status-live">
          <span className="status-dot" />
          live
        </span>
        <span className="status-sep">·</span>
        <span ref={langRef}>JSON</span>
        <span className="status-sep">·</span>
        <span>UTF-8</span>
        <span className="status-sep">·</span>
        <span ref={lnRef}>Ln 1, Col 1</span>
      </div>
    </div>
  )
}
