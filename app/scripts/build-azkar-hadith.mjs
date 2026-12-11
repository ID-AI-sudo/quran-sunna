// Для каждого азкара ищем в хадисах приложения тот, где приведены эти слова (по арабскому тексту):
// аль-Бухари, Муслим, «Сады праведных», 40 хадисов ан-Навави и «Энциклопедия хадисов».
// Результат — public/data/azkar-hadith.json: { id азкара: [{ c: 'bukhari'|'muslim'|'enc', b?, i?, id?, h?, w }] }.
// w — сколько слов подряд совпало. Берём только длинные совпадения, чтобы не подставить чужой хадис.
// Запуск: node scripts/build-azkar-hadith.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../public/data')
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))
const norm = (s) => String(Array.isArray(s) ? s.join(' ') : s)
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '') // огласовки и знаки
  .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647').replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
  .replace(/\uFDFA|\u0635\u0644\u064A \u0627\u0644\u0644\u0647 \u0639\u0644\u064A\u0647 \u0648\u0633\u0644\u0645/g, ' ')
  .replace(/[^\u0621-\u064A ]+/g, ' ').replace(/\s+/g, ' ').trim()

const pool = []
for (const c of ['bukhari', 'muslim', 'riyad', 'nawawi']) {
  for (const f of readdirSync(join(root, 'hadith', c))) {
    const j = read(`hadith/${c}/${f}`)
    ;(j.items || []).forEach((h, i) => { if (h.ar) pool.push({ c, b: Number(f.replace('.json', '')), i, h: String(h.h ?? ''), t: ' ' + norm(h.ar) + ' ' }) })
  }
}
for (const f of readdirSync(join(root, 'hadith', 'enc'))) {
  for (const h of Object.values(read(`hadith/enc/${f}`))) if (h.ar) pool.push({ c: 'enc', id: h.id, src: h.src, t: ' ' + norm(h.ar) + ' ' })
}

const az = read('azkar.json')
const out = {}
let found = 0
for (const [id, it] of Object.entries(az.items)) {
  // слова самого зикра: без вставок в скобках; ищем самый длинный общий кусок
  const words = norm(it.ar.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')).split(' ').filter(Boolean)
  const min = Math.min(Math.max(words.length, 1), 6)
  if (words.length < 3) continue
  // слишком общие слова есть во множестве хадисов по разным поводам — не подставляем
  if (words.join(' ') === 'لا اله الا الله') continue
  const short = words.length < 4 // короткий зикр — только целиком и только из названного сборника
  const named = { bukhari: /Bukhari/i.test(it.ref), muslim: /Muslim\b/i.test(it.ref) }
  const best = {}
  for (const x of pool) {
    if (short && !named[x.c]) continue
    let len = 0
    for (let s = 0; s + min <= words.length; s++) {
      let n = Math.max(min, len + 1)
      while (s + n <= words.length && x.t.includes(' ' + words.slice(s, s + n).join(' ') + ' ')) { len = n; n++ }
    }
    // сборник не назван в источнике азкара — берём только длинное совпадение
    const need = x.c in named && !named[x.c] ? Math.max(min, 8) : min
    if (len >= need && (!best[x.c] || len > best[x.c].w || (len === best[x.c].w && x.t.length < best[x.c].size))) best[x.c] = { x, w: len, size: x.t.length }
  }
  const list = ['bukhari', 'muslim', 'enc', 'riyad', 'nawawi'].filter((c) => best[c]).map((c) => {
    const { x, w } = best[c]
    return c === 'enc' ? { c, id: x.id, w } : { c, b: x.b, i: x.i, h: x.h, w }
  })
  if (list.length) { out[id] = list; found++ }
}
writeFileSync(join(root, 'azkar-hadith.json'), JSON.stringify(out))
console.log('азкаров:', Object.keys(az.items).length, '| с найденным хадисом:', found)
const by = (c) => Object.values(out).filter((l) => l.some((x) => x.c === c)).length
console.log('бухари:', by('bukhari'), 'муслим:', by('muslim'), 'энциклопедия:', by('enc'))
