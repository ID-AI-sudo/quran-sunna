import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Tour } from '../../components/Tour'
import { TabBar } from '../../components/ui'
import { useTajweedData } from '../../hooks/useTajweedData'
import { haptic } from '../../lib/telegram'
import { ACADEMY } from '../../lib/features'
import { lettersToReview, useTajweed } from '../../store/tajweed'
import { t } from '../../i18n'
import { ModuleCard } from './ModuleCard'
import { PropisiSheet } from './PropisiSheet'
import { TajweedSettingsButton } from './TajweedSettings'
import { TeacherLine } from './Teacher'

// Курс таджвида: ступени (0 — чтение с нуля … 3 — академическая), прогресс, «продолжить» внутри ступени,
// модули ступени — свёрнуты, раскрываются нажатием (модуль без уроков — «скоро»)
export default function Course() {
  const nav = useNavigate()
  const [propisi, setPropisi] = useState(false)
  const { data, error } = useTajweedData()
  const done = useTajweed((s) => s.done)
  const lt = useTajweed((s) => s.lt)
  const review = lettersToReview(lt)
  const levels = data?.course.levels ?? []
  const lvPicked = useTajweed((s) => s.lv)
  const setLv = useTajweed((s) => s.setLv)
  // по умолчанию — ступень основ (ступень 0 — для тех, кто ещё не читает)
  const lv = levels.find((x) => x.id === lvPicked) ?? levels.find((x) => x.n === 1) ?? levels[0]
  const byBook = lv?.n === 1 || lv?.n === 2 // ступени, объяснённые по книге «Уроки таджвида»
  const mods = data ? data.course.modules.filter((m) => m.lv === lv?.id) : []
  const lessons = mods.flatMap((m) => m.lessons)
  const k = lessons.filter((l) => done[l.id] !== undefined).length
  const next = lessons.find((l) => done[l.id] === undefined) ?? lessons[0]
  const go = (id: string) => { haptic.tap(); nav(`/tajweed/${id}`) }
  const opened = useTajweed((s) => s.openMods)
  const setOpenMods = useTajweed((s) => s.setOpenMods)
  const ready = mods.filter((m) => m.lessons.length)
  const toggle = (id: string) => { haptic.tick(); setOpenMods(opened.includes(id) ? opened.filter((x) => x !== id) : [...opened, id]) }
  const allOpen = ready.length > 0 && ready.every((m) => opened.includes(m.id))

  return (
    <div className="screen tj">
      <div className="sticky-title tj-title">
        <button className="icon-btn" onClick={() => { haptic.tap(); nav(ACADEMY ? '/academy' : '/') }} aria-label={t('Назад')}><Icon id="back" /></button>
        <h1 style={{ flex: 1 }}>{t('Таджвид')}</h1><TajweedSettingsButton /></div>
      {error && <div className="empty">{t('Не удалось загрузить курс. Проверьте интернет.')}</div>}
      {!data && !error && <div className="loading">{t('Загрузка…')}</div>}
      {data && (
        <>
          <div className="tj-levels" role="tablist">
            {levels.map((x) => (
              <button key={x.id} role="tab" aria-selected={x.id === lv?.id} className={'tj-lv' + (x.id === lv?.id ? ' on' : '')} onClick={() => { haptic.tick(); setLv(x.id) }}>
                <span>{t('Ступень {n}', { n: x.n })}</span><b>{x.title}</b>
              </button>
            ))}
          </div>
          {lv && <div className="tj-lv-about">{lv.about}{byBook && <span className="tj-lv-src">{t('Курс основан на книге')} <Icon id="down" /></span>}</div>}
          {byBook && <TeacherLine />}
          <div className="tj-hero">
            <div className="nm-ring">
              <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" className="bg" /><circle cx="32" cy="32" r="27" className="fg" strokeDasharray={169.6} strokeDashoffset={169.6 * (1 - (lessons.length ? k / lessons.length : 0))} transform="rotate(-90 32 32)" /></svg>
              <span>{k}</span>
            </div>
            <div className="t">
              <b>{k ? t('Пройдено уроков: {k} из {n}', { k, n: lessons.length }) : lv?.title}</b>
              <span>{lv?.sub}</span>
            </div>
            {next && lessons.length > 0 && <button className="bigbtn" onClick={() => go(next.id)}><Icon id="play" />{k ? t('Продолжить: {title}', { title: next.title }) : t('Начать: {title}', { title: next.title })}</button>}
          </div>

          {lv?.n === 0 && Object.keys(lt).length > 0 && (
            <button className="tj-review" onClick={() => { haptic.tap(); nav('/tajweed/review') }}>
              <Icon id="repeat" />
              <span><b>{t('Повторение букв')}</b><small>{review.due ? t('Пора повторить: {n}', { n: review.due }) : t('Все буквы повторены — можно закрепить трудные')}</small></span>
              <Icon id="right" />
            </button>
          )}
          {lv?.n === 0 && (
            <button className="tj-review" onClick={() => { haptic.tap(); setPropisi(true) }}>
              <Icon id="pen" />
              <span><b>{t('Прописи для печати')}</b><small>{t('Скачать листы всех букв (PDF)')}</small></span>
              <Icon id="right" />
            </button>
          )}
          {propisi && <PropisiSheet onClose={() => setPropisi(false)} />}
          <div className="tj-mods-bar">
            <span>{t('Модули')}</span>
            <button onClick={() => { haptic.tick(); setOpenMods(allOpen ? [] : ready.map((m) => m.id)) }}>{allOpen ? t('Свернуть все') : t('Развернуть все')}</button>
          </div>
          {mods.map((m) => (
            <ModuleCard key={m.id} m={m} open={opened.includes(m.id)} done={done} onToggle={() => toggle(m.id)} onLesson={go} />
          ))}
          <div className="tj-note">{t('Правила — по «Тухфат аль-атфаль» и «аль-Джазарийя». Разметка правил в тексте — Quran.com. Раздел в разработке.')}</div>
        </>
      )}
      <Tour id="tajweed" ready={!!data} steps={[
        { el: '.tj-levels', title: t('Ступени курса'), text: t('Ступень 0 — для тех, кто ещё не читает по-арабски: здесь проходят буквы, огласовки и первые слова. Дальше — правила таджвида.') },
        { title: t('Прописи'), text: t('На ступени 0 буквы учатся и писать: пальцем прямо в уроке. А листы для печати скачиваются там же в PDF — чтобы писать ручкой.') },
      ]} />
      <TabBar />
    </div>
  )
}
