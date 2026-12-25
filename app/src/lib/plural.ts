// Склонение слова по числу: 1 аят, 2 аята, 5 аятов. На других языках — формы из словаря (i18n/pluralForms)
import { currentLang, pluralForms } from '../i18n'

export function plural(n: number, one: string, few: string, many: string) {
  if (currentLang() !== 'ru') {
    const f = pluralForms(`${one}|${few}|${many}`, n)
    if (f !== null) return f
  }
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}
