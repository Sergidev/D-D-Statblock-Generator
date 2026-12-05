import { useCallback, useEffect, useRef, useState } from 'react'
import { FRAMES, loadFrames, MATERIALS, materialStops, renderSwatch, renderToken, type BorderStyle, type TintMode, type TokenSettings, type TokenShape } from '../lib/token'
import type { FormatOptions } from '../types'
import { useT } from '../i18n'

interface Props {
  settings: TokenSettings
  onSettings: (s: TokenSettings) => void
  source: string | null
  onSource: (dataUrl: string | null) => void
  onRender: (dataUrl: string | null) => void
  format: FormatOptions
  onFormat: (patch: Partial<FormatOptions>) => void
}

// Canvas sizes are 2x their on-screen size so rings stay crisp on hi-DPI screens and in exports.
const PREVIEW = 960
const SHEET_IMAGE = 640
const THUMB = 192
const BORDERS: BorderStyle[] = ['none', 'plain', 'groove', 'studded', 'runic', 'notched', 'spiked', ...FRAMES.map((f) => f.id)]
const frameLabel = (b: BorderStyle) => FRAMES.find((f) => f.id === b)?.label

/** Downscale big uploads so saved JSON stays reasonable. */
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const im = new Image()
      im.onerror = reject
      im.onload = () => {
        const max = 1200
        const k = Math.min(1, max / Math.max(im.width, im.height))
        if (k === 1) return resolve(reader.result as string)
        const c = document.createElement('canvas')
        c.width = Math.round(im.width * k)
        c.height = Math.round(im.height * k)
        c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/webp', 0.92))
      }
      im.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

