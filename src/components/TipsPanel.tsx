import type { Monster } from '../types'
import { renderTemplate } from '../lib/template'

// Examples use a spread of abilities and dice; the result column is computed from the current monster.
const SHORTCUTS: [string, string][] = [
  ['[MON]', "the monster's name (set a short name in the left panel)"],
  ['[CHA]', 'ability modifier (any of STR, DEX, CON, INT, WIS, CHA)'],
  ['[2D10]', 'average and dice'],
  ['[DEX ATK]', 'attack bonus: modifier + proficiency'],
  ['[WIS EXP]', 'bonus with expertise: modifier + 2 × proficiency'],
  ['[STR 2D6]', 'damage with that ability'],
  ['[CON SAVE]', 'save DC: 8 + proficiency + modifier'],
  ['[4D12 + 3]', 'add or subtract a number from any of them'],
  ['[INT SAVE - 1]', ''],
]

export function TipsPanel({ monster }: { monster: Monster }) {
  return (
    <div className="tips">
      <p className="tips-edit">
        Click any text to edit it. <kbd>Enter</kbd> saves, <kbd>Esc</kbd> cancels. In descriptions <kbd>Enter</kbd> adds a line
        break and <kbd>Ctrl</kbd>+<kbd>Enter</kbd> saves. Write <code>*italic*</code> for <em>italic</em> and <code>**bold**</code> for{' '}
        <strong>bold</strong>.
      </p>
      <div className="tips-title">Text shortcuts <span>computed live from the stats, e.g. for this monster:</span></div>
      <table className="tips-table">
        <tbody>
          {SHORTCUTS.map(([k, v]) => (
            <tr key={k}>
              <td><code>{k}</code></td>
              <td className="tips-result">{renderTemplate(k, monster)}</td>
              <td className="tips-desc">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
