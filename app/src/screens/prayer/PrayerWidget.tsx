import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { hm, PKEYS, PNAME, usePrayer } from '../../lib/prayer'
import { haptic } from '../../lib/telegram'
import { t } from '../../i18n'
import { usePrayerNow } from './usePrayerNow'

/** Сколько осталось: всегда часы:минуты:секунды («1:06:23») — секунды бегут, видно, что отсчёт живой
 *  (раньше «1:06» принимали за минуту и шесть секунд, которые «зависли») */
const left = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

/** Главная: сверху по центру — отсчёт до следующего намаза, под ним шесть плиток со временем начала (текущий — подсвечен).
 *  Нажатие — экран «Время намаза» */
export function PrayerWidget() {
  const nav = useNavigate()
  const place = usePrayer((s) => s.place)
  const { now, t: ts } = usePrayerNow(1000)
  const go = () => { haptic.tap(); nav('/prayer') }
  if (!now || !place) return (
    <button className="pw pw-empty" onClick={go}>
      <Icon id="pin" /><span><b>{t('Время намаза')}</b><small>{t('Выберите город')}</small></span><Icon id="right" className="icon chev" />
    </button>
  )
  return (
    <div className="pw" role="button" tabIndex={0} onClick={go} onKeyDown={(e) => { if (e.key === 'Enter') go() }}>
      <div className="pw-cdl">{t('{name} через', { name: PNAME[now.next.k] })} <b>{left(now.next.at.getTime() - ts)}</b></div>
      <div className="pw-row">
      {PKEYS.map((k) => (
        <div key={k} className={'pw-tile' + (k === now.cur ? ' cur' : '') + (k === now.next.k ? ' next' : '')}>
          <span className="pw-n">{PNAME[k]}</span>
          <b>{hm(now.today.t[k], place.tz)}</b>
          {k === now.cur && (() => {
            const a = now.today.t[k].getTime(), b = now.next.at.getTime()
            const f = b > a ? Math.min(1, Math.max(0, (ts - a) / (b - a))) : 0
            return <span className="pw-bar"><i style={{ width: f * 100 + '%' }} /></span>
          })()}
        </div>
      ))}
      </div>
    </div>
  )
}
