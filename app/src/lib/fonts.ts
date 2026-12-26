// Шрифты страниц Мединского мусхафа (Комплекс короля Фахда, QPC). У каждой из 604 страниц свой шрифт,
// каждое слово — готовый глиф. Используются во всех режимах чтения:
//  V2 — обычный текст, V4 — с цветным таджвидом (цвета печатного мусхафа с таджвидом).
// V4 — один файл на обе темы (v4c): внутри цвета слоями COLR версии 0 (хотя у Quran.com папка зовётся colrv1), их понимает и Safari.
// Старым iPhone (до iOS 15.4, нет font-palette) — OT-SVG: вчетверо тяжелее и отдельные файлы для светлой и тёмной темы.
// Скачанный шрифт сохраняется на телефоне (IndexedDB) — второй раз страница открывается мгновенно и без сети.
// Пока берём с CDN Quran.com; перед релизом перенесём к себе.

import { useEffect, useRef, useState, type RefObject } from 'react'
import { create } from 'zustand'
import { Capacitor } from '@capacitor/core'
import { cachedBuffer } from './net'
import { idbGet } from './idb'
import { TOTAL_PAGES } from './data'
import { useUi } from '../store/ui'
import { t } from '../i18n'

/** Какие шрифты вшиты в приложение из магазина (Android: обычный и с таджвидом; iPhone: только обычный). См. scripts/bundle-fonts.mjs */
const platform = Capacitor.getPlatform()
// Какие шрифты лежат внутри приложения. Сборка для Google Play кладёт только v2 (VITE_BUNDLED_FONTS=v2) — иначе файл больше 200 МБ
const BUNDLED = import.meta.env.VITE_BUNDLED_FONTS ? String(import.meta.env.VITE_BUNDLED_FONTS).split(',') : platform === 'android' ? ['v2', 'v4c'] : platform === 'ios' ? ['v2'] : []
export const isBundled = (variant: string) => BUNDLED.includes(variant)
const localFont = (p: number, variant: string) => `${import.meta.env.BASE_URL}fonts/${variant}/p${p}.woff2`

type Theme = 'light' | 'dark'

/** Движок Safari (все браузеры на iOS, Telegram на iPhone/Mac) */
const appleWebKit = (() => {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua)) return true
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true // iPadOS
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android|Edg|OPR/.test(ua)
})()

/** Старый Safari: не умеет выбирать тёмную палитру шрифта — ему таджвид в формате OT-SVG */
export const oldSafari = appleWebKit && !(typeof CSS !== 'undefined' && CSS.supports?.('font-palette', 'normal'))

/** Вариант шрифтов для текущих настроек: v2 · v4c (COLR) · v4s-light / v4s-dark (OT-SVG) */
export const fontVariant = (tajweed: boolean, theme: Theme) => (!tajweed ? 'v2' : oldSafari ? `v4s-${theme}` : 'v4c')

export function fontUrl(p: number, variant: string) {
  if (variant === 'v2') return `https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p${p}.woff2`
  if (variant === 'v4c') return `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`
  return `https://verses.quran.foundation/fonts/quran/hafs/v4/ot-svg/${variant.slice(4)}/woff2/p${p}.woff2`
}
/** Наша копия шрифтов (репозиторий quran-fonts). Она пробуется первой: раз приложение открылось, наш адрес у человека работает */
const MIRROR = 'https://id-ai-sudo.github.io/quran-fonts'
const MIRRORED = ['v2', 'v4c']
/** Откуда качать шрифт страницы — по порядку */
export const fontUrls = (p: number, variant: string) => (MIRRORED.includes(variant) ? [`${MIRROR}/${variant}/p${p}.woff2`, fontUrl(p, variant)] : [fontUrl(p, variant)])
/** Примерный размер всех 604 страниц, МБ */
export const fontsMb = (variant: string) => (variant === 'v2' ? 100 : variant === 'v4c' ? 52 : 207)
export const fontKey = (p: number, variant: string) => `font:${variant}:p${p}`

export function pageFontFamily(p: number, tajweed: boolean, theme: Theme) {
  const v = fontVariant(tajweed, theme)
  return v === 'v2' ? `QPC-p${p}` : v === 'v4c' ? `QPCT-p${p}` : `QPCT-${theme}-p${p}`
}

/** Тёмная палитра цветного шрифта COLR (для OT-SVG есть отдельный тёмный файл) */
export const pagePalette = (p: number) => (oldSafari ? 'normal' : `--tjdark-${p}`)

// какие шрифты уже готовы — чтобы не показывать «квадратики» до загрузки
export const useFonts = create<{ ready: Record<string, true> }>(() => ({ ready: {} }))
export const useFontReady = (family: string) => useFonts((s) => !!s.ready[family])

const pending = new Map<string, Promise<void>>()
let paletteStyle: HTMLStyleElement | null = null

