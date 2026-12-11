// Функции, которые пока скрыты или видны только в тестовой версии (и при разработке).

const TEST = import.meta.env.DEV || (typeof location !== 'undefined' && location.pathname.includes('/test/'))

/** Проверка голосом («Сказать вслух»): запись ответа и сверка слов, ИИ-помощник, платный доступ.
 *  Пока дорабатывается — выключена везде, и в тестовой версии тоже. Включать только по просьбе. */
export const VOICE_CHECK: boolean = false

/** Курс таджвида (docs/10-tajweed-plan.md): только в тестовой версии и в тестовом APK (переменная VITE_TEST_FEATURES) */
export const TAJWEED = TEST || import.meta.env.VITE_TEST_FEATURES === '1'
