import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic } from '../../../lib/telegram'
import type { TjBook, TjCard } from '../../../types/tajweed'
import { Rich, TjArabic } from '../TjText'
import { MATN_VOICES, baytRange, loadJzSharh, loadMatnAudio, type JzSharh, type MatnVoice } from '../../../lib/tajweedCourse'
import { playWord, stopWord } from '../../../lib/tajweedWords'
import { t } from '../../../i18n'

/**
 * Бейт классического матна: что это за книга (раскрывается), бейты крупно шрифтом мусхафа с цветами правил,
 * ключевые слова с переводом, смысловой перевод, откуда взято.
 */
export function MatnCard({ card, book, akey }: { card: Extract<TjCard, { t: 'matn' }>; book?: TjBook; akey?: string }) {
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
          <p>{t('Матн (مَتْنٌ — «основа») — главный текст науки: в нём коротко и точно собраны её правила. По нему учат: ученик читает учителю строку за строкой, а учитель разбирает каждое слово и правило. Такой разбор называется шарх (شَرْحٌ). В нашем курсе шарх — это карточки урока до и после стихов.')}</p>
          <p>{t('Матны по таджвиду написаны стихами, чтобы их было легче выучить наизусть. Каждый бейт (строка стиха) состоит из двух половин — здесь они пронумерованы: 1, 2, 3, 4…')}</p>
          {book && <p>{book.about}</p>}
        </div>
      )}
      {akey && <MatnListen akey={akey} />}
      <p className="tj-matn-hint">{t('Учить наизусть не обязательно — достаточно понять смысл. Кто выучит, будет помнить правило точно.')}</p>
      <div className={'tj-matn' + (wbw ? ' wbw' : '')} dir="rtl">
        {lines.map((halves, i) => (
          <div key={i} className="bayt">
            {halves.map((h, j) => (
              <div key={j} className={'hl' + (wbw ? ' half' : '')}>
                <span className="ln">{(i * 2 + j + 1).toLocaleString('ru')}</span>
                {wbw
                  ? h.map((x, k) => <span key={k} className="wd"><span className="a"><TjArabic text={x.ar} plain /></span><span className="r" dir="ltr">{x.ru}</span></span>)
                  : <span className="tx"><TjArabic text={h.map((x) => x.ar).join(' ')} plain /></span>}
              </div>
            ))}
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
      {card.book === 'jazariyya' && <JzSharhBox src={card.src} />}
      <div className="tj-src">{card.src}</div>
    </div>
  )
}

/** «Разбор для начинающих»: простое объяснение тех же бейтов по книге Умнии Али — открыт сразу, кнопкой можно свернуть */
function JzSharhBox({ src }: { src: string }) {
  const [open, setOpen] = useState(true)
  const [data, setData] = useState<JzSharh | null>(null)
  const r = baytRange(src)
  useEffect(() => { if (open && !data) loadJzSharh().then(setData).catch(() => {}) }, [open, data])
  if (!r) return null
  const items = data?.items.filter((x) => x.b[0] <= r[1] && x.b[1] >= r[0]) ?? []
  const lbl = (b: [number, number]) => (b[0] === b[1] ? `${t('Бейт')} ${b[0]}` : `${t('Бейты')} ${b[0]}–${b[1]}`)
  return (
    <>
      <button className={'tj-wbw-btn tj-sharh-btn' + (open ? ' on' : '')} onClick={() => { haptic.tick(); setOpen(!open) }}>
        <Icon id="book" />{t('Разбор для начинающих')}<Icon id={open ? 'up' : 'down'} />
      </button>
      {open && (
        <div className="tj-sharh">
          {!data && <p className="tj-sharh-wait">{t('Загрузка…')}</p>}
          {items.map((x) => (
            <div key={x.b[0]} className="tj-sharh-it">
              <div className="b">{lbl(x.b)}</div>
              <div className="tj-body"><Rich text={x.t} /></div>
              {x.fa && <div className="tj-sharh-fa"><b>{t('Польза.')}</b> <Rich text={x.fa} /></div>}
            </div>
          ))}
          {data && <p className="tj-sharh-cr">{data.credit}</p>}
        </div>
      )}
    </>
  )
}

const VOICE_KEY = 'tj-matn-voice'
/** «Слушать бейты»: чтение матна, если для карточки есть отрывок; два чтеца — выбор запоминается */
function MatnListen({ akey }: { akey: string }) {
  const [voices, setVoices] = useState<MatnVoice[]>([])
  const [voice, setVoice] = useState<MatnVoice>(() => (localStorage.getItem(VOICE_KEY) as MatnVoice) || 'swaid')
  const [on, setOn] = useState(false)
  useEffect(() => { loadMatnAudio().then((x) => setVoices(MATN_VOICES.map((v) => v.id).filter((v) => x[v]?.[akey]))).catch(() => {}) }, [akey])
  useEffect(() => () => { stopWord() }, [])
  if (!voices.length) return null
  const cur = voices.includes(voice) ? voice : voices[0]
  const play = (v: MatnVoice) => {
    setOn(true)
    playWord(`tajweed/matn-audio/${v}/${akey}.mp3`, () => setOn(false))
  }
  return (
    <div className="tj-listen-row">
      <button className={'tj-wbw-btn tj-listen' + (on ? ' on' : '')} onClick={() => { haptic.tap(); if (on) stopWord(); else play(cur) }}>
        <Icon id={on ? 'pause' : 'play'} />{on ? t('Остановить') : t('Слушать бейты')}
      </button>
      {voices.length > 1 && (
        <div className="tj-voices">
          {MATN_VOICES.filter((v) => voices.includes(v.id)).map((v) => (
            <button key={v.id} className={v.id === cur ? 'on' : ''} onClick={() => {
              haptic.tick()
              localStorage.setItem(VOICE_KEY, v.id)
              setVoice(v.id)
              if (on) { stopWord(); play(v.id) }
            }}>{t(v.name)}</button>
          ))}
        </div>
      )}
    </div>
  )
}
