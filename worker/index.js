// Cloudflare Worker: serves the static site and stores feedback sent from the in-app form.
// Feedback lands in the FEEDBACK KV namespace (dashboard: Storage & databases > KV), one entry per message.

const MAX_MESSAGE = 3000
const MAX_CONTACT = 200

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function saveFeedback(request, env) {
  let data
  try {
    data = await request.json()
  } catch {
    return json({ ok: false, error: 'bad request' }, 400)
  }
  // Bots fill the hidden "website" field; pretend success and drop it.
  if (data.website) return json({ ok: true })
  const message = String(data.message ?? '').trim().slice(0, MAX_MESSAGE)
  const contact = String(data.contact ?? '').trim().slice(0, MAX_CONTACT)
  const kind = ['bug', 'idea', 'other'].includes(data.kind) ? data.kind : 'other'
  if (message.length < 3) return json({ ok: false, error: 'empty message' }, 400)

  const at = new Date().toISOString()
  const key = `${at}-${crypto.randomUUID().slice(0, 8)}`
  const entry = {
    at,
    kind,
    message,
    contact,
    page: String(data.page ?? '').slice(0, 200),
    userAgent: (request.headers.get('user-agent') ?? '').slice(0, 300),
    country: request.cf?.country ?? '',
  }
  await env.FEEDBACK.put(key, JSON.stringify(entry, null, 2), {
    metadata: { kind, preview: message.slice(0, 120) },
  })
  return json({ ok: true })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/feedback') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405)
      return saveFeedback(request, env)
    }
    return env.ASSETS.fetch(request)
  },
}
