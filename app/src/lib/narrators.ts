// Передатчики хадисов: загрузка данных (hadith-kg, CC BY 4.0) и перевод оценок критиков
import type { Kin, Narrator, Rich } from '../types/narrators'
import { t as tx } from '../i18n'

export const loadRich = (cid: string, bn: number, i: number) => fetch(`data/narrators/rich/${cid}-${bn}-${i}.json`).then((r) => (r.ok ? (r.json() as Promise<Rich>) : null)).catch(() => null)

const get = <T,>(url: string) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json() as Promise<T> })
const cache = new Map<string, Promise<unknown>>()
const once = <T,>(url: string, fallback?: T) => {
  if (!cache.has(url)) cache.set(url, get<T>(url).catch((e) => { if (fallback !== undefined) return fallback; cache.delete(url); throw e }))
  return cache.get(url) as Promise<T>
}
export const loadChains = (cid: string) => once<Record<string, number[]>>(`data/narrators/chains-${cid}.json`, {})
export const loadSahabi = (cid: string) => once<Record<string, [number, number]>>(`data/narrators/sahabi-${cid}.json`, {})
// ан-Навави и «Рияд»: цепочка того же хадиса из первоисточника — [книга, номер, звенья]
export const loadLinks = (cid: string) => once<Record<string, [string, string, number[]]>>(`data/narrators/links-${cid}.json`, {})
/** Учителя и ученики передатчика (шарды по 200 номеров, scripts/narrators/build_rel.py) */
export const loadKin = async (id: number) => (await once<Record<string, Kin>>(`data/narrators/rel-${Math.floor(id / 200)}.json`, {}))[id] ?? null
/** Карточки передатчиков лежат шардами по 200 номеров — грузим только нужные */
export const loadNarrators = async (ids: number[]) => {
  const shards = [...new Set(ids.map((id) => Math.floor(id / 200)))]
  const parts = await Promise.all(shards.map((sh) => once<Record<string, Narrator>>(`data/narrators/n-${sh}.json`)))
  return Object.assign({}, ...parts) as Record<string, Narrator>
}
export const AUTHOR: Record<string, string> = { bukhari: tx('аль-Бухари'), sharkasi: tx('аль-Бухари'), muslim: tx('Муслима'), tirmidhi: tx('ат-Тирмизи'), abudawud: tx('Абу Дауда'), nasai: tx('ан-Насаи'), ibnmajah: tx('Ибн Маджи'), darimi: tx('ад-Дарими'), malik: tx('Малика') }
export const BOOK: Record<string, string> = { bukhari: tx('«Сахих» аль-Бухари'), sharkasi: tx('«Сахих» аль-Бухари'), muslim: tx('«Сахих» Муслима'), tirmidhi: tx('«Сунан» ат-Тирмизи'), abudawud: tx('«Сунан» Абу Дауда'), nasai: tx('«Сунан» ан-Насаи'), ibnmajah: tx('«Сунан» Ибн Маджи'), darimi: tx('«Сунан» ад-Дарими'), malik: tx('«Муватта» Малика') }

// 12 поколений по «Такрибу» Ибн Хаджара
export const TABAQA: Record<number, string> = {
  1: tx('Сподвижники'),
  2: tx('Старшие табиины (как Ибн аль-Мусайяб)'),
  3: tx('Средние табиины (как аль-Хасан аль-Басри)'),
  4: tx('Табиины, передававшие в основном от старших табиинов (как аз-Зухри)'),
  5: tx('Младшие табиины (как аль-А‘маш)'),
  6: tx('Современники пятого поколения, не заставшие сподвижников (как Ибн Джурайдж)'),
  7: tx('Старшие из «последователей табиинов» (как Малик)'),
  8: tx('Средние из «последователей табиинов» (как Ибн ‘Уяйна)'),
  9: tx('Младшие из «последователей табиинов» (как аш-Шафи‘и)'),
  10: tx('Старшие из тех, кто брал у «последователей табиинов» (как Ахмад)'),
  11: tx('Средние из них (как аль-Бухари)'),
  12: tx('Младшие из них (как ат-Тирмизи)'),
}
export const TABAQA_SHORT: Record<number, string> = { 1: tx('сподвижник'), 2: tx('табиин'), 3: tx('табиин'), 4: tx('табиин'), 5: tx('табиин'), 6: tx('6-е поколение'), 7: tx('7-е поколение'), 8: tx('8-е поколение'), 9: tx('9-е поколение'), 10: tx('10-е поколение'), 11: tx('11-е поколение'), 12: tx('12-е поколение') }

