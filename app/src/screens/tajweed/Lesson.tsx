import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useNavigationType, useParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { useTajweedData } from '../../hooks/useTajweedData'
import { useCardSwipe } from '../../hooks/useCardSwipe'
import { findLesson, nextLesson } from '../../lib/tajweedCourse'
import { newDrillMemory, type DrillMemory } from '../../lib/tajweedDrillMemory'
import { haptic } from '../../lib/telegram'
import { usePlayer } from '../../store/player'
import { useTajweed } from '../../store/tajweed'
import type { TjCard, TjCourse, TjIndex } from '../../types/tajweed'
import { TajweedSettingsButton } from './TajweedSettings'
import { Inline } from './TjText'
import type { Surah } from '../../lib/data'
import { DrillCard } from './cards/DrillCard'
import { ExamplesCard } from './cards/ExamplesCard'
import { LettersCard } from './cards/LettersCard'
import { MatnCard } from './cards/MatnCard'
import { PracticeCard } from './cards/PracticeCard'
import { QuizCard } from './cards/QuizCard'
import { TableCard } from './cards/TableCard'
import { TestCard } from './cards/TestCard'
import { TextCard } from './cards/TextCard'
import { WordsCard } from './cards/WordsCard'
import { WriteCard } from './cards/WriteCard'
import { t } from '../../i18n'

// Урок: карточки по одной (объяснение → буквы → матн → примеры → проверка → сура для практики), в конце — итог
/** на какой карточке остановились в уроке — пока приложение открыто */
const lastStep = new Map<string, number>()

