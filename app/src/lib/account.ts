// Аккаунт: вход по почте (код из письма) или через Google — прогресс хранится на сервере и не теряется
// при переустановке, смене телефона, между приложением, сайтом и Telegram.
// Данные — те же пары «ключ → значение», что и в телефоне (localStorage): таблица qs_sync в Supabase.
// Слияние: по каждому ключу побеждает более свежая копия (время записи — в localStorage, ключ SYNC_T).
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { cloudSetRaw, inTelegram, tgInitData } from './telegram'
import { TG_LOGIN } from './features'
import { SCOPE } from './scope'

const isNative = Capacitor.isNativePlatform()

const URL = 'https://ynqbnqkihojqlawhhiqg.supabase.co'
const KEY = 'sb_publishable_lnhFo5tywUWJZTRTuhVxKg_Y4a4nc_B'
/** Вход через Google: включить после настройки Google в Supabase (Authentication → Providers → Google) */
export const GOOGLE_ON: boolean = true
/** Вход по почте (код из письма): включить после подключения своего SMTP в Supabase и шаблона письма с {{ .Token }} */
export const EMAIL_ON: boolean = false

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
  const rows = keys.flatMap((k) => { const v = localStorage.getItem(k); return v === null ? [] : [{ user_id: uid, key: SCOPE + k, value: v, t: localTime(k, v) || Date.now(), updated_at: now }] })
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
    // тестовая версия — только свои записи (приставка test__), основная — без приставки (lib/scope.ts)
    const mine = data.filter((r) => (SCOPE ? String(r.key).startsWith(SCOPE) : !String(r.key).startsWith('test__')))
    const server = new Map(mine.map((r) => [String(r.key).slice(SCOPE.length), r as { key: string; value: string; t: number }]))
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
  if (!localStorage.getItem('qs_auth') && !location.search.includes('code=') && !(inTelegram && TG_LOGIN)) return // ни разу не входили — сервер не трогаем
  const c = await sb()
  const { data } = await c.auth.getSession()
  session = data.session
  emit()
  if (session) await syncNow()
  else if (inTelegram && TG_LOGIN) await signInTelegram().catch((e) => console.warn('telegram sign-in', e)) // в Telegram вход сам, без кнопок
}

// ---------- вход через Telegram и коды для связи устройств (функция qs-tg-auth) ----------
const FAKE_MAIL = '@telegram.quransunna' // почта-заглушка аккаунтов, созданных из Telegram
async function tgAuth(body: Record<string, string>) {
  const r = await fetch(URL + '/functions/v1/qs-tg-auth', { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify({ ...body, init: tgInitData() }) })
  const j = await r.json().catch(() => ({})) as { token_hash?: string; error?: string; why?: string }
  if (!r.ok || !j.token_hash) throw new Error(j.error === 'telegram' ? 'telegram:' + (j.why ?? '') : j.error || 'HTTP ' + r.status)
  const { error } = await (await sb()).auth.verifyOtp({ token_hash: j.token_hash, type: 'magiclink' })
  if (error) throw error
}
/** В Telegram: войти в свой аккаунт (создаётся при первом запуске) — по подписи Telegram, без кода */
export const signInTelegram = () => tgAuth({ action: 'login' })
/** Код из 6 цифр, чтобы войти в этот же аккаунт на другом устройстве (действует 10 минут) */
export async function makeLinkCode() {
  const { data, error } = await (await sb()).rpc('qs_link_code')
  if (error || !data) throw error ?? new Error('no code')
  return String(data)
}
/** Ввести код с другого устройства: войти в тот аккаунт (в Telegram — и привязать к нему Telegram) */
export const redeemLinkCode = (code: string) => tgAuth({ action: 'redeem', code: code.replace(/\D/g, '') })

/** Шаг 1: письмо с кодом на почту */
export async function sendCode(email: string) {
  const { error } = await (await sb()).auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true, data: { app: 'quran' } } }) // метка: такие пользователи не попадают в CRM на том же сервере
  if (error) throw error
}
/** Шаг 2: код из письма */
export async function verifyCode(email: string, code: string) {
  const { error } = await (await sb()).auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' })
  if (error) throw error
}

