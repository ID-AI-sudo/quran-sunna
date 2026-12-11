// Подсветка таджвида в любом огласованном арабском тексте (бейты матна, слова в объяснениях).
// Разметки Quran.com тут нет — правила находим сами по буквам: нун сакина и танвин, мим сакина (все три правила), лям артикля, гунна, калкаля.
import type { TjRule, TjSeg } from '../types/tajweed'

const LETTER = /[ء-يٱ]/
const SUKUN = /[ْۡ]/
const SHADDA = 'ّ'
const TANWIN = /[ً-ٍ]/
const MARKS = /[ً-ْٰۖ-ۭٓٔۡ]/
/** между нуном/танвином и следующей буквой: огласовки, алиф и алиф максура после танвина, пробел.
 *  Точка, «·», запятая — граница: через неё правила не действуют (список отдельных слов, конец фразы) */
const SKIP = /[ً-ْٰۖ-ۭٓٔۡ‌ ىا]/

function nunRule(next: string, sameWord: boolean): TjRule | null {
  if (/[ءأإؤئهعحغخ]/.test(next)) return 'izhar'
  if (/[ينمو]/.test(next)) return sameWord ? 'izhar' : 'idgham_ghunna' // в одном слове (دُنْيَا) — изхар
  if (/[لر]/.test(next)) return sameWord ? null : 'idgham_no_ghunna'
  if (next === 'ب') return 'iqlab'
  if (/[تثجدذزسشصضطظفقك]/.test(next)) return 'ikhfa'
  return null
}

/** Текст → куски с правилами (только то, что надёжно видно по буквам) */
export function tjDetect(text: string): TjSeg[] {
  const ch = [...text]
  const rule: (TjRule | null)[] = ch.map(() => null)
  const mark = (from: number, to: number, r: TjRule) => { for (let i = from; i < to; i++) rule[i] = r }
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i]
    // знаки над буквой: в тексте шадда может стоять и до, и после огласовки
    let e = i + 1
    while (e < ch.length && MARKS.test(ch[e])) e++
    const cluster = ch.slice(i + 1, e).join('')
    const nxt = SUKUN.test(cluster) ? 'ْ' : cluster.includes(SHADDA) ? SHADDA : ''
    // следующая буква после i (через огласовки, пробелы) и было ли между ними начало нового слова
    const ahead = () => {
      let j = i + 1
      let space = false
      while (j < ch.length && SKIP.test(ch[j])) { if (ch[j] === ' ') space = true; j++ }
      return j < ch.length && LETTER.test(ch[j]) ? { letter: ch[j], sameWord: !space } : null
    }
    if (c === 'ن' && SUKUN.test(nxt)) {
      const a = ahead()
      const r = a && nunRule(a.letter, a.sameWord)
      if (r) mark(i, e, r)
    } else if (TANWIN.test(c)) {
      const a = ahead()
      const r = a && !a.sameWord ? nunRule(a.letter, false) : null
      if (r) { let b = i; while (b > 0 && !LETTER.test(ch[b])) b--; mark(b, e, r) }
    } else if (c === 'م' && SUKUN.test(nxt)) {
      const a = ahead()
      if (a?.letter === 'ب') mark(i, e, 'ikhfa_shafawi')
      else if (a?.letter === 'م') mark(i, e, 'idgham_shafawi')
      else if (a) mark(i, e, 'izhar_shafawi')
    } else if (c === 'ل' && /[اٱ]/.test(ch[i - 1] ?? '') && (i < 2 || /[\s·وفبكَِ]/.test(ch[i - 2]))) {
      // лям артикля: с сукуном — лунный, без огласовки и со следующей буквой с шаддой — солнечный
      if (SUKUN.test(nxt) && /[اأإآءبغحجكوخفعقيمه]/.test(ch[e] ?? '')) mark(i, e, 'lam_qamar')
      else if (!cluster && ch.slice(i + 1, i + 4).includes(SHADDA)) mark(i, e, 'lam_shams')
    } else if ((c === 'ن' || c === 'م') && nxt === SHADDA) mark(i, e, 'ghunna')
    else if (/[قطبجد]/.test(c) && SUKUN.test(nxt)) mark(i, e, 'qalqala')
  }
  // склеиваем подряд идущие символы с одним правилом
  const out: TjSeg[] = []
  ch.forEach((c, i) => {
    const r = rule[i] ?? undefined
    const last = out[out.length - 1]
    if (last && last.r === r) last.t += c
    else out.push(r ? { t: c, r } : { t: c })
  })
  return out
}
