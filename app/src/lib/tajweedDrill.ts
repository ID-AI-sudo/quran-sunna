// Задания игрового упражнения ступени 0: собираются из букв урока, неверные варианты — похожие буквы из уже пройденных
import type { TjDrillKind } from '../types/tajweed'
import { HARAKAT, ORDER, formsOf, letterOf, similarTo, syllable } from './tajweedLetters'

/** Задание с выбором ответа. big — что показать крупно (арабский), audio — слово для прослушивания, opts — варианты */
export interface ChoiceTask {
  k: Exclude<TjDrillKind, 'match'>
  /** буква, к которой относится задание (для повторения по интервалам); у слов — пусто */
  ch: string
  q: string
  big?: string
  audio?: string
  /** варианты — арабские (буквы, слоги) или русские (названия, чтение) */
  ar: boolean
  /** варианты — ссылки на слова мусхафа (текст подгружается) */
  refs?: boolean
  opts: string[]
  a: number
}
export interface MatchTask { k: 'match'; ch: ''; pairs: { ch: string; name: string }[] }
export type DrillTask = ChoiceTask | MatchTask

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

/** Неверные варианты: сначала похожие буквы из доступных, потом любые доступные */
function others(ch: string, pool: string[], n: number): string[] {
  const sim = shuffle(similarTo(ch).filter((x) => pool.includes(x)))
  const rest = shuffle(pool.filter((x) => x !== ch && !sim.includes(x)))
  return [...sim, ...rest].slice(0, n)
}

/** Варианты с верным на случайном месте */
function choice(right: string, wrong: string[]): { opts: string[]; a: number } {
  const opts = shuffle([right, ...wrong])
  return { opts, a: opts.indexOf(right) }
}

const POS = { iso: 'отдельно', ini: 'в начале слова', med: 'в середине слова', fin: 'в конце слова' } as const

/** Буквы, из которых берутся неверные варианты: всё, что пройдено до последней буквы урока по порядку изучения (не меньше четырёх) */
export function poolFor(letters: string[]): string[] {
  const last = Math.max(...letters.map((c) => ORDER.indexOf(c)))
  return ORDER.slice(0, Math.max(last + 1, 4))
}

/** Сколько раз за урок один вопрос задают в новых упражнениях и самое большее — вместе с повтором после ошибки */
export const SEEN_NEW = 2
export const SEEN_MAX = 3
/** Один и тот же вопрос в разных упражнениях урока (порядок вариантов не важен) */
export const taskKey = (x: ChoiceTask) => `${x.k}:${x.audio ?? x.big ?? x.ch + x.q}`

/** Вопросы, которые задавали реже, — вперёд; уже надоевшие убираем (если новых совсем не осталось — берём всё) */
function fresh(tasks: ChoiceTask[], seen?: Map<string, number>): ChoiceTask[] {
  const all = shuffle(tasks)
  if (!seen) return all
  const count = (x: ChoiceTask) => seen.get(taskKey(x)) ?? 0
  const ok = all.filter((x) => count(x) < SEEN_NEW).sort((a, b) => count(a) - count(b))
  return ok.length ? ok : all
}

/** сколько вопросов в упражнении по буквам урока — на выбор в настройках курса (минуты — ориентировочно) */
export const DRILL_SIZES = [{ n: 15, min: 3 }, { n: 25, min: 5 }, { n: 35, min: 7 }]

/** Порядок вопросов об одной букве — что попадёт в короткое упражнение: сначала трудная форма, потом название
 *  или поиск буквы, слог, вторая форма; остальное — как выпадет */
function important(list: ChoiceTask[]): ChoiceTask[] {
  const rest = [...list]
  const out: ChoiceTask[] = []
  for (const want of [['form'], ['name', 'letter'], ['syll'], ['form']]) {
    const i = rest.findIndex((x) => want.includes(x.k))
    if (i >= 0) out.push(...rest.splice(i, 1))
  }
  return [...out, ...rest]
}

