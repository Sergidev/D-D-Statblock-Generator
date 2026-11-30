// Reads stat blocks saved by other stat block editors (the common "statblock5e" JSON layout,
// usually with a .monster extension) and turns them into this app's Monster.
import type { AbilityKey, Monster, Section, SectionKind } from '../types'
import { mod, newSection, uid } from './util'

type Obj = Record<string, unknown>
type Item = { name?: unknown; desc?: unknown }

const str = (v: unknown, fallback = '') => (v === undefined || v === null ? fallback : String(v))
const num = (v: unknown, fallback = 0) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const title = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bOf\b/g, 'of')
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter((x): x is Obj => !!x && typeof x === 'object') : [])

/** True when the parsed JSON looks like a statblock5e-style monster. */
export function isStatblock5e(data: unknown): boolean {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  const d = data as Obj
  return typeof d.name === 'string' && 'strPoints' in d && 'hitDice' in d
}

const HIT_DIE: Record<string, number> = { tiny: 4, small: 6, medium: 8, large: 10, huge: 12, gargantuan: 20 }

// base AC, max Dex bonus (null = no cap)
const ARMOR: Record<string, [number, number | null]> = {
  'none': [10, null],
  'natural armor': [10, null],
  'mage armor': [10, null],
  'padded': [11, null],
  'leather': [11, null],
  'studded leather': [12, null],
  'hide': [12, 2],
  'chain shirt': [13, 2],
  'scale mail': [14, 2],
  'breastplate': [14, 2],
  'half plate': [15, 2],
  'ring mail': [14, 0],
  'chain mail': [16, 0],
  'splint': [17, 0],
  'plate': [18, 0],
}

function armorClass(d: Obj, dex: number) {
  const name = str(d.armorName, 'none').toLowerCase()
  const shield = num(d.shieldBonus) > 0
  if (name === 'other') return str(d.otherArmorDesc, '10')
  const [base, maxDex] = ARMOR[name] ?? [10, null]
  const dexPart = maxDex === null ? dex : Math.min(dex, maxDex)
  let ac = base + dexPart + (name === 'natural armor' ? num(d.natArmorBonus) : 0) + (shield ? 2 : 0)
  if (name === 'mage armor') {
    const plain = ac
    ac = plain + 3
    return `${plain} (${ac} with mage armor)`
  }
  const parts: string[] = []
  if (name === 'natural armor') parts.push('natural armor')
  else if (name !== 'none') parts.push(name.endsWith('mail') || name === 'breastplate' || name === 'splint' || name === 'plate' || name === 'half plate' ? name : `${name} armor`)
  if (shield) parts.push('shield')
  return parts.length ? `${ac} (${parts.join(', ')})` : String(ac)
}

function crOf(d: Obj) {
  const cr = str(d.cr, '1')
  if (cr !== '*') return cr
  const custom = str(d.customCr).trim()
  return custom.split(/\s+/)[0] || '1'
}

function profOf(d: Obj, cr: string) {
  if (str(d.cr) === '*' && d.customProf !== undefined) return num(d.customProf, 2)
  const n = cr.includes('/') ? 0 : num(cr)
  return Math.max(2, Math.floor((Math.max(n, 1) - 1) / 4) + 2)
}

/** _italic_ -> *italic*; everything else (including [MON]-style shortcuts) is kept. */
const text = (v: unknown) =>
  str(v)
    .replace(/\r/g, '')
    .replace(/(^|[^\w*])_([^_\n]+)_(?![\w])/g, '$1*$2*')
    .trim()

function entries(v: unknown) {
  return list(v)
    .map((e: Item) => ({ id: uid(), name: text(e.name), text: text(e.desc) }))
    .filter((e) => e.name || e.text)
}