const WORDS: Record<string, string> = {
  'ثقة': tx('надёжный'), 'ثبت': tx('твёрдый'), 'حافظ': tx('хафиз'), 'متقن': tx('точный'), 'مأمون': tx('заслуживающий доверия'), 'حجة': tx('довод'),
  'صدوق': tx('правдивый'), 'حسن': tx('хороший'), 'الحديث': tx('в хадисах'), 'مقبول': tx('принимаемый'), 'ضعيف': tx('слабый'), 'متروك': tx('оставленный'),
  'صحابي': tx('сподвижник'), 'صحابية': tx('сподвижница'), 'صغير': tx('младший'), 'مخضرم': tx('застал обе эпохи'), 'مدلس': tx('допускал тадлис'), 'يرسل': tx('передавал мурсаль'),
  'يخطئ': tx('бывает, ошибается'), 'يهم': tx('бывает, ошибается'), 'أوهام': tx('ошибки'), 'له': '', 'فيه': '', 'لين': tx('мягок в передаче'), 'إمام': tx('имам'), 'فقيه': tx('знаток права'), 'عابد': tx('благочестивый'),
  'جليل': tx('выдающийся'), 'مكثر': tx('передал много'), 'أفراد': tx('передавал одиночные сообщения'),
}
const GRADE_EXACT: Record<string, string> = {
  'ثقة': tx('Надёжный'), 'صحابي': tx('Сподвижник'), 'صدوق حسن الحديث': tx('Правдивый, его хадисы хорошие'), 'ثقة ثبت': tx('Надёжный, твёрдый в передаче'),
  'ثقة حافظ': tx('Надёжный, хафиз'), 'مقبول': tx('Принимаемый (при подтверждении)'), 'له رؤية': tx('Видел Пророка ﷺ'), 'ضعيف الحديث': tx('Слабый в хадисах'),
  'صحابي صغير': tx('Младший сподвижник'), 'مختلف في صحبته': tx('О его сподвижничестве спорят'), 'لم تثبت له صحبة': tx('Сподвижничество не доказано'),
}
export const gradeRu = (r?: string) => {
  if (!r) return ''
  if (GRADE_EXACT[r]) return GRADE_EXACT[r]
  const t = r.split(/\s+/).map((w) => WORDS[w]).filter((x) => x !== undefined && x !== '')
  if (!t.length) return ''
  const s = t.join(', ')
  return s[0].toUpperCase() + s.slice(1)
}
/** Начало русского перевода оценки — для значка, если короткого шаблона нет */
export const shortTr = (tr?: string | null) => {
  if (!tr) return ''
  const s = tr.replace(/\{\{\w+\|([^}]+)\}\}/g, '$1').split(/[.;:]/)[0].trim()
  return s.length <= 48 ? s : ''
}
// цвет значка оценки: надёжные — зелёный, «правдивый» и с оговорками — золотой, слабые — красный
export const tone = (r?: string) => (!r ? 'n' : /ضعيف|متروك|منكر|كذاب|متهم|ليس/.test(r) ? 'bad' : /^ثقة|صحابي|صحابية|له رؤية|مخضرم|إمام|ثبت|حافظ/.test(r) && !/إلا|رمي|يخطئ|يهم/.test(r) ? 'good' : 'mid')
