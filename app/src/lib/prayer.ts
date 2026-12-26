// Время намаза: расчёт на телефоне, без сервера (библиотека adhan, MIT).
// Настройки — место, метод, аср, поправки, уведомления, обои — хранятся на телефоне и в облаке/аккаунте (ключ prayer_v1).
// Города — public/data/cities.json (GeoNames, CC BY 4.0, scripts/cities-build.py): поиск по названию и имя места по GPS.
import { CalculationMethod, CalculationParameters, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from 'adhan'
import { create } from 'zustand'
import { cloudGetBoth, cloudSet } from './telegram'
import { registerSyncKeys } from './account'
import { t } from '../i18n'

const KEY = 'prayer_v1'

export type PKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export const PKEYS: PKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
/** Строки списка: пять намазов, восход и (по желанию) середина ночи и последняя треть ночи (тахаджуд) */
export type RowKey = PKey | 'midnight' | 'tahajjud'

export const PNAME: Record<RowKey, string> = {
  fajr: t('Фаджр'), sunrise: t('Восход'), dhuhr: t('Зухр'), asr: t('Аср'), maghrib: t('Магриб'), isha: t('Иша'),
  midnight: t('Полночь'), tahajjud: t('Тахаджуд'),
}
export const PICON: Record<RowKey, string> = {
  fajr: 'p-fajr', sunrise: 'p-sunrise', dhuhr: 'p-dhuhr', asr: 'p-asr', maghrib: 'p-sunset', isha: 'p-isha', midnight: 'p-night', tahajjud: 'p-night',
}

export interface Place { name: string; cc: string; lat: number; lon: number; tz: string; /** определено по GPS */ gps?: boolean; /** угадано по часовому поясу телефона */ guess?: boolean }
export type MethodId = 'dumk' | 'dumrf' | 'mwl' | 'isna' | 'egypt' | 'makkah' | 'karachi' | 'turkey' | 'dubai' | 'kuwait' | 'qatar' | 'singapore' | 'moonsighting' | 'tehran'
export type Notify = 'off' | 'push' | 'sound'
export interface PrayerCfg { notify: Notify; /** напомнить заранее, минут (0 — нет) */ before: number }
export type Bg = 'auto' | 'night' | 'dawn' | 'day' | 'sunset' | 'emerald'

interface Method { id: MethodId; name: string; sub: string; fajr?: number; isha?: number; ishaMin?: number; base?: () => CalculationParameters; adj?: Partial<Record<PKey, number>> }
export const METHODS: Method[] = [
  { id: 'dumk', name: t('ДУМК (Казахстан)'), sub: t('Фаджр и иша 15°, поправки муфтията'), fajr: 15, isha: 15, adj: { sunrise: -5, dhuhr: 5, asr: 5, maghrib: 5 } },
  { id: 'dumrf', name: t('ДУМ России'), sub: t('Фаджр 16°, иша 15°'), fajr: 16, isha: 15 },
  { id: 'mwl', name: t('Всемирная исламская лига'), sub: t('Фаджр 18°, иша 17°'), base: CalculationMethod.MuslimWorldLeague },
  { id: 'isna', name: t('ISNA (Северная Америка)'), sub: t('Фаджр и иша 15°'), base: CalculationMethod.NorthAmerica },
  { id: 'egypt', name: t('Египет'), sub: t('Фаджр 19,5°, иша 17,5°'), base: CalculationMethod.Egyptian },
  { id: 'makkah', name: t('Умм аль-Кура (Мекка)'), sub: t('Фаджр 18,5°, иша через 90 мин'), base: CalculationMethod.UmmAlQura },
  { id: 'karachi', name: t('Карачи'), sub: t('Фаджр и иша 18°'), base: CalculationMethod.Karachi },
  { id: 'turkey', name: t('Диянет (Турция)'), sub: t('Фаджр 18°, иша 17°'), base: CalculationMethod.Turkey },
  { id: 'dubai', name: t('Дубай'), sub: t('Фаджр и иша 18,2°'), base: CalculationMethod.Dubai },
  { id: 'kuwait', name: t('Кувейт'), sub: t('Фаджр 18°, иша 17,5°'), base: CalculationMethod.Kuwait },
  { id: 'qatar', name: t('Катар'), sub: t('Фаджр 18°, иша через 90 мин'), base: CalculationMethod.Qatar },
  { id: 'singapore', name: t('Сингапур, Малайзия'), sub: t('Фаджр 20°, иша 18°'), base: CalculationMethod.Singapore },
  { id: 'moonsighting', name: t('Moonsighting Committee'), sub: t('С учётом времени года'), base: CalculationMethod.MoonsightingCommittee },
  { id: 'tehran', name: t('Тегеран'), sub: t('Фаджр 17,7°, иша 14°'), base: CalculationMethod.Tehran },
]

const HANAFI_CC = new Set(['KZ', 'RU', 'UZ', 'KG', 'TJ', 'TM', 'AZ', 'TR', 'PK', 'IN', 'AF', 'BD', 'BY', 'UA'])
const METHOD_CC: Record<string, MethodId> = {
  KZ: 'dumk', RU: 'dumrf', BY: 'dumrf', UA: 'dumrf', TR: 'turkey', SA: 'makkah', YE: 'makkah', EG: 'egypt', SD: 'egypt', LY: 'egypt',
  PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi', AE: 'dubai', KW: 'kuwait', QA: 'qatar', SG: 'singapore', MY: 'singapore',
  ID: 'singapore', BN: 'singapore', US: 'isna', CA: 'isna', IR: 'tehran', GB: 'moonsighting',
}
export const methodFor = (cc: string): MethodId => METHOD_CC[cc] ?? 'mwl'
export const hanafiFor = (cc: string) => HANAFI_CC.has(cc)

export interface PrayerState {
  place: Place | null
  /** сохранённые города — переключаться между ними */
  saved: Place[]
  method: MethodId | null // null — по стране
  asr: 'hanafi' | 'shafi' | null // null — по стране
  high: 'auto' | 'middle' | 'seventh' | 'angle'
  adj: Record<PKey, number>
  /** летнее время: авто (по часовому поясу города) или ручной сдвиг на час */
  dst: 0 | 1 | -1
  show: { midnight: boolean; tahajjud: boolean }
  cfg: Record<PKey, PrayerCfg>
  bg: Bg
  /** фото-обои экрана намаза (id из WALLS); '' — небо по времени суток */
  wall: string
  /** в сообщение о намазе добавлять часть дневной нормы хатма */
  khatmLine: boolean
  /** вид экрана: большой отсчёт или список */
  view: 'big' | 'list'
  set: (p: Partial<Omit<PrayerState, 'set'>>) => void
}

const DEF_CFG: Record<PKey, PrayerCfg> = {
  fajr: { notify: 'off', before: 0 }, sunrise: { notify: 'off', before: 0 }, dhuhr: { notify: 'off', before: 0 },
  asr: { notify: 'off', before: 0 }, maghrib: { notify: 'off', before: 0 }, isha: { notify: 'off', before: 0 },
}
const FIELDS = ['place', 'saved', 'method', 'asr', 'high', 'adj', 'dst', 'show', 'cfg', 'bg', 'wall', 'khatmLine', 'view'] as const

export const usePrayer = create<PrayerState>((set, get) => ({
  place: null,
  saved: [],
  method: null,
  asr: null,
  high: 'auto',
  adj: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  dst: 0,
  show: { midnight: false, tahajjud: true },
  cfg: DEF_CFG,
  bg: 'auto',
  wall: 'kaaba-door',
  khatmLine: true,
  view: 'list',
  set: (p) => {
    set(p)
    const s = get()
    const o: Record<string, unknown> = { _t: Date.now() }
    for (const f of FIELDS) o[f] = s[f]
    cloudSet(KEY, JSON.stringify(o))
  },
}))

const parse = (v: string | null): Record<string, unknown> | null => { try { return v ? JSON.parse(v) : null } catch { return null } }
/** Загрузка: из двух копий (телефон и облако/аккаунт) — более свежая */
export const loadPrayer = () => cloudGetBoth(KEY).then(({ local, cloud }) => {
  const a = parse(local), b = parse(cloud)
  const o = ((b?._t as number) ?? 0) > ((a?._t as number) ?? 0) ? b : a
  if (!o) return
  const p: Record<string, unknown> = {}
  for (const f of FIELDS) if (o[f] !== undefined) p[f] = o[f]
  if (p.cfg) p.cfg = { ...DEF_CFG, ...(p.cfg as object) }
  usePrayer.setState(p as Partial<PrayerState>)
})
void loadPrayer()
registerSyncKeys(() => [KEY])

/** Тот же город (по названию или по координатам до ~1 км) */
export const samePlace = (a: Place, b: Place) => (a.name === b.name && a.cc === b.cc) || (Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01)
/** Выбрать город и запомнить его в списке сохранённых (свежий — сверху, до 10) */
export function choosePlace(p: Place) {
  const s = usePrayer.getState()
  const clean: Place = { ...p, guess: undefined }
  const old = s.place && !s.place.guess && !s.saved.some((x) => samePlace(x, s.place!)) ? [s.place] : []
  s.set({ place: p, saved: [clean, ...[...s.saved, ...old].filter((x) => !samePlace(x, p))].slice(0, 10) })
}
export const methodOf = (s: Pick<PrayerState, 'method' | 'place'>) => s.method ?? methodFor(s.place?.cc ?? '')
export const asrOf = (s: Pick<PrayerState, 'asr' | 'place'>) => s.asr ?? (hanafiFor(s.place?.cc ?? '') ? 'hanafi' : 'shafi')

function params(s: PrayerState, coords: Coordinates) {
  const m = METHODS.find((x) => x.id === methodOf(s)) ?? METHODS[2]
  let p: CalculationParameters
  if (m.base) p = m.base()
  else { p = CalculationMethod.Other(); p.fajrAngle = m.fajr ?? 18; p.ishaAngle = m.isha ?? 17 }
  p.madhab = asrOf(s) === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi
  p.highLatitudeRule = s.high === 'middle' ? HighLatitudeRule.MiddleOfTheNight : s.high === 'seventh' ? HighLatitudeRule.SeventhOfTheNight
    : s.high === 'angle' ? HighLatitudeRule.TwilightAngle : HighLatitudeRule.recommended(coords)
  const base = m.adj ?? {}
  for (const k of PKEYS) p.adjustments[k] = (p.adjustments[k] ?? 0) + (base[k] ?? 0) + (s.adj[k] ?? 0)
  return p
}

/** Год, месяц, день «сейчас» в часовом поясе города */
const YMD = new Map<string, Intl.DateTimeFormat>()
export function ymdIn(tz: string, d = new Date()): [number, number, number] {
  let f = YMD.get(tz)
  if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }); YMD.set(tz, f) }
  const parts = f.format(d).split('-').map(Number)
  return [parts[0], parts[1], parts[2]]
}

