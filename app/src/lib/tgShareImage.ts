// Картинка из Telegram на Android: у встроенного браузера нет отправки файлов, поэтому картинка на время кладётся на сервер
// (bot/share-card), а дальше три способа: чат Telegram, любое приложение (меню «Поделиться» в браузере телефона), сохранить в телефон.

import { currentLang } from '../i18n'
import { canSaveFile, canShareMessage, openInBrowser, saveFile, shareMessage, tgInitData, type ShareOutcome } from './telegram'

const HOST = 'https://ynqbnqkihojqlawhhiqg.supabase.co'
const FN = `${HOST}/functions/v1/share-card`
const FILES = `${HOST}/storage/v1/object/public/share-cards/`

/** Telegram принимает только JPEG */
async function toJpeg(blob: Blob) {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = img.naturalWidth; cv.height = img.naturalHeight
    const ctx = cv.getContext('2d')!
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height)
    ctx.drawImage(img, 0, 0)
    return { image: cv.toDataURL('image/jpeg', 0.92).split(',')[1], width: cv.width, height: cv.height }
  } finally { URL.revokeObjectURL(url) }
}

/** Чем можно отправить картинку; чего этот Telegram не умеет — того нет */
export interface TgShareWays {
  chat?: () => Promise<ShareOutcome>
  save?: () => void
  /** меню «Поделиться» телефона: WhatsApp, заметки и всё остальное */
  apps: () => void
}

/** Положить картинку на сервер и вернуть способы отправки */
export async function prepareTgShare(blob: Blob, caption: string): Promise<TgShareWays> {
  const r = await fetch(FN, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ initData: tgInitData(), caption, ...(await toJpeg(blob)) }),
  })
  const j = await r.json() as { id?: string | null; path?: string }
  if (!r.ok || !j.path) throw new Error('share-card')
  const { id, path } = j
  const page = new URL('share.html', location.href)
  page.hash = new URLSearchParams({ i: path, t: caption, l: currentLang() }).toString()
  return {
    chat: id && canShareMessage() ? () => shareMessage(id) : undefined,
    save: canSaveFile() ? () => saveFile(`${FILES}${path}?download=quran-sunna.jpg`, 'quran-sunna.jpg') : undefined,
    apps: () => openInBrowser(page.href),
  }
}
