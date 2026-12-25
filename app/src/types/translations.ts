// Переводы смыслов Корана и тафсиры
import type { Lang } from './i18n'

export interface QuranSource {
  /** ku, aa — русские переводы в файлах сур; остальные — папки translations/<id> и tafsirs/<id> */
  id: string
  /** язык текста */
  lang: Lang
  /** название (автор) */
  name: string
  /** откуда текст — для строки «Об источниках» */
  src: string
}
