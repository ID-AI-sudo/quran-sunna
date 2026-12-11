// Почему в этом месте аята работает правило: какая буква (нун сакина, танвин, мим…) и какая буква после неё.
// Для разбора суры: «Нун сакина, следом ش — одна из 15 букв ихфа, поэтому нун скрывается с гунной».
import type { Ayah } from '../types/quran'
import type { TjRule } from '../types/tajweed'
import { tjAyah, tjRule } from './tajweed'
import { letterOf } from './tajweedLetters'
import { t } from '../i18n'

const LETTER = /[ء-يٱ]/
const VOWEL = /[ً-ِّ]/ // танвины, фатха, дамма, касра, шадда (сукун сюда не входит)
const TANWIN = /[ً-ٍ]/
const SMALL_MIM = /[ۭۢ]/ // малый мим: танвин и нун перед ب (икляб)
const GAP = /[ \s‌ۖ-ۭ۞]/ // пробел и знаки вакфа между словами

const HAMZA = /[أإؤئ]/
/** Название буквы — рядом с арабской, чтобы было понятно, что это (как в уроках курса) */
const letterName = (c: string) => HAMZA.test(c) || c === 'ء' ? `ء (${t('хамза')})` : `${c} (${letterOf(c)?.name ?? t('алиф')})`

/** Почему у нуна и танвина такое правило — по группе следующей буквы */
const NUN_GROUP = (r: TjRule): string | undefined => ({
  izhar: t('это горловая буква (ء ه ع ح غ خ), поэтому нун звучит ясно, без гунны'),
  idgham_ghunna: t('это одна из букв «ينمو», поэтому нун вливается в неё с гунной'),
  idgham_no_ghunna: t('перед ل и ر нун полностью вливается в букву, без гунны'),
  iqlab: t('перед ب нун превращается в мим, с гунной'),
  ikhfa: t('это одна из 15 букв ихфа, поэтому нун скрывается с гунной'),
} as Partial<Record<TjRule, string>>)[r]

interface Ch { c: string; k?: number; w: number }

