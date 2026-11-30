import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { AbilityKey, Entry, FormatOptions, Monster, OptionalProp, Section } from '../types'
import { ABILITY_KEYS } from '../types'
import { Editable } from './Editable'
import { challengeText, fmtMod, mod, isBulleted, monsterProf, newEntry, profBonus, uid } from '../lib/util'

const fmtSigned = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)
import { fontCss, BODY_FONTS, HEADING_FONTS } from '../fonts'
import { useT } from '../i18n'
import { renderTemplate, TemplateContext } from '../lib/template'
import { normalizeHp, syncPassive } from '../lib/props'
import { PropPicker, type PickKind } from './PropPicker'

const PROP_LABELS: Record<OptionalProp, string> = {
  saves: 'Saving Throws',
  skills: 'Skills',
  vulnerabilities: 'Damage Vulnerabilities',
  resistances: 'Damage Resistances',
  immunities: 'Damage Immunities',
  conditionImmunities: 'Condition Immunities',
  gear: 'Gear',
}
const PROP_ORDER: OptionalProp[] = ['saves', 'skills', 'vulnerabilities', 'resistances', 'immunities', 'conditionImmunities', 'gear']

interface Props {
  monster: Monster
  image: string | null
  format: FormatOptions
  onChange: (m: Monster) => void
}

const Rule = () => (
  <svg className="sb-rule" viewBox="0 0 400 6" preserveAspectRatio="none" aria-hidden>
    <polygon points="0,0 400,3 0,6" />
  </svg>
)

function Line({ label, children, picker }: { label: string; children: ReactNode; picker?: ReactNode }) {
  return (
    <div className="sb-line">
      <span className="sb-label">{label}</span> {children}
      {picker}
    </div>
  )
}

function Controls({ children }: { children: ReactNode }) {
  return <span className="sb-controls no-export">{children}</span>
}

