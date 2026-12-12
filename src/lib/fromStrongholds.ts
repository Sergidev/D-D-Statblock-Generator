// Reads creatures sent from Strongholds & Wyverns (its NPC/creature JSON, as in its
// "globalNpcs" export) and turns them into this app's Monster.
import { ABILITY_KEYS, SECTION_ORDER } from '../types'
import type { AbilityKey, Entry, Monster, Section, SectionKind } from '../types'
import { SECTION_TEMPLATES } from '../data/library'
import { toShortcut } from './template'
import { DEFAULT_TITLES, uid } from './util'

type Obj = Record<string, unknown>

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim())
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

/**
 * The creature inside whatever Strongholds & Wyverns sent: a full export (its creatures can sit in
 * globalNpcs, npcs or any other list), a list, a wrapper like { npc } / { creature }, or one creature.
 */
export function pickStrongholdsCreature(data: unknown, depth = 0): Obj | null {
  if (isStrongholdsCreature(data)) return data as Obj
  if (depth > 3) return null
  if (Array.isArray(data)) {
    for (const x of data) {
      const found = pickStrongholdsCreature(x, depth + 1)
      if (found) return found
    }
    return null
  }
  if (!isObj(data)) return null
  // Likely places first, then every other object or list.
  const keys = ['globalNpcs', 'npcs', 'creatures', 'npc', 'creature', 'monster', 'data', 'payload']
  for (const k of [...keys, ...Object.keys(data).filter((k) => !keys.includes(k))]) {
    const v = data[k]
    if (v && typeof v === 'object') {
      const found = pickStrongholdsCreature(v, depth + 1)
      if (found) return found
    }
  }
  return null
}

const CREATURE_KEYS = ['stats', 'abilities', 'abilityScores', 'actionsList', 'actions', 'ac', 'hp', 'maxHp', 'cr', 'creatureType', 'isCreature']

function isStrongholdsCreature(d: unknown): boolean {
  if (!isObj(d) || typeof d.name !== 'string' || !d.name.trim()) return false
  // Our own save files ({ monster: { sections } }) are handled elsewhere.
  if (Array.isArray(d.sections)) return false
  return CREATURE_KEYS.filter((k) => k in d).length >= 2
}

/** True for Strongholds & Wyverns JSON (so "Load JSON" accepts its export files too). */
export const isStrongholds = (data: unknown) => pickStrongholdsCreature(data) !== null

const KIND: Record<string, SectionKind> = {
  trait: 'traits',
  traits: 'traits',
  action: 'actions',
  actions: 'actions',
  bonus: 'bonus',
  bonusaction: 'bonus',
  'bonus action': 'bonus',
  reaction: 'reactions',
  reactions: 'reactions',
  legendary: 'legendary',
  mythic: 'mythic',
  lair: 'lair',
  regional: 'regional',
}

const HEADINGS: Record<string, SectionKind> = {
  'legendary actions': 'legendary',
  'mythic actions': 'mythic',
  'lair actions': 'lair',
  'regional effects': 'regional',
  'bonus actions': 'bonus',
  reactions: 'reactions',
}

/** Intro and outro paragraphs per section, from the creature's "notes" ("Legendary Actions\n<intro>\n<outro>"). */
function sectionTexts(notes: string) {
  const out: Partial<Record<SectionKind, { intro: string; outro: string }>> = {}
  for (const block of notes.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    const kind = lines.length ? HEADINGS[lines[0].toLowerCase().replace(/:$/, '')] : undefined
    if (!kind) continue
    out[kind] = { intro: lines[1] ?? '', outro: lines.slice(2).join(' ') }
  }
  return out
}

const NUM_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

/** Average of "2d6" plus a bonus like "+4": 11. NaN when the dice can't be read. */
function average(dice: string, bonus = '') {
  const m = /^(\d*)d(\d+)$/i.exec(dice.replace(/\s/g, ''))
  if (!m) return NaN
  const n = Number(m[1] || 1)
  const b = Number(bonus.replace(/\s/g, '').replace('−', '-')) || 0
  return Math.max(1, Math.floor((n * (Number(m[2]) + 1)) / 2 + b))
}

