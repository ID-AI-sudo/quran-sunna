import { useEffect, useState } from 'react'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { APPLE_ON, EMAIL_ON, GOOGLE_ON, deleteAccount, isCancel, lastNativeError, makeLinkCode, redeemLinkCode, sendCode, signInTelegram, signInApple, signInGoogle, signOut, syncNow, useAccount, verifyCode } from '../../lib/account'
import { haptic, inTelegram } from '../../lib/telegram'
import { TG_LOGIN } from '../../lib/features'
import { t } from '../../i18n'

/** Текст ошибки для человека и для нас (если пришлёт скриншот) */
/** Понятная причина ошибки входа по-русски (технические подробности — только в конце, мелко, для нас) */
export function errText(e: unknown) {
  const m = [String((e as Error)?.message ?? e), lastNativeError].join(' ')
  if (/telegram:/.test(m)) return t('Telegram не подтвердил вход. Закройте приложение и откройте его заново из бота, затем попробуйте ещё раз.') + ' (' + m.replace(/.*telegram:/, '').trim().slice(0, 20) + ')'
  if (/bad code/.test(m)) return t('Код не подошёл: проверьте цифры. Код действует 10 минут — если прошло больше, покажите новый.')
  if (/rate|too many|seconds/i.test(m)) return t('Слишком много попыток. Подождите минуту и попробуйте снова.')
  if (/network|fetch|timeout|timed out|unable to resolve|internet|offline|failed to connect/i.test(m)) return t('Нет связи с интернетом. Проверьте подключение и попробуйте снова.')
  if (/no credential|no account|NoCredential|account not found/i.test(m)) return t('На телефоне нет аккаунта Google. Добавьте его: Настройки телефона → Аккаунты → Добавить аккаунт → Google, затем попробуйте снова.')
  if (/Unable to display URL|ActivityNotFound/i.test(m)) return t('Не удалось открыть браузер для входа. Проверьте, что на телефоне включён Chrome или выбран браузер по умолчанию.')
  if (/clientId|developer console|DEVELOPER_ERROR|10:|invalid_client|audience|nonce/i.test(m)) return t('Ошибка настройки входа в приложении. Мы уже работаем над этим — попробуйте позже.')
  if (/expired|invalid.*(code|otp|token)/i.test(m)) return t('Код устарел или введён неверно. Запросите новый.')
  return t('Что-то пошло не так. Попробуйте ещё раз чуть позже.') + ' (' + m.trim().slice(0, 80) + ')'
}

const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000)
  return m < 1 ? t('только что') : m < 60 ? t('{n} мин назад', { n: m }) : m < 1440 ? t('{n} ч назад', { n: Math.round(m / 60) }) : new Date(ms).toLocaleDateString()
}