export const StatBlock = forwardRef<HTMLDivElement, Props>(function StatBlock({ monster: m, image, format: f, onChange }, ref) {
  const t = useT()
  // Passive Perception follows Wisdom, CR and the Perception skill while it is in sync.
  const set = (patch: Partial<Monster>) => onChange(syncPassive(m, { ...m, ...patch }))
  const setAbility = (k: AbilityKey, v: string) => {
    const n = parseInt(v.replace(/[^\d-]/g, ''), 10)
    if (!Number.isNaN(n)) set({ abilities: { ...m.abilities, [k]: Math.max(0, Math.min(99, n)) } })
  }
  const setProp = (k: OptionalProp, v: string) => {
    const props = { ...m.props }
    if (v.trim()) props[k] = v
    else delete props[k]
    set({ props })
  }
  const updateSection = (id: string, fn: (s: Section) => Section | null) => {
    const sections = m.sections.map((s) => (s.id === id ? fn(s) : s)).filter((s): s is Section => !!s)
    set({ sections })
  }
  const updateEntry = (sid: string, eid: string, patch: Partial<Entry>) =>
    updateSection(sid, (s) => ({ ...s, entries: s.entries.map((e) => (e.id === eid ? { ...e, ...patch } : e)) }))
  const moveEntry = (sid: string, idx: number, dir: -1 | 1) =>
    updateSection(sid, (s) => {
      const j = idx + dir
      if (j < 0 || j >= s.entries.length) return s
      const entries = [...s.entries]
      ;[entries[idx], entries[j]] = [entries[j], entries[idx]]
      return { ...s, entries }
    })

  const style = {
    '--sb-accent': f.accent,
    '--sb-text': f.text,
    '--sb-bar': f.bar,
    '--sb-heading': fontCss(HEADING_FONTS, f.headingFont),
    '--sb-body': fontCss(BODY_FONTS, f.bodyFont),
    '--sb-size': `${f.fontSize}px`,
    width: `${f.width}px`,
  } as CSSProperties

  const missingProps = PROP_ORDER.filter((k) => m.props[k] === undefined)

  // Blocks that can start the right column, in reading order: section titles and entries.
  const blockOrder = m.sections.flatMap((s) => [...(s.kind !== 'traits' ? [s.id] : []), ...s.entries.map((e) => e.id)])
  const manualBreak = f.columns === 2 && m.columnBreak && blockOrder.includes(m.columnBreak) ? m.columnBreak : null
  // Which blocks currently sit in the right column (measured), so each shows the right arrow.
  const [rightIds, setRightIds] = useState<string>('')

  // In two-column layout, hide a separator rule that lands at the very top of the second column.
  const bodyRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body) return
    const fix = () => {
      const rules = Array.from(body.querySelectorAll(':scope > .sb-rule'))
      rules.forEach((r) => r.classList.remove('col-start'))
      if (f.columns !== 2) return setRightIds('')
      const mid0 = body.getBoundingClientRect().left + body.clientWidth / 2
      const right = Array.from(body.querySelectorAll<HTMLElement>(':scope > [data-blk]'))
        .filter((el) => el.getBoundingClientRect().left > mid0)
        .map((el) => el.dataset.blk)
        .join(' ')
      setRightIds((prev) => (prev === right ? prev : right))
      const box = body.getBoundingClientRect()
      const top = box.top + parseFloat(getComputedStyle(body).paddingTop)
      const mid = box.left + box.width / 2
      const first = rules.find((r) => {
        const rr = r.getBoundingClientRect()
        return rr.left > mid - 4 && rr.top - top < 14
      })
      first?.classList.add('col-start')
    }
    fix()
    const ro = new ResizeObserver(fix)
    ro.observe(body)
    return () => ro.disconnect()
  })

  const rightSet = new Set(rightIds.split(' ').filter(Boolean))
  /** ← / → buttons that move a block (and what follows or precedes it) to the other column. */
  const columnButtons = (id: string) => {
    if (f.columns !== 2) return null
    const i = blockOrder.indexOf(id)
    const inRight = rightSet.has(id)
    return (
      <>
        {inRight ? (
          <button title={t.toLeft} disabled={i === blockOrder.length - 1} onClick={() => set({ columnBreak: blockOrder[i + 1] })}>←</button>
        ) : (
          <button title={t.toRight} onClick={() => set({ columnBreak: id })}>→</button>
        )}
        {manualBreak === id && <button title={t.autoColumns} onClick={() => set({ columnBreak: undefined })}>↺</button>}
      </>
    )
  }

  return (
    <TemplateContext.Provider value={(text: string) => renderTemplate(text, m)}>
    <div className={`sb bg-${f.background}`} style={style} ref={ref}>
        {f.bars && <div className="sb-bar" />}
        <div className={`sb-body cols-${f.columns}`} ref={bodyRef}>
          <div className="sb-block sb-head">
            {f.showImage && image && (
              <div className="sb-image" style={{ width: f.imageSize, height: f.imageSize }}>
                <img src={image} alt="" />
              </div>
            )}
            <h1 className="sb-name">
              <Editable value={m.name} onChange={(name) => set({ name })} placeholder="Name" />
            </h1>
            <div className="sb-meta">
              <Editable value={m.meta} onChange={(meta) => set({ meta })} placeholder="Size type, alignment" />
            </div>
          </div>
          <Rule />
          <div className="sb-block">
            <Line label="Armor Class"><Editable value={m.ac} onChange={(ac) => set({ ac })} /></Line>
            <Line label="Hit Points">
              <Editable
                value={m.hp}
                placeholder="e.g. 10d12+80"
                onChange={(hp) => set({ hp: hp === m.hp ? hp : normalizeHp(hp, mod(m.abilities.con)) })}
              />
            </Line>
            <Line label="Speed"><Editable value={m.speed} onChange={(speed) => set({ speed })} /></Line>
          </div>
          <Rule />
          <div className="sb-block sb-abilities">
            {ABILITY_KEYS.map((k) => (
              <div key={k} className="sb-ability">
                <div className="sb-ability-name">{k.toUpperCase()}</div>
                <div>
                  <Editable
                    value={String(m.abilities[k])}
                    onChange={(v) => setAbility(k, v)}
                    display={`${m.abilities[k]} (${fmtMod(m.abilities[k])})`}
                  />
                </div>
              </div>
            ))}
          </div>
          <Rule />
          <div className="sb-block sb-props-block">
            {PROP_ORDER.filter((k) => m.props[k] !== undefined).map((k) => (
              <Line
                key={k}
                label={PROP_LABELS[k]}
                picker={
                  <>
                    <button className="sb-remove-line no-export" title={`Remove ${PROP_LABELS[k]}`} onClick={() => setProp(k, '')}>✕</button>
                    {k !== 'gear' && <PropPicker
                      kind={k as PickKind}
                      monster={m}
                      value={m.props[k] ?? ''}
                      onChange={(v) => setProp(k, v)}
                      autoOpen={m.props[k] === ''}
                      onClose={() => !m.props[k]?.trim() && setProp(k, '')}
                    />}
                  </>
                }
              >
                <Editable value={m.props[k] ?? ''} onChange={(v) => setProp(k, v)} autoEdit={k === 'gear' && m.props[k] === ''} />
              </Line>
            ))}
            <Line label="Senses" picker={<PropPicker kind="senses" monster={m} value={m.senses} onChange={(senses) => set({ senses })} />}>
              <Editable value={m.senses} onChange={(senses) => set({ senses })} />
            </Line>
            <Line
              label="Languages"
              picker={<PropPicker kind="languages" monster={m} value={m.languages} onChange={(v) => set({ languages: v.trim() || '—' })} />}
            >
              <Editable value={m.languages} onChange={(languages) => set({ languages })} />
            </Line>
            <Line label="Challenge">
              <Editable value={m.cr} onChange={(cr) => set({ cr })} display={challengeText(m.cr)} />
            </Line>
            {f.showProfBonus && (
              <Line
                label="Proficiency Bonus"
                picker={
                  m.profBonus !== undefined && (
                    <button className="sb-remove-line no-export" title={t.profFromCr} onClick={() => set({ profBonus: undefined })}>↺</button>
                  )
                }
              >
                <Editable
                  value={fmtSigned(monsterProf(m))}
                  onChange={(v) => {
                    const n = parseInt(v.replace(/−/g, '-').replace(/[^\d-]/g, ''), 10)
                    // Empty, or the CR's own value, goes back to following the CR.
                    set({ profBonus: Number.isNaN(n) || n === profBonus(m.cr) ? undefined : Math.max(-9, Math.min(99, n)) })
                  }}
                />
              </Line>
            )}
            {missingProps.length > 0 && (
              <AddPropMenu
                label={t.addProp}
                options={missingProps.map((k) => ({ key: k, label: PROP_LABELS[k] }))}
                onPick={(k) => set({ props: { ...m.props, [k]: '' } })}
              />
            )}
          </div>
          <Rule />
          {m.sections.map((s) => (
            <SectionView
              key={s.id}
              section={s}
              onUpdate={(fn) => updateSection(s.id, fn)}
              onEntry={(eid, patch) => updateEntry(s.id, eid, patch)}
              onMove={(i, d) => moveEntry(s.id, i, d)}
              columnButtons={columnButtons}
              breakId={manualBreak}
            />
          ))}
        </div>
      {f.bars && <div className="sb-bar sb-bar-bottom" />}
    </div>
    </TemplateContext.Provider>
  )
})

