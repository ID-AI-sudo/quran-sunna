// Добавить переводы в словарь по номерам строк списка ключей.
//   node scripts/i18n-merge.mjs <язык> <файл-с-переводами> <список-ключей>
// Список ключей — по строке JSON-строка ключа (как печатает keys.json в порядке сортировки).
// Файл переводов — строки «номер<TAB>перевод»; пустой перевод пропускается. В конце — проверка подстановок.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const [lang, partFile, keysFile] = process.argv.slice(2)
const root = resolve(import.meta.dirname, '..')
const dictPath = join(root, 'src', 'i18n', 'locales', `${lang}.json`)
const keys = readFileSync(keysFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const dict = existsSync(dictPath) ? JSON.parse(readFileSync(dictPath, 'utf8')) : {}
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
let added = 0
const errs = []
for (const line of readFileSync(partFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^(\d+)\t(.*)$/)
  if (!m) continue
  const k = keys[Number(m[1]) - 1]
  const v = m[2].replace(/\n/g, '\n')
  if (!k) { errs.push(`нет ключа №${m[1]}`); continue }
  if (!v) continue
  const plural = /^[^|{}]+\|[^|{}]+\|[^|{}]+$/.test(k) && /^(zero|one|two|few|many|other):/.test(v)
  if (!plural && vars(k) !== vars(v)) errs.push(`№${m[1]} подстановки: ${k} → ${v}`)
  dict[k] = v
  added++
}
const sorted = Object.fromEntries(Object.keys(dict).sort((a, b) => a.localeCompare(b, 'ru')).map((k) => [k, dict[k]]))
writeFileSync(dictPath, JSON.stringify(sorted, null, 1) + '\n')
console.log(`${lang}: добавлено ${added}, всего ${Object.keys(dict).length}`)
for (const e of errs) console.log('  ' + e)
