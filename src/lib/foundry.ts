// Foundry VTT export: a dnd5e NPC actor for "Import Data". Attacks, saving throws, recharges, X/Day uses,
// legendary action costs and Legendary Resistance become dnd5e activities, so they roll and spend uses in Foundry.
// Anything we can't read with confidence stays as the item's description text for the user to finish by hand.
import type { AbilityKey, Monster, Section, SectionKind } from '../types'
import { ABILITY_KEYS } from '../types'
import { renderTemplate } from './template'
import { crToNumber, mod, monsterProf } from './util'
import { CONDITIONS, DAMAGE_TYPES, SKILLS } from './props'
import { AUTO_ITALIC } from './richText'

const filled = (m: Monster, s: string) => renderTemplate(s ?? '', m).trim()

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const fid = () => Array.from({ length: 16 }, () => ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)]).join('')
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Our light markup (**bold**, *italic*, auto-italic attack phrases) to Foundry description HTML. */
export function html(s: string) {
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
/** Text for parsing: no markup, plain hyphens, single spaces. */
const plain = (s: string) => s.replace(/\*+/g, '').replace(/[−–—]/g, '-').replace(/\s+/g, ' ').trim()

// ---------------------------------------------------------------- reading the text

const ABIL = '(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|Str|Dex|Con|Int|Wis|Cha)'

type DamagePart = ReturnType<typeof dicePart>
const dicePart = (number: number | null, denomination: number | null, bonus: string, type: string, formula = '') => ({
  custom: { enabled: !!formula, formula },
  number,
  denomination,
  bonus,
  types: type ? [type] : [],
  scaling: { number: 1 },
})

/** Every "13 (2d8 + 4) piercing damage" / "1 piercing damage" in the text, in order. */
function damages(text: string): DamagePart[] {
  const out: DamagePart[] = []
  const types = DAMAGE_TYPES.join('|')
  // Compact stat blocks write "27 (5d10) radiant" with no "damage".
  const re = new RegExp(
    `(\\d+)\\s*\\(\\s*(\\d+)\\s*d\\s*(\\d+)\\s*(?:([+-])\\s*(\\d+))?\\s*\\)\\s*(?:(?:([a-z]+)\\s+)?damage|(${types})\\b)|\\b(\\d+)\\s+([a-z]+)\\s+damage`,
    'gi',
  )
  for (const r of text.matchAll(re)) {
    // "7 (2d6) damage" has no type: keep it untyped. A word that isn't a damage type means it isn't a damage roll.
    const type = (r[6] ?? r[7] ?? r[9] ?? '').toLowerCase()
    if (type && !DAMAGE_TYPES.includes(type)) continue
    if (r[2]) out.push(dicePart(Number(r[2]), Number(r[3]), r[5] ? `${r[4] === '-' ? '-' : ''}${r[5]}` : '', type))
    else out.push(dicePart(null, null, '', type, r[8]))
  }
  return out
}

/** "DC 15 Dexterity saving throw" (2014) or "Dexterity Saving Throw: DC 15" (2024). */
function findSave(text: string) {
  const a = new RegExp(`DC\\s*(\\d+)\\s+${ABIL}(?:\\s+or\\s+${ABIL})?\\s+(?:saving throw|save)\\b`, 'i').exec(text)
  const b = new RegExp(`${ABIL}\\s+Saving Throw:\\s*DC\\s*(\\d+)`, 'i').exec(text)
  // Compact: "(DC 16 Dex half)", "target: DC 13 Con or poisoned". Not ability checks ("DC 13 Strength (Athletics) check").
  const c = a || b ? null : new RegExp(`DC\\s*(\\d+)\\s+${ABIL}\\b(?!\\s*(?:\\([A-Za-z ]+\\)\\s*)?check)`, 'i').exec(text)
  if (c) return { dc: c[1], at: c.index, end: c.index + c[0].length, abilities: [c[2].slice(0, 3).toLowerCase() as AbilityKey] }
  const r =
    a && (!b || a.index <= b.index)
      ? { dc: a[1], abils: [a[2], a[3]], at: a.index, end: a.index + a[0].length }
      : b ? { dc: b[2], abils: [b[1]], at: b.index, end: b.index + b[0].length } : null
  return r && { ...r, abilities: r.abils.filter(Boolean).map((x) => x.slice(0, 3).toLowerCase() as AbilityKey) }
}

/** "60-foot cone", "90-foot line that is 10 feet wide", "20-foot-radius sphere", "Line 60 feet long and 5 feet wide"… */
function findTemplate(text: string) {
  let type = ''
  let size = ''
  let width = ''
  let r = /(\d+)-foot(?:-long)?\s+(cone|line|cube|sphere|cylinder|square|emanation)/i.exec(text)
  if (r) [type, size] = [r[2].toLowerCase(), r[1]]
  else if ((r = /(\d+)-foot[- ]radius(?:\s+(sphere|cylinder))?/i.exec(text))) [type, size] = [(r[2] ?? 'sphere').toLowerCase(), r[1]]
  else if ((r = /\b(cone|line|cube|sphere|cylinder|emanation)\s+(\d+)\s*(?:feet|ft)/i.exec(text))) [type, size] = [r[1].toLowerCase(), r[2]]
  if (!type) return null
  if (type === 'emanation') type = 'radius'
  if (type === 'line') width = /(\d+)\s*(?:feet|foot|ft\.?)\s+wide/i.exec(text)?.[1] ?? '5'
  return { count: '', contiguous: false, type, size, width, height: '', units: 'ft', stationary: false }
}

// ---------------------------------------------------------------- activities

const ACTIVATION: Partial<Record<SectionKind, string>> = {
  traits: 'special', actions: 'action', bonus: 'bonus', reactions: 'reaction', legendary: 'legendary', mythic: 'mythic', lair: 'lair',
}

interface Ctx {
  activation: { type: string; value: number | null; condition: string; override: boolean }
  consumes: Record<string, unknown>[]
}

function baseActivity(type: string, ctx: Ctx, extra: Record<string, unknown>, sort: number) {
  const _id = fid()
  return {
    _id,
    type,
    name: '',
    img: '',
    sort,
    activation: ctx.activation,
    consumption: { targets: ctx.consumes, scaling: { allowed: false, max: '' }, spellSlot: true },
    description: { chatFlavor: '' },
    duration: { concentration: false, value: '', units: 'inst', special: '', override: false },
    effects: [],
    range: { value: '', units: '', special: '', override: false },
    target: {
      template: { count: '', contiguous: false, type: '', size: '', width: '', height: '', units: 'ft', stationary: false },
      affects: { count: '', type: '', choice: false, special: '' },
      prompt: true,
      override: false,
    },
    uses: { spent: 0, max: '', recovery: [] },
    flags: {},
    ...extra,
  }
}

function saveActivity(text: string, ctx: Ctx, sort: number) {
  const save = findSave(text)
  if (!save) return null
  const after = text.slice(save.end)
  // Damage on a failed save: what follows the save phrase, up to the "Success:" part (2024) if any.
  const failText = after.split(/Success:/i)[0]
  const template = findTemplate(text)
  const within = /within\s+(\d+)\s*(?:feet|ft)/i.exec(text)
  const extra: Record<string, unknown> = {
    save: { ability: save.abilities, dc: { calculation: '', formula: save.dc }, visible: true, bonus: '' },
    // "27 (5d10) radiant (DC 16 Dex half)" puts the damage before the save.
    damage: {
      onSave: /half as much|Success:\s*Half/i.test(after) || /^\s*half\b/i.test(after) ? 'half' : 'none',
      parts: damages(failText).length ? damages(failText) : damages(text.slice(0, save.at)),
    },
  }
  if (template) {
    extra.target = {
      template,
      affects: { count: '', type: 'creature', choice: false, special: '' },
      prompt: true,
      override: false,
    }
    extra.range = within ? { value: within[1], units: 'ft', special: '', override: false } : { units: 'self', special: '', override: false }
  } else if (within) {
    extra.range = { value: within[1], units: 'ft', special: '', override: false }
  }
  return baseActivity('save', ctx, extra, sort)
}

const ATTACK_2014 = /(Melee or Ranged|Melee|Ranged)\s+(Weapon|Spell)\s+Attack:\s*([+-]\s*\d+)\s*to hit/i
const ATTACK_2024 = /(Melee or Ranged|Melee|Ranged)\s+(?:(Weapon|Spell)\s+)?Attack Roll:\s*([+-]\s*\d+)/i

/** Returns the attack activity and the text after the hit damage (where a save rider may follow). */
function attackActivity(text: string, ctx: Ctx, sort: number) {
  const r = ATTACK_2014.exec(text) ?? ATTACK_2024.exec(text)
  if (!r) return null
  const reach = /reach\s+(\d+)\s*(?:ft|')/i.exec(text) ?? /to hit,?\s+(\d+)\s*(?:ft|')/i.exec(text)
  const range = /range\s+(\d+)(?:\/(\d+))?\s*(?:ft|')/i.exec(text)
  const melee = /melee/i.test(r[1])
  const dist = melee ? reach?.[1] ?? range?.[1] : range?.[1] ?? reach?.[1]
  const hitAt = text.search(/\bHit:/i)
  // Compact stat blocks skip "Hit:" and put the damage right after the attack line.
  let hitText = hitAt >= 0 ? text.slice(hitAt + 4) : text.slice(r.index + r[0].length)
  // The hit damage ends at the sentence end, an alternative ("or 11 (1d10 + 6) … if used with two hands") or a save.
  const cut = [hitText.search(/\.\s+[A-Z]|\.$/), hitText.search(/,?\s+or\s+\d/), findSave(hitText)?.at ?? -1, hitText.search(/\b(?:the target must|must (?:make|succeed))/i)]
    .filter((i) => i >= 0)
  const end = cut.length ? Math.min(...cut) : hitText.length
  const rest = hitText.slice(end)
  hitText = hitText.slice(0, end)
  const activity = baseActivity(
    'attack',
    ctx,
    {
      attack: {
        ability: '',
        bonus: r[3].replace(/[+\s]/g, ''),
        critical: { threshold: null },
        flat: true,
        type: { value: melee ? 'melee' : 'ranged', classification: (r[2] ?? 'weapon').toLowerCase() },
      },
      damage: { critical: { bonus: '' }, includeBase: false, parts: damages(hitText) },
      range: {
        value: dist ?? '',
        units: dist ? 'ft' : '',
        special: range?.[2] ? `${range[1]}/${range[2]} ft.` : '',
        override: false,
      },
      target: {
        template: { count: '', contiguous: false, type: '', size: '', width: '', height: '', units: 'ft', stationary: false },
        affects: { count: '1', type: 'creature', choice: false, special: '' },
        prompt: true,
        override: false,
      },
    },
    sort,
  )
  return { activity, rest }
}

const HEAL_RE = /regains?\s+(\d+)\s*\(\s*(\d+)\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*\)\s*(?:hit points|hp)\b/i

function healActivity(text: string, ctx: Ctx, sort: number) {
  const r = HEAL_RE.exec(text)
  if (!r) return null
  const healing = { ...dicePart(Number(r[2]), Number(r[3]), r[5] ? `${r[4] === '-' ? '-' : ''}${r[5]}` : '', 'healing') }
  return baseActivity('heal', ctx, { healing }, sort)
}

/** Damage with no attack roll or save (auras, Sneak Attack, a charge bonus): a plain damage roll. */
function damageActivity(text: string, ctx: Ctx, sort: number) {
  const parts = damages(text)
  if (!parts.length) return null
  return baseActivity('damage', ctx, { damage: { critical: { allow: false, bonus: '' }, parts } }, sort)
}

function utilityActivity(ctx: Ctx, sort: number) {
  return baseActivity('utility', ctx, { roll: { formula: '', name: '', prompt: false, visible: false } }, sort)
}

// ---------------------------------------------------------------- items

const DAMAGE_ICON: Record<string, string> = {
  fire: 'icons/svg/fire.svg', cold: 'icons/svg/frozen.svg', lightning: 'icons/svg/lightning.svg',
  acid: 'icons/svg/acid.svg', poison: 'icons/svg/poison.svg', necrotic: 'icons/svg/skull.svg',
}

interface ItemOut {
  item: Record<string, unknown>
  /** Rollable (attack or save) activities on the item. */
  rolls: number
  /** Has numbers that look rollable but we couldn't read them. */
  textOnly: boolean
  legres?: number
}

function featItem(s: Section, rawName: string, rawText: string, sort: number): ItemOut {
  // Foundry shows recharge, uses and legendary cost on the sheet itself, so they leave the name.
  const name =
    rawName
      .replace(/\.$/, '')
      .replace(/\s*\((?:Recharges?\b[^)]*|Costs?\s+\d+\s+Actions?|\d+\/Day(?![^)]*each)[^)]*)\)/gi, '')
      .trim() || rawName.trim()
  const text = plain(rawText)
  const pname = plain(rawName)
  const uses: Record<string, unknown> = { max: '', spent: 0, recovery: [] }
  const consumes: Record<string, unknown>[] = []
  const cost = Number(/\(Costs?\s+(\d+)\s+Actions?\)/i.exec(pname)?.[1] ?? 1)
  const activation = {
    type: ACTIVATION[s.kind] ?? 'special',
    value: ['legendary', 'mythic'].includes(s.kind) ? cost : s.kind === 'lair' || s.kind === 'traits' ? null : 1,
    condition: '',
    override: false,
  }
  if (s.kind === 'lair') {
    const init = /initiative count (\d+)/i.exec(text)
    if (init) activation.value = Number(init[1])
  }

  const recharge = /Recharge\s+(\d)(?:\s*-\s*6)?/i.exec(pname)
  const rest = /Recharges? after a (Short or Long|Long|Short) Rest/i.exec(pname)
  const perDay = /\((\d+)\/Day(?![^)]*each)/i.exec(pname)
  let legres: number | undefined
  if (/^Legendary Resistance/i.test(pname) && perDay) {
    legres = Number(perDay[1])
    consumes.push({ type: 'attribute', value: '1', target: 'resources.legres.value', scaling: {} })
  } else if (recharge) {
    Object.assign(uses, { max: '1', recovery: [{ period: 'recharge', formula: recharge[1], type: 'recoverAll' }] })
  } else if (rest) {
    Object.assign(uses, { max: '1', recovery: [{ period: /short/i.test(rest[1]) ? 'sr' : 'lr', type: 'recoverAll' }] })
  } else if (perDay) {
    Object.assign(uses, { max: perDay[1], recovery: [{ period: 'day', type: 'recoverAll' }] })
  }
  if (uses.max) consumes.push({ type: 'itemUses', value: '1', target: '', scaling: {} })
  const ctx: Ctx = { activation, consumes }

  const activities: Record<string, unknown>[] = []
  let img = 'icons/svg/book.svg'
  // Spellcasting lists stay as text: spells would need to be dragged in from a compendium.
  const isSpellcasting = /spellcasting/i.test(pname)
  if (!isSpellcasting && s.kind !== 'regional') {
    const atk = attackActivity(text, ctx, 100000)
    if (atk) {
      activities.push(atk.activity)
      img = 'icons/svg/sword.svg'
      const rider = saveActivity(atk.rest, { ...ctx, consumes: [] }, 200000)
      if (rider) activities.push(rider)
    } else {
      const save = saveActivity(text, ctx, 100000)
      if (save) {
        activities.push(save)
        const type = (save as unknown as { damage: { parts: DamagePart[] } }).damage.parts[0]?.types[0] ?? ''
        img = DAMAGE_ICON[type] ?? 'icons/svg/explosion.svg'
      } else {
        // A passive trait only gets a damage roll for dice ("takes 10 (3d6) fire damage"), not flat amounts.
        const dmg = s.kind === 'traits' && !/\d+d\d+/.test(text) ? null : damageActivity(text, ctx, 100000)
        const heal = dmg ? null : healActivity(text, ctx, 100000)
        if (heal) [activities[0], img] = [heal, 'icons/svg/regen.svg']
        else if (dmg) {
          activities.push(dmg)
          const type = (dmg as unknown as { damage: { parts: DamagePart[] } }).damage.parts[0]?.types[0] ?? ''
          img = DAMAGE_ICON[type] ?? 'icons/svg/explosion.svg'
        }
      }
    }
  }
  const rolls = activities.length
  // Everything else you can use gets a plain activity, so it shows on the sheet and posts to chat with its cost.
  if (!rolls && s.kind !== 'regional' && (s.kind !== 'traits' || consumes.length)) activities.push(utilityActivity(ctx, 100000))

  const textOnly = !rolls && !isSpellcasting && s.kind !== 'regional' && /\d+\s*\(\s*\d+d\d+|DC\s*\d+|to hit|Attack Roll:/.test(text)
  return {
    rolls,
    textOnly,
    legres,
    item: {
      _id: fid(),
      name,
      type: 'feat',
      img,
      sort,
      system: {
        description: { value: html(rawText), chat: '' },
        identifier: slug(name),
        type: { value: 'monster', subtype: '' },
        requirements: '',
        properties: [],
        uses,
        activities: Object.fromEntries(activities.map((a) => [a._id as string, a])),
      },
      effects: [],
      flags: {},
    },
  }
}

