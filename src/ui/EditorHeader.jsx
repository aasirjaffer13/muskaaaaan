import { TITLE, HOST } from '../config.js'

export default function EditorHeader() {
  return (
    <header className="editor-header">
      <div className="dots">
        <span className="dot red" />
        <span className="dot yellow" />
        <span className="dot green" />
      </div>
      <div className="window-title">{TITLE}</div>
      <div className="window-host">{HOST}</div>
    </header>
  )
}
