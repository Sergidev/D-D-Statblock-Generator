import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RichText } from '../lib/richText'
import { useTemplate } from '../lib/template'

interface Props {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  multiline?: boolean
  rich?: boolean
  className?: string
  /** Custom rendering when not editing */
  display?: ReactNode
  editing?: boolean
  onEditingChange?: (v: boolean) => void
  autoEdit?: boolean
}

/**
 * Click-to-edit text. When idle it renders formatted text (italics, bold);
 * when focused it becomes a plain-text contentEditable showing the raw value.
 */
export function Editable({ value, onChange, placeholder = '…', multiline, rich, className = '', display, autoEdit }: Props) {
  const [editing, setEditing] = useState(!!autoEdit)
  const tpl = useTemplate()
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!editing || !ref.current) return
    const el = ref.current
    el.innerText = value
    el.focus()
    const range = document.createRange()
    range.selectNodeContents(el)
    if (!autoEdit) range.collapse(false)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing])

  const commit = () => {
    const el = ref.current
    if (el) {
      let v = el.innerText.replace(/ /g, ' ')
      v = multiline ? v.replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '') : v.replace(/\s*\n\s*/g, ' ').trim()
      if (v !== value) onChange(v)
    }
    setEditing(false)
  }

  if (editing) {
    return (
      <span
        key="editing"
        ref={ref}
        className={`sf-edit sf-editing ${className}`}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck
        onBlur={commit}
        onKeyDown={(ev) => {
          if (ev.key === 'Escape') {
            if (ref.current) ref.current.innerText = value
            ref.current?.blur()
          } else if (ev.key === 'Enter' && (!multiline || ev.ctrlKey || ev.metaKey)) {
            ev.preventDefault()
            ref.current?.blur()
          }
        }}
      />
    )
  }

  const empty = !value.trim()
  return (
    <span
      key="idle"
      className={`sf-edit ${empty ? 'sf-empty no-export' : ''} ${className}`}
      tabIndex={0}
      role="textbox"
      onClick={() => setEditing(true)}
      onFocus={() => setEditing(true)}
    >
      {empty ? placeholder : display ?? (rich ? <RichText text={tpl(value)} /> : tpl(value))}
    </span>
  )
}