// ---------------------------------------------------------------- actor

const SIZE: Record<string, string> = { tiny: 'tiny', small: 'sm', medium: 'med', large: 'lg', huge: 'huge', gargantuan: 'grg' }
const TOKEN_SIZE: Record<string, number> = { tiny: 0.5, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 }
const SKILL_KEY: Record<string, string> = {
  acrobatics: 'acr', 'animal handling': 'ani', arcana: 'arc', athletics: 'ath', deception: 'dec', history: 'his',
  insight: 'ins', intimidation: 'itm', investigation: 'inv', medicine: 'med', nature: 'nat', perception: 'prc',
  performance: 'prf', persuasion: 'per', religion: 'rel', 'sleight of hand': 'slt', stealth: 'ste', survival: 'sur',
}
const LANGUAGE_KEY: Record<string, string> = {
  common: 'common', draconic: 'draconic', dwarvish: 'dwarvish', elvish: 'elvish', giant: 'giant', gnomish: 'gnomish',
  goblin: 'goblin', halfling: 'halfling', orc: 'orc', 'common sign language': 'sign', 'sign language': 'sign',
  aarakocra: 'aarakocra', abyssal: 'abyssal', "thieves' cant": 'cant', celestial: 'celestial', 'deep speech': 'deep',
  druidic: 'druidic', gith: 'gith', gnoll: 'gnoll', infernal: 'infernal', primordial: 'primordial', aquan: 'aquan',
  auran: 'auran', ignan: 'ignan', terran: 'terran', sylvan: 'sylvan', undercommon: 'undercommon',
}

