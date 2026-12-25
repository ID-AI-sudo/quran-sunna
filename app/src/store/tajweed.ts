// Прогресс курса таджвида: пройденные уроки и лучший результат проверки.
// Хранится на телефоне и в облаке Telegram (ключ tajweed_v1); при запуске берётся более свежая копия.
import { create } from 'zustand'
import { cloudGetBoth, cloudSet } from '../lib/telegram'
import { registerSyncKeys } from '../lib/account'

const KEY = 'tajweed_v1'

interface TjProgressState {
  /** урок → лучший результат проверки, % (урок без проверки — 100) */
  done: Record<string, number>
  /** последний открытый урок */
  last: string | null
  /** размер текста в уроках: множитель 0.9–1.4 */
  fs: number
  /** прописи (обводка букв пальцем) — дополнительное упражнение, можно выключить */
  write: boolean
  setWrite: (on: boolean) => void
  /** сколько вопросов в упражнении по буквам урока */
  qn: number
  setQn: (n: number) => void
  /** раскрытые модули на карте курса — только пока человек в разделе (не сохраняются): по умолчанию все свёрнуты */
  openMods: string[]
  /** выбранная ступень на карте курса; null — та, где следующий урок */
  lv: string | null
  /** буквы ступени 0 для повторения по интервалам: буква → ступень (0–6) и когда повторить (мс) */
  lt: Record<string, LetterMemo>
  /** ответ по букве: верно — следующая ступень и повтор позже, ошибка — повторить сейчас */
  markLetter: (ch: string, ok: boolean) => void
  setLv: (lv: string) => void
  setOpenMods: (ids: string[]) => void
  setFs: (fs: number) => void
  finish: (lesson: string, score: number) => void
  open: (lesson: string) => void
}

export interface LetterMemo { b: number; d: number }
/** через сколько дней повторить букву на ступени b (как в Memrise: чем лучше знаешь — тем реже) */
const STEP_DAYS = [0, 1, 2, 4, 8, 16, 32]
const DAY = 86400000

const save = (s: Pick<TjProgressState, 'done' | 'last' | 'fs' | 'lv' | 'lt' | 'write' | 'qn'>) => cloudSet(KEY, JSON.stringify({ d: s.done, l: s.last, f: s.fs, v: s.lv, t: s.lt, w: s.write, q: s.qn, _t: Date.now() }))

export const useTajweed = create<TjProgressState>((set, get) => ({
  done: {},
  last: null,
  fs: 1,
  write: true,
  qn: 25,
  setQn: (qn) => { set({ qn }); save({ ...get(), qn }) },
  setWrite: (write) => { set({ write }); save({ ...get(), write }) },
  openMods: [],
  lv: null,
  lt: {},
  markLetter: (ch, ok) => {
    const cur = get().lt[ch]
    const b = ok ? Math.min((cur?.b ?? 0) + 1, STEP_DAYS.length - 1) : 0
    const lt = { ...get().lt, [ch]: { b, d: Date.now() + STEP_DAYS[b] * DAY } }
    set({ lt })
    save({ ...get(), lt })
  },
  setLv: (lv) => { set({ lv }); save({ ...get(), lv }) },
  setOpenMods: (ids) => set({ openMods: ids }),
  setFs: (fs) => { set({ fs }); save({ ...get(), fs }) },
  finish: (lesson, score) => {
    const done = { ...get().done, [lesson]: Math.max(score, get().done[lesson] ?? 0) }
    set({ done })
    save({ ...get(), done })
  },
  open: (lesson) => { set({ last: lesson }); save({ ...get(), last: lesson }) },
}))

// загрузка: из двух копий — более свежая
const parse = (v: string | null) => { try { return v ? (JSON.parse(v) as { d?: Record<string, number>; l?: string | null; f?: number; v?: string | null; t?: Record<string, LetterMemo>; w?: boolean; q?: number; _t?: number }) : null } catch { return null } }
/** Прочитать сохранённый прогресс (при запуске и когда с сервера аккаунта пришли более свежие данные) */
export const loadTajweed = () => cloudGetBoth(KEY).then(({ local, cloud }) => {
  const a = parse(local)
  const b = parse(cloud)
  const v = (b?._t ?? 0) > (a?._t ?? 0) ? b : a
  if (v) useTajweed.setState({ done: v.d ?? {}, last: v.l ?? null, fs: v.f ?? 1, lv: v.v ?? null, lt: v.t ?? {}, write: v.w ?? true, qn: v.q ?? 25 })
})
void loadTajweed()
registerSyncKeys(() => [KEY])

/** Буквы для повторения: сначала те, что пора повторить, затем самые слабые; не больше max */
export function lettersToReview(lt: Record<string, LetterMemo>, max = 6): { due: number; list: string[] } {
  const now = Date.now()
  const all = Object.entries(lt)
  const due = all.filter(([, m]) => m.d <= now).sort((a, b) => a[1].b - b[1].b).map(([c]) => c)
  const weak = all.filter(([, m]) => m.d > now).sort((a, b) => a[1].b - b[1].b || a[1].d - b[1].d).map(([c]) => c)
  return { due: due.length, list: [...due, ...weak].slice(0, max) }
}
