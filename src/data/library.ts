// Ability library. Curated text below is from the System Reference Document 5.1 (CC-BY-4.0),
// except the lair action / regional effect / mythic examples, which are original sample text.
// The bulk of the library (srd-library.json) is generated from the SRD 5.1 monsters.
// {the} / {The} are replaced with the creature's name on insert ("the goblin").
import type { SectionKind } from '../types'

export interface LibEntry {
  name: string
  text: string
  from?: string
  /** English name, kept when the entry is shown translated. */
  en?: string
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

/** The same section templates in Spanish, used when the site is in Spanish. */
export const SECTION_TEMPLATES_ES: Partial<Record<SectionKind, SectionTemplate>> = {
  legendary: {
    intro:
      'La criatura puede realizar 3 acciones legendarias, elegidas entre las opciones siguientes. Solo puede usar una opción de acción legendaria a la vez y solo al final del turno de otra criatura. Recupera las acciones legendarias gastadas al inicio de su turno.',
    outro: '',
    entries: [
      { name: 'Detectar', text: 'La criatura hace una prueba de Sabiduría (Percepción).' },
      { name: 'Ataque', text: 'La criatura hace un ataque con arma.' },
      { name: 'Moverse', text: 'La criatura se mueve hasta la mitad de su velocidad sin provocar ataques de oportunidad.' },
    ],
  },
  lair: {
    intro:
      'Cuando combate dentro de su guarida, la criatura puede invocar la magia del lugar para realizar acciones de guarida. En la cuenta de iniciativa 20 (perdiendo los empates), realiza una acción de guarida para provocar uno de los siguientes efectos; no puede usar el mismo efecto dos asaltos seguidos:',
    outro: '',
    entries: [
      { name: '', text: 'El suelo tiembla. Cada criatura que esté sobre el suelo a 60 pies o menos de la criatura debe superar una tirada de salvación de Destreza CD 15 o quedar derribada.' },
      { name: '', text: 'Un polvo asfixiante llena una esfera de 20 pies de radio centrada en un punto que la criatura pueda ver a 120 pies o menos. La zona queda muy oscurecida hasta la cuenta de iniciativa 20 del asalto siguiente.' },
      { name: '', text: 'Raíces o cadenas surgen de una superficie que la criatura pueda ver a 60 pies o menos. Una criatura de su elección en esa zona debe superar una tirada de salvación de Fuerza CD 15 o quedar apresada hasta la cuenta de iniciativa 20 del asalto siguiente.' },
    ],
  },
  regional: {
    intro: 'La región que rodea la guarida de la criatura está alterada por su presencia, lo que crea uno o más de los siguientes efectos:',
    outro: 'Si la criatura muere, estos efectos se desvanecen en 1d10 días.',
    entries: [
      { name: '', text: 'Las fuentes de agua a 1 milla o menos de la guarida se vuelven fétidas y salobres.' },
      { name: '', text: 'Las bestias a 6 millas o menos de la guarida se vuelven asustadizas y hostiles con los forasteros.' },
      { name: '', text: 'Niebla o humo cubren el terreno a 2 millas o menos, que queda ligeramente oscurecido.' },
    ],
  },
  mythic: {
    intro: 'Si el rasgo mítico de la criatura está activo, puede usar las opciones siguientes como acciones legendarias.',
    outro: '',
    entries: [{ name: 'Oleada', text: 'La criatura se mueve hasta su velocidad, y cada criatura a 5 pies o menos de la que pase recibe 7 (2d6) de daño de fuerza.' }],
  },
  bonus: { intro: '', outro: '', entries: [{ name: 'Paso rápido', text: 'La criatura realiza la acción de Correr o Destrabarse.' }] },
  reactions: {
    intro: '',
    outro: '',
    entries: [{ name: 'Parada', text: 'La criatura suma 2 a su CA contra un ataque cuerpo a cuerpo que fuera a impactarla. Para ello, debe ver al atacante y empuñar un arma cuerpo a cuerpo.' }],
  },
}

/** Spanish names and texts for the ability library, keyed by English name. */
export type LibraryTranslation = Record<LibKind, Record<string, [string, string]>>

/** Show the library translated: each entry keeps its English name in `en` so search finds both. */
export function translateLibrary(lib: Library, tr: LibraryTranslation): Library {
  const out = {} as Library
  for (const k of Object.keys(lib) as LibKind[]) {
    out[k] = lib[k]
      .map((e) => {
        const t = tr[k]?.[e.name]
        return t ? { ...e, name: t[0], text: t[1], en: e.name } : e
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }
  return out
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
