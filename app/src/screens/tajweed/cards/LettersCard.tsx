import { tjRule } from '../../../lib/tajweed'
import type { TjCard } from '../../../types/tajweed'
import { Inline } from '../TjText'
import { t } from '../../../i18n'

/** Группы букв: какое правило перед какой буквой */
export function LettersCard({ card }: { card: Extract<TjCard, { t: 'letters' }> }) {
  return (
    <div className="tj-card">
      {card.title && <h2><span><Inline text={card.title} /></span></h2>}
      <div className="tj-groups">
        {card.groups.map((g) => {
          const info = tjRule(g.r)
          return (
            <div key={g.r} className="tj-group" style={{ ['--c' as string]: `var(${info.color})` }}>
              <div className="h"><b>{t(info.name)}</b><span dir="rtl">{info.ar}</span></div>
              <div className="ls" dir="rtl">{g.letters.split(' ').map((l) => <span key={l}>{l}</span>)}</div>
              {g.note && <div className="n"><Inline text={g.note} /></div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
