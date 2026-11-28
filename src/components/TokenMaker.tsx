import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_TOKEN, renderToken, type BorderStyle, type TintMode, type TokenSettings, type TokenShape } from '../lib/token'
import { downloadBlob, slug } from '../lib/util'
import { useT } from '../i18n'

interface Props {
  name: string
  active: boolean
  onUse: (dataUrl: string) => void
}

const PREVIEW = 512

export function TokenMaker({ name, active, onUse }: Props) {
  const t = useT()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [s, setS] = useState<TokenSettings>(DEFAULT_TOKEN)
  const [size, setSize] = useState(512)
  const [dragOver, setDragOver] = useState(false)
  const [notice, setNotice] = useState('')
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)
  const set = (patch: Partial<TokenSettings>) => setS((p) => ({ ...p, ...patch }))

  useEffect(() => {
    if (canvasRef.current) renderToken(canvasRef.current, PREVIEW, img, s)
  }, [img, s])

  const loadFile = useCallback((file: File | null | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const im = new Image()
      im.onload = () => {
        setImg(im)
        setS((p) => ({ ...p, zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 }))
      }
      im.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }, [])

  useEffect(() => {
    if (!active) return
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.type.startsWith('image/'))
      if (item) loadFile(item.getAsFile())
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [active, loadFile])

  // Non-passive wheel listener so the page doesn't scroll while zooming
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!img) return
      e.preventDefault()
      setS((p) => ({ ...p, zoom: Math.max(0.2, Math.min(8, p.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08))) }))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [img])

  const exportCanvas = () => {
    const c = document.createElement('canvas')
    renderToken(c, size, img, s)
    return c
  }

  const download = () =>
    exportCanvas().toBlob((b) => b && downloadBlob(b, `${slug(name)}-token.png`), 'image/png')

  const use = () => {
    const c = document.createElement('canvas')
    renderToken(c, 320, img, s)
    onUse(c.toDataURL('image/png'))
    setNotice(t.sentToStatblock)
    setTimeout(() => setNotice(''), 2500)
  }

  return (
    <div className="token-layout">
      <div className="token-stage">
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
              set({
                offsetX: drag.current.ox + (e.clientX - drag.current.x) / w,
                offsetY: drag.current.oy + (e.clientY - drag.current.y) / w,
              })
            }}
            onPointerUp={() => (drag.current = null)}
          />
          {!img && <div className="token-placeholder">{t.tokenDrop}</div>}
        </div>
        <p className="hint">{t.tokenHelp}</p>
        <div className="token-actions">
          <button className="btn" onClick={() => fileRef.current?.click()}>{t.tokenUpload}</button>
          <button className="btn" onClick={() => set({ zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 })}>{t.resetView}</button>
          <button className="btn primary" onClick={download}>{t.downloadToken}</button>
          <button className="btn" onClick={use}>{t.useInStatblock}</button>
        </div>
        {notice && <div className="toast">{notice}</div>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = '' }} />
      </div>

      <div className="panel token-panel">
        <label className="field">
          <span>{t.zoom}: {s.zoom.toFixed(2)}×</span>
          <input type="range" min={0.2} max={8} step={0.01} value={s.zoom} onChange={(e) => set({ zoom: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t.rotation}: {s.rotation}°</span>
          <input type="range" min={-180} max={180} step={1} value={s.rotation} onChange={(e) => set({ rotation: Number(e.target.value) })} />
        </label>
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
          <div className="border-grid">
            {(['none', 'simple', 'double', 'metal', 'studded', 'runic', 'laurel'] as BorderStyle[]).map((b) => (
              <BorderThumb key={b} border={b} settings={s} active={s.border === b} label={t[`border_${b}`]} onClick={() => set({ border: b })} />
            ))}
          </div>
        </div>
        <div className="field-row">
          <label className="field color"><span>{t.borderColor}</span><input type="color" value={s.borderColor} onChange={(e) => set({ borderColor: e.target.value })} /></label>
          <label className="field color"><span>{t.tint}</span><input type="color" value={s.tint} onChange={(e) => set({ tint: e.target.value, tintStrength: s.tintStrength || 0.4 })} /></label>
          <label className="field color"><span>{t.bgColor}</span><input type="color" value={s.bgColor} onChange={(e) => set({ bgColor: e.target.value, transparentBg: false })} /></label>
        </div>
        <label className="field">
          <span>{t.borderWidth}: {s.borderWidth}%</span>
          <input type="range" min={2} max={16} step={0.5} value={s.borderWidth} onChange={(e) => set({ borderWidth: Number(e.target.value) })} />
        </label>
        <label className="field">
          <span>{t.tintStrength}: {Math.round(s.tintStrength * 100)}%</span>
          <input type="range" min={0} max={1} step={0.01} value={s.tintStrength} onChange={(e) => set({ tintStrength: Number(e.target.value) })} />
        </label>
        <div className="field">
          <span>{t.tintMode}</span>
          <div className="seg">
            {(['color', 'multiply', 'overlay'] as TintMode[]).map((m) => (
              <button key={m} className={s.tintMode === m ? 'on' : ''} onClick={() => set({ tintMode: m })}>{t[`tint_${m}`]}</button>
            ))}
          </div>
        </div>
        <label className="check"><input type="checkbox" checked={s.transparentBg} onChange={(e) => set({ transparentBg: e.target.checked })} /> {t.transparentBg}</label>
        <div className="field">
          <span>{t.size}</span>
          <div className="seg">
            {[256, 512, 1024].map((n) => (
              <button key={n} className={size === n ? 'on' : ''} onClick={() => setSize(n)}>{n}px</button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function BorderThumb({ border, settings, active, label, onClick }: { border: BorderStyle; settings: TokenSettings; active: boolean; label: string; onClick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (ref.current) renderToken(ref.current, 96, null, { ...settings, border, transparentBg: false, bgColor: '#3a322b', tintStrength: 0, borderWidth: Math.max(settings.borderWidth, 8) })
  }, [border, settings.shape, settings.borderColor, settings.borderWidth]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button className={`border-thumb ${active ? 'on' : ''}`} onClick={onClick} title={label}>
      <canvas ref={ref} />
      <span>{label}</span>
    </button>
  )
}
