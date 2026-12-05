// Preset monsters, all open-licensed (see public/licenses.html), converted from Open5e data by
// scripts/build-monsters.py. A small index is loaded for the picker; each book's stat blocks are a
// separate chunk fetched only when one of its monsters is picked.
import type { Monster, Section } from '../types'
import { DEFAULT_TITLES, uid } from '../lib/util'
import type { Library, LibraryTranslation } from './library'

type RawSection = Omit<Section, 'id' | 'title' | 'entries'> & { entries: { name: string; text: string }[] }
export type RawMonster = Omit<Monster, 'sections'> & { sections: RawSection[] }

export type SourceId = 'srd51' | 'srd52' | 'tob' | 'tob2' | 'tob3' | 'cc' | 'a5emm' | 'bfrd'

export interface SourceInfo {
  id: SourceId
  label: string
  short: string
}

export const SOURCES: SourceInfo[] = [
  { id: 'srd51', label: 'SRD 5.1 (2014 rules)', short: 'SRD 5.1' },
  { id: 'srd52', label: 'SRD 5.2 (2024 rules)', short: 'SRD 5.2' },
  { id: 'tob', label: 'Tome of Beasts', short: 'ToB' },
  { id: 'tob2', label: 'Tome of Beasts 2', short: 'ToB2' },
  { id: 'tob3', label: 'Tome of Beasts 3', short: 'ToB3' },
  { id: 'cc', label: 'Creature Codex', short: 'CC' },
  { id: 'a5emm', label: 'Level Up A5E Monstrous Menagerie', short: 'A5E' },
  { id: 'bfrd', label: 'Black Flag Reference Document', short: 'BFRD' },
]
export const SOURCE_BY_ID = Object.fromEntries(SOURCES.map((s) => [s.id, s])) as Record<SourceId, SourceInfo>

const CHUNKS: Record<SourceId, () => Promise<{ default: unknown }>> = {
  srd51: () => import('./monsters/srd51.json'),
  srd52: () => import('./monsters/srd52.json'),
  tob: () => import('./monsters/tob.json'),
  tob2: () => import('./monsters/tob2.json'),
  tob3: () => import('./monsters/tob3.json'),
  cc: () => import('./monsters/cc.json'),
  a5emm: () => import('./monsters/a5emm.json'),
  bfrd: () => import('./monsters/bfrd.json'),
}

export interface PresetRef {
  name: string
  cr: string
  meta: string
  source: SourceId
  i: number
}

let indexCache: Promise<PresetRef[]> | null = null
export function loadPresetIndex(): Promise<PresetRef[]> {
  indexCache ??= import('./monsters/index.json').then((m) =>
    (m.default as [string, string, string, SourceId, number][]).map(([name, cr, meta, source, i]) => ({ name, cr, meta, source, i })),
  )
  return indexCache
}

const chunkCache = new Map<SourceId, Promise<RawMonster[]>>()
export function loadPreset(ref: PresetRef): Promise<RawMonster> {
  let chunk = chunkCache.get(ref.source)
  if (!chunk) {
    chunk = CHUNKS[ref.source]().then((m) => m.default as RawMonster[])
    chunk.catch(() => chunkCache.delete(ref.source))
    chunkCache.set(ref.source, chunk)
  }
  return chunk.then((list) => list[ref.i])
}

let esCache: Promise<LibraryTranslation> | null = null
/** Spanish names and texts for the ability library, loaded only when the site is in Spanish. */
export function loadLibraryEs(): Promise<LibraryTranslation> {
  esCache ??= import('./srd-library.es.json').then((l) => l.default as unknown as LibraryTranslation)
  esCache.catch(() => (esCache = null))
  return esCache
}

let libraryCache: Promise<Library> | null = null
export function loadSrdLibrary(): Promise<Library> {
  libraryCache ??= import('./srd-library.json').then((l) => l.default as unknown as Library)
  return libraryCache
}

export function buildMonster(raw: RawMonster): Monster {
  return {
    ...raw,
    abilities: { ...raw.abilities },
    props: { ...raw.props },
    sections: raw.sections.map((s) => ({
      ...s,
      id: uid(),
      title: DEFAULT_TITLES[s.kind],
      entries: s.entries.map((e) => ({ ...e, id: uid() })),
    })),
  }
}

export const blankMonster = (): Monster => ({
  name: 'Monster',
  meta: 'Medium humanoid, any alignment',
  ac: '10',
  hp: '22 (5d8)',
  speed: '30 ft.',
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  props: {},
  senses: 'passive Perception 10',
  languages: '—',
  cr: '1',
  sections: [
    { id: uid(), kind: 'traits', title: '', intro: '', outro: '', entries: [{ id: uid(), name: 'Trait Name', text: 'Click any text on the stat block to edit it.' }] },
    { id: uid(), kind: 'actions', title: 'Actions', intro: '', outro: '', entries: [{ id: uid(), name: 'Slam', text: 'Melee Weapon Attack: +2 to hit, reach 5 ft., one target. Hit: 3 (1d6) bludgeoning damage.' }] },
  ],
})

/** Goblin from SRD 5.1, used as the very first stat block so the page opens populated. */
export const starterMonster = (): Monster => ({
  name: 'Goblin',
  meta: 'Small humanoid (goblinoid), neutral evil',
  ac: '15 (leather armor, shield)',
  hp: '7 (2d6)',
  speed: '30 ft.',
  abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
  props: { skills: 'Stealth +6' },
  senses: 'darkvision 60 ft., passive Perception 9',
  languages: 'Common, Goblin',
  cr: '1/4',
  sections: [
    { id: uid(), kind: 'traits', title: '', intro: '', outro: '', entries: [{ id: uid(), name: 'Nimble Escape', text: 'The goblin can take the Disengage or Hide action as a bonus action on each of its turns.' }] },
    {
      id: uid(), kind: 'actions', title: 'Actions', intro: '', outro: '',
      entries: [
        { id: uid(), name: 'Scimitar', text: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.' },
        { id: uid(), name: 'Shortbow', text: 'Ranged Weapon Attack: +4 to hit, range 80/320 ft., one target. Hit: 5 (1d6 + 2) piercing damage.' },
      ],
    },
  ],
})