export interface DayTimes { date: [number, number, number]; t: Record<RowKey, Date> }
/** Время на день (y, m — 1…12, d) в городе */
export function dayTimes(s: PrayerState, y: number, m: number, d: number): DayTimes | null {
  const pl = s.place
  if (!pl) return null
  const c = new Coordinates(pl.lat, pl.lon)
  const p = params(s, c)
  const pt = new PrayerTimes(c, new Date(y, m - 1, d, 12), p)
  const next = new PrayerTimes(c, new Date(y, m - 1, d + 1, 12), p)
  const shift = s.dst * 3600000
  const sh = (x: Date) => new Date(x.getTime() + shift)
  const night = next.fajr.getTime() - pt.maghrib.getTime()
  return {
    date: [y, m, d],
    t: {
      fajr: sh(pt.fajr), sunrise: sh(pt.sunrise), dhuhr: sh(pt.dhuhr), asr: sh(pt.asr), maghrib: sh(pt.maghrib), isha: sh(pt.isha),
      midnight: sh(new Date(pt.maghrib.getTime() + night / 2)),
      tahajjud: sh(new Date(next.fajr.getTime() - night / 3)),
    },
  }
}

/** Время по часам города (с ручным сдвигом летнего времени — он уже в самих датах) */
const HM = new Map<string, Intl.DateTimeFormat>()
export const hm = (d: Date, tz: string) => {
  let f = HM.get(tz)
  if (!f) { f = new Intl.DateTimeFormat('ru-RU', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }); HM.set(tz, f) }
  return f.format(d)
}

