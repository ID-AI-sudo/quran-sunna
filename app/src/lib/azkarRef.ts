// Источники азкаров приходят на английском («Al-Bukhari, cf. Al-Asqalani, Fathul-Bari 11/113») — показываем по-русски.
// И подбираем хадис из самого приложения, где приведены эти слова (public/data/azkar-hadith.json, scripts/build-azkar-hadith.mjs).
import { DATA_BASE } from './data'

/** замены по порядку: сначала длинные названия книг */
const RU: [RegExp, string][] = [
  [/Al-Albani's Sahih (?:[Aa]t-\s?)?Tirm(?:iz|ith)i/g, '«Сахих ат-Тирмизи» аль-Албани'],
  [/Sahih (?:[Aa]t-\s?)?Tirm(?:iz|ith)i/g, '«Сахих ат-Тирмизи»'],
  [/Sahih Ibn M(?:a|d)jah/g, '«Сахих Ибн Маджа»'],
  [/Sahih Abu Dawud/g, '«Сахих Абу Дауд»'],
  [/Sahih An-Nasa'i/g, '«Сахих ан-Насаи»'],
  [/(?:Sahihul-|Sahih [Aa]l-)Jami'(?: [Aa]s-Saghir)?|[Aa]l-Jami' [Aa]s-Saghir/g, '«Сахих аль-Джами‘ ас-сагир»'],
  [/Sahih at-Targhib wa(?:t-| )(?:at-)?Tarhib/g, '«Сахих ат-Таргиб ва-т-тархиб»'],
  [/at-Targhib wa(?:t-| )(?:at-)?Tarhib/g, '«ат-Таргиб ва-т-тархиб»'],
  [/Silsilatul al-Ahadith as-Sahihah/g, '«ас-Сильсиля ас-сахиха»'],
  [/'?Irwa'(?:ul-| al-)(?:Ghalil|Ghain)|'Irwa'ul Ghalil/g, '«Ирва аль-галиль»'],
  [/Majma' az-Zawaid/g, '«Маджма‘ аз-заваид»'],
  [/Mukhtasar Shamd'il At-Tirmizi/g, '«Мухтасар аш-Шамаиль» ат-Тирмизи'],
  [/Zadul-Ma'ad/g, '«Зад аль-ма‘ад»'],
  [/'Amalul-Yawm wal-Laylah/g, '«Амаль аль-йаум ва-ль-лейля»'],
  [/Fathul[- ]Bari/g, '«Фатх аль-Бари»'],
  [/Al-Azkar/g, '«аль-Азкар»'],
  [/Al-Mughni/g, '«аль-Мугни»'],
  [/Kitabul-Jana'iz/g, '«Китаб аль-джанаиз»'],
  [/Al-Muwatta'/g, '«аль-Муватта»'],
  [/Ibn Al-Qayyim's/g, 'Ибн аль-Каййима'],
  [/Al-Qayyim's/g, 'аль-Каййима'],
  [/Ibn As-?\s?Sunni|As-Sunni/g, 'Ибн ас-Сунни'],
  [/Ibn Majah|Ibn Mdjah/g, 'Ибн Маджа'],
  [/Ibn Hibban/g, 'Ибн Хиббан'],
  [/Ibn Khuzaymah/g, 'Ибн Хузайма'],
  [/Ibn Qudamah/g, 'Ибн Кудама'],
  [/(?:Al-)?Bukhari/g, 'аль-Бухари'],
  [/Muslim/g, 'Муслим'],
  [/Abu Dawud/g, 'Абу Дауд'],
  [/At-\s?Tirm(?:iz|ith)i/g, 'ат-Тирмизи'],
  [/An-Nasa'i/g, 'ан-Насаи'],
  [/An-Nawawi/g, 'ан-Навави'],
  [/Ahmad/g, 'Ахмад'],
  [/Al-Hakim/g, 'аль-Хаким'],
  [/Al-Bayhaqi/g, 'аль-Байхаки'],
  [/At-Tab(?:a|)rani|at-Tabarani/g, 'ат-Табарани'],
  [/Ad-Darimi/g, 'ад-Дарими'],
  [/Ad-Daraqutni/g, 'ад-Даракутни'],
  [/Al-Baghawi/g, 'аль-Багави'],
  [/Al-Asqalani/g, 'аль-Аскаляни'],
  [/[Aa]l-Albani/g, 'аль-Албани'],
  [/Malik/g, 'Малик'],
  [/Qur'an Al-'Imran/g, 'Коран, «Аль Имран»'],
  [/Al-'Imran/g, '«Аль Имран»'],
  [/Qur'an/g, 'Коран'],
  [/Al-Ikhlas/g, '«аль-Ихляс»'],
  [/Al-Falaq/g, '«аль-Фаляк»'],
  [/An-Nas\b/g, '«ан-Нас»'],
  [/Al-Baqarah/g, '«аль-Бакара»'],
  [/Al-Hadid/g, '«аль-Хадид»'],
  [/Surah/g, 'сура'],
  [/See also/g, 'См. также'],
  [/for a shorter account/g, '— краткое изложение'],
  [/graded it authentic/g, 'признал достоверным'],
  [/with an authentic chain/g, 'с достоверным иснадом'],
  [/\bhasan\b/g, 'хасан'],
  [/Hadith no\.\s*/g, 'хадис № '],
  [/\bno\.\s*/g, '№ '],
  [/\bp\.\s*/g, 'с. '],
  [/\\n\s*/g, ' '], // в паре источников остался буквальный перенос «\n»
  [/\bSahih\b/g, '«Сахих»'],
  [/\bcf\./g, 'см.'],
  [/\band\b/g, 'и'],
  [/\bwa\b/g, 'и'],
]
export const refRu = (ref: string) => RU.reduce((s, [re, to]) => s.replace(re, to), ref)

export interface AzkarHadith { c: 'bukhari' | 'muslim' | 'riyad' | 'nawawi' | 'enc'; b?: number; i?: number; h?: string; id?: number; w: number }
let links: Promise<Record<string, AzkarHadith[]>> | null = null
export function loadAzkarHadith() {
  if (!links) {
    links = fetch(DATA_BASE + 'azkar-hadith.json').then((r) => (r.ok ? (r.json() as Promise<Record<string, AzkarHadith[]>>) : {}))
    links.catch(() => { links = null })
  }
  return links
}
