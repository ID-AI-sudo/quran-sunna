import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { lettersToReview, useTajweed } from '../../store/tajweed'
import type { TjCard } from '../../types/tajweed'
import { DrillCard } from './cards/DrillCard'
import { TajweedSettingsButton } from './TajweedSettings'
import { t } from '../../i18n'

// Повторение букв ступени 0 по интервалам (как в Memrise): буквы, которые пора повторить, и самые слабые
export default function Review() {
  const nav = useNavigate()
  const fs = useTajweed((s) => s.fs)
  const [round, setRound] = useState(0)
  const [res, setRes] = useState<{ ok: number; total: number } | null>(null)
  // набор букв берём один раз на круг, чтобы он не менялся, пока отвечаем
  const list = useMemo(() => lettersToReview(useTajweed.getState().lt, 6).list, [round]) // eslint-disable-line react-hooks/exhaustive-deps
  // слоги — только после урока об огласовках
  const harakat = useTajweed((s) => s.done['z-h1'] !== undefined)
  const card: Extract<TjCard, { t: 'drill' }> = useMemo(() => ({ t: 'drill', letters: list.join(' '), kinds: harakat ? ['name', 'letter', 'form', 'syll', 'match'] : ['name', 'letter', 'form', 'match'], n: 14 }), [list, harakat])

  return (
    <div className="tjl" style={{ ['--tj-fs' as string]: fs }}>
      <div className="azc-top">
        <button className="icon-btn" onClick={() => nav('/tajweed')} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{t('Повторение букв')}</b><span>{t('Что пора повторить и что даётся труднее')}</span></div>
        <TajweedSettingsButton />
      </div>
      {!list.length && <div className="tj-card"><div className="tj-body"><p>{t('Пока нечего повторять: пройдите хотя бы одно упражнение в уроках букв.')}</p></div></div>}
      {list.length > 0 && !res && <DrillCard key={round} card={card} onDone={(ok, total) => setRes({ ok, total })} />}
      {res && (
        <div className="tj-card tj-end">
          <div className={'big' + (res.ok === res.total ? '' : ' again')}><Icon id={res.ok === res.total ? 'check' : 'repeat'} /></div>
          <h2>{t('С первого раза: {ok} из {total}', { ok: res.ok, total: res.total })}</h2>
          <div className="tj-body"><p>{t('Буквы, которые вы знаете уверенно, будут попадаться всё реже, а трудные — чаще.')}</p></div>
          <button className="bigbtn" onClick={() => { setRes(null); setRound((r) => r + 1) }}>{t('Ещё круг')}<Icon id="repeat" /></button>
          <button className="tj-link" onClick={() => nav('/tajweed')}>{t('К курсу')}</button>
        </div>
      )}
    </div>
  )
}
