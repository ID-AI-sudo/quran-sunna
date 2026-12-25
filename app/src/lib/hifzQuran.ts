// Заучивание Корана: отрывки (сура + аяты с … по …) и то же интервальное повторение, что у хадисов (lib/hifz schedule).
//  • новый отрывок — следующие N аятов (норма в день) с того места, где остановились; по умолчанию — 30-й джуз с конца (114 → 78);
//  • длинные аяты: отрывок не длиннее MAX_WORDS слов (но хотя бы один аят).
import { loadSurah, type Ayah } from './data'
import { dayNum, LEARNED_STAGE, type HifzCard } from './hifz'
import type { QRange, QSet, QItem } from '../types/hifzQuran'
import { t as tx } from '../i18n'
export type { QRange, QSet, QItem }

/** Ключ отрывка: «сура:с-по» */
export const qKey = (s: number, a: number, b: number) => `${s}:${a}-${b}`
export function parseQKey(k: string) {
  const m = k.match(/^(\d+):(\d+)-(\d+)$/)
  return m ? { s: +m[1], a: +m[2], b: +m[3] } : null
}

/** 30-й джуз с конца: ан-Нас, аль-Фаляк, … ан-Наба */
export const JUZ30 = Array.from({ length: 37 }, (_, i) => 114 - i)
/** Больше стольких слов в отрывке не берём (длинные аяты) */
export const MAX_WORDS = 60
/** Слов в строке мусхафа — в среднем, для подсказки «≈ N строк» */
const WORDS_PER_LINE = 9
export const linesOf = (words: number) => Math.max(1, Math.round(words / WORDS_PER_LINE))
/** Слов на странице мусхафа — в среднем (15 строк) */
export const WORDS_PER_PAGE = WORDS_PER_LINE * 15
/** Объём словами по-русски: «≈ 3 страницы», «треть страницы», «полстраницы» */
export function pagesText(words: number) {
  const p = words / WORDS_PER_PAGE
  if (p < 0.2) return tx('меньше четверти страницы')
  if (p < 0.3) return tx('четверть страницы')
  if (p < 0.42) return tx('треть страницы')
  if (p < 0.58) return tx('полстраницы')
  if (p < 0.72) return tx('две трети страницы')
  if (p < 0.88) return tx('три четверти страницы')
  if (p < 1.25) return tx('страница')
  const n = Math.round(p * 2) / 2
  const t = String(n).replace('.', ',')
  const last = Math.floor(n) % 10, teen = Math.floor(n) % 100 >= 11 && Math.floor(n) % 100 <= 14
  const w = n % 1 ? tx('страницы') : teen ? tx('страниц') : last === 1 ? tx('страница') : last >= 2 && last <= 4 ? tx('страницы') : tx('страниц')
  return `${t} ${w}`
}
/** Больше стольких аятов в день — предупреждение */
export const MAX_AYAHS = 10

/** Какие аяты суры уже в заучивании */
export function coveredAyahs(cards: Record<string, HifzCard>, s: number) {
  const out = new Set<number>()
  for (const k of Object.keys(cards)) {
    const p = parseQKey(k)
    if (p && p.s === s) for (let i = p.a; i <= p.b; i++) out.add(i)
  }
  return out
}

