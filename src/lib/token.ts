export type TokenShape = 'circle' | 'square' | 'hex'
export type BuiltinBorder = 'none' | 'plain' | 'groove' | 'studded' | 'runic' | 'notched' | 'spiked'
/** A built-in style, or `frame:<name>` for an image dropped into src/assets/borders/. */
export type BorderStyle = BuiltinBorder | `frame:${string}`
export type TintMode = 'color' | 'multiply' | 'overlay'

export interface TokenSettings {
  zoom: number // 1 = cover
  offsetX: number // fraction of token size
  offsetY: number
  rotation: number // degrees
  shape: TokenShape
  border: BorderStyle
  material: string // material id or 'custom'
  borderColor: string // used by 'custom'
  borderWidth: number // % of size
  tint: string
  tintStrength: number // 0..1
  tintMode: TintMode
  bgColor: string
  transparentBg: boolean
}

export const DEFAULT_TOKEN: TokenSettings = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
  shape: 'circle',
  border: 'plain',
  material: 'ember',
  borderColor: '#2f7dd1',
  borderWidth: 5.5,
  tint: '#7a1f12',
  tintStrength: 0,
  tintMode: 'color',
  bgColor: '#4a423a',
  transparentBg: false,
}

/** Gradient stops, light-to-dark, laid along the top-left → bottom-right diagonal. */
export const MATERIALS: { id: string; label: string; stops: string[] }[] = [
  { id: 'ember', label: 'Ember', stops: ['#fff6a0', '#ffd23a', '#ff9a10', '#ef5a06', '#b82204', '#5c0b00'] },
  { id: 'gold', label: 'Gold', stops: ['#fffbd6', '#f6d36b', '#c99a2e', '#fff0a8', '#a87516', '#4e3305'] },
  { id: 'silver', label: 'Silver', stops: ['#ffffff', '#e3e7ec', '#9aa3ad', '#f4f6f8', '#6c747e', '#2a2f35'] },
  { id: 'bronze', label: 'Bronze', stops: ['#ffe2bd', '#e09a55', '#a35b22', '#f2b97c', '#6e3511', '#2d1405'] },
  { id: 'iron', label: 'Iron', stops: ['#d9dce0', '#8d939b', '#4b5058', '#a7adb5', '#2c3036', '#0f1114'] },
  { id: 'blood', label: 'Blood', stops: ['#ffc2b8', '#ff4d3d', '#c0160f', '#ff7a66', '#6f0505', '#260000'] },
  { id: 'emerald', label: 'Emerald', stops: ['#e2ffec', '#5fe39a', '#17944d', '#94f5bf', '#0a5a2c', '#022010'] },
  { id: 'sapphire', label: 'Sapphire', stops: ['#e3f2ff', '#64b2ff', '#1765d1', '#9fd0ff', '#0a3b85', '#03142f'] },
  { id: 'amethyst', label: 'Amethyst', stops: ['#f6e6ff', '#c58bff', '#7a34d6', '#e0b8ff', '#41107f', '#15032e'] },
  { id: 'frost', label: 'Frost', stops: ['#ffffff', '#d8f6ff', '#8fd3ef', '#f0fcff', '#3f8fb8', '#123a52'] },
  { id: 'bone', label: 'Bone', stops: ['#fffef6', '#f1e7cf', '#c9b68e', '#fbf3df', '#8a7550', '#3b2f1b'] },
  { id: 'obsidian', label: 'Obsidian', stops: ['#a7a1bd', '#4a445c', '#1b1822', '#6d6788', '#0c0a10', '#000000'] },
]

// ---- Custom image borders --------------------------------------------------
// Drop square PNG/WebP frames with a transparent centre into src/assets/borders/.
// They are picked up automatically at build time. Add "_inner-NN" to the file name
// to set how far the portrait reaches (NN % of the token radius, default 88).
const frameUrls = import.meta.glob('../assets/borders/*.{png,webp}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export interface FrameInfo {
  id: `frame:${string}`
  label: string
  url: string
  inner: number
}

export const FRAMES: FrameInfo[] = Object.entries(frameUrls)
  .map(([path, url]) => {
    const file = path.split('/').pop()!.replace(/\.(png|webp)$/i, '')
    const m = /_inner-(\d{1,3})/i.exec(file)
    const name = file.replace(/_inner-\d{1,3}/i, '')
    const label = name.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    return { id: `frame:${name}` as const, label, url, inner: m ? Math.min(100, Number(m[1])) / 100 : 0.88 }
  })
  .sort((a, b) => a.label.localeCompare(b.label))

