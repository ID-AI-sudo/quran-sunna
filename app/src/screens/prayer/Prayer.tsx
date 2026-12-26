import { useState, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { countdown, hijri, hm, PICON, PKEYS, PNAME, usePrayer, type PKey, type RowKey } from '../../lib/prayer'
import { haptic } from '../../lib/telegram'
import { t } from '../../i18n'
import { Scene, phaseOf } from './Scene'
import { usePrayerNow } from './usePrayerNow'
import { LocationSheet, PrayerItemSheet, PrayerSettings } from './PrayerSettings'
import { QiblaSheet } from './Qibla'
import { Tour } from '../../components/Tour'
import { PRAYER_NOTIFY } from '../../lib/prayerNotify'
import '../../styles/prayer.css'

/** Экран «Время намаза»: фон-сцена, нажатие переключает вид (большой отсчёт ↔ список), снизу — назад, календарь, кибла */
export default function Prayer() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = usePrayer()
  const { now, t: ts } = usePrayerNow(1000)
  const [sheet, setSheet] = useState<null | 'settings' | 'place' | 'qibla' | RowKey>(null)
  const [leaving, setLeaving] = useState(false)
  const place = s.place
  const tz = place?.tz ?? 'UTC'
  const phase = phaseOf('auto', now?.cur ?? null) // свои фото-обои добавим позже; пока — небо по времени суток
  const rows: RowKey[] = [...PKEYS, ...(s.show.midnight ? ['midnight' as const] : []), ...(s.show.tahajjud ? ['tahajjud' as const] : [])]

  const back = () => {
    haptic.tap(); setLeaving(true)
    setTimeout(() => { if (loc.key !== 'default' && window.history.length > 1) nav(-1); else nav('/') }, 180)
  }
  const toggle = () => { haptic.tick(); s.set({ view: s.view === 'big' ? 'list' : 'big' }) }
  const open = (k: RowKey) => (e: MouseEvent) => { e.stopPropagation(); haptic.tap(); setSheet(k) }
  const bellOf = (k: RowKey) => (k === 'midnight' || k === 'tahajjud' ? null : s.cfg[k as PKey].notify)

  return (
    <div className={'pr-screen' + (leaving ? ' leaving' : '')}>
      <Scene phase={phase} wall={s.wall} />
      <div className="pr-top">
        <button className="pr-place" onClick={() => { haptic.tap(); setSheet('place') }}>
          <b><Icon id={place?.gps ? 'locate' : 'pin'} />{place ? place.name : t('Выбрать город')}</b>
          <span>{hijri(new Date(ts), tz)}{place?.guess ? ' · ' + t('город угадан — уточните') : ''}</span>
        </button>
      </div>

      <div className="pr-center" onClick={toggle}>
        {!now ? (
          <div className="pr-empty"><Icon id="pin" /><p>{t('Выберите город, чтобы увидеть время намаза')}</p></div>
        ) : s.view === 'big' ? (
          <div className="pr-big" key="big">
            <div className="pr-big-next">{t('Следующий')} <Icon id={PICON[now.next.k]} /> {PNAME[now.next.k]} · {hm(now.next.at, tz)}</div>
            <div className="pr-big-cd">{countdown(now.next.at.getTime() - ts)}</div>
            <div className="pr-big-cur">{t('Сейчас — время {name}', { name: PNAME[now.cur] })}</div>
          </div>
        ) : (
          <div className="pr-list-wrap" key="list">
            <div className="pr-glass pr-list">
              {rows.map((k) => {
                const b = bellOf(k)
                const isCur = k === now.cur
                return (
                  <button key={k} className={'pr-row' + (isCur ? ' cur' : '') + (k === 'midnight' || k === 'tahajjud' ? ' extra' : '')} onClick={open(k)}>
                    <span className="pr-n">{PNAME[k]}</span>
                    {b && b !== 'off' && <Icon id={b === 'sound' ? 'sound' : 'bell'} className="icon pr-bell" />}
                    <span className="pr-t">{hm(now.today.t[k], tz)}</span>
                  </button>
                )
              })}
              <div className="pr-next">
                <span>{PNAME[now.next.k]}</span>
                <b>{countdown(now.next.at.getTime() - ts)}</b>
              </div>
            </div>
          </div>
        )}
        {now && <div className="pr-tap">{s.view === 'big' ? t('Нажмите — список намазов') : t('Нажмите на пустое место — большой отсчёт')}</div>}
      </div>

      {/* снизу — зелёная панель, как в остальном приложении: кибла, календарь, настройки, назад */}
      <nav className="pr-bar">
        <button onClick={() => { haptic.tap(); setSheet('qibla') }}><Icon id="kaaba" /><span>{t('Кибла')}</span></button>
        <button onClick={() => { haptic.tap(); nav('/prayer/calendar') }}><Icon id="calendar" /><span>{t('Календарь')}</span></button>
        <button onClick={() => { haptic.tap(); setSheet('settings') }}><Icon id="gear" /><span>{t('Настройки')}</span></button>
        <button onClick={back}><Icon id="back" /><span>{t('Назад')}</span></button>
      </nav>

      {sheet === 'settings' && <PrayerSettings onClose={() => setSheet(null)} onPlace={() => setSheet('place')} />}
      {sheet === 'place' && <LocationSheet onClose={() => setSheet(null)} />}
      {sheet === 'qibla' && place && <QiblaSheet place={place} onClose={() => setSheet(null)} />}
      {sheet === 'qibla' && !place && <LocationSheet onClose={() => setSheet(null)} />}
      {sheet && sheet !== 'settings' && sheet !== 'place' && sheet !== 'qibla' && now && (
        <PrayerItemSheet k={sheet} time={hm(now.today.t[sheet], tz)} onClose={() => setSheet(null)} />
      )}
      {!sheet && <Tour id="prayer" ready={!!now} steps={[
        { el: '.pr-place', title: t('Ваш город'), text: t('Нажмите, чтобы сменить город: поиском или по GPS. Сохранённые города — там же, для поездок.') },
        { el: '.pr-list', title: t('Время намазов'), text: PRAYER_NOTIFY ? t('Нажмите на намаз — можно включить уведомление о нём. Внизу — сколько осталось до следующего.') : t('Нажмите на намаз — пояснение о его времени. Внизу — сколько осталось до следующего.') },
        { el: '.pr-big', title: t('Отсчёт до намаза'), text: t('Нажмите на пустое место — список намазов.') },
        { el: '.pr-bar', title: t('Кибла, календарь, настройки'), text: t('Компас на Каабу, время намазов на месяц или год (можно распечатать) и настройки: метод расчёта, время асра, поправки.') },
      ]} />}
    </div>
  )
}
