import type { FormatOptions } from './types'

export const THEMES: { id: string; label: string; values: Pick<FormatOptions, 'accent' | 'text' | 'bar' | 'background'> }[] = [
  { id: 'parchment', label: 'Classic parchment', values: { accent: '#7a1f12', text: '#2a1d14', bar: '#b5852d', background: 'parchment' } },
  { id: 'ink', label: 'Ink & bone', values: { accent: '#2c2a28', text: '#231f1c', bar: '#6b6660', background: 'parchment' } },
  { id: 'forest', label: 'Wildwood', values: { accent: '#2f5527', text: '#1f2a1b', bar: '#8a6d2f', background: 'parchment' } },
  { id: 'arcane', label: 'Arcane', values: { accent: '#3d2c80', text: '#201b33', bar: '#7a68c4', background: 'parchment' } },
  { id: 'frost', label: 'Frost', values: { accent: '#1d4e6e', text: '#16232c', bar: '#7fa9c2', background: 'plain' } },
  { id: 'night', label: 'Night', values: { accent: '#e2b25a', text: '#ece3cf', bar: '#a37a2b', background: 'dark' } },
]

export const DEFAULT_FORMAT: FormatOptions = {
  columns: 1,
  theme: 'parchment',
  ...THEMES[0].values,
  headingFont: 'libre',
  bodyFont: 'sourcesans',
  fontSize: 14,
  width: 420,
  bars: true,
  exportType: 'jpg',
  showImage: true,
  imageSize: 84,
  showProfBonus: false,
}
