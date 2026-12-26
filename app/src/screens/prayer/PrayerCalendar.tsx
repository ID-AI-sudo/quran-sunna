import { memo, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { asrOf, countryName, dayTimes, hm, methodOf, METHODS, PKEYS, PNAME, usePrayer, ymdIn, type PrayerState, type RowKey } from '../../lib/prayer'
import { haptic, inTelegram, isNative, openFile } from '../../lib/telegram'
import { t } from '../../i18n'
import '../../styles/prayer.css'

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'].map((m) => t(m))
const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'].map((d) => t(d))
/** Короткие подписи столбцов — чтобы месяц помещался на экране телефона */
const SHORT: Record<RowKey, string> = { fajr: t('Фаджр'), sunrise: t('Восх.'), dhuhr: t('Зухр'), asr: t('Аср'), maghrib: t('Магр.'), isha: t('Иша'), midnight: t('Полн.'), tahajjud: t('Тахадж.') }
const SHARE = ['place', 'method', 'asr', 'high', 'adj', 'dst', 'show'] as const

/** Настройки для печати во внешнем браузере (там своё хранилище): передаются в адресе после # — на сервер не уходят */
const pack = (s: PrayerState) => {
  const o: Record<string, unknown> = {}
  for (const k of SHARE) o[k] = s[k]
  return btoa(unescape(encodeURIComponent(JSON.stringify(o))))
}
const unpack = (v: string): Partial<PrayerState> | null => { try { return JSON.parse(decodeURIComponent(escape(atob(v)))) } catch { return null } }

const MonthTable = memo(function MonthTable({ s, y, m, today }: { s: PrayerState; y: number; m: number; today: string }) {
  const tz = s.place!.tz
  const cols: RowKey[] = [...PKEYS, ...(s.show.tahajjud ? ['tahajjud' as const] : [])]
  const n = new Date(y, m, 0).getDate()
  return (
    <table className="pc-table">
      <thead>
        <tr className="pc-mon"><th colSpan={cols.length + 1}>{MONTHS[m - 1]} {y}</th></tr>
        <tr><th>{t('Дата')}</th>{cols.map((k) => <th key={k} title={PNAME[k]}>{SHORT[k]}</th>)}</tr>
      </thead>
      <tbody>
        {Array.from({ length: n }, (_, i) => {
          const d = i + 1
          const dt = dayTimes(s, y, m, d)!
          const wd = new Date(y, m - 1, d, 12).getDay()
          const key = `${y}-${m}-${d}`
          return (
            <tr key={d} className={(key === today ? 'today ' : '') + (wd === 5 ? 'fri' : '')}>
              <td className="pc-d">{d} <small>{WD[wd]}</small></td>
              {cols.map((k) => <td key={k}>{hm(dt.t[k], tz)}</td>)}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
})

/** Календарь времени намаза на месяц или год; печать (в Telegram и приложении — во внешнем браузере) */
export default function PrayerCalendar() {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const store = usePrayer()
  const ext = sp.get('s')
  const s: PrayerState = useMemo(() => {
    const o = ext ? unpack(ext) : null
    return o ? { ...store, ...o } : store
  }, [ext, store])
  const tz = s.place?.tz ?? 'UTC'
  const [ty, tm, td] = ymdIn(tz)
  const [y, setY] = useState(() => Number(sp.get('y')) || ty)
  const [m, setM] = useState(() => Number(sp.get('m')) || tm)
  const [mode, setMode] = useState<'month' | 'year'>(() => (sp.get('v') === 'year' ? 'year' : 'month'))
  const autoPrint = sp.get('print') === '1'
  const [shown, setShown] = useState(12)
  useEffect(() => {
    if (mode !== 'year') return
    if (autoPrint) { setShown(12); return }
    setShown(2)
    let n = 2, id = 0
    const more = () => { n += 2; setShown(n); if (n < 12) id = requestAnimationFrame(more) }
    id = requestAnimationFrame(more)
    return () => cancelAnimationFrame(id)
  }, [mode, y, autoPrint])

  useEffect(() => {
    if (!autoPrint || !s.place) return
    const id = setTimeout(() => window.print(), 900)
    return () => clearTimeout(id)
  }, [autoPrint, s.place])

  if (!s.place) return (
    <div className="screen pc"><div className="pr-empty dark"><Icon id="pin" /><p>{t('Сначала выберите город на экране времени намаза')}</p></div></div>
  )

  const step = (d: number) => {
    haptic.tick()
    if (mode === 'year') { setY(y + d); return }
    let nm = m + d, ny = y
    if (nm < 1) { nm = 12; ny-- } if (nm > 12) { nm = 1; ny++ }
    setM(nm); setY(ny)
  }
  const print = () => {
    haptic.tap()
    if (isNative || inTelegram) {
      // во встроенном окне печать не работает — открываем эту же страницу в браузере, там она сама вызовет печать
      openFile(`${location.pathname}#/prayer/calendar?s=${encodeURIComponent(pack(s))}&y=${y}&m=${m}&v=${mode}&print=1`)
    } else window.print()
  }
  const mi = METHODS.find((x) => x.id === methodOf(s))!
  const today = `${ty}-${tm}-${td}`

  return (
    <div className="screen pc">
      <div className="pc-head no-print">
        <button className="pr-round dark" onClick={() => (ext ? nav('/prayer') : nav(-1))} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="pc-title"><b>{t('Календарь намазов')}</b><span>{s.place.name}</span></div>
        <button className="pr-round dark" onClick={print} aria-label={t('Печать')}><Icon id="print" /></button>
      </div>
      <div className="pc-ctrl no-print">
        <div className="pr-seg">
          <button className={mode === 'month' ? 'on' : ''} onClick={() => setMode('month')}>{t('Месяц')}</button>
          <button className={mode === 'year' ? 'on' : ''} onClick={() => setMode('year')}>{t('Год')}</button>
        </div>
        <div className="pc-nav">
          <button onClick={() => step(-1)} aria-label="‹"><Icon id="back" /></button>
          <b>{mode === 'year' ? y : `${MONTHS[m - 1]} ${y}`}</b>
          <button onClick={() => step(1)} aria-label="›"><Icon id="right" /></button>
        </div>
      </div>
      <div className="pc-print-head">
        <b>{t('Время намаза')} — {s.place.name}, {countryName(s.place.cc)}</b>
        <span>{mi.name} · {t('аср')}: {asrOf(s) === 'hanafi' ? t('ханафитский') : t('стандартный')} · {mode === 'year' ? y : `${MONTHS[m - 1]} ${y}`}</span>
      </div>
      <div className="pc-body">
        {mode === 'month'
          ? <MonthTable s={s} y={y} m={m} today={today} />
          : Array.from({ length: shown }, (_, i) => <div key={i} className="pc-month"><MonthTable s={s} y={y} m={i + 1} today={today} /></div>)}
      </div>
      <button className="bigbtn no-print pc-print-btn" onClick={print}><Icon id="print" />{mode === 'year' ? t('Распечатать год') : t('Распечатать месяц')}</button>
      <p className="pr-note small pc-foot">{t('Приложение «Коран и Сунна». Расчётное время; в вашей мечети оно может отличаться на несколько минут.')}</p>
    </div>
  )
}
