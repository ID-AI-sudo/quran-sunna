// Виджеты Android: приложение заранее считает всё на несколько дней вперёд и отдаёт телефону (плагин Widgets),
// а сами виджеты (android/.../widgets) только показывают нужное на сегодня — работают и когда приложение закрыто.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { useStore } from '../store/settings'
import { khatmToday, useKhatm } from '../store/khatm'
import { dayTimes, hm, PKEYS, PNAME, usePrayer, ymdIn } from './prayer'
import { ayahText, loadSurah, loadSurahs } from './data'
import { dailyAyah } from './daily'
import { hadithOfDay } from './hadith'
import { loadAzkar, MORNING, EVENING } from './azkar'
import { loadWordCards } from './wordCards'
import { dayNum } from './hifz'

interface WidgetsPlugin {
  set(o: { json: string }): Promise<void>
  addListener(e: 'route', cb: (d: { route: string }) => void): Promise<PluginListenerHandle>
}
const Widgets = registerPlugin<WidgetsPlugin>('Widgets')
const ON = Capacitor.getPlatform() === 'android'

/** YYYY-MM-DD по часам телефона — по этой дате виджет выбирает свою запись */
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const addDays = (i: number) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d }

function prayerPart() {
  const s = usePrayer.getState()
  if (!s.place) return null
  const [y, m, d] = ymdIn(s.place.tz)
  const times: { k: string; name: string; hm: string; at: number }[] = []
  for (let i = 0; i < 14; i++) {
    const day = dayTimes(s, y, m, d + i)
    if (day) for (const k of PKEYS) times.push({ k, name: PNAME[k], hm: hm(day.t[k], s.place.tz), at: day.t[k].getTime() })
  }
  return { city: s.place.name, times }
}

async function dailyPart() {
  const surahs = await loadSurahs()
  const out: { date: string; ayah: { ar: string; tr: string; ref: string; route: string }; hadith: { tr: string; ref: string; route: string } | null }[] = []
  for (let i = 0; i < 7; i++) {
    const at = addDays(i)
    const [s, n] = dailyAyah(at).split(':').map(Number)
    const a = (await loadSurah(s))[n - 1]
    const h = await hadithOfDay(at).catch(() => null)
    out.push({
      date: ymd(at),
      ayah: { ar: ayahText(a), tr: a.tr, ref: `${surahs[s - 1].name} · ${s}:${n}`, route: `/read/${s}?a=${n}&from=link` },
      hadith: h ? { tr: h.ru, ref: h.src, route: `/hadith/e/${h.id}` } : null,
    })
  }
  return out
}

function khatmPart() {
  const k = useKhatm.getState()
  if (!k.plan) return null
  const t = khatmToday(k)
  return { date: ymd(new Date()), quota: t.quota, read: t.read, left: t.left, finished: t.finished, rate: t.rate }
}

async function azkarPart() {
  const data = await loadAzkar()
  const today = useStore.getState().today
  const one = (ch: number) => {
    const chapter = data.chapters.find((c) => c.id === ch)
    if (!chapter) return { done: 0, total: 0, route: `/azkar/ch/${ch}` }
    const done = chapter.items.filter((i) => (today.az?.[`${ch}:${i}`] ?? 0) >= data.items[i].rep).length
    return { done, total: chapter.items.length, route: `/azkar/ch/${ch}` }
  }
  return { date: today.d, morning: one(MORNING), evening: one(EVENING) }
}

/** Сколько выученного будет ждать повтора в каждый из ближайших дней */
function reviewPart() {
  const s = useStore.getState()
  const q = Object.values(s.qhifz), h = Object.values(s.hifz), w = Object.values(loadWordCards())
  const base = dayNum()
  return Array.from({ length: 14 }, (_, i) => ({
    date: ymd(addDays(i)),
    quran: q.filter((c) => c.d <= base + i).length,
    hadith: h.filter((c) => c.d <= base + i).length,
    words: w.filter((c) => c.d <= base + i).length,
  }))
}

let last = ''
async function sync() {
  try {
    const [daily, azkar] = await Promise.all([dailyPart().catch(() => null), azkarPart().catch(() => null)])
    const json = JSON.stringify({ prayer: prayerPart(), daily, khatm: khatmPart(), azkar, review: reviewPart() })
    if (json === last) return
    await Widgets.set({ json })
    last = json
  } catch { /* виджеты не критичны */ }
}

let started = false
/** Один раз при запуске: отдавать виджетам свежие данные и открывать раздел, на виджет которого нажали */
export function initWidgets() {
  if (!ON || started) return
  started = true
  void Widgets.addListener('route', ({ route }) => { if (route.startsWith('/')) location.hash = '#' + route })
  let timer: ReturnType<typeof setTimeout> | undefined
  const later = () => { clearTimeout(timer); timer = setTimeout(() => void sync(), 3000) }
  useStore.subscribe(later)
  useKhatm.subscribe(later)
  usePrayer.subscribe(later)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sync(); else later() })
  later()
}
