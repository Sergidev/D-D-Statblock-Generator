import { useMemo, useState } from 'react'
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
  onInsert: (kind: LibKind, e: LibEntry) => void
  onToggleSection: (kind: SectionKind) => void
}

const KINDS: LibKind[] = ['traits', 'actions', 'reactions', 'legendary']
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function LibraryPanel({ presets, library, activeSections, currentName, onPreset, onInsert, onToggleSection }: Props) {
  const t = useT()
  const [pq, setPq] = useState('')
  const [lq, setLq] = useState('')
  const [kind, setKind] = useState<LibKind>('traits')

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
      <input className="search" placeholder={t.searchMonsters} value={pq} onChange={(e) => setPq(e.target.value)} />
      <div className="list presets-list">
        {!pq && (
          <button className="row" onClick={() => onPreset(null)}>
            <span className="row-name">{t.blank}</span>
          </button>
        )}
        {!presets && <div className="row muted">{t.loading}</div>}
        {filteredPresets.map((m) => (
          <button key={m.name} className={`row ${m.name === currentName ? 'current' : ''}`} onClick={() => onPreset(m)} title={m.meta}>
            <span className="row-name">{m.name}</span>
            <span className="row-meta">CR {m.cr}</span>
          </button>
        ))}
        {presets && pq && filteredPresets.length === 0 && <div className="row muted">{t.noResults}</div>}
      </div>
      <p className="hint small">{t.presetsHint}</p>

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
                    {e.from && <span className="row-meta">{e.from}</span>}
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
