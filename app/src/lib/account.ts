// Аккаунт: вход по почте (код из письма) или через Google — прогресс хранится на сервере и не теряется
// при переустановке, смене телефона, между приложением, сайтом и Telegram.
// Данные — те же пары «ключ → значение», что и в телефоне (localStorage): таблица qs_sync в Supabase.
// Слияние: по каждому ключу побеждает более свежая копия (время записи — в localStorage, ключ SYNC_T).
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { cloudSetRaw } from './telegram'

const isNative = Capacitor.isNativePlatform()

const URL = 'https://ynqbnqkihojqlawhhiqg.supabase.co'
const KEY = 'sb_publishable_lnhFo5tywUWJZTRTuhVxKg_Y4a4nc_B'
/** Вход через Google: включить после настройки Google в Supabase (Authentication → Providers → Google) */
export const GOOGLE_ON: boolean = false
/** Адрес, куда Google вернёт приложение из магазина (intent-filter в AndroidManifest.xml) */
const NATIVE_REDIRECT = 'app.quransunna.reader://login'

const SYNC_T = 'sync_t_v1' // ключ → время последнего изменения на этом устройстве
const SYNC_LAST = 'sync_last_v1' // время последней удачной синхронизации (для «Сохранено …»)
/** Списки через запятую: при первой встрече двух копий без времени — объединяем, а не выбираем одну */
const LISTS = new Set(['bookmarks_v1', 'hadith_fav_v1', 'names_learned_v1'])

let client: SupabaseClient | null = null
let session: Session | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((f) => f())

async function sb() {
  if (client) return client
  const { createClient } = await import('@supabase/supabase-js') // грузим только когда нужно — не замедляет запуск
  client = createClient(URL, KEY, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: !isNative, storageKey: 'qs_auth' } })
  client.auth.onAuthStateChange((ev, s) => {
    const was = session?.user.id
    session = s
    emit()
    if (s && s.user.id !== was && ev === 'SIGNED_IN') void syncNow(true)
  })
  return client
}

// ---------- время изменений ----------
const readJ = <T>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return d } }
const times = () => readJ<Record<string, number>>(SYNC_T, {})
/** Время значения: из нашей отметки или из поля _t внутри JSON */
function localTime(key: string, value: string | null) {
  const t = times()[key]
  if (t) return t
  if (!value || value[0] !== '{') return 0
  try { return Number((JSON.parse(value) as { _t?: number })._t) || 0 } catch { return 0 }
}

// ---------- какие ключи синхронизировать ----------
const keyProviders: (() => string[])[] = []
/** Хранилища сообщают свои ключи (чтобы при первом входе отправить всё, что уже есть на телефоне) */
export function registerSyncKeys(f: () => string[]) { keyProviders.push(f) }
const allKeys = () => [...new Set(keyProviders.flatMap((f) => f()))]

// ---------- отправка изменений ----------
const dirty = new Set<string>()
let pushTimer: ReturnType<typeof setTimeout> | undefined
/** Вызывается при каждой записи в хранилище (cloudSet) */
export function noteChange(key: string) {
  const t = times(); t[key] = Date.now()
  try { localStorage.setItem(SYNC_T, JSON.stringify(t)) } catch { /* ignore */ }
  if (!hasSession()) return
  dirty.add(key)
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => void push(), 3000)
}
async function push() {
  clearTimeout(pushTimer)
  if (!session || !dirty.size) return
  const keys = [...dirty]; dirty.clear()
  const uid = session.user.id, now = new Date().toISOString()
  const rows = keys.flatMap((k) => { const v = localStorage.getItem(k); return v === null ? [] : [{ user_id: uid, key: k, value: v, t: localTime(k, v) || Date.now(), updated_at: now }] })
  if (!rows.length) return
  const { error } = await (await sb()).from('qs_sync').upsert(rows)
  if (error) keys.forEach((k) => dirty.add(k)) // не вышло (нет сети) — отправим в следующий раз
  else { localStorage.setItem(SYNC_LAST, String(Date.now())); emit() }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void push() })

