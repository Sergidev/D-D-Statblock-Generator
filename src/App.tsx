import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toJpeg, toPng } from 'html-to-image'
import './fonts'
import './App.css'
import { StatBlock } from './components/StatBlock'
import { FormatPanel } from './components/FormatPanel'
import { LibraryPanel } from './components/LibraryPanel'
import { TokenPanel } from './components/TokenPanel'
import { blankMonster, buildMonster, loadSrd, starterMonster, type RawMonster } from './data/srd'
import { mergeLibrary, SECTION_TEMPLATES, type LibEntry, type LibKind, type Library } from './data/library'
import { DEFAULT_FORMAT } from './themes'
import type { FormatOptions, Monster, SaveFile, SectionKind } from './types'
import { downloadBlob, downloadDataUrl, ensureSection, fillName, newEntry, slug, withIds } from './lib/util'
import { DEFAULT_TOKEN, type TokenSettings } from './lib/token'
import { useHistory } from './lib/useHistory'
import { DICTS, I18nContext, type Lang } from './i18n'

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

function initialLang(): Lang {
  try {
    const l = localStorage.getItem('statforge:lang')
    if (l === 'es' || l === 'en') return l
  } catch {
    /* ignore */
  }
  return navigator.language?.startsWith('es') ? 'es' : 'en'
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
  const history = useHistory<Monster>(() => saved?.monster ?? starterMonster())
  const monster = history.value
  const [format, setFormat] = useState<FormatOptions>(saved?.format ?? DEFAULT_FORMAT)
  const [token, setToken] = useState<TokenSettings>(saved?.token ?? DEFAULT_TOKEN)
  const [source, setSource] = useState<string | null>(saved?.source ?? null)
  const [tokenImage, setTokenImage] = useState<string | null>(null)
  const [presets, setPresets] = useState<RawMonster[] | null>(null)
  const [library, setLibrary] = useState<Library | null>(null)
  const [clean, setClean] = useState(false)
  const [scale, setScale] = useState(2)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [lang, setLang] = useState<Lang>(initialLang)
  const t = DICTS[lang]
  const blockRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadSrd().then((d) => {
      setPresets(d.monsters)
      setLibrary(mergeLibrary(d.library))
    })
  }, [])

  useEffect(() => {
    const data: SaveFile = { app: 'statforge', version: 1, monster, format, token: { settings: token, source } }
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
    try {
      localStorage.setItem('statforge:lang', lang)
    } catch {
      /* ignore */
    }
    document.documentElement.lang = lang
  }, [lang])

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

  const flash = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2600)
  }

  const applyPreset = (raw: RawMonster | null) => {
    const m = raw ? buildMonster(raw) : blankMonster()
    history.set(m)
    flash(t.loadedPreset.replace('{name}', m.name))
  }

  const insert = (kind: LibKind, entry: LibEntry) => {
    const fill = (s = '') => fillName(s, monster.name)
    const [m, sid] = ensureSection(monster, kind, kind === 'legendary' ? { intro: fill(SECTION_TEMPLATES.legendary?.intro) } : {})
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
    const tpl = SECTION_TEMPLATES[kind]
    const fill = (s = '') => fillName(s, monster.name)
    const [m, sid] = ensureSection(monster, kind, { intro: fill(tpl?.intro), outro: fill(tpl?.outro) })
    history.set({
      ...m,
      sections: m.sections.map((s) => (s.id === sid ? { ...s, entries: (tpl?.entries ?? []).map((e) => newEntry(e.name, fill(e.text))) } : s)),
    })
  }

  const exportImage = async () => {
    const node = blockRef.current
    if (!node) return
    ;(document.activeElement as HTMLElement | null)?.blur()
    setBusy(true)
    node.classList.add('exporting')
    try {
      await document.fonts.ready
      // Whole-pixel size so the bitmap has no partially covered (semi-transparent) edge rows.
      const width = Math.floor(node.offsetWidth)
      const height = Math.floor(node.offsetHeight)
      const opts = {
        width,
        height,
        pixelRatio: scale,
        cacheBust: true,
        style: { margin: '0', boxShadow: 'none' },
        filter: (n: Node) => !(n instanceof HTMLElement && n.classList.contains('no-export')),
      }
      const jpg = format.exportType === 'jpg'
      const url = jpg
        ? await toJpeg(node, { ...opts, quality: 0.95, backgroundColor: BG_FILL[format.background] })
        : await toPng(node, opts)
      downloadDataUrl(url, `${slug(monster.name)}.${jpg ? 'jpg' : 'png'}`)
    } catch (err) {
      console.error(err)
      flash(String(err))
    } finally {
      node.classList.remove('exporting')
      setBusy(false)
    }
  }

  const saveJson = () => {
    const data: SaveFile = { app: 'statforge', version: 1, monster, format, token: { settings: token, source } }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${slug(monster.name)}.json`)
  }

  const loadJson = async (file?: File) => {
    if (!file) return
    try {
      const s = parseSave(JSON.parse(await file.text()))
      history.set(s.monster)
      setFormat(s.format)
      setToken(s.token)
      if (s.source) setSource(s.source)
    } catch {
      flash(t.loadError)
    }
  }

  const onTokenRender = useCallback((url: string | null) => setTokenImage(url), [])

  return (
    <I18nContext.Provider value={t}>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
              <path d="M16 2 29 9.5v13L16 30 3 22.5v-13Z" fill="#7a1f12" />
              <path d="M16 7 24.5 12v8L16 25l-8.5-5v-8Z" fill="none" stroke="#f1dfb5" strokeWidth="1.6" />
              <path d="M16 7v18M7.5 12l17 8M24.5 12l-17 8" stroke="#f1dfb5" strokeWidth="1" opacity=".6" />
            </svg>
            <span>Statforge</span>
          </div>
          <div className="toolbar">
            <button className="btn ghost" onClick={history.undo} disabled={!history.canUndo} title="Ctrl+Z">↶ {t.undo}</button>
            <button className="btn ghost" onClick={history.redo} disabled={!history.canRedo} title="Ctrl+Shift+Z">↷ {t.redo}</button>
            <label className="check inline"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> {t.preview}</label>
            <span className="grow" />
            <button className="btn ghost" onClick={() => fileRef.current?.click()}>{t.loadJson}</button>
            <button className="btn ghost" onClick={saveJson}>{t.saveJson}</button>
            <button className="btn primary" onClick={exportImage} disabled={busy}>
              {busy ? t.exporting : `${t.downloadImage} (${format.exportType.toUpperCase()})`}
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { loadJson(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <div className="lang">
            <button className={lang === 'es' ? 'on' : ''} onClick={() => setLang('es')}>ES</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          </div>
        </header>

        <main className="workspace">
          <aside className="side left">
            <LibraryPanel
              presets={presets}
              library={library}
              activeSections={activeSections}
              currentName={monster.name}
              onPreset={applyPreset}
              onInsert={insert}
              onToggleSection={toggleSection}
            />
          </aside>
          <section className="center">
            {!clean && <p className="hint center-hint">{t.editHint}</p>}
            <div className="canvas">
              <StatBlock ref={blockRef} monster={monster} image={tokenImage} format={format} onChange={history.set} clean={clean} />
            </div>
          </section>
          <aside className="side right">
            <details open className="panel-section">
              <summary>{t.tokenTitle}</summary>
              <TokenPanel
                name={monster.name}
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
        {toast && <div className="toast" role="status">{toast}</div>}

        <footer className="footer">
          <p>{t.attribution}</p>
        </footer>
      </div>
    </I18nContext.Provider>
  )
}