/** Пояснение к месту правила (k — номер метки в аяте); правила без разбора по буквам — общее описание */
export function tjWhy(ayah: Ayah, r: TjRule, k: number): string {
  const flat: Ch[] = []
  tjAyah(ayah.tj, ayah.w).forEach((wd, w) => {
    wd.segs.forEach((g) => [...g.t].forEach((c) => flat.push({ c, k: g.k, w })))
    flat.push({ c: ' ', w })
  })
  const from = flat.findIndex((x) => x.k === k)
  if (from < 0) return t(tjRule(r).short)
  let to = from
  while (to + 1 < flat.length && (flat[to + 1].k === k || (flat[to + 1].c === ' ' && flat[to + 2]?.k === k))) to++
  const lastWord = flat[flat.length - 1].w

  /** следующая буква после i (через огласовки и знаки; после танвина — и через алиф/алиф максура) */
  const next = (i: number, tanwin = false) => {
    let j = i + 1
    while (j < flat.length && !LETTER.test(flat[j].c)) j++
    if (tanwin) while (j < flat.length && (/[اى]/.test(flat[j].c) || !LETTER.test(flat[j].c))) j++
    return j < flat.length ? { c: flat[j].c, same: flat[j].w === flat[i].w } : null
  }
  const where = (same: boolean) => (same ? t('в том же слове') : t('в начале следующего слова'))
  /** буква с огласовками сразу за i: сукун ли у неё, стоит ли шадда */
  const marks = (i: number) => { let s = ''; for (let j = i + 1; j < flat.length && !LETTER.test(flat[j].c) && !GAP.test(flat[j].c); j++) s += flat[j].c; return s }

  const group = NUN_GROUP(r)
  if (group) {
    // источник: нун без огласовки или танвин (у икляба танвин записан огласовкой с малым мимом)
    let src = -1
    let tanwin = false
    for (let i = from; i <= to; i++) {
      const c = flat[i].c
      if (c === 'ن' && !VOWEL.test(flat[i + 1]?.c ?? '')) { src = i; break }
      if (TANWIN.test(c) || (/[َ-ِ]/.test(c) && SMALL_MIM.test(flat[i + 1]?.c ?? ''))) { src = i; tanwin = true; break }
    }
    if (src < 0) return t(tjRule(r).short)
    const n = next(src, tanwin)
    if (!n) return t(tjRule(r).short)
    let carrier = src
    while (tanwin && carrier > 0 && !LETTER.test(flat[carrier].c)) carrier--
    const head = tanwin ? t('Танвин на букве {l} — читается как нун сакина.', { l: letterName(flat[carrier].c) }) : t('Здесь нун сакина نْ.')
    return t('{head} Следом {where} — буква {l}: {why}.', { head, where: where(n.same), l: letterName(n.c), why: group })
  }

  if (r === 'ikhfa_shafawi' || r === 'idgham_shafawi' || r === 'izhar_shafawi') {
    let src = from
    while (src <= to && flat[src].c !== 'م') src++
    const n = next(src)
    if (src > to || !n) return t(tjRule(r).short)
    if (r === 'ikhfa_shafawi') return t('Мим сакина مْ, следом — буква {l}: мим перед ب скрывается губами, с гунной.', { l: letterName(n.c) })
    if (r === 'idgham_shafawi') return t('Мим сакина مْ, следом — ещё один мим: два мима сливаются в один долгий, с гунной.')
    const vf = /[وف]/.test(n.c) ? ' ' + t('Перед و и ف будьте особенно внимательны: они близки к миму, и его легко «спрятать».') : ''
    return t('Мим сакина مْ, следом {where} — буква {l}: перед всеми буквами, кроме ب и م, мим читается ясно — губы смыкаются, без гунны.', { where: where(n.same), l: letterName(n.c) }) + vf
  }

  const c = flat[from].c
  const m = marks(from)
  if (r === 'ghunna') return t('Буква {l} с шаддой: носовой звук (гунна) тянется на 2 хараката.', { l: letterName(c) })
  if (r === 'qalqala') {
    if (/[ْۡ]/.test(m)) return t('Буква {l} — из букв калкали (قطب جد), и на ней сукун: звучит с отскоком.', { l: letterName(c) })
    return flat[from].w === lastWord
      ? t('Буква {l} — из букв калкали (قطب جد). В конце аята на ней останавливаются, она становится с сукуном — отскок сильнее.', { l: letterName(c) })
      : t('Буква {l} — из букв калкали (قطب جد): при остановке на этом слове звучит с отскоком.', { l: letterName(c) })
  }
  if (r === 'lam_qamar') {
    const n = next(from)
    return n ? t('Лям артикля перед лунной буквой {l}: лям читается ясно, с сукуном.', { l: letterName(n.c) }) : t(tjRule(r).short)
  }
  if (r === 'lam_shams') {
    const n = next(from)
    return n ? t('Лям артикля перед солнечной буквой {l}: лям не читается, а {l} звучит с шаддой.', { l: letterName(n.c) }) : t(tjRule(r).short)
  }
  if (r === 'idgham_mithlayn' || r === 'idgham_mutajanisayn' || r === 'idgham_mutaqaribayn') {
    const n = next(from)
    if (!n) return t(tjRule(r).short)
    if (r === 'idgham_mithlayn') return t('Буква {a} без огласовки, следом такая же {a} с шаддой: одинаковые буквы сливаются — звучит одна долгая {a}.', { a: letterName(c) })
    if (c === 'ط' && n.c === 'ت') return t('Буква {a} перед {b}: идгам неполный — ط уходит в ت, но её «толстота» (итбак) остаётся слышна.', { a: letterName(c), b: letterName(n.c) })
    return r === 'idgham_mutajanisayn'
      ? t('Буква {a} перед {b}: у них одно место выхода (родственные буквы) — {a} вливается в {b}, та звучит с шаддой.', { a: letterName(c), b: letterName(n.c) })
      : t('Буква {a} перед {b}: места выхода близки — {a} вливается в {b}, та звучит с шаддой.', { a: letterName(c), b: letterName(n.c) })
  }
  return t(tjRule(r).short)
}
