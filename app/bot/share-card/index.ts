// Отправка картинки (аят, хадис) из мини-приложения (Supabase Edge Function «share-card»).
// Telegram на Android не даёт мини-приложению отправлять файлы, поэтому картинку отправляет сам Telegram:
//  1) приложение присылает готовую картинку (JPEG в base64), подпись и initData;
//  2) картинка ложится в открытое хранилище (бакет share-cards, создаётся сам) — Telegram забирает её по адресу;
//  3) savePreparedInlineMessage готовит сообщение, приложение по его номеру открывает выбор чата (WebApp.shareMessage);
//  4) путь картинки (path) нужен для «Сохранить в телефон» и «В другое приложение» (public/share.html).
// Секрет: BOT_TOKEN (тот же, что у quran-bot). Verify JWT — выключить, как у остальных функций.
// Защита: подпись Telegram, только JPEG до 1 МБ, не больше DAY_LIMIT разных картинок в день на человека; старше двух дней — удаляются.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { decodeBase64 } from 'jsr:@std/encoding@1/base64'

const TOKEN = Deno.env.get('BOT_TOKEN') ?? ''
const APP_LINK = 'https://t.me/quran_sunna_app_bot?startapp'
const BUCKET = 'share-cards'
const MAX_BYTES = 1024 * 1024
const DAY_LIMIT = 40
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const store = db.storage.from(BUCKET)

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } })

const enc = new TextEncoder()
const hmac = async (key: Uint8Array<ArrayBuffer> | string, msg: string) => {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(msg)))
}
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')

/** Подпись Telegram верна — id пользователя (мини-приложение может быть открыто долго, берём неделю) */
async function tgUser(raw: string): Promise<number | null> {
  if (!raw || !TOKEN) return null
  const p = new URLSearchParams(raw)
  const hash = p.get('hash'); p.delete('hash')
  if (!hash) return null
  const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join('\n')
  if (hex(await hmac(await hmac('WebAppData', TOKEN), str)) !== hash) return null
  if (Date.now() / 1000 - Number(p.get('auth_date') ?? 0) > 7 * 86400) return null
  try { return Number(JSON.parse(p.get('user') ?? 'null')?.id) || null } catch { return null }
}

const day = (ago = 0) => new Date(Date.now() - ago * 86400_000).toISOString().slice(0, 10)

/** Убрать картинки старше двух дней (отправленные остаются у Telegram) */
async function cleanup() {
  const { data: days } = await store.list('', { limit: 100 })
  for (const d of days ?? []) {
    if (!/^\d{4}-\d\d-\d\d$/.test(d.name) || d.name >= day(2)) continue
    const { data: files } = await store.list(d.name, { limit: 1000 })
    if (files?.length) await store.remove(files.map((f) => `${d.name}/${f.name}`))
  }
}

/** Положить картинку; вернуть её путь в хранилище или null, если на сегодня хватит */
async function put(img: Uint8Array<ArrayBuffer>, uid: number): Promise<string | null> {
  // в адресе — не id человека, а его отпечаток
  const owner = hex(await hmac(TOKEN, `share:${uid}`)).slice(0, 16)
  const name = `${owner}-${hex(new Uint8Array(await crypto.subtle.digest('SHA-256', img))).slice(0, 24)}.jpg`
  const { data: mine } = await store.list(day(), { limit: DAY_LIMIT + 1, search: owner })
  const path = `${day()}/${name}`
  if (!mine?.some((f) => f.name === name)) {
    if ((mine?.length ?? 0) >= DAY_LIMIT) return null
    const up = () => store.upload(path, img, { contentType: 'image/jpeg', upsert: true })
    let r = await up()
    if (r.error) { // первый запуск: бакета ещё нет
      await db.storage.createBucket(BUCKET, { public: true, fileSizeLimit: MAX_BYTES, allowedMimeTypes: ['image/jpeg'] })
      r = await up()
      if (r.error) throw r.error
    }
  }
  return path
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return new Response('ok')
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES * 1.5) return json({ error: 'слишком большая картинка' }, 413)
  try {
    const body = await req.json()
    const uid = await tgUser(String(body.initData ?? ''))
    if (!uid) return json({ error: 'нет доступа' }, 403)
    const img = decodeBase64(String(body.image ?? ''))
    if (img.length > MAX_BYTES) return json({ error: 'слишком большая картинка' }, 413)
    if (img[0] !== 0xff || img[1] !== 0xd8 || img[2] !== 0xff) return json({ error: 'нужен JPEG' }, 400)
    const path = await put(img, uid)
    if (!path) return json({ error: 'слишком много картинок за день' }, 429)
    const url = store.getPublicUrl(path).data.publicUrl
    const r = await (await fetch(`https://api.telegram.org/bot${TOKEN}/savePreparedInlineMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        user_id: uid,
        result: {
          type: 'photo', id: crypto.randomUUID(), photo_url: url, thumbnail_url: url,
          photo_width: Number(body.width) || undefined, photo_height: Number(body.height) || undefined,
          caption: String(body.caption ?? '').slice(0, 1024),
          reply_markup: { inline_keyboard: [[{ text: '📖 Открыть приложение', url: APP_LINK }]] },
        },
        allow_user_chats: true, allow_bot_chats: false, allow_group_chats: true, allow_channel_chats: true,
      }),
    })).json()
    if (!r.ok) console.error('savePreparedInlineMessage', r.description) // остальные способы отправки всё равно работают
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime
    rt?.waitUntil?.(cleanup().catch((e) => console.error('cleanup', e)))
    return json({ id: r.ok ? r.result.id : null, path })
  } catch (e) {
    console.error('share-card', e)
    return json({ error: 'не удалось' }, 500)
  }
})
