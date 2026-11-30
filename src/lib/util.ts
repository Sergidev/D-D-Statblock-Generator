import type { Entry, Monster, Section, SectionKind } from '../types'
import { SECTION_ORDER } from '../types'

let counter = 0
export const uid = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const mod = (score: number) => Math.floor((score - 10) / 2)
export const fmtMod = (score: number) => {
  const m = mod(score)
  return m >= 0 ? `+${m}` : `−${Math.abs(m)}`
}

const XP: Record<string, number> = {
  '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100,
  '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900, '11': 7200,
  '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000,
  '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000,
  '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000,
}

export const crToNumber = (cr: string) => {
  const c = cr.trim()
  if (c.includes('/')) {
    const [a, b] = c.split('/').map(Number)
    return b ? a / b : 0
  }
  return Number(c) || 0
}

/** Official table up to CR 30; beyond that the last step (+20,000 XP per CR) continues up to CR 99. */
export const xpFor = (cr: string): number | undefined => {
  const c = cr.trim()
  if (XP[c] !== undefined) return XP[c]
  const n = Number(c)
  // Above CR 30: a cubic fitted to the official CR 1–30 table, rounded to the nearest 1,000.
  if (Number.isInteger(n) && n > 30 && n <= 99)
    return Math.round((15.21 * n ** 3 - 398.29 * n ** 2 + 3676.66 * n - 6421.94) / 1000) * 1000
  return undefined
}
export const profBonus = (cr: string) => Math.max(2, Math.floor((Math.max(crToNumber(cr), 1) - 1) / 4) + 2)
/** The monster's proficiency bonus: the hand-set one if any, else the one its CR gives. */
export const monsterProf = (m: { cr: string; profBonus?: number }) => m.profBonus ?? profBonus(m.cr)

export const challengeText = (cr: string) => {
  const xp = xpFor(cr)
  return xp !== undefined ? `${cr.trim()} (${xp.toLocaleString('en-US')} XP)` : cr
}

export const DEFAULT_TITLES: Record<SectionKind, string> = {
  traits: '',
  actions: 'Actions',
  bonus: 'Bonus Actions',
  reactions: 'Reactions',
  legendary: 'Legendary Actions',
  mythic: 'Mythic Actions',
  lair: 'Lair Actions',
  regional: 'Regional Effects',
}

export const isBulleted = (kind: SectionKind) => kind === 'lair' || kind === 'regional'

/** "Goblin" -> "the goblin"; keeps proper names (heuristic: multi-word capitalized names) */
export const theName = (name: string) => {
  const n = name.trim()
  if (!n) return 'the creature'
  return `the ${n.toLowerCase()}`
}

export const fillName = (text: string, monsterName: string) => {
  const the = theName(monsterName)
  const The = the.charAt(0).toUpperCase() + the.slice(1)
  return text.replace(/\{The\}/g, The).replace(/\{the\}/g, the)
}

export const newEntry = (name = 'New Feature', text = 'Description.'): Entry => ({ id: uid(), name, text })

export const newSection = (kind: SectionKind, partial: Partial<Section> = {}): Section => ({
  id: uid(),
  kind,
  title: DEFAULT_TITLES[kind],
  intro: '',
  entries: [],
  outro: '',
  ...partial,
})

/** Ensure section exists (inserted in canonical order) and return [monster, sectionId]. */
export const ensureSection = (m: Monster, kind: SectionKind, init?: Partial<Section>): [Monster, string] => {
  const existing = m.sections.find((s) => s.kind === kind)
  if (existing) return [m, existing.id]
  const sec = newSection(kind, init)
  const sections = [...m.sections, sec].sort(
    (a, b) => SECTION_ORDER.indexOf(a.kind) - SECTION_ORDER.indexOf(b.kind),
  )
  return [{ ...m, sections }, sec.id]
}

export const withIds = (m: Monster): Monster => ({
  ...m,
  sections: m.sections.map((s) => ({
    ...s,
    id: s.id || uid(),
    entries: s.entries.map((e) => ({ ...e, id: e.id || uid() })),
  })),
})

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const downloadDataUrl = (dataUrl: string, filename: string) => {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'statblock'
