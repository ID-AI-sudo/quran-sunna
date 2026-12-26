// Уведомления о намазе в Telegram: телефон сам считает время намазов на ближайшие дни и отправляет боту список
// «когда что прислать» (вместе с остальными напоминаниями, lib/remindBot.ts). Бот присылает одно сообщение на намаз;
// если идёт хатм — в том же сообщении часть дневной нормы («≈ 4 стр. после этого намаза»), отдельных сообщений нет.
import { dayTimes, hm, PKEYS, usePrayer, ymdIn, type PKey } from './prayer'
import { khatmToday, useKhatm } from '../store/khatm'
import { KHATM } from './features'

const DAYS = 7
const FIVE: PKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

/** [когда прислать (мс), намаз, «12:45», заранее мин, без звука, страниц хатма (0 — нет)] */
export type PrayerBotItem = [number, PKey, string, number, 0 | 1, number]
/** test — открыта тестовая версия: кнопка в сообщении ведёт туда же */
export interface PrayerBotPayload { city: string; items: PrayerBotItem[]; test: boolean }

export function prayerBotPayload(): PrayerBotPayload | null {
  const s = usePrayer.getState()
  if (!s.place || !PKEYS.some((k) => s.cfg[k].notify !== 'off')) return null
  const now = Date.now()
  const kh = useKhatm.getState()
  const khatm = KHATM && s.khatmLine && kh.plan && kh.pos < 604 ? khatmToday(kh) : null
  const [y, m, d] = ymdIn(s.place.tz)
  const items: PrayerBotItem[] = []
  for (let i = 0; i < DAYS; i++) {
    const day = dayTimes(s, y, m, d + i)
    if (!day) continue
    // норма хатма на этот день, поровну на пять намазов: сегодня — то, что осталось, на оставшиеся намазы
    const left5 = FIVE.filter((k) => i > 0 || day.t[k].getTime() > now).length
    const need = !khatm ? 0 : i === 0 ? Math.max(0, khatm.quota - khatm.read) : khatm.quota
    const per = khatm && left5 ? Math.ceil(need / (i === 0 ? left5 : 5)) : 0
    for (const k of PKEYS) {
      const c = s.cfg[k]
      if (c.notify === 'off') continue
      const at = day.t[k].getTime() - c.before * 60000
      if (at <= now) continue
      items.push([at, k, hm(day.t[k], s.place.tz), c.before, c.notify === 'push' ? 1 : 0, FIVE.includes(k) ? per : 0])
    }
  }
  return { city: s.place.name, items: items.slice(0, 60), test: location.pathname.includes('/test/') }
}
