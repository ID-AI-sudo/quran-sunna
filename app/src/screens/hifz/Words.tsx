import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { loadFreq } from '../../lib/freqWords'
import { plural } from '../../lib/plural'
import { haptic } from '../../lib/telegram'
import { gradeWord, loadWordCards, loadWordsPerDay, saveWordCards, saveWordsPerDay, WORDS_PER_DAY, wordsToday, type WordCards } from '../../lib/wordCards'
import { useWordSheet } from '../../store/wordSheet'
import type { FreqData, FreqWord } from '../../types/morph'
import { HifzTabs } from './parts'
import { t } from '../../i18n'

const KIND: Record<string, string> = { V: t('глагол'), N: t('имя'), P: t('частица') }

/** Раздел «Заучивание → Слова»: самые частые слова Корана по порядку, с повторением по интервалам */
export default function WordsHifz() {
  const nav = useNavigate()
  const openWord = useWordSheet((s) => s.open)
  const [data, setData] = useState<FreqData | null | undefined>(undefined)
  const [cards, setCards] = useState<WordCards>(loadWordCards)
  const [perDay, setPerDay] = useState(loadWordsPerDay)
  const [queue, setQueue] = useState<FreqWord[] | null>(null) // идёт занятие: что осталось показать
  const [shown, setShown] = useState(false) // открыт ли ответ у текущего слова
  const [done, setDone] = useState(0)
  useEffect(() => { loadFreq().then(setData) }, [])

  const today = useMemo(() => (data ? wordsToday(data, cards, perDay) : null), [data, cards, perDay])

  if (data === undefined) return <div className="screen"><div className="loading">{t('Загрузка…')}</div></div>
  if (!data || !today) return <div className="screen"><div className="empty">{t('Не удалось загрузить список слов')}</div></div>

  const start = () => { haptic.tap(); setQueue([...today.due, ...today.fresh]); setShown(false); setDone(0) }
  const cur = queue?.[0]
  const answer = (good: boolean) => {
    if (!cur) return
    haptic.tap()
    const next = gradeWord(cards, cur[0], good ? 'good' : 'bad')
    setCards(next); saveWordCards(next)
    setQueue((q) => {
      const rest = (q ?? []).slice(1)
      return good ? rest : [...rest, cur] // не вспомнили — слово вернётся в конце этого же занятия
    })
    if (good) setDone((n) => n + 1)
    setShown(false)
  }

  // ===== занятие =====
  if (queue) {
    const finished = !cur
    return (
      <div className="screen hz">
        <div className="topbar">
          <button className="icon-btn" onClick={() => setQueue(null)} aria-label={t('Закрыть')}><Icon id="back" /></button>
          <div className="ttl"><b>{t('Слова')}</b><span>{finished ? t('Готово') : t('Осталось: {queue}', { queue: queue.length })}</span></div>
          <span style={{ width: 44 }} />
        </div>
        {finished ? (
          <section className="hz-hero">
            <span className="hz-hero-l">{t('Занятие окончено')}</span>
            <b className="hz-hero-t">{t('{done} {plural} — машаАллах!', { done, plural: plural(done, 'слово', 'слова', 'слов') })}</b>
            <p>{t('Слова вернутся на повтор в нужный день. Загляните завтра.')}</p>
            <div className="hz-hero-btns"><button className="gold" onClick={() => setQueue(null)}>{t('Готово')}</button></div>
          </section>
        ) : (
          <div className="fwl-card">
            <span className="wd-dim">{cards[cur[0]] ? t('Повторение') : t('Новое слово')}{' '}{t('· {n} · {n2} {plural} в Коране', { n: KIND[cur[2]], n2: cur[3], plural: plural(cur[3], 'раз', 'раза', 'раз') })}</span>
            <div className="ar fwl-ar" dir="rtl">{cur[0]}</div>
            {shown ? (
              <>
                <div className="fwl-tr">{cur[4] || '—'}</div>
                <button className="fwl-ex" onClick={() => { const [s, a, w] = cur[5].split(':').map(Number); openWord({ s, a, w }) }}>{t('Пример в Коране:')}{' '}<span className="ar" dir="rtl">{cur[6]}</span> · {cur[5].split(':').slice(0, 2).join(':')}
                </button>
                <div className="fwl-btns">
                  <button onClick={() => answer(false)}>{t('Не помню')}</button>
                  <button className="good" onClick={() => answer(true)}>{t('Помню')}</button>
                </div>
              </>
            ) : (
              <button className="fwl-show" onClick={() => setShown(true)}>{t('Показать значение')}</button>
            )}
          </div>
        )}
      </div>
    )
  }

  // ===== главный экран раздела =====
  const total = today.due.length + today.fresh.length
  return (
    <div className="screen hz">
      <div className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{t('Заучивание')}</b><span>{t('Слова')}</span></div>
        <span className="icon-btn ghost"><Icon id="brain" /></span>
      </div>
      <HifzTabs on="words" />
      <section className="hz-hero">
        <span className="hz-hero-l">{t('Сегодня')}</span>
        <b className="hz-hero-t">
          {total === 0
            ? t('На сегодня всё — машаАллах!')
            : [today.due.length ? t('{n} на повтор', { n: today.due.length }) : '', today.fresh.length ? `${today.fresh.length} ${plural(today.fresh.length, 'новое', 'новых', 'новых')}` : ''].filter(Boolean).join(' · ')}
        </b>
        <p>{t('Самые частые слова Корана — по порядку. Сто слов покрывают больше половины текста.')}</p>
        <div className="hz-hero-btns">
          {total > 0 && <button className="gold" onClick={start}><Icon id="brain" />{t('Начать')}</button>}
        </div>
        <div className="hz-hero-stat">
          <span><b>{today.learned}</b>{' '}{t('выучено')}</span>
          <span><b>{today.started - today.learned}</b>{' '}{t('в повторении')}</span>
          <span>{t('понимаете ≈')}{' '}<b>{today.pct}%</b>{' '}{t('слов Корана')}</span>
        </div>
      </section>
      <div className="group-t">{t('Новых слов в день')}</div>
      <div className="fw-chips">
        {WORDS_PER_DAY.map((n) => <button key={n} className={perDay === n ? 'on' : ''} onClick={() => { setPerDay(n); saveWordsPerDay(n) }}>{n}</button>)}
      </div>
      <button className="srow2" style={{ marginTop: 10 }} onClick={() => nav('/words')}>
        <div>{t('Все частые слова')}<span>{t('Список с переводом и грамматика')}</span></div><Icon id="right" className="icon" />
      </button>
    </div>
  )
}
