import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'

import { arForFont, hadithFontCss } from '../../lib/arabicFont'
import { Sheet, SheetHead } from '../../components/ui'
import { AZKAR_SET, dayNum, hadithProgress, loadTimings, MAX_NEW, partsOf, setById, type HifzItem } from '../../lib/hifz'
import { analyzeAr, arSpan, arTokens } from '../../lib/arabicSpeech'
import { normWord, type CheckedWord, type VoiceLang } from '../../lib/speechCheck'
import { haptic } from '../../lib/telegram'
import { dayStr, useStore } from '../../store/settings'
import { WORD_PARSE } from '../../store/wordSheet'
import { HoldRate } from './HoldRate'
import { currentLang, t } from '../../i18n'

/** Что на сегодня: хадисы на повтор (из всех наборов), сколько новых осталось по плану (из выбранного набора) */
export function useHifzToday() {
  const hifz = useStore((s) => s.hifz)
  const plan = useStore((s) => s.hzPerDay)
  const today = useStore((s) => s.today)
  const my = useStore((s) => s.myHifz)
  const set = setById(useStore((s) => s.hzSet))
  const d = dayNum()
  const due = Object.entries(hifz).filter(([k, c]) => c.d <= d && k[0] !== 'z').map(([k]) => k)
  const learnedToday = today.d === dayStr() ? (today.hz?.filter((k) => k[0] !== 'z').length ?? 0) : 0
  const split = useStore((s) => s.hzSplit)
  const total = set.size ?? my.length
  const { started, learned } = hadithProgress(hifz, set.prefix, split)
  // что учится по отдельности: хадис целиком или каждая его часть
  const units = total + Object.entries(split).filter(([k]) => k.startsWith(set.prefix)).reduce((a, [, v]) => a + partsOf(v) - 1, 0)
  const unitsStarted = Object.keys(hifz).filter((k) => k.startsWith(set.prefix)).length
  const newLeft = Math.max(0, Math.min(plan - learnedToday, units - unitsStarted))
  const anyStarted = Object.keys(hifz).some((k) => k[0] !== 'z')
  return { due, newLeft, learnedToday, plan, started, learned, total, set, anyStarted, allStarted: unitsStarted >= units }
}

/** Что на сегодня в разделе «Азкары»: повтор выученных и новые по своему плану (azPerDay) */
export function useAzkarToday() {
  const hifz = useStore((s) => s.hifz)
  const plan = useStore((s) => s.azPerDay)
  const today = useStore((s) => s.today)
  const split = useStore((s) => s.hzSplit)
  const d = dayNum()
  const due = Object.entries(hifz).filter(([k, c]) => k[0] === 'z' && c.d <= d).map(([k]) => k)
  const learnedToday = today.d === dayStr() ? (today.hz?.filter((k) => k[0] === 'z').length ?? 0) : 0
  const set = AZKAR_SET
  const total = set.size!
  const { started, learned } = hadithProgress(hifz, 'z', split)
  const units = total + Object.entries(split).filter(([k]) => k[0] === 'z').reduce((a, [, v]) => a + partsOf(v) - 1, 0)
  const unitsStarted = Object.keys(hifz).filter((k) => k[0] === 'z').length
  const newLeft = Math.max(0, Math.min(plan - learnedToday, units - unitsStarted))
  return { due, newLeft, learnedToday, plan, started, learned, total, set, anyStarted: unitsStarted > 0, allStarted: unitsStarted >= units }
}

/** Предупреждение: больше 5 новых хадисов в день */
export function WarnSheet({ onOk, onClose }: { onOk: () => void; onClose: () => void }) {
  return (
    <Sheet onClose={onClose}>
      <div className="hz-warn">
        <span className="hz-warn-ic"><Icon id="info" /></span>
        <b>{t('Больше {MAX_NEW} хадисов в день — это много', { MAX_NEW })}</b>
        <p>{t('Когда учишь сразу много, хадисы плохо закрепляются, а через несколько дней накапливается слишком много повторений. Лучше меньше, но каждый день.')}</p>
        <button className="bigbtn" onClick={onClose}>{t('Хорошо, не буду')}</button>
        <button className="hz-warn-go" onClick={() => { onOk(); onClose() }}>{t('Всё равно продолжить')}</button>
      </div>
    </Sheet>
  )
}

/** Текст хадиса: вводные слова, перевод, арабский, источник */
/** Результат проверки голосом, наложенный на текст: слова, которые сверялись (с передатчиком — с самого начала) */
export interface BodyMarks { words: CheckedWord[]; all: boolean; sel: number | null; onPick: (i: number) => void; lang?: VoiceLang }

