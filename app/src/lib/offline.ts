// Загрузки для работы без интернета: текст Корана, шрифты страниц, аудио чтеца, материалы на языке интерфейса.
import { create } from 'zustand'
import { DATA_BASE, dataUrl, TOTAL_PAGES, type Surah, activeTafsir, activeTranslation, tafsirPath } from './data'
import { fontKey, fontUrls, isBundled, screenFontsIdle } from './fonts'
import { idbDeletePrefix, idbKeys, idbPut, requestPersistence } from './idb'
import { cachedBuffer, cachedJson, dataKey, DATA_VERSION, downloadBlob } from './net'
import { downloadToFile, useFiles } from './nativeFiles'
import { ayahKey, loadReciteIndex, loadTiming, suraKey, surahBytes, surahUrl } from './recite'
import { isGlue, RECITERS } from '../store/player'
import { t as tx, currentLang } from '../i18n'
import { AZKAR_VERSION } from './azkar'
import { NAMES_VERSION } from './names'
import { HADITH_LANG_VERSION } from './hadithLang'
import { HIFZ_LANG_VERSION } from './hifz'

export type JobKind = 'data' | 'fonts' | 'audio'
/** done/total — число файлов, а у аудио — байты (записи сур большие, прогресс виден внутри файла) */
interface Job { id: string; kind: JobKind; title: string; done: number; total: number; failed: number; /** суры, поставленные на скачивание (аудио) */ queued?: number[] }
/** Задача загрузки: weight — её доля в прогрессе; onBytes — сколько уже скачано из weight */
interface Task { weight: number; run: (onBytes: (n: number) => void) => Promise<unknown> }
const simple = (fn: () => Promise<unknown>): Task => ({ weight: 1, run: fn })

export const useDownloads = create<{ job: Job | null; version: number }>(() => ({ job: null, version: 0 }))
let abort: AbortController | null = null
// текущая очередь: пока идёт загрузка, в неё можно добавлять ещё (аудио нескольких сур подряд)
let live: { id: string; tasks: Task[]; job: Job; spawn: () => void } | null = null

const pad = (n: number) => String(n).padStart(3, '0')

/** Все файлы текста: список сур, аяты, тафсир, раскладка страниц */
export function dataFiles(): string[] {
  const f = ['surahs.json', 'meta.json']
  // названия сур на языке интерфейса — тоже без интернета
  if (currentLang() !== 'ru') f.push(`surah-names/${currentLang()}.json`)
  const tr = activeTranslation(), tf = activeTafsir()
  for (let i = 1; i <= 114; i++) {
    f.push(`quran/${pad(i)}.json`, tafsirPath(tf, i))
    // выбранный перевод (не из файлов сур) — тоже без интернета
    if (tr !== 'ku' && tr !== 'aa') f.push(`translations/${tr}/${pad(i)}.json`)
  }
  for (let p = 1; p <= TOTAL_PAGES; p++) f.push(`mushaf/${pad(p)}.json`)
  return f
}

const weightOf = (tasks: Task[]) => tasks.reduce((n, t) => n + t.weight, 0)

async function run(id: string, kind: JobKind, title: string, tasks: Task[], surahIds?: number[]) {
  const cur = live
  if (cur) {
    // уже качается аудио этого чтеца — дописываем в очередь, не блокируя кнопки
    if (cur.id !== id || kind !== 'audio') return
    cur.tasks.push(...tasks)
    cur.job.total += weightOf(tasks)
    cur.job.queued = [...new Set([...(cur.job.queued ?? []), ...(surahIds ?? [])])]
    cur.job.title = tx('Несколько сур')
    useDownloads.setState({ job: { ...cur.job } })
    cur.spawn()
    return
  }
  if (useDownloads.getState().job) return
  requestPersistence()
  abort = new AbortController()
  const max = kind === 'audio' ? 2 : 6
  const job: Job = { id, kind, title, done: 0, total: weightOf(tasks), failed: 0, queued: surahIds }
  useDownloads.setState({ job: { ...job } })
  let i = 0
  let workers = 0
  let shown = 0
  const show = (force = false) => {
    // не чаще ~10 раз в секунду
    const now = Date.now()
    if (force || now - shown > 100) { shown = now; useDownloads.setState({ job: { ...job } }) }
  }
  const running: Promise<void>[] = []
  const worker = async () => {
    workers++
    while (i < tasks.length && !abort!.signal.aborted) {
      const t = tasks[i++]
      let got = 0
      const onBytes = (n: number) => { const d = Math.min(n, t.weight) - got; if (d > 0) { got += d; job.done += d; show() } }
      try { await t.run(onBytes) } catch { if (!abort!.signal.aborted) job.failed++ }
      job.done += t.weight - got
      show(job.done >= job.total || t.weight > 1)
    }
    workers--
  }
  const spawn = () => { while (workers < max && i < tasks.length) running.push(worker()) }
  live = { id, tasks, job, spawn }
  spawn()
  // ждём, пока не разберут всю очередь (в неё могли дописать новое)
  while (running.length) await running.shift()
  live = null
  abort = null
  useDownloads.setState((s) => ({ job: null, version: s.version + 1 }))
}

