import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { asrOf, countryName, methodFor, methodOf, METHODS, usePrayer, type PKey } from '../../lib/prayer'
import { PRAYER_NOTIFY, askNotifyPermission, syncPrayerNotify } from '../../lib/prayerNotify'
import { PRAYER, KHATM } from '../../lib/features'
import { haptic } from '../../lib/telegram'
import { useStore } from '../../store/settings'
import { useUi } from '../../store/ui'
import { useKhatm } from '../../store/khatm'
import { BOT_REMIND } from '../../lib/remindBot'
import { REMIND_KEYS } from '../../lib/reminders'
import { t } from '../../i18n'
import { LocationSheet } from './PrayerSettings'
import { Seg } from './controls'
import '../../styles/prayer.css'
import '../../components/RemindAsk.css'

const FIVE: PKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

/** Быстрая настройка времени намаза: город, метод расчёта, время асра, уведомления. Для опросника и окошка после «Что нового» */
export function PrayerSetupBody() {
  const s = usePrayer()
  const khatm = useKhatm((k) => !!k.plan)
  const [loc, setLoc] = useState(false)
  const [all, setAll] = useState(false)
  const m = methodOf(s)
  const own = s.place ? methodFor(s.place.cc) : null
  // сначала метод страны, потом остальные; сразу видно четыре, остальные — по кнопке
  const sorted = [...METHODS.filter((x) => x.id === own), ...METHODS.filter((x) => x.id !== own)]
  const list = all ? sorted : sorted.slice(0, 4).some((x) => x.id === m) ? sorted.slice(0, 4) : [...sorted.slice(0, 3), METHODS.find((x) => x.id === m)!]
  const notifyOn = FIVE.some((k) => s.cfg[k].notify !== 'off')
  const upd = (p: Parameters<typeof s.set>[0]) => { s.set(p); void syncPrayerNotify() }
  const toggleNotify = async () => {
    haptic.tap()
    if (!notifyOn && !(await askNotifyPermission())) return
    const cfg = { ...s.cfg }
    for (const k of FIVE) cfg[k] = { ...cfg[k], notify: notifyOn ? 'off' : 'sound' }
    upd({ cfg })
  }
  return (
    <div className="ps-setup">
      <div className="group-t">{t('Город')}</div>
      <button className="ps-card wide" onClick={() => { haptic.tap(); setLoc(true) }}>
        <span className="ps-ic"><Icon id={s.place?.gps ? 'locate' : 'pin'} /></span>
        <span className="ps-card-t"><b>{s.place?.name ?? t('Выбрать город')}</b><span>{s.place ? (s.place.guess ? t('угадан по часовому поясу — уточните') : countryName(s.place.cc)) : t('Поиском или по GPS')}</span></span>
        <Icon id="right" className="icon chev-s" />
      </button>

      <div className="group-t">{t('По какому расчёту считать')}</div>
      <div className="group">
        {list.map((x) => (
          <button key={x.id} className="sitem" onClick={() => { haptic.tick(); upd({ method: x.id === own ? null : x.id }) }}>
            <span className="t">{x.name}{x.id === own && <small className="pr-sub">{t('метод вашей страны')} · {x.sub}</small>}{x.id !== own && <small className="pr-sub">{x.sub}</small>}</span>
            {x.id === m && <Icon id="check" className="icon pr-chk" />}
          </button>
        ))}
      </div>
      {!all && <button className="dl-link" style={{ marginTop: 8 }} onClick={() => { haptic.tap(); setAll(true) }}>{t('Другие методы')}</button>}

      <div className="group-t">{t('Время асра')}</div>
      <Seg v={asrOf(s)} opts={[['shafi', t('Стандартный')], ['hanafi', t('Ханафитский')]]} on={(v) => upd({ asr: v })} />

      {PRAYER_NOTIFY && (
        <>
          <div className="group-t">{t('Уведомления')}</div>
          <div className="group">
            <button className="sitem" onClick={() => void toggleNotify()}>
              <span className="t">{t('Сообщать о каждом намазе')}<small className="pr-sub">{KHATM && khatm ? t('В том же сообщении — сколько страниц хатма прочитать после намаза') : t('Время каждого намаза можно настроить отдельно на экране «Время намаза»')}</small></span>
              <span className={'switch' + (notifyOn ? ' on' : '')} />
            </button>
          </div>
        </>
      )}
      {loc && <LocationSheet onClose={() => setLoc(false)} />}
    </div>
  )
}

/** Окошко после «Что нового» (один раз): «Настроить время намаза?» — сейчас или позже */
export function PrayerAsk() {
  const st = useStore()
  const news = useUi((u) => u.news)
  // город уже выбран (в опроснике, на экране намаза или в другой копии приложения) — спрашивать незачем
  const placed = usePrayer((p) => !!p.place && !p.place.guess)
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  // сначала знакомство с приложением, вопрос про перевод хадисов и окошко «Включить напоминания?» (не два окна разом)
  const remWait = BOT_REMIND && !st.remAsked && !REMIND_KEYS.some((k) => st.rem[k].on)
  const settled = (st.obSeen || st.obDone) && st.hdAsked && !remWait
  useEffect(() => {
    if (!PRAYER || !st.hydrated || st.prAsked || placed || !settled || news) return
    const id = setTimeout(() => setReady(true), 2500)
    return () => clearTimeout(id)
  }, [st.hydrated, st.prAsked, placed, settled, news])
  if (!PRAYER || (st.prAsked && !open) || (placed && !open) || !ready) return null
  const later = () => { haptic.tap(); st.set({ prAsked: true }); setOpen(false); setReady(false) }
  if (open) return (
    <Sheet onClose={later} tall>
      <SheetHead title={t('Время намаза')} sub={t('Настройка')} onClose={later} />
      <div className="body pr-set">
        <PrayerSetupBody />
        <button className="bigbtn" style={{ marginTop: 16 }} onClick={() => { haptic.success(); st.set({ prAsked: true }); setOpen(false); setReady(false) }}>{t('Готово')}</button>
      </div>
    </Sheet>
  )
  return (
    <div className="ra-back" role="dialog" aria-modal="true" aria-label={t('Время намаза')}>
      <div className="ra-card">
        <div className="ra-ic" aria-hidden>🕌</div>
        <h3>{t('Настроить время намаза?')}</h3>
        <p>{t('Выберите город и метод расчёта — время намазов появится на главной.')}{PRAYER_NOTIFY ? ' ' + t('Можно сразу включить уведомления о каждом намазе.') : ''}</p>
        <p className="ra-small">{t('Позже — на главной: нажмите на плитки времени намаза.')}</p>
        <button className="bigbtn" onClick={() => { haptic.tap(); setOpen(true); st.set({ prAsked: true }) }}>{t('Настроить сейчас')}</button>
        <button className="bigbtn ghost" onClick={later}>{t('Позже')}</button>
      </div>
    </div>
  )
}