/** Карточка в профиле: войти, чтобы прогресс хранился в аккаунте, или кто вошёл и когда сохранено */
export function AccountCard() {
  const a = useAccount()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState(false)
  if (!a.signedIn && inTelegram && !TG_LOGIN) return null // в Telegram войти пока нечем (вход через Telegram — только в тесте)
  if (!a.signedIn && inTelegram) return ( // в Telegram вход идёт сам; если не вышло — кнопка повторить и вход по коду
    <>
      <button className="qh-cur acc-card" disabled={busy} onClick={async () => {
        haptic.tap(); setBusy(true)
        try { await signInTelegram() } catch (e) { alert(errText(e)) } finally { setBusy(false) }
      }}>
        <span className="si" style={{ background: 'var(--emerald)', width: 36, height: 36, borderRadius: 12, display: 'grid', placeItems: 'center', color: '#fff' }}><Icon id="cloud" /></span>
        <div className="t"><b>{busy ? t('Вхожу…') : t('Сохранять прогресс в аккаунте')}</b><span>{t('Вход через Telegram — без пароля и почты')}</span></div>
        <Icon id="right" />
      </button>
    </>
  )
  if (!a.signedIn) return (
    <>
      <button className="qh-cur acc-card" disabled={busy} onClick={async () => {
        haptic.tap()
        setOpen(true) // выбор: Google / Apple / код с другого устройства
      }}>
        <span className="si" style={{ background: 'var(--emerald)', width: 36, height: 36, borderRadius: 12, display: 'grid', placeItems: 'center', color: '#fff' }}><Icon id="cloud" /></span>
        <div className="t">
          <b>{t('Войти в аккаунт')}</b>
          <span>{t('Прогресс сохранится в аккаунте: не потеряется при переустановке и будет на всех ваших устройствах')}</span>
        </div>
        <Icon id="right" />
      </button>
      {open && <SignInSheet onClose={() => setOpen(false)} />}
    </>
  )
  return (
    <section className="pf-card acc-card">
      <div className="pf-ch"><b>{t('Аккаунт')}</b>{!inTelegram && <button onClick={() => { haptic.tap(); if (confirm(t('Выйти из аккаунта? Прогресс останется на этом устройстве и в аккаунте.'))) void signOut() }}>{t('Выйти')}</button>}</div>
      <div className="pf-kv"><span>{a.email ? t('Почта') : t('Вход')}</span><b>{a.email ?? t('через Telegram')}</b></div>
      <div className="pf-kv">
        <span>{t('Прогресс')}</span>
        <b>{busy ? t('сохраняю…') : a.pending ? t('ждёт отправки') : a.last ? t('сохранён {ago}', { ago: ago(a.last) }) : t('сохраняется')}</b>
      </div>
      <button className="pf-go" disabled={busy} onClick={async () => { haptic.tap(); setBusy(true); try { await syncNow() } finally { setBusy(false) } }}>
        <Icon id="repeat" />{t('Сохранить сейчас')}<Icon id="right" />
      </button>
      {TG_LOGIN && <button className="pf-go" onClick={() => { haptic.tap(); setLink(true) }}>
        <Icon id="link" />{inTelegram ? t('Связать с приложением на телефоне') : t('Связать с Telegram или другим устройством')}<Icon id="right" />
      </button>}
      {link && <LinkSheet onClose={() => setLink(false)} />}
      <button className="dl-link acc-del" disabled={busy} onClick={async () => {
        haptic.tap()
        if (!confirm(t('Удалить аккаунт? С сервера будут стёрты ваш аккаунт и сохранённый в нём прогресс. Это нельзя отменить. На этом устройстве прогресс останется.'))) return
        setBusy(true)
        try { await deleteAccount(); alert(t('Аккаунт удалён.')) } catch { alert(t('Не удалось удалить аккаунт. Проверьте интернет и попробуйте снова.')) } finally { setBusy(false) }
      }}>{t('Удалить аккаунт')}</button>
    </section>
  )
}

