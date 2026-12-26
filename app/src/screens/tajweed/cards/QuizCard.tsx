import { useEffect, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { useAsync } from '../../../hooks/useTajweedData'
import { makeQuestions } from '../../../lib/tajweedCourse'
import { tjRule } from '../../../lib/tajweed'
import { haptic } from '../../../lib/telegram'
import type { Surah } from '../../../lib/data'
import { loadSurah, type Ayah } from '../../../lib/data'
import type { TjCard, TjIndex, TjQuestion, TjRule } from '../../../types/tajweed'
import { Inline, TjText } from '../TjText'
import { t } from '../../../i18n'

/**
 * Проверка: вопросы по одному. «letter» — какое правило у нуна/танвина или мима сакина перед буквой;
 * «rule» — какое правило в выделенном месте аята (цвет правила скрыт).
 * Ответили на все — onDone(верных, всего).
 */
export function QuizCard({ card, index, surahs, onDone }: { card: Extract<TjCard, { t: 'quiz' }>; index: TjIndex; surahs: Surah[]; onDone: (ok: number, total: number) => void }) {
  const qs = useAsync(() => makeQuestions(card, index), [card, index])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<TjRule | null>(null)
  const [ok, setOk] = useState(0)
  if (!qs) return <div className="tj-card"><div className="loading small">{t('Готовлю вопросы…')}</div></div>
  if (!qs.length) return <div className="tj-card"><div className="empty">{t('Не удалось подобрать вопросы')}</div></div>
  const q = qs[i]
  const answer = (r: TjRule) => {
    if (picked) return
    const right = r === q.answer
    if (right) haptic.success(); else haptic.tap()
    setPicked(r)
    if (right) setOk((n) => n + 1)
  }
  const next = () => {
    haptic.tap()
    if (i + 1 >= qs.length) { onDone(ok, qs.length); return }
    setI(i + 1)
    setPicked(null)
  }
  return (
    <div className="tj-card tj-quiz">
      <div className="tj-qhead"><span>{t('Вопрос {n} из {total}', { n: i + 1, total: qs.length })}</span><span>{t('Верно: {ok}', { ok })}</span></div>
      <Question q={q} surahs={surahs} answered={!!picked} />
      <div className="tj-opts">
        {q.options.map((r) => {
          const info = tjRule(r)
          const cls = !picked ? '' : r === q.answer ? ' ok' : r === picked ? ' bad' : ' faded'
          return (
            <button key={r} className={'tj-opt' + cls} onClick={() => answer(r)}>
              <b>{t(info.name)}</b>
              {picked && r === q.answer && <span className="sub"><Inline text={t(info.short)} /></span>}
            </button>
          )
        })}
      </div>
      {picked && <button className="bigbtn" onClick={next}>{i + 1 >= qs.length ? t('Готово') : t('Дальше')}<Icon id="right" /></button>}
    </div>
  )
}

function Question({ q, surahs, answered }: { q: TjQuestion; surahs: Surah[]; answered: boolean }) {
  const [ayah, setAyah] = useState<Ayah | null>(null)
  useEffect(() => {
    setAyah(null)
    if (q.ref) loadSurah(q.ref.s).then((l) => setAyah(l[q.ref!.a - 1] ?? null)).catch(() => {})
  }, [q])
  if (q.letter) return (
    <div className="tj-q">
      <p>{q.src === 'mim' ? t('Мим сакина, а следом буква:') : q.src === 'lam' ? t('Артикль ال, а следом буква:') : t('Нун сакина или танвин, а следом буква:')}</p>
      <div className="tj-big" dir="rtl">{q.src === 'mim' ? 'مْ ' : q.src === 'lam' ? 'ٱلْ ' : 'نْ '}<span className="tj-focus">{q.letter}</span></div>
      <p>{t('Какое правило?')}</p>
    </div>
  )
  if (!q.ref || !ayah) return <div className="tj-q"><div className="loading small">{t('Загрузка…')}</div></div>
  const w = q.ref.w
  return (
    <div className="tj-q">
      <p>{t('Какое правило в выделенном месте?')}</p>
      <TjText ayah={ayah} s={q.ref.s} focus={{ w, r: q.answer }} hide={!answered} words={[Math.max(0, w - 1), Math.min(ayah.w.length - 1, w + 1)]} />
      <div className="tj-src">{surahs[q.ref.s - 1]?.name} {q.ref.s}:{q.ref.a}</div>
    </div>
  )
}
