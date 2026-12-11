// Пословный перевод на других языках → public/data/wbw-lang/<язык>/NNN.json (та же форма, что wbw/NNN.json:
// для каждого аята — подписи к словам по порядку, без знака конца аята).
//   node scripts/fetch-wbw-lang.mjs en tr
// Источник — Quran.com API v4 (words=true&language=…); на Quran.com пословный есть только на en и tr из наших языков.
import { mkdir, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const OUT = join(root, 'public', 'data')
const pad = (n) => String(n).padStart(3, '0')
const langs = process.argv.slice(2)
if (!langs.length) { console.error('Укажите языки: en tr'); process.exit(1) }

async function get(url) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (quran-sunna build script)' } })
      if (!r.ok) throw new Error(`${url}: ${r.status}`)
      return await r.json()
    } catch (e) { if (i === 4) throw e; await new Promise((ok) => setTimeout(ok, 2000 * (i + 1))) }
  }
}

for (const lang of langs) {
  let diff = 0
  for (let s = 1; s <= 114; s++) {
    const ru = JSON.parse(readFileSync(join(OUT, 'wbw', `${pad(s)}.json`), 'utf8'))
    const rows = []
    for (let page = 1; ; page++) {
      const d = await get(`https://api.quran.com/api/v4/verses/by_chapter/${s}?words=true&language=${lang}&word_fields=text_uthmani&per_page=50&page=${page}`)
      for (const v of d.verses) rows.push(v.words.filter((w) => w.char_type_name === 'word').map((w) => (w.translation?.text ?? '').trim()))
      if (!d.pagination?.next_page) break
    }
    // число слов должно совпадать с русским пословным (по нему считаются позиции слов в мусхафе)
    const fixed = ru.map((r, i) => r.map((_, k) => rows[i]?.[k] ?? ''))
    rows.forEach((r, i) => { if (r.length !== ru[i]?.length) diff++ })
    await mkdir(join(OUT, 'wbw-lang', lang), { recursive: true })
    await writeFile(join(OUT, 'wbw-lang', lang, `${pad(s)}.json`), JSON.stringify(fixed))
  }
  console.log(`${lang}: готово${diff ? `, аятов с другим числом слов: ${diff}` : ''}`)
}
