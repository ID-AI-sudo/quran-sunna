// Каталог переводов смыслов Корана и тафсиров по языкам. Данные — scripts/fetch-translations.mjs
// (Кулиев и Абу Адель лежат прямо в файлах сур quran/NNN.json, ас-Саади по-русски — в tafsir/NNN.json).
import type { Lang } from '../types/i18n'
import type { QuranSource } from '../types/translations'
import { currentLang } from '../i18n'
import { t } from '../i18n'
import { RU_IBNKATHIR } from './features'

export const TRANSLATIONS: QuranSource[] = [
  { id: 'ku', lang: 'ru', name: t('Эльмир Кулиев'), src: t('Перевод смыслов, издание Комплекса короля Фахда') },
  { id: 'aa', lang: 'ru', name: t('Абу Адель'), src: 'Quran.com' },
  { id: 'en_saheeh', lang: 'en', name: 'Saheeh International', src: 'Quran.com' },
  { id: 'en_haleem', lang: 'en', name: 'M. A. S. Abdel Haleem', src: 'Quran.com' },
  { id: 'en_hilali', lang: 'en', name: 'Al-Hilali & Muhsin Khan', src: 'QuranEnc.com' },
  { id: 'en_rwwad', lang: 'en', name: 'Rowwad Translation Center', src: 'QuranEnc.com' },
  { id: 'ar_muyassar', lang: 'ar', name: 'التفسير الميسر', src: 'Quran.com' },
  { id: 'tr_diyanet', lang: 'tr', name: 'Diyanet İşleri', src: 'Quran.com' },
  { id: 'tr_rwwad', lang: 'tr', name: 'Rowwad Tercüme Merkezi', src: 'QuranEnc.com' },
  { id: 'tr_shaban', lang: 'tr', name: 'Şaban Britch', src: 'QuranEnc.com' },
  { id: 'tr_shahin', lang: 'tr', name: 'Ali Özek ve arkadaşları', src: 'QuranEnc.com' },
  { id: 'kk_altai', lang: 'kk', name: 'Халифа Алтай', src: 'QuranEnc.com' },
  { id: 'uz_sodiq', lang: 'uz', name: 'Muhammad Sodiq Muhammad Yusuf', src: 'Quran.com' },
  { id: 'uz_mansour', lang: 'uz', name: 'Alouddin Mansur', src: 'QuranEnc.com' },
  { id: 'uz_rwwad', lang: 'uz', name: 'Rowwad tarjima markazi', src: 'QuranEnc.com' },
  { id: 'tt_nugman', lang: 'tt', name: 'Татарча тәрҗемә', src: 'Quran.com' },
  { id: 'uk_yakubovych', lang: 'uk', name: 'Михайло Якубович', src: 'QuranEnc.com' },
  { id: 'ce_magomedov', lang: 'ce', name: 'Магомед Магомедов', src: 'Quran.com' },
]

export const TAFSIRS: QuranSource[] = [
  { id: 'ru_saadi', lang: 'ru', name: t('Тафсир ас-Саади'), src: 'Quran.com' },
  ...(RU_IBNKATHIR ? [{ id: 'ru_ibnkathir', lang: 'ru' as Lang, name: t('Тафсир Ибн Касира'), src: 'quran-online.ru' }] : []),
  { id: 'ru_mukhtasar', lang: 'ru', name: t('Аль-Мухтасар (краткий тафсир)'), src: 'QuranEnc.com' },
  ...(RU_IBNKATHIR ? [{ id: 'ru_qurtubi', lang: 'ru' as Lang, name: t('Тафсир аль-Куртуби (суры 16–19, 36)'), src: 'quran-online.ru' }] : []),
  { id: 'en_mukhtasar', lang: 'en', name: 'Al-Mukhtasar', src: 'QuranEnc.com' },
  { id: 'en_ibnkathir', lang: 'en', name: 'Ibn Kathir (abridged)', src: 'Quran.com' },
  { id: 'en_maarif', lang: 'en', name: "Ma'arif al-Qur'an (Mufti Muhammad Shafi)", src: 'Quran.com' },
  { id: 'ar_saadi', lang: 'ar', name: 'تفسير السعدي', src: 'Quran.com' },
  { id: 'ar_mukhtasar', lang: 'ar', name: 'المختصر في التفسير', src: 'QuranEnc.com' },
  { id: 'ar_ibnkathir', lang: 'ar', name: 'تفسير ابن كثير', src: 'Quran.com' },
  { id: 'ar_tabari', lang: 'ar', name: 'تفسير الطبري', src: 'Quran.com' },
  { id: 'ar_qurtubi', lang: 'ar', name: 'تفسير القرطبي', src: 'Quran.com' },
  { id: 'ar_baghawi', lang: 'ar', name: 'تفسير البغوي', src: 'Quran.com' },
  { id: 'ar_wasit', lang: 'ar', name: 'التفسير الوسيط (طنطاوي)', src: 'Quran.com' },
  { id: 'tr_mukhtasar', lang: 'tr', name: 'Muhtasar Tefsir', src: 'QuranEnc.com' },
  { id: 'uz_mukhtasar', lang: 'uz', name: 'Al-Muxtasar tafsiri', src: 'QuranEnc.com' },
]

/** Перевод по умолчанию для языка интерфейса (для языков без своего тафсира — русский ас-Саади) */
const DEFAULT_TR: Record<Lang, string> = { ru: 'ku', en: 'en_saheeh', ar: 'ar_muyassar', tr: 'tr_diyanet', kk: 'kk_altai', uz: 'uz_sodiq', tt: 'tt_nugman', uk: 'uk_yakubovych', ce: 'ce_magomedov' }
const DEFAULT_TF: Record<Lang, string> = { ru: 'ru_saadi', en: 'en_mukhtasar', ar: 'ar_saadi', tr: 'tr_mukhtasar', kk: 'ru_saadi', uz: 'uz_mukhtasar', tt: 'ru_saadi', uk: 'ru_saadi', ce: 'ru_saadi' }
export const defaultTranslation = (l: Lang = currentLang()) => DEFAULT_TR[l]
export const defaultTafsir = (l: Lang = currentLang()) => DEFAULT_TF[l]

export const translationById = (id: string) => TRANSLATIONS.find((x) => x.id === id) ?? TRANSLATIONS[0]
export const tafsirById = (id: string) => TAFSIRS.find((x) => x.id === id) ?? TAFSIRS[0]

/** Список для выбора: сначала на языке интерфейса, потом остальные */
export function sortedForLang<T extends QuranSource>(list: T[], l: Lang = currentLang()): T[] {
  return [...list.filter((x) => x.lang === l), ...list.filter((x) => x.lang !== l)]
}

/** Название языка источника на языке интерфейса — для подписи в списке */
export const LANG_NAMES: Record<Lang, string> = { ru: t('Русский'), en: t('Английский'), ar: t('Арабский'), tr: t('Турецкий'), kk: t('Казахский'), uz: t('Узбекский'), tt: t('Татарский'), uk: t('Украинский'), ce: t('Чеченский') }
