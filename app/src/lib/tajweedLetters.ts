// Арабские буквы для упражнений ступени 0: название, звук для слогов, соединяется ли со следующей, похожие буквы
export interface TjLetter {
  ch: string
  /** название, как в уроках: «ба», «джим» */
  name: string
  /** согласный звук для слогов: «б», «дж», «қ»; у алифа — пусто; твёрдые ص ض ط ظ — с подчёркиванием (U+0332) */
  snd: string
  /** соединяется со следующей буквой (есть формы в начале и в середине слова) */
  join: boolean
}

export const LETTERS: TjLetter[] = [
  { ch: 'ا', name: 'алиф', snd: '', join: false },
  { ch: 'ب', name: 'ба', snd: 'б', join: true },
  { ch: 'ت', name: 'та', snd: 'т', join: true },
  { ch: 'ث', name: 'ҫа', snd: 'ҫ', join: true },
  { ch: 'ج', name: 'джим', snd: 'дж', join: true },
  { ch: 'ح', name: 'ха', snd: 'х', join: true },
  { ch: 'خ', name: 'ҳо', snd: 'ҳ', join: true },
  { ch: 'د', name: 'даль', snd: 'д', join: false },
  { ch: 'ذ', name: 'ҙаль', snd: 'ҙ', join: false },
  { ch: 'ر', name: 'ро', snd: 'р', join: false },
  { ch: 'ز', name: 'зай', snd: 'з', join: false },
  { ch: 'س', name: 'син', snd: 'с', join: true },
  { ch: 'ش', name: 'щин', snd: 'щ', join: true },
  { ch: 'ص', name: 'с̲од', snd: 'с̲', join: true },
  { ch: 'ض', name: 'д̲од', snd: 'д̲', join: true },
  { ch: 'ط', name: 'т̲о', snd: 'т̲', join: true },
  { ch: 'ظ', name: 'з̲о', snd: 'з̲', join: true },
  { ch: 'ع', name: 'ъайн', snd: 'ъ', join: true },
  { ch: 'غ', name: 'ғойн', snd: 'ғ', join: true },
  { ch: 'ف', name: 'фа', snd: 'ф', join: true },
  { ch: 'ق', name: 'қоф', snd: 'қ', join: true },
  { ch: 'ك', name: 'кяф', snd: 'к', join: true },
  { ch: 'ل', name: 'лям', snd: 'л', join: true },
  { ch: 'م', name: 'мим', snd: 'м', join: true },
  { ch: 'ن', name: 'нун', snd: 'н', join: true },
  { ch: 'ه', name: 'һа', snd: 'һ', join: true },
  { ch: 'و', name: 'вау', snd: 'w', join: false },
  { ch: 'ي', name: 'я', snd: 'й', join: true },
]

/** Порядок изучения букв на ступени 0 (как в курсе «Учимся читать Коран»): от простых и похожих на русские к горловым и тяжёлым */
export const ORDER = 'ا ر ز م ت ن ي ب ك ل و ه ف ق ش س ث ص ط ج خ ح غ ع د ض ذ ظ'.split(' ')

/** Твёрдые буквы (خص ضغط قظ) */
const HEAVY = 'خصضغطقظ'

const BY = new Map(LETTERS.map((l) => [l.ch, l]))
export const letterOf = (ch: string) => BY.get(ch)

/** Группы похожих букв — из них берутся «коварные» неверные варианты */
const SIMILAR = ['ب ت ث ن ي', 'ج ح خ', 'د ذ', 'ر ز', 'س ش ص', 'ص ض', 'ط ظ', 'ع غ ء', 'ف ق', 'ك ق', 'ت ط', 'د ض', 'ذ ز ظ', 'س ث', 'ه ح', 'و ر']
export function similarTo(ch: string): string[] {
  const out = new Set<string>()
  for (const g of SIMILAR) { const s = g.split(' '); if (s.includes(ch)) s.forEach((x) => x !== ch && BY.has(x) && out.add(x)) }
  return [...out]
}

/** Формы буквы: отдельно, в начале, в середине, в конце (у несоединяющихся — только отдельно и в конце) */
export function formsOf(ch: string): { pos: 'iso' | 'ini' | 'med' | 'fin'; f: string }[] {
  const l = BY.get(ch)
  if (!l) return []
  return l.join
    ? [{ pos: 'iso', f: ch }, { pos: 'ini', f: ch + 'ـ' }, { pos: 'med', f: 'ـ' + ch + 'ـ' }, { pos: 'fin', f: 'ـ' + ch }]
    : [{ pos: 'iso', f: ch }, { pos: 'fin', f: 'ـ' + ch }]
}

export const HARAKAT = [
  { m: 'َ', v: 'а' }, // фатха
  { m: 'ِ', v: 'и' }, // кясра
  { m: 'ُ', v: 'у' }, // дамма
] as const

/** Слог в принятой транскрипции: после твёрдых букв фатха — «о», кясра — «ы»; ро — «ро», «ри»; ля, ли, лю; я, йи, ю; кяф с фатхой — «кя»; вау — «wа» */
export function syllable(ch: string, v: (typeof HARAKAT)[number]['v']): string {
  const s = BY.get(ch)?.snd ?? ''
  if (ch === 'ر') return s + (v === 'а' ? 'о' : v)
  if (ch === 'ل') return { а: 'ля', и: 'ли', у: 'лю' }[v]
  if (ch === 'ك' && v === 'а') return 'кя'
  if (ch === 'ي') return { а: 'я', и: 'йи', у: 'ю' }[v]
  if (HEAVY.includes(ch)) return s + (v === 'а' ? 'о' : v === 'и' ? 'ы' : v)
  return s + v
}
