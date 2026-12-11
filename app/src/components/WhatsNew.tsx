import { useEffect, useState } from 'react'
import { haptic, isNative, openTeacher, TEACHER_URL } from '../lib/telegram'
import { Icon } from './Icon'
import { Sheet, SheetHead } from './ui'
import { freshNews, loadNews, markSeen } from '../lib/news'
import { TAJWEED } from '../lib/features'
import { useUi } from '../store/ui'
import type { News } from '../types/news'
import './WhatsNew.css'
import { t as tx, currentLang } from '../i18n'

// Окно «Что нового»: при открытии приложения показывает новости, которые человек ещё не видел (см. lib/news.ts).
// Те же записи показывает «История обновлений» в настройках.

/** Одна запись: карточки с значком, пояснением, подсказкой «где найти» и картинкой */
export function NewsEntry({ n, onZoom }: { n: News; onZoom: (src: string) => void }) {
  return (
    <div className="wn-item">
      {n.kind === 'message' && <h4>{n.title}</h4>}
      {(isNative ? n.intro : n.introWeb ?? n.intro) && <div className="wn-intro"><b>{tx('Коротко о главном')}</b><p>{isNative ? n.intro : n.introWeb ?? n.intro}</p></div>}
      {n.text && <p>{n.text}</p>}
      {n.points && <ul>{n.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
      {n.cards?.filter((c) => (!c.only || (c.only === 'native') === isNative) && (c.flag !== 'tajweed' || TAJWEED)).map((c, i) => (
        <div key={i} className="wn-card">
          <div className="wn-h">
            <span className="wn-ic" style={{ color: c.color ?? 'var(--gold-ink)' }}><Icon id={c.icon} /></span>
            <b>{c.title}</b>
          </div>
          <p>{c.text}</p>
          {c.tip && <div className="wn-tip">{c.tip}</div>}
          {c.source && (TEACHER_URL
            ? <button className="wn-source link" onClick={() => { haptic.tap(); openTeacher() }}>{c.source} <u>{tx('Канал автора книги')}</u></button>
            : <div className="wn-source">{c.source}</div>)}
          {(c.imgs ?? (c.img ? [c.img] : [])).length > 0 && (
            <div className="wn-shots">
              {(c.imgs ?? [c.img!]).map((src) => (
                <button key={src} className="wn-shot" onClick={() => { haptic.tap(); onZoom(src) }} aria-label={tx('Увеличить картинку')}>
                  <img src={src} alt="" loading="lazy" onError={(e) => { e.currentTarget.parentElement!.style.display = 'none' }} />
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {n.fixes && n.fixes.length > 0 && <div className="wn-fix">{n.fixes.join(' · ')}</div>}
    </div>
  )
}

/** Картинка на весь экран; тап — закрыть */
function Zoom({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div className="wn-zoom" onClick={onClose} role="dialog" aria-label={tx('Картинка')}>
      <img src={src} alt="" />
      <button className="wn-zoom-x" aria-label={tx('Закрыть')}><Icon id="close" /></button>
    </div>
  )
}

export function WhatsNew() {
  const [list, setList] = useState<News[]>([])
  const [stale, setStale] = useState(false) // открыта старая версия приложения
  const [zoom, setZoom] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const check = () =>
      loadNews().then((items) => {
        if (!alive) return
        const fresh = freshNews(items)
        // новости пока только по-русски: на другом языке окно само не открываем (кроме «обновите приложение»)
        const show = fresh.list.length > 0 && (currentLang() === 'ru' || fresh.stale)
        if (show) { setList(fresh.list); setStale(fresh.stale) }
        useUi.setState({ news: show })
      }).catch(() => { useUi.setState({ news: false }) /* нет сети — покажем в другой раз */ })
    const t = setTimeout(check, 1500) // не мешать загрузке и экскурсу
    const onVis = () => { if (!document.hidden) check() } // вернулись в приложение — вдруг вышло новое
    document.addEventListener('visibilitychange', onVis)
    return () => { alive = false; clearTimeout(t); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  if (!list.length) return null
  const close = () => { markSeen(list[0].id); setList([]); useUi.setState({ news: false }) }
  const head = list[0]
  const title = head.kind === 'message' ? tx('Сообщение') : head.version ? tx('Новое в {version}', { version: head.version }) : tx('Что нового')
  return (
    <>
    <Sheet onClose={close} tall>
      <SheetHead title={title} sub={head.date} onClose={close} />
      <div className="body wn">
        <NewsEntry n={head} onZoom={setZoom} />
        {head.kind === 'update' && <p className="wn-older">{tx('Что добавляли в прошлых версиях — в «Настройках» → «Что нового».')}</p>}
        {stale
          ? <button className="bigbtn" onClick={() => { haptic.tap(); markSeen(list[0].id); location.reload() }}>{tx('Обновить приложение')}</button>
          : <button className="bigbtn" onClick={() => { haptic.tap(); close() }}>{tx('Понятно')}</button>}
      </div>
    </Sheet>
      {zoom && <Zoom src={zoom} onClose={() => setZoom(null)} />}
    </>
  )
}

/** История обновлений (настройки): все версии, новые сверху */
export function NewsHistory({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<News[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [zoom, setZoom] = useState<string | null>(null)
  const [ver, setVer] = useState<string>('') // выбранная запись; '' — первая (самая новая)
  useEffect(() => { loadNews().then(setItems).catch(() => setFailed(true)) }, [])
  const shown = items ? items.filter((n) => n.id === (ver || items[0]?.id)) : []
  const label = (n: News) => (n.kind === 'update' && n.version ? n.version : n.title)
  return (
    <>
    <Sheet onClose={onClose} tall>
      <SheetHead title={tx('Что нового')} sub={tx('История обновлений')} onClose={onClose} />
      <div className="body wn">
        {!items && !failed && <div className="loading">{tx('Загрузка…')}</div>}
        {failed && <div className="empty">{tx('Не удалось загрузить. Проверьте интернет')}</div>}
        {items && items.length > 1 && (
          <div className="wn-pick" role="tablist" aria-label={tx('Версия')}>
            {items.map((n, i) => <button key={n.id} role="tab" className={n.id === (ver || items[0].id) ? 'on' : ''} onClick={() => { haptic.tap(); setVer(i === 0 ? '' : n.id) }}>{label(n)}</button>)}
          </div>
        )}
        {shown.map((n) => (
          <div key={n.id}>
            <div className="wn-ver">{n.kind === 'update' && n.version ? tx('Версия {version}', { version: n.version }) : n.title}<small> · {n.date}</small></div>
            <NewsEntry n={n} onZoom={setZoom} />
          </div>
        ))}
      </div>
    </Sheet>
      {zoom && <Zoom src={zoom} onClose={() => setZoom(null)} />}
    </>
  )
}
