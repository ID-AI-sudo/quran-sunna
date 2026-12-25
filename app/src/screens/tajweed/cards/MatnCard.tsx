import { useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic } from '../../../lib/telegram'
import type { TjBook, TjCard } from '../../../types/tajweed'
import { TjArabic } from '../TjText'
import { t } from '../../../i18n'

/**
 * Бейт классического матна: что это за книга (раскрывается), бейты крупно шрифтом мусхафа с цветами правил,
 * ключевые слова с переводом, смысловой перевод, откуда взято.
 */
export function MatnCard({ card, book }: { card: Extract<TjCard, { t: 'matn' }>; book?: TjBook }) {
  const [open, setOpen] = useState(false)
  const [wbw, setWbw] = useState(false)
  // половины бейтов по словам; перевод слова берётся из общего списка wbw по порядку
  let n = 0
  const lines = card.ar.split('\n').map((line) => line.split(' ... ').map((half) => {
    const words = half.split(/\s+/).filter(Boolean)
    const out = words.map((ar, i) => ({ ar, ru: card.wbw?.[n + i] ?? '' }))
    n += words.length
    return out
  }))
  return (
    <div className="tj-card">
      <h2>{t('Правило в стихах')}</h2>
      <button className="tj-about" onClick={() => { haptic.tap(); setOpen(!open) }}>
        <span className="t"><b>{book ? `«${book.title}»` : card.src}</b><span>{book ? book.author : ''}</span></span>
        <span className="q">{open ? t('Скрыть') : t('Что это?')}</span>
        <Icon id={open ? 'up' : 'down'} />
      </button>
      {open && (
        <div className="tj-body tj-about-text">
          <p>{t('Матн — короткий учебник в стихах. Правила таджвида веками заучивали наизусть именно так: стих легко запомнить, и в нём ничего не потеряется. Каждая строка (бейт) состоит из двух половин.')}</p>
          {book && <p>{book.about}</p>}
          <p>{t('Выучив «Тухфу» целиком, вы знаете на память основные правила таджвида — так их знают учителя.')}</p>
        </div>
      )}
      <div className={'tj-matn' + (wbw ? ' wbw' : '')} dir="rtl">
        {lines.map((halves, i) => (
          <div key={i} className="bayt">
            {halves.map((h, j) => (wbw
              ? <span key={j} className="half">{h.map((x, k) => <span key={k} className="wd"><span className="a"><TjArabic text={x.ar} plain /></span><span className="r" dir="ltr">{x.ru}</span></span>)}</span>
              : <span key={j}><TjArabic text={h.map((x) => x.ar).join(' ')} plain /></span>))}
          </div>
        ))}
      </div>
      {card.wbw && (
        <button className={'tj-wbw-btn' + (wbw ? ' on' : '')} onClick={() => { haptic.tick(); setWbw(!wbw) }}>
          <Icon id="words" />{wbw ? t('Скрыть перевод слов') : t('Перевод по словам')}
        </button>
      )}
      {card.words && !wbw && (
        <div className="tj-gloss">
          {card.words.map(([ar, ru]) => <span key={ar}><b dir="rtl">{ar}</b>{ru}</span>)}
        </div>
      )}
      <div className="tj-body"><p><b>{t('Смысл:')}</b> {card.ru}</p></div>
      <div className="tj-src">{card.src}</div>
    </div>
  )
}
