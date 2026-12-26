import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { kaabaKm, qiblaOf, type Place } from '../../lib/prayer'
import { haptic } from '../../lib/telegram'
import { t } from '../../i18n'

type OrientEv = DeviceOrientationEvent & { webkitCompassHeading?: number }
type ReqPerm = { requestPermission?: () => Promise<'granted' | 'denied'> }

/** Кибла: компас (если в телефоне есть датчик) или направление в градусах от севера */
export function QiblaSheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const q = qiblaOf(place)
  const [head, setHead] = useState<number | null>(null)
  const [needPerm, setNeedPerm] = useState(() => typeof (window.DeviceOrientationEvent as unknown as ReqPerm)?.requestPermission === 'function')
  const aligned = useRef(false)

  useEffect(() => {
    if (needPerm) return
    let got = false
    const on = (e: OrientEv) => {
      let h: number | null = null
      if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading
      else if (e.absolute && e.alpha != null) h = 360 - e.alpha
      if (h == null) return
      got = true
      setHead((prev) => {
        if (prev == null) return h
        // сглаживание и переход через 0/360
        let d = h! - (prev % 360); if (d > 180) d -= 360; if (d < -180) d += 360
        return prev + d * 0.25
      })
    }
    const evAbs = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
    window.addEventListener(evAbs, on as EventListener)
    const tm = setTimeout(() => { if (!got) setHead(null) }, 2500)
    return () => { window.removeEventListener(evAbs, on as EventListener); clearTimeout(tm) }
  }, [needPerm])

  const ask = async () => {
    try {
      const r = await (window.DeviceOrientationEvent as unknown as ReqPerm).requestPermission!()
      if (r === 'granted') setNeedPerm(false)
    } catch { /* нет */ }
  }

  const h = head == null ? 0 : ((head % 360) + 360) % 360
  const diff = head == null ? null : Math.round((((q - h) % 360) + 540) % 360 - 180)
  const ok = diff != null && Math.abs(diff) <= 4
  useEffect(() => { if (ok && !aligned.current) haptic.success(); aligned.current = ok }, [ok])

  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Кибла')} sub={place.name} onClose={onClose} />
      <div className="body pr-qibla">
        <div className={'pr-dial' + (ok ? ' ok' : '')}>
          <div className="pr-dial-rot" style={{ transform: `rotate(${-h}deg)` }}>
            {['С', 'В', 'Ю', 'З'].map((c, i) => <span key={c} className="pr-cardinal" style={{ transform: `rotate(${i * 90}deg) translateY(-118px) rotate(${-i * 90}deg)` }}>{t(c)}</span>)}
            {Array.from({ length: 72 }, (_, i) => <i key={i} className={i % 6 === 0 ? 'major' : ''} style={{ transform: `rotate(${i * 5}deg)` }} />)}
            <div className="pr-kaaba" style={{ transform: `rotate(${q}deg)` }}><span><Icon id="kaaba" /></span></div>
          </div>
          <div className="pr-needle" />
        </div>
        <div className="pr-q-info">
          <b>{Math.round(q)}°</b>
          <span>{t('от севера по часовой стрелке')}</span>
        </div>
        {needPerm ? (
          <button className="bigbtn" onClick={ask}><Icon id="compass" />{t('Включить компас')}</button>
        ) : head == null ? (
          <p className="pr-note">{t('Компас недоступен на этом устройстве. Встаньте лицом на север и повернитесь на {q}° вправо.', { q: Math.round(q) })}</p>
        ) : (
          <p className={'pr-note' + (ok ? ' good' : '')}>{ok ? t('Вы смотрите в сторону Каабы') : diff! > 0 ? t('Повернитесь вправо на {d}°', { d: diff }) : t('Повернитесь влево на {d}°', { d: -diff! })}</p>
        )}
        <p className="pr-note small">{t('До Каабы ≈ {km} км. Держите телефон горизонтально, вдали от металла и магнитов.', { km: kaabaKm(place).toLocaleString('ru-RU') })}</p>
      </div>
    </Sheet>
  )
}
