// Языки интерфейса. Ключ перевода — сам русский текст: t('Начать'). Нет перевода → показываем русский.
// Подстановки: t('Скачано {n} из {m}', { n: 3, m: 10 }). Выбор языка хранится в localStorage (читается сразу, до запуска React).
import type { Lang, LangInfo } from '../types/i18n'

export const LANGS: LangInfo[] = [
  { id: 'ru', native: 'Русский' },
  { id: 'en', native: 'English' },
  { id: 'ar', native: 'العربية', rtl: true },
  { id: 'tr', native: 'Türkçe' },
  { id: 'kk', native: 'Қазақша' },
  { id: 'uz', native: 'Oʻzbekcha' },
  { id: 'tt', native: 'Татарча' },
  { id: 'uk', native: 'Українська' },
  { id: 'ce', native: 'Нохчийн' },
]

const KEY = 'lang'
let lang: Lang = 'ru'
let dict: Record<string, string> = {}

const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.id === v)

/** Язык по умолчанию: сохранённый выбор, иначе язык телефона (если он у нас есть), иначе русский */
function initial(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (isLang(v)) return v
  } catch { /* нет хранилища */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'ru').slice(0, 2).toLowerCase()
  return isLang(nav) ? nav : 'ru'
}

/** Словари подгружаются отдельными файлами — в основную сборку попадает только выбранный язык */
const loaders: Partial<Record<Lang, () => Promise<{ default: Record<string, string> }>>> = {
  en: () => import('./locales/en.json'),
  ar: () => import('./locales/ar.json'),
  tr: () => import('./locales/tr.json'),
  kk: () => import('./locales/kk.json'),
  uz: () => import('./locales/uz.json'),
  tt: () => import('./locales/tt.json'),
  uk: () => import('./locales/uk.json'),
  ce: () => import('./locales/ce.json'),
}

function apply() {
  if (typeof document === 'undefined') return
  const info = LANGS.find((l) => l.id === lang)
  document.documentElement.lang = lang
  document.documentElement.dir = info?.rtl ? 'rtl' : 'ltr'
}

/** Загрузить словарь выбранного языка. Вызывается один раз при старте, до загрузки остального кода (main.tsx) */
export async function initLang() {
  const next = initial()
  const load = loaders[next]
  try { dict = load ? (await load()).default : {} } catch { dict = {} }
  lang = next
  apply()
}

/** Сменить язык: запомнить и перезапустить приложение — так переводятся и константы на уровне модулей */
export function changeLang(next: Lang) {
  try { localStorage.setItem(KEY, next) } catch { /* нет хранилища */ }
  if (typeof location !== 'undefined') location.reload()
}

export const currentLang = () => lang
/** Тег языка для дат и чисел (toLocaleString). Арабский — с привычными западными цифрами в интерфейсе */
export const locale = () => ({ ru: 'ru-RU', en: 'en-GB', ar: 'ar-u-nu-latn', tr: 'tr-TR', kk: 'kk-KZ', uz: 'uz-Latn-UZ', tt: 'tt-RU', uk: 'uk-UA', ce: 'ru-RU' } as Record<Lang, string>)[lang]
export const isRtl = () => !!LANGS.find((l) => l.id === lang)?.rtl

/** Перевод строки. Нет в словаре — русский текст как есть */
export function t(text: string, vars?: Record<string, unknown>): string {
  let s = dict[text] ?? text
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]))
  return s
}

/** Формы слова для числа на текущем языке. В словаре ключ — русские формы «аят|аята|аятов»,
 *  значение — формы по правилам Intl.PluralRules: «one:ayah|other:ayahs» (арабский: zero, one, two, few, many, other).
 *  null — перевода нет (тогда склоняем по-русски) */
export function pluralForms(key: string, n: number): string | null {
  const v = dict[key]
  if (!v) return null
  const forms: Record<string, string> = {}
  for (const part of v.split('|')) {
    const i = part.indexOf(':')
    if (i > 0) forms[part.slice(0, i)] = part.slice(i + 1)
  }
  let cat = 'other'
  try { cat = new Intl.PluralRules(locale()).select(n) } catch { /* старый браузер */ }
  return forms[cat] ?? forms.other ?? Object.values(forms)[0] ?? v
}
