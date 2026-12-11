// Цельные записи сур и разметка по ним → public/data/recite/
//   node scripts/fetch-recitations.mjs            — все чтецы
//   node scripts/fetch-recitations.mjs qatami     — только указанные
// Плеер играет одну запись на всю суру (без пауз на стыках аятов), а по разметке знает, где какой аят и слово.
//   recite/index.json     — { чтец: { u: [адрес записи суры ×114], b: [байт ×114], w: есть ли разметка слов } }
//   recite/<чтец>/NNN.json — { a: [[начало_мс, конец_мс] по аятам], w?: [[[слово, начало, конец], …] по аятам] }
// Время — от начала файла суры. Ошибки готовой разметки и суры без неё — scripts/align-recitation.py
// (по файлам аятов той же записи на everyayah).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const root = resolve(import.meta.dirname, '..')
const OUT = join(root, 'public', 'data', 'recite')
const pad = (n) => String(n).padStart(3, '0')

// qdc — Quran.com (разметка аятов и слов), mp3q — mp3quran.net (разметка аятов).
// ВАЖНО: часть записей Quran.com — не сплошное чтение, а склейка файлов аятов: на каждом стыке 20–40 мс цифровой
// тишины, на слух — микропрерывы. Склеены: Афаси 7, Хусари 6, Шурайм 10, Шатри 4. Сплошные: Судайс 3, Даусари 97,
// Хусари-муаллим 12, Афаси 173. Проверка: на стыках аятов нет участков нулей (см. docs / память).
// audio — играть сплошную запись (mp3quran), а разметку Quran.com взять как заготовку: align-recitation.py
// --shift-words находит в сплошной записи каждый аят (та же запись, что на everyayah) и переносит туда слова.
const SOURCES = {
  // Афаси 173 — сплошная запись с разметкой слов (другое исполнение, чем на everyayah). В её Фатихе нет басмалы —
  // Фатиху берём из сплошной записи mp3quran
  alafasy: { qdc: 173, surah1: { mp3q: 123, folder: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/' } },
  husary: { qdc: 6, audio: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/' },
  husary_m: { qdc: 12 },
  sudais: { qdc: 3 },
  shuraym: { qdc: 10, audio: 'https://cdn.mp3quran.net/audio/saud-shuraim/r1/' },
  shatri: { qdc: 4, audio: 'https://cdn.mp3quran.net/audio/abubakr-shatri/r1/' },
  dosari: { qdc: 97 },
  qatami: { mp3q: 86, folder: 'https://cdn.mp3quran.net/audio/nasser-qatami/r1/' },
  // без готовой разметки: только адреса. Джухани (quranicaudio) и Аймен Сувейд — те же записи, что на everyayah
  // (Abdullaah_3awwaad_Al-Juhaynee_128kbps, Ayman_Sowaid_64kbps): разметка — align-recitation.py.
  // аль-Муайкли — цельной записи, совпадающей с everyayah, нет, а по паузам (эхо) границы не найти:
  // без разметки сура звучит целиком с начала, а с середины и в заучивании — файлами аятов (плеер)
  juhani: { folder: 'https://download.quranicaudio.com/quran/abdullaah_3awwaad_al-juhaynee/' },
  ayman: { folder: 'https://server15.mp3quran.net/a-rushdi/Almusshaf-Al-Mo-lim/' },
  muaiqly: { folder: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r1/' },
  // аль-Люхайдан: ни разметки, ни файлов аятов нигде нет — только сура целиком
  luhaidan: { folder: 'https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/' },
  // Новые чтецы (20.11.2026): сплошные записи mp3quran.net и их разметка аятов (mp3q — номер записи в ayat_timing)
  abdulbasit: { mp3q: 53, folder: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/' },
  abdulbasit_m: { mp3q: 51, folder: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r1/' },
  rifai: { mp3q: 89, folder: 'https://cdn.mp3quran.net/audio/hani-rifai/r1/' },
  minshawi: { mp3q: 112, folder: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/' },
  tablawi: { mp3q: 106, folder: 'https://cdn.mp3quran.net/audio/muhammad-tablawi/r1/' },
  // у аль-Хузайфи в разметке mp3quran нет последнего аята каждой суры (а в Фатихе басмала — аят 0): lastToEnd
  hudhaify: { mp3q: 74, folder: 'https://cdn.mp3quran.net/audio/ali-hudhaifi/r1/', lastToEnd: true },
  // у Басфара в разметке 2:149 пустой (слит с 2:150); начало 2:150 найдено по повтору начальной фразы (оба аята
  // начинаются с «ва мин хайсу харажта…») — точка в паузе перед ним, мс от начала суры
  basfar: { mp3q: 60, folder: 'https://cdn.mp3quran.net/audio/abdullah-basfar/r1/', split: { '2:150': 3168440 } },
  matroud: { mp3q: 59, folder: 'https://cdn.mp3quran.net/audio/abdullah-matrood/r1/' },
  budair: { mp3q: 43, folder: 'https://cdn.mp3quran.net/audio/salah-budair/r1/' },
  qahtani: { mp3q: 21, folder: 'https://cdn.mp3quran.net/audio/khalid-qahtani/r1/' },
  bukhatir: { mp3q: 46, folder: 'https://cdn.mp3quran.net/audio/salah-bukhatir/r1/' },
  jaber: { mp3q: 76, folder: 'https://cdn.mp3quran.net/audio/ali-jaber/r1/' },
  ayyub: { mp3q: 109, folder: 'https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/' },
  tunaiji: { mp3q: 24, folder: 'https://cdn.mp3quran.net/audio/khalifa-tunaiji/r1/' },
  ghamdi: { mp3q: 30, folder: 'https://cdn.mp3quran.net/audio/saad-ghamdi/r1/' },
  ajmi: { mp3q: 5, folder: 'https://cdn.mp3quran.net/audio/ahmad-ajmi/r1/' },
}

const counts = JSON.parse(readFileSync(join(root, 'public', 'data', 'surahs.json'), 'utf8')).map((s) => s.ayahs)

async function get(url, as = 'json') {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (quran-sunna build script)' } })
      if (!r.ok) throw new Error(`${url}: ${r.status}`)
      return as === 'json' ? await r.json() : r
    } catch (e) {
      if (i === 4) throw e
      await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)))
    }
  }
}

async function size(url) {
  const r = await fetch(url, { method: 'HEAD' })
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return Number(r.headers.get('content-length'))
}

/** Длительность записи, с (ffprobe читает только начало файла и заголовки) */
const duration = (url) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', url]).toString().trim())

/** Quran.com: адрес записи и разметка аятов и слов */
async function qdc(id, s) {
  const d = await get(`https://api.qurancdn.com/api/qdc/audio/reciters/${id}/audio_files?chapter=${s}&segments=true`)
  const f = d.audio_files[0]
  const vt = f.verse_timings
  if (vt.length !== counts[s - 1]) throw new Error(`qdc ${id} сура ${s}: ${vt.length} аятов вместо ${counts[s - 1]}`)
  const a = [], w = []
  vt.forEach((v, i) => {
    if (v.verse_key !== `${s}:${i + 1}`) throw new Error(`qdc ${id}: порядок аятов ${v.verse_key}`)
    a.push([v.timestamp_from, v.timestamp_to])
    // сегменты: [слово, начало, конец]; бывают пустые и обрывки — оставляем только целые
    const ws = (v.segments ?? []).filter((g) => g.length === 3 && g[2] > g[1]).map((g) => [g[0], g[1], g[2]])
    // слова, вышедшие за свой аят, — ошибка разметки: такой аят подсвечиваем только целиком
    const ok = ws.every((g, j) => g[1] >= v.timestamp_from - 500 && g[2] <= v.timestamp_to + 500 && (!j || g[1] >= ws[j - 1][1]))
    w.push(ok ? ws : [])
  })
  return { url: f.audio_url, a, w }
}

/** mp3quran.net: разметка аятов (аят 0 — басмала перед сурой) */
async function mp3q(src, s) {
  const d = await get(`https://mp3quran.net/api/v3/ayat_timing?surah=${s}&read=${src.mp3q}`)
  const url = src.folder + pad(s) + '.mp3'
  // в Фатихе басмала — первый аят
  let list = s === 1 && src.lastToEnd ? d.map((x) => ({ ...x, ayah: x.ayah + 1 })) : d.filter((x) => x.ayah > 0)
  // нет последнего аята: он идёт от конца предпоследнего до конца записи
  if (src.lastToEnd && list.length === counts[s - 1] - 1 && list.every((x, i) => x.ayah === i + 1)) {
    const end = Math.round(duration(url) * 1000)
    const last = list[list.length - 1].end_time
    if (end > last + 1000) list = [...list, { ayah: counts[s - 1], start_time: last, end_time: end }]
  }
  // разметка неполная — суру размечает align-recitation.py
  if (list.length !== counts[s - 1] || list.some((x, i) => x.ayah !== i + 1)) return { url, missing: `${s}: ${list.length} из ${counts[s - 1]}` }
  const a = list.map((x) => [x.start_time, x.end_time])
  // ручные правки: аят начинается в указанное время (предыдущий заканчивается там же)
  for (const [k, ms] of Object.entries(src.split ?? {})) {
    const [ks, ka] = k.split(':').map(Number)
    if (ks === s) { a[ka - 2][1] = ms; a[ka - 1][0] = ms }
  }
  return { url, a }
}

/** Проверка: аяты идут по порядку и не налезают друг на друга; слова — внутри своего аята. Возвращает список сбоев */
function check(key, s, a, w) {
  const bad = []
  for (let i = 0; i < a.length; i++) {
    const [f, t] = a[i]
    if (!(t > f)) bad.push(`${s}:${i + 1} пустой ${f}–${t}`)
    if (i && f < a[i - 1][1] - 300) bad.push(`${s}:${i + 1} налезает на ${s}:${i} (${a[i - 1][1] - f} мс)`)
    if (i && f > a[i - 1][1] + 3000) bad.push(`${s}:${i + 1} дыра ${f - a[i - 1][1]} мс`)
    const ws = w?.[i]
    if (ws?.length && (ws[0][1] < f - 500 || ws[ws.length - 1][2] > t + 500)) bad.push(`${s}:${i + 1} слова вне аята`)
  }
  return bad
}

const index = existsSync(join(OUT, 'index.json')) ? JSON.parse(readFileSync(join(OUT, 'index.json'), 'utf8')) : {}
const only = process.argv.slice(2)
for (const [key, src] of Object.entries(SOURCES)) {
  if (only.length && !only.includes(key)) continue
  const dir = join(OUT, key)
  mkdirSync(dir, { recursive: true })
  const u = [], b = [], issues = [], noTiming = []
  let words = 0
  for (let s = 1; s <= 114; s += 6) {
    const batch = []
    for (let k = s; k < Math.min(s + 6, 115); k++) {
      batch.push((async () => {
        const r = k === 1 && src.surah1 ? await mp3q(src.surah1, k)
          : src.qdc ? await qdc(src.qdc, k) : src.mp3q ? await mp3q(src, k) : { url: src.folder + pad(k) + '.mp3' }
        // сплошная запись вместо склейки: разметка склейки — заготовка, суру ещё нужно разметить (align --shift-words)
        if (src.audio && !(k === 1 && src.surah1)) { r.url = src.audio + pad(k) + '.mp3'; r.pending = true }
        if (r.a) {
          const bad = check(key, k, r.a, r.w)
          if (bad.length) issues.push(...bad)
          const out = { a: r.a }
          if (r.w?.some((x) => x.length)) { out.w = r.w; words += r.w.reduce((n, x) => n + x.length, 0) }
          writeFileSync(join(dir, `${pad(k)}.json`), JSON.stringify(out))
        }
        if (!r.a || r.pending) noTiming.push(k)
        if (r.missing) issues.push('нет разметки ' + r.missing)
        u[k - 1] = r.url
        b[k - 1] = await size(r.url)
      })())
    }
    await Promise.all(batch)
  }
  // n — суры без разметки (их доделывает align-recitation.py и убирает из списка)
  index[key] = { u, b, w: words > 0, n: noTiming.sort((x, y) => x - y) }
  const gb = (b.reduce((x, y) => x + y, 0) / 1e9).toFixed(2)
  console.log(`${key}: ${gb} ГБ, слов с разметкой: ${words}, сбоев: ${issues.length}`)
  if (issues.length) console.log('   ' + issues.slice(0, 12).join('\n   '))
}
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index))
