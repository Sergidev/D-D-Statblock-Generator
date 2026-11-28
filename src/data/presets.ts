// Monster presets. All stat blocks below are from the System Reference Document 5.1
// by Wizards of the Coast LLC, licensed under CC-BY-4.0. See SRD_NOTICE in ../App.tsx.
import type { Monster, Section, SectionKind } from '../types'
import { DEFAULT_TITLES, uid } from '../lib/util'

const e = (name: string, text: string) => ({ id: uid(), name, text })
const s = (kind: SectionKind, entries: ReturnType<typeof e>[], intro = '', outro = ''): Section => ({
  id: uid(),
  kind,
  title: DEFAULT_TITLES[kind],
  intro,
  entries,
  outro,
})
const ab = (str: number, dex: number, con: number, int: number, wis: number, cha: number) => ({ str, dex, con, int, wis, cha })

export interface Preset {
  id: string
  label: string
  cr: string
  build: () => Monster
}

export const blankMonster = (): Monster => ({
  name: 'Monster',
  meta: 'Medium humanoid, any alignment',
  ac: '10',
  hp: '22 (5d8)',
  speed: '30 ft.',
  abilities: ab(10, 10, 10, 10, 10, 10),
  props: {},
  senses: 'passive Perception 10',
  languages: '—',
  cr: '1',
  sections: [
    s('traits', [e('Trait Name', 'Describe what this creature can do. Click any text on the stat block to edit it.')]),
    s('actions', [e('Slam', 'Melee Weapon Attack: +2 to hit, reach 5 ft., one target. Hit: 3 (1d6) bludgeoning damage.')]),
  ],
})

