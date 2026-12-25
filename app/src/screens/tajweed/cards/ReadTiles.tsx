import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic } from '../../../lib/telegram'
import { playWord, stopWord } from '../../../lib/tajweedWords'
import type { TjReadBlock } from '../../../types/tajweed'
import { Rich, TjArabic, Tl } from '../TjText'

/** Слоги и слова для чтения — маленькими карточками в ряд; у слов из мусхафа можно послушать чтеца */
export function ReadTiles({ block }: { block: TjReadBlock }) {
  const [on, setOn] = useState<number | null>(null)
  useEffect(() => () => stopWord(), [])
  const play = (i: number, ref: string) => {
    haptic.tap()
    if (on === i) { stopWord(); setOn(null); return }
    setOn(i)
    playWord(ref, () => setOn((x) => (x === i ? null : x)))
  }
  return (
    <div className="tj-read">
      <h3>{block.title}</h3>
      <div className="tj-tiles">
        {block.items.map((x, i) => {
          const src = x.snd ?? x.ref
          const inner = (
            <>
              <span className="ar" dir="rtl"><TjArabic text={x.ar} plain /></span>
              <span className="tr"><Tl text={x.tr} /></span>
              {x.ru && <span className="ru">{x.ru}</span>}
              {src && <span className="pl"><Icon id={on === i ? 'pause' : 'play'} /></span>}
            </>
          )
          return src
            ? <button key={i} className={'tj-word' + (on === i ? ' on' : '')} onClick={() => play(i, src)}>{inner}</button>
            : <div key={i} className="tj-word">{inner}</div>
        })}
      </div>
      {block.note && <div className="tj-body"><Rich text={block.note} /></div>}
    </div>
  )
}
