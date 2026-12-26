// Загрузка подготовленных данных из public/data (см. scripts/fetch-data.mjs)
import { Capacitor } from '@capacitor/core'
import { cachedJson, dataKey } from './net'
import { currentLang } from '../i18n'
import type { Surah, Ayah, MushafWord, MushafPage, GlossaryItem, SajdaData } from '../types/quran'
export type { Surah, Ayah, MushafWord, MushafPage, GlossaryItem, SajdaData }
import type { AsbabPart, AsbabOpinion, AsbabStory, AsbabBook, AsbabIndex } from '../types/asbab'
export type { AsbabPart, AsbabOpinion, AsbabStory, AsbabBook, AsbabIndex }
import type { KulievIndex, KulievSurah } from '../types/kuliev'
export type { KulievIndex, KulievSurah }

export const TOTAL_PAGES = 604
const cache = new Map<string, Promise<unknown>>()

// Материалы на других языках (переводы, тафсиры, хадисы, азкары, имена) в приложение из магазина не кладём, чтобы оно
// не было тяжёлым (scripts/strip-lang-data.mjs): телефон скачивает их с сайта при первом открытии и хранит у себя.
const REMOTE_DATA = 'https://id-ai-sudo.github.io/quran-sunna/data/'
const LANG_PATH = /^(translations|tafsirs|hadith-lang|surah-names|names-lang|wbw-lang|hifz-lang)\/|^azkar-[a-z]{2}\.json/
// Облегчённый APK (VITE_REMOTE_DATA=1): внутри приложения данных нет вовсе — всё с сайта при первом открытии, потом хранится на телефоне
const REMOTE_ALL = Capacitor.isNativePlatform() && !!import.meta.env.VITE_REMOTE_DATA
export const DATA_BASE = REMOTE_ALL ? REMOTE_DATA : import.meta.env.BASE_URL + 'data/'
/** Адрес файла данных: языковые файлы на телефоне — с сайта, остальное — из самого приложения */
export const dataUrl = (path: string) => (Capacitor.isNativePlatform() && LANG_PATH.test(path) ? REMOTE_DATA : DATA_BASE) + path

// Данные берутся с телефона, если уже скачаны; иначе из сети (и сохраняются на телефоне)
function load<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const p = cachedJson<T>(dataKey(path), dataUrl(path))
    p.catch(() => cache.delete(path)) // при ошибке сети — попробуем снова в следующий раз
    cache.set(path, p)
  }
  return cache.get(path) as Promise<T>
}

/** Любой файл данных из public/data (с кэшем и сохранением на телефоне) */
export const loadData = <T>(path: string) => load<T>(path)

const pad = (n: number) => String(n).padStart(3, '0')

/** Список сур. На другом языке интерфейса — названия и значения из surah-names/<язык>.json (нет файла — русские) */
export const loadSurahs = () => {
  const lang = currentLang()
  if (lang === 'ru') return load<Surah[]>('surahs.json')
  if (!cache.has('surahs:' + lang)) {
    const p = Promise.all([load<Surah[]>('surahs.json'), load<[string, string][]>(`surah-names/${lang}.json`).catch(() => null)])
      .then(([list, names]) => (names?.length === 114 ? list.map((s, i) => ({ ...s, name: names[i][0], meaning: names[i][1] })) : list))
    cache.set('surahs:' + lang, p)
  }
  return cache.get('surahs:' + lang) as Promise<Surah[]>
}
// Выбранные перевод и тафсир (их передаёт сюда store/settings). Смена перевода перезапускает приложение
let activeTr = 'ku'
let activeTf = 'ru_saadi'
export function setActiveSources(tr: string, tf: string) { activeTr = tr || 'ku'; activeTf = tf || 'ru_saadi' }
export const activeTranslation = () => activeTr
export const activeTafsir = () => activeTf

