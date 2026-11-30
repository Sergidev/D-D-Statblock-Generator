// Text shortcuts that are computed from the monster as it is rendered:
//   [MON]            the monster's name ("the rat", or a proper name as written)
//   [STR] … [CHA]    an ability modifier, e.g. "+2"
//   [3D6]            "10 (3d6)"
//   [STR ATK]        attack bonus with that ability (modifier + proficiency)
//   [DEX 2D8]        damage roll with that ability, e.g. "11 (2d8 + 2)"
//   [DEX EXP]        bonus with expertise (modifier + twice proficiency)
//   [WIS SAVE]       save DC against that ability (8 + proficiency + modifier)
// Any of the numeric ones accept a trailing modifier: [3D6 + 1], [STR ATK - 2], [WIS SAVE + 3].
import { createContext, useContext } from 'react'
import type { AbilityKey, Monster } from '../types'
import { mod, monsterProf } from './util'

const ABILS = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)
const dice = (count: number, sides: number, bonus: number) => {
  const avg = Math.max(1, Math.floor((count * (sides + 1)) / 2) + bonus)
  const b = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` − ${Math.abs(bonus)}`
  return `${avg} (${count}d${sides}${b})`
}

/** How [MON] reads: "the rat", or a proper name unchanged. */
export function monName(m: Pick<Monster, 'name' | 'shortName' | 'properName'>) {
  const base = (m.shortName?.trim() || m.name.trim() || 'creature')
  return m.properName ? base : `the ${base.toLowerCase()}`
}

const TOKEN = /\[\s*(MON|STR|DEX|CON|INT|WIS|CHA|\d+\s*D\s*\d+)(?:\s+(ATK|EXP|SAVE|\d+\s*D\s*\d+))?\s*(?:([+-])\s*(\d+))?\s*\]/gi

export function renderTemplate(text: string, m: Monster): string {
  if (!text.includes('[')) return text
  const prof = monsterProf(m)
  return text.replace(TOKEN, (whole, a: string, b: string | undefined, sign: string | undefined, num: string | undefined, offset: number) => {
    const head = a.toUpperCase().replace(/\s+/g, '')
    const tail = b?.toUpperCase().replace(/\s+/g, '')
    const extra = sign ? (sign === '-' ? -1 : 1) * Number(num) : 0
    if (head === 'MON') {
      if (tail || sign) return whole
      const name = monName(m)
      const before = text.slice(0, offset)
      const sentenceStart = /(^|[.!?:]\s+|\n\s*)$/.test(before)
      return sentenceStart ? name.charAt(0).toUpperCase() + name.slice(1) : name
    }
    const diceHead = /^(\d+)D(\d+)$/.exec(head)
    if (diceHead) {
      if (tail) return whole
      return dice(Number(diceHead[1]), Number(diceHead[2]), extra)
    }
    if (!ABILS.includes(head)) return whole
    const abil = mod(m.abilities[head.toLowerCase() as AbilityKey] ?? 10)
    if (!tail) return signed(abil + extra)
    if (tail === 'ATK') return signed(abil + prof + extra)
    if (tail === 'EXP') return signed(abil + 2 * prof + extra)
    if (tail === 'SAVE') return String(8 + prof + abil + extra)
    const d = /^(\d+)D(\d+)$/.exec(tail)
    if (d) return dice(Number(d[1]), Number(d[2]), abil + extra)
    return whole
  })
}

/** Turn library placeholders ({the}/{The}) into the live [MON] shortcut. */
export const toShortcut = (text = '') => text.replace(/\{the\}/gi, '[MON]')

/** Replace literal mentions of the creature in SRD text with [MON], so renaming updates them. */
export function generalizeMonster(m: Monster): Monster {
  const full = m.name.trim()
  if (!full) return m
  const words = full.split(/\s+/)
  const last = words.length > 1 ? words[words.length - 1] : ''
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const fullRe = new RegExp(`\\b[Tt]he ${esc(full)}\\b`, 'gi')
  const lastRe = last ? new RegExp(`\\b[Tt]he ${esc(last)}\\b`, 'gi') : null
  let usedLast = false
  const conv = (t: string) => {
    let out = t.replace(fullRe, '[MON]')
    if (lastRe) out = out.replace(lastRe, () => ((usedLast = true), '[MON]'))
    return out
  }
  const sections = m.sections.map((s) => ({
    ...s,
    intro: conv(s.intro),
    outro: conv(s.outro),
    entries: s.entries.map((e) => ({ ...e, text: conv(e.text) })),
  }))
  return { ...m, sections, shortName: m.shortName ?? (usedLast ? last : undefined) }
}

export const TemplateContext = createContext<(s: string) => string>((s) => s)
export const useTemplate = () => useContext(TemplateContext)
