// Уведомления о намазах. В приложении из магазина/APK — локальные уведомления телефона, без сервера;
// в Telegram — сообщения от бота (lib/prayerBot.ts → функция quran-remind).
// Ставим в расписание ближайшие дни и перестраиваем при каждом изменении настроек и заходе в приложение.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications'
import { inTelegram, isNative, tgWriteAccess } from './telegram'
import { syncBotReminders } from './remindBot'
import { dayTimes, hm, PKEYS, PNAME, usePrayer, ymdIn, type PKey } from './prayer'
import { t } from '../i18n'

export const PRAYER_NOTIFY = isNative || inTelegram
/** В Telegram «со звуком» и «без звука» — обычное и тихое сообщение бота */
export const PRAYER_BOT = !isNative && inTelegram
const BASE = 500 // номера 500–899 — наши
const OURS = (id: number) => id >= BASE && id < 900
const DAYS = 6
const CH_SOUND = 'prayer_sound', CH_QUIET = 'prayer_quiet'

/** Точное время — через «Будильники и напоминания» Android. Право объявлено в APK; из сборки Google Play убрано */
export const EXACT_ALARM = isNative && Capacitor.getPlatform() === 'android' && !import.meta.env.VITE_NO_EXACT_ALARM
export async function exactAllowed(): Promise<boolean> {
  if (!EXACT_ALARM) return false
  try { return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted' } catch { return false }
}
/** Открыть системный переключатель для нашего приложения и перестроить расписание */
export async function askExact(): Promise<void> {
  try { await LocalNotifications.changeExactNotificationSetting() } catch { /* экрана нет — остаётся неточное */ }
  await syncPrayerNotify()
}

export async function syncPrayerNotify() {
  if (PRAYER_BOT) { await syncBotReminders(); return }
  if (!PRAYER_NOTIFY) return
  try {
    const s = usePrayer.getState()
    const pending = await LocalNotifications.getPending()
    const old = pending.notifications.filter((n) => OURS(n.id))
    if (old.length) await LocalNotifications.cancel({ notifications: old.map((n) => ({ id: n.id })) })
    if (!s.place || !PKEYS.some((k) => s.cfg[k].notify !== 'off')) return
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    await LocalNotifications.createChannel({ id: CH_SOUND, name: t('Время намаза'), importance: 4 }).catch(() => {})
    await LocalNotifications.createChannel({ id: CH_QUIET, name: t('Время намаза (без звука)'), importance: 2 }).catch(() => {})
    const exact = await exactAllowed()
    const list: LocalNotificationSchema[] = []
    const now = Date.now()
    const [y, m, d] = ymdIn(s.place.tz)
    for (let i = 0; i < DAYS; i++) {
      const day = dayTimes(s, y, m, d + i)
      if (!day) continue
      PKEYS.forEach((k: PKey, j) => {
        const c = s.cfg[k]
        if (c.notify === 'off') return
        const at = day.t[k].getTime() - c.before * 60000
        if (at <= now) return
        const time = hm(day.t[k], s.place!.tz)
        const title = k === 'sunrise' ? t('Восход — {time}', { time }) : c.before ? t('{name} через {n} мин', { name: PNAME[k], n: c.before }) : t('Время намаза {name}', { name: PNAME[k] })
        const body = k === 'sunrise' ? t('Время фаджра закончилось.') : t('{name} — {time}, {city}', { name: PNAME[k], time, city: s.place!.name })
        list.push({
          id: BASE + i * 10 + j, title, body, schedule: { at: new Date(at), allowWhileIdle: true },
          // true без разрешения заставляет плагин самому открывать «Будильники и напоминания» — просим только кнопкой
          isExactNotification: exact,
          channelId: c.notify === 'sound' ? CH_SOUND : CH_QUIET, extra: { to: '/prayer' },
        } as LocalNotificationSchema)
      })
    }
    if (list.length) await LocalNotifications.schedule({ notifications: list })
  } catch { /* уведомления не критичны */ }
}

export async function askNotifyPermission(): Promise<boolean> {
  if (PRAYER_BOT) return tgWriteAccess() // Telegram: разрешить боту писать вам
  if (!PRAYER_NOTIFY) return false
  try {
    let p = await LocalNotifications.checkPermissions()
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions()
    return p.display === 'granted'
  } catch { return false }
}