/** Аяты суры; в поле tr — текст выбранного перевода (нет файла перевода — Кулиев) */
export const loadSurah = (id: number): Promise<Ayah[]> => {
  const tr = activeTr
  const key = `surah:${id}:${tr}`
  if (!cache.has(key)) {
    const p = load<{ id: number; ayahs: Ayah[] }>(`quran/${pad(id)}.json`).then(async (d) => {
      if (tr === 'ku' || tr === 'aa') return d.ayahs.map((a) => ({ ...a, tr: a[tr] }))
      const texts = await load<string[]>(`translations/${tr}/${pad(id)}.json`).catch(() => null)
      return d.ayahs.map((a, i) => ({ ...a, tr: texts?.[i] || a.ku }))
    })
    p.catch(() => cache.delete(key))
    cache.set(key, p)
  }
  return cache.get(key) as Promise<Ayah[]>
}
/** Пересобранный тафсир: ?r=N меняет ключ кэша на телефоне — скачается заново только он (DATA_VERSION сбросил бы всё).
 *  ru_ibnkathir r=2 — 17.12: весь текст с quran-online.ru */
const TF_REV: Record<string, number> = { ru_ibnkathir: 2 }
export const tafsirPath = (tf: string, id: number) =>
  tf === 'ru_saadi' ? `tafsir/${pad(id)}.json` : `tafsirs/${tf}/${pad(id)}.json${TF_REV[tf] ? `?r=${TF_REV[tf]}` : ''}`
/** Тафсир суры: { аят: текст } — выбранный в настройках */
export const loadTafsir = (id: number) => load<Record<string, string>>(tafsirPath(activeTf, id))
/** Тафсир по id (для листания тафсиров в окне аята) */
export const loadTafsirOf = (tf: string, id: number) => load<Record<string, string>>(tafsirPath(tf, id))
/** Тексты перевода суры по id (для листания переводов в окне аята) */
export const loadTranslationOf = (tr: string, id: number): Promise<string[]> =>
  tr === 'ku' || tr === 'aa'
    ? load<{ ayahs: Ayah[] }>(`quran/${pad(id)}.json`).then((d) => d.ayahs.map((a) => (a as unknown as Record<string, string>)[tr] ?? ''))
    : load<string[]>(`translations/${tr}/${pad(id)}.json`)
export const loadMushafPage = (p: number) => load<MushafPage>(`mushaf/${pad(p)}.json`)
/** Пословный перевод: по аятам — подписи к словам (пустая — слово переведено вместе с соседним) */
// пословный перевод: en, tr — с Quran.com (scripts/fetch-wbw-lang.mjs); в арабском интерфейсе его нет; остальные языки — русский
const WBW_LANG: Partial<Record<string, string>> = { en: 'en', tr: 'tr' }
/** Пословный перевод есть в этом языке интерфейса (в арабском он не нужен — арабский текст и есть смысл) */
export const wbwAvailable = () => currentLang() !== 'ar'
export const loadWbw = (id: number) => {
  const l = WBW_LANG[currentLang()]
  return l ? load<string[][]>(`wbw-lang/${l}/${pad(id)}.json`).catch(() => load<string[][]>(`wbw/${pad(id)}.json`)) : load<string[][]>(`wbw/${pad(id)}.json`)
}
export const loadMeta = () => load<{ juzPages: number[] }>('meta.json')

// Пока перевод пополняется, файлы не кэшируем на телефоне. Нет файлов (публикация без них) — раздела просто нет.
// Оглавление берём всегда свежим, а файлы сур — с его версией, чтобы после обновления не показать старое.
const getJson = <T,>(path: string, init?: RequestInit): Promise<T | null> =>
  fetch(DATA_BASE + path, init).then((r) => (r.ok ? r.json() : null)).catch(() => null)
// «История суры» (рассказ о ниспослании суры целиком) пока не показываем — включить: true
export const SURAH_STORY = false
let asbabIndex: Promise<AsbabIndex | null> | null = null
export const loadAsbabIndex = () => {
  if (!asbabIndex) {
    asbabIndex = getJson<AsbabIndex>('asbab/index.json', { cache: 'no-store' }).then((ix) => (ix && !SURAH_STORY ? { ...ix, w: {} } : ix))
    // нет файла или пропал интернет — в следующий раз попробуем снова
    asbabIndex.then((r) => { if (!r) asbabIndex = null })
  }
  return asbabIndex
}
const asbabSurah = new Map<number, Promise<AsbabStory[] | null>>()
export function loadAsbabSurah(id: number) {
  if (!asbabSurah.has(id)) {
    const p = loadAsbabIndex()
      .then((ix) => (ix ? getJson<AsbabStory[]>(`asbab/${pad(id)}.json?v=${ix.v}`) : null))
      .then((list) => (list && !SURAH_STORY ? list.filter((x) => !x.whole) : list))
    // не загрузилось (пропал интернет) — не запоминаем неудачу, в следующий раз попробуем снова
    p.then((r) => { if (!r) asbabSurah.delete(id) })
    asbabSurah.set(id, p)
  }
  return asbabSurah.get(id)!
}
/** Есть ли у аята история (по оглавлению, без загрузки самой суры) */
export const hasAsbab = (ix: AsbabIndex | null, surah: number, ayah: number) =>
  !!ix?.s[surah]?.some(([a, b]) => a <= ayah && ayah <= b)