/** "fire, cold; bludgeoning, piercing, and slashing from nonmagical attacks" -> known keys + bypasses + the rest as text. */
function traitList(value: string, known: string[], withBypass = true) {
  const keys: string[] = []
  const bypasses: string[] = []
  const custom: string[] = []
  for (const seg of plain(value).split(';').map((x) => x.trim()).filter(Boolean)) {
    const qual = /^(.*?)\s+from\s+(nonmagical|non-magical)\s+(?:attacks|weapons)(.*)$/i.exec(seg)
    const head = qual ? qual[1] : seg
    const items = head.split(/,\s*|\s+and\s+/).map((x) => x.replace(/^and\s+/i, '').trim().toLowerCase()).filter(Boolean)
    const ok = items.length && items.every((i) => known.includes(i))
    const tail = qual?.[3] ?? ''
    const tailOk = !tail || /^\s*(?:that aren't|not made with)\s+(silvered|adamantine)(?:\s+weapons)?\s*$/i.test(tail)
    if (ok && withBypass && qual && tailOk) {
      keys.push(...items)
      bypasses.push('mgc')
      if (/silvered/i.test(tail)) bypasses.push('sil')
      if (/adamantine/i.test(tail)) bypasses.push('ada')
    } else if (ok && !qual) keys.push(...items)
    else custom.push(seg)
  }
  const out: Record<string, unknown> = { value: [...new Set(keys)], custom: custom.join('; ') }
  if (withBypass) out.bypasses = [...new Set(bypasses)]
  return out
}

function languages(text: string) {
  const value: string[] = []
  const custom: string[] = []
  const communication: Record<string, { value: number; units: string }> = {}
  for (const it of plain(text).split(/[,;]/).map((x) => x.trim()).filter((x) => x && x !== '-')) {
    const tele = /^telepathy\s+(\d+)\s*(?:ft|feet)/i.exec(it)
    const key = LANGUAGE_KEY[it.toLowerCase()]
    if (tele) communication.telepathy = { value: Number(tele[1]), units: 'ft' }
    else if (key) value.push(key)
    else custom.push(it)
  }
  return { value, custom: custom.join('; '), communication }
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
  for (const it of plain(text).split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
    const r = /^(blindsight|darkvision|tremorsense|truesight)\s+(\d+)\s*ft\.?\s*(.*)$/i.exec(it)
    if (r) {
      out[r[1].toLowerCase()] = Number(r[2])
      if (r[3]) special.push(it)
    } else if (!/^passive perception/i.test(it)) special.push(it)
  }
  out.special = special.join(', ')
  return out
}

/** How the export went, for the message shown after downloading. */
export interface FoundryReport {
  rollable: number
  textOnly: string[]
}

export function toFoundry(m: Monster): { actor: Record<string, unknown>; report: FoundryReport } {
  const meta = plain(m.meta)
  const sizeWord = meta.split(/\s+/)[0]?.toLowerCase() ?? 'medium'
  const size = SIZE[sizeWord] ?? 'med'
  const metaRest = SIZE[sizeWord] ? meta.slice(sizeWord.length).trim() : meta
  const [typePart, ...alignParts] = metaRest.split(',')
  const typeMatch = /^([^(]+?)\s*(?:\(([^)]*)\))?$/.exec((typePart ?? '').trim())
  const swarm = /^swarm of (tiny|small|medium|large|huge) (.+)$/i.exec(typeMatch?.[1] ?? '')
  const pb = monsterProf(m)

  const savesText = plain(filled(m, m.props.saves ?? ''))
  const saveKeys = new Set(
    savesText.split(',').map((x) => x.trim().slice(0, 3).toLowerCase()).filter((k) => (ABILITY_KEYS as readonly string[]).includes(k)),
  )
  const abilities = Object.fromEntries(ABILITY_KEYS.map((k) => [k, { value: m.abilities[k], proficient: saveKeys.has(k) ? 1 : 0 }]))

  const skills: Record<string, { value: number; ability: AbilityKey }> = {}
  for (const it of plain(filled(m, m.props.skills ?? '')).split(',').map((x) => x.trim()).filter(Boolean)) {
    const r = /^(.+?)\s*([+-])\s*(\d+)$/.exec(it)
    if (!r) continue
    const sk = SKILLS.find((x) => x.name.toLowerCase() === r[1].toLowerCase())
    const key = SKILL_KEY[r[1].toLowerCase()]
    if (!sk || !key) continue
    const bonus = (r[2] === '+' ? 1 : -1) * Number(r[3])
    const base = mod(m.abilities[sk.abil])
    skills[key] = { value: bonus >= base + 2 * pb ? 2 : bonus > base ? 1 : 0, ability: sk.abil }
  }

  const hpText = plain(filled(m, m.hp))
  const hp = /^(\d+)\s*(?:\(([^)]+)\))?/.exec(hpText)
  const acText = plain(filled(m, m.ac))
  const ac = Number(/^(\d+)/.exec(acText)?.[1] ?? 10)

  let sort = 100000
  const outs = m.sections.flatMap((s) =>
    s.entries
      .filter((e) => e.name.trim() || e.text.trim())
      .map((e, i) => {
        const name = filled(m, e.name) || `${s.title || 'Effect'} ${i + 1}`
        return { out: featItem(s, name, filled(m, e.text), (sort += 100000)) }
      }),
  )
  const report: FoundryReport = { rollable: 0, textOnly: [] }
  for (const { out } of outs) {
    if (out.rolls) report.rollable++
    else if (out.textOnly) report.textOnly.push(String(out.item.name))
  }


  // Section intros/outros (legendary rules, lair and regional text) go in the biography.
  const notes = m.sections
    .filter((s) => s.intro.trim() || s.outro.trim())
    .map((s) => `<h3>${esc(s.title || 'Traits')}</h3>${s.intro.trim() ? html(filled(m, s.intro)) : ''}${s.outro.trim() ? html(filled(m, s.outro)) : ''}`)
    .join('')
  const legendary = m.sections.find((s) => s.kind === 'legendary' && (s.entries.length || s.intro.trim()))
  const legIntro = legendary ? plain(filled(m, legendary.intro)) : ''
  const legCount = legendary ? Number(/can take (\d+) legendary actions|Legendary Action Uses:\s*(\d+)/i.exec(legIntro)?.slice(1).find(Boolean) ?? 3) : 0
  const legres = outs.find((o) => o.out.legres)?.out.legres ?? 0
  const lair = m.sections.find((s) => s.kind === 'lair' && s.entries.length)
  const lairInit = Number(/initiative count (\d+)/i.exec(lair ? plain(filled(m, lair.intro)) : '')?.[1] ?? 20)

  const actor = {
    name: m.name,
    type: 'npc',
    img: 'icons/svg/mystery-man.svg',
    system: {
      abilities,
      attributes: {
        ac: { flat: ac, calc: /natural armor/i.test(acText) ? 'natural' : 'flat', formula: '' },
        hp: { value: Number(hp?.[1] ?? 1), max: Number(hp?.[1] ?? 1), temp: null, tempmax: null, formula: (hp?.[2] ?? '').trim() },
        movement: movement(plain(filled(m, m.speed))),
        senses: senses(filled(m, m.senses)),
      },
      details: {
        cr: crToNumber(m.cr),
        alignment: alignParts.join(',').trim(),
        type: swarm
          ? { value: swarm[2].replace(/s$/, '').toLowerCase(), subtype: typeMatch?.[2] ?? '', swarm: SIZE[swarm[1].toLowerCase()], custom: '' }
          : { value: (typeMatch?.[1] ?? '').toLowerCase(), subtype: typeMatch?.[2] ?? '', swarm: '', custom: '' },
        biography: { value: notes, public: '' },
      },
      traits: {
        size,
        languages: languages(filled(m, m.languages)),
        dv: traitList(filled(m, m.props.vulnerabilities ?? ''), DAMAGE_TYPES),
        dr: traitList(filled(m, m.props.resistances ?? ''), DAMAGE_TYPES),
        di: traitList(filled(m, m.props.immunities ?? ''), DAMAGE_TYPES),
        ci: traitList(filled(m, m.props.conditionImmunities ?? ''), CONDITIONS, false),
      },
      skills,
      resources: {
        legact: { value: legCount, max: legCount },
        legres: { value: legres, max: legres },
        lair: { value: !!lair, initiative: lair ? lairInit : null },
      },
    },
    items: outs.map((o) => o.out.item),
    effects: [],
    flags: {},
    prototypeToken: {
      name: m.name,
      actorLink: false,
      disposition: -1,
      width: TOKEN_SIZE[size],
      height: TOKEN_SIZE[size],
      displayBars: 20,
      bar1: { attribute: 'attributes.hp' },
      bar2: { attribute: legCount ? 'resources.legact' : null },
    },
    _stats: { systemId: 'dnd5e', systemVersion: '4.4.0' },
  }
  return { actor, report }
}