export const cancelDownload = () => abort?.abort()

export async function downloadData() {
  const have = new Set(await idbKeys(`data:${DATA_VERSION}:`))
  const todo = dataFiles().filter((f) => !have.has(dataKey(f)))
  return run('data', 'data', tx('Текст Корана'), todo.map((f) => simple(() => cachedJson(dataKey(f), dataUrl(f), abort?.signal))))
}

export async function downloadFonts(variant: string) {
  if (isBundled(variant)) return // шрифты этого варианта уже внутри приложения
  const have = new Set(await idbKeys(`font:${variant}:`))
  const todo = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).filter((p) => !have.has(fontKey(p, variant)))
  return run('fonts:' + variant, 'fonts', tx('Страницы мусхафа'), todo.map((p) => simple(() => screenFontsIdle().then(() => cachedBuffer(fontKey(p, variant), fontUrls(p, variant), abort?.signal)))))
}

/** Аудио: запись каждой суры целиком (и её разметка — чтобы без интернета подсвечивались аяты) */
export async function downloadAudio(reciter: string, surahs: Surah[], title: string) {
  const ix = await loadReciteIndex()
  const have = new Set(await idbKeys(`sura:${reciter}:`))
  const queued = new Set(useDownloads.getState().job?.queued ?? [])
  surahs = surahs.filter((s) => !queued.has(s.id) && !have.has(suraKey(reciter, s.id)))
  const tasks: Task[] = surahs.map((s) => ({
    weight: Math.max(1, surahBytes(ix, reciter, s.id)),
    run: isGlue(reciter) ? (onBytes) => downloadAyahs(reciter, s, surahBytes(ix, reciter, s.id), onBytes) : async (onBytes) => {
      const url = surahUrl(ix, reciter, s.id)
      if (!url) throw new Error(tx('нет записи'))
      await loadTiming(reciter, s.id)
      if (abort?.signal.aborted) throw new Error(tx('отменено'))
      if (useFiles) await downloadToFile(suraKey(reciter, s.id), url, onBytes)
      else await downloadBlob(suraKey(reciter, s.id), url, abort?.signal, onBytes)
    },
  }))
  return run('audio:' + reciter, 'audio', title, tasks, surahs.map((s) => s.id))
}

/** Чтецы с файлами аятов (Афаси): качаем файл каждого аята суры; когда все на месте — отметка sura:… (по ней видно, что сура скачана) */
async function downloadAyahs(reciter: string, s: Surah, weight: number, onBytes: (n: number) => void) {
  const have = new Set(await idbKeys(`ayah:${reciter}:${pad(s.id)}:`))
  let sum = 0
  const sig = abort?.signal
  for (let a = 1; a <= s.ayahs; a++) {
    if (sig?.aborted) throw new Error(tx('отменено'))
    const key = ayahKey(reciter, s.id, a)
    if (!have.has(key)) {
      const url = `https://everyayah.com/data/${RECITERS[reciter]?.ayahs}/${pad(s.id)}${pad(a)}.mp3`
      if (useFiles) await downloadToFile(key, url)
      else await downloadBlob(key, url, sig)
    }
    sum = Math.round(weight * a / s.ayahs)
    onBytes(sum)
  }
  // отметка «сура скачана»: пустой файл с тем же ключом, что у цельных записей
  await idbPut(suraKey(reciter, s.id), new Blob([]))
}

