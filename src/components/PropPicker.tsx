import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Monster } from '../types'
import {
  bonusFor, buildSenses, CONDITIONS, DAMAGE_PHRASES, DAMAGE_TYPES, damageCustom, hasDamage, hasItem,
  LANGUAGE_PHRASES, LANGUAGES, parseSenses, parseTelepathy, passivePerception, profOf, RANGES, SAVE_ABILS,
  SAVE_ORDER, SENSES, setProf, setTelepathy, SKILLS, splitList, toggleDamage, toggleItem, type Prof,
} from '../lib/props'

export type PickKind =
  | 'saves' | 'skills' | 'vulnerabilities' | 'resistances' | 'immunities' | 'conditionImmunities' | 'senses' | 'languages'

const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

interface Props {
  kind: PickKind
  monster: Monster
  value: string
  onChange: (v: string) => void
  autoOpen?: boolean
  onClose?: () => void
}

export function PropPicker({ kind, monster, value, onChange, autoOpen, onClose }: Props) {
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  // A freshly added line opens its picker straight away.
  const [open, setOpen] = useState(!!autoOpen)

  // Positioned directly on the DOM node (below the button, or above it when there is no room).
  const place = () => {
    const r = btn.current?.getBoundingClientRect()
    const el = pop.current
    if (!r || !el) return
    const w = Math.min(340, window.innerWidth - 16)
    const left = Math.max(8, Math.min(r.left - 20, window.innerWidth - w - 8))
    const below = window.innerHeight - r.bottom - 12
    const above = Math.min(460, r.top - 12)
    const fitsBelow = below > 260 || below >= above
    el.style.left = `${left}px`
    el.style.maxHeight = `${fitsBelow ? below : above}px`
    el.style.top = fitsBelow ? `${r.bottom + 4}px` : ''
    el.style.bottom = fitsBelow ? '' : `${window.innerHeight - r.top + 4}px`
  }
  const close = () => {
    setOpen(false)
    onClose?.()
  }

  useLayoutEffect(() => {
    if (open) place()
  })

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (pop.current?.contains(t) || btn.current?.contains(t)) return
      close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onScroll = (e: Event) => {
      if (pop.current?.contains(e.target as Node)) return
      place()
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', place)
    }
  })

  return (
    <>
      <button
        ref={btn}
        className={`sb-pick no-export ${open ? 'on' : ''}`}
        title="Pick from a list"
        onClick={() => {
          if (open) return close()
          setOpen(true)
        }}
      >
        ▾
      </button>
      {open &&
        createPortal(
          <div ref={pop} className="picker" >
            <PickerBody kind={kind} monster={monster} value={value} onChange={onChange} />
            <div className="picker-foot">
              <button className="picker-done" onClick={close}>Done</button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

function Chip({ on, onClick, children, title }: { on: boolean | number; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button className={`chip ${on === 2 ? 'chip-exp' : on ? 'chip-on' : ''}`} onClick={onClick} title={title}>
      {children}
    </button>
  )
}

function Custom({ placeholder, onAdd, suggestions }: { placeholder: string; onAdd: (v: string) => void; suggestions?: string[] }) {
  const [text, setText] = useState('')
  const add = () => {
    if (text.trim()) onAdd(text.trim())
    setText('')
  }
  const listId = useId()
  return (
    <div className="picker-custom">
      <input
        value={text}
        placeholder={placeholder}
        list={suggestions ? listId : undefined}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
      />
      <button onClick={add} disabled={!text.trim()}>Add</button>
      {suggestions && (
        <datalist id={listId}>
          {suggestions.map((s) => <option key={s} value={s} />)}
        </datalist>
      )}
    </div>
  )
}

/** Hand-written entries that aren't in the lists, shown as removable chips. */
function Extras({ items, onRemove }: { items: string[]; onRemove: (s: string) => void }) {
  if (!items.length) return null
  return (
    <div className="chips">
      {items.map((s) => (
        <button key={s} className="chip chip-on chip-custom" onClick={() => onRemove(s)} title="Remove">
          {s} <span aria-hidden>✕</span>
        </button>
      ))}
    </div>
  )
}

function PickerBody({ kind, monster: m, value, onChange }: Omit<Props, 'autoOpen' | 'onClose'>) {
  if (kind === 'saves') {
    return (
      <>
        <div className="picker-title">Saving throw proficiencies</div>
        <div className="chips chips-6">
          {SAVE_ABILS.map((a) => {
            const p = profOf(value, a.label, m, a.key)
            return (
              <Chip key={a.key} on={p} onClick={() => onChange(setProf(value, SAVE_ORDER, a.label, p ? 0 : 1))}>
                {a.label} <small>{signed(bonusFor(m, a.key, p ? p : 1))}</small>
              </Chip>
            )
          })}
        </div>
        <p className="picker-hint">Bonuses update when you change abilities or CR.</p>
      </>
    )
  }

  if (kind === 'skills') {
    const custom = splitList(value).filter((it) => !SKILLS.some((s) => it.toLowerCase().startsWith(s.name.toLowerCase() + ' ')))
    return (
      <>
        <div className="picker-title">Skills <span className="picker-sub">click: proficient · again: expertise · again: off</span></div>
        <div className="chips chips-2">
          {SKILLS.map((s) => {
            const p = profOf(value, s.name, m, s.abil)
            const next = ((p + 1) % 3) as Prof
            return (
              <Chip key={s.name} on={p} onClick={() => onChange(setProf(value, SKILLS, s.name, next))} title={s.abil.toUpperCase()}>
                <span>{s.name}{p === 2 ? ' ★' : ''}</span> <small>{signed(bonusFor(m, s.abil, p))}</small>
              </Chip>
            )
          })}
        </div>
        <Extras items={custom} onRemove={(it) => onChange(splitList(value).filter((x) => x !== it).join(', '))} />
        <p className="picker-hint">★ = expertise (double proficiency). Bonuses update with abilities and CR.</p>
      </>
    )
  }

  if (kind === 'vulnerabilities' || kind === 'resistances' || kind === 'immunities') {
    const custom = damageCustom(value)
    return (
      <>
        <div className="picker-title">Damage types</div>
        <div className="chips">
          {DAMAGE_TYPES.map((d) => (
            <Chip key={d} on={hasDamage(value, d)} onClick={() => onChange(toggleDamage(value, d))}>{d}</Chip>
          ))}
        </div>
        {kind !== 'vulnerabilities' && (
          <>
            <div className="picker-title">Common phrases</div>
            <div className="chips chips-1">
              {DAMAGE_PHRASES.map((d) => (
                <Chip key={d} on={hasDamage(value, d)} onClick={() => onChange(toggleDamage(value, d))}>{d}</Chip>
              ))}
            </div>
          </>
        )}
        <Extras items={custom} onRemove={(it) => onChange(toggleDamage(value, it))} />
        <Custom placeholder="Custom, e.g. piercing from magic weapons" onAdd={(v) => onChange(toggleDamage(value, v))} />
      </>
    )
  }

  if (kind === 'conditionImmunities') {
    const custom = splitList(value).filter((it) => !CONDITIONS.includes(it.toLowerCase()))
    return (
      <>
        <div className="picker-title">Conditions</div>
        <div className="chips">
          {CONDITIONS.map((c) => (
            <Chip key={c} on={hasItem(value, c)} onClick={() => onChange(toggleItem(value, c, CONDITIONS))}>{c}</Chip>
          ))}
        </div>
        <Extras items={custom} onRemove={(it) => onChange(toggleItem(value, it))} />
        <Custom placeholder="Custom condition" onAdd={(v) => onChange(toggleItem(value, v, CONDITIONS))} />
      </>
    )
  }

  if (kind === 'senses') {
    const { ranges, custom } = parseSenses(value)
    const pp = passivePerception(m)
    const commit = (r: Record<string, number>, c: string[]) => onChange(buildSenses(r, c, pp))
    return (
      <>
        <div className="picker-title">Senses</div>
        <div className="sense-rows">
          {SENSES.map((s) => (
            <div key={s} className="sense-row">
              <Chip on={!!ranges[s]} onClick={() => commit({ ...ranges, [s]: ranges[s] ? 0 : 60 }, custom)}>{s}</Chip>
              <div className="ranges">
                {RANGES.map((r) => (
                  <button
                    key={r}
                    className={ranges[s] === r ? 'on' : ''}
                    onClick={() => commit({ ...ranges, [s]: ranges[s] === r ? 0 : r }, custom)}
                  >
                    {r}
                  </button>
                ))}
                <input
                  type="number"
                  min={0}
                  step={5}
                  title="Other range (ft.)"
                  value={ranges[s] && !RANGES.includes(ranges[s]) ? ranges[s] : ''}
                  placeholder="ft."
                  onChange={(e) => commit({ ...ranges, [s]: Math.max(0, Number(e.target.value) || 0) }, custom)}
                />
              </div>
            </div>
          ))}
        </div>
        <Extras items={custom} onRemove={(it) => commit(ranges, custom.filter((x) => x !== it))} />
        <Custom
          placeholder="Custom, e.g. blindsight 30 ft. (blind beyond this radius)"
          onAdd={(v) => commit(ranges, [...custom, v])}
        />
        <p className="picker-hint">
          Passive Perception {pp} is calculated for you (10 + Wisdom{profOf(m.props.skills ?? '', 'Perception') ? ' + Perception' : ''}).
        </p>
      </>
    )
  }

  // languages
  const tele = parseTelepathy(value)
  const custom = splitList(value).filter(
    (it) => !LANGUAGES.some((l) => l.toLowerCase() === it.toLowerCase()) && !/^telepathy\b/i.test(it),
  )
  const keepTele = (v: string) => setTelepathy(v, tele)
  return (
    <>
      <div className="picker-title">Languages</div>
      <div className="chips">
        {LANGUAGES.map((l) => (
          <Chip key={l} on={hasItem(value, l)} onClick={() => onChange(keepTele(toggleItem(value, l, LANGUAGES)))}>{l}</Chip>
        ))}
      </div>
      <div className="picker-title">Telepathy</div>
      <div className="ranges">
        {[30, 60, 120].map((r) => (
          <button key={r} className={tele === r ? 'on' : ''} onClick={() => onChange(setTelepathy(value, tele === r ? 0 : r))}>
            {r} ft.
          </button>
        ))}
        <input
          type="number"
          min={0}
          step={10}
          placeholder="ft."
          value={tele && ![30, 60, 120].includes(tele) ? tele : ''}
          onChange={(e) => onChange(setTelepathy(value, Math.max(0, Number(e.target.value) || 0)))}
        />
      </div>
      <Extras items={custom} onRemove={(it) => onChange(keepTele(toggleItem(value, it)))} />
      <Custom
        placeholder="Custom, or pick a phrase"
        suggestions={LANGUAGE_PHRASES}
        onAdd={(v) => onChange(keepTele(toggleItem(value, v, LANGUAGES)))}
      />
    </>
  )
}
