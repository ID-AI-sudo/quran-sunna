import { t } from '../i18n'
// Главные разделы экрана «Темы»: плитки, которые собирают нужные ветки тематического указателя (номера — как в data/topics.json).

export interface TopicTile { title: string; icon: string; ids: number[] }

export const TOPIC_TILES: TopicTile[] = [
  { title: t('Пять столпов ислама'), icon: 'kaaba', ids: [1898] },
  { title: t('Семья и брак'), icon: 'heart', ids: [904, 566, 755, 1255, 2262] },
  { title: t('Грехи и прощение'), icon: 'flame', ids: [2491, 2510, 1465, 2467] },
  { title: t('Мольбы'), icon: 'hands', ids: [2068, 2473] },
  { title: t('Пророки'), icon: 'star', ids: [2284] },
  { title: t('Истории и притчи'), icon: 'scroll', ids: [2361, 2380] },
  { title: t('Рай и Ад'), icon: 'sunrise', ids: [15, 66, 2186] },
  { title: t('Качества Аллаха'), icon: 'sun', ids: [1901] },
  { title: t('Коран'), icon: 'book', ids: [61] },
  { title: t('Пророк Мухаммад ﷺ'), icon: 'moon', ids: [2011] },
  { title: t('Деньги и право'), icon: 'cup', ids: [2209, 2227] },
  { title: t('Этикет и поведение'), icon: 'users', ids: [2238] },
  { title: t('Невидимый мир'), icon: 'cloud', ids: [1837, 2425] },
  { title: t('Творение и природа'), icon: 'leaf', ids: [1927, 1963, 1999] },
]

/** «Часто ищут»: быстрые переходы к отдельным темам */
export const POPULAR_TOPICS: { label: string; id: number }[] = [
  { label: t('Терпение'), id: 2272 },
  { label: t('Прощение'), id: 1465 },
  { label: t('Милостыня'), id: 2084 },
  { label: t('Дуа'), id: 2068 },
  { label: t('Пост'), id: 618 },
  { label: t('Развод'), id: 566 },
  { label: t('Справедливость'), id: 1556 },
  { label: t('Смерть'), id: 538 },
]