/** "5 (1d6 + 2) piercing damage"; falls back to the raw dice when they can't be averaged. */
function damage(dice: string, bonus: string, type: string) {
  const b = bonus.replace(/\s/g, '')
  const avg = average(dice, b)
  const formula = b && Number(b) ? `${dice} ${Number(b) < 0 ? '−' : '+'} ${Math.abs(Number(b))}` : dice
  return `${Number.isFinite(avg) ? `${avg} (${formula})` : formula} ${type.toLowerCase()} damage`.replace(/\s+/g, ' ')
}

const RANGED_NAME = /\b(bow|crossbow|sling|dart|blowgun|net|shot|bolt|ray|arrow|spit)\b/i

/** True when an action's notes are only weapon properties ("Light, Loading, Range 30/120"), not a description. */
const onlyProperties = (notes: string) => !!notes && !/hit:|attack|saving throw|damage|\. [A-Z]/i.test(notes)

/** SRD-style text for an attack that came as fields (bonus, dice, type, range) without a written description. */
function attackText(a: Obj) {
  const bonus = str(a.attackBonus)
  const dice = str(a.damageDice)
  if (!bonus && !dice) return ''
  const notes = str(a.notes)
  const where = `${str(a.range)} ${notes}`
  const range = /range\s*(\d+(?:\s*\/\s*\d+)?)/i.exec(where)?.[1]?.replace(/\s/g, '')
  const reach = /reach\s*(\d+)/i.exec(where)?.[1]
  const thrown = /thrown/i.test(notes)
  const ranged = !thrown && (!!range || RANGED_NAME.test(str(a.name))) && !reach
  const parts: string[] = []
  if (bonus) {
    const kind = thrown && range ? 'Melee or Ranged Weapon Attack' : ranged ? 'Ranged Weapon Attack' : 'Melee Weapon Attack'
    const span = thrown && range ? `reach ${reach ?? 5} ft. or range ${range} ft.` : ranged ? (range ? `range ${range} ft.` : '') : `reach ${reach ?? 5} ft.`
    const sign = /^[+−-]/.test(bonus) ? bonus : `+${bonus}`
    parts.push(`${kind}: ${sign} to hit${span ? `, ${span}` : ''}, one target.`)
  }
  if (dice) {
    const extra = str(a.secondaryDamageDice) ? ` plus ${damage(str(a.secondaryDamageDice), '', str(a.secondaryDamageType))}` : ''
    parts.push(`Hit: ${damage(dice, str(a.damageBonus), str(a.damageType))}${extra}.`)
  }
  if (str(a.saveDc)) {
    const abil = ABILITY_KEYS.find((k) => str(a.saveAbility).toLowerCase().startsWith(k))
    parts.push(`The target must succeed on a DC ${str(a.saveDc)} ${abil ? cap(FULL[abil]) : str(a.saveAbility)} saving throw.`)
  }
  return parts.join(' ')
}

// Challenge rating from hit points and damage per round, as the usual monster-building table does
// (used only when the creature arrives without one). [CR, max HP, max damage per round]
const CR_TABLE: [string, number, number][] = [
  ['0', 6, 1], ['1/8', 35, 3], ['1/4', 49, 5], ['1/2', 70, 8], ['1', 85, 14], ['2', 100, 20], ['3', 115, 26],
  ['4', 130, 32], ['5', 145, 38], ['6', 160, 44], ['7', 175, 50], ['8', 190, 56], ['9', 205, 62], ['10', 220, 68],
  ['11', 235, 74], ['12', 250, 80], ['13', 265, 86], ['14', 280, 92], ['15', 295, 98], ['16', 310, 104],
  ['17', 325, 110], ['18', 340, 116], ['19', 355, 122], ['20', 400, 140], ['21', 445, 158], ['22', 490, 176],
  ['23', 535, 194], ['24', 580, 212], ['25', 625, 230], ['26', 670, 248], ['27', 715, 266], ['28', 760, 284],
  ['29', 805, 302], ['30', 850, 320],
]
function estimateCr(hp: number, dpr: number) {
  const idx = (v: number, col: 1 | 2) => {
    const i = CR_TABLE.findIndex((r) => v <= r[col])
    return i < 0 ? CR_TABLE.length - 1 : i
  }
  return CR_TABLE[Math.round((idx(hp, 1) + idx(dpr, 2)) / 2)][0]
}

