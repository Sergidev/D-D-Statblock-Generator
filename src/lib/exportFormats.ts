// Exports to other tools: The Homebrewery (V3 markdown monster block) and Foundry VTT (dnd5e NPC actor JSON, in foundry.ts).
import type { Monster, OptionalProp, Section } from '../types'
import { ABILITY_KEYS } from '../types'
import { renderTemplate } from './template'
import { challengeText, fmtMod, isBulleted, monsterProf } from './util'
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

export { toFoundry } from './foundry'
export type { FoundryReport } from './foundry'
