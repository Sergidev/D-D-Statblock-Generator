// Data and helpers for the stat-line pickers (saves, skills, damage, conditions, senses, languages).
import type { AbilityKey, Monster } from '../types'
import { mod, profBonus } from './util'

export const SAVE_ABILS: { key: AbilityKey; label: string }[] = [
  { key: 'str', label: 'Str' },
  { key: 'dex', label: 'Dex' },
  { key: 'con', label: 'Con' },
  { key: 'int', label: 'Int' },
  { key: 'wis', label: 'Wis' },
  { key: 'cha', label: 'Cha' },
]

export const SKILLS: { name: string; abil: AbilityKey }[] = [
  { name: 'Acrobatics', abil: 'dex' },
  { name: 'Animal Handling', abil: 'wis' },
  { name: 'Arcana', abil: 'int' },
  { name: 'Athletics', abil: 'str' },
  { name: 'Deception', abil: 'cha' },
  { name: 'History', abil: 'int' },
  { name: 'Insight', abil: 'wis' },
  { name: 'Intimidation', abil: 'cha' },
  { name: 'Investigation', abil: 'int' },
  { name: 'Medicine', abil: 'wis' },
  { name: 'Nature', abil: 'int' },
  { name: 'Perception', abil: 'wis' },
  { name: 'Performance', abil: 'cha' },
  { name: 'Persuasion', abil: 'cha' },
  { name: 'Religion', abil: 'int' },
  { name: 'Sleight of Hand', abil: 'dex' },
  { name: 'Stealth', abil: 'dex' },
  { name: 'Survival', abil: 'wis' },
]

export const DAMAGE_TYPES = [
  'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic',
  'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder',
]
export const DAMAGE_PHRASES = [
  'bludgeoning, piercing, and slashing from nonmagical attacks',
  "bludgeoning, piercing, and slashing from nonmagical attacks that aren't silvered",
  "bludgeoning, piercing, and slashing from nonmagical attacks that aren't adamantine",
  'damage from spells',
]
export const CONDITIONS = [
  'blinded', 'charmed', 'deafened', 'exhaustion', 'frightened', 'grappled', 'incapacitated',
  'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious',
]
export const SENSES = ['blindsight', 'darkvision', 'tremorsense', 'truesight']
export const RANGES = [10, 30, 60, 90, 120]
export const LANGUAGES = [
  'Common', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc',
  'Abyssal', 'Celestial', 'Draconic', 'Deep Speech', 'Infernal', 'Primordial', 'Sylvan', 'Undercommon',
  'Aquan', 'Auran', 'Ignan', 'Terran',
]
export const LANGUAGE_PHRASES = [
  'understands the languages it knew in life but can’t speak',
  'understands the languages of its creator but can’t speak',
  'all',
]

