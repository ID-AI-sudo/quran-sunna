import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { useAsync } from '../../hooks/useTajweedData'
import { loadSurah, loadSurahs } from '../../lib/data'
import { spotsOf, type TjSpot } from '../../lib/tajweedCourse'
import { tjWhy } from '../../lib/tajweedWhy'
import { useSelfRecord } from '../../hooks/useSelfRecord'
import type { Ayah } from '../../types/quran'
import { tjRule } from '../../lib/tajweed'
import { haptic } from '../../lib/telegram'
import { usePlayer } from '../../store/player'
import { useTajweed } from '../../store/tajweed'
import type { TjRule } from '../../types/tajweed'
import { TajweedSettingsButton } from './TajweedSettings'
import { Inline, TjText } from './TjText'
import { t } from '../../i18n'

const GOAL = 10 // в задании «найди» — столько мест (или все, если их меньше)
const REPS = [1, 3, 5] // повтор аята: столько раз, с паузой, чтобы повторить за чтецом

// Практика на суре. «Разбор»: аяты с цветным таджвидом, под каждым — где здесь изучаемые правила и что они значат.
// «Найди сам»: правила не подписаны и не раскрашены — нажимайте на слова, где они есть; найденное объясняется под аятом.
// У каждого аята: прослушать (×1/×3/×5 с паузой для повтора) и записать себя, чтобы сравнить с чтецом.
export default function Practice() {
  const { sura = '1' } = useParams()
  const [q, setQ] = useSearchParams()
  const nav = useNavigate()
  const s = Number(sura)
  const rules = (q.get('r') ?? '').split(',').filter(Boolean) as TjRule[]
  const mode = q.get('m') === 'find' ? 'find' : 'study'
  const fs = useTajweed((st) => st.fs)
  const data = useAsync(() => Promise.all([loadSurah(s), loadSurahs()]), [s])
  const ayahs = data?.[0]
  const name = data?.[1][s - 1]?.name ?? ''
  const spots = useMemo(() => (ayahs ? spotsOf(ayahs, rules) : []), [ayahs, rules.join()])
  const player = usePlayer()
  useEffect(() => () => usePlayer.getState().stop(), [])

  const [found, setFound] = useState<Set<string>>(new Set())
  const [miss, setMiss] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null) // раскрытое пояснение места
  const [reps, setReps] = useState(1)
  const rec = useSelfRecord()
  const goal = Math.min(GOAL, spots.length)
  const key = (a: number, w: number) => `${a}:${w}`
  const tap = (a: number, w: number) => {
    const k = key(a, w)
    if (found.has(k)) return
    if (spots.some((p) => p.a === a && p.w === w)) { haptic.success(); setFound(new Set(found).add(k)) }
    else { haptic.tap(); setMiss(k); setTimeout(() => setMiss((m) => (m === k ? null : m)), 700) }
  }
  const setMode = (m: string) => { haptic.tick(); setFound(new Set()); q.set('m', m); setQ(q, { replace: true }) }
  const play = (list: string[], n = 1) => {
    haptic.tap()
    rec.stopPlay()
    if (player.status === 'playing' && list.includes(player.current ?? '')) player.stop()
    else player.play(list, 0, n > 1 ? { repeatEach: n, repeatRange: 1, pause: 'len', hideText: false } : null, { exact: true })
  }
  const record = (k: string) => {
    haptic.tap()
    if (rec.recKey === k) { rec.stop(); return }
    player.stop()
    void rec.start(k)
  }
  const all = ayahs?.map((a) => `${s}:${a.n}`) ?? []
  const done = mode === 'find' && goal > 0 && found.size >= goal

  return (
    <div className="tjl" style={{ ['--tj-fs' as string]: fs }}>
      <div className="azc-top">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{name}</b><span>{rules.map((r) => t(tjRule(r).name)).join(' · ')}</span></div>
        <TajweedSettingsButton />
      </div>
      <div className="tj-pr-bar">
        <div className="sortseg">
          <button className={mode === 'study' ? 'on' : ''} onClick={() => setMode('study')}>{t('Разбор')}</button>
          <button className={mode === 'find' ? 'on' : ''} onClick={() => setMode('find')}>{t('Найди сам')}</button>
        </div>
        <button className="tj-reps" onClick={() => { haptic.tick(); setReps(REPS[(REPS.indexOf(reps) + 1) % REPS.length]) }} aria-label={t('Повтор аята')}><Icon id="repeat" />×{reps}</button>
        <button className={'tj-play' + (player.status === 'playing' && all.includes(player.current ?? '') ? ' on' : '')} onClick={() => play(all)} aria-label={t('Слушать суру')}><Icon id={player.status === 'playing' && all.includes(player.current ?? '') ? 'pause' : 'play'} /></button>
      </div>
      {mode === 'find' && goal > 0 && (
        <div className={'tj-find' + (done ? ' done' : '')}>
          {done ? t('МашаАллах! Найдено {n} мест', { n: found.size }) : t('Найдите {goal} мест с этими правилами — нажимайте на слова. Найдено: {n}', { goal, n: found.size })}
        </div>
      )}
      {reps > 1 && <div className="tj-hint">{t('Повтор ×{n}: после каждого прочтения — пауза, повторите за чтецом.', { n: reps })}</div>}
      {rec.error && <div className="tj-hint">{t('Нет доступа к микрофону — разрешите его в настройках телефона.')}</div>}
      {!ayahs ? <div className="loading">{t('Загрузка…')}</div> : ayahs.map((ay) => {
        const here = spots.filter((p) => p.a === ay.n && (mode === 'study' || found.has(key(p.a, p.w))))
        const k = `${s}:${ay.n}`
        const on = player.status === 'playing' && player.current === k
        return (
          <div key={ay.n} className="tj-card tj-pr-ayah">
            <TjText ayah={ay} s={s} hide={mode === 'find'}
              onWord={mode === 'find' ? (w) => tap(ay.n, w) : undefined}
              wordClass={(w) => (found.has(key(ay.n, w)) ? 'found' : miss === key(ay.n, w) ? 'miss' : mode === 'study' && here.some((p) => p.w === w) ? 'has' : undefined)} />
            <div className="ft">
              <span>{s}:{ay.n}</span>
              <span className="btns">
                {rec.supported && (
                  <button className={'tj-mic' + (rec.recKey === k ? ' rec' : '')} onClick={() => record(k)} aria-label={rec.recKey === k ? t('Остановить запись') : t('Записать себя')}><Icon id={rec.recKey === k ? 'pause' : 'mic'} /></button>
                )}
                {rec.has(k) && rec.recKey !== k && (
                  <button className={'tj-mine' + (rec.playKey === k ? ' on' : '')} onClick={() => { haptic.tap(); player.stop(); rec.play(k) }}><Icon id={rec.playKey === k ? 'pause' : 'play'} />{t('Я')}</button>
                )}
                <button className={'tj-play' + (on ? ' on' : '')} onClick={() => play([k], reps)} aria-label={on ? t('Стоп') : t('Слушать')}><Icon id={on ? 'pause' : 'play'} /></button>
              </span>
            </div>
            {here.length > 0 && (
              <div className="tj-spots">
                {here.map((p, i) => <Spot key={i} p={p} ayah={ay} open={open === `${k}:${i}`} onClick={() => { haptic.tick(); setOpen(open === `${k}:${i}` ? null : `${k}:${i}`) }} />)}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** Место правила под аятом: слово, правило и почему оно здесь; нажатие — что правило значит в целом */
function Spot({ p, ayah, open, onClick }: { p: TjSpot; ayah: Ayah; open: boolean; onClick: () => void }) {
  const info = tjRule(p.r)
  const why = useMemo(() => tjWhy(ayah, p.r, p.k), [ayah, p.r, p.k])
  return (
    <button className={'tj-spot' + (open ? ' open' : '')} style={{ ['--c' as string]: `var(${info.color})` }} onClick={onClick}>
      <span className="h"><b>{t(info.name)}</b><span className="w" dir="rtl">{ayah.w[p.w]}</span></span>
      <span className="y"><Inline text={why} /></span>
      {open && <span className="d"><Inline text={t(info.short)} /></span>}
    </button>
  )
}
