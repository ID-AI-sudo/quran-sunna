// Названия сур на языках интерфейса → public/data/surah-names/<язык>.json: [[название, значение] × 114]
//   node scripts/build-surah-names.mjs
// Английский, арабский, турецкий — с Quran.com (/chapters?language=…); остальные языки — из scripts/surah-names-extra.json
// ({ "kk": [[название, значение] × 114], … }, переведено нами). Русские названия — в surahs.json (scripts/fetch-data.mjs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const OUT = join(root, 'public', 'data', 'surah-names')
mkdirSync(OUT, { recursive: true })

async function chapters(lang) {
  const r = await fetch(`https://api.quran.com/api/v4/chapters?language=${lang}`, { headers: { 'User-Agent': 'Mozilla/5.0 (quran-sunna build script)' } })
  if (!r.ok) throw new Error(`${lang}: ${r.status}`)
  const d = (await r.json()).chapters
  if (d.length !== 114) throw new Error(`${lang}: ${d.length} сур`)
  return d
}

const en = await chapters('en')
writeFileSync(join(OUT, 'en.json'), JSON.stringify(en.map((c) => [c.name_simple, c.translated_name.name])))
// по-арабски: название без «сура», значение не нужно (название и есть смысл)
const ar = await chapters('ar')
writeFileSync(join(OUT, 'ar.json'), JSON.stringify(ar.map((c) => [c.name_arabic, ''])))
// по-турецки принято название-перевод («Bakara»), транслитерация — как значение
const tr = await chapters('tr')
writeFileSync(join(OUT, 'tr.json'), JSON.stringify(tr.map((c, i) => [c.translated_name.name, en[i].name_simple])))
const extraPath = join(root, 'scripts', 'surah-names-extra.json')
const extra = existsSync(extraPath) ? JSON.parse(readFileSync(extraPath, 'utf8')) : {}
for (const [lang, list] of Object.entries(extra)) {
  if (list.length !== 114) throw new Error(`${lang}: ${list.length} сур`)
  writeFileSync(join(OUT, `${lang}.json`), JSON.stringify(list))
}
// языки без своего перевода названий: кириллица — русские названия и значения, узбекский (латиница) — английские
const ru = JSON.parse(readFileSync(join(root, 'public', 'data', 'surahs.json'), 'utf8'))
for (const lang of ['kk', 'tt', 'uk', 'ce', 'uz']) {
  if (extra[lang]) continue
  const list = lang === 'uz' ? en.map((c) => [c.name_simple, c.translated_name.name]) : ru.map((s) => [s.name, s.meaning])
  writeFileSync(join(OUT, `${lang}.json`), JSON.stringify(list))
}
console.log('готово: en, ar, tr' + Object.keys(extra).map((l) => ', ' + l).join('') + ' (+ запасные для остальных)')
