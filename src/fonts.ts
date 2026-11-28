// Self-hosted fonts (same-origin) so PNG export embeds them reliably.
import '@fontsource/libre-baskerville/latin-400.css'
import '@fontsource/libre-baskerville/latin-400-italic.css'
import '@fontsource/libre-baskerville/latin-700.css'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/eb-garamond/latin-400.css'
import '@fontsource/eb-garamond/latin-400-italic.css'
import '@fontsource/eb-garamond/latin-700.css'
import '@fontsource/eb-garamond/latin-700-italic.css'
import '@fontsource/im-fell-english/latin-400.css'
import '@fontsource/im-fell-english/latin-400-italic.css'
import '@fontsource/source-sans-3/latin-400.css'
import '@fontsource/source-sans-3/latin-400-italic.css'
import '@fontsource/source-sans-3/latin-700.css'
import '@fontsource/source-sans-3/latin-700-italic.css'
import '@fontsource/merriweather/latin-400.css'
import '@fontsource/merriweather/latin-400-italic.css'
import '@fontsource/merriweather/latin-700.css'
import '@fontsource/alegreya/latin-400.css'
import '@fontsource/alegreya/latin-400-italic.css'
import '@fontsource/alegreya/latin-700.css'
import '@fontsource/alegreya/latin-700-italic.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-400-italic.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/latin-700-italic.css'

export const HEADING_FONTS = [
  { id: 'libre', label: 'Libre Baskerville', css: "'Libre Baskerville', Georgia, serif" },
  { id: 'cinzel', label: 'Cinzel', css: "'Cinzel', Georgia, serif" },
  { id: 'garamond', label: 'EB Garamond', css: "'EB Garamond', Georgia, serif" },
  { id: 'fell', label: 'IM Fell English', css: "'IM Fell English', Georgia, serif" },
  { id: 'merri', label: 'Merriweather', css: "'Merriweather', Georgia, serif" },
  { id: 'alegreya', label: 'Alegreya', css: "'Alegreya', Georgia, serif" },
]

export const BODY_FONTS = [
  { id: 'sourcesans', label: 'Source Sans 3', css: "'Source Sans 3', 'Segoe UI', sans-serif" },
  { id: 'alegreyasans', label: 'Alegreya Sans', css: "'Alegreya Sans', 'Segoe UI', sans-serif" },
  { id: 'garamond', label: 'EB Garamond', css: "'EB Garamond', Georgia, serif" },
  { id: 'alegreya', label: 'Alegreya', css: "'Alegreya', Georgia, serif" },
  { id: 'libre', label: 'Libre Baskerville', css: "'Libre Baskerville', Georgia, serif" },
  { id: 'merri', label: 'Merriweather', css: "'Merriweather', Georgia, serif" },
]

export const fontCss = (list: { id: string; css: string }[], id: string) =>
  (list.find((f) => f.id === id) ?? list[0]).css