export function HadithBody({ item, ar, marks }: { item: HifzItem; ar?: boolean; marks?: BodyMarks }) {
  let k = 0
  const arMode = marks?.lang === 'ar'
  const mk = marks && !arMode ? marks : undefined // отметки на русском тексте
  const cur = marks && marks.sel !== null ? marks.words[marks.sel] : null
  const font = useStore((s) => s.azFont) ?? 'sch'
  const size = useStore((s) => s.hdArSize)
  // отметки на арабском тексте: номер слова эталона — по тому же разбору, что и при сверке
  const toks = arMode ? arTokens(item.ar) : []
  const [sa, sb] = arMode && marks ? arSpan(toks, marks.all, item.key[0] === 'n') : [0, 0]
  const an = arMode ? analyzeAr(toks.slice(sa, sb)) : []
  let g = 0
  let ak = 0
  // в арабском интерфейсе заучивается сам арабский текст (он в item.ru) — отдельный арабский блок не нужен
  const arUi = currentLang() === 'ar'
  const say = (m: CheckedWord) => <p className="hz-voice-say">{m.state === 'wrong' ? <>{t('Вы сказали:')}{' '}<b dir="rtl">«{m.said}»</b></> : <>{t('Это слово вы пропустили')}</>}</p>
  return (
    <div className="hz-text" style={{ ['--az-font' as string]: hadithFontCss(font), ['--hd-ar' as string]: size + 'px' }}>
      {(ar || arMode) && !arUi && item.ar.map((p, i) => {
        if (!arMode || !marks) return <p key={'a' + i} className="hz-ar" dir="rtl">{arForFont(p, font)}</p>
        const k0 = ak
        const para = (
          <p key={'a' + i} className="hz-ar" dir="rtl">
            {p.split(/\s+/).filter(Boolean).map((w, wi) => {
              const gi = g++
              if (gi < sa || gi >= sb || !an[gi - sa]?.count) return <Fragment key={wi}>{arForFont(w, font)} </Fragment>
              const n = ak++
              const m = marks.words[n]
              if (!m) return <Fragment key={wi}>{arForFont(w, font)} </Fragment>
              return (
                <span key={wi} className={'vw ' + m.state + (m.ai ? ' ai' : '') + (m.state !== 'ok' ? ' tap' : '') + (marks.sel === n ? ' sel' : '')}
                  onClick={m.state !== 'ok' ? () => marks.onPick(n) : undefined}>{arForFont(w, font)} </span>
              )
            })}
          </p>
        )
        const here = marks.sel !== null && cur && marks.sel >= k0 && marks.sel < ak
        return here ? <Fragment key={'a' + i}>{para}{say(cur)}</Fragment> : para
      })}
      {item.intro && <p className="hz-intro">{item.intro}</p>}
      {item.ru.map((p, pi) => {
        const k0 = k
        const para = (
        <p key={pi} className={arUi ? 'hz-ar' : undefined} dir={arUi ? 'rtl' : undefined}>
          {!mk ? (arUi ? arForFont(p, font) : p) : p.split(/\s+/).filter(Boolean).map((w, wi) => {
            const inRange = mk.all || pi > item.start[0] || (pi === item.start[0] && wi >= item.start[1])
            if (!inRange || !normWord(w)) return <Fragment key={wi}>{arForFont(w, font)} </Fragment>
            const i = k++
            const m = mk.words[i]
            if (!m) return <Fragment key={wi}>{arForFont(w, font)} </Fragment>
            return (
              <span key={wi} className={'vw ' + m.state + (m.ai ? ' ai' : '') + (m.state !== 'ok' ? ' tap' : '') + (mk.sel === i ? ' sel' : '')}
                onClick={m.state !== 'ok' ? () => mk.onPick(i) : undefined}>{w} </span>
            )
          })}
        </p>
        )
        // «Вы сказали…» — прямо под абзацем, где нажали на слово
        const here = mk && mk.sel !== null && cur && mk.sel >= k0 && mk.sel < k
        return here ? <Fragment key={pi}>{para}{say(cur)}</Fragment> : para
      })}
      <div className="hz-src">{item.src}</div>
    </div>
  )
}

/**
 * «Слушать»: озвучка хадиса (заранее записана нейронным голосом) и скорость; если файла нет — кнопок нет.
 * range — часть хадиса (номера слов): играем только её.
 */