const frameCache = new Map<string, HTMLImageElement>()
let framesReady: Promise<void> | null = null
/** Load every custom frame once; resolves when all are decoded (failures are skipped). */
export function loadFrames(): Promise<void> {
  framesReady ??= Promise.all(
    FRAMES.map(
      (f) =>
        new Promise<void>((resolve) => {
          const im = new Image()
          im.onload = () => {
            frameCache.set(f.id, im)
            resolve()
          }
          im.onerror = () => resolve()
          im.src = f.url
        }),
    ),
  ).then(() => undefined)
  return framesReady
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = reject
    im.src = src
  })
}

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
function rgb(hex: string) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
export function shade(hex: string, amt: number) {
  const f = (c: number) => (amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))
  const [r, g, b] = rgb(hex)
  return `rgb(${clamp(f(r))}, ${clamp(f(g))}, ${clamp(f(b))})`
}

export function materialStops(s: Pick<TokenSettings, 'material' | 'borderColor'>) {
  if (s.material === 'custom') {
    const c = s.borderColor
    return [shade(c, 0.75), shade(c, 0.35), c, shade(c, 0.5), shade(c, -0.45), shade(c, -0.8)]
  }
  return (MATERIALS.find((m) => m.id === s.material) ?? MATERIALS[0]).stops
}


function polygon(cx: number, cy: number, r: number, sides: number, rot: number) {
  return Array.from({ length: sides }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / sides
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number]
  })
}

function addShape(ctx: CanvasRenderingContext2D, shape: TokenShape, cx: number, cy: number, r: number) {
  if (shape === 'circle') {
    ctx.moveTo(cx + r, cy)
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
  } else if (shape === 'square') {
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.14)
  } else {
    const pts = polygon(cx, cy, r, 6, -Math.PI / 2)
    ctx.moveTo(...pts[0])
    pts.slice(1).forEach((p) => ctx.lineTo(...p))
    ctx.closePath()
  }
}

function shapePath(ctx: CanvasRenderingContext2D, shape: TokenShape, cx: number, cy: number, r: number) {
  ctx.beginPath()
  addShape(ctx, shape, cx, cy, r)
}

function ringPath(ctx: CanvasRenderingContext2D, shape: TokenShape, cx: number, cy: number, r1: number, r2: number) {
  ctx.beginPath()
  addShape(ctx, shape, cx, cy, r1)
  addShape(ctx, shape, cx, cy, r2)
}

/** Evenly spaced points (and outward angle) along the shape outline. */
function pointsOn(shape: TokenShape, cx: number, cy: number, r: number, n: number) {
  if (shape === 'circle') {
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), a }
    })
  }
  const verts =
    shape === 'square'
      ? [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]]
      : polygon(cx, cy, r, 6, -Math.PI / 2)
  const segs = verts.map((v, i) => [v, verts[(i + 1) % verts.length]])
  const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]))
  const total = lens.reduce((s, l) => s + l, 0)
  return Array.from({ length: n }, (_, i) => {
    let d = ((i + 0.5) / n) * total
    let k = 0
    while (d > lens[k]) d -= lens[k++]
    const [a, b] = segs[k]
    const t = d / lens[k]
    const x = a[0] + (b[0] - a[0]) * t
    const y = a[1] + (b[1] - a[1]) * t
    return { x, y, a: shape === 'square' ? [-Math.PI / 2, 0, Math.PI / 2, Math.PI][k] : Math.atan2(y - cy, x - cx) }
  })
}

function diagGradient(ctx: CanvasRenderingContext2D, size: number, stops: string[]) {
  const g = ctx.createLinearGradient(size * 0.1, 0, size * 0.9, size)
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c))
  return g
}

