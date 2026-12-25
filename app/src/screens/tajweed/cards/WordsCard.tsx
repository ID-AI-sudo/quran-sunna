import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { useAsync } from '../../../hooks/useTajweedData'
import { haptic } from '../../../lib/telegram'
import { playWord, stopWord, wordsText } from '../../../lib/tajweedWords'
import type { TjCard } from '../../../types/tajweed'
import { InlineB, TjArabic, Inline, Tl } from '../TjText'
import { t } from '../../../i18n'

/** Слова из мусхафа крупно: нажмите — чтец произнесёт слово; под словом — как читается и перевод */
export function WordsCard({ card }: { card: Extract<TjCard, { t: 'words' }> }) {
  const texts = useAsync(() => wordsText(card.items.map((x) => x.ref)), [card])
  const [on, setOn] = useState<string | null>(null)
  useEffect(() => () => stopWord(), [])
  const play = (ref: string) => {
    haptic.tap()
    if (on === ref) { stopWord(); setOn(null); return }
    setOn(ref)
    playWord(ref, () => setOn((x) => (x === ref ? null : x)))
  }
  return (
    <div className="tj-card">
      {card.title && <h2><span><Inline text={card.title} /></span></h2>}
      {card.note && <div className="tj-body"><p><InlineB text={card.note} /></p></div>}
      {!texts ? <div className="loading small">{t('Загрузка…')}</div> : (
        <div className="tj-words" dir={card.rtl ? 'rtl' : undefined}>
          {card.items.map((x, i) => (
            <button key={x.ref + i} className={'tj-word' + (on === x.ref ? ' on' : '')} onClick={() => play(x.ref)}>
              <span className="ar" dir="rtl"><TjArabic text={texts[i]} plain /></span>
              {x.tr && <span className="tr" dir="ltr"><Tl text={x.tr} /></span>}
              {x.ru && <span className="ru" dir="ltr"><Tl text={x.ru} /></span>}
              <span className="pl"><Icon id={on === x.ref ? 'pause' : 'play'} /></span>
            </button>
          ))}
        </div>
      )}
      <div className="tj-src">{t('Нажмите на слово — чтец произнесёт его.')}</div>
    </div>
  )
}
