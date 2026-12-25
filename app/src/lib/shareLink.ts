// Картинка из Telegram на Android: там у мини-приложения нет меню «Поделиться» для файлов, а в браузере телефона оно есть.
// Поэтому открываем в браузере нашу же страницу (screens/SharePage), а карточку передаём прямо в адресе — браузер рисует её сам.
import { currentLang } from '../i18n'
import type { Lang } from '../types/i18n'
import { pageFontFamily } from './fonts'
import type { ShareCard } from './shareImage'

const MARK = '#share='

export interface SharePayload { card: ShareCard; caption: string; style: number; theme: 'light' | 'dark'; tajweed: boolean; lang: Lang }

/** Адрес страницы с этой карточкой */
export function shareLink(card: ShareCard, caption: string, style: number): string {
  const theme = (document.documentElement.dataset.theme ?? 'light') as SharePayload['theme']
  const tajweed = !!card.page && card.arabicFont === pageFontFamily(card.page, true, theme)
  const data: SharePayload = { card, caption, style, theme, tajweed, lang: currentLang() }
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  const code = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return location.origin + location.pathname + MARK + code
}

/** Карточка из адреса; null — приложение открыто как обычно */
export function readShareLink(): SharePayload | null {
  if (!location.hash.startsWith(MARK)) return null
  try {
    const bin = atob(location.hash.slice(MARK.length).replace(/-/g, '+').replace(/_/g, '/'))
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))) as SharePayload
    return typeof p.card?.text === 'string' && typeof p.card.ref === 'string' ? p : null
  } catch { return null }
}
