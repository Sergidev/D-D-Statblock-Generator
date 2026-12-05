import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n'

type Kind = 'bug' | 'idea' | 'other'
const KINDS: Kind[] = ['bug', 'idea', 'other']

/** In-app feedback form: posts to /api/feedback (stored by the Cloudflare Worker), no account needed. */
export function FeedbackDialog({ onClose }: { onClose: () => void }) {
  const t = useT()
  const [kind, setKind] = useState<Kind>('idea')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [website, setWebsite] = useState('') // honeypot, hidden from people
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    box.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const send = async () => {
    if (message.trim().length < 3 || state === 'sending') return
    setState('sending')
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, message, contact, website, page: location.pathname }),
      })
      setState(res.ok ? 'sent' : 'error')
    } catch {
      setState('error')
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="fb-title">
        <div className="modal-head">
          <h2 id="fb-title">{t.fbTitle}</h2>
          <button className="modal-x" onClick={onClose} aria-label={t.close}>✕</button>
        </div>
        {state === 'sent' ? (
          <div className="fb-sent">
            <p>{t.fbThanks} 🎲</p>
            <button className="btn primary" onClick={onClose}>{t.close}</button>
          </div>
        ) : (
          <>
            <div className="seg fb-kinds">
              {KINDS.map((k) => (
                <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t[`fb_${k}`]}</button>
              ))}
            </div>
            <textarea
              ref={box}
              value={message}
              maxLength={3000}
              rows={6}
              placeholder={kind === 'bug' ? t.fbBugPh : t.fbIdeaPh}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && send()}
            />
            <input
              value={contact}
              maxLength={200}
              placeholder={t.fbContactPh}
              onChange={(e) => setContact(e.target.value)}
            />
            <input className="fb-hp" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} aria-hidden />
            {state === 'error' && <p className="fb-error">{t.fbError}</p>}
            <div className="modal-foot">
              <button className="btn" onClick={onClose}>{t.cancel}</button>
              <button className="btn primary" onClick={send} disabled={message.trim().length < 3 || state === 'sending'}>
                {state === 'sending' ? t.sending : t.send}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