function AddPropMenu({ label, options, onPick }: { label: string; options: { key: OptionalProp; label: string }[]; onPick: (k: OptionalProp) => void }) {
  const btn = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  useEffect(() => {
    if (!pos) return
    const close = (e: Event) => {
      if (e.type === 'mousedown' && (e.target as HTMLElement).closest('.prop-menu')) return
      setPos(null)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [pos])
  return (
    <div className="sb-add-props no-export">
      <button
        ref={btn}
        onClick={() => {
          if (pos) return setPos(null)
          const r = btn.current!.getBoundingClientRect()
          setPos({ top: r.bottom + 4, right: window.innerWidth - r.right })
        }}
      >
        + {label}
      </button>
      {pos &&
        createPortal(
          <div className="prop-menu" style={{ top: pos.top, right: pos.right }}>
            {options.map((o) => (
              <button
                key={o.key}
                onClick={() => {
                  setPos(null)
                  onPick(o.key)
                }}
              >
                {o.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}

function SectionView({
  section: s,
  onUpdate,
  onEntry,
  onMove,
  columnButtons,
  breakId,
}: {
  section: Section
  onUpdate: (fn: (s: Section) => Section | null) => void
  onEntry: (eid: string, patch: Partial<Entry>) => void
  onMove: (idx: number, dir: -1 | 1) => void
  columnButtons: (id: string) => ReactNode
  breakId: string | null
}) {
  const brk = (id: string) => (id === breakId ? ' col-break' : '')
  const t = useT()
  const bulleted = isBulleted(s.kind)
  const addEntry = () =>
    onUpdate((sec) => ({ ...sec, entries: [...sec.entries, bulleted ? newEntry('', 'New effect.') : newEntry()] }))

  const entryControls = (e: Entry, i: number) => (
    <Controls>
      <button title={t.moveUp} disabled={i === 0} onClick={() => onMove(i, -1)}>↑</button>
      <button title={t.moveDown} disabled={i === s.entries.length - 1} onClick={() => onMove(i, 1)}>↓</button>
      {columnButtons(e.id)}
      <button
        title={t.duplicate}
        onClick={() =>
          onUpdate((sec) => {
            const entries = [...sec.entries]
            entries.splice(i + 1, 0, { ...e, id: uid() })
            return { ...sec, entries }
          })
        }
      >⧉</button>
      <button title={t.remove} onClick={() => onUpdate((sec) => ({ ...sec, entries: sec.entries.filter((x) => x.id !== e.id) }))}>✕</button>
    </Controls>
  )

  // Rendered flat (no wrapper) so CSS columns never split a container; each child avoids breaks.
  return (
    <>
      {s.kind !== 'traits' && (
        <h3 className={`sb-section-title sb-block${brk(s.id)}`} data-blk={s.id}>
          <Editable value={s.title} onChange={(title) => onUpdate((sec) => ({ ...sec, title }))} />
          <Controls>
            {columnButtons(s.id)}
            <button title={t.addEntry} onClick={addEntry}>＋</button>
            <button title={t.removeSection} onClick={() => onUpdate(() => null)}>✕</button>
          </Controls>
        </h3>
      )}
      {(s.intro || s.kind === 'legendary' || bulleted || s.kind === 'mythic') && (
        <p className={`sb-intro sb-block ${s.intro.trim() ? '' : 'no-export'}`}>
          <Editable value={s.intro} multiline rich placeholder="Intro text…" onChange={(intro) => onUpdate((sec) => ({ ...sec, intro }))} />
        </p>
      )}
      {s.entries.map((e, i) =>
        bulleted ? (
          <div key={e.id} className={`sb-entry sb-bullet sb-block${brk(e.id)}`} data-blk={e.id}>
            {entryControls(e, i)}
            {e.name && (
              <>
                <span className="sb-entry-name">
                  <Editable value={e.name} onChange={(name) => onEntry(e.id, { name })} />
                </span>{' '}
              </>
            )}
            <Editable value={e.text} multiline rich onChange={(text) => onEntry(e.id, { text })} />
          </div>
        ) : (
          <p key={e.id} className={`sb-entry sb-block${brk(e.id)}`} data-blk={e.id}>
            {entryControls(e, i)}
            <span className="sb-entry-name">
              <Editable value={e.name} placeholder="Name" onChange={(name) => onEntry(e.id, { name })} />
              {e.name.trim() ? '.' : ''}
            </span>{' '}
            <Editable value={e.text} multiline rich onChange={(text) => onEntry(e.id, { text })} />
          </p>
        ),
      )}
      {(s.outro || bulleted) && (
        <p className={`sb-intro sb-block ${s.outro.trim() ? '' : 'no-export'}`}>
          <Editable value={s.outro} multiline rich placeholder="Closing text…" onChange={(outro) => onUpdate((sec) => ({ ...sec, outro }))} />
        </p>
      )}
      <div className="sb-add-entry-row no-export">
        <div className="sb-add-entry">
          <button onClick={addEntry}>＋ {t.addEntry}{s.kind === 'traits' ? ' trait' : ''}</button>
        </div>
      </div>
    </>
  )
}
