import { useEffect, useRef } from 'react'
import { subscribe } from '../timeline.js'
import { QUOTE_SMALL, QUOTE_LINE, DEDICATION } from '../config.js'

// The final line that fades in while the flower dissolves (16s → 22s).
export default function QuoteOverlay() {
  const ref = useRef()

  useEffect(
    () =>
      subscribe((_t, s) => {
        if (ref.current) {
          ref.current.style.opacity = String(s.uQuote * (1 - s.uFade))
          ref.current.style.transform = `translateY(${(1 - s.uQuote) * 14}px)`
        }
      }),
    []
  )

  return (
    <div className="quote" ref={ref} style={{ opacity: 0 }}>
      <div className="quote-small">{QUOTE_SMALL}</div>
      <div className="quote-line">{QUOTE_LINE}</div>
      <div className="quote-dedication">{DEDICATION}</div>
    </div>
  )
}
