// Тексты интерфейса для перевода и проверка словарей.
//   node scripts/i18n-keys.mjs            — собрать ключи в src/i18n/keys.json и показать, сколько переведено по языкам
//   node scripts/i18n-keys.mjs --missing en [N]   — вывести N непереведённых строк языка (JSON-объект: ключ → "") для перевода
//   node scripts/i18n-keys.mjs --check    — ошибки словарей: подстановки {n} не совпадают, лишние ключи, пустые значения
// Ключи: первый аргумент t('…') (а также tx/tl/tq — t под другим именем) и формы plural(n, 'аят', 'аята', 'аятов') → «аят|аята|аятов».
// Словари: src/i18n/locales/<язык>.json — { "русский текст": "перевод" }; для склонений значение «one:ayah|other:ayahs».
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import ts from 'typescript'

const root = resolve(import.meta.dirname, '..')
const SRC = join(root, 'src')
const LOC = join(SRC, 'i18n', 'locales')
const LANGS = ['en', 'ar', 'tr', 'kk', 'uz', 'tt', 'uk', 'ce']
const args = process.argv.slice(2)

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) { if (f !== 'i18n') walk(p, out) } else if (/\.tsx?$/.test(f)) out.push(p)
  }
  return out
}

/** ключ → { plural: да/нет, files: [...] } */
const keys = new Map()
for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8')
  if (!/\b(t|tx|tl|tq|plural)\(/.test(text)) continue
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  // под каким именем t импортирован из i18n
  const names = new Set()
  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s) && /i18n'$/.test(s.moduleSpecifier.getText()) && s.importClause?.namedBindings && ts.isNamedImports(s.importClause.namedBindings)) {
      for (const el of s.importClause.namedBindings.elements) if ((el.propertyName ?? el.name).text === 't') names.add(el.name.text)
    }
  }
  const rel = file.slice(SRC.length + 1).replace(/\\/g, '/')
  const add = (k, plural) => { const e = keys.get(k) ?? { plural, files: new Set() }; e.files.add(rel); keys.set(k, e) }
  const v = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const a = n.arguments
      if (names.has(n.expression.text) && a[0] && (ts.isStringLiteral(a[0]) || ts.isNoSubstitutionTemplateLiteral(a[0]))) add(a[0].text, false)
      if (n.expression.text === 'plural' && a.length === 4 && a.slice(1).every((x) => ts.isStringLiteral(x))) add(a.slice(1).map((x) => x.text).join('|'), true)
    }
    ts.forEachChild(n, v)
  }
  v(sf)
}

const sorted = [...keys.keys()].sort((a, b) => a.localeCompare(b, 'ru'))
writeFileSync(join(SRC, 'i18n', 'keys.json'), JSON.stringify(Object.fromEntries(sorted.map((k) => [k, { p: keys.get(k).plural ? 1 : 0, f: [...keys.get(k).files].slice(0, 3) }])), null, 1) + '\n')
const load = (l) => { const p = join(LOC, `${l}.json`); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {} }
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')

if (args[0] === '--missing') {
  const l = args[1], n = Number(args[2] ?? 100000), d = load(l)
  const out = {}
  for (const k of sorted) if (!(k in d) && Object.keys(out).length < n) out[k] = keys.get(k).plural ? 'one:|other:' : ''
  console.log(JSON.stringify(out, null, 1))
  process.exit(0)
}

let bad = 0
for (const l of LANGS) {
  const d = load(l)
  const have = sorted.filter((k) => k in d && d[k]).length
  const extra = Object.keys(d).filter((k) => !keys.has(k))
  const errs = []
  for (const k of sorted) {
    if (!(k in d)) continue
    const val = d[k]
    if (!val) { errs.push(`пусто: ${k}`); continue }
    if (keys.get(k).plural) { if (!/^(zero|one|two|few|many|other):/.test(val) || !/(^|\|)other:/.test(val)) errs.push(`склонение без other: ${k} → ${val}`); continue }
    if (vars(k) !== vars(val)) errs.push(`подстановки ${vars(k)} ≠ ${vars(val)}: ${k} → ${val}`)
  }
  console.log(`${l}: ${have} из ${sorted.length}${extra.length ? `, лишних ${extra.length}` : ''}${errs.length ? `, ошибок ${errs.length}` : ''}`)
  if (args.includes('--check')) { for (const e of errs) console.log('   ' + e); for (const e of extra.slice(0, 20)) console.log('   лишний: ' + e) }
  bad += errs.length
}
console.log(`ключей: ${sorted.length} (склонений: ${sorted.filter((k) => keys.get(k).plural).length})`)
if (args.includes('--check') && bad) process.exit(1)
