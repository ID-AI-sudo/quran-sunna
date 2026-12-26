import { type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { haptic } from '../../lib/telegram'

/** Карточка-вариант ответа в опросниках */
export function Opt({ icon, title, sub, on, onClick }: { icon: ReactNode; title: string; sub?: string; on: boolean; onClick: () => void }) {
  return (
    <button className={'ob-opt' + (on ? ' on' : '')} onClick={() => { haptic.tap(); onClick() }}>
      <span className="ob-orb">{icon}</span>
      <span className="ob-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {on && <span className="ob-ok"><Icon id="check" /></span>}
    </button>
  )
}