/** Вход: Google или почта → код из письма */
function SignInSheet({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const [link, setLink] = useState(false)

  const run = async (f: () => Promise<void>, fail: string) => {
    setBusy(true); setErr('')
    try { await f() } catch (e) {
      if (isCancel(e)) return // окно входа закрыли сами
      setErr(fail + ' ' + errText(e))
      haptic.tap()
    } finally { setBusy(false) }
  }
  const send = () => run(async () => { await sendCode(email); setStep('code'); haptic.success() }, t('Не удалось отправить письмо. Проверьте адрес.'))
  const verify = () => run(async () => { await verifyCode(email, code); haptic.success(); onClose() }, t('Код не подошёл. Проверьте его или запросите новый.'))

  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Вход в аккаунт')} sub={t('Чтобы прогресс не терялся')} onClose={onClose} />
      <div className="body">
        {GOOGLE_ON && !inTelegram && step === 'email' && (
          <>
            <button className="bigbtn acc-google" disabled={busy} onClick={() => run(async () => { await signInGoogle(); onClose() }, t('Не удалось войти через Google.'))}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
              {t('Войти через Google')}
            </button>
            {APPLE_ON && (
              <button className="bigbtn acc-apple" disabled={busy} onClick={() => run(async () => { await signInApple(); onClose() }, t('Не удалось войти через Apple.'))}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.4-.6 3.1-1.5z"/></svg>
                {t('Войти через Apple')}
              </button>
            )}
            {EMAIL_ON && <div className="acc-or"><span>{t('или по почте')}</span></div>}
          </>
        )}
        {TG_LOGIN && step === 'email' && <button className="dl-link" style={{ marginTop: 12 }} disabled={busy} onClick={() => setLink(true)}>{t('Войти по коду из Telegram или с другого устройства')}</button>}
        {link && <LinkSheet onClose={() => { setLink(false); onClose() }} enterOnly />}
        {!EMAIL_ON ? null : step === 'email' ? (
          <>
            <div className="fld"><label>{t('Почта')}</label>
              <input className="acc-in" type="email" inputMode="email" autoComplete="email" value={email} placeholder="name@mail.ru"
                onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && okEmail && !busy) void send() }} />
            </div>
            <p className="hz-how" style={{ margin: '0 0 12px' }}>{t('Пришлём письмо с кодом из 6 цифр. Пароль не нужен.')}</p>
            <button className="bigbtn" disabled={!okEmail || busy} onClick={send}>{busy ? t('Отправляю…') : t('Получить код')}</button>
          </>
        ) : (
          <>
            <p className="hz-how" style={{ margin: '0 0 12px' }}>{t('Код отправлен на {email}. Если письма нет — проверьте папку «Спам».', { email: email.trim() })}</p>
            <div className="fld"><label>{t('Код из письма')}</label>
              <input className="acc-in code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} placeholder="123456"
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter' && code.length >= 6 && !busy) void verify() }} />
            </div>
            <button className="bigbtn" disabled={code.length < 6 || busy} onClick={verify}>{busy ? t('Проверяю…') : t('Войти')}</button>
            <button className="dl-link" style={{ marginTop: 10 }} disabled={busy} onClick={() => { setStep('email'); setCode(''); setErr('') }}>{t('Другая почта или новый код')}</button>
          </>
        )}
        {err && <p className="acc-err">{err}</p>}
      </div>
    </Sheet>
  )
}

/** Можно ли войти здесь (в Telegram — только по почте, и то когда включена) */
export const canSignIn = () => (GOOGLE_ON && !inTelegram) || APPLE_ON || EMAIL_ON || (inTelegram && TG_LOGIN)

/** Шаг анкеты: войти сразу, чтобы прогресс сохранялся (или вернуть прежний, если уже пользовались) */
export function AccountStep() {
  const a = useAccount()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(false)
  const go = async (f: () => Promise<void>) => {
    haptic.tap(); setBusy(true); setErr('')
    try { await f(); haptic.success() } catch (e) { if (!isCancel(e)) setErr(errText(e)) } finally { setBusy(false) }
  }
  const [link, setLink] = useState(false)
  if (a.signedIn) return (
    <>
      <div className="acc-ob-done"><Icon id="check" /><div><b>{inTelegram ? t('Прогресс сохраняется в аккаунте Telegram') : t('Вы вошли')}</b><span>{a.email ?? t('через Telegram')}</span></div></div>
      {inTelegram && TG_LOGIN && <button className="dl-link" style={{ marginTop: 12 }} onClick={() => setLink(true)}>{t('Уже пользуетесь приложением на телефоне? Связать по коду')}</button>}
      {link && <LinkSheet onClose={() => setLink(false)} />}
    </>
  )
  return (
    <div className="acc-ob">
      {GOOGLE_ON && !inTelegram && (
        <button className="bigbtn acc-google" disabled={busy} onClick={() => go(signInGoogle)}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>
          {busy ? t('Открываю Google…') : t('Войти через Google')}
        </button>
      )}
      {APPLE_ON && (
        <button className="bigbtn acc-apple" disabled={busy} onClick={() => go(signInApple)}>{t('Войти через Apple')}</button>
      )}
      {inTelegram && TG_LOGIN && (
        <button className="bigbtn" disabled={busy} onClick={() => go(signInTelegram)}>{busy ? t('Вхожу…') : t('Сохранять прогресс через Telegram')}</button>
      )}
      {EMAIL_ON && <button className="dl-link" style={{ marginTop: 10 }} onClick={() => setOpen(true)}>{t('Войти по почте')}</button>}
      {TG_LOGIN && <button className="dl-link" style={{ marginTop: 12 }} onClick={() => setLink(true)}>{t('Уже пользуетесь приложением на другом устройстве? Войти по коду')}</button>}
      {link && <LinkSheet onClose={() => setLink(false)} enterOnly />}
      {err && <p className="acc-err">{err}</p>}
      {open && <SignInSheet onClose={() => setOpen(false)} />}
    </div>
  )
}

