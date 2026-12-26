import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic, openUrl, TEACHER_URL } from '../../../lib/telegram'
import { playWord, stopWord } from '../../../lib/tajweedWords'
import type { TjCard } from '../../../types/tajweed'
import { DATA_BASE } from '../../../lib/data'
import { Rich, TjArabic, isBare, yaCls } from '../TjText'
import { CardTitle } from '../CardTitle'
import { ReadTiles } from './ReadTiles'
import { Glyph, isLetter } from '../Glyph'
import { t } from '../../../i18n'

/** Цвета таджвида — только в аятах: в хадисах и стихах их нет. Аят узнаём по знакам мусхафа (ٱ, малые буквы,
 *  знаки остановки) или по тому, что в тексте карточки нет речи о хадисе */
const isQuran = (card: { ar?: string; body: string }) => /[ٱٰۖ-ۭ]/.test(card.ar ?? '') || !/ﷺ|хадис|Бухари|Муслим|Тирмизи|Абу Дауд|матн|стих|бейт/i.test(card.body)

/** Объяснение правила: заголовок, крупная арабская строка (длинная — аят, хадис — мельче; арабских запятых нет в шрифте мусхафа),
 *  картинки (схемы, можно несколько; из папки book-img — временная, из книги), абзацы */
export function TextCard({ card }: { card: Extract<TjCard, { t: 'text' }> }) {
  const imgs = card.img ? ([] as string[]).concat(card.img) : []
  const temp = imgs.some(i => i.includes('book-img/'))
  const [on, setOn] = useState(false)
  useEffect(() => () => stopWord(), [])
  /** название буквы голосом */
  const say = () => {
    haptic.tap()
    if (on) { stopWord(); setOn(false); return }
    setOn(true)
    playWord(card.snd!, () => setOn(false))
  }
  return (
    <div className="tj-card">
      {card.title && <CardTitle text={card.title} />}
      {card.ar && isLetter(card.ar) && (card.snd
        ? <button className={'tj-big letter tap' + (on ? ' on' : '')} dir="rtl" onClick={say} aria-label={t('Послушать')}><Glyph ch={card.ar.trim()} /><span className="pl"><Icon id={on ? 'pause' : 'play'} /></span></button>
        : <div className="tj-big letter" dir="rtl"><Glyph ch={card.ar.trim()} /></div>)}
      {card.ar && !isLetter(card.ar) && <div className={'tj-big' + (card.ar.length > 60 ? ' long' : '') + (isBare(card.ar) ? ' bare' + yaCls(card.ar) : '')} dir="rtl"><TjArabic text={card.ar.replace(/،/g, '')} plain={!isQuran(card)} /></div>}
      {imgs.length > 0 && (
        <figure className="tj-img">
          <div className={'pics' + (imgs.length > 1 ? ' many' : '')}>
            {imgs.map(i => <img key={i} src={DATA_BASE + i} alt={card.imgNote ?? card.title ?? ''} loading="lazy" />)}
          </div>
          {(card.imgNote || temp) && <figcaption>{card.imgNote}{temp && <span className="tmp">{t('Временная схема из книги «Уроки таджвида»')}</span>}</figcaption>}
        </figure>
      )}
      <div className="tj-body"><Rich text={card.body} /></div>
      {card.read?.map((b) => <ReadTiles key={(card.title ?? '') + b.title} block={b} />)}
      {card.aside && (
        <div className="tj-aside">
          <Icon id="info" />
          <div>
            <p>{card.aside.text}</p>
            {card.aside.links?.map((l) => (
              <button key={l.url} onClick={() => { haptic.tap(); openUrl(l.url === 'teacher' ? TEACHER_URL : l.url) }}>{l.label}<Icon id="right" /></button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
