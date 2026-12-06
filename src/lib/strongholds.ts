/**
 * "Open in Strongholds & Wyverns": opens the bestiary in a new tab and hands it the creature
 * by postMessage. Handshake (defined by Strongholds & Wyverns): the new tab sends
 * SW_BESTIARY_READY, we answer SW_BESTIARY_IMPORT { payload }, it replies SW_BESTIARY_ACK { ok, error? }.
 */
export const SW_ORIGIN = 'https://www.strongholdsandwyverns.com'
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
