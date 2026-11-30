import { useEffect, useRef, useState } from 'react'

export interface ExportItem {
  label: string
  hint: string
  onPick: () => void
  disabled?: boolean
}

/** "Export ▾": every download in one menu (image, token, JSON, Foundry VTT, The Homebrewery). */
export function ExportMenu({ label, items }: { label: string; items: ExportItem[] }) {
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
      <button className={`btn primary ${open ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        {label} ▾
      </button>
      {open && (
        <div className="prop-menu export-menu" role="menu">
          {items.map((it) => (
            <button key={it.label} role="menuitem" onClick={pick(it.onPick)} disabled={it.disabled}>
              <b>{it.label}</b>
              <span>{it.hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
