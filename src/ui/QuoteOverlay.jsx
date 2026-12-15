import { useEffect, useRef } from 'react'
import { subscribe, ramp, smoothstep } from '../timeline.js'
import {
  TIMING,
  QUOTE_LINE_1,
  QUOTE_LINE_2,
  QUOTE_SUB,
  DEDICATION,
} from '../config.js'

// The dedication (phase 4). Each line fades in gently, one after another,
// while the rose dissolves into floating particles behind it. Everything is
// driven by the shared master clock via refs — no React re-renders.
export default function QuoteOverlay() {
  const title1Ref = useRef()
  const title2Ref = useRef()
  const ruleRef = useRef()
  const subRef = useRef()
  const dedRef = useRef()

  useEffect(
    () =>
      subscribe((t, s) => {
        const fade = 1 - s.uFade
        const [t0, t1] = TIMING.quoteTitle
        const q1 = smoothstep(ramp(t, [t0, t1 - 0.35]))
        const q2 = smoothstep(ramp(t, [t0 + 0.28, t1 + 0.05]))
        const qr = smoothstep(ramp(t, [t0 + 0.65, t1 - 0.05]))
        const qs = smoothstep(ramp(t, TIMING.quoteSub))
        const qd = smoothstep(ramp(t, TIMING.quoteDed))

        if (title1Ref.current) {
          title1Ref.current.style.opacity = String(q1 * fade)
          title1Ref.current.style.transform = `translateY(${(1 - q1) * 26}px) scale(${0.97 + q1 * 0.03})`
        }
        if (title2Ref.current) {
          title2Ref.current.style.opacity = String(q2 * fade)
          title2Ref.current.style.transform = `translateY(${(1 - q2) * 30}px) scale(${0.94 + q2 * 0.06})`
        }
        if (ruleRef.current) {
          ruleRef.current.style.opacity = String(qr * fade)
          ruleRef.current.style.transform = `scaleX(${0.3 + qr * 0.7})`
        }
        if (subRef.current) {
          subRef.current.style.opacity = String(qs * fade)
          subRef.current.style.transform = `translateY(${(1 - qs) * 16}px)`
        }
        if (dedRef.current) {
          dedRef.current.style.opacity = String(qd * fade)
          dedRef.current.style.transform = `translateY(${(1 - qd) * 14}px)`
        }
      }),
    []
  )

  return (
    <div className="quote" aria-label={`${QUOTE_LINE_1} ${QUOTE_LINE_2}. ${QUOTE_SUB} ${DEDICATION}`}>
      <div className="quote-inner">
        <div className="quote-title">
          <span className="quote-l1" ref={title1Ref} style={{ opacity: 0 }}>
            {QUOTE_LINE_1}
          </span>
          <span className="quote-l2" ref={title2Ref} style={{ opacity: 0 }}>
            {QUOTE_LINE_2}
          </span>
        </div>
        <div className="quote-rule" ref={ruleRef} style={{ opacity: 0 }} />
        <div className="quote-sub" ref={subRef} style={{ opacity: 0 }}>
          {QUOTE_SUB}
        </div>
        <div className="quote-ded" ref={dedRef} style={{ opacity: 0 }}>
          {DEDICATION}
        </div>
      </div>
    </div>
  )
}
