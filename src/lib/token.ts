export type TokenShape = 'circle' | 'square' | 'hex'
export type BorderStyle = 'none' | 'simple' | 'double' | 'metal' | 'studded' | 'runic' | 'laurel'
export type TintMode = 'color' | 'multiply' | 'overlay'

export interface TokenSettings {
  zoom: number // 1 = cover
  offsetX: number // fraction of token size
  offsetY: number
  rotation: number // degrees
  shape: TokenShape
  border: BorderStyle
  borderColor: string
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
  border: 'metal',
  borderColor: '#b5852d',
  borderWidth: 7,
  tint: '#7a1f12',
  tintStrength: 0,
  tintMode: 'color',
  bgColor: '#2a2420',
  transparentBg: true,
}

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
export function shade(hex: string, amt: number) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const f = (c: number) => (amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))
  return `rgb(${clamp(f(r))}, ${clamp(f(g))}, ${clamp(f(b))})`
}

function polygon(cx: number, cy: number, r: number, sides: number, rot: number) {
  return Array.from({ length: sides }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / sides
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number]
  })
}

function shapePath(ctx: CanvasRenderingContext2D, shape: TokenShape, cx: number, cy: number, r: number) {
  ctx.beginPath()
  if (shape === 'circle') ctx.arc(cx, cy, r, 0, Math.PI * 2)
  else if (shape === 'square') ctx.roundRect(cx - r, cy - r, r * 2, r * 2, r * 0.12)
  else {
    const pts = polygon(cx, cy, r, 6, -Math.PI / 2)
    ctx.moveTo(...pts[0])
    pts.slice(1).forEach((p) => ctx.lineTo(...p))
    ctx.closePath()
  }
}

/** Evenly spaced points (and outward angle) along the shape outline. */
function pointsOn(shape: TokenShape, cx: number, cy: number, r: number, n: number) {
  if (shape === 'circle') {
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), a }
    })
  }
  const verts = shape === 'square'
    ? [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]]
    : polygon(cx, cy, r, 6, -Math.PI / 2)
  const segs = verts.map((v, i) => [v, verts[(i + 1) % verts.length]])
  const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]))
  const total = lens.reduce((s, l) => s + l, 0)
  return Array.from({ length: n }, (_, i) => {
    let d = (i / n) * total
    let k = 0
    while (d > lens[k]) d -= lens[k++]
    const [a, b] = segs[k]
    const t = d / lens[k]
    const x = a[0] + (b[0] - a[0]) * t
    const y = a[1] + (b[1] - a[1]) * t
    return { x, y, a: Math.atan2(y - cy, x - cx) }
  })
}

export function renderToken(
  canvas: HTMLCanvasElement,
  size: number,
  img: HTMLImageElement | null,
  s: TokenSettings,
) {
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)
  const c = size / 2
  const bw = s.border === 'none' ? 0 : (s.borderWidth / 100) * size
  const outer = size / 2 - Math.max(1, size * 0.006)
  const inner = outer - bw * 0.85

  // --- portrait layer (image + tint), masked to the shape ---
  const layer = document.createElement('canvas')
  layer.width = size
  layer.height = size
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
    mask.width = size
    mask.height = size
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
  shapePath(l, s.shape, c, c, inner + bw * 0.05)
  l.fillStyle = '#000'
  l.fill()
  ctx.drawImage(layer, 0, 0)

  if (s.border === 'none' || bw <= 0) return
  const mid = outer - bw / 2
  const col = s.borderColor
  const ring = (r: number, w: number, style: string | CanvasGradient) => {
    shapePath(ctx, s.shape, c, c, r)
    ctx.lineWidth = w
    ctx.strokeStyle = style
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
  const metal = () => {
    const g = ctx.createLinearGradient(0, 0, size, size)
    g.addColorStop(0, shade(col, 0.55))
    g.addColorStop(0.35, col)
    g.addColorStop(0.55, shade(col, -0.35))
    g.addColorStop(0.75, shade(col, 0.3))
    g.addColorStop(1, shade(col, -0.5))
    return g
  }
  const edges = () => {
    ring(outer - size * 0.002, Math.max(1, size * 0.006), shade(col, -0.65))
    ring(outer - bw + size * 0.002, Math.max(1, size * 0.006), shade(col, -0.65))
  }

  switch (s.border) {
    case 'simple':
      ring(mid, bw, col)
      break
    case 'double':
      ring(outer - bw * 0.2, bw * 0.4, col)
      ring(outer - bw * 0.8, bw * 0.25, col)
      break
    case 'metal':
      ring(mid, bw, metal())
      edges()
      break
    case 'studded': {
      ring(mid, bw, metal())
      edges()
      const n = s.shape === 'circle' ? 16 : 24
      pointsOn(s.shape, c, c, mid, n).forEach(({ x, y }) => {
        const r = bw * 0.24
        const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r)
        g.addColorStop(0, shade(col, 0.8))
        g.addColorStop(0.6, shade(col, -0.1))
        g.addColorStop(1, shade(col, -0.6))
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fillStyle = g
        ctx.fill()
      })
      break
    }
    case 'runic': {
      ring(mid, bw, shade(col, -0.55))
      ring(outer - bw * 0.1, bw * 0.14, col)
      ring(outer - bw * 0.9, bw * 0.14, col)
      const n = s.shape === 'circle' ? 36 : 40
      ctx.strokeStyle = shade(col, 0.25)
      ctx.lineWidth = Math.max(1, bw * 0.09)
      ctx.lineCap = 'round'
      pointsOn(s.shape, c, c, mid, n).forEach(({ x, y, a }, i) => {
        const h = bw * 0.22
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a + Math.PI / 2)
        ctx.beginPath()
        // small angular glyphs, varying by index
        const v = i % 4
        ctx.moveTo(-h * 0.5, -h)
        ctx.lineTo(v < 2 ? h * 0.5 : -h * 0.5, h)
        if (v % 2 === 0) {
          ctx.moveTo(-h * 0.5, 0)
          ctx.lineTo(h * 0.5, -h * 0.6)
        } else {
          ctx.moveTo(h * 0.5, -h)
          ctx.lineTo(h * 0.5, h * 0.4)
        }
        ctx.stroke()
        ctx.restore()
      })
      break
    }
    case 'laurel': {
      ring(mid, bw, metal())
      const n = s.shape === 'circle' ? 24 : 28
      ctx.fillStyle = shade(col, -0.6)
      pointsOn(s.shape, c, c, outer, n).forEach(({ x, y, a }) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a)
        ctx.beginPath()
        ctx.moveTo(0, -bw * 0.18)
        ctx.lineTo(-bw * 0.45, 0)
        ctx.lineTo(0, bw * 0.18)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      })
      edges()
      break
    }
  }
}