/** Ровно total вопросов, поровну по буквам; если разных меньше — берём второй раз (не больше двух раз каждый) */
function sized(tasks: ChoiceTask[], total: number, seen?: Map<string, number>): ChoiceTask[] {
  const groups = new Map<string, ChoiceTask[]>()
  for (const x of tasks) groups.set(x.ch, [...(groups.get(x.ch) ?? []), x])
  const lists = [...groups.values()].map(important)
  const out: ChoiceTask[] = []
  for (let i = 0; out.length < total && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && out.length < total) out.push(l[i])
  const again = shuffle(out.filter((x) => !seen?.get(taskKey(x))))
  for (let i = 0; out.length < total && i < again.length; i++) out.push({ ...again[i] })
  const mixed = shuffle(out)
  // один и тот же вопрос не подряд
  for (let i = 1; i < mixed.length; i++) {
    if (taskKey(mixed[i]) !== taskKey(mixed[i - 1])) continue
    const j = mixed.findIndex((x, k) => k > i && taskKey(x) !== taskKey(mixed[i]))
    if (j > 0) [mixed[i], mixed[j]] = [mixed[j], mixed[i]]
  }
  return mixed
}

export function buildDrill(opt: { letters: string[]; kinds: TjDrillKind[]; words?: { ref: string; tr: string }[]; n?: number; pool?: string[]; seen?: Map<string, number>; total?: number }): DrillTask[] {
  const letters = opt.letters.filter((c) => letterOf(c))
  const pool = opt.pool ?? poolFor(letters)
  const tasks: ChoiceTask[] = []
  for (const ch of letters) {
    const l = letterOf(ch)!
    for (const k of opt.kinds) {
      if (k === 'name') {
        tasks.push({ k, ch, q: 'Как называется буква?', big: ch, ar: false, ...choice(l.name, others(ch, pool, 3).map((x) => letterOf(x)!.name)) })
      } else if (k === 'letter') {
        tasks.push({ k, ch, q: `Найдите букву «${l.name}»`, ar: true, ...choice(ch, others(ch, pool, 3)) })
      } else if (k === 'form') {
        // в конце букву узнать легко (почти не меняется) — у соединяющихся спрашиваем трудное: начало и середину
        const all = formsOf(ch)
        const hard = shuffle(all.filter((f) => f.pos === 'ini' || f.pos === 'med'))
        const f = hard[0] ?? all.find((x) => x.pos === 'fin')
        if (f) tasks.push({ k, ch, q: `Какая это буква? Так она пишется ${POS[f.pos]}`, big: f.f, ar: true, ...choice(ch, others(ch, pool, 3)) })
        // и наоборот: выбрать, как эта буква пишется в другом месте слова
        const w = hard[1]
        if (w) tasks.push({ k, ch, q: `Как пишется «${l.name}» ${POS[w.pos]}?`, ar: true, ...choice(w.f, all.filter((x) => x.pos !== w.pos).map((x) => x.f)) })
      } else if (k === 'syll' && l.snd) {
        // слог с каждой огласовкой: «ба», «би», «бу»
        for (const h of HARAKAT) {
          const right = syllable(ch, h.v)
          const wrong = HARAKAT.filter((x) => x.v !== h.v).map((x) => syllable(ch, x.v))
          const sim = others(ch, pool, 3).map((x) => letterOf(x)!).find((x) => x.snd && x.snd !== l.snd)
          if (sim) wrong.push(syllable(sim.ch, h.v))
          tasks.push({ k, ch, q: 'Как читается слог?', big: ch + h.m, ar: false, ...choice(right, wrong) })
        }
      }
    }
  }
  if (opt.kinds.includes('listen') && opt.words && opt.words.length >= 3) {
    for (const w of opt.words) {
      const wrong = shuffle(opt.words.filter((x) => x.ref !== w.ref)).slice(0, Math.min(3, opt.words.length - 1)).map((x) => x.ref)
      tasks.push({ k: 'listen', ch: '', q: 'Послушайте и выберите слово', audio: w.ref, ar: true, refs: true, ...choice(w.ref, wrong) })
    }
  }
  let out: DrillTask[] = opt.total
    ? sized(fresh(tasks, opt.seen), opt.total, opt.seen)
    : shuffle(fresh(tasks, opt.seen).slice(0, opt.n ?? tasks.length))
  // «пары» — в середине упражнения, если букв хотя бы три
  if (opt.kinds.includes('match')) {
    // добираем буквы до трёх — но не те, что уже есть: иначе одна и та же пара окажется в упражнении дважды
    const src = letters.length >= 3 ? letters : [...letters, ...others(letters[0], pool, pool.length).filter((x) => !letters.includes(x)).slice(0, 3 - letters.length)]
    const pairs = shuffle([...new Set(src)]).slice(0, 5).map((c) => ({ ch: c, name: letterOf(c)!.name }))
    const at = Math.floor(out.length / 2)
    out = [...out.slice(0, at), { k: 'match', ch: '', pairs }, ...out.slice(at)]
  }
  return out
}

export { shuffle }
