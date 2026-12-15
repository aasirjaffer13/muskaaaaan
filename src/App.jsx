import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import Scene from './three/Scene.jsx'
import EditorHeader from './ui/EditorHeader.jsx'
import StatsOverlay from './ui/StatsOverlay.jsx'
import ProgressBar from './ui/ProgressBar.jsx'
import Caption from './ui/Caption.jsx'
import CodePanel from './ui/CodePanel.jsx'
import QuoteOverlay from './ui/QuoteOverlay.jsx'
import { subscribe, resetClock, getTime, getState } from './timeline.js'

export default function App() {
  const [record, setRecord] = useState(
    () => new URLSearchParams(window.location.search).get('record') === '1'
  )

  // record mode: restart from 0s, hide the cursor, hide the button
  useEffect(() => {
    document.documentElement.classList.toggle('is-record', record)
    if (record) resetClock()
  }, [record])

  // global fade-out overlay, driven by the same clock as everything else
  useEffect(
    () =>
      subscribe(() => {
        const el = document.getElementById('fade-layer')
        if (el) el.style.opacity = String(getState(getTime()).uFade)
      }),
    []
  )

  // Esc leaves record mode
  useEffect(() => {
    if (!record) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        const url = window.location.pathname
        window.history.replaceState({}, '', url)
        setRecord(false)
        resetClock()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [record])

  const startRecord = () => {
    const url = `${window.location.pathname}?record=1`
    window.history.replaceState({}, '', url)
    setRecord(true)
  }

  return (
    <div className="page">
      <div className="reel">
        <EditorHeader />

        <div className="stage">
          <Canvas
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
            camera={{ fov: 42, near: 0.05, far: 120, position: [0, 0.55, 5.6] }}
            onCreated={() => resetClock()}
          >
            <Scene />
          </Canvas>
          <StatsOverlay />
          <QuoteOverlay />
        </div>

        <ProgressBar />
        <Caption />
        <CodePanel />

        <div id="fade-layer" />
      </div>

      {!record && (
        <div className="controls">
          <button
            className="record-btn"
            onClick={startRecord}
            title="Restart from 0s, hide the cursor and hide these controls"
          >
            <span className="rec-dot" /> Record mode
          </button>
          <div className="hint">24s · 9:16 · Esc exits record mode</div>
        </div>
      )}
    </div>
  )
}
