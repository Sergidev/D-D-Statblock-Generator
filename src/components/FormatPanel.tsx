import type { FormatOptions } from '../types'
import { THEMES } from '../themes'
import { BODY_FONTS, HEADING_FONTS } from '../fonts'
import { useT } from '../i18n'

interface Props {
  format: FormatOptions
  onChange: (f: FormatOptions) => void
  scale: number
  onScale: (n: number) => void
}

export function FormatPanel({ format: f, onChange, scale, onScale }: Props) {
  const t = useT()
  const set = (patch: Partial<FormatOptions>) => onChange({ ...f, ...patch })
  return (
    <div className="panel">
      <h2>{t.format}</h2>
      <label className="field">
        <span>{t.columns}</span>
        <div className="seg">
          <button className={f.columns === 1 ? 'on' : ''} onClick={() => set({ columns: 1, width: f.width > 600 ? 420 : f.width })}>{t.one}</button>
          <button className={f.columns === 2 ? 'on' : ''} onClick={() => set({ columns: 2, width: f.width < 700 ? 820 : f.width })}>{t.two}</button>
        </div>
      </label>
      <div className="field">
        <span>{t.theme}</span>
        <div className="swatches">
          {THEMES.map((th) => (
            <button
              key={th.id}
              title={th.label}
              className={`swatch ${f.theme === th.id ? 'on' : ''}`}
              style={{ background: th.values.background === 'dark' ? '#2a2420' : '#efe2c4', color: th.values.accent, borderColor: th.values.bar }}
              onClick={() => set({ theme: th.id, ...th.values })}
            >
              Aa
            </button>
          ))}
        </div>
      </div>
      <div className="field-row">
        <label className="field color"><span>{t.accent}</span><input type="color" value={f.accent} onChange={(e) => set({ accent: e.target.value, theme: 'custom' })} /></label>
        <label className="field color"><span>{t.textColor}</span><input type="color" value={f.text} onChange={(e) => set({ text: e.target.value, theme: 'custom' })} /></label>
        <label className="field color"><span>{t.barColor}</span><input type="color" value={f.bar} onChange={(e) => set({ bar: e.target.value, theme: 'custom' })} /></label>
      </div>
      <label className="field">
        <span>{t.background}</span>
        <select value={f.background} onChange={(e) => set({ background: e.target.value as FormatOptions['background'] })}>
          <option value="parchment">{t.bg_parchment}</option>
          <option value="plain">{t.bg_plain}</option>
          <option value="dark">{t.bg_dark}</option>
          <option value="none">{t.bg_none}</option>
        </select>
      </label>
      <label className="field">
        <span>{t.headingFont}</span>
        <select value={f.headingFont} onChange={(e) => set({ headingFont: e.target.value })}>
          {HEADING_FONTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>{t.bodyFont}</span>
        <select value={f.bodyFont} onChange={(e) => set({ bodyFont: e.target.value })}>
          {BODY_FONTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <label className="field">
        <span>{t.fontSize}: {f.fontSize}px</span>
        <input type="range" min={11} max={20} step={0.5} value={f.fontSize} onChange={(e) => set({ fontSize: Number(e.target.value) })} />
      </label>
      <label className="field">
        <span>{t.width}: {f.width}px</span>
        <input type="range" min={300} max={1100} step={10} value={f.width} onChange={(e) => set({ width: Number(e.target.value) })} />
      </label>
      <label className="check"><input type="checkbox" checked={f.bars} onChange={(e) => set({ bars: e.target.checked })} /> {t.bars}</label>
      <label className="check"><input type="checkbox" checked={f.shadow} onChange={(e) => set({ shadow: e.target.checked })} /> {t.shadow}</label>
      <label className="check"><input type="checkbox" checked={f.showProfBonus} onChange={(e) => set({ showProfBonus: e.target.checked })} /> {t.profBonus}</label>
      <label className="check"><input type="checkbox" checked={f.showImage} onChange={(e) => set({ showImage: e.target.checked })} /> {t.showImage}</label>
      {f.showImage && (
        <label className="field">
          <span>{t.imageSize}: {f.imageSize}px</span>
          <input type="range" min={40} max={200} step={2} value={f.imageSize} onChange={(e) => set({ imageSize: Number(e.target.value) })} />
        </label>
      )}
      <label className="field">
        <span>{t.exportScale}</span>
        <div className="seg">
          {[1, 2, 3, 4].map((n) => (
            <button key={n} className={scale === n ? 'on' : ''} onClick={() => onScale(n)}>{n}×</button>
          ))}
        </div>
      </label>
    </div>
  )
}
