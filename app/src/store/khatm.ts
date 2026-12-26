// Хатм — чтение Корана целиком по плану (docs/idea-khatm-planner.md).
// Своя закладка: обычное чтение её не сдвигает, страницы отмечает сам человек (при выходе из чтения приложение спрашивает).
// Хранится на телефоне и в облаке/аккаунте (ключ khatm_v1); при запуске берётся более свежая копия.
import { create } from 'zustand'
import { cloudGetBoth, cloudSet } from '../lib/telegram'
import { registerSyncKeys } from '../lib/account'
import { dayStr } from './settings'

const KEY = 'khatm_v1'
export const PAGES = 604
const DAY = 86400000

export interface KhatmPlan {
  /** день начала и день окончания (включительно), «ГГГГ-ММ-ДД» */
  start: string
  end: string
  /** с какой страницы начали (обычно 1) */
  from: number
}

interface KhatmState {
  plan: KhatmPlan | null
  /** последняя прочитанная (отмеченная) страница; from - 1 — ещё ничего */
  pos: number
  /** позиция на начало сегодняшнего дня — от неё считается норма дня */
  day: { d: string; pos: number }
  /** завершённых хатмов */
  done: number
  begin: (days: number, from: number) => void
  /** отметить прочитанное до страницы p (включительно) */
  mark: (p: number) => void
  /** сдвинуть дату окончания так, чтобы норма была как в начале плана */
  shiftEnd: () => void
  stop: () => void
}

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / DAY)
export const addDays = (d: string, n: number) => dayStr(new Date(Date.parse(d + 'T12:00') + n * DAY))

const save = (s: Pick<KhatmState, 'plan' | 'pos' | 'day' | 'done'>) =>
  cloudSet(KEY, JSON.stringify({ p: s.plan, o: s.pos, y: s.day, n: s.done, _t: Date.now() }))

/** Позиция на начало сегодняшнего дня: наступил новый день — запоминаем, откуда начали сегодня */
const today = (s: Pick<KhatmState, 'day' | 'pos'>) => (s.day.d === dayStr() ? s.day : { d: dayStr(), pos: s.pos })

export const useKhatm = create<KhatmState>((set, get) => ({
  plan: null,
  pos: 0,
  day: { d: '', pos: 0 },
  done: 0,
  begin: (days, from) => {
    const start = dayStr()
    const plan = { start, end: addDays(start, Math.max(1, days) - 1), from }
    const st = { plan, pos: from - 1, day: { d: start, pos: from - 1 } }
    set(st); save({ ...get(), ...st })
  },
  mark: (p) => {
    const s = get()
    if (!s.plan) return
    const pos = Math.max(s.plan.from - 1, Math.min(PAGES, p))
    const day = today(s)
    if (pos >= PAGES) {
      // хатм завершён: счётчик +1, план закрыт (поздравление показывает экран хатма)
      const st = { pos: PAGES, day, done: s.done + 1 }
      set(st); save({ ...get(), ...st }); return
    }
    set({ pos, day }); save({ ...get(), pos, day })
  },
  shiftEnd: () => {
    const s = get()
    if (!s.plan) return
    const total = PAGES - s.plan.from + 1
    const rate = total / (daysBetween(s.plan.start, s.plan.end) + 1)
    const end = addDays(dayStr(), Math.max(1, Math.ceil((PAGES - s.pos) / rate)) - 1)
    const plan = { ...s.plan, end }
    set({ plan }); save({ ...get(), plan })
  },
  stop: () => { const st = { plan: null, pos: 0, day: { d: '', pos: 0 } }; set(st); save({ ...get(), ...st }) },
}))

/** Что на сегодня: норма, сколько уже, до какой страницы читать, отставание */
export function khatmToday(s: Pick<KhatmState, 'plan' | 'pos' | 'day'>) {
  const plan = s.plan!
  const d0 = today(s)
  const left = PAGES - d0.pos // осталось на начало дня
  const daysLeft = Math.max(1, daysBetween(dayStr(), plan.end) + 1)
  const quota = Math.min(left, Math.ceil(left / daysLeft))
  const read = Math.max(0, s.pos - d0.pos)
  const target = Math.min(PAGES, d0.pos + quota)
  const total = PAGES - plan.from + 1
  const allDays = daysBetween(plan.start, plan.end) + 1
  const rate = Math.ceil(total / allDays) // норма по первоначальному плану
  const overdue = daysBetween(plan.end, dayStr()) > 0 // срок прошёл, а хатм не закончен
  return { quota, read, target, left: PAGES - s.pos, daysLeft, rate, overdue, grown: quota > rate * 1.25 && quota - rate >= 2, finished: s.pos >= PAGES }
}

// загрузка: из двух копий — более свежая
type Saved = { p?: KhatmPlan | null; o?: number; y?: { d: string; pos: number }; n?: number; _t?: number }
const parse = (v: string | null): Saved | null => { try { return v ? JSON.parse(v) : null } catch { return null } }
export const loadKhatm = () => cloudGetBoth(KEY).then(({ local, cloud }) => {
  const a = parse(local), b = parse(cloud)
  const v = (b?._t ?? 0) > (a?._t ?? 0) ? b : a
  if (v) useKhatm.setState({ plan: v.p ?? null, pos: v.o ?? 0, day: v.y ?? { d: '', pos: 0 }, done: v.n ?? 0 })
})
void loadKhatm()
registerSyncKeys(() => [KEY])

// ----- сессия чтения: какие страницы открывали с места хатма (спросить при выходе из чтения) -----
interface KhatmSession { max: number; set: (p: number) => void; clear: () => void }
export const useKhatmSession = create<KhatmSession>((set) => ({ max: 0, set: (p) => set((s) => ({ max: Math.max(s.max, p) })), clear: () => set({ max: 0 }) }))
