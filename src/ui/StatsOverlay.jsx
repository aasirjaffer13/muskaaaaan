import { useEffect, useRef } from 'react'
import { subscribe } from '../timeline.js'
import { TOTAL_SENTENCES, TOTAL_LANGUAGES } from '../config.js'

const fmt = (n) => n.toLocaleString('en-US')

// Counts up in sync with the animation — updated every frame via refs so
// React never re-renders during the reel. The numbers come from the exact
// reveal schedule of the geometry (see timeline.js / progress.js).
export default function StatsOverlay() {
  const sentRef = useRef()
  const langRef = useRef()
  const rootRef = useRef()

  useEffect(
    () =>
      subscribe((_t, s) => {
        if (sentRef.current) sentRef.current.textContent = fmt(s.sentences)
        if (langRef.current) langRef.current.textContent = String(s.languages)
        // step back a little while the dedication is on screen
        if (rootRef.current) rootRef.current.style.opacity = String(1 - 0.35 * s.uQuote)
      }),
    []
  )

  return (
    <div className="stats" ref={rootRef}>
      <div className="stat">
        <div className="stat-label">sentences</div>
        <div className="stat-value">
          <span ref={sentRef}>0</span>
          <span className="stat-total"> / {fmt(TOTAL_SENTENCES)}</span>
        </div>
      </div>
      <div className="stat">
        <div className="stat-label">languages</div>
        <div className="stat-value">
          <span ref={langRef}>0</span>
          <span className="stat-total"> / {TOTAL_LANGUAGES}</span>
        </div>
      </div>
    </div>
  )
}