const norm = (s: string) => s.trim().toLowerCase().replace(/[’']/g, "'")
const same = (a: string, b: string) => norm(a) === norm(b)

/** Split a comma list ("a, b, and c") into trimmed items. */
export const splitList = (v: string) =>
  v.split(/\s*,\s*(?:and\s+)?/).map((s) => s.trim()).filter((s) => s && s !== '—')

// ---- Saving throws & skills: stored as live shortcuts ("Dex [DEX ATK]") so they follow ability/CR changes.

export type Prof = 0 | 1 | 2
const itemFor = (items: string[], name: string) => items.find((it) => norm(it).startsWith(norm(name) + ' '))

/** Proficiency level of a save/skill. Plain numbers from presets ("Stealth +6") are read against the stats. */
export function profOf(value: string, name: string, m?: Monster, abil?: AbilityKey): Prof {
  const it = itemFor(splitList(value), name)
  if (!it) return 0
  if (/\bEXP\b/i.test(it)) return 2
  const n = /([+\-−])\s*(\d+)\s*$/.exec(it)
  if (n && m && abil && !/\bATK\b/i.test(it)) {
    const bonus = (n[1] === '+' ? 1 : -1) * Number(n[2])
    if (bonus >= mod(m.abilities[abil]) + 2 * profBonus(m.cr)) return 2
  }
  return 1
}

/** Set one save/skill to a proficiency level, keeping the canonical order and any hand-written items. */
export function setProf(value: string, order: { name: string; abil: AbilityKey }[], name: string, level: Prof) {
  const items = splitList(value)
  const known = new Map<string, string>()
  const custom: string[] = []
  for (const it of items) {
    const o = order.find((x) => norm(it).startsWith(norm(x.name) + ' '))
    if (o) known.set(o.name, it)
    else custom.push(it)
  }
  const target = order.find((x) => x.name === name)!
  if (level === 0) known.delete(name)
  else known.set(name, `${name} [${target.abil.toUpperCase()} ${level === 2 ? 'EXP' : 'ATK'}]`)
  return [...order.filter((x) => known.has(x.name)).map((x) => known.get(x.name)!), ...custom].join(', ')
}
export const SAVE_ORDER = SAVE_ABILS.map((s) => ({ name: s.label, abil: s.key }))

export function bonusFor(m: Monster, abil: AbilityKey, level: Prof) {
  return mod(m.abilities[abil]) + level * profBonus(m.cr)
}

// ---- Generic toggle list (conditions, languages, simple senses)

export function hasItem(value: string, item: string) {
  return splitList(value).some((it) => same(it, item))
}
export function toggleItem(value: string, item: string, order?: string[]) {
  const items = splitList(value)
  const next = items.some((it) => same(it, item)) ? items.filter((it) => !same(it, item)) : [...items, item]
  if (order) {
    const idx = (s: string) => {
      const i = order.findIndex((o) => same(o, s))
      return i < 0 ? 999 : i
    }
    next.sort((a, b) => idx(a) - idx(b))
  }
  return next.join(', ')
}

// ---- Damage lists: "fire, poison; bludgeoning, piercing, and slashing from nonmagical attacks"

function parseDamage(value: string) {
  const types = new Set<string>()
  const groups: string[] = []
  for (const g of value.split(/\s*;\s*/).map((s) => s.trim()).filter((s) => s && s !== '—')) {
    const parts = splitList(g)
    if (parts.length && parts.every((p) => DAMAGE_TYPES.includes(norm(p)))) parts.forEach((p) => types.add(norm(p)))
    else groups.push(g)
  }
  return { types, groups }
}
function buildDamage(types: Set<string>, groups: string[]) {
  const simple = DAMAGE_TYPES.filter((t) => types.has(t)).join(', ')
  return [simple, ...groups].filter(Boolean).join('; ')
}
export function hasDamage(value: string, entry: string) {
  const { types, groups } = parseDamage(value)
  return DAMAGE_TYPES.includes(entry) ? types.has(entry) : groups.some((g) => same(g, entry))
}
export function toggleDamage(value: string, entry: string) {
  const { types, groups } = parseDamage(value)
  if (DAMAGE_TYPES.includes(norm(entry))) {
    const t = norm(entry)
    if (types.has(t)) types.delete(t)
    else types.add(t)
    return buildDamage(types, groups)
  }
  const i = groups.findIndex((g) => same(g, entry))
  return buildDamage(types, i >= 0 ? groups.filter((_, j) => j !== i) : [...groups, entry.trim()])
}
export const damageCustom = (value: string) =>
  parseDamage(value).groups.filter((g) => !DAMAGE_PHRASES.some((p) => same(p, g)))

// ---- Senses: "darkvision 60 ft., passive Perception 10" (passive Perception is computed)

export function passivePerception(m: Monster) {
  const items = splitList(m.props.skills ?? '')
  const it = items.find((x) => norm(x).startsWith('perception '))
  if (!it) return 10 + mod(m.abilities.wis)
  if (/\bEXP\b/i.test(it)) return 10 + mod(m.abilities.wis) + 2 * profBonus(m.cr)
  if (/\bATK\b/i.test(it)) return 10 + mod(m.abilities.wis) + profBonus(m.cr)
  const n = /([+\-−])\s*(\d+)/.exec(it)
  return n ? 10 + (n[1] === '+' ? 1 : -1) * Number(n[2]) : 10 + mod(m.abilities.wis)
}

export function parseSenses(value: string) {
  const ranges: Record<string, number> = {}
  const custom: string[] = []
  for (const it of splitList(value)) {
    if (/^passive perception/i.test(it)) continue
    const sm = /^(blindsight|darkvision|tremorsense|truesight)\s+(\d+)\s*ft\.?(.*)$/i.exec(it)
    if (sm && !sm[3].trim()) ranges[sm[1].toLowerCase()] = Number(sm[2])
    else custom.push(it)
  }
  return { ranges, custom }
}
export function buildSenses(ranges: Record<string, number>, custom: string[], pp: number) {
  return [
    ...SENSES.filter((s) => ranges[s]).map((s) => `${s} ${ranges[s]} ft.`),
    ...custom,
    `passive Perception ${pp}`,
  ].join(', ')
}

/** Keep "passive Perception N" in sync when the stats behind it change (only if it was in sync before). */
export function syncPassive(prev: Monster, next: Monster): Monster {
  const before = passivePerception(prev)
  const after = passivePerception(next)
  if (before === after) return next
  const re = new RegExp(`passive Perception ${before}\\b`)
  return re.test(next.senses) ? { ...next, senses: next.senses.replace(re, `passive Perception ${after}`) } : next
}

// ---- Languages: telepathy is kept last

export function parseTelepathy(value: string) {
  const t = /telepathy\s+(\d+)\s*ft\.?/i.exec(value)
  return t ? Number(t[1]) : 0
}
export function setTelepathy(value: string, range: number) {
  const items = splitList(value).filter((it) => !/^telepathy\b/i.test(it))
  if (range) items.push(`telepathy ${range} ft.`)
  return items.join(', ')
}

// ---- Hit points: "10d12+80" → "145 (10d12 + 80)"

export function normalizeHp(input: string, conMod: number): string {
  const v = input.trim()
  const m = /^(\d+\s*(?=\())?\(?\s*(\d+)\s*d\s*(\d+)\s*(?:([+\-−])\s*(\d+))?\s*\)?$/i.exec(v)
  if (!m) return input
  const count = Number(m[2])
  const sides = Number(m[3])
  if (!count || !sides) return input
  // No modifier typed: bare dice get the usual Constitution bonus per die; "7 (2d6)" stays as written.
  const bonus = m[4] ? (m[4] === '+' ? 1 : -1) * Number(m[5]) : m[1] ? 0 : conMod * count
  const avg = Math.max(1, Math.floor((count * (sides + 1)) / 2) + bonus)
  const b = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` − ${Math.abs(bonus)}`
  return `${avg} (${count}d${sides}${b})`
}