// Ключи Google (проект quran-sunna в Google Cloud). Веб-ключ — тот же, что настроен в Supabase:
// на Android токен выдаётся для него, на iPhone — для ключа iOS (оба указаны в Supabase → Providers → Google).
const GOOGLE_WEB_ID = '185059529764-a31mot3fasq074sm1rdgaf39hvtlul3p.apps.googleusercontent.com'
const GOOGLE_IOS_ID = '185059529764-fgmlh572o6q4neg9g6u0naj7ci4rv06o.apps.googleusercontent.com'
/** Вход через Apple — только на iPhone (Apple требует его, если в приложении есть вход через Google) */
export const APPLE_ON = isNative && Capacitor.getPlatform() === 'ios'

let social: typeof import('@capgo/capacitor-social-login').SocialLogin | null = null
async function nativeLogin() {
  if (social) return social
  const { SocialLogin } = await import('@capgo/capacitor-social-login')
  await SocialLogin.initialize({ google: { webClientId: GOOGLE_WEB_ID, iOSClientId: GOOGLE_IOS_ID, iOSServerClientId: GOOGLE_WEB_ID }, ...(APPLE_ON ? { apple: {} } : {}) }) // Apple — только на iPhone: на Android ему нужен свой clientId, иначе падает и вход Google
  social = SocialLogin
  return social
}
/** Одноразовое число против подмены: Google/Apple получают его хеш, сервер — само число */
async function makeNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), (b) => b.toString(16).padStart(2, '0')).join('')
  return { raw, hash }
}
/** Человек закрыл окно входа сам — это не ошибка */
export const isCancel = (e: unknown) => /cancel|dismiss|abort|closed|USER_CANCELED|16:|12501|1001/i.test(String((e as Error)?.message ?? e))

/** Вход через Google: в приложении — родное окно Google (с названием приложения), на сайте — страница Google */
export async function signInGoogle() {
  const c = await sb()
  if (!isNative) {
    const { error } = await c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
    if (error) throw error
    return
  }
  lastNativeError = ''
  try {
    const sl = await nativeLogin()
    const n = await makeNonce()
    const r = await sl.login({ provider: 'google', options: { nonce: n.hash, style: 'standard', forcePrompt: true } })
    const token = (r.result as { idToken?: string | null }).idToken
    if (!token) throw new Error('no idToken')
    const { error } = await c.auth.signInWithIdToken({ provider: 'google', token, nonce: n.raw })
    if (error) throw error
  } catch (e) {
    if (isCancel(e)) throw e
    console.warn('native google sign-in failed, using browser', e)
    lastNativeError = String((e as Error)?.message ?? e)
    await browserGoogle(c) // запасной путь: страница Google во встроенном браузере
  }
}
/** Причина, по которой не сработало родное окно Google (для сообщения об ошибке) */
export let lastNativeError = ''
async function browserGoogle(c: SupabaseClient) {
  const NATIVE_REDIRECT = 'app.quransunna.reader://login' // intent-filter в AndroidManifest.xml, схема в Info.plist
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

/** Вход через Apple (iPhone) */
export async function signInApple() {
  const c = await sb()
  const sl = await nativeLogin()
  const n = await makeNonce()
  const r = await sl.login({ provider: 'apple', options: { scopes: ['email', 'name'], nonce: n.hash } })
  const token = (r.result as { idToken?: string | null }).idToken
  if (!token) throw new Error('no idToken')
  const { error } = await c.auth.signInWithIdToken({ provider: 'apple', token, nonce: n.raw })
  if (error) throw error
}

/** Удалить аккаунт: сервер стирает пользователя и весь его прогресс. На этом устройстве данные остаются */
export async function deleteAccount() {
  const c = await sb()
  const { error } = await c.rpc('qs_delete_account')
  if (error) throw error
  if (isNative && social) { try { await social.logout({ provider: 'google' }) } catch { /* ignore */ } }
  await c.auth.signOut({ scope: 'local' })
  dirty.clear()
  localStorage.removeItem(SYNC_LAST)
  session = null
  emit()
}

export async function signOut() {
  await push()
  if (isNative && social) { try { await social.logout({ provider: 'google' }) } catch { /* ignore */ } }
  await (await sb()).auth.signOut()
  session = null
  emit()
}

/** Состояние аккаунта для экранов */
export function useAccount() {
  const [, tick] = useState(0)
  useEffect(() => { const f = () => tick((n) => n + 1); listeners.add(f); return () => { listeners.delete(f) } }, [])
  const mail = session?.user.email ?? null
  return { email: mail?.endsWith(FAKE_MAIL) ? null : mail, viaTelegram: !!mail?.endsWith(FAKE_MAIL), signedIn: !!session, last: Number(localStorage.getItem(SYNC_LAST)) || 0, pending: dirty.size > 0 }
}