export function fromStatblock5e(d: Obj): Monster {
  const scores = {
    str: num(d.strPoints, 10),
    dex: num(d.dexPoints, 10),
    con: num(d.conPoints, 10),
    int: num(d.intPoints, 10),
    wis: num(d.wisPoints, 10),
    cha: num(d.chaPoints, 10),
  } as Record<AbilityKey, number>
  const cr = crOf(d)
  const prof = profOf(d, cr)
  const size = str(d.size, 'medium').toLowerCase()

  // Hit points
  let hp: string
  if (d.customHP) hp = str(d.hpText, '1')
  else {
    const n = Math.max(1, num(d.hitDice, 1))
    const die = HIT_DIE[size] ?? 8
    const bonus = n * mod(scores.con)
    const avg = Math.max(1, Math.floor((n * (die + 1)) / 2) + bonus)
    hp = `${avg} (${n}d${die}${bonus ? (bonus > 0 ? ` + ${bonus}` : ` − ${-bonus}`) : ''})`
  }

  // Speed
  let speed: string
  if (d.customSpeed) speed = str(d.speedDesc, '30 ft.')
  else {
    const parts = [`${num(d.speed, 30)} ft.`]
    for (const [k, label] of [['burrowSpeed', 'burrow'], ['climbSpeed', 'climb'], ['flySpeed', 'fly'], ['swimSpeed', 'swim']] as const) {
      const v = num(d[k])
      if (v > 0) parts.push(`${label} ${v} ft.${label === 'fly' && d.hover ? ' (hover)' : ''}`)
    }
    speed = parts.join(', ')
  }

  const props: Monster['props'] = {}
  const saves = list(d.sthrows)
    .map((s) => str(s.name).toLowerCase().slice(0, 3) as AbilityKey)
    .filter((k) => k in scores)
    .map((k) => `${cap(k)} ${signed(mod(scores[k]) + prof)}`)
  if (saves.length) props.saves = saves.join(', ')

  let perceptionBonus = mod(scores.wis)
  const skills = list(d.skills).map((s) => {
    const name = str(s.name)
    const stat = str(s.stat, 'wis').toLowerCase().slice(0, 3) as AbilityKey
    const expert = /ex/i.test(str(s.note))
    const total = mod(scores[stat] ?? 10) + prof * (expert ? 2 : 1)
    if (name.toLowerCase() === 'perception') perceptionBonus = total
    return `${title(name)} ${signed(total)}`
  })
  if (skills.length) props.skills = skills.join(', ')

  const damage: Record<string, string[]> = { v: [], r: [], i: [] }
  for (const t of [...list(d.damagetypes), ...list(d.specialdamage)]) {
    const kind = str(t.type)
    if (kind in damage) damage[kind].push(str(t.name).toLowerCase())
  }
  // Plain types first, then phrases ("bludgeoning, piercing… from nonmagical attacks") after a semicolon.
  const joinDamage = (a: string[]) => {
    const plain = a.filter((x) => !x.includes(' '))
    const phrases = a.filter((x) => x.includes(' '))
    return [plain.join(', '), ...phrases].filter(Boolean).join('; ')
  }
  if (damage.v.length) props.vulnerabilities = joinDamage(damage.v)
  if (damage.r.length) props.resistances = joinDamage(damage.r)
  if (damage.i.length) props.immunities = joinDamage(damage.i)
  const conditions = list(d.conditions).map((c) => str(c.name).toLowerCase()).filter(Boolean)
  if (conditions.length) props.conditionImmunities = conditions.join(', ')

  // Senses
  const senses: string[] = []
  for (const s of ['blindsight', 'darkvision', 'tremorsense', 'truesight']) {
    const v = num(d[s])
    if (v > 0) senses.push(`${s} ${v} ft.${s === 'blindsight' && d.blind ? ' (blind beyond this radius)' : ''}`)
  }
  senses.push(`passive Perception ${10 + perceptionBonus}`)

  // Languages
  const langs = list(d.languages)
  const speaks = langs.filter((l) => l.speaks !== false).map((l) => str(l.name))
  const understands = langs.filter((l) => l.speaks === false).map((l) => str(l.name))
  const langParts: string[] = []
  if (speaks.length) langParts.push(speaks.join(', '))
  if (understands.length) {
    const but = str(d.understandsBut).trim()
    langParts.push(`understands ${understands.join(', ')}${but ? ` but ${but}` : " but can't speak"}`)
  }
  if (num(d.telepathy) > 0) langParts.push(`telepathy ${num(d.telepathy)} ft.`)

  // Sections
  const sections: Section[] = []
  const add = (kind: SectionKind, items: unknown, on = true, intro = '', outro = '') => {
    const e = entries(items)
    if (!on || (!e.length && !intro)) return
    sections.push({ ...newSection(kind), intro: text(intro), outro: text(outro), entries: e })
  }
  add('traits', d.abilities)
  add('actions', d.actions)
  add('bonus', d.bonusActions)
  add('reactions', d.reactions)
  add('legendary', d.legendaries, !!d.isLegendary, str(d.legendariesDescription))
  add('mythic', d.mythics, !!d.isMythic, str(d.mythicDescription))
  add('lair', d.lairs, !!d.isLair, str(d.lairDescription), str(d.lairDescriptionEnd))
  add('regional', d.regionals, !!d.isRegional, str(d.regionalDescription), str(d.regionalDescriptionEnd))

  const tag = str(d.tag).trim()
  const alignment = str(d.alignment).trim()
  const shortName = str(d.shortName).trim()
  return {
    name: str(d.name, 'Monster'),
    ...(shortName ? { shortName } : {}),
    meta: `${cap(size)} ${str(d.type, 'humanoid').toLowerCase()}${tag ? ` (${tag})` : ''}${alignment ? `, ${alignment}` : ''}`,
    ac: armorClass(d, mod(scores.dex)),
    hp,
    speed,
    abilities: scores,
    props,
    senses: senses.join(', '),
    languages: langParts.join(', ') || '—',
    cr,
    sections,
  }
}
