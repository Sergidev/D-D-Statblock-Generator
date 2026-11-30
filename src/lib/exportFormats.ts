// Exports to other tools: The Homebrewery (V3 markdown monster block) and Foundry VTT (dnd5e NPC actor JSON).
import type { AbilityKey, Monster, OptionalProp, Section, SectionKind } from '../types'
import { ABILITY_KEYS } from '../types'
import { renderTemplate } from './template'
import { challengeText, crToNumber, fmtMod, isBulleted, mod, monsterProf } from './util'
import { CONDITIONS, DAMAGE_TYPES, SKILLS } from './props'
import { AUTO_ITALIC } from './richText'

const PROP_LABELS: [OptionalProp, string][] = [
  ['saves', 'Saving Throws'],
  ['skills', 'Skills'],
  ['vulnerabilities', 'Damage Vulnerabilities'],
  ['resistances', 'Damage Resistances'],
  ['immunities', 'Damage Immunities'],
  ['conditionImmunities', 'Condition Immunities'],
  ['gear', 'Gear'],
]

/** Every text with its [MON] / [STR ATK] shortcuts filled in, as the stat block shows it. */
const filled = (m: Monster, s: string) => renderTemplate(s ?? '', m).trim()
const props = (m: Monster) =>
  PROP_LABELS.filter(([k]) => m.props[k]?.trim()).map(([k, label]) => [label, filled(m, m.props[k]!)] as const)

// ---------------------------------------------------------------- The Homebrewery

/** Italicise "Melee Weapon Attack:", "Hit:"… like the stat block does, unless already inside *…*. */
const autoItalicMd = (s: string) => {
  let inside = false
  return s
    .split(/(\*+)/)
    .map((part) => {
      if (/^\*+$/.test(part)) {
        if (part.length % 2 === 1) inside = !inside
        return part
      }
      return inside ? part : part.replace(new RegExp(AUTO_ITALIC.source, 'g'), '*$1*')
    })
    .join('')
}
/** Line breaks inside one entry become Markdown hard breaks. */
const mdText = (s: string) => autoItalicMd(s).split('\n').map((l) => l.trimEnd()).join('  \n')

function hbSection(m: Monster, s: Section): string {
  const out: string[] = []
  if (s.kind !== 'traits') out.push(`### ${s.title}`)
  if (s.intro.trim()) out.push(mdText(filled(m, s.intro)), ':')
  const bulleted = isBulleted(s.kind)
  const entries = s.entries.map((e) => {
    const name = filled(m, e.name)
    const text = mdText(filled(m, e.text))
    const head = name ? `***${name.replace(/\.$/, '')}.*** ` : ''
    return bulleted ? `- ${head}${text}` : `${head}${text}`
  })
  out.push(entries.join(bulleted ? '\n' : '\n:\n'))
  if (s.outro.trim()) out.push(':', mdText(filled(m, s.outro)))
  return out.filter(Boolean).join('\n')
}

export function toHomebrewery(m: Monster, opts: { wide?: boolean; showProf?: boolean } = {}): string {
  const lines: string[] = []
  lines.push(`{{monster,frame${opts.wide ? ',wide' : ''}`)
  lines.push(`## ${m.name}`)
  if (m.meta.trim()) lines.push(`*${m.meta.trim()}*`)
  lines.push('___')
  lines.push(`**Armor Class** :: ${filled(m, m.ac)}`)
  lines.push(`**Hit Points** :: ${filled(m, m.hp)}`)
  lines.push(`**Speed** :: ${filled(m, m.speed)}`)
  lines.push('___')
  lines.push(`|${ABILITY_KEYS.map((k) => k.toUpperCase()).join('|')}|`)
  lines.push(`|${ABILITY_KEYS.map(() => ':---:').join('|')}|`)
  lines.push(`|${ABILITY_KEYS.map((k) => `${m.abilities[k]} (${fmtMod(m.abilities[k]).replace('−', '-')})`).join('|')}|`)
  lines.push('___')
  for (const [label, value] of props(m)) lines.push(`**${label}** :: ${value}`)
  lines.push(`**Senses** :: ${filled(m, m.senses)}`)
  lines.push(`**Languages** :: ${filled(m, m.languages) || '—'}`)
  const prof = `+${monsterProf(m)}`
  lines.push(`**Challenge** :: ${challengeText(m.cr)}${opts.showProf ? ` {{bonus **Proficiency Bonus** ${prof}}}` : ''}`)
  const sections = m.sections.filter((s) => s.entries.length || s.intro.trim() || s.outro.trim())
  if (sections.length) lines.push('___')
  lines.push(sections.map((s) => hbSection(m, s)).join('\n\n'))
  lines.push('}}')
  return lines.join('\n') + '\n'
}

