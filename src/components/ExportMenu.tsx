import { useEffect, useRef, useState } from 'react'

/** "Export ▾": stat block exports for other tools. */
export function ExportMenu({ onFoundry, onHomebrewery }: { onFoundry: () => void; onHomebrewery: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  const pick = (fn: () => void) => () => {
    setOpen(false)
    fn()
  }
  return (
    <div className="export-menu-wrap" ref={ref}>
      <button className={`btn ghost ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        Export ▾
      </button>
      {open && (
        <div className="prop-menu export-menu" role="menu">
          <button role="menuitem" onClick={pick(onFoundry)}>
            <b>Foundry VTT</b>
            <span>Download a file to import as an NPC</span>
          </button>
          <button role="menuitem" onClick={pick(onHomebrewery)}>
            <b>The Homebrewery</b>
            <span>Copy a styled monster block to paste in your brew</span>
          </button>
        </div>
      )}
    </div>
  )
}
