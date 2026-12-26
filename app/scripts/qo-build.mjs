// Сборка из qo-src/raw.json (скачано scripts/qo-fetch.mjs с quran-online.ru) — только для тестовой версии:
//  1) Ибн Касир: заполняет пробелы в public/data/tafsirs/ru_ibnkathir (то, что уже есть из перевода А. Вахитова, не трогаем);
//  2) аль-Куртуби: public/data/tafsirs/ru_qurtubi (суры 16–19, 36 — больше на сайте нет).
// Формат как у ru_ibnkathir: { "аят": текст }, ключ — последний аят группы, строки через \n, арабские вставки в ﴾…﴿.
import fs from 'node:fs'
const S = JSON.parse(fs.readFileSync('public/data/surahs.json', 'utf8'))
const raw = JSON.parse(fs.readFileSync('qo-src/raw.json', 'utf8'))
const AR = /[؀-ۿ]/g
const LET = /[A-Za-zА-Яа-яЁё؀-ۿ]/g
const arShare = (s) => (s.match(AR) || []).length / Math.max(1, (s.match(LET) || []).length)

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bdquo: '„', shy: '', middot: '·', minus: '−', lrm: '', aacute: 'á', acirc: 'â' }
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m)

export function clean(html) {
  let s = html.replace(/\r/g, '')
  s = s.replace(/<\/p>\s*/gi, '\n').replace(/<p[^>]*>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
  s = s.replace(/<[^>]+>/g, '')
  s = decode(s)
  s = s.split('\n').map((l) => l.replace(/[ \t ]+/g, ' ').trim()).filter(Boolean).join('\n')
  // арабская цитата в скобках → ﴾…﴿ (так её выделяет наш показ тафсира)
  s = s.replace(/\(\s*([^()\n]{2,}?)\s*\)/g, (m, inner) => (arShare(inner) > 0.7 ? `﴾${inner}﴿` : m))
  s = s.replace(/﴾\s+/g, '﴾').replace(/\s+﴿/g, '﴿')
  // короткая строка без точки в конце («Вступление к тафсиру суры», «Достоинства суры») — подзаголовок
  s = s.split('\n').map((l) => (l.length < 70 && !/[.:;,!?»…)\]﴿\-—–]$/.test(l) && arShare(l) < 0.3 && /^[А-ЯЁ]/.test(l) && !/ сказал|спросил|[“”"?]/.test(l) && l.length >= 12 ? '## ' + l : l)).join('\n')
  return s.trim()
}

const FULL = process.argv.includes('--full') // --full: весь Ибн Касир только с quran-online.ru (без текста с ummah.su), 17.12
const pad = (n) => String(n).padStart(3, '0')
let filled = 0, groups = 0
const outIk = 'public/data/tafsirs/ru_ibnkathir'
for (const s of S) {
  const f = `${outIk}/${pad(s.id)}.json`
  const d = FULL ? {} : fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
  const keys = Object.keys(d).map(Number).sort((a, b) => a - b)
  const own = (a) => { const k = keys.find((x) => x >= a); return k !== undefined && d[k] ? k : null }
  const gap = []
  for (let a = 1; a <= s.ayahs; a++) if (own(a) === null && raw[`${s.id}:${a}`]?.ik) gap.push(a)
  if (!gap.length) continue
  // убираем пустые метки пробелов, которые закрываются новыми текстами
  const res = {}
  for (const k of keys) if (d[k]) res[k] = d[k]
  // новые группы: подряд идущие аяты пробела с одинаковым текстом — одна группа
  let i = 0
  while (i < gap.length) {
    let j = i
    const txt = clean(raw[`${s.id}:${gap[i]}`].ik)
    while (j + 1 < gap.length && gap[j + 1] === gap[j] + 1 && clean(raw[`${s.id}:${gap[j + 1]}`].ik) === txt) j++
    if (txt) { res[gap[j]] = txt; groups++; filled += j - i + 1 }
    i = j + 1
  }
  // аяты без текста ни у нас, ни на сайте — пустая метка в конце такого куска (иначе показался бы текст следующей группы)
  for (let a = 1; a <= s.ayahs; a++) {
    const bare = (x) => own(x) === null && !gap.includes(x)
    if (bare(a) && !(a + 1 <= s.ayahs && bare(a + 1))) res[a] = ''
  }
  const sorted = Object.fromEntries(Object.keys(res).map(Number).sort((a, b) => a - b).map((k) => [k, res[k]]))
  fs.writeFileSync(f, JSON.stringify(sorted))
}
console.log('Ибн Касир: заполнено аятов', filled, 'групп', groups)

// аль-Куртуби
const outQ = 'public/data/tafsirs/ru_qurtubi'
fs.mkdirSync(outQ, { recursive: true })
let qn = 0
for (const s of S) {
  const res = {}
  let i = 1, any = false
  while (i <= s.ayahs) {
    const r = raw[`${s.id}:${i}`]
    const txt = r?.q ? clean(r.q) : ''
    let j = i
    while (j + 1 <= s.ayahs && clean(raw[`${s.id}:${j + 1}`]?.q || '') === txt && txt) j++
    res[j] = txt
    if (txt) { any = true; qn += j - i + 1 }
    i = j + 1
  }
  if (any) fs.writeFileSync(`${outQ}/${pad(s.id)}.json`, JSON.stringify(res))
}
console.log('аль-Куртуби: аятов', qn)
