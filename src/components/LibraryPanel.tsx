import { useState } from 'react'
import { LIBRARY, type LibraryItem } from '../data/library'
import { PRESETS } from '../data/presets'
import { useT, type Dict } from '../i18n'

interface Props {
  onPreset: (id: string) => void
  onInsert: (item: LibraryItem) => void
}

export function LibraryPanel({ onPreset, onInsert }: Props) {
  const t = useT()
  const [preset, setPreset] = useState('goblin')
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  return (
    <div className="panel">
      <h2>{t.presets}</h2>
      <p className="hint">{t.presetsHint}</p>
      <div className="preset-row">
        <select value={preset} onChange={(e) => setPreset(e.target.value)}>
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} {p.id !== 'blank' ? `(CR ${p.cr})` : ''}
            </option>
          ))}
        </select>
        <button className="btn primary" onClick={() => onPreset(preset)}>{t.usePreset}</button>
      </div>

      <h2>{t.library}</h2>
      <p className="hint">{t.libraryHint}</p>
      <input className="search" placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
      {LIBRARY.map((g) => {
        const items = g.items.filter((i) => !query || i.label.toLowerCase().includes(query))
        if (!items.length) return null
        return (
          <div key={g.id} className="lib-group">
            <h3>{t[`groups_${g.id}` as keyof Dict]}</h3>
            <div className="chips">
              {items.map((i) => (
                <button key={i.id} className={`chip ${g.id === 'sections' ? 'chip-section' : ''}`} onClick={() => onInsert(i)} title={i.text ?? i.intro ?? ''}>
                  + {i.label}
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
