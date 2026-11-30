// Turns the plain text of a 5e stat block (as read from an image by OCR) into a monster.
// It is a best-effort reader: it looks for the usual landmarks (Armor Class, Hit Points, the six
// ability scores, Challenge, section headers) and refuses text that doesn't look like a stat block.
import type { RawMonster } from '../data/srd'
import type { AbilityKey, OptionalProp, SectionKind } from '../types'

export class NotAStatblockError extends Error {}

const ABILS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
const SIZES = 'tiny|small|medium|large|huge|gargantuan'

const PROPS: [RegExp, OptionalProp | 'senses' | 'languages' | 'cr' | 'skip'][] = [
  [/^saving\s*throws?\b/i, 'saves'],
  [/^skills?\b/i, 'skills'],
  [/^damage\s*vulnerabilit(?:y|ies)\b/i, 'vulnerabilities'],
  [/^vulnerabilit(?:y|ies)\b/i, 'vulnerabilities'],
  [/^damage\s*resistances?\b/i, 'resistances'],
  [/^resistances?\b/i, 'resistances'],
  [/^damage\s*immunit(?:y|ies)\b/i, 'immunities'],
  [/^condition\s*immunit(?:y|ies)\b/i, 'conditionImmunities'],
  [/^immunit(?:y|ies)\b/i, 'immunities'],
  [/^gear\b/i, 'gear'],
  [/^senses?\b/i, 'senses'],
  [/^languages?\b/i, 'languages'],
  [/^(?:challenge|cr)\b/i, 'cr'],
  [/^proficiency\s*bonus\b/i, 'skip'],
]

const HEADERS: [RegExp, SectionKind][] = [
  [/^bonus\s*actions?$/i, 'bonus'],
  [/^reactions?$/i, 'reactions'],
  [/^legendary\s*actions?$/i, 'legendary'],
  [/^mythic\s*actions?$/i, 'mythic'],
  [/^lair\s*actions?$/i, 'lair'],
  [/^regional\s*effects?$/i, 'regional'],
  [/^actions?$/i, 'actions'],
  [/^traits?$/i, 'traits'],
]

const SMALL_WORDS = new Set(['of', 'the', 'a', 'an', 'and', 'or', 'in', 'on', 'with', 'to', 'from', 'for', 'at', 'by'])

