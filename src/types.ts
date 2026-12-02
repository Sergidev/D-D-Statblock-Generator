export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'
export const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

export interface Entry {
  id: string
  name: string
  text: string
}

export type SectionKind =
  | 'traits'
  | 'actions'
  | 'bonus'
  | 'reactions'
  | 'legendary'
  | 'mythic'
  | 'lair'
  | 'regional'

export interface Section {
  id: string
  kind: SectionKind
  title: string
  intro: string
  entries: Entry[]
  outro: string
}

export type OptionalProp =
  | 'saves'
  | 'skills'
  | 'vulnerabilities'
  | 'resistances'
  | 'immunities'
  | 'conditionImmunities'
  | 'gear'

export interface Monster {
  name: string
  /** How [MON] refers to the creature, e.g. "rat" for "Supersonic Giant Rat". */
  shortName?: string
  /** Proper name: [MON] reads "Strahd" instead of "the strahd". */
  properName?: boolean
  meta: string // "Medium humanoid (goblinoid), neutral evil"
  ac: string
  hp: string
  speed: string
  abilities: Record<AbilityKey, number>
  props: Partial<Record<OptionalProp, string>>
  senses: string
  languages: string
  cr: string
  /** Hand-set proficiency bonus; unset = from the CR. */
  profBonus?: number
  image?: string // data URL (token)
  sections: Section[]
  /** Two columns: id of the section or entry that starts the right column (unset = automatic). */
  columnBreak?: string
}

export interface FormatOptions {
  columns: 1 | 2
  theme: string
  accent: string
  text: string
  bar: string
  background: 'parchment' | 'plain' | 'dark' | 'none'
  headingFont: string
  bodyFont: string
  fontSize: number
  width: number
  bars: boolean
  exportType: 'jpg' | 'png'
  showImage: boolean
  imageSize: number
  showProfBonus: boolean
}

export const SAVE_APP = '5e-statblock-generator'

export interface SaveFile {
  /** Files saved before the rename say 'statforge'; both load. */
  app: typeof SAVE_APP | 'statforge'
  version: 1
  monster: Monster
  format: FormatOptions
  token?: { settings: unknown; source: string | null }
}

export const SECTION_ORDER: SectionKind[] = [
  'traits',
  'actions',
  'bonus',
  'reactions',
  'legendary',
  'mythic',
  'lair',
  'regional',
]
