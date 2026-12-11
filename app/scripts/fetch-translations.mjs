// Переводы смыслов Корана и тафсиры на языках интерфейса → public/data/translations/<id>/NNN.json и tafsirs/<id>/NNN.json
//   node scripts/fetch-translations.mjs            — всё из списка
//   node scripts/fetch-translations.mjs en_saheeh tr_mukhtasar   — только указанные
// Перевод: массив строк по аятам суры (сноски убраны). Тафсир: { "аят": текст } — у сгруппированного тафсира
// текст стоит на первом аяте группы (как у ас-Саади в tafsir/NNN.json).
// Список (id, язык, название) должен совпадать с src/lib/translations.ts.
// Источники: Quran.com API v4 (qc: id ресурса) и QuranEnc (qe: ключ перевода; текст не изменяем, указываем источник).
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const OUT = join(root, 'public', 'data')
const QC = 'https://api.quran.com/api/v4'
const QE = 'https://quranenc.com/api/v1'
const pad = (n) => String(n).padStart(3, '0')
const counts = JSON.parse(readFileSync(join(OUT, 'surahs.json'), 'utf8')).map((s) => s.ayahs)

// kind: tr — перевод под аятом, tf — тафсир в окне аята
const SOURCES = {
  en_saheeh: { kind: 'tr', qc: 20 },
  en_haleem: { kind: 'tr', qc: 85 },
  tr_diyanet: { kind: 'tr', qc: 77 },
  tr_rwwad: { kind: 'tr', qe: 'turkish_rwwad' },
  kk_altai: { kind: 'tr', qe: 'kazakh_altai_assoc' },
  uz_sodiq: { kind: 'tr', qc: 55 },
  uz_mansour: { kind: 'tr', qe: 'uzbek_mansour' },
  tt_nugman: { kind: 'tr', qc: 53 },
  uk_yakubovych: { kind: 'tr', qe: 'ukrainian_yakubovych' },
  ce_magomedov: { kind: 'tr', qc: 106 },
  en_hilali: { kind: 'tr', qe: 'english_hilali_khan' },
  en_rwwad: { kind: 'tr', qe: 'english_rwwad' },
  tr_shaban: { kind: 'tr', qe: 'turkish_shaban' },
  tr_shahin: { kind: 'tr', qe: 'turkish_shahin' },
  uz_rwwad: { kind: 'tr', qe: 'uzbek_rwwad' },
  // арабский интерфейс: под аятом — краткий тафсир аль-Муяссар
  ar_muyassar: { kind: 'tr', qcTafsir: 16 },
  // тафсиры
  en_mukhtasar: { kind: 'tf', qe: 'english_mokhtasar' },
  en_ibnkathir: { kind: 'tf', qcTafsir: 169 },
  ar_saadi: { kind: 'tf', qcTafsir: 91 },
  ar_mukhtasar: { kind: 'tf', qe: 'arabic_mokhtasar' },
  tr_mukhtasar: { kind: 'tf', qe: 'turkish_mokhtasar' },
  uz_mukhtasar: { kind: 'tf', qe: 'uzbek_mokhtasar' },
  ru_mukhtasar: { kind: 'tf', qe: 'russian_mokhtasar' },
  en_maarif: { kind: 'tf', qcTafsir: 168 },
  ar_ibnkathir: { kind: 'tf', qcTafsir: 14 },
  ar_tabari: { kind: 'tf', qcTafsir: 15 },
  ar_qurtubi: { kind: 'tf', qcTafsir: 90 },
  ar_baghawi: { kind: 'tf', qcTafsir: 94 },
  ar_wasit: { kind: 'tf', qcTafsir: 93 },
}

const stripHtml = (s) => (s ?? '').replace(/<sup[^>]*>.*?<\/sup>/gs, '').replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|h\d|div|li)>/g, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
// QuranEnc: сноски в тексте отмечены [1], [2]… — номера убираем, сами сноски не показываем
const cleanQe = (s) => (s ?? '').replace(/\[\d+\]/g, '').replace(/\s+([.,;:!?])/g, '$1').trim()

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (quran-sunna build script)' } })
      if (!r.ok) throw new Error(`${url}: ${r.status}`)
      return await r.json()
    } catch (e) {
      if (i === 4) throw e
      await new Promise((ok) => setTimeout(ok, 2000 * (i + 1)))
    }
  }
}

async function save(rel, data) {
  const file = join(OUT, rel)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(data))
}

/** Перевод Quran.com по суре: массив строк */
async function qcTranslation(id, s) {
  const out = []
  for (let page = 1; ; page++) {
    const d = await get(`${QC}/quran/translations/${id}?chapter_number=${s}&per_page=300&page=${page}`)
    for (const t of d.translations) out.push(stripHtml(t.text))
    if (!d.pagination?.next_page) break
  }
  return out
}

/** Тафсир Quran.com по суре: { аят: текст } (у группы — на первом аяте) */
async function qcTafsir(id, s) {
  const out = {}
  for (let page = 1; ; page++) {
    const d = await get(`${QC}/tafsirs/${id}/by_chapter/${s}?per_page=50&page=${page}`)
    for (const t of d.tafsirs) {
      const a = Number(t.verse_key.split(':')[1])
      const text = stripHtml(t.text)
      if (text) out[a] = text
    }
    if (!d.pagination?.next_page) break
  }
  return out
}

/** QuranEnc по суре: массив строк по аятам */
async function qe(key, s) {
  const d = await get(`${QE}/translation/sura/${key}/${s}`)
  return d.result.sort((x, y) => Number(x.aya) - Number(y.aya)).map((x) => cleanQe(x.translation))
}

const only = process.argv.slice(2)
for (const [id, src] of Object.entries(SOURCES)) {
  if (only.length && !only.includes(id)) continue
  const dir = src.kind === 'tr' ? 'translations' : 'tafsirs'
  let bad = 0, chars = 0
  for (let s = 1; s <= 114; s++) {
    let data
    if (src.qc) data = await qcTranslation(src.qc, s)
    else if (src.qe) data = await qe(src.qe, s)
    else data = await qcTafsir(src.qcTafsir, s)
    if (src.kind === 'tr') {
      // тафсир по аятам как перевод: массив по номерам аятов
      if (!Array.isArray(data)) data = Array.from({ length: counts[s - 1] }, (_, i) => data[i + 1] ?? '')
      if (data.length !== counts[s - 1]) { console.log(`  ${id} ${s}: ${data.length} аятов вместо ${counts[s - 1]}`); bad++ }
      chars += data.join('').length
    } else {
      if (Array.isArray(data)) data = Object.fromEntries(data.map((t, i) => [i + 1, t]).filter(([, t]) => t))
      chars += Object.values(data).join('').length
    }
    await save(`${dir}/${id}/${pad(s)}.json`, data)
  }
  console.log(`${id}: ${(chars / 1e6).toFixed(1)} млн знаков${bad ? `, сбоев ${bad}` : ''}`)
}
if (!existsSync(join(OUT, 'translations'))) console.log('нет папки translations')