function entryName(a: Obj, kind: SectionKind) {
  let name = str(a.name)
  const recharge = str(a.recharge)
  if (recharge && !name.includes('(')) name += ` (${recharge})`
  const cost = Number(a.legendaryCost)
  if (kind === 'legendary' && cost > 1 && !/costs?\s+\d/i.test(name)) name += ` (Costs ${cost} Actions)`
  return name
}

/** "Skills: Arcana +23\nLanguages: All" style fields, split into labelled parts. */
function labelled(text: string) {
  const out: Record<string, string> = {}
  for (const line of text.split('\n')) {
    const m = /^\s*([A-Za-z ]+):\s*(.*)$/.exec(line)
    if (m) out[m[1].trim().toLowerCase()] = m[2].trim()
    else if (line.trim()) out[''] = [out[''], line.trim()].filter(Boolean).join(', ')
  }
  return out
}

const FULL: Record<AbilityKey, string> = { str: 'strength', dex: 'dexterity', con: 'constitution', int: 'intelligence', wis: 'wisdom', cha: 'charisma' }

/** A score stored as 14, "14", or { score: 14 }, under "str", "STR" or "strength". */
function abilityScore(stats: Obj, k: AbilityKey) {
  const v = stats[k] ?? stats[k.toUpperCase()] ?? stats[FULL[k]] ?? stats[cap(FULL[k])]
  const n = Number(isObj(v) ? (v.score ?? v.value) : v)
  return Number.isFinite(n) && n > 0 ? n : 10
}

/** Text value that may also arrive as a number, a list, or { value }. */
const text = (v: unknown): string =>
  Array.isArray(v) ? v.map(text).filter(Boolean).join(', ') : isObj(v) ? text(v.value ?? v.text ?? v.name ?? '') : str(v)

/** "Name: text" / "Name (…) - text" paragraphs, for creatures whose abilities only exist as one text field. */
function entriesFromText(block: string): Entry[] {
  return block
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = /^([^.:\n]{1,80}?)(?:\s*\([^)]*\))?\s*(?::|\.|\s-\s)\s*([\s\S]+)$/.exec(p)
      return { id: uid(), name: m ? m[1].trim() : '', text: m ? m[2].trim() : p }
    })
}