// Soft, deterministic mottling (two octaves of smoothed value noise) used to give metal bands a worn patina.
let mottleCache: HTMLCanvasElement | null = null
function mottle(): HTMLCanvasElement {
  if (mottleCache) return mottleCache
  let seed = 1337
  const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const out = document.createElement('canvas')
  const N = 512
  out.width = out.height = N
  const o = out.getContext('2d')!
  for (const [cells, alpha] of [[6, 0.75], [18, 0.5], [48, 0.35], [110, 0.25]] as const) {
    const small = document.createElement('canvas')
    small.width = small.height = cells
    const sc = small.getContext('2d')!
    const data = sc.createImageData(cells, cells)
    for (let i = 0; i < cells * cells; i++) {
      const v = Math.round(rand() * 255)
      data.data.set([v, v, v, 255], i * 4)
    }
    sc.putImageData(data, 0, 0)
    o.globalAlpha = alpha
    o.imageSmoothingEnabled = true
    o.imageSmoothingQuality = 'high'
    o.filter = `blur(${N / cells / 2}px)`
    o.drawImage(small, -N / cells, -N / cells, N + (2 * N) / cells, N + (2 * N) / cells)
  }
  o.filter = 'none'
  o.globalAlpha = 1
  // Stretch the levels so the blotches have real contrast (blurring flattens them towards grey).
  const img = o.getImageData(0, 0, N, N)
  let lo = 255
  let hi = 0
  for (let i = 0; i < img.data.length; i += 4) {
    lo = Math.min(lo, img.data[i])
    hi = Math.max(hi, img.data[i])
  }
  const k = 255 / Math.max(1, hi - lo)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (img.data[i] - lo) * k
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v
    img.data[i + 3] = 255
  }
  o.putImageData(img, 0, 0)
  mottleCache = out
  return out
}

/** A softly shaded, gradient-filled band between radii r1 (outer) and r2 (inner). */
function band(ctx: CanvasRenderingContext2D, s: TokenSettings, size: number, r1: number, r2: number, stops: string[], raised = true) {
  const c = size / 2
  const w = r1 - r2
  ctx.save()
  ringPath(ctx, s.shape, c, c, r1, r2)
  ctx.clip('evenodd')
  // base: smooth diagonal metal gradient
  ctx.fillStyle = diagGradient(ctx, size, stops)
  ctx.fillRect(0, 0, size, size)
  // broad, very soft light from the top-left
  const glow = ctx.createRadialGradient(c - r1 * 0.55, c - r1 * 0.65, 0, c - r1 * 0.55, c - r1 * 0.65, r1 * 1.4)
  glow.addColorStop(0, 'rgba(255,255,255,0.45)')
  glow.addColorStop(0.45, 'rgba(255,255,255,0.08)')
  glow.addColorStop(1, 'rgba(0,0,0,0.18)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  // worn patina, like hammered or aged metal
  ctx.globalCompositeOperation = 'overlay'
  ctx.globalAlpha = 0.85
  ctx.drawImage(mottle(), 0, 0, size, size)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  // blurred bevel: highlight on one lip, shade on the other
  const blur = Math.max(0.6, w * 0.18)
  ctx.filter = `blur(${blur}px)`
  ctx.lineWidth = Math.max(1, w * 0.35)
  const lit = ctx.createLinearGradient(0, 0, size, size)
  lit.addColorStop(0, raised ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.4)')
  lit.addColorStop(0.55, 'rgba(255,255,255,0)')
  lit.addColorStop(1, raised ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)')
  // kept just inside the edge so the highlight never bleeds past the outline
  shapePath(ctx, s.shape, c, c, r1 - w * 0.12)
  ctx.strokeStyle = lit
  ctx.stroke()
  const shaded = ctx.createLinearGradient(0, 0, size, size)
  shaded.addColorStop(0, raised ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.4)')
  shaded.addColorStop(0.5, 'rgba(0,0,0,0)')
  shaded.addColorStop(1, raised ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)')
  shapePath(ctx, s.shape, c, c, r2 + w * 0.12)
  ctx.strokeStyle = shaded
  ctx.stroke()
  // a thin, soft specular line along the middle of the band
  ctx.filter = `blur(${blur * 0.8}px)`
  ctx.lineWidth = Math.max(0.6, w * 0.08)
  const spec = ctx.createLinearGradient(0, 0, size, size)
  spec.addColorStop(0, 'rgba(255,255,255,0.55)')
  spec.addColorStop(0.35, 'rgba(255,255,255,0)')
  spec.addColorStop(0.7, 'rgba(255,255,255,0)')
  spec.addColorStop(1, 'rgba(255,255,255,0.25)')
  shapePath(ctx, s.shape, c, c, r1 - w * 0.33)
  ctx.strokeStyle = spec
  ctx.stroke()
  ctx.filter = 'none'
  ctx.restore()
  // dark outline centred on both edges, so it also covers the anti-aliased seam of the clip
  ctx.save()
  ctx.lineWidth = Math.max(1.5, size * 0.0065)
  ctx.strokeStyle = 'rgba(8,4,2,0.95)'
  shapePath(ctx, s.shape, c, c, r1)
  ctx.stroke()
  shapePath(ctx, s.shape, c, c, r2)
  ctx.stroke()
  ctx.restore()
}

function stud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: string[]) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.25, stops[1])
  g.addColorStop(0.7, stops[3])
  g.addColorStop(1, stops[5])
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = r * 0.6
  ctx.shadowOffsetY = r * 0.2
  ctx.fill()
  ctx.shadowColor = 'transparent'
}

