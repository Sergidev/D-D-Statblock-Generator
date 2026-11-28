// One-click ability library. Text marked SRD comes from the System Reference Document 5.1
// (CC-BY-4.0). Lair action / regional effect examples are original sample text.
// {the} / {The} are replaced with the creature's name on insert ("the goblin").
import type { SectionKind } from '../types'

export interface LibraryItem {
  id: string
  label: string
  target: SectionKind
  name?: string
  text?: string
  /** For section-defining items (legendary/lair/regional): intro/outro and starter entries */
  intro?: string
  outro?: string
  entries?: { name: string; text: string }[]
}

export interface LibraryGroup {
  id: string
  items: LibraryItem[]
}

const LEGENDARY_INTRO =
  "{The} can take 3 legendary actions, choosing from the options below. Only one legendary action option can be used at a time and only at the end of another creature's turn. {The} regains spent legendary actions at the start of its turn."

export const LIBRARY: LibraryGroup[] = [
  {
    id: 'sections',
    items: [
      {
        id: 'legendary', label: 'Legendary Actions', target: 'legendary', intro: LEGENDARY_INTRO,
        entries: [
          { name: 'Detect', text: '{The} makes a Wisdom (Perception) check.' },
          { name: 'Attack', text: '{The} makes one weapon attack.' },
          { name: 'Move', text: '{The} moves up to half its speed without provoking opportunity attacks.' },
        ],
      },
      {
        id: 'lair', label: 'Lair Actions', target: 'lair',
        intro: 'When fighting inside its lair, {the} can invoke the ambient magic to take lair actions. On initiative count 20 (losing initiative ties), {the} takes a lair action to cause one of the following effects; {the} can\'t use the same effect two rounds in a row:',
        entries: [
          { name: '', text: 'The ground trembles. Each creature standing on the ground within 60 feet of {the} must succeed on a DC 15 Dexterity saving throw or be knocked prone.' },
          { name: '', text: 'Choking dust fills a 20-foot-radius sphere centered on a point {the} can see within 120 feet of it. The area is heavily obscured until initiative count 20 on the next round.' },
          { name: '', text: 'Grasping roots or chains burst from a surface {the} can see within 60 feet of it. One creature of its choice in that area must succeed on a DC 15 Strength saving throw or be restrained until initiative count 20 on the next round.' },
        ],
      },
      {
        id: 'regional', label: 'Regional Effects', target: 'regional',
        intro: "The region around {the}'s lair is warped by its presence, which creates one or more of the following effects:",
        entries: [
          { name: '', text: 'Water sources within 1 mile of the lair turn foul and brackish.' },
          { name: '', text: 'Beasts within 6 miles of the lair grow skittish and hostile toward outsiders.' },
          { name: '', text: 'Fog or smoke clings to the land within 2 miles of the lair, lightly obscuring it.' },
        ],
        outro: 'If {the} dies, these effects fade over the course of 1d10 days.',
      },
      {
        id: 'mythic', label: 'Mythic Actions', target: 'mythic',
        intro: "If {the}'s mythic trait is active, it can use the options below as legendary actions.",
        entries: [{ name: 'Surge', text: '{The} moves up to its speed, and each creature it passes within 5 feet of takes 7 (2d6) force damage.' }],
      },
      { id: 'bonus', label: 'Bonus Actions', target: 'bonus', entries: [] },
      { id: 'reactions', label: 'Reactions', target: 'reactions', entries: [] },
    ],
  },
  {
    id: 'traits',
    items: [
      { id: 'magic-resistance', label: 'Magic Resistance', target: 'traits', name: 'Magic Resistance', text: '{The} has advantage on saving throws against spells and other magical effects.' },
      { id: 'legendary-resistance', label: 'Legendary Resistance', target: 'traits', name: 'Legendary Resistance (3/Day)', text: 'If {the} fails a saving throw, it can choose to succeed instead.' },
      { id: 'pack-tactics', label: 'Pack Tactics', target: 'traits', name: 'Pack Tactics', text: "{The} has advantage on an attack roll against a creature if at least one of {the}'s allies is within 5 feet of the creature and the ally isn't incapacitated." },
      { id: 'keen-hs', label: 'Keen Hearing and Smell', target: 'traits', name: 'Keen Hearing and Smell', text: '{The} has advantage on Wisdom (Perception) checks that rely on hearing or smell.' },
      { id: 'keen-sight', label: 'Keen Sight', target: 'traits', name: 'Keen Sight', text: '{The} has advantage on Wisdom (Perception) checks that rely on sight.' },
      { id: 'sunlight', label: 'Sunlight Sensitivity', target: 'traits', name: 'Sunlight Sensitivity', text: 'While in sunlight, {the} has disadvantage on attack rolls, as well as on Wisdom (Perception) checks that rely on sight.' },
      { id: 'amphibious', label: 'Amphibious', target: 'traits', name: 'Amphibious', text: '{The} can breathe air and water.' },
      { id: 'spider-climb', label: 'Spider Climb', target: 'traits', name: 'Spider Climb', text: '{The} can climb difficult surfaces, including upside down on ceilings, without needing to make an ability check.' },
      { id: 'regeneration', label: 'Regeneration', target: 'traits', name: 'Regeneration', text: "{The} regains 10 hit points at the start of its turn. If {the} takes acid or fire damage, this trait doesn't function at the start of {the}'s next turn. {The} dies only if it starts its turn with 0 hit points and doesn't regenerate." },
      { id: 'undead-fortitude', label: 'Undead Fortitude', target: 'traits', name: 'Undead Fortitude', text: 'If damage reduces {the} to 0 hit points, it must make a Constitution saving throw with a DC of 5 + the damage taken, unless the damage is radiant or from a critical hit. On a success, {the} drops to 1 hit point instead.' },
      { id: 'turn-resistance', label: 'Turn Resistance', target: 'traits', name: 'Turn Resistance', text: '{The} has advantage on saving throws against any effect that turns undead.' },
      { id: 'incorporeal', label: 'Incorporeal Movement', target: 'traits', name: 'Incorporeal Movement', text: '{The} can move through other creatures and objects as if they were difficult terrain. It takes 5 (1d10) force damage if it ends its turn inside an object.' },
      { id: 'nimble-escape', label: 'Nimble Escape', target: 'traits', name: 'Nimble Escape', text: '{The} can take the Disengage or Hide action as a bonus action on each of its turns.' },
      { id: 'aggressive', label: 'Aggressive', target: 'traits', name: 'Aggressive', text: 'As a bonus action, {the} can move up to its speed toward a hostile creature that it can see.' },
      { id: 'pounce', label: 'Pounce', target: 'traits', name: 'Pounce', text: 'If {the} moves at least 20 feet straight toward a creature and then hits it with a claw attack on the same turn, that target must succeed on a DC 13 Strength saving throw or be knocked prone. If the target is prone, {the} can make one bite attack against it as a bonus action.' },
      { id: 'charge', label: 'Charge', target: 'traits', name: 'Charge', text: 'If {the} moves at least 20 feet straight toward a target and then hits it with a gore attack on the same turn, the target takes an extra 9 (2d8) piercing damage. If the target is a creature, it must succeed on a DC 13 Strength saving throw or be knocked prone.' },
      { id: 'flyby', label: 'Flyby', target: 'traits', name: 'Flyby', text: "{The} doesn't provoke opportunity attacks when it flies out of an enemy's reach." },
      { id: 'false-appearance', label: 'False Appearance', target: 'traits', name: 'False Appearance', text: 'While {the} remains motionless, it is indistinguishable from an ordinary object.' },
      { id: 'siege', label: 'Siege Monster', target: 'traits', name: 'Siege Monster', text: '{The} deals double damage to objects and structures.' },
      { id: 'devils-sight', label: "Devil's Sight", target: 'traits', name: "Devil's Sight", text: "Magical darkness doesn't impede {the}'s darkvision." },
      { id: 'hold-breath', label: 'Hold Breath', target: 'traits', name: 'Hold Breath', text: '{The} can hold its breath for 1 hour.' },
      { id: 'innate', label: 'Innate Spellcasting', target: 'traits', name: 'Innate Spellcasting', text: "{The}'s innate spellcasting ability is Charisma (spell save DC 13). It can innately cast the following spells, requiring no material components:\nAt will: *detect magic, mage hand*\n1/day each: *invisibility, sleep*" },
      { id: 'spellcasting', label: 'Spellcasting', target: 'traits', name: 'Spellcasting', text: '{The} is a 5th-level spellcaster. Its spellcasting ability is Intelligence (spell save DC 13, +5 to hit with spell attacks). It has the following wizard spells prepared:\nCantrips (at will): *fire bolt, light, mage hand*\n1st level (4 slots): *magic missile, shield*\n2nd level (3 slots): *misty step*\n3rd level (2 slots): *fireball*' },
    ],
  },
  {
    id: 'actions',
    items: [
      { id: 'multiattack', label: 'Multiattack', target: 'actions', name: 'Multiattack', text: '{The} makes two attacks.' },
      { id: 'melee', label: 'Melee attack', target: 'actions', name: 'Claw', text: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 6 (1d8 + 2) slashing damage.' },
      { id: 'ranged', label: 'Ranged attack', target: 'actions', name: 'Longbow', text: 'Ranged Weapon Attack: +4 to hit, range 150/600 ft., one target. Hit: 6 (1d8 + 2) piercing damage.' },
      { id: 'breath', label: 'Breath Weapon', target: 'actions', name: 'Fire Breath (Recharge 5–6)', text: '{The} exhales fire in a 30-foot cone. Each creature in that area must make a DC 13 Dexterity saving throw, taking 22 (4d10) fire damage on a failed save, or half as much damage on a successful one.' },
      { id: 'frightful', label: 'Frightful Presence', target: 'actions', name: 'Frightful Presence', text: "Each creature of {the}'s choice that is within 120 feet of {the} and aware of it must succeed on a DC 15 Wisdom saving throw or become frightened for 1 minute. A creature can repeat the saving throw at the end of each of its turns, ending the effect on itself on a success. If a creature's saving throw is successful or the effect ends for it, the creature is immune to {the}'s Frightful Presence for the next 24 hours." },
    ],
  },
  {
    id: 'reactions',
    items: [
      { id: 'parry', label: 'Parry', target: 'reactions', name: 'Parry', text: '{The} adds 2 to its AC against one melee attack that would hit it. To do so, {the} must see the attacker and be wielding a melee weapon.' },
      { id: 'legendary-wing', label: 'Wing Attack (legendary)', target: 'legendary', name: 'Wing Attack (Costs 2 Actions)', text: '{The} beats its wings. Each creature within 10 feet of {the} must succeed on a DC 15 Dexterity saving throw or take 11 (2d6 + 4) bludgeoning damage and be knocked prone. {The} can then fly up to half its flying speed.' },
      { id: 'legendary-tail', label: 'Tail Attack (legendary)', target: 'legendary', name: 'Tail Attack', text: '{The} makes a tail attack.' },
    ],
  },
]