const whole = (...ids: number[]) => ids.map((s) => ({ s }))
export const QSETS: QSet[] = [
  { id: 'juz30', name: tx('30-й джуз · с конца'), ar: 'جزء عمّ', short: tx('30-й джуз'), sub: tx('ан-Нас, аль-Фаляк, аль-Ихлас … ан-Наба'), why: tx('Короткие суры — с них обычно начинают'), ranges: whole(...JUZ30) },
  { id: 'salah', name: tx('Для намаза'), ar: 'للصلاة', short: tx('Для намаза'), sub: tx('аль-Фатиха и 10 коротких сур'), why: tx('Аль-Фатиха читается в каждом ракаате'), ranges: whole(1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 103) },
  { id: 'kursi', name: tx('Аят аль-Курси'), ar: 'آية الكرسي', short: tx('Аят аль-Курси'), sub: tx('Аль-Бакара, 255'), why: tx('Величайший аят Корана (Муслим)'), ranges: [{ s: 2, a: 255, b: 255 }] },
  { id: 'baqara-end', name: tx('Конец суры аль-Бакара'), ar: 'خواتيم البقرة', short: tx('Конец аль-Бакары'), sub: tx('Аль-Бакара, 285–286'), why: tx('Кто прочтёт их ночью, тому их будет достаточно (аль-Бухари, Муслим)'), ranges: [{ s: 2, a: 285, b: 286 }] },
  { id: 'mulk', name: tx('Аль-Мульк'), ar: 'الملك', short: tx('Аль-Мульк'), sub: tx('30 аятов'), why: tx('Сура заступится за читавшего её, пока ему не простят (ат-Тирмизи)'), ranges: whole(67) },
  { id: 'juz29', name: tx('29-й джуз'), ar: 'جزء تبارك', short: tx('29-й джуз'), sub: tx('аль-Мульк … аль-Мурсалят'), ranges: whole(67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77) },
  { id: 'popular', name: tx('Известные суры'), ar: 'سور مشهورة', short: tx('Известные суры'), sub: tx('Йа Син, ар-Рахман, аль-Ваки‘а, ас-Саджда'), ranges: whole(36, 55, 56, 32) },
  { id: 'kahf', name: tx('Аль-Кахф'), ar: 'الكهف', short: tx('Аль-Кахф'), sub: tx('110 аятов'), why: tx('Сура, которую читают в пятницу. Кто выучит её первые десять аятов, будет защищён от Даджаля (Муслим)'), ranges: whole(18) },
]
/** Подборки в порядке человека, без убранных (hide: true — вернуть и убранные, с пометкой) */
export function orderedSets(order: string[], hide: string[], all = false) {
  const rank = (id: string) => { const i = order.indexOf(id); return i < 0 ? 1000 + QSETS.findIndex((q) => q.id === id) : i }
  return [...QSETS].sort((a, b) => rank(a.id) - rank(b.id)).filter((q) => all || !hide.includes(q.id))
}

/** Запись «моего набора»: «67» — сура целиком, «2:255-255» — аяты */
export const myEntry = (s: number, a?: number, b?: number) => (a ? `${s}:${a}-${b ?? a}` : String(s))
export function parseMyEntry(e: string): QRange | null {
  const m = e.match(/^(\d+)(?::(\d+)-(\d+))?$/)
  return m ? { s: +m[1], ...(m[2] ? { a: +m[2], b: +m[3] } : {}) } : null
}
export const mySet = (my: string[]): QSet => ({ id: 'my', name: tx('Мой набор'), ar: 'مجموعتي', short: tx('Мой набор'), sub: tx('Ваши суры и аяты'), ranges: my.map(parseMyEntry).filter((r): r is QRange => !!r) })
export const qSet = (id: string, my: string[] = []) => (id === 'my' ? mySet(my) : QSETS.find((x) => x.id === id) ?? QSETS[0])

/** Откуда начать новый отрывок: выбранное место (если ещё не учено), иначе первый неначатый аят подборки. end — последний аят отрезка */
export function nextStart(cards: Record<string, HifzCard>, pos: { s: number; a: number } | null, ayahCount: (s: number) => number, set: QSet = QSETS[0]) {
  if (pos && pos.a <= ayahCount(pos.s)) {
    const cov = coveredAyahs(cards, pos.s)
    let a = pos.a
    while (a <= ayahCount(pos.s) && cov.has(a)) a++
    if (a <= ayahCount(pos.s)) return { s: pos.s, a, end: ayahCount(pos.s) }
  }
  for (const r of set.ranges) {
    const cov = coveredAyahs(cards, r.s)
    const end = r.b ?? ayahCount(r.s)
    for (let a = r.a ?? 1; a <= end; a++) if (!cov.has(a)) return { s: r.s, a, end }
  }
  return null
}