// ---------- состояние «что уже скачано» ----------
export async function offlineStatus(fontVariantNow: string, reciter: string) {
  const [data, fonts, audio, ix] = await Promise.all([
    idbKeys(`data:${DATA_VERSION}:`), idbKeys(`font:${fontVariantNow}:`), idbKeys(`sura:${reciter}:`), loadReciteIndex().catch(() => null),
  ])
  const fullSurahs = audio.map((k) => Number(k.slice(-3))).filter((n) => n >= 1 && n <= 114).sort((a, b) => a - b)
  const sizes = ix?.[reciter]?.b ?? []
  return {
    data: { done: data.length, total: dataFiles().length },
    fonts: { done: isBundled(fontVariantNow) ? TOTAL_PAGES : fonts.length, total: TOTAL_PAGES },
    /** суры чтеца: сколько скачано из 114, размер всех записей и каждой */
    audio: { done: fullSurahs.length, total: 114, fullSurahs, sizes, bytes: sizes.reduce((a, b) => a + b, 0) },
  }
}

/** Удалить скачанное аудио одной суры у чтеца */
export async function deleteAudioSurah(reciter: string, surah: number) {
  await idbDeletePrefix(suraKey(reciter, surah))
  await idbDeletePrefix(`ayah:${reciter}:${pad(surah)}:`)
  useDownloads.setState((s) => ({ version: s.version + 1 }))
}

export async function deleteDownloads(kind: 'fonts' | 'audio' | 'all', key?: string) {
  if (kind === 'fonts') await idbDeletePrefix(`font:${key}:`)
  else if (kind === 'audio') { await idbDeletePrefix(`sura:${key}:`); await idbDeletePrefix(`ayah:${key}:`) }
  else { await idbDeletePrefix('font:'); await idbDeletePrefix('sura:'); await idbDeletePrefix('audio:'); await idbDeletePrefix('ayah:') }
  useDownloads.setState((s) => ({ version: s.version + 1 }))
}

// ---------- «языковой пакет»: материалы на языке интерфейса одним разом (public/data/lang-packs.json) ----------
interface LangPacks { sources: Record<string, { dir: string; n: number; bytes: number }>; langs: Record<string, { files: string[]; bytes: number }> }
let packs: Promise<LangPacks> | null = null
const loadPacks = () => (packs ??= fetch(DATA_BASE + 'lang-packs.json').then((r) => r.json() as Promise<LangPacks>).catch((e) => { packs = null; throw e }))
// ключи на телефоне — те же, что у загрузчиков (с версией файла в адресе)
const versioned = (f: string) => f.startsWith('hadith-lang/') ? `${f}?v=${HADITH_LANG_VERSION}` : /^azkar-[a-z]{2}\.json$/.test(f) ? `${f}?v=${AZKAR_VERSION}` : f.startsWith('names-lang/') ? `${f}?v=${NAMES_VERSION}` : f.startsWith('hifz-lang/') ? `${f}?v=${HIFZ_LANG_VERSION}` : f

/** Файлы пакета для текущего языка, перевода и тафсира; bytes — сколько скачивать */
export async function langPackFiles(): Promise<{ files: string[]; bytes: number }> {
  const p = await loadPacks()
  const lang = p.langs[currentLang()] ?? { files: [], bytes: 0 }
  const files = lang.files.map(versioned)
  let bytes = lang.bytes
  for (const id of [activeTranslation(), activeTafsir()]) {
    const s = p.sources[id]
    if (!s) continue // русские переводы и ас-Саади — внутри приложения
    for (let i = 1; i <= 114; i++) files.push(`${s.dir}/${id}/${pad(i)}.json`)
    bytes += s.bytes
  }
  return { files, bytes }
}

export async function langPackStatus() {
  const [{ files, bytes }, have] = await Promise.all([langPackFiles(), idbKeys(`data:${DATA_VERSION}:`)])
  const got = new Set(have)
  return { done: files.filter((f) => got.has(dataKey(f))).length, total: files.length, bytes }
}

export async function downloadLangPack() {
  const { files } = await langPackFiles()
  const have = new Set(await idbKeys(`data:${DATA_VERSION}:`))
  const todo = files.filter((f) => !have.has(dataKey(f)))
  return run('lang', 'data', tx('Материалы на вашем языке'), todo.map((f) => simple(() => cachedJson(dataKey(f), dataUrl(f), abort?.signal))))
}

// пакет, заказанный в анкете: после неё приложение может перезапуститься (смена перевода) — тогда качаем после запуска
const PENDING = 'langPackPending'
export const queueLangPack = () => { try { localStorage.setItem(PENDING, '1') } catch { /* нет хранилища — скачается по мере чтения */ } }
export function resumeLangPack() {
  try { if (localStorage.getItem(PENDING) !== '1') return; localStorage.removeItem(PENDING) } catch { return }
  downloadLangPack().catch(() => {})
}
