// Отправка картинки средствами Telegram: сервер (bot/share-card) готовит сообщение, Telegram показывает выбор чата.
// Нужна там, где у встроенного браузера нет отправки файлов (Telegram на Android).

import { canShareMessage, shareMessage, tgInitData, type ShareOutcome } from './telegram'

const FN = 'https://ynqbnqkihojqlawhhiqg.supabase.co/functions/v1/share-card'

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

export async function sendViaTelegram(blob: Blob, caption: string): Promise<ShareOutcome> {
  if (!canShareMessage()) return 'unavailable'
  try {
    const r = await fetch(FN, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ initData: tgInitData(), caption, ...(await toJpeg(blob)) }),
    })
    const j = await r.json()
    return r.ok && j.id ? await shareMessage(String(j.id)) : 'unavailable'
  } catch { return 'unavailable' }
}
