import { useEffect, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import './fonts'
import './App.css'
import { StatBlock } from './components/StatBlock'
import { FormatPanel } from './components/FormatPanel'
import { LibraryPanel } from './components/LibraryPanel'
import { TokenMaker } from './components/TokenMaker'
import { blankMonster, PRESETS } from './data/presets'
import type { LibraryItem } from './data/library'
import { DEFAULT_FORMAT } from './themes'
import type { FormatOptions, Monster, SaveFile } from './types'
import { downloadBlob, downloadDataUrl, ensureSection, fillName, newEntry, slug, withIds } from './lib/util'
import { useHistory } from './lib/useHistory'
import { DICTS, I18nContext, type Lang } from './i18n'

const STORAGE_KEY = 'statforge:v1'

function loadSaved(): { monster: Monster; format: FormatOptions } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as SaveFile
    return { monster: withIds(data.monster), format: { ...DEFAULT_FORMAT, ...data.format } }
  } catch {
    return null
  }
}

function initialLang(): Lang {
  try {
    const l = localStorage.getItem('statforge:lang')
    if (l === 'es' || l === 'en') return l
  } catch { /* ignore */ }
  return navigator.language?.startsWith('es') ? 'es' : 'en'
}

export default function App() {
  const [saved] = useState(loadSaved)
  const history = useHistory<Monster>(() => saved?.monster ?? PRESETS.find((p) => p.id === 'goblin')!.build())
  const monster = history.value
  const [format, setFormat] = useState<FormatOptions>(saved?.format ?? DEFAULT_FORMAT)
  const [tab, setTab] = useState<'statblock' | 'token'>('statblock')
  const [clean, setClean] = useState(false)
  const [scale, setScale] = useState(2)
  const [busy, setBusy] = useState(false)
  const [lang, setLang] = useState<Lang>(initialLang)
  const t = DICTS[lang]
  const blockRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      const data: SaveFile = { app: 'statforge', version: 1, monster, format }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch { /* storage unavailable or full */ }
  }, [monster, format])

  useEffect(() => {
    try { localStorage.setItem('statforge:lang', lang) } catch { /* ignore */ }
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

  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    const m = p.build()
    history.set(monster.image ? { ...m, image: monster.image } : m)
  }

  const insert = (item: LibraryItem) => {
    const fill = (s = '') => fillName(s, monster.name)
    let [m, sid] = ensureSection(monster, item.target, { intro: fill(item.intro), outro: fill(item.outro) })
    const toAdd = item.entries
      ? item.entries.map((e) => newEntry(e.name, fill(e.text)))
      : [newEntry(item.name ?? item.label, fill(item.text))]
    m = {
      ...m,
      sections: m.sections.map((s) =>
        s.id === sid
          ? {
              ...s,
              intro: s.intro || fill(item.intro),
              outro: s.outro || fill(item.outro),
              entries: [...s.entries, ...toAdd.filter((e) => !s.entries.some((x) => x.name && x.name === e.name && x.text === e.text))],
            }
          : s,
      ),
    }
    history.set(m)
  }

  const exportPng = async () => {
    if (!blockRef.current) return
    ;(document.activeElement as HTMLElement | null)?.blur()
    setBusy(true)
    try {
      await document.fonts.ready
      blockRef.current.classList.add('exporting')
      const url = await toPng(blockRef.current, {
        pixelRatio: scale,
        cacheBust: true,
        filter: (n) => !(n instanceof HTMLElement && n.classList.contains('no-export')),
      })
      downloadDataUrl(url, `${slug(monster.name)}.png`)
    } catch (err) {
      console.error(err)
      alert(String(err))
    } finally {
      blockRef.current?.classList.remove('exporting')
      setBusy(false)
    }
  }

  const saveJson = () => {
    const data: SaveFile = { app: 'statforge', version: 1, monster, format }
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${slug(monster.name)}.json`)
  }

  const loadJson = async (file?: File) => {
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as Partial<SaveFile> & Partial<Monster>
      const m = (data.monster ?? data) as Monster
      if (!m || typeof m.name !== 'string' || !Array.isArray(m.sections)) throw new Error('bad file')
      history.set(withIds({ ...blankMonster(), ...m, props: m.props ?? {} }))
      if (data.format) setFormat({ ...DEFAULT_FORMAT, ...data.format })
    } catch {
      alert(t.loadError)
    }
  }

  return (
    <I18nContext.Provider value={t}>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden>
              <path d="M16 2 29 9.5v13L16 30 3 22.5v-13Z" fill="#7a1f12" />
              <path d="M16 7 24.5 12v8L16 25l-8.5-5v-8Z" fill="none" stroke="#f1dfb5" strokeWidth="1.6" />
              <path d="M16 7v18M7.5 12l17 8M24.5 12l-17 8" stroke="#f1dfb5" strokeWidth="1" opacity=".6" />
            </svg>
            <span>Statforge</span>
          </div>
          <nav className="tabs">
            <button className={tab === 'statblock' ? 'on' : ''} onClick={() => setTab('statblock')}>{t.tabStatblock}</button>
            <button className={tab === 'token' ? 'on' : ''} onClick={() => setTab('token')}>{t.tabToken}</button>
          </nav>
          <div className="lang">
            <button className={lang === 'es' ? 'on' : ''} onClick={() => setLang('es')}>ES</button>
            <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
          </div>
        </header>

        <main className={tab === 'statblock' ? 'workspace' : 'hidden'}>
          <aside className="side left">
            <LibraryPanel onPreset={applyPreset} onInsert={insert} />
          </aside>
          <section className="center">
            <div className="toolbar">
              <button className="btn" onClick={history.undo} disabled={!history.canUndo} title="Ctrl+Z">↶ {t.undo}</button>
              <button className="btn" onClick={history.redo} disabled={!history.canRedo} title="Ctrl+Shift+Z">↷ {t.redo}</button>
              <label className="check inline"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> {t.preview}</label>
              <span className="grow" />
              <button className="btn" onClick={() => fileRef.current?.click()}>{t.loadJson}</button>
              <button className="btn" onClick={saveJson}>{t.saveJson}</button>
              <button className="btn primary" onClick={exportPng} disabled={busy}>{busy ? t.exporting : t.downloadPng}</button>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { loadJson(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            {!clean && <p className="hint center-hint">{t.editHint}</p>}
            <div className="canvas">
              <StatBlock ref={blockRef} monster={monster} format={format} onChange={history.set} clean={clean} />
            </div>
          </section>
          <aside className="side right">
            <FormatPanel format={format} onChange={setFormat} scale={scale} onScale={setScale} />
          </aside>
        </main>

        <main className={tab === 'token' ? 'token-main' : 'hidden'}>
          <TokenMaker
            name={monster.name}
            active={tab === 'token'}
            onUse={(image) => {
              history.set({ ...monster, image })
              setFormat((f) => ({ ...f, showImage: true }))
            }}
          />
        </main>

        <footer className="footer">
          <p>{t.attribution}</p>
        </footer>
      </div>
    </I18nContext.Provider>
  )
}
