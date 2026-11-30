// "Read from image" (beta): OCR a picture of a stat block in the browser and parse the text.
// The OCR engine (~7 MB) is only downloaded the first time someone uses it.
import type { RawMonster } from '../data/srd'
import { NotAStatblockError, parseStatblockText } from './parseStatblockText'

export { NotAStatblockError }

/** Draw the image on a canvas, upscaled so small screenshots read better. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file)
  const scale = bitmap.width < 1400 ? Math.min(3, 1400 / bitmap.width) : 1
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // transparent PNGs read better on white
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

/**
 * Two-column stat blocks: find an empty vertical strip near the middle (no dark "ink" pixels
 * through most of the height) so each column can be read on its own, left then right.
 */
function findColumnGap(canvas: HTMLCanvasElement): number | null {
  const { width: w, height: h } = canvas
  const data = canvas.getContext('2d')!.getImageData(0, 0, w, h).data
  const top = Math.floor(h * 0.06)
  const bottom = Math.ceil(h * 0.94)
  const ink = new Uint32Array(w)
  for (let y = top; y < bottom; y += 2) {
    for (let x = Math.floor(w * 0.3); x < Math.ceil(w * 0.7); x++) {
      const i = (y * w + x) * 4
      if (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 120) ink[x]++
    }
  }
  const rows = (bottom - top) / 2
  const minRun = Math.max(6, Math.round(w * 0.012))
  let best: [number, number] | null = null
  let start = -1
  for (let x = Math.floor(w * 0.3); x <= Math.ceil(w * 0.7); x++) {
    const empty = x < Math.ceil(w * 0.7) && ink[x] <= rows * 0.01
    if (empty && start < 0) start = x
    if (!empty && start >= 0) {
      if (x - start >= minRun && (!best || x - start > best[1] - best[0])) best = [start, x]
      start = -1
    }
  }
  return best ? Math.round((best[0] + best[1]) / 2) : null
}

export async function readStatblockImage(file: Blob, onProgress: (fraction: number) => void): Promise<RawMonster> {
  if (!file.type.startsWith('image/')) throw new NotAStatblockError('not an image')
  const [{ createWorker }, canvas] = await Promise.all([import('tesseract.js'), prepare(file)])
  onProgress(0.05)
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr',
    langPath: '/ocr',
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress(0.1 + m.progress * 0.9)
    },
  })
  try {
    const gap = findColumnGap(canvas)
    const { width: w, height: h } = canvas
    const parts = gap ? [{ left: 0, top: 0, width: gap, height: h }, { left: gap, top: 0, width: w - gap, height: h }] : [undefined]
    let text = ''
    let confidence = 0
    for (const rectangle of parts) {
      const { data } = await worker.recognize(canvas, rectangle ? { rectangle } : {})
      text += data.text + '\n'
      confidence += data.confidence / parts.length
    }
    console.debug('[read-image] confidence', Math.round(confidence), gap ? `columns split at ${gap}px` : 'one column', '\n' + text)
    // Very low confidence means a photo or artwork rather than printed text.
    if (confidence < 35) throw new NotAStatblockError('no readable text')
    return parseStatblockText(text)
  } finally {
    await worker.terminate()
  }
}

/** Fix an OCR-mangled name ("Apulr Rep Dragon") when it is close to a known monster name. */
export function closestName(name: string, known: string[]): string {
  const a = name.toLowerCase()
  let best = name
  let bestScore = Infinity
  for (const k of known) {
    const b = k.toLowerCase()
    if (Math.abs(a.length - b.length) > 3) continue
    const d = distance(a, b)
    if (d < bestScore) {
      bestScore = d
      best = k
    }
  }
  return bestScore <= Math.max(1, Math.floor(a.length * 0.25)) ? best : name
}

function distance(a: string, b: string) {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}