/** Связать устройства: показать код (здесь уже вошли) или ввести код с другого устройства */
function LinkSheet({ onClose, enterOnly }: { onClose: () => void; enterOnly?: boolean }) {
  const a = useAccount()
  const [code, setCode] = useState('')
  const [mine, setMine] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [left, setLeft] = useState(0)
  useEffect(() => { if (!left) return; const id = setTimeout(() => setLeft((n) => Math.max(0, n - 1)), 1000); return () => clearTimeout(id) }, [left])
  const show = async () => {
    haptic.tap(); setBusy(true); setErr('')
    try { setMine(await makeLinkCode()); setLeft(600) } catch (e) { setErr(errText(e)) } finally { setBusy(false) }
  }
  const enter = async () => {
    haptic.tap(); setBusy(true); setErr('')
    try { await redeemLinkCode(code); haptic.success(); alert(t('Готово! Устройства связаны: прогресс общий.')); onClose() } catch (e) { setErr(errText(e)); haptic.tap() } finally { setBusy(false) }
  }
  const canShow = a.signedIn && !enterOnly
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Связать устройства')} sub={t('Один прогресс в Telegram и в приложении на телефоне')} onClose={onClose} />
      <div className="body">
        {canShow && (
          <>
            <p className="hz-how" style={{ margin: '0 0 12px' }}>{inTelegram
              ? t('Откройте приложение на телефоне → Профиль → Аккаунт → «Связать» → «Ввести код» и введите этот код.')
              : t('Откройте приложение в Telegram → Профиль → Аккаунт → «Связать с приложением на телефоне» → «Ввести код» и введите этот код.')}</p>
            {mine && left > 0 ? (
              <div className="acc-code"><b>{mine.slice(0, 3)} {mine.slice(3)}</b><span>{t('Действует ещё {m}:{s}', { m: Math.floor(left / 60), s: String(left % 60).padStart(2, '0') })}</span></div>
            ) : (
              <button className="bigbtn" disabled={busy} onClick={show}>{busy ? t('Создаю код…') : mine ? t('Показать новый код') : t('Показать код')}</button>
            )}
            <div className="acc-or"><span>{t('или')}</span></div>
          </>
        )}
        <p className="hz-how" style={{ margin: '0 0 12px' }}>{t('Код есть на другом устройстве? Введите его здесь — войдёте в тот же аккаунт, прогресс с этого устройства добавится к нему.')}</p>
        <div className="fld"><label>{t('Код из 6 цифр')}</label>
          <input className="acc-in code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} placeholder="123 456"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(e) => { if (e.key === 'Enter' && code.length === 6 && !busy) void enter() }} />
        </div>
        <button className={canShow ? 'bigbtn ghost' : 'bigbtn'} disabled={code.length !== 6 || busy} onClick={enter}>{busy ? t('Проверяю…') : t('Ввести код')}</button>
        {err && <p className="acc-err">{err}</p>}
      </div>
    </Sheet>
  )
}