export interface Now {
  today: DayTimes
  /** текущий намаз (идёт его время); перед фаджром — иша прошлого дня */
  cur: PKey
  /** следующий намаз и когда */
  next: { k: PKey; at: Date }
}
/** Что сейчас: текущий и следующий намаз (восход тоже считается — как у всех приложений, он отмечает конец фаджра) */
export function prayerNow(s: PrayerState, now = new Date()): Now | null {
  const pl = s.place
  if (!pl) return null
  const [y, m, d] = ymdIn(pl.tz, now)
  const today = dayTimes(s, y, m, d)
  if (!today) return null
  const ts = now.getTime()
  let cur: PKey = 'isha'
  for (const k of PKEYS) if (today.t[k].getTime() <= ts) cur = k
  const after = PKEYS.find((k) => today.t[k].getTime() > ts)
  let next: Now['next']
  if (after) next = { k: after, at: today.t[after] }
  else {
    const tm = dayTimes(s, y, m, d + 1)!
    next = { k: 'fajr', at: tm.t.fajr }
  }
  return { today, cur, next }
}

export const countdown = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

export const qiblaOf = (p: Place) => Qibla(new Coordinates(p.lat, p.lon))
/** Расстояние до Каабы, км */
export function kaabaKm(p: Place) {
  const R = 6371, rad = Math.PI / 180, la1 = p.lat * rad, la2 = 21.4225 * rad
  const dl = (39.8262 - p.lon) * rad, dp = la2 - la1
  const a = Math.sin(dp / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dl / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(a)))
}

