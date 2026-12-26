// Раздел «Хадисы»: данные из public/data/hadith (см. scripts/build-hadith.py)
//  • сборники (isnad.link): index.json → книги/главы → {cid}/{n}.json
//  • темы (HadeethEnc): topics.json (дерево тем + заголовки) → enc/{chunk}.json (тексты с объяснениями)
import { DATA_BASE } from './data'
import { cachedJson, dataKey } from './net'
import type { HBook, HGroup, HCollection, HIndex, HItem, HBookData, Topic, TopicsData, EncHadith } from '../types/hadith'
import { t as tx } from '../i18n'
import { localizeBook, localizeEnc, localizeIndex, localizeTopics } from './hadithLang'
export type { HBook, HGroup, HCollection, HIndex, HItem, HBookData, Topic, TopicsData, EncHadith }

// версия данных хадисов — увеличиваем при пересборке, чтобы телефоны не держали старую копию
const HADITH_VERSION = 11
const cache = new Map<string, Promise<unknown>>()
function load<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const p = cachedJson<T>(dataKey(`hadith/${path}?v=${HADITH_VERSION}`), `${DATA_BASE}hadith/${path}?v=${HADITH_VERSION}`)
    p.catch(() => cache.delete(path))
    cache.set(path, p)
  }
  return cache.get(path) as Promise<T>
}

/** Какие сборники показывать: из двух версий «Сахиха» аль-Бухари — выбранную в настройках */
export const BUKHARI_VERSIONS = { main: 'bukhari', sharkasi: 'sharkasi' } as const
export const visibleCollections = (cols: HCollection[], pref: 'main' | 'sharkasi') => cols.filter((c) => c.id !== (pref === 'main' ? 'sharkasi' : 'bukhari'))

let index: Promise<HIndex> | null = null
/** Список сборников (названия — на языке интерфейса) */
export const loadHadithIndex = () => {
  if (!index) { index = load<HIndex>('index.json').then(localizeIndex); index.catch(() => { index = null }) }
  return index
}
/** Книга сборника; на другом языке — с переводом на него (lib/hadithLang.ts) */
export const loadBook = (cid: string, n: number) =>
  Promise.all([load<HBookData>(`${cid}/${n}.json`), loadHadithIndex()]).then(([b, ix]) => localizeBook(cid, n, b, ix))
let topics: Promise<TopicsData> | null = null
export const loadTopics = () => {
  if (!topics) { topics = load<TopicsData>('topics.json').then(localizeTopics); topics.catch(() => { topics = null }) }
  return topics
}
export async function loadEnc(id: number): Promise<EncHadith | null> {
  const t = await loadTopics()
  const ref = t.hadiths[id]
  return ref ? loadEncChunk(id, ref[0]) : null
}
const encChunks = new Map<number, Promise<Record<string, EncHadith>>>()
const loadEncChunk = (id: number, chunk: number) => {
  if (!encChunks.has(chunk)) { const p = load<Record<string, EncHadith>>(`enc/${chunk}.json`).then((c) => localizeEnc(chunk, c)); p.catch(() => encChunks.delete(chunk)); encChunks.set(chunk, p) }
  return encChunks.get(chunk)!.then((c) => c[id] ?? null)
}

/** Где хадис «Энциклопедии» есть в наших сборниках: [сборник, книга, порядковый номер в книге, номер хадиса]
 *  (найдено по арабскому тексту скриптом scripts/enc-links.py) */
export type EncLink = [string, number, number, string]
let encLinks: Promise<Record<string, EncLink[]>> | null = null
export const loadEncLinks = (id: number) => {
  if (!encLinks) { encLinks = load<Record<string, EncLink[]>>('enc-links.json'); encLinks.catch(() => { encLinks = null }) }
  return encLinks.then((m) => m[String(id)] ?? [])
}
/** Обратно: хадис сборника (сборник/книга/номер в книге) → номер в энциклопедии, где есть объяснение */
let encBack: Promise<Map<string, number>> | null = null
export const encOfBook = (c: string, b: number, i: number) => {
  if (!encLinks) { encLinks = load<Record<string, EncLink[]>>('enc-links.json'); encLinks.catch(() => { encLinks = null }) }
  if (!encBack) encBack = encLinks.then((m) => {
    const out = new Map<string, number>()
    for (const [id, ls] of Object.entries(m)) for (const [lc, lb, li] of ls) { const k = `${lc}/${lb}/${li}`; if (!out.has(k)) out.set(k, Number(id)) }
    return out
  })
  return encBack.then((m) => m.get(`${c}/${b}/${i}`) ?? null)
}

/** Хадис дня — меняется каждый день (без загрузки большого индекса тем) */
export async function hadithOfDay(at = new Date()): Promise<EncHadith | null> {
  const idx = await loadHadithIndex()
  const day = Math.floor((at.getTime() - at.getTimezoneOffset() * 6e4) / 864e5)
  // шаг 37 — чтобы соседние дни не давали хадисы одной темы подряд
  const [id, chunk] = idx.daily[(day * 37) % idx.daily.length]
  return loadEncChunk(id, chunk)
}

// иконки корневых тем HadeethEnc
export const TOPIC_ICON: Record<number, string> = { 1: 'book', 2: 'scroll', 3: 'star', 4: 'kaaba', 5: 'heart', 6: 'users', 7: 'compass' }
// короткие названия корневых тем для карточек
const TOPIC_SHORT: Record<number, string> = { 6: tx('Призыв к Аллаху'), 7: tx('Жизнеописание Пророка ﷺ и история') }
export const topicTitle = (t: Topic) => TOPIC_SHORT[t.id] ?? t.title

// избранное: «c:сборник:книга:номер» или «e:id»
export const favBook = (cid: string, n: number, i: number) => `c:${cid}:${n}:${i}`
export const favEnc = (id: number) => `e:${id}`

/** Абзац-источник в конце хадиса («Этот хадис передали…») */
export const isSourcePara = (p: string) => /^(Этот хадис|Хадис передал|Передал|Передали|\(?Муслим|\(?аль-Бухари)/i.test(p) && p.length < 900

/** Текст для «Поделиться»: не длиннее ~1500 символов (ограничение ссылки Telegram) */
export function shareBody(title: string, text: string, ref: string) {
  const clean = text.replace(/\*\*/g, '')
  const body = clean.length > 1500 ? clean.slice(0, 1500).replace(/\s+\S*$/, '') + '…' : clean
  return `${title ? title + '\n\n' : ''}${body}\n— ${ref}`
}