export const PRESETS: Preset[] = [
  { id: 'blank', label: 'Blank', cr: '1', build: blankMonster },
  {
    id: 'goblin', label: 'Goblin', cr: '1/4',
    build: () => ({
      name: 'Goblin', meta: 'Small humanoid (goblinoid), neutral evil',
      ac: '15 (leather armor, shield)', hp: '7 (2d6)', speed: '30 ft.',
      abilities: ab(8, 14, 10, 10, 8, 8),
      props: { skills: 'Stealth +6' },
      senses: 'darkvision 60 ft., passive Perception 9', languages: 'Common, Goblin', cr: '1/4',
      sections: [
        s('traits', [e('Nimble Escape', 'The goblin can take the Disengage or Hide action as a bonus action on each of its turns.')]),
        s('actions', [
          e('Scimitar', 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.'),
          e('Shortbow', 'Ranged Weapon Attack: +4 to hit, range 80/320 ft., one target. Hit: 5 (1d6 + 2) piercing damage.'),
        ]),
      ],
    }),
  },
  {
    id: 'orc', label: 'Orc', cr: '1/2',
    build: () => ({
      name: 'Orc', meta: 'Medium humanoid (orc), chaotic evil',
      ac: '13 (hide armor)', hp: '15 (2d8 + 6)', speed: '30 ft.',
      abilities: ab(16, 12, 16, 7, 11, 10),
      props: { skills: 'Intimidation +2' },
      senses: 'darkvision 60 ft., passive Perception 10', languages: 'Common, Orc', cr: '1/2',
      sections: [
        s('traits', [e('Aggressive', 'As a bonus action, the orc can move up to its speed toward a hostile creature that it can see.')]),
        s('actions', [
          e('Greataxe', 'Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 9 (1d12 + 3) slashing damage.'),
          e('Javelin', 'Melee or Ranged Weapon Attack: +5 to hit, reach 5 ft. or range 30/120 ft., one target. Hit: 6 (1d6 + 3) piercing damage.'),
        ]),
      ],
    }),
  },
  {
    id: 'wolf', label: 'Wolf', cr: '1/4',
    build: () => ({
      name: 'Wolf', meta: 'Medium beast, unaligned',
      ac: '13 (natural armor)', hp: '11 (2d8 + 2)', speed: '40 ft.',
      abilities: ab(12, 15, 12, 3, 12, 6),
      props: { skills: 'Perception +3, Stealth +4' },
      senses: 'passive Perception 13', languages: '—', cr: '1/4',
      sections: [
        s('traits', [
          e('Keen Hearing and Smell', 'The wolf has advantage on Wisdom (Perception) checks that rely on hearing or smell.'),
          e('Pack Tactics', "The wolf has advantage on an attack roll against a creature if at least one of the wolf's allies is within 5 feet of the creature and the ally isn't incapacitated."),
        ]),
        s('actions', [
          e('Bite', 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage. If the target is a creature, it must succeed on a DC 11 Strength saving throw or be knocked prone.'),
        ]),
      ],
    }),
  },
  {
    id: 'skeleton', label: 'Skeleton', cr: '1/4',
    build: () => ({
      name: 'Skeleton', meta: 'Medium undead, lawful evil',
      ac: '13 (armor scraps)', hp: '13 (2d8 + 4)', speed: '30 ft.',
      abilities: ab(10, 14, 15, 6, 8, 5),
      props: { vulnerabilities: 'bludgeoning', immunities: 'poison', conditionImmunities: 'exhaustion, poisoned' },
      senses: 'darkvision 60 ft., passive Perception 9', languages: "understands all languages it knew in life but can't speak", cr: '1/4',
      sections: [
        s('actions', [
          e('Shortsword', 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) piercing damage.'),
          e('Shortbow', 'Ranged Weapon Attack: +4 to hit, range 80/320 ft., one target. Hit: 5 (1d6 + 2) piercing damage.'),
        ]),
      ],
    }),
  },
  {
    id: 'zombie', label: 'Zombie', cr: '1/4',
    build: () => ({
      name: 'Zombie', meta: 'Medium undead, neutral evil',
      ac: '8', hp: '22 (3d8 + 9)', speed: '20 ft.',
      abilities: ab(13, 6, 16, 3, 6, 5),
      props: { saves: 'Wis +0', immunities: 'poison', conditionImmunities: 'poisoned' },
      senses: 'darkvision 60 ft., passive Perception 8', languages: "understands the languages it knew in life but can't speak", cr: '1/4',
      sections: [
        s('traits', [e('Undead Fortitude', 'If damage reduces the zombie to 0 hit points, it must make a Constitution saving throw with a DC of 5 + the damage taken, unless the damage is radiant or from a critical hit. On a success, the zombie drops to 1 hit point instead.')]),
        s('actions', [e('Slam', 'Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 4 (1d6 + 1) bludgeoning damage.')]),
      ],
    }),
  },
  {
    id: 'bandit-captain', label: 'Bandit Captain', cr: '2',
    build: () => ({
      name: 'Bandit Captain', meta: 'Medium humanoid (any race), any non-lawful alignment',
      ac: '15 (studded leather)', hp: '65 (10d8 + 20)', speed: '30 ft.',
      abilities: ab(15, 16, 14, 14, 11, 14),
      props: { saves: 'Str +4, Dex +5, Wis +2', skills: 'Athletics +4, Deception +4' },
      senses: 'passive Perception 10', languages: 'any two languages', cr: '2',
      sections: [
        s('actions', [
          e('Multiattack', 'The captain makes three melee attacks: two with its scimitar and one with its dagger. Or the captain makes two ranged attacks with its daggers.'),
          e('Scimitar', 'Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 6 (1d6 + 3) slashing damage.'),
          e('Dagger', 'Melee or Ranged Weapon Attack: +5 to hit, reach 5 ft. or range 20/60 ft., one target. Hit: 5 (1d4 + 3) piercing damage.'),
        ]),
        s('reactions', [e('Parry', 'The captain adds 2 to its AC against one melee attack that would hit it. To do so, the captain must see the attacker and be wielding a melee weapon.')]),
      ],
    }),
  },
  {
    id: 'ogre', label: 'Ogre', cr: '2',
    build: () => ({
      name: 'Ogre', meta: 'Large giant, chaotic evil',
      ac: '11 (hide armor)', hp: '59 (7d10 + 21)', speed: '40 ft.',
      abilities: ab(19, 8, 16, 5, 7, 7),
      props: {},
      senses: 'darkvision 60 ft., passive Perception 8', languages: 'Common, Giant', cr: '2',
      sections: [
        s('actions', [
          e('Greatclub', 'Melee Weapon Attack: +6 to hit, reach 5 ft., one target. Hit: 13 (2d8 + 4) bludgeoning damage.'),
          e('Javelin', 'Melee or Ranged Weapon Attack: +6 to hit, reach 5 ft. or range 30/120 ft., one target. Hit: 11 (2d6 + 4) piercing damage.'),
        ]),
      ],
    }),
  },
  {
    id: 'owlbear', label: 'Owlbear', cr: '3',
    build: () => ({
      name: 'Owlbear', meta: 'Large monstrosity, unaligned',
      ac: '13 (natural armor)', hp: '59 (7d10 + 21)', speed: '40 ft.',
      abilities: ab(20, 12, 17, 3, 12, 7),
      props: { skills: 'Perception +3' },
      senses: 'darkvision 60 ft., passive Perception 13', languages: '—', cr: '3',
      sections: [
        s('traits', [e('Keen Sight and Smell', 'The owlbear has advantage on Wisdom (Perception) checks that rely on sight or smell.')]),
        s('actions', [
          e('Multiattack', 'The owlbear makes two attacks: one with its beak and one with its claws.'),
          e('Beak', 'Melee Weapon Attack: +7 to hit, reach 5 ft., one creature. Hit: 10 (1d10 + 5) piercing damage.'),
          e('Claws', 'Melee Weapon Attack: +7 to hit, reach 5 ft., one target. Hit: 14 (2d8 + 5) slashing damage.'),
        ]),
      ],
    }),
  },
  {
    id: 'troll', label: 'Troll', cr: '5',
    build: () => ({
      name: 'Troll', meta: 'Large giant, chaotic evil',
      ac: '15 (natural armor)', hp: '84 (8d10 + 40)', speed: '30 ft.',
      abilities: ab(18, 13, 20, 7, 9, 7),
      props: { skills: 'Perception +2' },
      senses: 'darkvision 60 ft., passive Perception 12', languages: 'Giant', cr: '5',
      sections: [
        s('traits', [
          e('Keen Smell', 'The troll has advantage on Wisdom (Perception) checks that rely on smell.'),
          e('Regeneration', "The troll regains 10 hit points at the start of its turn. If the troll takes acid or fire damage, this trait doesn't function at the start of the troll's next turn. The troll dies only if it starts its turn with 0 hit points and doesn't regenerate."),
        ]),
        s('actions', [
          e('Multiattack', 'The troll makes three attacks: one with its bite and two with its claws.'),
          e('Bite', 'Melee Weapon Attack: +7 to hit, reach 5 ft., one target. Hit: 7 (1d6 + 4) piercing damage.'),
          e('Claw', 'Melee Weapon Attack: +7 to hit, reach 5 ft., one target. Hit: 11 (2d6 + 4) slashing damage.'),
        ]),
      ],
    }),
  },
  {
    id: 'mage', label: 'Mage', cr: '6',
    build: () => ({
      name: 'Mage', meta: 'Medium humanoid (any race), any alignment',
      ac: '12 (15 with mage armor)', hp: '40 (9d8)', speed: '30 ft.',
      abilities: ab(9, 14, 11, 17, 12, 11),
      props: { saves: 'Int +6, Wis +4', skills: 'Arcana +6, History +6' },
      senses: 'passive Perception 11', languages: 'any four languages', cr: '6',
      sections: [
        s('traits', [
          e('Spellcasting', 'The mage is a 9th-level spellcaster. Its spellcasting ability is Intelligence (spell save DC 14, +6 to hit with spell attacks). The mage has the following wizard spells prepared:\nCantrips (at will): *fire bolt, light, mage hand, prestidigitation*\n1st level (4 slots): *detect magic, mage armor, magic missile, shield*\n2nd level (3 slots): *misty step, suggestion*\n3rd level (3 slots): *counterspell, fireball, fly*\n4th level (3 slots): *greater invisibility, ice storm*\n5th level (1 slot): *cone of cold*'),
        ]),
        s('actions', [e('Dagger', 'Melee or Ranged Weapon Attack: +5 to hit, reach 5 ft. or range 20/60 ft., one target. Hit: 4 (1d4 + 2) piercing damage.')]),
      ],
    }),
  },
  {
    id: 'adult-red-dragon', label: 'Adult Red Dragon', cr: '17',
    build: () => ({
      name: 'Adult Red Dragon', meta: 'Huge dragon, chaotic evil',
      ac: '19 (natural armor)', hp: '256 (19d12 + 133)', speed: '40 ft., climb 40 ft., fly 80 ft.',
      abilities: ab(27, 10, 25, 16, 13, 21),
      props: { saves: 'Dex +6, Con +13, Wis +7, Cha +11', skills: 'Perception +13, Stealth +6', immunities: 'fire' },
      senses: 'blindsight 60 ft., darkvision 120 ft., passive Perception 23', languages: 'Common, Draconic', cr: '17',
      sections: [
        s('traits', [e('Legendary Resistance (3/Day)', 'If the dragon fails a saving throw, it can choose to succeed instead.')]),
        s('actions', [
          e('Multiattack', 'The dragon can use its Frightful Presence. It then makes three attacks: one with its bite and two with its claws.'),
          e('Bite', 'Melee Weapon Attack: +14 to hit, reach 10 ft., one target. Hit: 19 (2d10 + 8) piercing damage plus 7 (2d6) fire damage.'),
          e('Claw', 'Melee Weapon Attack: +14 to hit, reach 5 ft., one target. Hit: 15 (2d6 + 8) slashing damage.'),
          e('Tail', 'Melee Weapon Attack: +14 to hit, reach 15 ft., one target. Hit: 17 (2d8 + 8) bludgeoning damage.'),
          e('Frightful Presence', "Each creature of the dragon's choice that is within 120 feet of the dragon and aware of it must succeed on a DC 19 Wisdom saving throw or become frightened for 1 minute. A creature can repeat the saving throw at the end of each of its turns, ending the effect on itself on a success. If a creature's saving throw is successful or the effect ends for it, the creature is immune to the dragon's Frightful Presence for the next 24 hours."),
          e('Fire Breath (Recharge 5–6)', 'The dragon exhales fire in a 60-foot cone. Each creature in that area must make a DC 21 Dexterity saving throw, taking 63 (18d6) fire damage on a failed save, or half as much damage on a successful one.'),
        ]),
        s('legendary', [
          e('Detect', 'The dragon makes a Wisdom (Perception) check.'),
          e('Tail Attack', 'The dragon makes a tail attack.'),
          e('Wing Attack (Costs 2 Actions)', 'The dragon beats its wings. Each creature within 10 feet of the dragon must succeed on a DC 22 Dexterity saving throw or take 15 (2d6 + 8) bludgeoning damage and be knocked prone. The dragon can then fly up to half its flying speed.'),
        ], 'The dragon can take 3 legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature\'s turn. The dragon regains spent legendary actions at the start of its turn.'),
      ],
    }),
  },
]