export function ListenBtn({ src, range, lead }: { src?: string; range?: [number, number]; lead?: ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const stopAt = useRef(Infinity)
  const startAt = useRef(0)
  const [state, setState] = useState<'idle' | 'load' | 'play' | 'fail'>('idle')
  const rate = useStore((s) => s.hzRate)
  const set = useStore((s) => s.set)
  useEffect(() => () => { audio.current?.pause() }, [])
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate }, [rate])
  if (!src || state === 'fail') return lead ? <div className="hz-listen-row">{lead}</div> : null
  const toggle = async () => {
    haptic.tick()
    if (state === 'play') { audio.current?.pause(); return }
    setState('load')
    if (!audio.current) {
      const a = new Audio(src)
      a.onplaying = () => setState('play')
      a.onpause = () => setState('idle')
      a.onended = () => { setState('idle'); a.currentTime = startAt.current }
      a.onerror = () => setState('fail')
      // конец части — пауза и обратно к её началу
      a.ontimeupdate = () => { if (a.currentTime >= stopAt.current) { a.pause(); a.currentTime = startAt.current } }
      audio.current = a
      if (range) {
        const tm = await loadTimings(src)
        if (tm) {
          startAt.current = (tm.t[range[0]] ?? 0) / 1000
          stopAt.current = range[1] < tm.t.length ? tm.t[range[1]] / 1000 - 0.05 : Infinity
          a.currentTime = startAt.current
        }
      }
    }
    const a = audio.current
    a.playbackRate = rate
    a.play().catch(() => setState('idle'))
  }
  return (
    <div className="hz-listen-row">
      {lead}
      <button className={'hz-listen' + (state === 'play' ? ' on' : '')} onClick={toggle}>
        <Icon id={state === 'play' ? 'pause' : 'sound'} />{state === 'play' ? t('Пауза') : state === 'load' ? t('Загрузка…') : range ? t('Слушать часть') : t('Слушать')}
      </button>
      <HoldRate value={rate} onChange={(r) => set({ hzRate: r })} />
    </div>
  )
}

/** Точки ступеней повторения (1 → 3 → 7 → 14 → 30 дней) */
export function StageDots({ s, started }: { s: number; started: boolean }) {
  return (
    <span className="hz-dots" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => <i key={i} className={started && i < s ? 'on' : ''} />)}
    </span>
  )
}

/** Кнопка у хадиса при чтении: добавить в «Мой набор» для заучивания */
export function HifzAddBtn({ hadithRef, suggest }: { hadithRef: string; suggest: string }) {
  const inSet = useStore((s) => s.myHifz.some((m) => m.r === hadithRef))
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className={inSet ? 'on' : ''} onClick={() => { haptic.tap(); setOpen(true) }} aria-label={inSet ? t('В наборе для заучивания') : t('Добавить к заучиванию')}>
        <Icon id="brain" />
      </button>
      {/* окно — поверх страницы, а не внутри ряда кнопок у хадиса (иначе наследует их стиль) */}
      {open && createPortal(<HifzAddSheet hadithRef={hadithRef} suggest={suggest} onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function HifzAddSheet({ hadithRef, suggest, onClose }: { hadithRef: string; suggest: string; onClose: () => void }) {
  const nav = useNavigate()
  const st = useStore()
  const mine = st.myHifz.find((m) => m.r === hadithRef)
  const [q, setQ] = useState(mine?.q ?? '')
  const [full, setFull] = useState(false)
  const save = () => {
    const text = q.trim() || suggest
    if (mine) { st.myHifzEdit(mine.id, text); onClose(); return }
    if (!st.myHifzAdd(hadithRef, text)) { setFull(true); return }
    haptic.success()
    onClose()
  }
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={mine ? t('В моём наборе') : t('Учить этот хадис')} sub={t('Мой набор для заучивания')} onClose={onClose} />
      <div className="hz-add">
        <label>{t('О чём этот хадис?')}</label>
        <p>{t('Эта подсказка появится при повторении: «Расскажи хадис …». Текст хадиса будет скрыт.')}</p>
        <div className="hz-add-in">
          <span>{t('Расскажи хадис')}</span>
          <textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder={suggest || t('например: о важности намерения')} maxLength={90} />
        </div>
        {full && <p className="hz-add-full">{t('Набор заполнен: в нём помещается около 40 хадисов. Уберите выученные, чтобы добавить новые.')}</p>}
        <button className="bigbtn" onClick={save} disabled={!q.trim() && !suggest}><Icon id="check" />{mine ? t('Сохранить') : t('Добавить в мой набор')}</button>
        {mine && <button className="hz-warn-go" onClick={() => { st.set({ hzSet: 'my' }); nav('/hifz') }}>{t('Открыть «Мой набор»')}</button>}
        {mine && <button className="hz-warn-go danger" onClick={() => { st.myHifzRemove(hadithRef); onClose() }}>{t('Убрать из набора')}</button>}
      </div>
    </Sheet>
  )
}

/** Переключатель «Хадисы / Коран» в разделе «Заучивание» */
export function HifzTabs({ on }: { on: 'hadith' | 'quran' | 'words' | 'azkar' }) {
  const nav = useNavigate()
  const go = (to: string) => { haptic.tick(); nav(to, { replace: true }) }
  return (
    <div className="qh-tabs">
      <button className={on === 'hadith' ? 'on' : ''} onClick={() => on !== 'hadith' && go('/hifz')}>{t('Хадисы')}</button>
      <button className={on === 'quran' ? 'on' : ''} onClick={() => on !== 'quran' && go('/hifz/quran')}>{t('Коран')}</button>
      <button className={on === 'azkar' ? 'on' : ''} onClick={() => on !== 'azkar' && go('/hifz/azkar')}>{t('Азкары')}</button>
      {WORD_PARSE && <button className={on === 'words' ? 'on' : ''} onClick={() => on !== 'words' && go('/hifz/words')}>{t('Слова')}</button>}
    </div>
  )
}
