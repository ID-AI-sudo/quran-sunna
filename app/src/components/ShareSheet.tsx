import { useEffect, useRef, useState } from 'react'
import { renderShareCard, sendCardImage, SHARE_STYLES, type ShareCard } from '../lib/shareImage'
import { haptic, inTelegram } from '../lib/telegram'
import { prepareTgShare, type TgShareWays } from '../lib/tgShareImage'
import { Icon } from './Icon'
import { Sheet, SheetHead } from './ui'
import { t } from '../i18n'

/** Выбор фона листанием (25 видов) пока выключен: остаётся один вид «как в приложении». Включить: true */
const SHARE_BACKGROUNDS = false

const KEY = 'share_style_v1'
const readIdx = () => {
  if (!SHARE_BACKGROUNDS) return 0
  try { return Math.min(Math.max(Number(localStorage.getItem(KEY)) || 0, 0), SHARE_STYLES - 1) } catch { return 0 } }

/** Окно «Поделиться картинкой»: видно, как будет выглядеть картинка; стрелками (или свайпом) листаются фоны */
export function ShareSheet({ card, caption, onClose }: { card: ShareCard; caption: string; onClose: () => void }) {
  const [idx, setIdx] = useState(readIdx)
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  // Telegram на Android: файл отправить нельзя, вместо кнопки «Отправить» — способы на выбор
  const [ways, setWays] = useState<TgShareWays | null>(null)
  // картинку держим готовой: отправка должна начаться сразу по нажатию, иначе iPhone отклоняет «Поделиться»
  const cache = useRef(new Map<number, { url: string; blob: Blob }>())
  const swipe = useRef<number | null>(null)

  useEffect(() => {
    let live = true
    const render = async (i: number) => {
      if (cache.current.has(i)) return cache.current.get(i)!.url
      const blob = await renderShareCard(card, i)
      const u = URL.createObjectURL(blob)
      cache.current.set(i, { url: u, blob })
      return u
    }
    render(idx).then((u) => {
      if (!live) return
      setUrl(u)
      // заранее рисуем соседние виды, чтобы листание было мгновенным
      render((idx + 1) % SHARE_STYLES).catch(() => {})
      render((idx - 1 + SHARE_STYLES) % SHARE_STYLES).catch(() => {})
    }).catch(() => {})
    if (SHARE_BACKGROUNDS) try { localStorage.setItem(KEY, String(idx)) } catch { /* ignore */ }
    return () => { live = false }
  }, [idx, card])
  useEffect(() => { const c = cache.current; return () => c.forEach((v) => URL.revokeObjectURL(v.url)) }, [])

  const go = (d: number) => { haptic.tick(); setIdx((i) => (i + d + SHARE_STYLES) % SHARE_STYLES) }

  const send = () => {
    const ready = cache.current.get(idx)
    if (!ready || busy) return
    haptic.tap()
    setBusy(true); setFailed(false)
    sendCardImage(ready.blob, card.kind, caption)
      .then(async (r) => {
        if (r === 'sent') onClose()
        else if (r === 'unavailable') { if (inTelegram) setWays(await prepareTgShare(ready.blob, caption)); else setFailed(true) }
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false))
  }

  /** Нажат один из способов: сбой показываем подсказкой, отправку в чат — закрытием окна */
  const way = async (go: () => void | Promise<unknown>) => {
    haptic.tap(); setFailed(false)
    try { const r = await go(); if (r === 'sent') onClose(); else if (r === 'unavailable') setFailed(true) } catch { setFailed(true) }
  }

  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Картинка для отправки')} sub={SHARE_BACKGROUNDS ? t('Листайте виды стрелками или свайпом') : t('Так она будет выглядеть')} onClose={onClose} />
      <div className="shr-wrap"
        onTouchStart={(e) => { if (SHARE_BACKGROUNDS) swipe.current = e.touches[0].clientX }}
        onTouchEnd={(e) => {
          if (!SHARE_BACKGROUNDS) return
          const x0 = swipe.current; swipe.current = null
          if (x0 !== null && Math.abs(e.changedTouches[0].clientX - x0) > 50) go(e.changedTouches[0].clientX < x0 ? 1 : -1)
        }}>
        {url ? <img className="shr-img" src={url} alt={t('Предпросмотр')} draggable={false} /> : <div className="loading">{t('Рисую…')}</div>}
      </div>
      {SHARE_BACKGROUNDS && <div className="shr-nav">
        <button className="sq" onClick={() => go(-1)} aria-label={t('Предыдущий вид')}><Icon id="back" /></button>
        <span>{idx === 0 ? t('Как в приложении') : t('Вид {n} из {SHARE_STYLES}', { n: idx + 1, SHARE_STYLES })}</span>
        <button className="sq" onClick={() => go(1)} aria-label={t('Следующий вид')}><Icon id="right" /></button>
      </div>}
      {failed && <p className="hz-tip">{t('Здесь не получается отправить файл. Сделайте снимок экрана или поделитесь текстом.')}</p>}
      {ways ? <div className="shr-pick">
        <button className="bigbtn" onClick={() => way(ways.apps)}><Icon id="share" />{t('В любое приложение')}</button>
        {ways.chat && <button className="bigbtn" onClick={() => way(ways.chat!)}><Icon id="share" />{t('В чат Telegram')}</button>}
        {ways.save && <button className="bigbtn" onClick={() => way(ways.save!)}><Icon id="download" />{t('Сохранить в телефон')}</button>}
      </div>
      : <button className="bigbtn" disabled={!url || busy} onClick={send}><Icon id="share" />{busy ? t('Загрузка…') : t('Отправить')}</button>}
    </Sheet>
  )
}
