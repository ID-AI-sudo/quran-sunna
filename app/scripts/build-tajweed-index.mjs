// Индекс правил таджвида по Корану → public/data/tajweed/index.json
// Источник — поле `tj` аятов в public/data/quran (разметка Quran.com). Логика правил — та же, что в приложении: src/lib/tajweed.ts.
// Запуск (в app/): node scripts/build-tajweed-index.mjs
import fs from 'node:fs'
import path from 'node:path'
import { tjAyah, tjMarks, TJ_RULES } from '../src/lib/tajweed.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const QDIR = path.join(ROOT, 'public/data/quran')
const OUT = path.join(ROOT, 'public/data/tajweed')

/** Суры для примеров: аль-Фатиха и Джуз Амма — то, что человек слышит и читает чаще всего */
const EXAMPLE_SURAS = new Set([1, ...Array.from({ length: 37 }, (_, i) => 78 + i)])
const MAX_EXAMPLES = 60

const rules = TJ_RULES.map((r) => r.id)
const bySura = Object.fromEntries(rules.map((r) => [r, Array(114).fill(0)]))
const cand = Object.fromEntries(rules.map((r) => [r, []]))
const words = Array(114).fill(0) // слов в суре — для плотности правил (сура для практики)
const errors = []

for (let s = 1; s <= 114; s++) {
  const sura = JSON.parse(fs.readFileSync(path.join(QDIR, String(s).padStart(3, '0') + '.json'), 'utf8'))
  for (const a of sura.ayahs) {
    const words_ = tjAyah(a.tj, a.w)
    words[s - 1] += a.w.length
    if (words_.length !== a.w.length) { errors.push(`${s}:${a.n} слов ${words_.length}, в w ${a.w.length}`); continue }
    for (const m of tjMarks(a.tj, a.w)) {
      bySura[m.r][s - 1]++
      cand[m.r].push({ ref: `${s}:${a.n}:${m.w}`, len: a.w.length, word: words_[m.w].text, pref: EXAMPLE_SURAS.has(s) })
    }
  }
}

// примеры: сначала короткие аяты, одно и то же слово — один раз
const examples = {}
for (const r of rules) {
  const used = new Set()
  // свои суры (Фатиха, Джуз Амма) впереди; редкие правила добираются из всего Корана
  examples[r] = cand[r]
    .sort((x, y) => Number(y.pref) - Number(x.pref) || x.len - y.len)
    .filter((c) => (used.has(c.word) ? false : (used.add(c.word), true)))
    .slice(0, MAX_EXAMPLES)
    .map((c) => c.ref)
}

fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ bySura, words, examples }))

// курс: проверка источника и выпуск
const course = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/tajweed-src/course.json'), 'utf8'))
delete course._note
const ids = new Set()
const lvIds = new Set((course.levels ?? []).map((x) => x.id))
if (!lvIds.size) errors.push('курс: нет ступеней (levels)')
for (const m of course.modules) if (!lvIds.has(m.lv)) errors.push(`курс: модуль ${m.id} — нет ступени ${m.lv}`)
const qWords = (s, a) => JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/quran', String(s).padStart(3, '0') + '.json'), 'utf8')).ayahs[a - 1]?.w ?? []
for (const m of course.modules) for (const l of m.lessons) {
  if (ids.has(l.id)) errors.push(`курс: урок ${l.id} повторяется`)
  ids.add(l.id)
  for (const r of l.rules) if (!rules.includes(r)) errors.push(`курс: ${l.id} — нет правила ${r}`)
  for (const c of l.cards) {
    for (const r of [c.r, ...(c.rules ?? []), ...(c.groups ?? []).map((g) => g.r)].filter(Boolean)) if (!rules.includes(r)) errors.push(`курс: ${l.id} — нет правила ${r}`)
    if (c.t === 'examples' && !c.refs && !examples[c.r]?.length) errors.push(`курс: ${l.id} — нет примеров ${c.r}`)
    if (c.t === 'quiz' && c.rules.length < 2) errors.push(`курс: ${l.id} — в проверке меньше двух правил`)
    if (c.t === 'drill') {
      const ABC = 'ا ب ت ث ج ح خ د ذ ر ز س ش ص ض ط ظ ع غ ف ق ك ل م ن ه و ي'.split(' ')
      for (const ch of c.letters.split(/\s+/)) if (!ABC.includes(ch)) errors.push(`курс: ${l.id} — в упражнении нет буквы «${ch}»`)
      for (const it of c.words ?? []) { const [s, a, w] = it.ref.split(':').map(Number); if (!qWords(s, a)[w - 1]) errors.push(`курс: ${l.id} — нет слова ${it.ref}`) }
      if ((c.kinds ?? []).includes('listen') && (c.words?.length ?? 0) < 3) errors.push(`курс: ${l.id} — для «послушай и выбери» нужно хотя бы 3 слова`)
    }
    if (c.t === 'words') for (const it of c.items) { const [s, a, w] = it.ref.split(':').map(Number); if (!qWords(s, a)[w - 1]) errors.push(`курс: ${l.id} — нет слова ${it.ref}`) }
    if (c.t === 'test') for (const q of c.qs) if (!(q.a >= 0 && q.a < q.opts.length)) errors.push(`курс: ${l.id} — в тесте неверный номер ответа: ${q.q}`)
    if (c.t === 'table') for (const r of c.rows) if (r.length !== c.head.length) errors.push(`курс: ${l.id} — в таблице «${c.title}» строка не той длины`)
    if (c.t === 'text' && c.img) for (const im of [].concat(c.img)) if (!fs.existsSync(path.join(ROOT, 'public/data', im))) errors.push(`курс: ${l.id} — нет картинки ${im}`)
    if (c.t === 'matn' && c.wbw && c.wbw.length !== c.ar.split(/\s+/).filter((x) => x !== '...').length) errors.push(`курс: ${l.id} — в бейте и пословном переводе разное число слов`)
  }
}
fs.writeFileSync(path.join(OUT, 'course.json'), JSON.stringify(course))
console.log('Курс:', course.modules.length, 'модулей,', ids.size, 'уроков')

for (const r of rules) {
  const total = bySura[r].reduce((x, y) => x + y, 0)
  const top = bySura[r].map((n, i) => [n, i + 1]).filter(([n]) => n).sort((x, y) => y[0] - x[0]).slice(0, 3).map(([n, i]) => `${i}:${n}`).join(' ')
  console.log(r.padEnd(22), String(total).padStart(6), ' примеров', String(examples[r].length).padStart(3), ' больше всего:', top)
}
if (errors.length) { console.error('Не совпало число слов:', errors.length, errors.slice(0, 10)); process.exit(1) }
console.log('Готово:', path.relative(ROOT, path.join(OUT, 'index.json')))
