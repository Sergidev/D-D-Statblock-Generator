import { Fragment, type ReactNode } from 'react'

// Phrases italicised automatically, as in classic stat blocks.
export const AUTO_ITALIC =
  /(Melee or Ranged Weapon Attack:|Melee or Ranged Spell Attack:|Melee Weapon Attack:|Ranged Weapon Attack:|Melee Spell Attack:|Ranged Spell Attack:|Melee Attack Roll:|Ranged Attack Roll:|Melee or Ranged Attack Roll:|Hit:|Miss:|Hit or Miss:|Failure:|Success:|Failure or Success:|Trigger:|Response:|Ataque con arma cuerpo a cuerpo o a distancia:|Ataque con arma cuerpo a cuerpo:|Ataque con arma a distancia:|Ataque de conjuro cuerpo a cuerpo:|Ataque de conjuro a distancia:|Impacto:|Fallo:|Éxito:|Desencadenante:|Respuesta:)/g

function autoItalic(s: string, key: string): ReactNode[] {
  const parts = s.split(AUTO_ITALIC)
  return parts.map((p, i) => (i % 2 === 1 ? <em key={`${key}-a${i}`}>{p}</em> : <Fragment key={`${key}-a${i}`}>{p}</Fragment>))
}

/** Minimal markup: **bold**, *italic*, plus auto-italic attack phrases. Newlines preserved by CSS. */
export function RichText({ text }: { text: string }) {
  const out: ReactNode[] = []
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(...autoItalic(text.slice(last, m.index), `t${k++}`))
    if (m[1] !== undefined) out.push(<strong key={`b${k++}`}>{m[1]}</strong>)
    else out.push(<em key={`i${k++}`}>{m[2]}</em>)
    last = re.lastIndex
  }
  if (last < text.length) out.push(...autoItalic(text.slice(last), `t${k++}`))
  return <>{out}</>
}
