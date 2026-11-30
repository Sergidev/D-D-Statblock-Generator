# 5e Statblock Generator: free 5e stat block & token editor

A WYSIWYG editor for 5e-compatible monster stat blocks. Instead of filling in a form and watching a preview, you **edit the stat block itself**: click any text to change it, and download exactly what you see.

## Features

- **Inline editing** of every field: name, type, AC, HP, speed, ability scores (modifiers computed), saves, skills, resistances, senses, languages, CR (XP computed).
- **Sections**: traits, actions, bonus actions, reactions, legendary actions, mythic actions, lair actions and regional effects. Add, duplicate, reorder and delete entries from hover controls.
- **Presets**: all 322 SRD 5.1 monsters in a searchable alphabetical list, plus a blank stat block.
- **Section toggles**: switch Bonus Actions, Reactions, Legendary, Mythic, Lair Actions and Regional Effects on or off with one click.
- **Ability library**: ~380 traits, actions, reactions and legendary actions taken from the SRD monsters, plus generic Melee/Ranged Attack, Multiattack, Spellcasting, etc. Searchable, one per row. Adding the same one twice numbers it (Melee Attack 2, 3…). The creature's name is filled in automatically.
- **Formatting**: one or two columns, themes, heading/text/bar colors, parchment/plain/dark/transparent background, fonts, text size, width, bars.
- **Export**: JPG (default) or PNG at 1×–4×, cropped exactly to the stat block, and save/load JSON (including the token) to keep editing later. Work is autosaved in the browser.
- **Token maker** on the same page: upload, drag or paste an image, pan/zoom/rotate it, choose circle/square/hex, pick one of 12 gradient materials or a custom color and a border style (plain, groove, studs, runic, notched, spiked, or your own image frames), add a tint, and download a 1024 px PNG. The token shows live in the stat block header.
- **Custom token borders**: drop square PNG/WebP frames into `src/assets/borders/` (see the README there).
- Undo/redo with Ctrl+Z / Ctrl+Shift+Z.

Text markup inside descriptions: `*italic*`, `**bold**`. Attack phrases like *Melee Weapon Attack:* and *Hit:* are italicized automatically.

Text shortcuts, computed live from the monster:

| Shortcut | Result |
| --- | --- |
| `[MON]` | the monster's name ("the rat"; set a short name or mark it as a proper name in the left panel) |
| `[STR]` … `[CHA]` | ability modifier, e.g. `+2` |
| `[3D6]` | `10 (3d6)` |
| `[STR ATK]` | attack bonus (modifier + proficiency) |
| `[DEX EXP]` | bonus with expertise (modifier + 2 × proficiency) |
| `[DEX 2D8]` | damage with that ability, e.g. `11 (2d8 + 2)` |
| `[WIS SAVE]` | save DC (8 + proficiency + modifier) |
| `[3D6 + 1]`, `[STR ATK - 2]`, `[WIS SAVE + 3]` | any of the above plus or minus a number |

CR and XP: the official table up to CR 30, then, up to CR 99, a cubic fitted to that table (XP ≈ 15.21·CR³ − 398.29·CR² + 3,676.66·CR − 6,421.94, rounded to the nearest 1,000).

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Stack: React 19 + TypeScript + Vite, `modern-screenshot` for JPG/PNG export, `tesseract.js` for the Load from image beta, self-hosted fonts via Fontsource. No backend; it deploys as a static site. It is hosted on Cloudflare (Workers static assets, connected to `main`; build `npm run build`, output `dist`), with cookieless Cloudflare Web Analytics loaded from `index.html`. `worker/index.js` serves the static build and handles `POST /api/feedback` from the in-app Feedback form, storing each message in the `FEEDBACK` KV namespace (Cloudflare dashboard → Storage & databases → KV). Run `npx wrangler dev` to test it locally.

## Project layout

- `src/components/StatBlock.tsx`: the editable stat block (what gets exported)
- `src/components/Editable.tsx`: click-to-edit text primitive
- `src/components/TokenPanel.tsx` + `src/lib/token.ts`: token editor and canvas renderer
- `src/data/srd-monsters.json`, `src/data/srd-library.json`: SRD 5.1 monsters and abilities (generated, lazy-loaded)
- `src/data/library.ts`: curated abilities and section templates
- `src/i18n.ts`: UI strings (es/en)

## License notes

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

Only SRD 5.1 content is used for presets and ability text. The monster data was converted from Open5e's `wotc-srd` dataset (the SRD 5.1 portion only; no third-party OGL content); the lair action and regional effect examples are original sample text. 5e Statblock Generator is an unofficial, fan-made tool compatible with fifth edition. It is not affiliated with or endorsed by Wizards of the Coast.