export function fromStrongholds(d: Obj): Monster {
  const stats = [d.stats, d.abilities, d.abilityScores].find(isObj) ?? {}
  const abilities = Object.fromEntries(
    ABILITY_KEYS.map((k) => [k, abilityScore(stats, k)]),
  ) as Record<AbilityKey, number>

  const saves = isObj(d.savingThrows) ? d.savingThrows : {}
  const saveText =
    typeof d.savingThrows === 'string'
      ? d.savingThrows.replace(/^saving throws:\s*/i, '')
      : ABILITY_KEYS.filter((k) => Number.isFinite(Number(saves[k])) && saves[k] !== '' && saves[k] !== null)
          .map((k) => `${cap(k)} ${signed(Number(saves[k]))}`)
          .join(', ')

  const skillField = labelled(isObj(d.skills) ? Object.entries(d.skills).map(([k, v]) => `${cap(k)} ${signed(Number(v))}`).join(', ') : text(d.skills))
  const skills = skillField.skills ?? skillField[''] ?? ''
  const languages = text(d.languages) || skillField.languages || '—'
  const senses = text(d.senses) || skillField.senses || ''

  const type = str(d.creatureType)
  const meta = [str(d.size), type && lowerFirst(type)].filter(Boolean).join(' ') + (str(d.alignment) ? `, ${str(d.alignment).toLowerCase()}` : '')

  const hp = text(d.maxHp) || text(d.hp) || text(d.hitPoints) || '1'
  const hitDice = str(d.hitDice)

  // Sections, in the order this app shows them.
  const texts = sectionTexts(str(d.notes))
  const grouped = new Map<SectionKind, Entry[]>()
  const actions = (Array.isArray(d.actionsList) ? d.actionsList : Array.isArray(d.actions) ? d.actions : []).filter(isObj)
  for (const a of actions) {
    const kind = KIND[str(a.actionType).toLowerCase()] ?? 'actions'
    const notes = str(a.notes) || str(a.description)
    // Attacks whose notes only list weapon properties get a full attack line built from their fields.
    const text = (onlyProperties(notes) && attackText(a)) || notes || attackText(a)
    const list = grouped.get(kind) ?? []
    list.push({ id: uid(), name: entryName(a, kind), text })
    grouped.set(kind, list)
  }
  // "Multiattack: 2 attacks" can sit in the skills field; it belongs at the top of the actions.
  const multi = skillField.multiattack
  const actionList = grouped.get('actions') ?? []
  if (multi && !actionList.some((e) => /^multiattack/i.test(e.name))) {
    const n = /^(\d+)\s+attacks?\b/i.exec(multi)
    const sentence = n ? `[MON] makes ${NUM_WORDS[Number(n[1])] ?? n[1]} attacks.` : cap(multi.replace(/\.?$/, '.'))
    grouped.set('actions', [{ id: uid(), name: 'Multiattack', text: sentence }, ...actionList])
  }
  // Creatures with no ability list but a plain "actions" text get one entry per paragraph.
  if (!actions.length && typeof d.actions === 'string' && d.actions.trim()) grouped.set('actions', entriesFromText(d.actions))
  const legendaryCount = Number(d.legendaryActionsCount) || 3
  const sections: Section[] = SECTION_ORDER.filter((k) => grouped.has(k) || k === 'traits' || k === 'actions').map((kind) => {
    const tpl = SECTION_TEMPLATES[kind]
    const own = texts[kind]
    let intro = own?.intro ?? (tpl ? toShortcut(tpl.intro) : '')
    if (!own && kind === 'legendary') intro = intro.replace('can take 3 legendary', `can take ${legendaryCount} legendary`)
    const outro = own ? own.outro : ''
    return { id: uid(), kind, title: kind === 'traits' ? '' : DEFAULT_TITLES[kind], intro, outro, entries: grouped.get(kind) ?? [] }
  })

  // Missing CR: estimate it from hit points and the damage the creature deals per round.
  let cr = text(d.cr) || text(d.challenge)
  if (!cr) {
    const attacks = actions.map((a) => average(str(a.damageDice), str(a.damageBonus)) + (average(str(a.secondaryDamageDice)) || 0)).filter(Number.isFinite)
    const best = attacks.length ? Math.max(...attacks) : 0
    const count = Number(/^(\d+)/.exec(multi ?? '')?.[1]) || 1
    cr = estimateCr(Number.parseInt(hp, 10) || 1, best * count)
  }

  const alias = Array.isArray(d.aliases) ? str(d.aliases[0]) : ''
  const name = str(d.name) || 'Creature'
  return {
    name,
    ...(alias && alias !== name ? { shortName: alias, properName: /^[A-Z]/.test(alias) } : {}),
    meta: meta || 'Medium creature, unaligned',
    ac: text(d.ac) || text(d.armorClass) || '10',
    hp: hitDice && !hp.includes('(') ? `${hp} (${hitDice})` : hp,
    speed: (text(d.speed) || '30 ft.').replace(/\bft\b(?!\.)/g, 'ft.'),
    abilities,
    props: {
      ...(saveText ? { saves: saveText } : {}),
      ...(skills ? { skills } : {}),
      ...(text(d.damageVulnerabilities) ? { vulnerabilities: text(d.damageVulnerabilities) } : {}),
      ...(text(d.damageResistances) ? { resistances: text(d.damageResistances) } : {}),
      ...(text(d.damageImmunities) ? { immunities: text(d.damageImmunities) } : {}),
      ...(text(d.conditionImmunities) ? { conditionImmunities: text(d.conditionImmunities) } : {}),
    },
    senses: senses || `passive Perception ${10 + Math.floor((abilities.wis - 10) / 2)}`,
    languages,
    cr,
    sections,
  }
}

