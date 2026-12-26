import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../components/Icon'
import { useQuranMeta } from '../../hooks/useQuranMeta'
import { knownCards } from '../../lib/knownSurahs'
import { buildPlan, DEFAULT_ANSWERS, perDay, type Goal, type PlanAnswers } from '../../lib/plan'
import { haptic } from '../../lib/telegram'
import { TAJWEED } from '../../lib/features'
import { useStore } from '../../store/settings'
import { WORD_PARSE } from '../../store/wordSheet'
import { KnownSurahsSheet } from '../hifz/quran/KnownSurahsSheet'
import { Opt } from '../onboarding/Opt'
import '../onboarding/onboarding.css'
import { t } from '../../i18n'

const STEPS = ['goals', 'quran', 'hadith', 'time', 'plan'] as const

/** Второй опрос — только про учёбу: что учить, что уже знаете, сколько времени. Открывается при первом заходе в «Академию». */
export function AcademySetup({ onClose }: { onClose: () => void }) {
  const st = useStore()
  const meta = useQuranMeta()
  const [a, setA] = useState<PlanAnswers>(st.plan ?? DEFAULT_ANSWERS)
  const [i, setI] = useState(0)
  const [knownOpen, setKnownOpen] = useState(false)
  // вопросы про Коран и хадисы задаём, только если их выбрали
  const steps = STEPS.filter((s) => (s !== 'quran' || a.goals.includes('quran')) && (s !== 'hadith' || a.goals.includes('hadith')))
  const step = steps[Math.min(i, steps.length - 1)]
  const plan = buildPlan(a)
  const pace = perDay(a.minutes)
  const toggle = (g: Goal) => setA((x) => ({ ...x, goals: x.goals.includes(g) ? x.goals.filter((y) => y !== g) : [...x.goals, g] }))
  const later = () => { haptic.tap(); st.set({ acadSeen: true }); onClose() }
  const finish = () => {
    haptic.success()
    st.set({ plan: a, hzPerDay: perDay(a.minutes), acadSeen: true })
    // суры, отмеченные как заученные, становятся карточками заучивания
    const known = a.quran === 'custom' ? a.known ?? [] : []
    if (known.length) void knownCards(known).then((c) => st.qhMarkKnown(known, c)).catch(() => {})
    onClose()
  }

  return createPortal(
    <div className="ob" data-step={step}>
      <div className="ob-top">
        <button className="ob-back" onClick={() => { haptic.tap(); if (i === 0) later(); else setI(i - 1) }} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ob-bar"><i style={{ width: Math.round(((i + 1) / steps.length) * 100) + '%' }} /></div>
        <button className="ob-skip sm" onClick={later}>{t('Позже')}</button>
      </div>
      <div className="ob-body">
        {step === 'goals' && (
          <>
            <h2>{t('Что хотите учить?')}</h2>
            <p className="ob-p">{t('Выстроим ваш план обучения. Можно выбрать несколько.')}</p>
            <div className="ob-opts">
              {TAJWEED && <Opt icon={<Icon id="sound" />} title={t('Таджвид')} sub={t('Правила чтения Корана')} on={a.goals.includes('tajweed')} onClick={() => toggle('tajweed')} />}
              <Opt icon={<Icon id="book" />} title={t('Коран')} sub={t('Суры и аяты')} on={a.goals.includes('quran')} onClick={() => toggle('quran')} />
              <Opt icon={<Icon id="scroll" />} title={t('Хадисы')} sub={t('40 хадисов, Рияд ас-Салихин')} on={a.goals.includes('hadith')} onClick={() => toggle('hadith')} />
              {WORD_PARSE && <Opt icon={<Icon id="font" />} title={t('Арабские слова')} sub={t('100 самых частых слов — чтобы лучше понимать Коран')} on={a.goals.includes('words')} onClick={() => toggle('words')} />}
              <Opt icon={<Icon id="star" />} title={t('99 имён Аллаха')} sub={t('Значения и заучивание')} on={a.goals.includes('names')} onClick={() => toggle('names')} />
              <Opt icon={<Icon id="hands" />} title={t('Азкары')} sub={t('Утренние и вечерние')} on={a.goals.includes('azkar')} onClick={() => toggle('azkar')} />
            </div>
          </>
        )}
        {step === 'quran' && (
          <>
            <h2>{t('Что вы уже знаете из Корана?')}</h2>
            <p className="ob-p">{t('Это поможет выбрать, с чего начать')}</p>
            <div className="ob-opts">
              <Opt icon="0" title={t('Пока ничего')} sub={t('Начнём с самого простого')} on={a.quran === 'none'} onClick={() => setA({ ...a, quran: 'none' })} />
              <Opt icon={<Icon id="check" />} title={t('Короткие суры')} sub={t('Аль-Фатиха, Аль-Ихлас…')} on={a.quran === 'short'} onClick={() => setA({ ...a, quran: 'short' })} />
              <Opt icon="30" title={t('Часть джуза 30')} sub={t('Несколько сур для намаза')} on={a.quran === 'j30'} onClick={() => setA({ ...a, quran: 'j30' })} />
              <Opt icon="+" title={t('Больше')} sub={t('Продолжу с того места')} on={a.quran === 'more'} onClick={() => setA({ ...a, quran: 'more' })} />
              <Opt icon={<Icon id="rows" />} title={t('Выберу сам')} sub={a.quran === 'custom' && a.known?.length ? t('Отмечено сур: {n}', { n: a.known.length }) : t('Отмечу суры, которые знаю наизусть')} on={a.quran === 'custom'} onClick={() => setKnownOpen(true)} />
            </div>
          </>
        )}
        {step === 'hadith' && (
          <>
            <h2>{t('А хадисы?')}</h2>
            <p className="ob-p">{t('Сколько хадисов вы уже знаете')}</p>
            <div className="ob-opts">
              <Opt icon="0" title={t('Пока ничего')} on={a.hadith === 'none'} onClick={() => setA({ ...a, hadith: 'none' })} />
              <Opt icon={<Icon id="scroll" />} title={t('Несколько хадисов')} sub={t('Знаю отдельные')} on={a.hadith === 'few'} onClick={() => setA({ ...a, hadith: 'few' })} />
              <Opt icon="40" title={t('40 хадисов ан-Навави')} sub={t('Частично или полностью')} on={a.hadith === 'nawawi'} onClick={() => setA({ ...a, hadith: 'nawawi' })} />
            </div>
          </>
        )}
        {step === 'time' && (
          <>
            <h2>{t('Сколько времени в день?')}</h2>
            <p className="ob-p">{t('Небольшое время каждый день лучше, чем много раз в неделю')}</p>
            <div className="ob-opts">
              {([[5, t('Немного, но каждый день')], [10, t('Спокойный темп')], [20, t('Хороший темп')], [30, t('Серьёзно настроен')]] as const).map(([m, s]) => (
                <Opt key={m} icon={m} title={m === 30 ? t('30 минут и больше') : t('{m} минут', { m })} sub={s} on={a.minutes === m} onClick={() => setA({ ...a, minutes: m })} />
              ))}
            </div>
          </>
        )}
        {step === 'plan' && (
          <>
            <h2>{t('Ваш план обучения')}</h2>
            <p className="ob-p">{pace === 1 ? t('Идём по очереди. Когда закрепите шаг, переходите к следующему. Примерно {pace} новый аят или хадис в день.', { pace }) : t('Идём по очереди. Когда закрепите шаг, переходите к следующему. Примерно {pace} новых аята или хадиса в день.', { pace })}</p>
            <div className="ob-plan">
              {plan.length === 0 && <div className="ob-empty">{t('Выберите, что учить, на первом шаге')}</div>}
              {plan.map((p, n) => (
                <div key={n} className="ob-step">
                  <span className="ob-orb">{n + 1}</span>
                  <span className="ob-t"><b>{p.title}</b><small>{p.sub}</small></span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <div className="ob-foot">
        {step === 'plan' ? <button className="ob-btn" onClick={finish}>{t('Готово')}</button> : <button className="ob-btn" onClick={() => { haptic.tap(); setI(i + 1) }}>{t('Далее')}</button>}
      </div>
      {knownOpen && meta && (
        <KnownSurahsSheet surahs={meta.surahs} initial={a.known ?? []} onClose={() => setKnownOpen(false)}
          onSave={(ids) => { setA({ ...a, quran: ids.length ? 'custom' : 'none', known: ids }); setKnownOpen(false) }} />
      )}
    </div>,
    document.body,
  )
}
