import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { useQuranMeta } from '../../hooks/useQuranMeta'
import { juzByPage, loadMushafPage } from '../../lib/data'
import { KHATM } from '../../lib/features'
import { plural } from '../../lib/plural'
import { haptic } from '../../lib/telegram'
import { addDays, khatmToday, PAGES, useKhatm, useKhatmSession } from '../../store/khatm'
import { dayStr, useStore } from '../../store/settings'
import { t } from '../../i18n'

const LENGTHS = [{ d: 30, l: '30 дней', s: 'джуз в день' }, { d: 60, l: '60 дней', s: 'полджуза в день' }, { d: 365, l: 'Год', s: 'около 2 страниц' }]

const fmtDate = (d: string) => new Date(d + 'T12:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
const pagesWord = (n: number) => plural(n, 'страница', 'страницы', 'страниц')
/** Норма по намазам: «по 4 стр. после каждого» */
const perPrayer = (q: number) => (q >= 5 ? t('≈ по {n} стр. после каждого из пяти намазов', { n: Math.ceil(q / 5) }) : '')

/** Открыть мусхаф с нужной страницы (первый аят страницы) */
export async function openKhatmPage(nav: (to: string) => void, p: number) {
  const mp = await loadMushafPage(p)
  const first = Object.keys(mp.lines).map(Number).sort((a, b) => a - b)[0]
  const [s, a] = mp.lines[first][0][1].split(':').map(Number)
  nav(`/read/${s}?a=${a}&p=${p}&khatm=1`)
}

/** Экран хатма: план, норма на сегодня, продолжение чтения */
export default function Khatm() {
  const nav = useNavigate()
  const k = useKhatm()
  const meta = useQuranMeta()
  const [manual, setManual] = useState(false)
  const [stopAsk, setStopAsk] = useState(false)
  const active = k.plan && k.pos < PAGES

  return (
    <div className="screen kh">
      <div className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{t('Хатм')}</b></div>
        <span style={{ width: 44 }} />
      </div>

      {!k.plan && <Setup />}

      {k.plan && k.pos >= PAGES && (
        <section className="kh-card kh-done">
          <div className="kh-done-ic"><Icon id="star" /></div>
          <h2>{t('Хатм завершён!')}</h2>
          <p>{t('МашаАллах! Вы прочитали Коран целиком. Да примет Аллах.')}</p>
          <div className="kh-count">{t('Завершённых хатмов: {n}', { n: k.done })}</div>
          <button className="bigbtn" onClick={() => { haptic.tap(); k.stop() }}>{t('Начать новый хатм')}</button>
        </section>
      )}

      {active && meta && (() => {
        const td = khatmToday(k)
        const next = k.pos + 1
        const pct = Math.round(((k.pos - k.plan!.from + 1) / (PAGES - k.plan!.from + 1)) * 100)
        const doneToday = td.read >= td.quota
        return (
          <>
            <section className="kh-card kh-main">
              <div className="kh-ring">
                <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="bg" /><circle cx="60" cy="60" r="52" className="fg" strokeDasharray={326.7} strokeDashoffset={326.7 * (1 - pct / 100)} transform="rotate(-90 60 60)" /></svg>
                <div><b>{pct}%</b><span>{t('стр. {p} из {n}', { p: Math.max(0, k.pos), n: PAGES })}</span></div>
              </div>
              <div className="kh-today">
                <span className="kh-lbl">{t('Сегодня')}</span>
                <b>{doneToday ? t('Норма выполнена') : t('{r} из {q} стр.', { r: td.read, q: td.quota })}</b>
                <small>{doneToday ? t('МашаАллах! Можно читать дальше — завтрашняя норма станет меньше.') : t('Читать до страницы {p}', { p: td.target })}</small>
                {!doneToday && perPrayer(td.quota) && <small>{perPrayer(td.quota)}</small>}
                <div className="kh-bar"><i style={{ width: `${Math.min(100, (td.read / Math.max(1, td.quota)) * 100)}%` }} /></div>
              </div>
              <button className="bigbtn" onClick={() => { haptic.tap(); void openKhatmPage(nav, next) }}>
                <Icon id="play" /><span className="kh-go-t"><span>{t('Читать со страницы {p}', { p: next })}</span><small className="kh-juz">{t('джуз {j}', { j: juzByPage(meta.juzPages, next) })}</small></span>
              </button>
            </section>

            {(td.grown || td.overdue) && (
              <section className="kh-card kh-note">
                <p>{td.overdue
                  ? t('Срок плана прошёл — ничего страшного. Осталось {n} {w}. Можно читать в своём темпе или назначить новую дату окончания.', { n: td.left, w: pagesWord(td.left) })
                  : t('Из-за пропущенных дней норма выросла до {q} стр. в день (было {r}). Можно так и оставить — остаток распределён по оставшимся дням — или сдвинуть дату окончания.', { q: td.quota, r: td.rate })}</p>
                <button className="kh-link" onClick={() => { haptic.tap(); k.shiftEnd() }}>{t('Сдвинуть окончание (≈ {r} стр. в день)', { r: td.rate })}</button>
              </section>
            )}

            <section className="kh-card">
              <div className="pf-kv"><span>{t('Окончание')}</span><b>{fmtDate(k.plan!.end)}</b></div>
              <div className="pf-kv"><span>{t('Осталось')}</span><b>{t('{n} стр. · {d} дн.', { n: td.left, d: td.daysLeft })}</b></div>
              <div className="pf-kv"><span>{t('Начат')}</span><b>{fmtDate(k.plan!.start)}{k.plan!.from > 1 ? t(', со стр. {p}', { p: k.plan!.from }) : ''}</b></div>
              {k.done > 0 && <div className="pf-kv"><span>{t('Завершённых хатмов')}</span><b>{k.done}</b></div>}
              <button className="pf-kv link" onClick={() => setManual(true)}><span>{t('Отметить прочитанное вручную')}</span><b><Icon id="right" /></b></button>
              <button className="dl-link" style={{ marginTop: 6 }} onClick={() => setStopAsk(true)}>{t('Отменить план')}</button>
            </section>
            <p className="hint kh-hint">{t('Обычное чтение закладку хатма не сдвигает. Когда закроете чтение, начатое отсюда, приложение спросит, до какой страницы отметить.')}</p>
          </>
        )
      })()}

      {manual && <MarkSheet from={k.pos + 1} to={Math.min(PAGES, k.pos + 20)} title={t('До какой страницы прочитали?')} onClose={() => setManual(false)} />}
      {stopAsk && (
        <Sheet onClose={() => setStopAsk(false)}>
          <SheetHead title={t('Отменить план хатма?')} onClose={() => setStopAsk(false)} />
          <p className="hint">{t('Отметки этого хатма сотрутся. Счётчик завершённых хатмов останется.')}</p>
          <button className="bigbtn danger" onClick={() => { haptic.tap(); k.stop(); setStopAsk(false) }}>{t('Отменить план')}</button>
          <button className="bigbtn ghost" style={{ marginTop: 8 }} onClick={() => setStopAsk(false)}>{t('Оставить')}</button>
        </Sheet>
      )}
    </div>
  )
}

/** Новый план: срок и с какой страницы начать */
function Setup() {
  const k = useKhatm()
  const last = useStore((s) => s.lastRead)
  const [days, setDays] = useState(30)
  const [own, setOwn] = useState(false)
  const [from, setFrom] = useState(1)
  const total = PAGES - from + 1
  const q = Math.ceil(total / days)
  return (
    <>
      <p className="hint kh-intro">{t('Прочитайте Коран целиком к выбранной дате. Приложение разделит страницы по дням, покажет норму на сегодня и будет помнить, где вы остановились.')}</p>
      <section className="kh-card">
        <h4 className="kh-h">{t('За какой срок')}</h4>
        <div className="tj-seg kh-seg">
          {LENGTHS.map((x) => <button key={x.d} className={!own && days === x.d ? 'on' : ''} onClick={() => { haptic.tick(); setOwn(false); setDays(x.d) }}><b>{t(x.l)}</b><span>{t(x.s)}</span></button>)}
          <button className={own ? 'on' : ''} onClick={() => { haptic.tick(); setOwn(true) }}><b>{t('Свой')}</b><span>{t('срок')}</span></button>
        </div>
        {own && (
          <div className="kh-own">
            <Stepper value={days} min={3} max={1000} onChange={setDays} />
            <span>{t('дней — до {d}', { d: fmtDate(addDays(dayStr(), days - 1)) })}</span>
          </div>
        )}
        <h4 className="kh-h">{t('С какой страницы')}</h4>
        <div className="tj-seg kh-seg">
          <button className={from === 1 ? 'on' : ''} onClick={() => { haptic.tick(); setFrom(1) }}><b>{t('С начала')}</b><span>{t('стр. 1')}</span></button>
          {last && last.p > 1 && <button className={from === last.p ? 'on' : ''} onClick={() => { haptic.tick(); setFrom(last.p) }}><b>{t('Где остановился')}</b><span>{t('стр. {p}', { p: last.p })}</span></button>}
        </div>
        <div className="kh-own">
          <Stepper value={from} min={1} max={PAGES} onChange={setFrom} />
          <span>{t('страница мусхафа')}</span>
        </div>
        <div className="kh-sum">
          <b>{t('≈ {q} стр. в день', { q })}</b>
          <span>{perPrayer(q) || t('Немного каждый день')}</span>
          <span>{t('Окончание — {d}', { d: fmtDate(addDays(dayStr(), days - 1)) })}</span>
        </div>
        <button className="bigbtn" onClick={() => { haptic.tap(); k.begin(days, from) }}><Icon id="play" />{t('Начать хатм')}</button>
      </section>
    </>
  )
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => setTxt(String(value)), [value])
  const put = (n: number) => { const v = Math.max(min, Math.min(max, Math.round(n) || min)); onChange(v); setTxt(String(v)) }
  return (
    <div className="kh-step">
      <button onClick={() => { haptic.tick(); put(value - 1) }} aria-label="−">−</button>
      <input inputMode="numeric" value={txt} onChange={(e) => setTxt(e.target.value.replace(/\D/g, ''))} onBlur={() => put(Number(txt))} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
      <button onClick={() => { haptic.tick(); put(value + 1) }} aria-label="+">+</button>
    </div>
  )
}

