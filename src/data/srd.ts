// SRD 5.1 monsters (CC-BY-4.0), converted from Open5e's "wotc-srd" dataset.
// Loaded lazily so the first paint doesn't wait for ~500 KB of JSON.
import type { Monster, Section } from '../types'
import { DEFAULT_TITLES, uid } from '../lib/util'
import type { Library } from './library'

type RawSection = Omit<Section, 'id' | 'title' | 'entries'> & { entries: { name: string; text: string }[] }
export type RawMonster = Omit<Monster, 'sections'> & { sections: RawSection[] }

export interface SrdData {
  monsters: RawMonster[]
  library: Library
}

let cache: Promise<SrdData> | null = null
export function loadSrd(): Promise<SrdData> {
  cache ??= Promise.all([import('./srd-monsters.json'), import('./srd-library.json')]).then(([m, l]) => ({
    monsters: m.default as unknown as RawMonster[],
    library: l.default as unknown as Library,
  }))
  return cache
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
