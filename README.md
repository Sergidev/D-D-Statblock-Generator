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

## How this project was built: choosing the vibe coding tools

### 1. Needs and project context

**What kind of project is it?**
A small but feature-rich web application, built fast and improved in short iterations. It started as an MVP (an editable stat block with PNG export) and grew, one pull request at a time, into a public tool. It now has SRD presets, an ability library, a token maker, image reading (OCR), Foundry VTT / Homebrewery exports, a Spanish interface, and a two-way link with another site (Strongholds & Wyverns). It is a frontend-only app with a tiny serverless function for the feedback form.

**Which tasks should the vibe coding tools do?**
- **UI generation:** the WYSIWYG stat block, side panels, menus, token editor, themes and light/dark mode.
- **Frontend logic:** stat math (modifiers, proficiency, CR/XP), text shortcuts, undo/redo, autosave, image export, and parsers for other formats (JSON, statblock5e, Foundry, Strongholds & Wyverns, OCR text).
- **Data work:** converting the SRD 5.1 monsters and abilities into the app's format, and translating the ability library into Spanish.
- **Small backend and deployment:** the Cloudflare Worker for feedback, the move from Vercel to Cloudflare, and analytics.
- **Testing and maintenance:** type checks, lint, headless browser tests with screenshots, one pull request per change.
- **Product and launch support:** naming, licensing (SRD / CC-BY attribution), monetization ideas (Ko-fi), replies to users and partners.

**Limitations and requirements**
- **Budget:** close to zero. No paid hosting; a custom domain only after the first $10 in Ko-fi donations.
- **Time:** a solo developer working in the evenings, so changes must be small, fast, and safe to merge in minutes.
- **Stack:** React 19 + TypeScript + Vite, static hosting, no database, code on GitHub.
- **Legal:** only open content (SRD 5.1 under CC-BY-4.0, OGL), with attribution. No copying of other tools' code or art, and no publisher or book names in the marketing.
- **Audience:** desktop users (DMs preparing sessions); mobile is not a priority.

### 2. Tools used

Only the tools this project actually uses:

1. **Claude Code**: the AI coding agent. It works on the GitHub repo, runs the type check, lint, build and browser tests, and opens a pull request for each change.
2. **GitHub**: hosts the code. Every change is reviewed and merged there as a pull request.
3. **Cloudflare Workers**: free hosting that deploys automatically from `main`. It also runs the feedback function (KV storage) and Web Analytics.
4. **React 19**: the UI library. The whole interface (editable stat block, panels, menus, token editor) is React components.
5. **TypeScript**: typed JavaScript for all the app code.
6. **Vite**: the dev server and build tool that turns the app into a static site.

There is no Django or other server framework. The app runs entirely in the browser, and the only server code is a small Cloudflare Worker for the feedback form.

### 3. Scoring table

Scores from 1 (poor) to 5 (excellent). In **Platform Dependency**, 5 means little lock-in: the code is yours and runs anywhere. **Your Rating** is how well each tool fits this project's needs.

| Tool | UI/UX | Cost | Speed | Platform Dependency | Control | Maintainability | Code Quality | Reusability | Your Rating (1-5) | Notes/Justification |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| Claude Code | 4 | 3 | 5 | 5 | 5 | 5 | 5 | 5 | 5 | Builds every feature, fix, data conversion, translation and doc. It tests each change before opening a pull request, so changes are merged and live in minutes. The code is plain React/TS/Vite in our own repo, with no lock-in. |
| GitHub | 4 | 5 | 4 | 4 | 5 | 5 | 5 | 5 | 5 | Free private repo, holding the full history of 40+ pull requests. The review-and-merge flow keeps every AI change visible and easy to undo. |
| Cloudflare Workers | 3 | 5 | 5 | 3 | 4 | 5 | 5 | 4 | 5 | Free hosting that allows commercial use (ads, Ko-fi). It deploys automatically on every merge and includes KV storage for feedback and cookieless analytics. The site itself is a plain static build that could move to any host. |
| React 19 | 5 | 5 | 4 | 5 | 5 | 4 | 5 | 5 | 5 | Builds the whole UI: click-to-edit stat block, side panels, export menu, token editor, themes. Free and open source, with a huge ecosystem, and it's the framework AI tools know best. |
| TypeScript | 3 | 5 | 4 | 5 | 5 | 5 | 5 | 5 | 5 | Catches mistakes in AI-written code before they reach users: every change must pass the type check. It keeps a codebase of 40+ quick changes safe to maintain. |
| Vite | 3 | 5 | 5 | 5 | 5 | 5 | 4 | 5 | 5 | Instant dev server and fast builds (under a few seconds). It outputs a plain static site, so any host works and Cloudflare deploys it for free. |

### 4. Selected toolset

- **Main tool: Claude Code.** It does nearly all the work: features, bug fixes, data conversion, translations, tests and documentation. Each change arrives as a GitHub pull request that is reviewed and merged in minutes.
- **Supporting tools:** GitHub for code and reviews, Cloudflare Workers for free hosting with automatic deploys from `main`, and Cloudflare Web Analytics for traffic.

Following the advice to master one or two tools instead of juggling many, the workflow stays simple: describe the change, review the pull request, merge, and it is live.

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
