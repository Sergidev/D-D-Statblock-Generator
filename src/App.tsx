import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { domToJpeg, domToPng } from 'modern-screenshot'
import './fonts'
import './App.css'
import { StatBlock } from './components/StatBlock'
import { FormatPanel } from './components/FormatPanel'
import { ExportMenu } from './components/ExportMenu'
import { openInStrongholds, receiveFromStrongholds } from './lib/strongholds'
import { fromStrongholds, isStrongholds, pickStrongholdsCreature, strongholdsImage } from './lib/fromStrongholds'
import { toFoundry, toHomebrewery } from './lib/exportFormats'
import { LibraryPanel } from './components/LibraryPanel'
import { TokenPanel } from './components/TokenPanel'
import { TipsPanel } from './components/TipsPanel'
import { blankMonster, buildMonster, loadLibraryEs, loadPresetIndex, loadSrdLibrary, starterMonster, type PresetRef, type RawMonster } from './data/srd'
import { mergeLibrary, SECTION_TEMPLATES, SECTION_TEMPLATES_ES, translateLibrary, type LibEntry, type LibKind, type Library, type LibraryTranslation } from './data/library'
import { DEFAULT_FORMAT } from './themes'
import { KOFI_URL } from './config'
import { FeedbackDialog } from './components/FeedbackDialog'
import type { FormatOptions, Monster, SaveFile, SectionKind } from './types'
import { SAVE_APP } from './types'
import { downloadBlob, downloadDataUrl, ensureSection, newEntry, slug, withIds } from './lib/util'
import { generalizeMonster, toShortcut } from './lib/template'
import { fromStatblock5e, isStatblock5e } from './lib/importMonster'
import { DEFAULT_TOKEN, renderTokenBlob, type TokenSettings } from './lib/token'
import { useHistory } from './lib/useHistory'
import { closestName, NotAStatblockError, readStatblockImage } from './lib/readImage'
import { useTheme } from './lib/useTheme'
import { DICTS, I18nContext, initialLang, saveLang, type Lang } from './i18n'

const STORAGE_KEY = 'statforge:v1'
const BG_FILL: Record<FormatOptions['background'], string> = {
  parchment: '#f2e4c3',
  plain: '#fdfaf3',
  dark: '#231d19',
  none: '#ffffff',
}

interface Saved {
  monster: Monster
  format: FormatOptions
  token: TokenSettings
  source: string | null
}

function parseSave(data: Partial<SaveFile> & Partial<Monster>): Saved {
  if (isStrongholds(data)) {
    const creature = pickStrongholdsCreature(data)!
    return { monster: generalizeMonster(fromStrongholds(creature)), format: DEFAULT_FORMAT, token: DEFAULT_TOKEN, source: strongholdsImage(data, creature) }
  }
  if (isStatblock5e(data)) {
    return { monster: generalizeMonster(fromStatblock5e(data as Record<string, unknown>)), format: DEFAULT_FORMAT, token: DEFAULT_TOKEN, source: null }
  }
  const m = (data.monster ?? data) as Monster
  if (!m || typeof m.name !== 'string' || !Array.isArray(m.sections)) throw new Error('bad file')
  const token = (data.token?.settings ?? {}) as Partial<TokenSettings>
  return {
    monster: withIds({ ...blankMonster(), ...m, props: m.props ?? {}, image: undefined }),
    format: { ...DEFAULT_FORMAT, ...(data.format ?? {}) },
    token: { ...DEFAULT_TOKEN, ...token },
    source: data.token?.source ?? null,
  }
}

function loadSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? parseSave(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

/** "Melee Attack" -> "Melee Attack 2" when the section already has one. */
function uniqueName(name: string, existing: string[]) {
  if (!name || !existing.includes(name)) return name
  const base = name.replace(/\s+\d+$/, '')
  const re = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s+(\\d+))?$`)
  const max = existing.reduce((acc, n) => {
    const m = re.exec(n)
    return m ? Math.max(acc, m[1] ? Number(m[1]) : 1) : acc
  }, 1)
  return `${base} ${max + 1}`
}

export default function App() {
  const [saved] = useState(loadSaved)
  const history = useHistory<Monster>(() => saved?.monster ?? generalizeMonster(starterMonster()))
  const { theme, toggle: toggleTheme, choice: themeChoice, restore: restoreTheme } = useTheme()
  const [showTips, setShowTips] = useState(() => {
    try { return localStorage.getItem('dndsb:tips') !== 'off' } catch { return true }
  })
  const setTips = (v: boolean) => {
    try { localStorage.setItem('dndsb:tips', v ? 'on' : 'off') } catch { /* storage blocked */ }
    setShowTips(v)
  }
  const toggleTips = () => setTips(!showTips)
  const monster = history.value
  const [format, setFormat] = useState<FormatOptions>(saved?.format ?? DEFAULT_FORMAT)
  const [token, setToken] = useState<TokenSettings>(saved?.token ?? DEFAULT_TOKEN)
  const [source, setSource] = useState<string | null>(saved?.source ?? null)
  const [tokenImage, setTokenImage] = useState<string | null>(null)
  const [presets, setPresets] = useState<PresetRef[] | null>(null)
  const [library, setLibrary] = useState<Library | null>(null)
  const [scale, setScale] = useState(2)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  // Bumped on "start over" so the panels remount with a clean UI state.
  const [resetKey, setResetKey] = useState(0)
  const [showFeedback, setShowFeedback] = useState(false)
  const closeFeedback = useCallback(() => setShowFeedback(false), [])
  const [undoReset, setUndoReset] = useState<(() => void) | null>(null)
  const undoTimer = useRef(0)
  const [lang, setLang] = useState<Lang>(initialLang)
  const t = DICTS[lang]
  const switchLang = (l: Lang) => {
    setLang(l)
    saveLang(l)
  }
  const blockRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadPresetIndex().then(setPresets)
    loadSrdLibrary().then((l) => setLibrary(mergeLibrary(l)))
  }, [])

  // In Spanish, the ability library and the section templates are shown and inserted in Spanish.
  const [libraryEs, setLibraryEs] = useState<LibraryTranslation | null>(null)
  useEffect(() => {
    document.documentElement.lang = lang
    if (lang === 'es' && !libraryEs) loadLibraryEs().then(setLibraryEs).catch(() => {})
  }, [lang, libraryEs])
  const shownLibrary = useMemo(
    () => (library && lang === 'es' && libraryEs ? translateLibrary(library, libraryEs) : library),
    [library, lang, libraryEs],
  )
  const templates = lang === 'es' ? SECTION_TEMPLATES_ES : SECTION_TEMPLATES

  useEffect(() => {
    const data: SaveFile = { app: SAVE_APP, version: 1, monster, format, token: { settings: token, source } }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      try {
        // image too big for storage: keep everything else
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, token: { settings: token, source: null } }))
      } catch {
        /* storage unavailable */
      }
    }
  }, [monster, format, token, source])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) history.redo()
        else history.undo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        history.redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [history])

  const flash = (msg: string, ms = 2600) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), ms)
  }

  const [reading, setReading] = useState<number | null>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  /**
   * Loading a file, an image or a preset swaps the monster but keeps the layout choices the user
   * already made: proper name, columns, proficiency bonus, text size and width.
   */
  const keepLayout = (m: Monster): Monster => ({ ...m, properName: monster.properName })
  const keepFormat = (f: FormatOptions): FormatOptions => ({
    ...f,
    columns: format.columns,
    showProfBonus: format.showProfBonus,
    fontSize: format.fontSize,
    width: format.width,
  })

  const readImage = async (file?: File) => {
    if (!file || reading !== null) return
    setReading(0)
    try {
      const raw = await readStatblockImage(file, (p) => setReading(Math.round(p * 100)))
      if (presets) raw.name = closestName(raw.name, presets.map((p) => p.name))
      const m = keepLayout(generalizeMonster(buildMonster(raw)))
      history.set(m)
      flash(t.readImageOk.replace('{name}', m.name), 6000)
    } catch (e) {
      flash(
        e instanceof NotAStatblockError
          ? t.readImageNotStatblock
          : t.readImageError,
        6000,
      )
    } finally {
      setReading(null)
    }
  }

  const applyPreset = (raw: RawMonster | null) => {
    const m = keepLayout(raw ? generalizeMonster(buildMonster(raw)) : blankMonster())
    history.set(m)
    flash(t.loadedPreset.replace('{name}', m.name))
  }

  const insert = (kind: LibKind, entry: LibEntry) => {
    const fill = toShortcut
    const [m, sid] = ensureSection(monster, kind, kind === 'legendary' ? { intro: fill(templates.legendary?.intro) } : {})
    history.set({
      ...m,
      sections: m.sections.map((s) =>
        s.id === sid ? { ...s, entries: [...s.entries, newEntry(uniqueName(entry.name, s.entries.map((e) => e.name)), fill(entry.text))] } : s,
      ),
    })
  }

  const activeSections = useMemo(() => new Set(monster.sections.map((s) => s.kind)), [monster.sections])

  const toggleSection = (kind: SectionKind) => {
    if (activeSections.has(kind)) {
      history.set({ ...monster, sections: monster.sections.filter((s) => s.kind !== kind) })
      return
    }
    const tpl = templates[kind]
    const fill = toShortcut
    const [m, sid] = ensureSection(monster, kind, { intro: fill(tpl?.intro), outro: fill(tpl?.outro) })
    history.set({
      ...m,
      sections: m.sections.map((s) => (s.id === sid ? { ...s, entries: (tpl?.entries ?? []).map((e) => newEntry(e.name, fill(e.text))) } : s)),
    })
  }

  /**
   * Hiding the editor controls (empty lines, "+ Add" rows) for the export makes the block shorter,
   * and CSS column balancing would then pick a different break than the one on screen (an entry
   * jumps columns). Call this while the controls are still visible: it forces a column break
   * before whatever starts the second column on screen. Returns a function that undoes it.
   */
  const pinColumns = (node: HTMLElement) => {
    const body = node.querySelector<HTMLElement>('.sb-body.cols-2')
    if (!body) return () => {}
    const mid = body.getBoundingClientRect().left + body.clientWidth / 2
    const second = Array.from(body.children).find(
      (c) => !c.classList.contains('no-export') && c.getBoundingClientRect().left > mid,
    ) as HTMLElement | undefined
    if (!second) return () => {}
    // A forced break keeps the element's top margin, which the screen drops at a column top.
    const margin = second.style.marginTop
    second.style.setProperty('break-before', 'column')
    second.style.marginTop = '0'
    return () => {
      second.style.removeProperty('break-before')
      second.style.marginTop = margin
    }
  }

  const exportImage = async () => {
    const node = blockRef.current
    if (!node) return
    ;(document.activeElement as HTMLElement | null)?.blur()
    setBusy(true)
    await document.fonts.ready
    const cleanup = pinColumns(node)
    node.classList.add('exporting')
    try {
      // Whole-pixel size so the bitmap has no partially covered (semi-transparent) edge rows.
      const width = Math.floor(node.offsetWidth)
      const height = Math.floor(node.offsetHeight)
      const opts = {
        width,
        height,
        scale,
        style: { margin: '0', boxShadow: 'none' },
        filter: (n: Node) => !(n instanceof HTMLElement && n.classList.contains('no-export')),
      }
      const jpg = format.exportType === 'jpg'
      const url = jpg
        ? await domToJpeg(node, { ...opts, quality: 0.95, backgroundColor: BG_FILL[format.background] })
        : await domToPng(node, opts)
      downloadDataUrl(url, `${slug(monster.name)}.${jpg ? 'jpg' : 'png'}`)
    } catch (err) {
      console.error(err)
      flash(String(err))
    } finally {
      cleanup()
      node.classList.remove('exporting')
      setBusy(false)
    }
  }

  const saveJson = () => {
    const data: SaveFile = { app: SAVE_APP, version: 1, monster, format, token: { settings: token, source } }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${slug(monster.name)}.json`)
  }

  // Strongholds & Wyverns can open this site with a creature to load (see receiveFromStrongholds).
  const loadRef = useRef<(payload: unknown) => void>(() => {})
  useEffect(() => {
    loadRef.current = (payload) => {
      if (!isStrongholds(payload)) {
        flash(t.swReceiveFailed, 8000)
        throw new Error('No creature found in the data')
      }
      let s: Saved
      try {
        s = parseSave(payload as Partial<SaveFile>)
      } catch (e) {
        flash(t.swReceiveFailed, 8000)
        throw e
      }
      // Keep the creature's own proper-name setting (from its alias) instead of the current one.
      history.set(s.monster.properName === undefined ? keepLayout(s.monster) : s.monster)
      if (s.source) setSource(s.source)
      flash(t.swReceived.replace('{name}', s.monster.name), 6000)
    }
  })
  useEffect(() => receiveFromStrongholds((p) => loadRef.current(p)) ?? undefined, [])

  /** Strongholds & Wyverns: open its bestiary in a new tab with this creature loaded. */
  const openStrongholds = () => {
    // 'statforge' is the app id the Strongholds & Wyverns importer was written against.
    const payload = { app: 'statforge', version: 1, monster, token: { source } }
    openInStrongholds(payload, (r, error) => {
      if (r === 'blocked') flash(t.swBlocked)
      else if (r === 'failed') flash(t.swFailed + (error ? ` (${error})` : ''))
      else if (r === 'timeout') flash(t.swTimeout)
    })
  }

  /** Foundry VTT: a dnd5e NPC actor file for "Import Data". */
  const exportFoundry = () => {
    const { actor, report } = toFoundry(monster)
    downloadBlob(new Blob([JSON.stringify(actor, null, 2)], { type: 'application/json' }), `fvtt-${slug(monster.name)}.json`)
    const rolls = report.rollable ? (report.rollable === 1 ? t.foundryRollsOne : t.foundryRolls).replace('{n}', String(report.rollable)) + ' ' : ''
    const check = report.textOnly.length ? t.foundryTextOnly.replace('{list}', report.textOnly.join(', ')) + ' ' : ''
    flash(`${t.foundrySaved} ${rolls}${check}${t.foundryHowTo}`, 10000)
  }

  /** The Homebrewery: copy a V3 monster block to paste into a brew. */
  const copyHomebrewery = async () => {
    const text = toHomebrewery(monster, { wide: format.columns === 2, showProf: format.showProfBonus })
    try {
      await navigator.clipboard.writeText(text)
      flash(t.hbCopied, 5000)
    } catch {
      downloadBlob(new Blob([text], { type: 'text/markdown' }), `${slug(monster.name)}-homebrewery.md`)
      flash(t.hbDownloaded, 5000)
    }
  }

  const loadJson = async (file?: File) => {
    if (!file) return
    try {
      const s = parseSave(JSON.parse(await file.text()))
      history.set(keepLayout(s.monster))
      setFormat(keepFormat(s.format))
      setToken(s.token)
      if (s.source) setSource(s.source)
    } catch {
      flash(t.loadError)
    }
  }

  const downloadToken = async () => {
    if (!source) {
      flash(t.noTokenYet)
      return
    }
    const blob = await renderTokenBlob(source, token, 1024)
    if (blob) downloadBlob(blob, `${slug(monster.name)}-token.png`)
  }

  /** Clicking the title: everything back to defaults, with a short-lived Undo. */
  const startOver = () => {
    const before = { monster, format, token, source, themeChoice, showTips, scale }
    history.set(generalizeMonster(starterMonster()))
    setFormat(DEFAULT_FORMAT)
    setToken(DEFAULT_TOKEN)
    setSource(null)
    setScale(2)
    setTips(true)
    restoreTheme(null)
    setResetKey((k) => k + 1)
    setToast('')
    window.clearTimeout(undoTimer.current)
    setUndoReset(() => () => {
      history.set(before.monster)
      setFormat(before.format)
      setToken(before.token)
      setSource(before.source)
      setScale(before.scale)
      setTips(before.showTips)
      restoreTheme(before.themeChoice)
      setResetKey((k) => k + 1)
      setUndoReset(null)
    })
    undoTimer.current = window.setTimeout(() => setUndoReset(null), 8000)
  }

  const onTokenRender = useCallback((url: string | null) => setTokenImage(url), [])

  return (
    <I18nContext.Provider value={t}>
      <div className="app">
        <header className="topbar">
          <button className="brand" onClick={startOver} title={t.startOverHint}>
            <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
              <path d="M16 2 29 9.5v13L16 30 3 22.5v-13Z" fill="#7a1f12" />
              <path d="M16 7 24.5 12v8L16 25l-8.5-5v-8Z" fill="none" stroke="#f1dfb5" strokeWidth="1.6" />
              <path d="M16 7v18M7.5 12l17 8M24.5 12l-17 8" stroke="#f1dfb5" strokeWidth="1" opacity=".6" />
            </svg>
            <span>5e Statblock Generator</span>
          </button>
          <div className="toolbar">
            {KOFI_URL && (
              <a className="btn kofi" href={KOFI_URL} target="_blank" rel="noopener noreferrer" title={t.kofiHint}>
                <span aria-hidden>☕</span> {t.support}
              </a>
            )}
            <button className="btn ghost" onClick={() => setShowFeedback(true)} title={t.feedbackHint}>{t.feedback}</button>
            <button
              className="btn ghost icon"
              onClick={toggleTheme}
              title={theme === 'dark' ? t.toLight : t.toDark}
              aria-label={theme === 'dark' ? t.toLight : t.toDark}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
            <div className="seg lang-switch" role="group" aria-label={t.language}>
              <button className={lang === 'en' ? 'on' : ''} onClick={() => switchLang('en')} title="English">EN</button>
              <button className={lang === 'es' ? 'on' : ''} onClick={() => switchLang('es')} title="Español">ES</button>
            </div>
            {/* left: site actions next to the title · right: file buttons */}
            <span className="grow" />
            <button className="btn ghost load-image" onClick={() => imageRef.current?.click()} disabled={reading !== null} title={t.loadImageHint}>
              {reading === null ? t.loadImage : t.reading.replace('{n}', String(reading))}
              <span className="beta">beta</span>
            </button>
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>{t.loadJson}</button>
            <ExportMenu
              label={busy ? t.exporting : t.export}
              items={[
                { label: `${t.downloadImage} (${format.exportType.toUpperCase()})`, hint: t.exportImageHint, onPick: exportImage, disabled: busy },
                { label: `${t.downloadToken} (PNG)`, hint: t.exportTokenHint, onPick: downloadToken },
                { label: t.saveJson, hint: t.exportJsonHint, onPick: saveJson },
                { label: 'Foundry VTT', hint: t.exportFoundryHint, onPick: exportFoundry },
                { label: 'The Homebrewery', hint: t.exportHbHint, onPick: copyHomebrewery },
                { label: 'Strongholds & Wyverns', hint: t.exportSwHint, onPick: openStrongholds },
              ]}
            />
            <input ref={imageRef} type="file" accept="image/*" hidden onChange={(e) => { readImage(e.target.files?.[0]); e.target.value = '' }} />
            <input ref={fileRef} type="file" accept="application/json,.json,.monster" hidden onChange={(e) => { loadJson(e.target.files?.[0]); e.target.value = '' }} />
          </div>
        </header>

        <main className="workspace" key={resetKey}>
          <aside className="side left">
            <LibraryPanel
              presets={presets}
              library={shownLibrary}
              activeSections={activeSections}
              currentName={monster.name}
              onPreset={applyPreset}
              onInsert={insert}
              onToggleSection={toggleSection}
              shortName={monster.shortName ?? ''}
              properName={!!monster.properName}
              onRename={(patch) => history.set({ ...monster, ...patch })}
            />
          </aside>
          <section className="center">
            <div className="tips-bar">
              <button className={`btn tips-toggle ${showTips ? 'on' : ''}`} onClick={toggleTips} aria-expanded={showTips}>
                {showTips ? t.hideTips : t.showTips}
              </button>
            </div>
            {showTips && <TipsPanel monster={monster} />}
            <div className="canvas">
              <StatBlock ref={blockRef} monster={monster} image={tokenImage} format={format} onChange={history.set} />
            </div>
            <footer className="footer">
              <p>
                {t.footSaved1}<b>{t.saveJson}</b>{t.footSaved2}
                {' '}{t.footIdea} <button className="linklike" onClick={() => setShowFeedback(true)}>{t.footTellMe}</button>.
              </p>
              <p>
                {t.attribution} {t.footOther} <a href="/licenses.html">{t.footLicenses}</a>.
              </p>
              {KOFI_URL && (
                <p>
                  {t.footFree} <a href={KOFI_URL} target="_blank" rel="noopener noreferrer">{t.footKofi}</a>.
                </p>
              )}
            </footer>
          </section>
          <aside className="side right">
            <details open className="panel-section">
              <summary>{t.tokenTitle}</summary>
              <TokenPanel
                settings={token}
                onSettings={setToken}
                source={source}
                onSource={setSource}
                onRender={onTokenRender}
                format={format}
                onFormat={(p) => setFormat((f) => ({ ...f, ...p }))}
              />
            </details>
            <details open className="panel-section">
              <summary>{t.format}</summary>
              <FormatPanel format={format} onChange={setFormat} scale={scale} onScale={setScale} />
            </details>
          </aside>
        </main>
        {showFeedback && <FeedbackDialog onClose={closeFeedback} />}
        {toast && !undoReset && <div className="toast" role="status">{toast}</div>}
        {undoReset && (
          <div className="toast" role="status">
            {t.startedOver}
            <button className="toast-action" onClick={undoReset}>{t.undo}</button>
          </div>
        )}
      </div>
    </I18nContext.Provider>
  )
}
