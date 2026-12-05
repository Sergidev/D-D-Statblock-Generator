import type { Monster } from '../types'
import { renderTemplate } from '../lib/template'
import { useT, type Dict } from '../i18n'

// Examples use a spread of abilities and dice; the result column is computed from the current monster.
const SHORTCUTS: [string, keyof Dict | ''][] = [
  ['[MON]', 'sc_mon'],
  ['[CHA]', 'sc_abil'],
  ['[2D10]', 'sc_dice'],
  ['[DEX ATK]', 'sc_atk'],
  ['[WIS EXP]', 'sc_exp'],
  ['[STR 2D6]', 'sc_dmg'],
  ['[CON SAVE]', 'sc_save'],
  ['[4D12 + 3]', 'sc_plus'],
  ['[INT SAVE - 1]', ''],
]

export function TipsPanel({ monster }: { monster: Monster }) {
  const t = useT()
  return (
    <div className="tips">
      <p className="tips-edit">
        {t.tip1} <kbd>Enter</kbd> {t.tip2} <kbd>Esc</kbd> {t.tip3} <kbd>Enter</kbd> {t.tip4} <kbd>Ctrl</kbd>+<kbd>Enter</kbd>{' '}
        {t.tip5} <code>*{t.tipItalic}*</code> {t.tipFor} <em>{t.tipItalic}</em> {t.tipAnd} <code>**{t.tipBold}**</code> {t.tipFor}{' '}
        <strong>{t.tipBold}</strong>.
      </p>
      <div className="tips-title">{t.tipShortcuts} <span>{t.tipShortcutsSub}</span></div>
      <table className="tips-table">
        <tbody>
          {SHORTCUTS.map(([k, v]) => (
            <tr key={k}>
              <td><code>{k}</code></td>
              <td className="tips-result">{renderTemplate(k, monster)}</td>
              <td className="tips-desc">{v ? t[v] : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
