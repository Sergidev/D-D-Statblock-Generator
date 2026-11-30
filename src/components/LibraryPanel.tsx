import { useEffect, useMemo, useRef, useState } from 'react'
import { TOGGLE_SECTIONS, type LibEntry, type LibKind, type Library } from '../data/library'
import type { RawMonster } from '../data/srd'
import type { SectionKind } from '../types'
import { DEFAULT_TITLES } from '../lib/util'
import { useT } from '../i18n'

interface Props {
  presets: RawMonster[] | null
  library: Library | null
  activeSections: Set<SectionKind>
  currentName: string
  onPreset: (m: RawMonster | null) => void
  reading: number | null
  onReadImage: () => void
  onInsert: (kind: LibKind, e: LibEntry) => void
  onToggleSection: (kind: SectionKind) => void
  shortName: string
  properName: boolean
  onRename: (patch: { shortName?: string; properName?: boolean }) => void
}

const KINDS: LibKind[] = ['traits', 'actions', 'reactions', 'legendary']
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function LibraryPanel({ presets, library, activeSections, currentName, onPreset, reading, onReadImage, onInsert, onToggleSection, shortName, properName, onRename }: Props) {
  const t = useT()
  const [pq, setPq] = useState('')
  const [lq, setLq] = useState('')
  const [kind, setKind] = useState<LibKind>('traits')
  const [open, setOpen] = useState(false)
  const dropRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!dropRef.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])
  const pick = (m: RawMonster | null) => {
    onPreset(m)
    setOpen(false)
    setPq('')
  }

  const filteredPresets = useMemo(() => {
    if (!presets) return []
    const q = norm(pq.trim())
    return q ? presets.filter((m) => norm(m.name).includes(q) || norm(m.meta).includes(q)) : presets
  }, [presets, pq])

  const q = norm(lq.trim())
  const kindsToShow = q ? KINDS : [kind]

  return (
    <div className="panel">
      <h2>{t.presets}</h2>
      <div className={`dropdown ${open ? 'open' : ''}`} ref={dropRef}>
        <button className="dropdown-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="row-name">{presets?.some((m) => m.name === currentName) ? currentName : t.choosePreset}</span>
          <span className="caret" aria-hidden>▾</span>
        </button>
        {open && (
          <div className="dropdown-panel">
            <input className="search" autoFocus placeholder={t.searchMonsters} value={pq} onChange={(e) => setPq(e.target.value)} />
            <div className="list presets-list">
              {!pq && (
                <button className="row" onClick={() => pick(null)}>
                  <span className="row-name">{t.blank}</span>
                </button>
              )}
              {!presets && <div className="row muted">{t.loading}</div>}
              {filteredPresets.map((m) => (
                <button key={m.name} className={`row ${m.name === currentName ? 'current' : ''}`} onClick={() => pick(m)} title={m.meta}>
                  <span className="row-name">{m.name}</span>
                  <span className="row-meta">CR {m.cr}</span>
                </button>
              ))}
              {presets && pq && filteredPresets.length === 0 && <div className="row muted">{t.noResults}</div>}
            </div>
          </div>
        )}
      </div>

      <button className="btn read-image" onClick={onReadImage} disabled={reading !== null} title="Upload a picture of a stat block and the app will try to read it">
        {reading === null ? 'Read from image' : `Reading… ${reading}%`}
        <span className="beta">beta</span>
      </button>

      <label className="field rename">
        <span>Refer to it in texts as</span>
        <input
          className="search"
          value={shortName}
          placeholder={currentName.toLowerCase()}
          onChange={(e) => onRename({ shortName: e.target.value || undefined })}
        />
      </label>
      <label className="check small-check">
        <input type="checkbox" checked={properName} onChange={(e) => onRename({ properName: e.target.checked })} /> Proper name (no "the")
      </label>

      <h2>{t.sections}</h2>
      <div className="toggles">
        {TOGGLE_SECTIONS.map((k) => {
          const on = activeSections.has(k)
          return (
            <button key={k} className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => onToggleSection(k)}>
              <span className="switch" aria-hidden />
              {DEFAULT_TITLES[k]}
            </button>
          )
        })}
      </div>

      <h2>{t.library}</h2>
      <input className="search" placeholder={t.searchAbilities} value={lq} onChange={(e) => setLq(e.target.value)} />
      {!q && (
        <div className="seg tabs-seg">
          {KINDS.map((k) => (
            <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
              {t[`lib_${k}`]}
            </button>
          ))}
        </div>
      )}
      {!library && <div className="row muted">{t.loading}</div>}
      {library &&
        kindsToShow.map((k) => {
          const items = q ? library[k].filter((e) => norm(e.name).includes(q)) : library[k]
          if (q && !items.length) return null
          return (
            <div key={k}>
              {q && <h3>{t[`lib_${k}`]}</h3>}
              <div className="list lib-list">
                {items.map((e) => (
                  <button key={e.name} className="row" title={e.text.replace(/\{the\}/gi, 'the creature')} onClick={() => onInsert(k, e)}>
                    <span className="row-plus" aria-hidden>+</span>
                    <span className="row-name">{e.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      {library && q && KINDS.every((k) => !library[k].some((e) => norm(e.name).includes(q))) && <div className="row muted">{t.noResults}</div>}
      <p className="hint small">{t.libraryHint}</p>
    </div>
  )
}
