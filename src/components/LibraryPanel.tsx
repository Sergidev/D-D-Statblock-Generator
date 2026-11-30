import { useEffect, useMemo, useRef, useState } from 'react'
import { TOGGLE_SECTIONS, type LibEntry, type LibKind, type Library } from '../data/library'
import { loadPreset, SOURCES, SOURCE_BY_ID, type PresetRef, type RawMonster, type SourceId } from '../data/srd'
import type { SectionKind } from '../types'
import { DEFAULT_TITLES } from '../lib/util'
import { useT } from '../i18n'

interface Props {
  presets: PresetRef[] | null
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
const SOURCES_KEY = 'dndsb:hiddenSources'
const savedHidden = (): Set<SourceId> => {
  try {
    const v = JSON.parse(localStorage.getItem(SOURCES_KEY) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is SourceId => x in SOURCE_BY_ID) : [])
  } catch {
    return new Set()
  }
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

export function LibraryPanel({ presets, library, activeSections, currentName, onPreset, reading, onReadImage, onInsert, onToggleSection, shortName, properName, onRename }: Props) {
  const t = useT()
  const [pq, setPq] = useState('')
  const [lq, setLq] = useState('')
  const [kind, setKind] = useState<LibKind>('traits')
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState<Set<SourceId>>(savedHidden)
  const [showBooks, setShowBooks] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const [loadError, setLoadError] = useState(false)
  const dropRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!dropRef.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])
  const done = (m: RawMonster | null) => {
    onPreset(m)
    setOpen(false)
    setPq('')
  }
  const pick = (ref: PresetRef) => {
    const key = `${ref.source}:${ref.i}`
    setPending(key)
    setLoadError(false)
    loadPreset(ref)
      .then((raw) => {
        setPending((cur) => {
          if (cur === key) done(raw)
          return cur === key ? null : cur
        })
      })
      .catch(() => {
        setPending(null)
        setLoadError(true)
      })
  }
  const toggleSource = (id: SourceId) => {
    const next = new Set(hidden)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setHidden(next)
    try {
      localStorage.setItem(SOURCES_KEY, JSON.stringify([...next]))
    } catch {
      /* storage unavailable */
    }
  }

  const counts = useMemo(() => {
    const c: Partial<Record<SourceId, number>> = {}
    for (const m of presets ?? []) c[m.source] = (c[m.source] ?? 0) + 1
    return c
  }, [presets])

  const filteredPresets = useMemo(() => {
    if (!presets) return []
    const q = norm(pq.trim())
    const inSource = hidden.size ? presets.filter((m) => !hidden.has(m.source)) : presets
    return q ? inSource.filter((m) => norm(m.name).includes(q) || norm(m.meta).includes(q)) : inSource
  }, [presets, pq, hidden])
  const shownBooks = SOURCES.length - hidden.size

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
            <input
              className="search"
              autoFocus
              placeholder={`Search ${presets ? presets.length.toLocaleString('en') + ' ' : ''}monsters…`}
              value={pq}
              onChange={(e) => setPq(e.target.value)}
            />
            <button className="books-toggle" aria-expanded={showBooks} onClick={() => setShowBooks((v) => !v)}>
              <span>
                Books: {shownBooks === SOURCES.length ? 'all' : `${shownBooks} of ${SOURCES.length}`}
              </span>
              <span className="caret" aria-hidden>{showBooks ? '▴' : '▾'}</span>
            </button>
            {showBooks && (
              <div className="books">
                {SOURCES.map((s) => (
                  <label key={s.id} className="check book">
                    <input type="checkbox" checked={!hidden.has(s.id)} onChange={() => toggleSource(s.id)} />
                    <span className="book-name">{s.label}</span>
                    <span className="row-meta">{counts[s.id] ?? ''}</span>
                  </label>
                ))}
              </div>
            )}
            {loadError && <div className="row muted">Couldn't load that monster. Check your connection and try again.</div>}
            <div className="list presets-list">
              {!pq && (
                <button className="row" onClick={() => done(null)}>
                  <span className="row-name">{t.blank}</span>
                </button>
              )}
              {!presets && <div className="row muted">{t.loading}</div>}
              {filteredPresets.map((m) => {
                const key = `${m.source}:${m.i}`
                return (
                  <button
                    key={key}
                    className={`row ${m.name === currentName ? 'current' : ''}`}
                    onClick={() => pick(m)}
                    title={`${m.meta} · ${SOURCE_BY_ID[m.source].label}`}
                  >
                    <span className="row-name">{m.name}</span>
                    {shownBooks > 1 && <span className="row-src">{SOURCE_BY_ID[m.source].short}</span>}
                    <span className="row-meta">{pending === key ? '…' : `CR ${m.cr}`}</span>
                  </button>
                )
              })}
              {presets && filteredPresets.length === 0 && <div className="row muted">{shownBooks ? t.noResults : 'Turn on at least one book.'}</div>}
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