/** Окно «до какой страницы отметить» */
function MarkSheet({ from, to, title, onClose, onSkip }: { from: number; to: number; title: string; onClose: () => void; onSkip?: () => void }) {
  const k = useKhatm()
  const [p, setP] = useState(to)
  const save = (x: number) => { haptic.tap(); k.mark(x); onClose() }
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={title} onClose={onClose} />
      <div className="kh-mark">
        <Stepper value={p} min={from - 1} max={PAGES} onChange={setP} />
        <span>{p < from ? t('ничего не отмечать') : t('страницы {a}–{b} · {n} стр.', { a: from, b: p, n: p - from + 1 })}</span>
      </div>
      <button className="bigbtn" disabled={p < from} onClick={() => save(p)}><Icon id="check" />{t('Отметить до стр. {p}', { p })}</button>
      {onSkip && <button className="bigbtn ghost" style={{ marginTop: 8 }} onClick={() => { onSkip(); onClose() }}>{t('Не отмечать')}</button>}
    </Sheet>
  )
}

/** Вопрос после чтения, начатого с места хатма: «Отметить до стр. N?» — молча ничего не засчитываем */
export function KhatmAsk() {
  const loc = useLocation()
  const prev = useRef(loc.pathname)
  const [ask, setAsk] = useState<number | null>(null)
  const [pick, setPick] = useState(false)
  const k = useKhatm()
  useEffect(() => {
    const was = prev.current.startsWith('/read/')
    prev.current = loc.pathname
    if (!KHATM || !was || loc.pathname.startsWith('/read/')) return
    const max = useKhatmSession.getState().max
    useKhatmSession.getState().clear()
    const s = useKhatm.getState()
    if (s.plan && s.pos < PAGES && max > s.pos) setAsk(max)
  }, [loc.pathname])
  if (ask === null) return null
  const close = () => { setAsk(null); setPick(false) }
  if (pick) return <MarkSheet from={k.pos + 1} to={ask} title={t('До какой страницы прочитали?')} onClose={close} onSkip={close} />
  const n = ask - k.pos
  return (
    <Sheet onClose={close}>
      <SheetHead title={t('Отметить в хатме?')} onClose={close} />
      <p className="kh-ask">{t('Вы дошли до страницы {p}. Отметить прочитанными страницы {a}–{p} ({n} {w})?', { p: ask, a: k.pos + 1, n, w: pagesWord(n) })}</p>
      <button className="bigbtn" onClick={() => { haptic.tap(); k.mark(ask); close() }}><Icon id="check" />{t('Да, до стр. {p}', { p: ask })}</button>
      <button className="bigbtn ghost" style={{ marginTop: 8 }} onClick={() => setPick(true)}>{t('Остановился раньше')}</button>
      <button className="dl-link" style={{ marginTop: 10 }} onClick={close}>{t('Не отмечать')}</button>
    </Sheet>
  )
}

