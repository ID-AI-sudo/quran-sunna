// Хадисы на языке интерфейса: наложение public/data/hadith-lang/<язык> на русские файлы (scripts/build-hadith-lang.py).
//  • en, tr — перевод аль-Бухари, Муслима и ан-Навави по номерам хадисов; названия книг; главы — по-арабски или номер.
//    «Рияд ас-Салихин» — en (сопоставлен по арабскому тексту), tr — по-русски; перевод аш-Шаркаси — только русский.
//  • ar — без перевода: арабский текст (недостающий — из арабских изданий), названия книг и глав по-арабски.
//  • «Энциклопедия хадисов» (HadeethEnc) — en, tr, ar, uz, uk (у uz и uk переведена часть, остальное по-русски);
//    названия тем — en, tr, ar (scripts/hadith-topics-lang.tsv).
//  • остальные языки — русский перевод (решение 20.11.2026).
import { dataUrl } from './data'
import { cachedJson, dataKey } from './net'
import type { EncHadith, HBookData, HIndex, TopicsData } from '../types/hadith'
import { currentLang, t as tx } from '../i18n'

/** Версия файлов hadith-lang — увеличиваем при пересборке */
export const HADITH_LANG_VERSION = 2
const LANGS = ['en', 'tr', 'ar']
/** Сборники, у которых есть перевод на en/tr */
const TRANSLATED = ['bukhari', 'muslim', 'nawawi']
/** Сборники с переводом на этот язык (у «Рияд ас-Салихин» есть только английский) */
const translated = (cid: string) => TRANSLATED.includes(cid) || (cid === 'riyad' && currentLang() === 'en')

export const hadithLang = () => (LANGS.includes(currentLang()) ? currentLang() : null)
/** Хадисы этого сборника показываются в переводе на язык интерфейса (а не по-русски) */
export const hasOwnTranslation = (cid: string) => currentLang() === 'ru' || (hadithLang() !== null && hadithLang() !== 'ar' && translated(cid))

const get = <T>(path: string, lang = hadithLang()) => {
  const p = `hadith-lang/${lang}/${path}?v=${HADITH_LANG_VERSION}`
  return cachedJson<T>(dataKey(p), dataUrl(p))
}

interface LangIndex { books: Record<string, Record<string, string>> }
interface LangBook { t: Record<string, string>; x: Record<string, string> }

// названия, авторы и описания сборников (в index.json — по-русски)
const COLS: Record<string, { name: string; author: string; about: string }> = {
  nawawi: { name: tx('40 хадисов ан-Навави'), author: tx('Имам ан-Навави'), about: tx('Сорок два главных хадиса, на которых держатся основы религии. С них традиционно начинают изучение хадисов.') },
  riyad: { name: tx('Рияд ас-Салихин'), author: tx('Имам ан-Навави'), about: tx('«Сады праведных» — хадисы о нравственности, поклонении и поведении мусульманина, по главам.') },
  bukhari: { name: tx('Сахих аль-Бухари'), author: tx('Имам аль-Бухари'), about: tx('Самый достоверный сборник хадисов после Корана. 97 книг по темам.') },
  sharkasi: { name: tx('Сахих аль-Бухари'), author: tx('Имам аль-Бухари, перевод Абу Ислама аш-Шаркаси'), about: tx('Перевод сборника «Сахих аль-Бухари» на русский язык выполнил Абу Ислам аш-Шаркаси (экспериментальное издание 2026 года).') },
  muslim: { name: tx('Сахих Муслим'), author: tx('Имам Муслим'), about: tx('Второй по достоверности сборник после «Сахиха» аль-Бухари. 54 книги по темам.') },
}