/** Сколько аятов подборки уже в заучивании и сколько всего */
export function setProgress(cards: Record<string, HifzCard>, set: QSet, ayahCount: (s: number) => number) {
  let done = 0, total = 0
  for (const r of set.ranges) {
    const cov = coveredAyahs(cards, r.s)
    const end = r.b ?? ayahCount(r.s)
    for (let a = r.a ?? 1; a <= end; a++) { total++; if (cov.has(a)) done++ }
  }
  return { done, total }
}

/** Сколько слов ещё не в заучивании в подборке (words — число слов по аятам суры: нужны данные сур) */
export function remainingWords(cards: Record<string, HifzCard>, set: QSet, wordsOf: (s: number) => number[] | undefined) {
  let words = 0, ayahs = 0
  for (const r of set.ranges) {
    const w = wordsOf(r.s)
    if (!w) return null
    const cov = coveredAyahs(cards, r.s)
    for (let a = r.a ?? 1; a <= (r.b ?? w.length); a++) if (!cov.has(a)) { words += w[a - 1]; ayahs++ }
  }
  return { words, ayahs }
}

/** Отрывок с аята a: до n аятов подряд (не дальше end, конца суры и уже выученных), не длиннее MAX_WORDS слов */
export function passageFrom(ayahs: Ayah[], cards: Record<string, HifzCard>, s: number, a: number, n: number, end = ayahs.length) {
  const cov = coveredAyahs(cards, s)
  let b = a, words = ayahs[a - 1]?.w.length ?? 0
  while (b - a + 1 < n && b < Math.min(end, ayahs.length) && !cov.has(b + 1) && words + ayahs[b].w.length <= MAX_WORDS) { words += ayahs[b].w.length; b++ }
  return { s, a, b, words }
}

/** Отрывок по ключу — с текстом аятов */
export async function loadQItem(key: string): Promise<QItem | null> {
  const p = parseQKey(key)
  if (!p) return null
  const ayahs = await loadSurah(p.s)
  return { key, ...p, ayahs: ayahs.slice(p.a - 1, p.b) }
}

/** Прогресс по суре: сколько аятов в заучивании и сколько выучено; ближайший повтор */
export function surahProgress(cards: Record<string, HifzCard>, s: number) {
  let started = 0, learned = 0, due = Infinity, minS = Infinity
  for (const [k, c] of Object.entries(cards)) {
    const p = parseQKey(k)
    if (!p || p.s !== s) continue
    const n = p.b - p.a + 1
    started += n
    if (c.s >= LEARNED_STAGE) learned += n
    due = Math.min(due, c.d)
    minS = Math.min(minS, c.s)
  }
  return { started, learned, due: due === Infinity ? null : due - dayNum(), stage: minS === Infinity ? 0 : minS }
}

// ===== хранение: облако Telegram держит до 4096 символов на ключ — карточки раскладываем по нескольким ключам =====

export const QH_KEY = 'hifzq_v1'
export const QH_SHARDS = 8
const SHARD_LEN = 3900

/** «2:255-257:3:20400,…» → несколько строк, каждая в пределах лимита */
export function qhShards(cards: Record<string, HifzCard>): string[] {
  const out: string[] = ['']
  for (const [k, c] of Object.entries(cards)) {
    const rec = `${k}:${c.s}:${c.d}`
    if (out[out.length - 1].length + rec.length + 1 > SHARD_LEN) {
      if (out.length >= QH_SHARDS) break
      out.push('')
    }
    out[out.length - 1] += (out[out.length - 1] ? ',' : '') + rec
  }
  while (out.length < QH_SHARDS) out.push('')
  return out
}
export function parseQh(parts: string[]): Record<string, HifzCard> {
  const out: Record<string, HifzCard> = {}
  for (const v of parts) for (const rec of v.split(',')) {
    const m = rec.match(/^(\d+:\d+-\d+):(\d+):(\d+)$/)
    if (m && +m[3] > 0) out[m[1]] = { s: +m[2], d: +m[3] }
  }
  return out
}
