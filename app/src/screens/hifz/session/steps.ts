import { t } from '../../../i18n'
// Урок заучивания Корана: шаги, скорости, ограничения

export type Step = 'read' | 'show2' | 'show3' | 'next' | 'tell'
export const STEP_NAME: Record<Step, string> = {
  read: t('Слушать и читать'), show2: t('Видно слово через одно'), show3: t('Видно слово через два'), next: t('Продолжи аят'), tell: t('Прочитай по памяти'),
}
/** Скорости чтеца */
export const RATES = [0.5, 0.75, 1, 1.25, 1.5]
export const rateL = (r: number) => String(r).replace('.', ',') + '×'
/** «Продолжи аят»: сколько первых слов видно (у коротких аятов — одно) */
export const headWords = (n: number) => (n <= 3 ? 1 : n <= 8 ? 2 : 3)
/** В повторении за раз — не больше стольких отрывков (самые давние); остальные подождут до завтра */
export const REVIEW_MAX = 10
