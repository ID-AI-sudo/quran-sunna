// «Что нового»: загрузка новостей и что человек уже видел.
// Новости лежат в public/updates.json и подгружаются с сайта каждый раз заново — поэтому
// сообщение можно добавить и без изменения кода. Новичкам (первый запуск) окно не показываем.
import type { News, NewsCard } from '../types/news'
import { currentLang } from '../i18n'

declare const __NEWS_LATEST__: string // последняя новость на момент сборки (vite.config.ts)

const SEEN = 'news_seen_v1'
const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* приватный режим */ } }

// тексты новостей на других языках лежат в public/updates-lang/<язык>.json: { id новости: { date, title, intro, introWeb, cards: [{ title, text, tip }], fixes } }; картинки и порядок карточек — общие
const NEWS_LANGS = ['en', 'tr', 'ar']
type NewsPack = Record<string, Partial<Pick<News, 'date' | 'title' | 'intro' | 'introWeb' | 'fixes'>> & { cards?: Partial<NewsCard>[] }>

export async function loadNews(): Promise<News[]> {
  const items = await fetch('updates.json', { cache: 'no-store' }).then((r) => r.json()).then((d: { items: News[] }) => d.items ?? [])
  const lang = currentLang()
  if (!NEWS_LANGS.includes(lang)) return items
  const pack: NewsPack = await fetch(`updates-lang/${lang}.json`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  return items.map((n) => {
    const p = pack[n.id]
    if (!p) return n
    return { ...n, ...p, cards: n.cards?.map((c, i) => ({ ...c, ...(p.cards?.[i] ?? {}) })) }
  })
}

/** Запомнить: всё до этой новости включительно прочитано */
export const markSeen = (id: string) => write(SEEN, id)

/** Что показать при запуске: только самую новую непрочитанную новость — прошлые версии лежат в настройках («Что нового»).
 *  stale — открыта старая версия приложения */
export function freshNews(items: News[]): { list: News[]; stale: boolean } {
  const none = { list: [], stale: false }
  if (!items.length) return none
  if (/[?&]news/.test(location.search)) return { list: items.slice(0, 1), stale: false } // просмотр окна: ?news
  const seen = read(SEEN)
  // нет отметки на этом устройстве — новичок или новое устройство/очищенный кэш (прогресс приходит из облака, отметка — нет):
  // старую новость не показываем, следующая покажется как обычно
  if (seen === null) { markSeen(items[0].id); return none }
  const idx = seen ? items.findIndex((n) => n.id === seen) : items.length
  const list = idx === 0 ? [] : items.slice(0, 1)
  return { list, stale: list.length > 0 && items[0].id !== __NEWS_LATEST__ }
}