/** Карточка хатма на главной: норма на сегодня и «Продолжить» */
export function KhatmCard() {
  const nav = useNavigate()
  const k = useKhatm()
  if (!KHATM) return null
  if (!k.plan) return (
    <button className="h-card kh-home kh-home-new" onClick={() => { haptic.tap(); nav('/khatm') }}>
      <span className="kh-home-ic"><Icon id="book" /></span>
      <span className="t"><b>{t('Хатм по плану')}</b><small>{t('Прочитать Коран целиком к своей дате')}</small></span>
      <Icon id="right" />
    </button>
  )
  if (k.pos >= PAGES) return (
    <button className="h-card kh-home kh-home-new" onClick={() => nav('/khatm')}>
      <span className="kh-home-ic"><Icon id="star" /></span>
      <span className="t"><b>{t('Хатм завершён — машаАллах!')}</b><small>{t('Начать новый')}</small></span>
      <Icon id="right" />
    </button>
  )
  const td = khatmToday(k)
  const done = td.read >= td.quota
  return (
    <section className="h-card kh-home">
      <button className="kh-home-top" onClick={() => nav('/khatm')}>
        <span className="t"><b>{t('Хатм')}</b><small>{done ? t('Норма на сегодня выполнена') : t('Сегодня {r} из {q} стр. · до стр. {p}', { r: td.read, q: td.quota, p: td.target })}</small></span>
        <span className="kh-home-pct">{Math.round((k.pos / PAGES) * 100)}%</span>
      </button>
      <div className="kh-bar"><i style={{ width: `${Math.min(100, (td.read / Math.max(1, td.quota)) * 100)}%` }} /></div>
      <button className="kh-home-go" onClick={() => { haptic.tap(); void openKhatmPage(nav, k.pos + 1) }}><Icon id="play" />{t('Продолжить со стр. {p}', { p: k.pos + 1 })}</button>
    </section>
  )
}