export default function Lesson() {
  const { lesson: id = '' } = useParams()
  const nav = useNavigate()
  const { data } = useTajweedData()
  const [step, setStep] = useState(0)
  const [score, setScore] = useState({ ok: 0, total: 0 })
  const [quizDone, setQuizDone] = useState<Record<number, boolean>>({})
  const top = useRef<HTMLDivElement>(null)
  const finish = useTajweed((s) => s.finish)
  const open = useTajweed((s) => s.open)
  const fs = useTajweed((s) => s.fs)
  const write = useTajweed((s) => s.write)
  const [round, setRound] = useState(0)
  // вопросы упражнений: помним весь урок, при новом прохождении — с чистого листа
  const memory = useMemo(() => newDrillMemory(), [id, round]) // eslint-disable-line react-hooks/exhaustive-deps

  // вернулись назад (после перехода по ссылке на хадис или аят) — открываем ту же карточку
  const back = useNavigationType() === 'POP'
  useEffect(() => { open(id); setStep(back ? lastStep.get(id) ?? 0 : 0); setScore({ ok: 0, total: 0 }); setQuizDone({}) }, [id, open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step > 0) lastStep.set(id, step) }, [id, step])
  useEffect(() => () => usePlayer.getState().stop(), []) // ушли с урока — чтец замолкает
  useEffect(() => { top.current?.scrollTo({ top: 0 }) }, [step])

  const lesson = data ? findLesson(data.course, id) : null
  // свайп: вправо — предыдущая карточка, влево — следующая (если не ждёт ответа на проверку)
  const swipe = useRef<(dir: 1 | -1) => void>(() => {})
  useCardSwipe(top, (dir) => swipe.current(dir), !!lesson)
  if (!data) return <div className="tjl"><div className="loading">{t('Загрузка…')}</div></div>
  if (!lesson) return <div className="tjl"><div className="empty">{t('Урок не найден')}</div></div>

  const cards = write ? lesson.cards : lesson.cards.filter((k) => k.t !== 'write')
  const end = step >= cards.length
  const card = cards[step]
  // ответы на проверки помним по месту карточки в уроке — не по номеру: прописи можно включать и выключать на ходу
  const orig = card ? lesson.cards.indexOf(card) : -1
  const blocked = (card?.t === 'quiz' || card?.t === 'test' || card?.t === 'drill') && !quizDone[orig] && !(card.t === 'drill' && card.optional)
  const pctOf = (s: { ok: number; total: number }) => (s.total ? Math.round((s.ok / s.total) * 100) : 100)
  const pct = pctOf(score)
  /** s — счёт с только что пройденной проверкой (состояние обновится позже) */
  const go = (n: number, s = score) => {
    haptic.tick()
    usePlayer.getState().stop()
    if (n >= cards.length) finish(lesson.id, pctOf(s))
    setStep(n)
  }
  const nxt = nextLesson(data.course, lesson.id)
  swipe.current = (dir) => {
    if (dir < 0 && step > 0 && !end) go(step - 1)
    else if (dir > 0 && !end && !blocked) go(step + 1)
  }

  return (
    <div className="tjl" ref={top} style={{ ['--tj-fs' as string]: fs }}>
      <div className="azc-top">
        <button className="icon-btn" onClick={() => nav('/tajweed', { replace: true })} aria-label={t('К курсу')}><Icon id="back" /></button>
        <div className="ttl"><b><Inline text={lesson.title} /></b><span><Inline text={lesson.sub} /></span></div>
        <TajweedSettingsButton />
      </div>
      <div className="tj-steps">{cards.map((_, i) => <span key={i} className={i < step || end ? 'done' : i === step ? 'on' : ''} />)}</div>

      {!end && <CardView key={`${round}:${step}`} akey={`${lesson.id}-${orig}`} memory={memory} card={card} course={data.course} index={data.index} surahs={data.surahs} onQuiz={(ok, total) => { if (quizDone[orig] && card.t === 'drill') return go(step + 1); const s = { ok: score.ok + ok, total: score.total + total }; setScore(s); setQuizDone((q) => ({ ...q, [orig]: true })); go(step + 1, s) }} />}
      {!end && (step > 0 || !blocked) && (
        <div className="tj-nav">
          {step > 0 && <button className="tj-prev" onClick={() => go(step - 1)} aria-label={t('Предыдущая карточка')}><Icon id="back" /></button>}
          {!blocked && <button className="bigbtn" onClick={() => go(step + 1)}>{step + 1 >= cards.length ? t('Завершить урок') : t('Далее')}<Icon id="right" /></button>}
        </div>
      )}

      {end && (
        <div className="tj-card tj-end">
          <div className={'big' + (pct >= 80 ? '' : ' again')}><Icon id={pct >= 80 ? 'check' : 'repeat'} /></div>
          <h2>{score.total ? t('Верных ответов: {ok} из {total}', { ok: score.ok, total: score.total }) : t('Урок пройден')}</h2>
          <div className="tj-body"><p>{pct >= 80 ? t('БаракаЛлаху фикум! Закрепите правило: послушайте суру для практики и повторяйте за чтецом.') : t('Стоит пройти урок ещё раз — правило станет привычным после нескольких повторений.')}</p></div>
          {nxt && <button className="bigbtn" onClick={() => nav(`/tajweed/${nxt.id}`, { replace: true })}>{t('Следующий урок: {title}', { title: nxt.title })}<Icon id="right" /></button>}
          <button className="tj-link" onClick={() => { const s = { ok: 0, total: 0 }; setScore(s); setQuizDone({}); setRound((r) => r + 1); go(0, s) }}>{t('Пройти ещё раз')}</button>
          <button className="tj-link" onClick={() => nav('/tajweed', { replace: true })}>{t('К курсу')}</button>
        </div>
      )}
    </div>
  )
}

function CardView({ card, akey, memory, course, index, surahs, onQuiz }: { card: TjCard; akey: string; memory: DrillMemory; course: TjCourse; index: TjIndex; surahs: Surah[]; onQuiz: (ok: number, total: number) => void }) {
  switch (card.t) {
    case 'text': return <TextCard card={card} />
    case 'letters': return <LettersCard card={card} />
    case 'matn': return <MatnCard card={card} book={course.books?.[card.book]} akey={akey} />
    case 'examples': return <ExamplesCard card={card} index={index} surahs={surahs} />
    case 'quiz': return <QuizCard card={card} index={index} surahs={surahs} onDone={onQuiz} />
    case 'practice': return <PracticeCard card={card} index={index} surahs={surahs} />
    case 'test': return <TestCard card={card} onDone={onQuiz} />
    case 'table': return <TableCard card={card} />
    case 'words': return <WordsCard card={card} />
    case 'write': return <WriteCard card={card} />
    case 'drill': return <DrillCard card={card} memory={memory} onDone={onQuiz} />
  }
}
