// Листы прописей для печати (PDF): по два листа на букву — формы буквы с порядком штрихов и строки для обводки,
// и такой же лист с пустыми строками. Буквы — шрифтом Scheherazade New, линии штрихов — из src/lib/tajweedWriting.json
// (те же, что в приложении; считаются инструментом scripts/writing-tool.html).
// Запуск: node scripts/build-propisi.mjs   (нужен Edge или Chrome; результат — public/data/tajweed/propisi/*.pdf)
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, statSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const W = JSON.parse(readFileSync(join(root, 'src/lib/tajweedWriting.json'), 'utf8'))
const OUT = join(root, 'public/data/tajweed/propisi')

/** листы — по урокам букв: файл → буквы урока. Названия букв — из src/lib/tajweedLetters.ts, урок — из курса */
const FILES = { 'alif-ro': 'ار', 'zay-mim-ta': 'زمت', 'nun-ya-ba': 'نيب', 'kyaf-lyam-vau-ha': 'كلوه', 'fa-qof': 'فق', 'shin-sin-tha': 'شسث', 'sod-to': 'صط', 'jim-kho-ha': 'جخح', 'ghoyn-ayn': 'غع', 'dal-dod-dhal-zo': 'دضذظ' }
const NAMES = Object.fromEntries([...readFileSync(join(root, 'src/lib/tajweedLetters.ts'), 'utf8').matchAll(/ch: '(.)', name: '([^']+)'/g)].map((m) => [m[1], m[2]]))
const COURSE = JSON.parse(readFileSync(join(root, 'scripts/tajweed-src/course.json'), 'utf8'))
const LESSON = {}
for (const l of COURSE.modules.flatMap((m) => m.lessons)) for (const k of l.cards) if (k.t === 'write') LESSON[k.ch] = l.title.split(' — ').pop()
/** строки: подпись и что писать (несколько слогов — через пробел). Каждая форма — своей строкой, потом огласовки, без лишних повторов */
const ROWS = {
  'ا': [['отдельно и в начале', 'ا'], ['в середине и в конце', 'ـا'], ['хамза с огласовками', 'أَ إِ أُ'], ['слоги', 'أَرْ أُزْ'], ['слоги', 'إِرْ أَزْ']],
  'ر': [['отдельно и в начале', 'ر'], ['в середине и в конце', 'ـر'], ['с огласовками', 'رَ رِ رُ'], ['слоги', 'رَزْ رُزْ'], ['слоги', 'أُرْ رِزْ']],
  'ز': [['отдельно и в начале', 'ز'], ['в середине и в конце', 'ـز'], ['с огласовками', 'زَ زِ زُ'], ['слоги', 'زَرْ زُرْ'], ['слоги', 'أَزْ زِرْ']],
}
const rowsOf = (ch) => ROWS[ch] || ('دذو'.includes(ch)
  ? [['отдельно и в начале', ch], ['в середине и в конце', 'ـ' + ch], ['с огласовками', `${ch}َ ${ch}ِ ${ch}ُ`], ['слоги', `أَ${ch}ْ أُ${ch}ْ`], ['слоги', `إِ${ch}ْ`]]
  : [['отдельно', ch], ['в начале', ch + 'ـ'], ['в середине', 'ـ' + ch + 'ـ'], ['в конце', 'ـ' + ch], ['с огласовками', `${ch}َ ${ch}ِ ${ch}ُ`]])
const SHEETS = Object.fromEntries(Object.entries(FILES).map(([file, letters]) => [file, Object.fromEntries([...letters].map((ch) => [ch, { name: NAMES[ch], lesson: LESSON[ch], rows: rowsOf(ch) }]))]))
// и все буквы одним файлом
SHEETS['vse-bukvy'] = Object.assign({}, ...Object.values(SHEETS))
const POS_NAME = { iso: 'отдельно', ini: 'в начале', med: 'в середине', fin: 'в конце' }
const GREEN = '#13704B', GOLD = '#C9973A', INK = '#1d2421'

/** форма буквы: светлая буква, по ней — линия штриха со стрелкой и номер у начала */
function form(f, vb) {
  const cx = f.box[0] + f.box[2] / 2
  const parts = f.s.map((s, i) => {
    if (s.dot) {
      const [x, y] = s.dot
      return `<circle cx="${x}" cy="${y}" r="2.2" fill="${GREEN}"/>${num(x + s.r + 5, y - s.r - 1, i + 1)}`
    }
    const m = s.d.match(/^M\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/)
    return `<path d="${s.d}" fill="none" stroke="${GREEN}" stroke-width="1.9" stroke-dasharray="3.4 2.4" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#a)"/>${num(+m[1], +m[2], i + 1)}`
  }).join('')
  const vw = vb[2]
  return `<svg viewBox="${cx - vw / 2} ${vb[0]} ${vw} ${vb[1] - vb[0]}" class="f"><defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${GREEN}"/></marker></defs><line x1="${cx - vw / 2}" x2="${cx + vw / 2}" y1="0" y2="0" stroke="${GREEN}" stroke-width=".6" opacity=".55"/><text x="0" y="0" font-family="Scheherazade New" font-size="100" fill="#b4bcb6">${f.t}</text>${parts}</svg>`
}
const num = (x, y, n) => `<circle cx="${x}" cy="${y}" r="5" fill="${GOLD}"/><text x="${x}" y="${y + 2.1}" text-anchor="middle" font-size="6.4" font-weight="700" fill="#fff" font-family="Segoe UI, Arial">${n}</text>`

/** ширина слога на строке, мм (буква ≈ 6.5 мм, татвиль ≈ 4 мм) */
/** ширина слога на строке, мм: по рамкам букв шрифта (кегль строки 15 → 100 единиц = 15 мм), хамза на алифе — как алиф */
const formW = (ch, p) => (W[ch]?.[p] || W[ch]?.iso)?.box[2] ?? 40
const widthOf1 = (r) => {
  const base = [...r.replace(/[ً-ْ]/g, '').replace(/[أإ]/g, 'ا')]
  if (base.length === 1) return formW(base[0], 'iso') * 0.15 + 4
  if (base.length === 2 && base[0] === 'ـ') return formW(base[1], 'fin') * 0.15 + 4
  if (base.length === 2 && base[1] === 'ـ') return formW(base[0], 'ini') * 0.15 + 4
  if (base.length === 3 && base[0] === 'ـ') return formW(base[1], 'med') * 0.15 + 4
  return base.reduce((a, c) => a + formW(c, 'iso') * 0.15 * 0.85, 0) + 4
}

/** строка прописи — рисунком: подпись, образец тёмным, дальше контурные копии для обводки;
 *  строка (зелёная) на одном уровне, над ней — место для алифа и огласовок, под ней — для хвостов и кясры */
function row([label, text], blank) {
  const items = text.split(' ')
  // буквы с огласовками глазу кажутся мельче — эту строку чуть крупнее
  const big = /огласовк/.test(label)
  const k = big ? 1.12 : 1
  const widthOf = (r) => widthOf1(r) * k
  const H = 30, BASE = 21
  let x = 184
  let out = ''
  const put = (cls) => { for (const it of items) { out += `<text x="${x.toFixed(1)}" y="${BASE}" class="${cls}${big ? ' big' : ''}" text-anchor="start" direction="rtl">${it}</text>`; x -= widthOf(it) + 3 } x -= 5 }
  put('s')
  if (!blank) while (x - items.reduce((a, it) => a + widthOf(it) + 3, 0) > 0) put('g')
  return `<div class="rw"><div class="lb">${label}</div><svg class="ln" viewBox="0 0 184 ${H}"><line x1="0" x2="184" y1="${BASE - 11.5}" y2="${BASE - 11.5}" class="top"/><line x1="0" x2="184" y1="${BASE}" y2="${BASE}" class="base"/>${out}</svg></div>`
}

function page(ch, L, blank, no) {
  const forms = ['iso', 'ini', 'med', 'fin'].filter((p) => W[ch][p])
  const pair = forms.length === 2
  // рамка одна на все формы буквы: строка на одном уровне, места хватает и чаше (ج ع)
  // и ширина — по самой широкой форме (ص ض в конце длинные), чтобы ничего не обрезалось
  const vb = [Math.min(-78, ...forms.map((p) => W[ch][p].box[1] - 6)), Math.max(34, ...forms.map((p) => W[ch][p].box[1] + W[ch][p].box[3] + 6)), Math.max(90, ...forms.map((p) => W[ch][p].box[2] + 14))]
  const cells = forms.map((p) => `<div class="c">${form(W[ch][p], vb)}<span>${pair ? { iso: 'отдельно и в начале', fin: 'в середине и в конце' }[p] : POS_NAME[p]}</span></div>`).join('')
  const lines = L.rows.map((r) => row(r, blank)).join('')
  return `<section>
  <header>
    <div class="tile">${ch}</div>
    <div class="ttl"><b>Буква «${L.name}»</b><span>${blank ? 'Пишем сами' : 'Обводим по контуру'} · к уроку «${L.lesson}»</span></div>
    <div class="app">Коран и Сунна<small>прописи · таджвид</small></div>
  </header>
  ${blank ? '' : `<div class="forms"><div class="cap">Как пишется: цифра — порядок, стрелка — направление. Пишем справа налево.</div><div class="row">${cells}</div></div>`}
  <div class="lines${blank ? ' tall' : ''}">${lines}</div>
  <footer><span>Коран и Сунна — курс таджвида</span><span>${no}</span></footer>
</section>`
}

const css = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: ${INK} }
section { width: 210mm; height: 296.5mm; padding: 11mm 13mm 9mm; break-after: page; position: relative; overflow: hidden; display: flex; flex-direction: column }
header { display: flex; align-items: center; gap: 5mm; margin-bottom: 5mm }
.tile { width: 17mm; height: 17mm; border-radius: 4mm; background: ${GREEN}; color: #fff; display: grid; place-items: center; font: 34pt/1 "Scheherazade New", serif; padding-bottom: 2mm }
.ttl { flex: 1; display: flex; flex-direction: column; gap: 1mm } .ttl b { font-size: 17pt; font-weight: 700 } .ttl span { font-size: 9.5pt; color: #6b736f }
.app { text-align: right; font-weight: 700; font-size: 10pt; color: ${GREEN}; border-right: 1mm solid ${GOLD}; padding-right: 3mm; line-height: 1.25 } .app small { display: block; font-weight: 400; font-size: 8pt; color: #8a918d }
.forms { background: #f6f4ee; border-radius: 5mm; padding: 3mm 5mm 3mm; margin-bottom: 4mm }
.cap { font-size: 8.5pt; color: #6b736f; margin-bottom: 1mm }
.row { display: flex; flex-direction: row-reverse; gap: 4mm }
.c { width: 42mm; display: flex; flex-direction: column; align-items: center } .c span { font-size: 8.5pt; color: ${GREEN}; font-weight: 600; letter-spacing: .2mm; margin-top: -1mm }
.f { width: 100%; height: auto; display: block }
.lines { flex: 1; display: flex; flex-direction: column; justify-content: space-evenly }
.ln { width: 100%; height: auto; display: block; overflow: visible; flex: none }
.ln .top { stroke: #b9c2bd; stroke-width: .25; stroke-dasharray: .6 .8 }
.ln .base { stroke: ${GREEN}; stroke-width: .4 }
.ln text { font-family: "Scheherazade New", serif; font-size: 15px }
.ln .s { fill: ${INK} }
.ln text.big { font-size: 16.8px }
.rw { flex: none } .rw .lb { text-align: right; font-size: 7.5pt; font-weight: 600; color: ${GREEN}; margin-bottom: 0 }
.ln .g { fill: none; stroke: #8d9691; stroke-width: .16 }
footer { display: flex; justify-content: space-between; font-size: 8pt; color: #9aa39f; border-top: .3mm solid #e3e6e3; padding-top: 2mm }
`

function build(name, letters) {
  let no = 0
  const pages = Object.entries(letters).flatMap(([ch, L]) => [page(ch, L, false, ++no), page(ch, L, true, ++no)]).join('')
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Прописи — ${name}</title><link href="https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400&display=swap" rel="stylesheet"><style>${css}</style></head><body>${pages}</body></html>`
}

const BROWSERS = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
const browser = BROWSERS.find(existsSync)
if (!browser) throw new Error('Нужен Edge или Chrome для печати в PDF')
mkdirSync(OUT, { recursive: true })
for (const [name, letters] of Object.entries(SHEETS)) {
  const html = join(tmpdir(), `propisi-${name}.html`)
  writeFileSync(html, build(name, letters))
  if (process.argv[2] === '--html') { console.log(html); continue }
  // Edge не умеет сохранять в папку с русскими буквами в пути — печатаем во временную, потом копируем
  const pdf = join(tmpdir(), `propisi-${name}.pdf`)
  const profile = join(tmpdir(), `propisi-profile-${Date.now()}`)
  rmSync(pdf, { force: true })
  execFileSync(browser, ['--headless', '--disable-gpu', `--user-data-dir=${profile}`, '--no-pdf-header-footer', '--virtual-time-budget=15000', `--print-to-pdf=${pdf}`, pathToFileURL(html).href], { stdio: 'inherit', timeout: 120000 })
  // Edge иногда возвращается раньше, чем дописал файл, — ждём его
  for (let i = 0; i < 120 && !(existsSync(pdf) && statSync(pdf).size > 1000); i++) await new Promise((r) => setTimeout(r, 500))
  for (let last = 0; last !== statSync(pdf).size;) { last = statSync(pdf).size; await new Promise((r) => setTimeout(r, 1500)) }
  copyFileSync(pdf, join(OUT, name + '.pdf'))
  rmSync(html); rmSync(pdf)
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }) } catch { console.warn('Не удалось удалить временный профиль, удалите вручную:', profile) }
  console.log('Готово:', join(OUT, name + '.pdf'))
}