let kulievIndex: Promise<KulievIndex | null> | null = null
export const loadKulievIndex = () => {
  if (!kulievIndex) {
    kulievIndex = getJson<KulievIndex>('kuliev/index.json', { cache: 'no-store' })
    kulievIndex.then((r) => { if (!r) kulievIndex = null })
  }
  return kulievIndex
}
const kulievSurah = new Map<number, Promise<KulievSurah | null>>()
export function loadKulievSurah(id: number) {
  if (!kulievSurah.has(id)) {
    const p = loadKulievIndex().then((ix) => (ix ? getJson<KulievSurah>(`kuliev/${pad(id)}.json?v=${ix.v}`) : null))
    p.then((r) => { if (!r) kulievSurah.delete(id) })
    kulievSurah.set(id, p)
  }
  return kulievSurah.get(id)!
}
/** Словарь терминов: приложение к переводу Кулиева и наши дополнения (общие исламские термины: намаз, ширк, таква…) */
export const loadGlossary = () => loadKulievIndex().then(async (ix) => {
  if (!ix) return null
  const [kv, extra] = await Promise.all([getJson<GlossaryItem[]>(`kuliev/glossary.json?v=${ix.v}`), getJson<GlossaryItem[]>('terms-extra.json')])
  if (!kv) return null
  const have = new Set(kv.map((g) => g.tr.toLowerCase().replace(/^(аль|ас|ат|ад|ар|аз|аш|ан)-/, '')))
  return [...kv, ...(extra ?? []).filter((g) => !have.has(g.tr.toLowerCase()))].sort((a, b) => a.tr.localeCompare(b.tr, 'ru'))
})
export const loadSajda = () => loadKulievIndex().then((ix) => (ix ? getJson<SajdaData>(`kuliev/sajda.json?v=${ix.v}`) : null))
/** Есть ли у аята пояснения Кулиева (по оглавлению) */
export const hasKuliev = (ix: KulievIndex | null, surah: number, ayah: number) => !!ix?.s[surah]?.n.includes(ayah)
export const isSajda = (ix: KulievIndex | null, surah: number, ayah: number) => !!ix?.sajda.some(([s, a]) => s === surah && a === ayah)

/** Сура, на странице которой находится данная страница (по первой строке) */
export function surahByPage(surahs: Surah[], page: number): Surah {
  let s = surahs[0]
  for (const x of surahs) if (x.pages[0] <= page) s = x
  return s
}

export function juzByPage(juzPages: number[], page: number) {
  let j = 1
  juzPages.forEach((start, i) => { if (start <= page) j = i + 1 })
  return j
}

/** Тафсир ас-Саади дан группами: текст стоит на последнем аяте группы */
export function tafsirFor(tf: Record<string, string>, ayah: number, total: number): { text: string; from: number; to: number } | null {
  let to = ayah
  while (to <= total && !tf[to]) to++
  if (to > total) return null
  let from = ayah
  while (from > 1 && !tf[from - 1]) from--
  return { text: tf[to], from, to }
}

export const arDigits = (n: number) => n.toLocaleString('ar-EG')
/** Аят обычным шрифтом (Усмани) с номером в конце — пока не загрузился шрифт страницы мусхафа */
export const ayahText = (a: Ayah) => `${a.t} ${arDigits(a.n)}`
// шрифт названий сур v2: цифры «002» превращаются в «سورة البقرة» (в v1 «سورة» стояло не с той стороны)
export const surahGlyph = (id: number) => pad(id)

/** Хизб и четверть: 1 хизб = 4 четверти, 2 хизба = 1 джуз */
export const hizbOf = (r: number) => ({ hizb: Math.ceil(r / 4), quarter: (r - 1) % 4 }) // quarter: 0 — начало, 1 — ¼, 2 — ½, 3 — ¾
export const QUARTER_LABEL = ['', '¼', '½', '¾']