/** Clean an OCR line: odd quotes and bullets at the start, our own editor's "+ add line" button. */
function tidy(line: string) {
  return line
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[+"']?\s*add\s+l?ine\b.*$/i, '')
    .replace(/^[^A-Za-z0-9(\-–—•]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

function propOf(line: string) {
  for (const [re, key] of PROPS) {
    const m = re.exec(line)
    if (m) return { key, value: line.slice(m[0].length).replace(/^[\s:.]+/, '').trim() }
  }
  return null
}

function headerOf(line: string): SectionKind | null {
  const l = line.replace(/[^A-Za-z ]/g, '').trim()
  for (const [re, kind] of HEADERS) if (re.test(l)) return kind
  return null
}

/** "Fire Breath (Recharge 5-6). Text" -> [name, text]; "Walking Staff, Melee Weapon Attack: …" too. */
function entryStart(line: string): [string, string] | null {
  const m = /^([A-Z][^.:!?]{0,70}?(?:\([^)]{0,40}\))?)[.:]\s+(\S.*)$/.exec(line) ?? /^([A-Z][\w'’ -]{1,40}),\s+((?:Melee|Ranged)\b.*)$/.exec(line)
  if (!m) return null
  const name = m[1].trim()
  if (name.replace(/\([^)]*\)/g, '').includes(',')) return /,/.test(m[0].slice(0, 45)) ? fallbackEntry(line) : null
  const words = name.replace(/\([^)]*\)/g, '').trim().split(/\s+/)
  if (!words.length || words.length > 7) return null
  // Every word capitalised (or a small joining word): "Spider Climb", "Breath of Fire", "Multiattack".
  if (!words.every((w, i) => /^[A-Z0-9]/.test(w) || (i > 0 && SMALL_WORDS.has(w.toLowerCase())))) return null
  return [name, m[2].trim()]
}

function fallbackEntry(line: string): [string, string] | null {
  const m = /^([A-Z][\w'’ -]{1,40}),\s+((?:Melee|Ranged)\b.*)$/.exec(line)
  return m ? [m[1].trim(), m[2].trim()] : null
}

/** "2708)" -> 27, "6(-2)" -> 6, "14:2)" -> 14, "16(+3)" -> 16 */
function scoreFrom(token: string): number | null {
  const head = token.split(/[([{]/)[0]
  const digits = /^\d+/.exec(head.replace(/[oO]/g, '0'))?.[0]
  if (!digits) return null
  let n = Number(digits.length >= 3 ? digits.slice(0, 2) : digits)
  if (n > 30 && digits.length >= 2) n = Number(digits[0])
  return n >= 1 && n <= 30 ? n : null
}

function findAbilities(lines: string[]): { scores: Record<AbilityKey, number>; end: number } | null {
  // 2024 layout and "STR 18 (+4)" layouts: label followed by the score.
  const joined = lines.join(' ')
  const labelled = [...joined.matchAll(/\b(STR|DEX|CON|INT|WIS|CHA)\b\s+(\d{1,2})\b/gi)]
  if (labelled.length >= 6) {
    const s: Partial<Record<AbilityKey, number>> = {}
    for (const m of labelled) s[m[1].toLowerCase() as AbilityKey] ??= Number(m[2])
    if (ABILS.every((k) => s[k])) {
      const lastLabel = lines.findLastIndex((l) => /\b(WIS|CHA)\b\s+\d/i.test(l))
      return { scores: s as Record<AbilityKey, number>, end: lastLabel + 1 }
    }
  }
  // 2014 layout: a header row (STR DEX CON …, OCR may garble some) then six scores below it.
  for (let i = 0; i < lines.length; i++) {
    const hits = (lines[i].match(/\b(STR|DEX|CON|INT|WIS|CHA|SR|NT|WS)\b/gi) ?? []).length
    if (hits < 3) continue
    const found: number[] = []
    let j = i + 1
    for (; j < Math.min(lines.length, i + 8) && found.length < 6; j++) {
      for (const tok of lines[j].split(/\s+/)) {
        if (!/\d/.test(tok)) continue
        const n = scoreFrom(tok)
        if (n !== null) found.push(n)
        if (found.length === 6) break
      }
    }
    if (found.length === 6) {
      return { scores: Object.fromEntries(ABILS.map((k, idx) => [k, found[idx]])) as Record<AbilityKey, number>, end: j }
    }
  }
  return null
}

const fixCase = (s: string) =>
  s
    .toLowerCase()
    .replace(/(^|[\s(-])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase())
    .replace(/\b(Of|The|And|Or|In|On|With)\b/g, (w, _a, off: number) => (off === 0 ? w : w.toLowerCase()))

export function parseStatblockText(raw: string): RawMonster {
  const all = raw.split(/\r?\n/).map(tidy)
  // Decorative bars and rules come out as noise like "EE ———" or "me ee a a ee": drop lines with no
  // digits and no word of 4+ letters, unless the next line is the type line (short names: "Imp").
  const sizeLine = new RegExp(`^(${SIZES})\\b`, 'i')
  const lines = all.filter((l, i) => {
    if (/\d/.test(l)) return true
    if (/[A-Za-z]{4,}/.test(l)) return true
    if ((l.match(/\b(STR|DEX|CON|INT|WIS|CHA)\b/gi) ?? []).length >= 2) return true
    const next = all.slice(i + 1).find((x) => x)
    return /[A-Za-z]{3}/.test(l) && !!next && sizeLine.test(next)
  })

  const acIdx = lines.findIndex((l) => /^(armou?r\s*class|AC)\b/i.test(l))
  const hpIdx = lines.findIndex((l) => /^(hit\s*points|HP)\b/i.test(l))
  const speedIdx = lines.findIndex((l) => /^speed\b/i.test(l))
  const crIdx = lines.findIndex((l) => /^(challenge|CR)\b/i.test(l))
  const abil = findAbilities(lines)
  const landmarks = [acIdx >= 0, hpIdx >= 0, speedIdx >= 0, crIdx >= 0, !!abil].filter(Boolean).length
  if (landmarks < 3 || (acIdx < 0 && hpIdx < 0)) throw new NotAStatblockError('not a stat block')

  // Name and type line
  const firstStat = Math.min(...[acIdx, hpIdx, speedIdx].filter((i) => i >= 0))
  const metaIdx = lines.slice(0, firstStat).findIndex((l) => new RegExp(`^(${SIZES})\\b`, 'i').test(l))
  const nameIdx = metaIdx > 0 ? metaIdx - 1 : firstStat > 0 ? firstStat - 1 : -1
  let nameLine = nameIdx >= 0 && nameIdx !== metaIdx ? lines[nameIdx] : 'Monster'
  // Long names wrap: "DELBAN, STAR OF ICE AND" / "HATE". Join an all-caps line above that ends mid-phrase.
  const above = nameIdx > 0 ? lines[nameIdx - 1] : ''
  if (above && /^[A-Z][A-Z'’ ,-]+$/.test(above) && /^[A-Z'’ ,-]+$/.test(nameLine) && /\b(OF|AND|THE|,)$|,$/.test(above.trim()))
    nameLine = `${above.trim()} ${nameLine}`
  const name = fixCase(nameLine.replace(/[^A-Za-z'’ ,-]/g, '').trim()) || 'Monster'
  const meta = metaIdx >= 0 ? lines[metaIdx] : 'Medium creature, unaligned'

  const valueAfter = (idx: number, re: RegExp) => (idx >= 0 ? lines[idx].replace(re, '').replace(/^[\s:.]+/, '').trim() : '')
  const ac = valueAfter(acIdx, /^(armou?r\s*class|AC)\b/i).replace(/\s*initiative.*$/i, '') || '10'
  const hp = valueAfter(hpIdx, /^(hit\s*points|HP)\b/i).replace(/(\d)\s*([+-])\s*(\d)/g, '$1 $2 $3') || '1'
  const speed = valueAfter(speedIdx, /^speed\b/i) || '30 ft.'

  // Property lines (saves … challenge) and where the body starts
  const props: RawMonster['props'] = {}
  let senses = ''
  let languages = '—'
  let cr = '1'
  const propStart = Math.max(speedIdx + 1, abil?.end ?? 0, hpIdx + 1, acIdx + 1)
  let bodyStart = propStart
  let last: string | null = null
  const set = (key: string, value: string, append: boolean) => {
    const v = (x: string) => (append && x ? `${x} ${value}` : value)
    if (key === 'senses') senses = v(senses)
    else if (key === 'languages') languages = v(languages === '—' ? '' : languages) || '—'
    else if (key === 'cr') cr = /^(\d+\/\d+|\d+)/.exec(value)?.[1] ?? cr
    else if (key !== 'skip') props[key as OptionalProp] = v(props[key as OptionalProp] ?? '')
  }
  for (let i = propStart; i < lines.length; i++) {
    const line = lines[i]
    if (headerOf(line)) break
    const p = propOf(line)
    if (p) {
      set(p.key, p.value, false)
      last = p.key
      bodyStart = i + 1
      if (p.key === 'cr' && !/^proficiency/i.test(lines[i + 1] ?? '')) break
      continue
    }
    // A line that starts a trait ends the property block; otherwise it continues the last property.
    if (entryStart(line) || !last || last === 'cr') break
    set(last, line, true)
    bodyStart = i + 1
  }
  if (abil && abil.end > bodyStart) bodyStart = abil.end

  // Body: traits and sections
  const sections: RawMonster['sections'] = []
  let current: RawMonster['sections'][number] = { kind: 'traits', intro: '', entries: [], outro: '' }
  sections.push(current)
  const LIST_LINE = /^(-|•|at will|\d+\/day|cantrips|\d+(?:st|nd|rd|th)[- ]level)/i
  let prevLine = ''
  for (let i = bodyStart; i < lines.length; i++) {
    const line = lines[i]
    const prev = prevLine
    prevLine = line
    const kind = headerOf(line)
    if (kind) {
      current = { kind, intro: '', entries: [], outro: '' }
      sections.push(current)
      continue
    }
    if (propOf(line) && i < bodyStart + 3) continue
    const lastEntry = current.entries[current.entries.length - 1]
    // A wrapped line can look like a new entry ("Command (level 2 version). The …"); only start one
    // when the previous text ended a sentence.
    const tail = lastEntry?.text.trim() ?? ''
    const inList = LIST_LINE.test(line) || (/:$/.test(tail) && !LIST_LINE.test(prev))
    const open = !!lastEntry && !/[.!?)\]"']$/.test(tail) && !LIST_LINE.test(prev)
    const start = open || inList ? null : entryStart(line)
    if (start && current.kind === 'legendary' && !current.entries.length && /legendary action/i.test(start[0])) {
      current.intro = line
    } else if (start) current.entries.push({ name: start[0], text: start[1] })
    else if (lastEntry) {
      const joinNewline = /:$/.test(tail) || LIST_LINE.test(line)
      lastEntry.text = lastEntry.text.replace(/-$/, '') + (joinNewline ? '\n' : /-$/.test(lastEntry.text) ? '' : ' ') + line
    } else current.intro = current.intro ? `${current.intro} ${line}` : line
  }

  const abilities = abil?.scores ?? { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }
  return {
    name,
    meta,
    ac,
    hp,
    speed,
    abilities,
    props,
    senses: senses || `passive Perception ${10 + Math.floor((abilities.wis - 10) / 2)}`,
    languages,
    cr,
    sections: sections.filter((s) => s.entries.length || s.intro),
  }
}
