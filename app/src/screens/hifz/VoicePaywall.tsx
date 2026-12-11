import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { VOICE_PLANS, VOICE_SUB_DAY } from '../../lib/voicePlans'
import { createInvoice, type VoiceAccessInfo } from '../../lib/voiceApi'
import { canPayStars, haptic, payInvoice } from '../../lib/telegram'
import { useVoiceAccess } from '../../store/voiceAccess'
import { t, locale } from '../../i18n'

const date = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })

/** Что осталось у человека — одной строкой (пустая, пока платный доступ не включён или ответа ещё нет) */
export function accessNote(a: VoiceAccessInfo): string {
  if (!a.paywall || a.vip) return ''
  const sub = a.sub_until && new Date(a.sub_until) > new Date()
  if (sub) return t('Доступ до {date} · сегодня осталось проверок: {n}', { date: date(a.sub_until!), n: a.day_left ?? 0 }) + (a.credits ? t(' · в пакете: {credits}', { credits: a.credits }) : '')
  if (a.credits) return t('Проверок в пакете: {credits}', { credits: a.credits })
  if (a.free_left) return t('Бесплатных проверок осталось: {free_left}', { free_left: a.free_left })
  return ''
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Окно «оформите подписку»: что осталось, тарифы, оплата звёздами Telegram. В браузере и в магазинных приложениях оплата подключается позже */
export function VoicePaywall({ onClose }: { onClose: () => void }) {
  const a = useVoiceAccess((s) => s.info)
  const note = accessNote(a)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const stars = canPayStars()

  const buy = async (id: string) => {
    haptic.tap()
    setBusy(id); setMsg('')
    try {
      const st = await payInvoice(await createInvoice(id))
      if (st === 'paid' || st === 'pending') {
        setMsg(t('Оплата прошла — подключаю проверки…'))
        // бот начисляет по сообщению от Telegram — это занимает секунды
        for (let i = 0; i < 10; i++) { await wait(1500); await useVoiceAccess.getState().load(); const n = useVoiceAccess.getState().info; if (n.can) break }
        if (useVoiceAccess.getState().info.can) { onClose(); return }
        setMsg(t('Оплата получена. Начисление задерживается — закройте окно и зайдите чуть позже.'))
      } else if (st === 'failed') setMsg(t('Оплата не прошла. Попробуйте ещё раз.'))
    } catch (e) { setMsg((e as Error).message || t('Не удалось открыть оплату')) }
    finally { setBusy('') }
  }

  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Проверка голосом')} sub={note || t('Бесплатные проверки закончились')} onClose={onClose} />
      <div className="hz-pay">
        <p className="hz-pay-lead"><Icon id="lock" />{t('Приложение слушает, как вы читаете наизусть, и показывает ошибки в каждом слове. Чтобы продолжить, выберите пакет или доступ на месяц.')}</p>
        <div className="hz-pay-list">
          {VOICE_PLANS.map((p) => (
            <div key={p.id} className={'hz-pay-card' + (p.id === 'month' ? ' main' : '')}>
              <div><b>{p.title}</b><small>{p.desc}</small></div>
              <button className="hz-pay-buy" disabled={!stars || !!busy} onClick={() => buy(p.id)}>{busy === p.id ? '…' : `${p.stars} ⭐`}</button>
            </div>
          ))}
        </div>
        {msg && <p className="hz-pay-msg">{msg}</p>}
        <p className="hz-pay-note">{stars ? t('Оплата звёздами Telegram. Вопросы по оплате и возврат — в боте, команда /paysupport. ') : t('Оплата сейчас доступна в Telegram; в браузере и в приложении из магазина — скоро. ')}{t('Системное распознавание речи (в настройках проверки голосом) работает бесплатно, но менее точно, особенно по-арабски. По доступу на месяц — до {VOICE_SUB_DAY} проверок в день.', { VOICE_SUB_DAY })}</p>
        <button className="bigbtn" onClick={onClose}>{t('Закрыть')}</button>
      </div>
    </Sheet>
  )
}