export function TokenPanel({ settings: s, onSettings, source, onSource, onRender, format, onFormat }: Props) {
  const t = useT()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null)
  const img = source && loaded?.src === source ? loaded.img : null
  const [framesLoaded, setFramesLoaded] = useState(false)
  useEffect(() => {
    loadFrames().then(() => setFramesLoaded(true))
  }, [])
  const [dragOver, setDragOver] = useState(false)
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const set = (patch: Partial<TokenSettings>) => onSettings({ ...s, ...patch })

  useEffect(() => {
    if (!source) return
    const im = new Image()
    im.onload = () => setLoaded({ src: source, img: im })
    im.src = source
  }, [source])

  useEffect(() => {
    // While dragging, zooming or sliding, draw a quick half-size frame; the sharp one follows once input pauses.
    if (canvasRef.current) renderToken(canvasRef.current, PREVIEW / 2, img, s)
    if (!img) onRender(null)
    const id = setTimeout(() => {
      if (canvasRef.current) renderToken(canvasRef.current, PREVIEW, img, s)
      if (!img) return
      const c = document.createElement('canvas')
      renderToken(c, SHEET_IMAGE, img, s)
      onRender(c.toDataURL('image/png'))
    }, 120)
    return () => clearTimeout(id)
  }, [img, s, onRender, framesLoaded])

  const loadFile = useCallback(
    async (file: File | null | undefined) => {
      if (!file || !file.type.startsWith('image/')) return
      onSource(await fileToDataUrl(file))
      onSettings({ ...s, zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 })
    },
    [onSource, onSettings, s],
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.isContentEditable || target?.tagName === 'INPUT') return
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'))
      if (item) {
        e.preventDefault()
        loadFile(item.getAsFile())
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [loadFile])

  const sRef = useRef(s)
  useEffect(() => {
    sRef.current = s
  })
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!img) return
      e.preventDefault()
      const cur = sRef.current
      onSettings({ ...cur, zoom: Math.max(0.2, Math.min(8, cur.zoom * (e.deltaY < 0 ? 1.07 : 1 / 1.07))) })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [img, onSettings])

  return (
    <div className="token-panel">
      <button className={`toggle big ${format.showImage ? 'on' : ''}`} role="switch" aria-checked={format.showImage} onClick={() => onFormat({ showImage: !format.showImage })}>
        <span className="switch" aria-hidden />
        {t.showImage}
      </button>
      {format.showImage && img && (
        <label className="field">
          <span>{t.imageSize}: {format.imageSize}px</span>
          <input type="range" min={40} max={200} step={2} value={format.imageSize} onChange={(e) => onFormat({ imageSize: Number(e.target.value) })} />
        </label>
      )}
      <div
        className={`token-drop ${dragOver ? 'over' : ''} ${img ? 'has-img' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          loadFile(e.dataTransfer.files?.[0])
        }}
      >
        <canvas
          ref={canvasRef}
          className="token-canvas"
          onClick={() => !img && fileRef.current?.click()}
          onPointerDown={(e) => {
            if (!img) return
            ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, ox: s.offsetX, oy: s.offsetY }
          }}
          onPointerMove={(e) => {
            if (!drag.current) return
            const w = (e.target as HTMLElement).getBoundingClientRect().width
            set({ offsetX: drag.current.ox + (e.clientX - drag.current.x) / w, offsetY: drag.current.oy + (e.clientY - drag.current.y) / w })
          }}
          onPointerUp={() => (drag.current = null)}
        />
        {!img && <div className="token-placeholder">{t.tokenDrop}</div>}
      </div>
      <div className="token-actions">
        <button className="btn" onClick={() => fileRef.current?.click()}>{t.tokenUpload}</button>
        {img && <button className="btn" onClick={() => set({ zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 })}>{t.resetView}</button>}
        {img && <button className="btn" onClick={() => onSource(null)}>{t.remove}</button>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = '' }} />

      {img && (
        <>
          <label className="field">
            <span>{t.zoom}: {s.zoom.toFixed(2)}×</span>
            <input type="range" min={0.2} max={8} step={0.01} value={s.zoom} onChange={(e) => set({ zoom: Number(e.target.value) })} />
          </label>
          <label className="field">
            <span>{t.rotation}: {s.rotation}°</span>
            <input type="range" min={-180} max={180} step={1} value={s.rotation} onChange={(e) => set({ rotation: Number(e.target.value) })} />
          </label>
        </>
      )}

      <div className="field">
        <span>{t.shape}</span>
        <div className="seg">
          {(['circle', 'square', 'hex'] as TokenShape[]).map((x) => (
            <button key={x} className={s.shape === x ? 'on' : ''} onClick={() => set({ shape: x })}>{t[`shape_${x}`]}</button>
          ))}
        </div>
      </div>

      <div className="field">
        <span>{t.border}</span>
        <BorderSelect value={s.border} settings={s} ready={framesLoaded} labelOf={(b) => frameLabel(b) ?? t[`border_${b as Exclude<BorderStyle, `frame:${string}`>}`]} onChange={(b) => set({ border: b })} />
      </div>

      {!s.border.startsWith('frame:') && s.border !== 'none' && (
        <>
          <div className="field">
            <span>{t.material}</span>
            <div className="materials">
              {MATERIALS.map((m) => (
                <button key={m.id} title={t[`mat_${m.id}` as keyof typeof t] ?? m.label} aria-label={t[`mat_${m.id}` as keyof typeof t] ?? m.label} className={`material ${s.material === m.id ? 'on' : ''}`} onClick={() => set({ material: m.id })}>
                  <Swatch stops={m.stops} />
                </button>
              ))}
              <label title={t.customColor} className={`material custom ${s.material === 'custom' ? 'on' : ''}`}>
                <Swatch stops={materialStops({ material: 'custom', borderColor: s.borderColor })} />
                <input type="color" value={s.borderColor} onChange={(e) => set({ borderColor: e.target.value, material: 'custom' })} />
              </label>
            </div>
          </div>
          <label className="field">
            <span>{t.borderWidth}: {s.borderWidth}%</span>
            <input type="range" min={2} max={12} step={0.5} value={s.borderWidth} onChange={(e) => set({ borderWidth: Number(e.target.value) })} />
          </label>
        </>
      )}

      <div className="field-row tint-row">
        <label className="check">
          <input type="checkbox" checked={s.tintStrength > 0} onChange={(e) => set({ tintStrength: e.target.checked ? 0.45 : 0 })} /> {t.tint}
        </label>
        {s.tintStrength > 0 && <input className="color-chip" type="color" value={s.tint} aria-label={t.tint} onChange={(e) => set({ tint: e.target.value })} />}
      </div>
      {s.tintStrength > 0 && (
        <div className="field">
          <div className="seg">
            {(['color', 'multiply', 'overlay'] as TintMode[]).map((m) => (
              <button key={m} className={s.tintMode === m ? 'on' : ''} onClick={() => set({ tintMode: m })}>{t[`tint_${m}`]}</button>
            ))}
          </div>
        </div>
      )}
      <div className="field-row tint-row">
        <label className="check"><input type="checkbox" checked={s.transparentBg} onChange={(e) => set({ transparentBg: e.target.checked })} /> {t.transparentBg}</label>
        {!s.transparentBg && <input className="color-chip" type="color" value={s.bgColor} aria-label={t.bgColor} onChange={(e) => set({ bgColor: e.target.value })} />}
      </div>

    </div>
  )
}

function BorderThumb({ border, settings, ready }: { border: BorderStyle; settings: TokenSettings; ready: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { shape, material, borderColor } = settings
  useEffect(() => {
    if (ref.current)
      renderToken(ref.current, THUMB, null, { ...settings, border, transparentBg: false, bgColor: '#4a423a', tintStrength: 0, borderWidth: Math.max(settings.borderWidth, 7) })
  }, [border, shape, material, borderColor, ready, settings.borderWidth]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="border-canvas" />
}

function BorderSelect({ value, settings, ready, labelOf, onChange }: { value: BorderStyle; settings: TokenSettings; ready: boolean; labelOf: (b: BorderStyle) => string; onChange: (b: BorderStyle) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div className={`dropdown ${open ? 'open' : ''}`} ref={box}>
      <button className="dropdown-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <BorderThumb border={value} settings={settings} ready={ready} />
        <span className="row-name">{labelOf(value)}</span>
        <span className="caret" aria-hidden>▾</span>
      </button>
      {open && (
        <div className="dropdown-panel border-list">
          {BORDERS.map((b) => (
            <button
              key={b}
              className={`row ${b === value ? 'current' : ''}`}
              onClick={() => {
                onChange(b)
                setOpen(false)
              }}
            >
              <BorderThumb border={b} settings={settings} ready={ready} />
              <span className="row-name">{labelOf(b)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Hi-DPI material swatch drawn on canvas, so gradients stay smooth on any screen. */
function Swatch({ stops }: { stops: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const key = stops.join()
  useEffect(() => {
    if (ref.current) renderSwatch(ref.current, 32, stops)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className="swatch-canvas" />
}