/** Загрузить шрифт страницы (с телефона или из сети) и подключить */
export function loadPageFont(p: number, tajweed: boolean, theme: Theme): Promise<void> {
  const family = pageFontFamily(p, tajweed, theme)
  if (useFonts.getState().ready[family]) return Promise.resolve()
  if (!pending.has(family)) {
    const variant = fontVariant(tajweed, theme)
    const remote = () => cachedBuffer(fontKey(p, variant), fontUrls(p, variant)).catch(async (e) => {
      // на iPhone раньше скачивались файлы OT-SVG: нет сети — берём уже сохранённый
      const old = appleWebKit && variant === 'v4c' ? await idbGet<ArrayBuffer>(fontKey(p, `v4s-${theme}`)) : undefined
      if (old) return old
      throw e
    })
    // вшитый шрифт берём из самого приложения (без интернета); если вдруг файла нет — как обычно из сети
    const promise = (isBundled(variant) ? fetch(localFont(p, variant)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(t('нет файла'))))).catch(remote) : remote())
      .then((buf) => new FontFace(family, buf).load())
      .then((face) => {
        document.fonts.add(face)
        if (variant === 'v4c') {
          paletteStyle ??= document.head.appendChild(document.createElement('style'))
          paletteStyle.textContent += `@font-palette-values --tjdark-${p} { font-family: "${family}"; base-palette: 1; }\n`
        }
        useFonts.setState((s) => ({ ready: { ...s.ready, [family]: true } }))
      })
      .finally(() => pending.delete(family))
    pending.set(family, promise)
  }
  return pending.get(family)!
}

// ---------- Очередь ----------
// Сура может занимать 48 страниц — это 48 файлов. Если просить их все сразу, они делят интернет и даже первая страница
// ждёт почти всю пачку. Поэтому: сначала то, что на экране, потом по одной — соседние страницы, и только потом «Загрузки».
/** slow — видимый текст ждёт шрифт дольше обычного (Reader показывает подсказку) */
export const useFontWait = create<{ slow: boolean }>(() => ({ slow: false }))
const onScreen = new Map<string, { p: number; tajweed: boolean; theme: Theme; n: number; busy: boolean }>()
let ahead: { p: number; tajweed: boolean; theme: Theme }[] = []
let aheadBusy = false
let slowTimer: ReturnType<typeof setTimeout> | undefined
let idle: (() => void)[] = []

function settle() {
  if (onScreen.size) { slowTimer ??= setTimeout(() => useFontWait.setState({ slow: true }), 2500); return }
  clearTimeout(slowTimer); slowTimer = undefined
  if (useFontWait.getState().slow) useFontWait.setState({ slow: false })
  idle.forEach((f) => f()); idle = []
  nextAhead()
}
function nextAhead() {
  if (aheadBusy || onScreen.size) return
  const x = ahead.shift()
  if (!x) return
  aheadBusy = true
  loadPageFont(x.p, x.tajweed, x.theme).catch(() => {}).finally(() => { aheadBusy = false; nextAhead() })
}
/** Дождаться, пока загрузится всё, что сейчас на экране (фоновое скачивание уступает дорогу, но не дольше 20 секунд) */
export const screenFontsIdle = () => (onScreen.size ? new Promise<void>((r) => { idle.push(r); setTimeout(r, 20000) }) : Promise.resolve())

function pull(family: string) {
  const w = onScreen.get(family)
  if (!w || w.busy) return
  w.busy = true
  loadPageFont(w.p, w.tajweed, w.theme).then(() => { onScreen.delete(family); settle() }, () => {
    w.busy = false
    setTimeout(pull, 4000, family) // пока текст на экране — пробуем снова и снова
  })
}
if (typeof window !== 'undefined') window.addEventListener('online', () => onScreen.forEach((_, f) => pull(f)))

/** Текст страницы p на экране и ждёт шрифт; возвращает «больше не ждёт» */
function want(p: number, tajweed: boolean, theme: Theme, neighbours: boolean) {
  const family = pageFontFamily(p, tajweed, theme)
  const near = neighbours ? [p + 1, p + 2, p - 1].filter((x) => x >= 1 && x <= TOTAL_PAGES).map((x) => ({ p: x, tajweed, theme })) : []
  if (near.length) ahead = near
  if (useFonts.getState().ready[family]) { nextAhead(); return () => {} }
  const w = onScreen.get(family)
  if (w) w.n++; else onScreen.set(family, { p, tajweed, theme, n: 1, busy: false })
  pull(family); settle()
  return () => {
    const x = onScreen.get(family)
    if (x && --x.n <= 0) { onScreen.delete(family); settle() }
  }
}

/**
 * Шрифт страницы для текста в box: качается, когда текст появился на экране.
 * late — шрифта нет дольше обычного: пора показать текст обычным шрифтом (или заставку), а не пустое место.
 */
export function usePageFont(p: number, tajweed: boolean, box: RefObject<HTMLElement | null>, neighbours = false) {
  const theme = useUi((s) => s.theme)
  const family = pageFontFamily(p, tajweed, theme)
  const ready = useFontReady(family)
  const [seen, setSeen] = useState(false)
  const [late, setLate] = useState(false)
  const near = useRef(neighbours)
  near.current = neighbours
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    if (ready && !near.current) return
    // соседняя страница касается края экрана — это ещё не «видно»
    const io = new IntersectionObserver((es) => { const r = es[es.length - 1].intersectionRect; setSeen(r.width > 1 && r.height > 1) }, { threshold: [0, .01, .1] })
    io.observe(el)
    return () => io.disconnect()
  }, [box, ready])
  useEffect(() => { if (seen) return want(p, tajweed, theme, near.current) }, [seen, p, tajweed, theme])
  useEffect(() => {
    if (ready) { setLate(false); return }
    if (!seen) return
    const id = setTimeout(() => setLate(true), 700)
    return () => clearTimeout(id)
  }, [ready, seen])
  return { family, ready, late: late && !ready }
}
