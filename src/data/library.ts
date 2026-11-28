// Ability library. Curated text below is from the System Reference Document 5.1 (CC-BY-4.0),
// except the lair action / regional effect / mythic examples, which are original sample text.
// The bulk of the library (srd-library.json) is generated from the SRD 5.1 monsters.
// {the} / {The} are replaced with the creature's name on insert ("the goblin").
import type { SectionKind } from '../types'

export interface LibEntry {
  name: string
  text: string
  from?: string
}

export type LibKind = 'traits' | 'actions' | 'reactions' | 'legendary'
export type Library = Record<LibKind, LibEntry[]>

export interface SectionTemplate {
  intro: string
  outro: string
  entries: { name: string; text: string }[]
}

export const TOGGLE_SECTIONS: SectionKind[] = ['bonus', 'reactions', 'legendary', 'mythic', 'lair', 'regional']

export const SECTION_TEMPLATES: Partial<Record<SectionKind, SectionTemplate>> = {
  legendary: {
    intro:
      "{The} can take 3 legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature's turn. {The} regains spent legendary actions at the start of its turn.",
    outro: '',
    entries: [
      { name: 'Detect', text: '{The} makes a Wisdom (Perception) check.' },
      { name: 'Attack', text: '{The} makes one weapon attack.' },
      { name: 'Move', text: '{The} moves up to half its speed without provoking opportunity attacks.' },
    ],
  },
  lair: {
    intro:
      "When fighting inside its lair, {the} can invoke the ambient magic to take lair actions. On initiative count 20 (losing initiative ties), {the} takes a lair action to cause one of the following effects; {the} can't use the same effect two rounds in a row:",
    outro: '',
    entries: [
      { name: '', text: 'The ground trembles. Each creature standing on the ground within 60 feet of {the} must succeed on a DC 15 Dexterity saving throw or be knocked prone.' },
      { name: '', text: 'Choking dust fills a 20-foot-radius sphere centered on a point {the} can see within 120 feet of it. The area is heavily obscured until initiative count 20 on the next round.' },
      { name: '', text: 'Grasping roots or chains burst from a surface {the} can see within 60 feet of it. One creature of its choice in that area must succeed on a DC 15 Strength saving throw or be restrained until initiative count 20 on the next round.' },
    ],
  },
  regional: {
    intro: "The region around {the}'s lair is warped by its presence, which creates one or more of the following effects:",
    outro: 'If {the} dies, these effects fade over the course of 1d10 days.',
    entries: [
      { name: '', text: 'Water sources within 1 mile of the lair turn foul and brackish.' },
      { name: '', text: 'Beasts within 6 miles of the lair grow skittish and hostile toward outsiders.' },
      { name: '', text: 'Fog or smoke clings to the land within 2 miles of the lair, lightly obscuring it.' },
    ],
  },
  mythic: {
    intro: "If {the}'s mythic trait is active, it can use the options below as legendary actions.",
    outro: '',
    entries: [{ name: 'Surge', text: '{The} moves up to its speed, and each creature it passes within 5 feet of takes 7 (2d6) force damage.' }],
  },
  bonus: { intro: '', outro: '', entries: [{ name: 'Quick Step', text: '{The} takes the Dash or Disengage action.' }] },
  reactions: {
    intro: '',
    outro: '',
    entries: [{ name: 'Parry', text: '{The} adds 2 to its AC against one melee attack that would hit it. To do so, {the} must see the attacker and be wielding a melee weapon.' }],
  },
}

/** Generic building blocks that are always offered first. */
export const CURATED: Library = {
  traits: [
    { name: 'Legendary Resistance (3/Day)', text: 'If {the} fails a saving throw, it can choose to succeed instead.' },
    { name: 'Magic Resistance', text: '{The} has advantage on saving throws against spells and other magical effects.' },
    { name: 'Innate Spellcasting', text: "{The}'s innate spellcasting ability is Charisma (spell save DC [CHA SAVE]). It can innately cast the following spells, requiring no material components:\nAt will: *detect magic, mage hand*\n1/day each: *invisibility, sleep*" },
    { name: 'Spellcasting', text: '{The} is a 5th-level spellcaster. Its spellcasting ability is Intelligence (spell save DC [INT SAVE], [INT ATK] to hit with spell attacks). It has the following wizard spells prepared:\nCantrips (at will): *fire bolt, light, mage hand*\n1st level (4 slots): *magic missile, shield*\n2nd level (3 slots): *misty step*\n3rd level (2 slots): *fireball*' },
  ],
  actions: [
    { name: 'Multiattack', text: '{The} makes two attacks.' },
    { name: 'Melee Attack', text: 'Melee Weapon Attack: [STR ATK] to hit, reach 5 ft., one target. Hit: [STR 1D8] slashing damage.' },
    { name: 'Ranged Attack', text: 'Ranged Weapon Attack: [DEX ATK] to hit, range 80/320 ft., one target. Hit: [DEX 1D8] piercing damage.' },
    { name: 'Breath Weapon (Recharge 5–6)', text: '{The} exhales fire in a 30-foot cone. Each creature in that area must make a DC [CON SAVE] Dexterity saving throw, taking [4D10] fire damage on a failed save, or half as much damage on a successful one.' },
  ],
  reactions: [
    { name: 'Parry', text: '{The} adds 2 to its AC against one melee attack that would hit it. To do so, {the} must see the attacker and be wielding a melee weapon.' },
  ],
  legendary: [
    { name: 'Detect', text: '{The} makes a Wisdom (Perception) check.' },
    { name: 'Attack', text: '{The} makes one weapon attack.' },
    { name: 'Move', text: '{The} moves up to half its speed without provoking opportunity attacks.' },
  ],
}

export function mergeLibrary(srd: Library): Library {
  const out = {} as Library
  for (const k of Object.keys(CURATED) as LibKind[]) {
    const seen = new Set(CURATED[k].map((e) => e.name.toLowerCase()))
    out[k] = [...CURATED[k], ...srd[k].filter((e) => !seen.has(e.name.toLowerCase()))].sort((a, b) =>
      a.name.localeCompare(b.name),
    )
  }
  return out
}
