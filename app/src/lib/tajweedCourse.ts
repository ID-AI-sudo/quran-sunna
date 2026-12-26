// Курс таджвида: загрузка курса и индекса, примеры из мусхафа, сура для практики, вопросы проверки
import { loadData, loadSurah, type Ayah } from './data'
import { tjMarks } from './tajweed'
import type { TjCard, TjCourse, TjIndex, TjLesson, TjQuestion, TjRule } from '../types/tajweed'

/** Версия файлов курса: телефон хранит их у себя — после изменения курса или индекса увеличить, иначе останется старый */
export const TJ_DATA_V = 109
export const loadTjCourse = () => loadData<TjCourse>(`tajweed/course.json?v=${TJ_DATA_V}`)
/** Разбор «Джазарии» для начинающих (Умния Али): блоки по бейтам b = [с, по], fa — «польза» (примечание) */
export type JzSharh = { credit: string; items: { b: [number, number]; t: string; fa?: string }[] }
export const loadJzSharh = () => loadData<JzSharh>(`tajweed/jazariyya-sharh.json?v=${TJ_DATA_V}`)
/** Номера бейтов из подписи карточки: «…, бейты 27–29» / «…, бейт 9» */
export function baytRange(src: string): [number, number] | null {
  const m = /бейт[а-я]*\s+(\d+)(?:\s*[–-]\s*(\d+))?/.exec(src)
  return m ? [+m[1], +(m[2] ?? m[1])] : null
}
/** Чтение матнов, два чтеца: чтец → «урок-карточка» → [начало, конец] в записи; файлы — tajweed/matn-audio/<чтец>/<ключ>.mp3 */
export const MATN_VOICES = [{ id: 'swaid', name: 'Айман Сувейд' }, { id: 'salama', name: 'Ясир Салама' }] as const
export type MatnVoice = (typeof MATN_VOICES)[number]['id']
export const loadMatnAudio = () => loadData<Partial<Record<MatnVoice, Record<string, [number, number]>>>>(`tajweed/matn-audio/index.json?v=${TJ_DATA_V}`)
export const loadTjIndex = () => loadData<TjIndex>(`tajweed/index.json?v=${TJ_DATA_V}`)

export const allLessons = (c: TjCourse): TjLesson[] => c.modules.flatMap((m) => m.lessons)
export const findLesson = (c: TjCourse, id: string) => allLessons(c).find((l) => l.id === id) ?? null
/** Следующий урок по порядку курса (нет — null) */
export function nextLesson(c: TjCourse, id: string): TjLesson | null {
  const list = allLessons(c)
  const i = list.findIndex((l) => l.id === id)
  return i >= 0 ? list[i + 1] ?? null : null
}

const ALL_LETTERS = 'ء ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي'.split(' ')

/** Буквы после нуна сакина / танвина и мима сакина → правило (для вопросов «какое правило перед буквой») */
export const RULE_LETTERS: Partial<Record<TjRule, string[]>> = {
  lam_qamar: 'ء ب غ ح ج ك و خ ف ع ق ي م ه'.split(' '),
  lam_shams: 'ط ث ص ر ت ض ذ ن د س ظ ز ش ل'.split(' '),
  ikhfa_shafawi: ['ب'],
  idgham_shafawi: ['م'],
  izhar_shafawi: ALL_LETTERS.filter((l) => l !== 'ب' && l !== 'م'),
  izhar: ['ء', 'ه', 'ع', 'ح', 'غ', 'خ'],
  idgham_ghunna: ['ي', 'ن', 'م', 'و'],
  idgham_no_ghunna: ['ل', 'ر'],
  iqlab: ['ب'],
  ikhfa: ['ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك'],
}

const shuffle = <T>(a: T[]): T[] => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] }
  return b
}
export const parseRef = (ref: string) => { const [s, a, w] = ref.split(':').map(Number); return { s, a, w } }

/** Пример из мусхафа: аят и номер слова, где стоит правило */
export interface TjExample { s: number; a: number; w: number; ayah: Ayah }

async function ayahOf(s: number, a: number): Promise<Ayah | null> {
  const list = await loadSurah(s).catch(() => null)
  return list?.[a - 1] ?? null
}

