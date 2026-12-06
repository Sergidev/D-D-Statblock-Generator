/**
 * "Open in Strongholds & Wyverns": opens the bestiary in a new tab and hands it the creature
 * by postMessage. Handshake (defined by Strongholds & Wyverns): the new tab sends
 * SW_BESTIARY_READY, we answer SW_BESTIARY_IMPORT { payload }, it replies SW_BESTIARY_ACK { ok, error? }.
 */
export const SW_ORIGIN = 'https://www.strongholdsandwyverns.com'
const SW_ORIGINS = [SW_ORIGIN, 'https://strongholdsandwyverns.com']
const SW_URL = `${SW_ORIGIN}/?import=statforge#/tools/bestiary`

export type SwResult = 'blocked' | 'ok' | 'failed' | 'timeout'

/** Must run directly inside a click handler, or the browser blocks the new tab. */
export function openInStrongholds(payload: unknown, done: (r: SwResult, error?: string) => void) {
  // No "noopener": the new tab needs window.opener to talk back to us.
  const popup = window.open(SW_URL, '_blank')
  if (!popup) return done('blocked')
  let sent = false
  const cleanup = () => {
    window.removeEventListener('message', onMessage)
    clearTimeout(timer)
  }
  // Give up after 30 s (tab closed early, or the site never answered).
  const timer = window.setTimeout(() => {
    cleanup()
    done('timeout')
  }, 30_000)
  const onMessage = (event: MessageEvent) => {
    if (event.source !== popup || event.origin !== SW_ORIGIN) return
    const msg = event.data
    if (!msg || typeof msg !== 'object') return
    if (msg.type === 'SW_BESTIARY_READY' && !sent) {
      sent = true
      popup.postMessage({ type: 'SW_BESTIARY_IMPORT', payload }, SW_ORIGIN)
    } else if (msg.type === 'SW_BESTIARY_ACK') {
      cleanup()
      if (msg.ok) done('ok')
      else done('failed', String(msg.error ?? ''))
    }
  }
  window.addEventListener('message', onMessage)
}

/**
 * The other direction: Strongholds & Wyverns opens this site with `?import=strongholds`
 * (window.open, without noopener). We send SB_IMPORT_READY to the opener, it answers
 * SB_IMPORT { payload }, and we reply SB_IMPORT_ACK { ok, error? } once the creature is loaded.
 * Returns a cleanup function, or null when this page wasn't opened for an import.
 */
export function receiveFromStrongholds(load: (payload: unknown) => void): (() => void) | null {
  const params = new URLSearchParams(window.location.search)
  if (params.get('import') !== 'strongholds' || !window.opener) return null
  const opener = window.opener as Window
  let done = false
  const onMessage = (event: MessageEvent) => {
    if (done || event.source !== opener || !SW_ORIGINS.includes(event.origin)) return
    const msg = event.data
    if (!msg || typeof msg !== 'object' || msg.type !== 'SB_IMPORT') return
    done = true
    // Drop ?import= so a reload doesn't wait for another import.
    params.delete('import')
    const rest = params.toString()
    window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash)
    try {
      load(msg.payload)
      opener.postMessage({ type: 'SB_IMPORT_ACK', ok: true }, event.origin)
    } catch (e) {
      opener.postMessage({ type: 'SB_IMPORT_ACK', ok: false, error: e instanceof Error ? e.message : String(e) }, event.origin)
    }
  }
  window.addEventListener('message', onMessage)
  // postMessage drops a message whose target origin doesn't match, so try both spellings of the site.
  for (const origin of SW_ORIGINS) opener.postMessage({ type: 'SB_IMPORT_READY' }, origin)
  return () => window.removeEventListener('message', onMessage)
}
