import { CAPTION_LINE_1, CAPTION_LINE_2 } from '../config.js'

export default function Caption() {
  return (
    <div className="caption">
      <div>{CAPTION_LINE_1}</div>
      <div>{CAPTION_LINE_2}</div>
    </div>
  )
}
