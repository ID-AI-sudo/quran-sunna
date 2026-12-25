import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic } from '../../../lib/telegram'
import { playWord, stopWord } from '../../../lib/tajweedWords'
import type { TjCard } from '../../../types/tajweed'
import { InlineB, isBare, TjArabic, yaCls } from '../TjText'
import { CardTitle } from '../CardTitle'
import { t } from '../../../i18n'

/** Таблица-сводка (места выхода, свойства букв): столбцы из `ar` — арабский текст */
export function TableCard({ card }: { card: Extract<TjCard, { t: 'table' }> }) {
  const ar = new Set(card.ar ?? [])
  const [on, setOn] = useState<number | null>(null)
  useEffect(() => () => stopWord(), [])
  /** как называется буква из первого столбца строки */
  const say = (i: number, ch: string) => {
    haptic.tap()
    if (on === i) { stopWord(); setOn(null); return }
    setOn(i)
    playWord(`tajweed/qaida/name-${ch.codePointAt(0)!.toString(16).padStart(4, '0')}.mp3`, () => setOn((x) => (x === i ? null : x)))
  }
  return (
    <div className="tj-card">
      {card.title && <CardTitle text={card.title} />}
      <div className="tj-table-wrap">
        <table className={'tj-table' + (card.naskh ? ' naskh' : '')}>
          <thead><tr>{card.head.map((h, i) => <th key={i}>{h}</th>)}{card.play && <th className="pl" />}</tr></thead>
          <tbody>
            {card.rows.map((r, i) => (
              <tr key={i}>{r.map((c, k) => ar.has(k) ? <td key={k} className={'ar' + (isBare(c) ? ' bare' : '') + yaCls(c)} dir="rtl">{isBare(c) ? c : <TjArabic text={c} plain />}</td> : <td key={k}><InlineB text={c} /></td>)}{card.play && <td className="pl"><button className={'tj-rowplay' + (on === i ? ' on' : '')} onClick={() => say(i, r[0].trim())} aria-label={t('Послушать')}><Icon id={on === i ? 'pause' : 'play'} /></button></td>}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {card.note && <div className="tj-src"><InlineB text={card.note} /></div>}
    </div>
  )
}
