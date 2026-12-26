import { t } from '../i18n'
// Личный план обучения: ответы опросника → список шагов «по очереди» (правила, без ИИ). См. docs/06-personal-plan.md

export type QuranLevel = 'none' | 'short' | 'j30' | 'more' | 'custom'
export type HadithLevel = 'none' | 'few' | 'nawawi'
export type Goal = 'quran' | 'hadith' | 'names' | 'azkar' | 'words' | 'tajweed'
/** known — суры, которые человек отметил как заученные (при quran: 'custom') */
export interface PlanAnswers { quran: QuranLevel; hadith: HadithLevel; goals: Goal[]; minutes: 5 | 10 | 20 | 30; known?: number[] }
export interface PlanStep { title: string; sub: string; to: string; surahs?: number[] }

export const DEFAULT_ANSWERS: PlanAnswers = { quran: 'none', hadith: 'none', goals: ['quran', 'hadith'], minutes: 10 }

/** Сколько новых аятов или хадисов в день при таком времени */
export const perDay = (m: PlanAnswers['minutes']) => (m <= 5 ? 1 : m <= 10 ? 2 : m <= 20 ? 3 : 5)

const learn = (s: number) => `/hifz/quran/learn?s=${s}&a=1`

export function buildPlan(a: PlanAnswers): PlanStep[] {
  const out: PlanStep[] = []
  // таджвид всегда первым: сначала научиться читать правильно, потом заучивать — переучивать выученное с ошибками труднее
  if (a.goals.includes('tajweed')) out.push({ title: t('Таджвид'), sub: t('Сначала: научиться читать без ошибок, потом заучивать'), to: '/tajweed' })
  if (a.goals.includes('quran')) {
    if (a.quran === 'none') {
      out.push({ title: t('Аль-Фатиха'), sub: t('Сура, без которой нет намаза'), to: learn(1), surahs: [1] })
      out.push({ title: t('Аль-Ихлас, Аль-Фаляк, Ан-Нас'), sub: t('Самые короткие суры для намаза'), to: learn(112), surahs: [112, 113, 114] })
      out.push({ title: t('Аль-Каусар, Аль-Аср, Ан-Наср'), sub: t('Ещё три короткие суры'), to: learn(108), surahs: [108, 103, 110] })
    } else if (a.quran === 'short') {
      out.push({ title: t('Закрепить Аль-Фатиху и короткие суры'), sub: t('Повторять по интервалам'), to: learn(1), surahs: [1, 112, 113, 114] })
      out.push({ title: t('Продолжить джуз 30'), sub: t('Ад-Духа, Аш-Шарх, Ат-Тин'), to: learn(93), surahs: [93, 94, 95] })
    } else if (a.quran === 'j30') {
      out.push({ title: t('Дальше по джузу 30'), sub: t('С того места, где вы остановились'), to: learn(91), surahs: [91, 92, 93] })
    } else if (a.quran === 'custom') {
      const known = new Set(a.known ?? [])
      const next = Array.from({ length: 37 }, (_, i) => 114 - i).find((s) => !known.has(s))
      out.push({ title: t('Закрепить заученные суры'), sub: t('Отмечено сур: {size}. Они сами вернутся на повтор', { size: known.size }), to: '/hifz/quran' })
      if (next) out.push({ title: t('Учить дальше'), sub: t('Следующая сура 30-го джуза, которую вы ещё не знаете'), to: learn(next), surahs: [next] })
    } else {
      out.push({ title: t('Продолжить заучивание Корана'), sub: t('Следующая сура на выбор'), to: '/hifz/quran', surahs: [67] })
    }
  }
  if (a.goals.includes('hadith')) {
    if (a.hadith === 'none') out.push({ title: t('40 хадисов ан-Навави'), sub: t('Первые хадисы: коротко и самое важное'), to: '/hifz' })
    else if (a.hadith === 'few') out.push({ title: t('Продолжить 40 хадисов ан-Навави'), sub: t('Дальше по плану на день'), to: '/hifz' })
    else out.push({ title: t('Рияд ас-Салихин'), sub: t('Читать и выбирать хадисы для заучивания'), to: '/hadith' })
  }
  if (a.goals.includes('words')) out.push({ title: t('100 самых частых слов Корана'), sub: t('Сто слов — больше половины текста: так начинаешь понимать Коран'), to: '/hifz/words' })
  if (a.goals.includes('names')) out.push({ title: t('99 имён Аллаха'), sub: t('По одному в день: значение и заучивание'), to: '/names/learn' })
  if (a.goals.includes('azkar')) out.push({ title: t('Утренние и вечерние азкары'), sub: t('Каждый день после намаза'), to: '/azkar' })
  return out
}
