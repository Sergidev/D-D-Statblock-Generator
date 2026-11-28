# Statforge: D&D 5e stat block & token editor

A WYSIWYG editor for 5e-compatible monster stat blocks. Instead of filling in a form and watching a preview, you **edit the stat block itself**: click any text to change it, and download exactly what you see.

## Features

- **Inline editing** of every field: name, type, AC, HP, speed, ability scores (modifiers computed), saves, skills, resistances, senses, languages, CR (XP computed).
- **Sections**: traits, actions, bonus actions, reactions, legendary actions, mythic actions, lair actions and regional effects. Add, duplicate, reorder and delete entries from hover controls.
- **Presets**: start from SRD 5.1 monsters (goblin, orc, wolf, skeleton, zombie, bandit captain, ogre, owlbear, troll, mage, adult red dragon, or blank).
- **Ability library**: one-click Magic Resistance, Legendary Resistance, Pack Tactics, Regeneration, Spellcasting, Multiattack, Breath Weapon, Parry, Legendary/Lair/Regional sections and more. The creature's name is filled in automatically.
- **Formatting**: one or two columns, themes, heading/text/bar colors, parchment/plain/dark/transparent background, fonts, text size, width, bars, shadow.
- **Export**: PNG (1×–4×), and save/load JSON to keep editing later. Work is autosaved in the browser.
- **Token maker**: upload, drag or paste an image, pan/zoom/rotate it, choose circle/square/hex shape, pick a border (simple, double, metallic, studded, runic, notched), border color, tint color and mode, then download a PNG or send it to the stat block header.
- UI in Spanish and English. Undo/redo with Ctrl+Z / Ctrl+Shift+Z.

Text markup inside descriptions: `*italic*`, `**bold**`. Attack phrases like *Melee Weapon Attack:* and *Hit:* are italicized automatically.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Stack: React 19 + TypeScript + Vite, `html-to-image` for PNG export, self-hosted fonts via Fontsource. No backend; it deploys as a static site (e.g. Vercel: framework preset "Vite", output `dist`).

## Project layout

- `src/components/StatBlock.tsx`: the editable stat block (what gets exported)
- `src/components/Editable.tsx`: click-to-edit text primitive
- `src/components/TokenMaker.tsx` + `src/lib/token.ts`: token canvas renderer
- `src/data/presets.ts`, `src/data/library.ts`: SRD presets and ability library
- `src/i18n.ts`: UI strings (es/en)

## License notes

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

Only SRD 5.1 content is used for presets and ability text; the lair action and regional effect examples are original sample text. Statforge is an unofficial tool and is not affiliated with or endorsed by Wizards of the Coast.