// ---------------------------------------------------------------- Foundry VTT (dnd5e)

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Our light markup (**bold**, *italic*, auto-italic attack phrases) to Foundry description HTML. */
function html(s: string) {
  const inline = (t: string) =>
    esc(t)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(new RegExp(`(?<!<em>)${AUTO_ITALIC.source}`, 'g'), '<em>$1</em>')
  return s
    .split(/\n{2,}/)
    .map((p) => `<p>${p.split('\n').map(inline).join('<br>')}</p>`)
    .join('')
}

const SIZE: Record<string, string> = { tiny: 'tiny', small: 'sm', medium: 'med', large: 'lg', huge: 'huge', gargantuan: 'grg' }
const SKILL_KEY: Record<string, string> = {
  acrobatics: 'acr', 'animal handling': 'ani', arcana: 'arc', athletics: 'ath', deception: 'dec', history: 'his',
  insight: 'ins', intimidation: 'itm', investigation: 'inv', medicine: 'med', nature: 'nat', perception: 'prc',
  performance: 'prf', persuasion: 'per', religion: 'rel', 'sleight of hand': 'slt', stealth: 'ste', survival: 'sur',
}
const ACTIVATION: Partial<Record<SectionKind, string>> = {
  actions: 'action', bonus: 'bonus', reactions: 'reaction', legendary: 'legendary', mythic: 'mythic', lair: 'lair',
}

/** "fire, cold; bludgeoning, piercing, and slashing from nonmagical attacks" -> known keys + the rest as text. */
function traitList(value: string, known: string[]) {
  const keys: string[] = []
  const custom: string[] = []
  for (const seg of value.split(';').map((x) => x.trim()).filter(Boolean)) {
    const items = seg.split(/,\s*|\s+and\s+/).map((x) => x.replace(/^and\s+/i, '').trim().toLowerCase()).filter(Boolean)
    if (items.every((i) => known.includes(i))) keys.push(...items)
    else custom.push(seg)
  }
  return { value: [...new Set(keys)], custom: custom.join('; ') }
}

function movement(speed: string) {
  const mv: Record<string, unknown> = { walk: 0, burrow: 0, climb: 0, fly: 0, swim: 0, units: 'ft', hover: /hover/i.test(speed) }
  const walk = /^\s*(\d+)\s*ft/i.exec(speed)
  if (walk) mv.walk = Number(walk[1])
  for (const k of ['burrow', 'climb', 'fly', 'swim']) {
    const r = new RegExp(`${k}\\s+(\\d+)`, 'i').exec(speed)
    if (r) mv[k] = Number(r[1])
  }
  return mv
}

function senses(text: string) {
  const out: Record<string, unknown> = { darkvision: 0, blindsight: 0, tremorsense: 0, truesight: 0, units: 'ft', special: '' }
  const special: string[] = []
  for (const it of text.split(',').map((x) => x.trim()).filter(Boolean)) {
    const r = /^(blindsight|darkvision|tremorsense|truesight)\s+(\d+)\s*ft\.?\s*(.*)$/i.exec(it)
    if (r) {
      out[r[1].toLowerCase()] = Number(r[2])
      if (r[3]) special.push(it)
    } else if (!/^passive perception/i.test(it)) special.push(it)
  }
  out.special = special.join(', ')
  return out
}

function featItem(s: Section, name: string, text: string) {
  const plainName = name.replace(/\.$/, '')
  const system: Record<string, unknown> = {
    description: { value: html(text) },
    type: { value: 'monster', subtype: '' },
    activation: { type: ACTIVATION[s.kind] ?? '', cost: 1, condition: '' },
  }
  const cost = /\(Costs? (\d+) Actions?\)/i.exec(plainName)
  if (cost) (system.activation as { cost: number }).cost = Number(cost[1])
  const recharge = /\(Recharge (\d)(?:\s*[–-]\s*6)?\)/i.exec(plainName)
  if (recharge) system.recharge = { value: Number(recharge[1]), charged: true }
  const perDay = /\((\d+)\/Day\)/i.exec(plainName)
  if (perDay) system.uses = { value: Number(perDay[1]), max: perDay[1], per: 'day' }
  return { name: plainName, type: 'feat', img: 'icons/svg/book.svg', system }
}