/** A picture Strongholds & Wyverns sent along with the creature, if any. */
export function strongholdsImage(data: unknown, creature: Obj): string | null {
  const fromPayload = isObj(data) && isObj(data.token) ? str(data.token.source) : ''
  const own = str(creature.imageUrl) || str(creature.image) || str(creature.portrait) || str(creature.tokenUrl)
  const src = fromPayload || own
  // Only embedded images: a picture from another site can't be drawn into the token and exported.
  return /^data:image\//.test(src) ? src : null
}

const KINDS: SectionKind[] = ['traits', 'actions', 'bonus', 'reactions', 'legendary', 'mythic', 'lair', 'regional']

/**
 * Tidies a monster in this app's own format that another app built by hand (numbers where we keep
 * text, missing fields, sections without intro/outro), so the editor never meets a wrong type.
 */
export function normalizeMonster(raw: Obj, base: Monster): Monster {
  const s = (k: string, fallback: string) => text(raw[k]) || fallback
  const props: Monster['props'] = {}
  if (isObj(raw.props)) for (const [k, v] of Object.entries(raw.props)) if (text(v)) props[k as keyof Monster['props']] = text(v)
  const stats = isObj(raw.abilities) ? raw.abilities : {}
  const sections: Section[] = (Array.isArray(raw.sections) ? raw.sections : []).filter(isObj).map((sec) => {
    const kind = KINDS.includes(sec.kind as SectionKind) ? (sec.kind as SectionKind) : 'actions'
    return {
      id: str(sec.id) || uid(),
      kind,
      title: typeof sec.title === 'string' ? sec.title : kind === 'traits' ? '' : DEFAULT_TITLES[kind],
      intro: str(sec.intro),
      outro: str(sec.outro),
      entries: (Array.isArray(sec.entries) ? sec.entries : []).filter(isObj).map((e) => ({ id: str(e.id) || uid(), name: str(e.name), text: str(e.text) })),
    }
  })
  // "Multiattack: 2 attacks" sent as a skill belongs at the top of the actions.
  const multi = /^\s*multiattack:\s*(.+)$/im.exec(props.skills ?? '')
  if (multi) {
    props.skills = props.skills!.replace(multi[0], '').trim().replace(/^,\s*|,\s*$/g, '') || undefined
    if (!props.skills) delete props.skills
    let actions = sections.find((x) => x.kind === 'actions')
    if (!actions) {
      actions = { id: uid(), kind: 'actions', title: DEFAULT_TITLES.actions, intro: '', outro: '', entries: [] }
      sections.push(actions)
    }
    if (!actions.entries.some((e) => /^multiattack/i.test(e.name))) {
      const n = /^(\d+)\s+attacks?\b/i.exec(multi[1].trim())
      const sentence = n ? `[MON] makes ${NUM_WORDS[Number(n[1])] ?? n[1]} attacks.` : cap(multi[1].trim().replace(/\.?$/, '.'))
      actions.entries.unshift({ id: uid(), name: 'Multiattack', text: sentence })
    }
  }
  sections.sort((a, b) => SECTION_ORDER.indexOf(a.kind) - SECTION_ORDER.indexOf(b.kind))
  return {
    ...base,
    name: s('name', base.name),
    ...(raw.shortName ? { shortName: str(raw.shortName) } : {}),
    ...(typeof raw.properName === 'boolean' ? { properName: raw.properName } : {}),
    meta: s('meta', base.meta),
    ac: s('ac', base.ac),
    hp: s('hp', base.hp),
    speed: s('speed', base.speed).replace(/\bft\b(?!\.)/g, 'ft.'),
    abilities: Object.fromEntries(ABILITY_KEYS.map((k) => [k, abilityScore(stats, k)])) as Record<AbilityKey, number>,
    props,
    senses: s('senses', `passive Perception ${10 + Math.floor((abilityScore(stats, 'wis') - 10) / 2)}`),
    languages: s('languages', '—'),
    cr: s('cr', base.cr),
    ...(typeof raw.profBonus === 'number' ? { profBonus: raw.profBonus } : {}),
    ...(typeof raw.columnBreak === 'string' ? { columnBreak: raw.columnBreak } : {}),
    sections: sections.length ? sections : base.sections,
  }
}
