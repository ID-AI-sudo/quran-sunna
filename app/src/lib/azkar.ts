// Раздел «Азкары» (Крепость мусульманина): данные из public/data/azkar.json (см. scripts/build-azkar.py)
import { DATA_BASE, dataUrl } from './data'
import { cachedJson, dataKey } from './net'
import type { AzkarItem, AzkarChapter, AzkarCategory, AzkarData } from '../types/azkar'
import { currentLang, t as tx } from '../i18n'
export type { AzkarItem, AzkarChapter, AzkarCategory, AzkarData }

// версия файла азкаров — увеличиваем при пересборке azkar.json, чтобы телефоны не держали старую копию
export const AZKAR_VERSION = 10
let cache: Promise<AzkarData> | null = null
// языки, на которых есть перевод азкаров (public/data/azkar-<язык>.json, scripts/build-azkar-lang.py); остальные — по-русски.
// ar — без перевода: только арабский текст, названия глав и источники по-арабски
const AZKAR_LANGS = ['en', 'ar']
interface AzkarLang { categories: Record<string, string>; chapters: Record<string, string>; items: Record<string, { tr: string; ref: string }> }
export function loadAzkar(): Promise<AzkarData> {
  if (!cache) {
    const base = cachedJson<AzkarData>(dataKey(`azkar.json?v=${AZKAR_VERSION}`), `${DATA_BASE}azkar.json?v=${AZKAR_VERSION}`)
    const lang = currentLang()
    cache = !AZKAR_LANGS.includes(lang) ? base : Promise.all([base, cachedJson<AzkarLang>(dataKey(`azkar-${lang}.json?v=${AZKAR_VERSION}`), dataUrl(`azkar-${lang}.json?v=${AZKAR_VERSION}`)).catch(() => null)])
      .then(([d, o]) => !o ? d : {
        categories: d.categories.map((c) => ({ ...c, name: o.categories[c.id] ?? c.name })),
        chapters: d.chapters.map((c) => ({ ...c, name: o.chapters[c.id] ?? c.name })),
        items: Object.fromEntries(Object.entries(d.items).map(([k, it]) => [k, lang === 'ar' ? { ...it, ru: '', ref: o.items[k]?.ref || it.ref } : o.items[k] ? { ...it, ru: o.items[k].tr || it.ru, ref: o.items[k].ref || it.ref } : it])),
      })
    cache.catch(() => { cache = null })
  }
  return cache
}

// ---------- «Ежедневные» ----------
export const MORNING = 27
export const EVENING = 28
export const ISTIKHARA = 26

/** Главное на каждый день */
export const DAILY_MAIN: { ch: number; title: string; hint: string; icon: string }[] = [
  { ch: MORNING, title: tx('Утренние азкары'), hint: tx('После утреннего намаза до восхода'), icon: 'sun' },
  { ch: EVENING, title: tx('Вечерние азкары'), hint: tx('После послеполуденного намаза до заката'), icon: 'moon' },
  { ch: 25, title: tx('После намаза'), hint: tx('После приветствия в конце молитвы'), icon: 'hands' },
  { ch: 29, title: tx('Перед сном'), hint: tx('Когда ложитесь спать'), icon: 'bed' },
  { ch: 1, title: tx('При пробуждении'), hint: tx('Как только проснулись'), icon: 'sunrise' },
  { ch: 26, title: tx('Дуа истихара'), hint: tx('Когда предстоит выбор в важном деле'), icon: 'compass' },
]

/** Понятные названия для некоторых глав (в книге они сформулированы описательно) */
const TITLES: Record<number, string> = { 26: tx('Дуа истихара') }
export const chapterTitle = (c: AzkarChapter) => TITLES[c.id] ?? c.name
/** Короткие мольбы, которые встречаются в течение дня */
export const DAILY_ROUTINE: number[] = [10, 11, 70, 71, 13, 14, 6, 7, 2, 8, 9]

/** Какие азкары сейчас актуальнее: утренние — до 15:00, вечерние — после */
export const nowIsMorning = () => new Date().getHours() < 15

// иконки групп
export const CATEGORY_ICON: Record<number, string> = {
  1: 'sunrise', 2: 'home', 3: 'cup', 4: 'heart', 5: 'compass', 6: 'hands', 7: 'star', 8: 'kaaba', 9: 'users', 10: 'cloud', 11: 'leaf',
}

/** Короткий заголовок азкара для списков: начало перевода */
export function snippet(text: string, n = 110) {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t
}

export const timesLabel = (n: number) => (n === 1 ? tx('1 раз') : n >= 2 && n <= 4 ? tx('{n} раза', { n }) : tx('{n} раз', { n }))

/** Шрифты арабского текста азкаров и хадисов (одна общая настройка) */
export const ARABIC_FONTS = {
  sch: { name: tx('Шахерезада'), css: '"Scheherazade New", "Amiri", serif' },
  hafs: { name: tx('Хафс'), css: '"UthmanicHafs", "Scheherazade New", serif' },
  amiri: { name: tx('Амири'), css: '"Amiri", "Scheherazade New", serif' },
} as const
