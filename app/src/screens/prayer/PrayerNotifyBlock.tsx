import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { PICON, PKEYS, PNAME, usePrayer, type PKey, type PrayerCfg } from '../../lib/prayer'
import { EXACT_ALARM, PRAYER_BOT, PRAYER_NOTIFY, askExact, askNotifyPermission, exactAllowed, syncPrayerNotify } from '../../lib/prayerNotify'
import { haptic } from '../../lib/telegram'
import { KHATM } from '../../lib/features'
import { t } from '../../i18n'
import { BEFORE, NOTIFY, Seg, Step, clampAdj } from './controls'

/** Коротко о настройке намаза: «Со звуком · за 10 мин» */
function summary(c: PrayerCfg) {
  if (c.notify === 'off') return t('Выключено')
  const how = c.notify === 'sound' ? t('Со звуком') : t('Без звука')
  return how + ' · ' + (c.before ? t('за {n} мин', { n: c.before }) : t('вовремя'))
}

/** Настройки → «Уведомления о намазе»: общий выключатель и всё по каждому намазу в одном месте */
export function PrayerNotifyBlock() {
  const s = usePrayer()
  const [open, setOpen] = useState<PKey | null>(null)
  const [list, setList] = useState(false) // список намазов свёрнут, пока не нажали «Время намаза»
  const [denied, setDenied] = useState(false)
  const [inexact, setInexact] = useState(false) // точные будильники есть, но ещё не разрешены
  useEffect(() => {
    if (!EXACT_ALARM) return
    // вернулись из настроек телефона — проверяем заново
    const check = () => { if (!document.hidden) void exactAllowed().then((ok) => setInexact(!ok)) }
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [])
  if (!PRAYER_NOTIFY) return <p className="pr-note">{t('Уведомления о намазе работают в Telegram и в приложении для телефона.')}</p>
  const count = PKEYS.filter((k) => s.cfg[k].notify !== 'off').length
  const on = count > 0

  const allow = async () => {
    const ok = await askNotifyPermission()
    setDenied(!ok)
    return ok
  }
  const toggle = async () => {
    haptic.tap()
    const cfg = { ...usePrayer.getState().cfg }
    if (on) PKEYS.forEach((k) => { cfg[k] = { ...cfg[k], notify: 'off' } })
    else {
      if (!(await allow())) return
      PKEYS.forEach((k) => { if (k !== 'sunrise') cfg[k] = { ...cfg[k], notify: 'sound' } })
    }
    s.set({ cfg }); void syncPrayerNotify()
  }
  const setCfg = async (k: PKey, p: Partial<PrayerCfg>) => {
    if (p.notify && p.notify !== 'off' && !(await allow())) return
    const cfg = usePrayer.getState().cfg
    s.set({ cfg: { ...cfg, [k]: { ...cfg[k], ...p } } }); void syncPrayerNotify()
  }

  return (
    <>
      <div className="group-t">{t('Уведомления о намазе')}</div>
      <div className="group ps-ng">
        <button className="sitem" role="switch" aria-checked={on} onClick={() => void toggle()}>
          <span className="si ps-si"><Icon id="bell" /></span>
          <span className="t">{on ? t('Уведомления включены') : t('Включить уведомления')}<small className="pr-sub">{PRAYER_BOT ? t('Сообщения от бота в Telegram, когда наступает время') : t('Уведомление на телефоне, когда наступает время')}</small></span>
          <span className={'switch' + (on ? ' on' : '')} />
        </button>
        {on && inexact && (
          <button className="sitem" onClick={() => { haptic.tap(); void askExact().then(() => exactAllowed()).then((ok) => setInexact(!ok)) }}>
            <span className="si ps-si"><Icon id="bell" /></span>
            <span className="t">{t('Разрешить точное время')}<small className="pr-sub">{t('Сейчас уведомление может опоздать на несколько минут. Нажмите и включите переключатель «Будильники и напоминания».')}</small></span>
            <Icon id="right" className="icon chev ps-chev" />
          </button>
        )}
        {on && (
          <button className="sitem" aria-expanded={list} onClick={() => { haptic.tap(); setList(!list) }}>
            <span className="si ps-si"><Icon id="clock" /></span>
            <span className="t">{t('Время намаза')}<small className="pr-sub">{t('Каждый намаз отдельно · включено {n} из {all}', { n: count, all: PKEYS.length })}</small></span>
            <Icon id="right" className={'icon chev ps-chev' + (list ? ' open' : '')} />
          </button>
        )}
        {on && list && PKEYS.map((k) => {
          const c = s.cfg[k]
          const cur = open === k
          return (
            <div key={k} className="ps-pr">
              <button className="sitem" aria-expanded={cur} onClick={() => { haptic.tap(); setOpen(cur ? null : k) }}>
                <span className={'si ps-si' + (c.notify === 'off' ? ' off' : '')}><Icon id={PICON[k]} /></span>
                <span className="t">{PNAME[k]}<small className="pr-sub">{summary(c)}</small></span>
                <Icon id="right" className={'icon chev ps-chev' + (cur ? ' open' : '')} />
              </button>
              {cur && (
                <div className="ps-nf">
                  <Seg v={c.notify} opts={NOTIFY} on={(v) => void setCfg(k, { notify: v })} />
                  {c.notify !== 'off' && (
                    <>
                      <small>{t('Напомнить заранее, минут')}</small>
                      <Seg v={c.before} opts={BEFORE} on={(v) => void setCfg(k, { before: v })} />
                    </>
                  )}
                  <div className="ps-nf-adj"><small>{t('Поправка времени, минут')}</small><Step v={s.adj[k]} on={(v) => { s.set({ adj: { ...s.adj, [k]: clampAdj(v) } }); void syncPrayerNotify() }} /></div>
                </div>
              )}
            </div>
          )
        })}
        {on && KHATM && (
          <button className="sitem" role="switch" aria-checked={s.khatmLine} onClick={() => { s.set({ khatmLine: !s.khatmLine }); void syncPrayerNotify() }}>
            <span className="si ps-si"><Icon id="book" /></span>
            <span className="t">{t('Норма хатма в уведомлении')}<small className="pr-sub">{t('Сколько страниц хатма прочитать после намаза — в том же сообщении')}</small></span>
            <span className={'switch' + (s.khatmLine ? ' on' : '')} />
          </button>
        )}
      </div>
      {denied && <p className="pr-note err">{PRAYER_BOT ? t('Разрешите боту писать вам, иначе сообщения не придут.') : t('Разрешите уведомления в настройках телефона.')}</p>}
    </>
  )
}
