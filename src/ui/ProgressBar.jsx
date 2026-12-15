import { useEffect, useRef } from 'react'
import { subscribe } from '../timeline.js'
import { PHASES } from '../config.js'

const pad = (n) => String(n).padStart(2, '0')

// Thin scrubber + phase chips (bud · stem · bloom · quote) + mm:ss timer.
export default function ProgressBar() {
  const fillRef = useRef()
  const timeRef = useRef()
  const chipRefs = useRef([])

  useEffect(
    () =>
      subscribe((_t, s) => {
        if (fillRef.current) fillRef.current.style.width = `${s.progress * 100}%`
        if (timeRef.current) {
          const sec = Math.floor(s.t)
          timeRef.current.textContent = `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`
        }
        chipRefs.current.forEach((el, i) => {
          if (el) el.classList.toggle('active', PHASES[i].id === s.phase.id)
        })
      }),
    []
  )

  return (
    <div className="progress">
      <div className="progress-track">
        <div className="progress-fill" ref={fillRef} />
      </div>
      <div className="progress-row">
        <div className="phases">
          {PHASES.map((p, i) => (
            <span
              key={p.id}
              className="phase"
              ref={(el) => {
                chipRefs.current[i] = el
              }}
              style={{ '--phase-color': p.color }}
            >
              <i className="phase-dot" />
              {p.label}
            </span>
          ))}
        </div>
        <span className="timer" ref={timeRef}>
          00:00
        </span>
      </div>
    </div>
  )
}
