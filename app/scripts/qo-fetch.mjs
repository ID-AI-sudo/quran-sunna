// Скачивание тафсиров Ибн Касира и аль-Куртуби с quran-online.ru (только для тестовой версии — без разрешения).
// Берём только аяты, где в нашем ru_ibnkathir пробел, и все аяты сур 16–19, 36 (там есть аль-Куртуби).
// node scripts/qo-fetch.mjs [--all]  → qo-src/raw.json  { "3:100": { ik: html, q: html } }  (можно прерывать — продолжит)
import fs from 'node:fs'
const S = JSON.parse(fs.readFileSync('public/data/surahs.json', 'utf8'))
const OUT = 'qo-src/raw.json'
const ALL = process.argv.includes('--all') // --all: все аяты (весь Ибн Касир с quran-online.ru, 17.12)
const raw = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}
const want = []
for (const s of S) {
  const f = `public/data/tafsirs/ru_ibnkathir/${String(s.id).padStart(3, '0')}.json`
  const d = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
  const keys = Object.keys(d).map(Number).sort((a, b) => a - b)
  const q = [16, 17, 18, 19, 36].includes(s.id)
  for (let a = 1; a <= s.ayahs; a++) {
    const k = keys.find((x) => x >= a)
    if (ALL || q || k === undefined || !d[k]) want.push(`${s.id}:${a}`)
  }
}
const todo = want.filter((k) => !raw[k])
console.log('всего', want.length, 'осталось', todo.length)
const dd = (html, name) => {
  const i = html.indexOf(name + '                  </dt>')
  const j = i < 0 ? html.search(new RegExp('<dt>\s*' + name + '\s*</dt>')) : i
  if (j < 0) return ''
  const a = html.indexOf('<dd class="ayat">', j)
  const b = html.indexOf('</dd>', a)
  if (a < 0 || b < 0) return ''
  const v = html.slice(a + 17, b).trim()
  return v.startsWith('Отсутствует') ? '' : v
}
let n = 0, saveAt = Date.now()
const save = () => fs.writeFileSync(OUT, JSON.stringify(raw))
async function one(k) {
  for (let t = 0; t < 4; t++) {
    try {
      const r = await fetch('https://quran-online.ru/' + k, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; quran-app-data/1.0)' } })
      if (!r.ok) throw new Error(r.status)
      const h = await r.text()
      raw[k] = { ik: dd(h, 'Ибн Касир'), q: dd(h, 'Аль-Куртуби') }
      return
    } catch (e) { await new Promise((r) => setTimeout(r, 2000 * (t + 1))) }
  }
  console.log('не удалось', k)
}
const queue = [...todo]
await Promise.all([0, 1, 2].map(async () => {
  while (queue.length) {
    const k = queue.shift()
    await one(k); n++
    await new Promise((r) => setTimeout(r, 250))
    if (Date.now() - saveAt > 20000) { save(); saveAt = Date.now(); console.log(n, '/', todo.length) }
  }
}))
save()
console.log('готово', n)
