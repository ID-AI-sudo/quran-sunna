import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { buildPlan } from '../../lib/plan'
import { haptic } from '../../lib/telegram'
import { TAJWEED } from '../../lib/features'
import { useStore } from '../../store/settings'
import { WORD_PARSE } from '../../store/wordSheet'
import { AcademySetup } from './AcademySetup'
import './academy.css'
import { t } from '../../i18n'

interface Course { to: string; icon: string; title: string; sub: string; color: string; show?: boolean }
// Новые разделы обучения (книги, уроки) добавлять сюда
const COURSES: Course[] = [
  { to: '/tajweed', icon: 'sound', title: t('Таджвид'), sub: t('Уроки и практика'), color: '#2E8B7A', show: TAJWEED },
  { to: '/hifz/quran', icon: 'book', title: t('Коран'), sub: t('Заучивание сур и аятов'), color: '#13704B' },
  { to: '/hifz', icon: 'scroll', title: t('Хадисы'), sub: t('Заучивание по частям'), color: '#8A6D2F' },
  { to: '/hifz/words', icon: 'words', title: t('Слова Корана'), sub: t('Частые слова: карточки'), color: '#2F7FD8', show: WORD_PARSE },
  { to: '/hifz/azkar', icon: 'hands', title: t('Азкары'), sub: t('Выучить наизусть'), color: '#B4623C' },
  { to: '/names', icon: 'star', title: t('99 имён Аллаха'), sub: t('Значения и заучивание'), color: '#C9A24B' },
]

/** «Академия»: всё, чему можно учиться, в одном месте — сверху личный план, ниже разделы */
export default function Academy() {
  const nav = useNavigate()
  const st = useStore()
  const plan = st.plan ? buildPlan(st.plan) : []
  const [setup, setSetup] = useState(false)
  // первый заход без плана — сразу предлагаем составить (можно «Позже»)
  useEffect(() => { if (!st.acadSeen && !st.plan) setSetup(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const go = (to: string) => { haptic.tap(); nav(to) }
  return (
    <div className="screen academy">
      <div className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{t('Академия')}</b></div>
        <span style={{ width: 44 }} />
      </div>

      {plan.length ? (
        <>
          <div className="group-t">{t('Ваш план')}</div>
          <div className="group">
            {plan.map((p, i) => (
              <button key={i} className="sitem" onClick={() => go(p.to)}>
                <span className="si" style={{ background: i === 0 ? '#D9A441' : '#13704B' }}>{i + 1}</span>
                <span className="t">{p.title}<small className="ac-sub">{p.sub}</small></span><Icon id="right" className="icon chev" />
              </button>
            ))}
          </div>
          <button className="dl-link ac-redo" onClick={() => { haptic.tap(); setSetup(true) }}>{t('Изменить план')}</button>
        </>
      ) : (
        <div className="ac-hero">
          <b>{t('Давайте выстроим ваш план обучения')}</b>
          <span>{t('Несколько вопросов — и будет понятно, с чего начать и что учить дальше.')}</span>
          <button className="bigbtn" onClick={() => { haptic.tap(); setSetup(true) }}>{t('Составить план')}</button>
        </div>
      )}

      <div className="group-t">{t('Что изучать')}</div>
      <div className="ac-grid">
        {COURSES.filter((c) => c.show !== false).map((c) => (
          <button key={c.to} className="ac-card" onClick={() => go(c.to)}>
            <span className="ac-ic" style={{ background: c.color }}><Icon id={c.icon} /></span>
            <b>{c.title}</b>
            <small>{c.sub}</small>
          </button>
        ))}
      </div>
      {setup && <AcademySetup onClose={() => setSetup(false)} />}
    </div>
  )
}