// ===== Города =====
export interface City { ru: string; en: string; cc: string; lat: number; lon: number; tz: string; pop: number }
let cities: Promise<City[]> | null = null
export function loadCities(): Promise<City[]> {
  if (!cities) {
    cities = fetch(import.meta.env.BASE_URL + 'data/cities.json').then((r) => r.json()).then((d: { tz: string[]; c: [string, string, string, number, number, number, number][] }) =>
      d.c.map(([ru, en, cc, lat, lon, tz, pop]) => ({ ru: ru || en, en, cc, lat, lon, tz: d.tz[tz], pop })))
    cities.catch(() => { cities = null })
  }
  return cities
}
const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '')
export async function searchCities(q: string, limit = 30): Promise<City[]> {
  const n = norm(q)
  if (n.length < 2) return []
  const all = await loadCities()
  const starts: City[] = [], inside: City[] = []
  for (const c of all) {
    const a = norm(c.ru), b = norm(c.en)
    if (a.startsWith(n) || b.startsWith(n)) starts.push(c)
    else if (a.includes(n) || b.includes(n)) inside.push(c)
    if (starts.length >= limit) break
  }
  return [...starts, ...inside].slice(0, limit)
}
export async function nearestCity(lat: number, lon: number): Promise<City | null> {
  const all = await loadCities()
  let best: City | null = null, bd = Infinity
  const k = Math.cos(lat * Math.PI / 180)
  for (const c of all) {
    const d = (c.lat - lat) ** 2 + ((c.lon - lon) * k) ** 2
    if (d < bd) { bd = d; best = c }
  }
  return best
}
export const countryName = (cc: string) => { try { return new Intl.DisplayNames(['ru'], { type: 'region' }).of(cc) ?? cc } catch { return cc } }
export const cityPlace = (c: City, gps?: { lat: number; lon: number }): Place =>
  ({ name: c.ru, cc: c.cc, lat: gps?.lat ?? c.lat, lon: gps?.lon ?? c.lon, tz: c.tz, gps: !!gps })

/** Определить место по GPS. Возвращает null, если не разрешили или не получилось */
export function locate(): Promise<Place | null> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null)
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords
      const c = await nearestCity(lat, lon).catch(() => null)
      if (!c) return res(null)
      res(cityPlace(c, { lat: +lat.toFixed(4), lon: +lon.toFixed(4) }))
    }, () => res(null), { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 })
  })
}

/** Первый запуск: город не выбран — берём самый крупный город в часовом поясе телефона (потом можно уточнить) */
export async function guessPlace(): Promise<Place | null> {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    const all = await loadCities()
    const c = all.find((x) => x.tz === tz) // список отсортирован по населению
    return c ? { ...cityPlace(c), guess: true } : null
  } catch { return null }
}

/** Хиджра (Умм аль-Кура) на дату */
export function hijri(d = new Date(), tz?: string) {
  try {
    const parts = new Intl.DateTimeFormat('ru-RU', { calendar: 'islamic-umalqura', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).formatToParts(d)
    const get = (k: string) => parts.find((p) => p.type === k)?.value ?? ''
    return `${get('day')} ${get('month')} ${get('year')}`
  } catch { return '' }
}
