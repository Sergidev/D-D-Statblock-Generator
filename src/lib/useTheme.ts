import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'dndsb:theme'

function initial(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* storage blocked */ }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Light/dark UI theme: follows the browser until the user picks one in the toolbar. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initial)
  const [chosen, setChosen] = useState(() => {
    try { return !!localStorage.getItem(KEY) } catch { return false }
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Keep following the system setting until the user has chosen.
  useEffect(() => {
    if (chosen || typeof matchMedia === 'undefined') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = () => setTheme(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [chosen])

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    setChosen(true)
    try { localStorage.setItem(KEY, next) } catch { /* storage blocked */ }
  }
  /** The user's explicit choice, or null when following the browser. */
  const choice: Theme | null = chosen ? theme : null
  /** Set an explicit theme, or null to go back to following the browser. */
  const restore = (next: Theme | null) => {
    try {
      if (next) localStorage.setItem(KEY, next)
      else localStorage.removeItem(KEY)
    } catch { /* storage blocked */ }
    setChosen(!!next)
    setTheme(next ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  }
  return { theme, toggle, choice, restore }
}
