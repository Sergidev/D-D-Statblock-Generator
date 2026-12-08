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

/** Text for an action that came without a description, built from its attack fields. */
function attackText(a: Obj) {
  const bonus = str(a.attackBonus)
  const dice = str(a.damageDice)
  if (!bonus && !dice) return ''
  const parts: string[] = []
  if (bonus) parts.push(`Weapon Attack: ${bonus} to hit${str(a.range) ? `, ${lowerFirst(str(a.range))}` : ''}, one target.`)
  if (dice) {
    const dmg = `${dice}${str(a.damageBonus)} ${str(a.damageType).toLowerCase()}`.trim()
    const extra = str(a.secondaryDamageDice) ? ` plus ${str(a.secondaryDamageDice)} ${str(a.secondaryDamageType).toLowerCase()}`.trimEnd() : ''
    parts.push(`Hit: ${dmg} damage${extra}.`)
  }
  if (str(a.saveDc)) parts.push(`DC ${str(a.saveDc)} ${str(a.saveAbility)} saving throw.`)
  return parts.join(' ')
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
    const text = str(a.notes) || str(a.description) || attackText(a)
    const list = grouped.get(kind) ?? []
    list.push({ id: uid(), name: entryName(a, kind), text })
    grouped.set(kind, list)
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

  const alias = Array.isArray(d.aliases) ? str(d.aliases[0]) : ''
  const name = str(d.name) || 'Creature'
  return {
    name,
    ...(alias && alias !== name ? { shortName: alias, properName: /^[A-Z]/.test(alias) } : {}),
    meta: meta || 'Medium creature, unaligned',
    ac: text(d.ac) || text(d.armorClass) || '10',
    hp: hitDice && !hp.includes('(') ? `${hp} (${hitDice})` : hp,
    speed: text(d.speed) || '30 ft.',
    abilities,
    props: {
      ...(saveText ? { saves: saveText } : {}),
      ...(skills ? { skills } : {}),
      ...(text(d.damageVulnerabilities) ? { vulnerabilities: text(d.damageVulnerabilities) } : {}),
      ...(text(d.damageResistances) ? { resistances: text(d.damageResistances) } : {}),
      ...(text(d.damageImmunities) ? { immunities: text(d.damageImmunities) } : {}),
      ...(text(d.conditionImmunities) ? { conditionImmunities: text(d.conditionImmunities) } : {}),
    },
    senses: senses || 'passive Perception 10',
    languages,
    cr: text(d.cr) || text(d.challenge) || '1',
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
