// Раздел «99 имён Аллаха»: public/data/names.json (см. scripts/build-names.py)
// Источник: Са‘ид аль-Кахтани, «Толкование прекрасных имён Аллаха в свете Корана и Сунны» (пер. Э. Кулиева)
import { DATA_BASE, dataUrl } from './data'
import { currentLang } from '../i18n'
import { cachedJson, dataKey } from './net'
import type { AllahName, NameGroup, NamesData } from '../types/names'
export type { AllahName, NameGroup, NamesData }

export const NAMES_VERSION = 1
// значения и транскрипция на языке интерфейса: public/data/names-lang/<язык>.json (scripts/build-names-lang.py);
// чеченский — пока по-русски; толкования (groups) — только по-русски
const NAME_LANGS = ['en', 'tr', 'kk', 'uz', 'tt', 'uk', 'ar']
let cache: Promise<NamesData> | null = null
export function loadNames(): Promise<NamesData> {
  const lang = currentLang()
  const base = cachedJson<NamesData>(dataKey(`names.json?v=${NAMES_VERSION}`), `${DATA_BASE}names.json?v=${NAMES_VERSION}`)
  const path = `names-lang/${lang}.json?v=${NAMES_VERSION}`
  cache ??= !NAME_LANGS.includes(lang) ? base : Promise.all([base, cachedJson<Record<string, [string, string]>>(dataKey(path), dataUrl(path)).catch(() => null)])
    .then(([d, o]) => !o ? d : { ...d, names: d.names.map((n) => o[n.n] ? { ...n, tr: lang === 'ar' ? '' : o[n.n][0] || n.tr, st: o[n.n][0] || lang === 'ar' ? -1 : n.st, ru: o[n.n][1] } : n) })
  cache.catch(() => { cache = null })
  return cache
}

/** Значение — первое из перечисленных («Могучий, Способный» → «Могучий») для коротких подписей */
export const shortMeaning = (ru: string) => ru.split(',')[0].trim()

/** Перемешать (для теста и карточек) */
export function shuffle<T>(a: T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]]
  }
  return r
}