export function renderToken(canvas: HTMLCanvasElement, size: number, img: HTMLImageElement | null, s: TokenSettings) {
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  ctx.imageSmoothingQuality = 'high'
  const c = size / 2
  const frameInfo = s.border.startsWith('frame:') ? FRAMES.find((f) => f.id === s.border) : undefined
  const frame = frameInfo ? frameCache.get(frameInfo.id) : undefined
  const hasBorder = s.border !== 'none' && !frameInfo
  const bw = hasBorder ? (s.borderWidth / 100) * size : 0
  const spikes = s.border === 'spiked' ? bw * 0.55 : 0
  const outer = size / 2 - Math.max(1, size * 0.004) - spikes
  const inner = frameInfo ? (size / 2) * frameInfo.inner : outer - bw
  const stops = materialStops(s)

  // ---- portrait layer (image + tint) masked to the shape ----
  const layer = document.createElement('canvas')
  layer.width = layer.height = size
  const l = layer.getContext('2d')!
  if (!s.transparentBg) {
    l.fillStyle = s.bgColor
    l.fillRect(0, 0, size, size)
  }
  if (img) {
    const cover = Math.max((inner * 2) / img.width, (inner * 2) / img.height) * s.zoom
    l.save()
    l.translate(c + s.offsetX * size, c + s.offsetY * size)
    l.rotate((s.rotation * Math.PI) / 180)
    l.scale(cover, cover)
    l.drawImage(img, -img.width / 2, -img.height / 2)
    l.restore()
  }
  if (s.tintStrength > 0) {
    const mask = document.createElement('canvas')
    mask.width = mask.height = size
    mask.getContext('2d')!.drawImage(layer, 0, 0)
    l.save()
    l.globalCompositeOperation = s.tintMode
    l.globalAlpha = s.tintStrength
    l.fillStyle = s.tint
    l.fillRect(0, 0, size, size)
    l.globalAlpha = 1
    l.globalCompositeOperation = 'destination-in'
    l.drawImage(mask, 0, 0)
    l.restore()
  }
  l.globalCompositeOperation = 'destination-in'
  shapePath(l, s.shape, c, c, (hasBorder || frameInfo ? inner : outer) + 1)
  l.fillStyle = '#000'
  l.fill()
  ctx.drawImage(layer, 0, 0)

  if (frame) {
    ctx.drawImage(frame, 0, 0, size, size)
    return
  }
  if (!hasBorder) return

  // inner shadow cast by the frame onto the portrait
  ctx.save()
  shapePath(ctx, s.shape, c, c, inner + 1)
  ctx.clip()
  ctx.shadowColor = 'rgba(0,0,0,0.6)'
  ctx.shadowBlur = bw * 1.2
  ctx.lineWidth = bw
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'
  shapePath(ctx, s.shape, c, c, inner + bw / 2)
  ctx.stroke()
  ctx.restore()

  // spikes sit behind the band
  if (s.border === 'spiked') {
    const n = s.shape === 'circle' ? 16 : 18
    pointsOn(s.shape, c, c, outer - bw * 0.2, n).forEach(({ x, y, a }) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(a)
      ctx.beginPath()
      ctx.moveTo(0, -bw * 0.32)
      ctx.lineTo(spikes + bw * 0.25, 0)
      ctx.lineTo(0, bw * 0.32)
      ctx.closePath()
      const g = ctx.createLinearGradient(0, -bw * 0.3, 0, bw * 0.3)
      g.addColorStop(0, stops[0])
      g.addColorStop(0.5, stops[2])
      g.addColorStop(1, stops[5])
      ctx.fillStyle = g
      ctx.shadowColor = 'rgba(0,0,0,0.5)'
      ctx.shadowBlur = bw * 0.2
      ctx.fill()
      ctx.restore()
    })
  }

  // drop shadow under the whole frame
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = bw * 0.35
  ctx.shadowOffsetY = bw * 0.08
  ringPath(ctx, s.shape, c, c, outer, inner)
  ctx.fillStyle = stops[4]
  ctx.fill('evenodd')
  ctx.restore()

  switch (s.border) {
    case 'plain':
    case 'spiked':
      band(ctx, s, size, outer, inner, stops)
      break
    case 'groove': {
      band(ctx, s, size, outer, inner, stops)
      const m1 = outer - bw * 0.38
      const m2 = outer - bw * 0.62
      band(ctx, s, size, m1, m2, [...stops].reverse(), false)
      break
    }
    case 'studded': {
      band(ctx, s, size, outer, inner, stops)
      const n = s.shape === 'circle' ? 16 : 20
      pointsOn(s.shape, c, c, outer - bw / 2, n).forEach(({ x, y }) => stud(ctx, x, y, bw * 0.2, stops))
      break
    }
    case 'runic': {
      band(ctx, s, size, outer, inner, stops)
      const n = s.shape === 'circle' ? 30 : 36
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      pointsOn(s.shape, c, c, outer - bw / 2, n).forEach(({ x, y, a }, i) => {
        const h = bw * 0.24
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a + Math.PI / 2)
        const glyph = () => {
          ctx.beginPath()
          const v = i % 5
          ctx.moveTo(-h * 0.45, -h)
          ctx.lineTo(v < 3 ? h * 0.45 : -h * 0.45, h)
          if (v % 2 === 0) {
            ctx.moveTo(-h * 0.45, -h * 0.1)
            ctx.lineTo(h * 0.45, -h * 0.7)
          } else {
            ctx.moveTo(h * 0.45, -h)
            ctx.lineTo(h * 0.45, h * 0.3)
          }
        }
        // engraved: dark groove plus a light lip offset by a pixel
        glyph()
        ctx.lineWidth = Math.max(1, bw * 0.1)
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'
        ctx.translate(0, Math.max(0.5, bw * 0.02))
        ctx.stroke()
        ctx.translate(0, -Math.max(0.5, bw * 0.04))
        glyph()
        ctx.strokeStyle = 'rgba(30,10,0,0.75)'
        ctx.stroke()
        ctx.restore()
      })
      ctx.restore()
      break
    }
    case 'notched': {
      band(ctx, s, size, outer, inner, stops)
      const n = s.shape === 'circle' ? 24 : 28
      pointsOn(s.shape, c, c, outer, n).forEach(({ x, y, a }) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a)
        ctx.beginPath()
        ctx.moveTo(1, -bw * 0.16)
        ctx.lineTo(-bw * 0.42, 0)
        ctx.lineTo(1, bw * 0.16)
        ctx.closePath()
        const g = ctx.createLinearGradient(0, -bw * 0.16, 0, bw * 0.16)
        g.addColorStop(0, 'rgba(0,0,0,0.85)')
        g.addColorStop(1, 'rgba(0,0,0,0.45)')
        ctx.fillStyle = g
        ctx.fill()
        ctx.restore()
      })
      break
    }
  }
}