export function toFoundry(m: Monster) {
  const meta = m.meta.trim()
  const sizeWord = meta.split(/\s+/)[0]?.toLowerCase() ?? 'medium'
  const metaRest = meta.slice(sizeWord.length).trim()
  const [typePart, ...alignParts] = metaRest.split(',')
  const typeMatch = /^([^(]+?)\s*(?:\(([^)]*)\))?$/.exec((typePart ?? '').trim())
  const pb = monsterProf(m)

  const savesText = filled(m, m.props.saves ?? '')
  const saveKeys = new Set(
    savesText.split(',').map((x) => x.trim().slice(0, 3).toLowerCase()).filter((k) => (ABILITY_KEYS as readonly string[]).includes(k)),
  )
  const abilities = Object.fromEntries(
    ABILITY_KEYS.map((k) => [k, { value: m.abilities[k], proficient: saveKeys.has(k) ? 1 : 0 }]),
  )

  const skills: Record<string, { value: number; ability: AbilityKey }> = {}
  for (const it of filled(m, m.props.skills ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
    const r = /^(.+?)\s*([+\-−])\s*(\d+)$/.exec(it)
    if (!r) continue
    const sk = SKILLS.find((x) => x.name.toLowerCase() === r[1].toLowerCase())
    const key = SKILL_KEY[r[1].toLowerCase()]
    if (!sk || !key) continue
    const bonus = (r[2] === '+' ? 1 : -1) * Number(r[3])
    const base = mod(m.abilities[sk.abil])
    skills[key] = { value: bonus >= base + 2 * pb ? 2 : bonus > base ? 1 : 0, ability: sk.abil }
  }

  const hpText = filled(m, m.hp)
  const hp = /^(\d+)\s*(?:\(([^)]+)\))?/.exec(hpText)
  const acText = filled(m, m.ac)
  const ac = Number(/^(\d+)/.exec(acText)?.[1] ?? 10)

  const items = m.sections.flatMap((s) => s.entries.map((e) => featItem(s, filled(m, e.name), filled(m, e.text))))
  // Section intros/outros (legendary rules, lair and regional text) go in the biography.
  const notes = m.sections
    .filter((s) => s.intro.trim() || s.outro.trim())
    .map((s) => `<h3>${esc(s.title)}</h3>${s.intro.trim() ? html(filled(m, s.intro)) : ''}${s.outro.trim() ? html(filled(m, s.outro)) : ''}`)
    .join('')
  const legendary = m.sections.find((s) => s.kind === 'legendary')
  const legCount = Number(/can take (\d+) legendary actions/i.exec(legendary ? filled(m, legendary.intro) : '')?.[1] ?? (legendary ? 3 : 0))
  const lang = filled(m, m.languages)

  return {
    name: m.name,
    type: 'npc',
    img: 'icons/svg/mystery-man.svg',
    system: {
      abilities,
      attributes: {
        ac: { flat: ac, calc: /natural armor/i.test(acText) ? 'natural' : 'flat' },
        hp: { value: Number(hp?.[1] ?? 1), max: Number(hp?.[1] ?? 1), formula: (hp?.[2] ?? '').replace(/−/g, '-') },
        movement: movement(filled(m, m.speed)),
        senses: senses(filled(m, m.senses)),
      },
      details: {
        cr: crToNumber(m.cr),
        alignment: alignParts.join(',').trim(),
        type: { value: (typeMatch?.[1] ?? '').toLowerCase(), subtype: typeMatch?.[2] ?? '', custom: '' },
        biography: { value: notes },
      },
      traits: {
        size: SIZE[sizeWord] ?? 'med',
        languages: { value: [], custom: lang && lang !== '—' ? lang : '' },
        dv: traitList(filled(m, m.props.vulnerabilities ?? ''), DAMAGE_TYPES),
        dr: traitList(filled(m, m.props.resistances ?? ''), DAMAGE_TYPES),
        di: traitList(filled(m, m.props.immunities ?? ''), DAMAGE_TYPES),
        ci: traitList(filled(m, m.props.conditionImmunities ?? ''), CONDITIONS),
      },
      skills,
      resources: legCount ? { legact: { value: legCount, max: legCount } } : {},
    },
    items,
    prototypeToken: { name: m.name, actorLink: false, disposition: -1 },
  }
}