/** Список сборников на языке интерфейса */
export async function localizeIndex(ix: HIndex): Promise<HIndex> {
  const lang = currentLang()
  if (lang === 'ru') return ix
  const o = hadithLang() ? await get<LangIndex>('index.json').catch(() => null) : null
  return {
    ...ix,
    collections: ix.collections.map((c) => {
      const tr = COLS[c.id]
      const books = o?.books[c.id] ?? {}
      const ownTr = hasOwnTranslation(c.id)
      return {
        ...c,
        name: lang === 'ar' ? c.ar : tr?.name ?? c.name,
        author: tr?.author ?? c.author,
        about: tr?.about ?? c.about,
        // у Муслима неполный только русский перевод; без своего перевода — пояснение, что текст по-русски
        part: lang === 'ar' || ownTr ? undefined : tx('Перевода на ваш язык пока нет — показан русский перевод.'),
        books: c.books.map((b) => ({ ...b, title: books[b.n] ?? (lang === 'ar' ? b.ar.replace(/^[٠-٩\d]+\s*[-–]\s*/, '') || b.title : b.title) })),
        groups: c.groups.map((g) => ({ ...g, title: books[`g${g.g}`] ?? (lang === 'ar' ? g.ar.replace(/^[٠-٩\d]+\s*[-–]\s*/, '') || g.title : g.title) })),
      }
    }),
  }
}

/** Начало арабского абзаца до двоеточия (не длиннее 6 слов) — подпись для вступления главы */
const arLead = (p: string) => p.replace(/\*\*/g, '').split(/[:：]/)[0].split(/\s+/).filter(Boolean).slice(0, 6).join(' ')

/** Книга сборника на языке интерфейса */
export async function localizeBook(cid: string, n: number, book: HBookData, ix: HIndex): Promise<HBookData> {
  const lang = hadithLang()
  if (!lang) return book
  const own = lang === 'ar' || translated(cid)
  const o = own ? await get<LangBook>(`${cid}/${n}.json`).catch(() => null) : null
  const title = ix.collections.find((c) => c.id === cid)?.books.find((b) => b.n === n)?.title ?? book.title
  if (lang !== 'ar' && !own) return book
  return {
    ...book,
    title,
    items: book.items.map((it, i) => {
      // русские названия глав в арабском интерфейсе не показываем — только номер
      let t = o?.t[i] ?? (lang === 'ar' ? it.t.match(/^(Глава\s+\d{1,4}\.\s*|\d{1,4}\.\s*)/)?.[1] ?? '' : it.t)
      // вступление главы без номера (аяты, слова учёных) — подписываем его первыми арабскими словами: «قال الله تعالى»
      if (cid === 'riyad' && !t.trim() && !/^\d/.test(it.t) && it.ar[0]) t = arLead(it.ar[0])
      const x = o?.x[i]
      if (lang === 'ar') {
        const ar = it.ar.length ? it.ar : x ? x.split('\n\n') : []
        // арабского нет нигде — оставляем русский текст
        return { ...it, t, ar, ru: ar.length ? [] : it.ru }
      }
      return { ...it, t, ru: x ? x.split('\n\n') : [] }
    }),
  }
}

// ---------- «Энциклопедия хадисов» ----------
const ENC_LANGS = ['en', 'tr', 'ar', 'uz', 'uk']
const encLang = () => (ENC_LANGS.includes(currentLang()) ? currentLang() : null)
interface EncTitles { titles: Record<string, string>; topics: Record<string, string> }
type EncLang = Pick<EncHadith, 't' | 'ru' | 'in' | 'src' | 'grade' | 'ex'>

/** Дерево тем и заголовки хадисов на языке интерфейса */
export async function localizeTopics(d: TopicsData): Promise<TopicsData> {
  const l = encLang()
  const o = l ? await get<EncTitles>('enc/titles.json', l).catch(() => null) : null
  if (!o) return d
  return {
    topics: d.topics.map((t) => ({ ...t, title: o.topics[t.id] ?? t.title })),
    hadiths: Object.fromEntries(Object.entries(d.hadiths).map(([k, [c, ti]]) => [k, [c, o.titles[k] ?? ti]])),
  }
}

/** Хадисы энциклопедии на языке интерфейса (перевод, объяснение, источник); польза — только по-русски.
 *  В арабском «перевод» — сам арабский текст (ru = ar), чтобы главная и карточка показывали его вместо русского. */
export async function localizeEnc(chunk: number, d: Record<string, EncHadith>): Promise<Record<string, EncHadith>> {
  const l = encLang()
  const o = l ? await get<Record<string, EncLang>>(`enc/${chunk}.json`, l).catch(() => null) : null
  if (!o) return d
  return Object.fromEntries(Object.entries(d).map(([k, h]) => [k, o[k] ? { ...h, ...o[k], ...(l === 'ar' ? { ru: h.ar, in: '' } : {}), hints: [] } : h]))
}