/** Примеры для карточки: заданные в уроке или лучшие из индекса */
export async function examplesFor(card: Extract<TjCard, { t: 'examples' }>, ix: TjIndex): Promise<TjExample[]> {
  const refs = card.refs ?? (ix.examples[card.r] ?? []).slice(0, card.n ?? 6)
  const items = await Promise.all(refs.map(async (ref) => {
    const { s, a, w } = parseRef(ref)
    const ayah = await ayahOf(s, a)
    return ayah ? { s, a, w, ayah } : null
  }))
  return items.filter((x): x is TjExample => !!x)
}

/** Суры для практики: из Джуза Амма (78–114), где этих правил больше всего на слово (лучшие n).
 *  Нужно хотя бы 3 места; редкое правило (икляб) — сколько найдётся; нет в Джузе Амма (ل→ر) — из всего Корана */
export function practiceSuras(rules: TjRule[], ix: TjIndex, n = 3): { s: number; count: number }[] {
  for (const [from, min] of [[78, 3], [78, 2], [78, 1], [1, 1]]) {
    const list: { s: number; count: number; score: number }[] = []
    for (let s = from; s <= 114; s++) {
      const count = rules.reduce((k, r) => k + (ix.bySura[r]?.[s - 1] ?? 0), 0)
      if (count >= min) list.push({ s, count, score: count / (ix.words[s - 1] || 1) })
    }
    if (list.length) return list.sort((a, b) => b.score - a.score).slice(0, n).map(({ s, count }) => ({ s, count }))
  }
  return []
}

/** Место правила в аяте для разбора и задания «найди» */
export interface TjSpot { a: number; w: number; r: TjRule; t: string; k: number }

/** Все места этих правил в суре (по аятам) */
export function spotsOf(ayahs: Ayah[], rules: TjRule[]): TjSpot[] {
  return ayahs.flatMap((ay) => tjMarks(ay.tj, ay.w).filter((m) => rules.includes(m.r)).map((m) => ({ a: ay.n, w: m.w, r: m.r, t: m.t, k: m.k })))
}

/** Варианты ответа: верный + до трёх других из правил карточки */
const optionsFor = (answer: TjRule, rules: TjRule[]) => shuffle([answer, ...shuffle(rules.filter((r) => r !== answer)).slice(0, 3)])

/** Вопросы проверки для карточки */
export async function makeQuestions(card: Extract<TjCard, { t: 'quiz' }>, ix: TjIndex): Promise<TjQuestion[]> {
  if (card.kind === 'letter') {
    const pool = shuffle(card.rules.flatMap((r) => (RULE_LETTERS[r] ?? []).map((letter) => ({ letter, r }))))
    // чтобы каждое правило попалось хотя бы раз: по одной букве на правило, остальное — случайно
    const first = card.rules.map((r) => pool.find((p) => p.r === r)).filter((p): p is { letter: string; r: TjRule } => !!p)
    const rest = pool.filter((p) => !first.includes(p))
    return shuffle([...first, ...rest].slice(0, card.n)).map((p) => ({ src: p.r.endsWith('shafawi') ? 'mim' as const : p.r.startsWith('lam_') ? 'lam' as const : 'nun' as const, letter: p.letter, answer: p.r, options: optionsFor(p.r, card.rules) }))
  }
  // «какое правило»: правила по кругу, примеры — случайные из индекса
  const order = Array.from({ length: card.n }, (_, i) => card.rules[i % card.rules.length])
  const used = new Set<string>()
  const out: TjQuestion[] = []
  for (const r of shuffle(order)) {
    const refs = shuffle((ix.examples[r] ?? []).filter((x) => !used.has(x)))
    for (const ref of refs.slice(0, 3)) {
      used.add(ref)
      const { s, a, w } = parseRef(ref)
      const ayah = await ayahOf(s, a)
      const mark = ayah && tjMarks(ayah.tj, ayah.w).find((m) => m.w === w && m.r === r)
      if (!mark) continue
      out.push({ ref: { s, a, w }, mark: mark.t, answer: r, options: optionsFor(r, card.rules) })
      break
    }
  }
  return out
}
