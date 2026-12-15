import { useEffect, useRef } from 'react'
import { subscribe } from '../timeline.js'

const fmt = (n) => n.toLocaleString('en-US')

// Counts up in sync with the animation — updated every frame via refs so
// React never re-renders during the reel.
export default function StatsOverlay() {
  const sentRef = useRef()
  const langRef = useRef()

  useEffect(
    () =>
      subscribe((_t, s) => {
        if (sentRef.current) sentRef.current.textContent = fmt(s.sentences)
        if (langRef.current) langRef.current.textContent = String(s.languages)
      }),
    []
  )

  return (
    <div className="stats">
      <div className="stat">
        <div className="stat-label">sentences</div>
        <div className="stat-value">
          <span ref={sentRef}>0</span>
          <span className="stat-total"> / 22,186</span>
        </div>
      </div>
      <div className="stat">
        <div className="stat-label">languages</div>
        <div className="stat-value">
          <span ref={langRef}>0</span>
          <span className="stat-total"> / 117</span>
        </div>
      </div>
    </div>
  )
}