/** Render a token at full size to a PNG blob (used by the top-bar download). */
export async function renderTokenBlob(source: string | null, s: TokenSettings, size = 1024): Promise<Blob | null> {
  await loadFrames()
  const img = source ? await loadImage(source) : null
  const c = document.createElement('canvas')
  renderToken(c, size, img, s)
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'))
}

/** Small glossy disc used for the material picker, rendered at device pixel ratio. */
export function renderSwatch(canvas: HTMLCanvasElement, cssSize: number, stops: string[]) {
  const dpr = Math.max(2, Math.ceil(window.devicePixelRatio || 1))
  const size = cssSize * dpr
  canvas.width = canvas.height = size
  canvas.style.width = canvas.style.height = `${cssSize}px`
  const ctx = canvas.getContext('2d')!
  const c = size / 2
  const r = c - dpr
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  ctx.beginPath()
  ctx.arc(c, c, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = diagGradient(ctx, size, stops)
  ctx.fillRect(0, 0, size, size)
  const glow = ctx.createRadialGradient(c - r * 0.35, c - r * 0.45, 0, c - r * 0.35, c - r * 0.45, r * 1.2)
  glow.addColorStop(0, 'rgba(255,255,255,0.55)')
  glow.addColorStop(0.4, 'rgba(255,255,255,0.08)')
  glow.addColorStop(1, 'rgba(0,0,0,0.25)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)
  ctx.restore()
  ctx.beginPath()
  ctx.arc(c, c, r - dpr * 0.5, 0, Math.PI * 2)
  ctx.lineWidth = dpr
  ctx.strokeStyle = 'rgba(30,15,5,0.45)'
  ctx.stroke()
}