// ---------- загрузка и слияние ----------
let onPulled: (() => void) | null = null
/** Что сделать, если с сервера пришли более свежие данные (перечитать хранилища) */
export function setOnPulled(f: () => void) { onPulled = f }

let syncing = false
/** Слить данные телефона и сервера. first — первый вход на этом устройстве: отправить всё, что есть */
export async function syncNow(first = false) {
  if (!session || syncing) return
  syncing = true
  try {
    const c = await sb()
    const { data, error } = await c.from('qs_sync').select('key,value,t')
    if (error || !data) return
    const server = new Map(data.map((r) => [r.key as string, r as { key: string; value: string; t: number }]))
    const t = times()
    let changed = false
    for (const key of new Set([...server.keys(), ...allKeys()])) {
      const s = server.get(key)
      const lv = localStorage.getItem(key)
      const lt = localTime(key, lv)
      if (s && (lv === null || s.t > lt)) {
        // на сервере свежее
        if (lt === 0 && lv && LISTS.has(key)) {
          const merged = [...new Set([...s.value.split(','), ...lv.split(',')].filter(Boolean))].join(',')
          cloudSetRaw(key, merged); dirty.add(key)
        } else if (lv !== s.value) cloudSetRaw(key, s.value)
        t[key] = s.t; changed = true
      } else if (lv !== null && (!s || lt > s.t || first)) {
        if (!s || s.value !== lv) dirty.add(key)
      }
    }
    localStorage.setItem(SYNC_T, JSON.stringify(t))
    localStorage.setItem(SYNC_LAST, String(Date.now()))
    if (changed) onPulled?.()
    await push()
    emit()
  } finally { syncing = false }
}

// ---------- вход и выход ----------
const hasSession = () => !!session
/** При запуске: если человек уже входил — восстановить вход и подтянуть данные */
export async function initAccount() {
  if (!localStorage.getItem('qs_auth') && !location.search.includes('code=')) return // ни разу не входили — сервер не трогаем
  const c = await sb()
  const { data } = await c.auth.getSession()
  session = data.session
  emit()
  if (session) await syncNow()
}

/** Шаг 1: письмо с кодом на почту */
export async function sendCode(email: string) {
  const { error } = await (await sb()).auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } })
  if (error) throw error
}
/** Шаг 2: код из письма */
export async function verifyCode(email: string, code: string) {
  const { error } = await (await sb()).auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' })
  if (error) throw error
}

/** Вход через Google: на сайте — переход на страницу Google и обратно, в приложении — во встроенном браузере */
export async function signInGoogle() {
  const c = await sb()
  if (!isNative) {
    const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
    if (error) throw error
    return
  }
  const { data, error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: NATIVE_REDIRECT, skipBrowserRedirect: true } })
  if (error || !data.url) throw error ?? new Error('no url')
  const [{ Browser }, { App }] = await Promise.all([import('@capacitor/browser'), import('@capacitor/app')])
  const h = await App.addListener('appUrlOpen', async ({ url }) => {
    if (!url.startsWith(NATIVE_REDIRECT)) return
    void h.remove()
    void Browser.close().catch(() => {})
    const code = new globalThis.URL(url).searchParams.get('code')
    if (code) await c.auth.exchangeCodeForSession(code)
  })
  await Browser.open({ url: data.url })
}

export async function signOut() {
  await push()
  await (await sb()).auth.signOut()
  session = null
  emit()
}

/** Состояние аккаунта для экранов */
export function useAccount() {
  const [, tick] = useState(0)
  useEffect(() => { const f = () => tick((n) => n + 1); listeners.add(f); return () => { listeners.delete(f) } }, [])
  return { email: session?.user.email ?? null, signedIn: !!session, last: Number(localStorage.getItem(SYNC_LAST)) || 0, pending: dirty.size > 0 }
}
