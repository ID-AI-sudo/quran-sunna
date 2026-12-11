// Оборачивает русские тексты интерфейса в t('…') — по дереву разбора TypeScript.
//   node scripts/i18n-wrap.mjs                 — пробный прогон: сколько мест и что пропущено
//   node scripts/i18n-wrap.mjs --show FILE     — показать новые строки одного файла
//   node scripts/i18n-wrap.mjs --write [FILES] — записать правки (все .tsx в src/ или только указанные; .ts — только указанные)
// Что оборачивается:
//   • фраза в разметке целиком, вместе с простыми вставками: <p>Скачано {n} из {m}</p> → {t('Скачано {n} из {m}', { n, m })}
//   • строковые атрибуты (title, sub, placeholder, aria-label…), строки и шаблоны в коде: `Аят ${a}` → t('Аят {a}', { a })
// Что пропускается: сравнения, ключи объектов, case, аргументы строковых методов и plural() (склонение — в lib/plural),
// регулярные выражения, типы, уже обёрнутое, файлы из SKIP_FILES (обработка русского текста книг).
// Язык меняется перезапуском приложения (i18n/changeLang), поэтому t() можно звать и в константах модуля.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import ts from 'typescript'

const root = resolve(import.meta.dirname, '..')
const SRC = join(root, 'src')
const args = process.argv.slice(2)
const write = args.includes('--write')
const showIdx = args.indexOf('--show')
const show = showIdx >= 0 ? resolve(root, args[showIdx + 1]) : null
const only = args.filter((a, i) => !a.startsWith('--') && (showIdx < 0 || i !== showIdx + 1)).map((a) => resolve(root, a))
const CYR = /[А-Яа-яЁё]/
// файлы, где русский текст — это данные для разбора (комментарии Кулиева, поиск), а не подписи интерфейса
const SKIP_FILES = ['src/screens/reader/KvFormat.tsx']
const ENT = { '&nbsp;': ' ', '&amp;': '&', '&laquo;': '«', '&raquo;': '»', '&mdash;': '—', '&ndash;': '–', '&hellip;': '…', '&quot;': '"', '&lt;': '<', '&gt;': '>', '&times;': '×', '&middot;': '·', '&thinsp;': ' ' }
const STR_METHODS = new Set(['includes', 'indexOf', 'lastIndexOf', 'startsWith', 'endsWith', 'split', 'replace', 'replaceAll', 'match', 'matchAll', 'test', 'localeCompare', 'search', 'normalize', 'get', 'has', 'delete', 'padStart', 'padEnd', 'exec'])
const SKIP_CALLS = /^(RegExp|Symbol|require|plural|console|stripHtml|normalize|norm|clean|useVoiceCheck)$/
const SKIP_ATTR = /^(className|style|key|id|href|src|type|role|name|data-.*|viewBox|d|fill|stroke|to|path|htmlFor|lang|dir|accept|inputMode|autoComplete|pattern)$/

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) { if (f !== 'i18n') walk(p, out) } else if (/\.tsx$/.test(f)) out.push(p)
  }
  return out
}

const q = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"
const decode = (s) => s.replace(/&[a-z]+;|&#\d+;/gi, (m) => ENT[m] ?? (/^&#\d+;$/.test(m) ? String.fromCharCode(Number(m.slice(2, -1))) : m))
const insideType = (n) => { for (let p = n.parent; p; p = p.parent) if (ts.isTypeNode(p) || ts.isInterfaceDeclaration(p) || ts.isTypeAliasDeclaration(p)) return true; return false }
const hasCyrLiteral = (n) => { let hit = false; const v = (x) => { if ((ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) || ts.isTemplateHead(x) || ts.isTemplateMiddle(x) || ts.isTemplateTail(x) || ts.isJsxText(x)) && CYR.test(x.text)) hit = true; if (!hit) ts.forEachChild(x, v) }; v(n); return hit }
const hasJsx = (n) => { let hit = false; const v = (x) => { if (ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x)) hit = true; if (!hit) ts.forEachChild(x, v) }; v(n); return hit }

/** Занято ли имя в файле (параметр, переменная, функция) — тогда t импортируем под другим именем */
function usesName(sf, name) {
  let hit = false
  const v = (n) => {
    if ((ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isFunctionDeclaration(n)) && n.name && ts.isIdentifier(n.name) && n.name.text === name) hit = true
    ts.forEachChild(n, v)
  }
  v(sf)
  return hit
}

// проверка типов: в фразу берём только вставки, которые точно строка или число (не элемент, не undefined)
const cfgPath = join(root, 'tsconfig.app.json')
const cfg = ts.parseJsonConfigFileContent(ts.readConfigFile(cfgPath, ts.sys.readFile).config, ts.sys, root)
const program = ts.createProgram(cfg.fileNames, cfg.options)
const checker = program.getTypeChecker()
const isText = (ex) => {
  const ty = checker.getTypeAtLocation(ex)
  const parts = ty.isUnion() ? ty.types : [ty]
  return parts.every((p) => p.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike))
}

let total = 0
const skipped = []
const keys = new Set()

function processFile(file) {
  const rel = relative(root, file).split(sep).join('/')
  if (SKIP_FILES.includes(rel)) return
  const text = readFileSync(file, 'utf8')
  if (!CYR.test(text)) return
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = program.getSourceFile(file) ?? ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind)
  if (sf.text !== text) throw new Error('файл изменился: ' + rel)
  const alias = ['t', 'tx', 'tl', 'tq'].find((n) => !usesName(sf, n))
  let count = 0

  const isT = (e) => ts.isIdentifier(e) && e.text === alias
  const wrapped = (n) => ts.isCallExpression(n.parent) && isT(n.parent.expression)
  const skipCtx = (n) => {
    const p = n.parent
    if (!p) return true
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isExternalModuleReference(p)) return true
    if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p)) && p.name === n) return true
    if (ts.isPropertySignature(p) || ts.isEnumMember(p) || ts.isCaseClause(p)) return true
    // el: селектор подсказки-экскурсии (по aria-label) — не текст; подписи внутри него переводятся отдельно
    if (ts.isPropertyAssignment(p) && p.initializer === n && p.name.getText() === 'el') return true
    if (ts.isElementAccessExpression(p) && p.argumentExpression === n) return true
    if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true
    if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
      const e = p.expression
      if (ts.isPropertyAccessExpression(e) && STR_METHODS.has(e.name.text)) return true
      if (ts.isIdentifier(e) && SKIP_CALLS.test(e.text)) return true
      if (ts.isNewExpression(p) && ts.isIdentifier(e) && /^(RegExp|Map|Set)$/.test(e.text)) return true
    }
    if (insideType(n)) return true
    return false
  }
  const looksRegex = (s) => /\(\?|\[[А-Яа-яЁё]-|\\[bswdpu]|\|\(/.test(s)

  const apply = (start, end, edits) => {
    let s = text.slice(start, end)
    for (const e of [...edits].sort((a, b) => b.s - a.s)) s = s.slice(0, e.s - start) + e.r + s.slice(e.e - start)
    return s
  }
  const sub = (node) => { const inner = []; collect(node, inner); return apply(node.getStart(), node.getEnd(), inner) }

  /** имя подстановки для выражения: n, count, total… */
  const varName = (ex, names) => {
    let nm = 'n'
    if (ts.isIdentifier(ex)) nm = ex.text
    else if (ts.isPropertyAccessExpression(ex)) nm = ex.name.text === 'length' && ts.isIdentifier(ex.expression) ? ex.expression.text : ex.name.text
    else if (ts.isCallExpression(ex) && ts.isIdentifier(ex.expression)) nm = ex.expression.text
    if (!/^[A-Za-z_]\w*$/.test(nm) || nm === 'length') nm = 'n'
    let k = nm, j = 2
    while (names.has(k)) k = nm + j++
    names.add(k)
    return k
  }
  const call = (msg, vars) => {
    keys.add(msg)
    return vars.length ? `${alias}(${q(msg)}, { ${vars.join(', ')} })` : `${alias}(${q(msg)})`
  }

  /** Дети JSX-элемента: подряд идущие текст и простые вставки {x} — одна фраза с подстановками */
  function jsxChildren(children, edits) {
    const list = [...children]
    // plural(n, 'аят', 'аята', 'аятов') — тоже простая вставка: склонение переводит lib/plural
    const isPlural = (e) => ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'plural' && !e.arguments.some((a) => hasJsx(a))
    const simple = (x) => ts.isJsxExpression(x) && !!x.expression && (isPlural(x.expression) || !hasJsx(x.expression) && !hasCyrLiteral(x.expression) && !ts.isConditionalExpression(x.expression) && !ts.isArrowFunction(x.expression) && isText(x.expression))
    let i = 0
    while (i < list.length) {
      const c = list[i]
      if (!ts.isJsxText(c) && !simple(c)) {
        // условие с русским текстом посреди фразы — фраза разорвётся на куски: такие места правим вручную
        const prevText = i > 0 && ts.isJsxText(list[i - 1]) && CYR.test(list[i - 1].text) && list[i - 1].text.trim()
        const nextText = i < list.length - 1 && ts.isJsxText(list[i + 1]) && CYR.test(list[i + 1].text) && list[i + 1].text.trim()
        if (ts.isJsxExpression(c) && c.expression && hasCyrLiteral(c.expression) && !hasJsx(c.expression) && (prevText || nextText)) skipped.push(`${rel}:${sf.getLineAndCharacterOfPosition(c.getStart()).line + 1}: условие посреди фразы — ${c.getText().slice(0, 60)}`)
        collect(c, edits); i++; continue
      }
      let j = i
      while (j < list.length && (ts.isJsxText(list[j]) || simple(list[j]))) j++
      const run = list.slice(i, j)
      if (!run.some((x) => ts.isJsxText(x) && CYR.test(x.text))) { run.forEach((x) => { if (!ts.isJsxText(x)) collect(x, edits) }); i = j; continue }
      // края: пустой текст и вставки без русского текста рядом — вне фразы
      let a = 0, b = run.length - 1
      while (a <= b && ts.isJsxText(run[a]) && !run[a].text.trim()) a++
      while (b >= a && ts.isJsxText(run[b]) && !run[b].text.trim()) b--
      const seg = run.slice(a, b + 1)
      const names = new Set()
      const vars = []
      let msg = ''
      for (const x of seg) {
        if (ts.isJsxText(x)) msg += x.text
        else {
          const nm = varName(x.expression, names)
          const exText = sub(x.expression)
          vars.push(nm === exText ? nm : `${nm}: ${exText}`)
          msg += `{${nm}}`
        }
      }
      const first = seg[0].text, last = seg[seg.length - 1].text
      // пробел на стыке с соседним элементом (не перенос строки) сохраняем
      const lead = /^[ \t]+\S/.test(first) && (i + a > 0)
      const trail = /\S[ \t]+$/.test(last) && (i + b < list.length - 1)
      msg = decode(msg.replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').trim())
      // у текста JSX getStart() пропускает ведущие пробелы — берём настоящее начало (pos), иначе пробел задвоится
      const s0 = ts.isJsxText(seg[0]) ? seg[0].pos : seg[0].getStart()
      edits.push({ s: s0, e: seg[seg.length - 1].getEnd(), r: `${lead ? "{' '}" : ''}{${call(msg, vars)}}${trail ? "{' '}" : ''}` })
      count++
      i = j
    }
  }

  function collect(node, edits) {
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      if (ts.isJsxElement(node)) collect(node.openingElement, edits)
      jsxChildren(node.children, edits)
      return
    }
    if (ts.isJsxAttribute(node)) {
      const nm = node.name.getText()
      if (SKIP_ATTR.test(nm)) return
      if (node.initializer && ts.isStringLiteral(node.initializer)) {
        if (CYR.test(node.initializer.text)) { edits.push({ s: node.initializer.getStart(), e: node.initializer.getEnd(), r: `{${call(node.initializer.text, [])}}` }); count++ }
        return
      }
    }
    if (ts.isTemplateExpression(node)) {
      const textOnly = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join('')
      if (CYR.test(textOnly) && !wrapped(node) && !skipCtx(node)) {
        const names = new Set()
        const vars = []
        const parts = [node.head.text]
        for (const sp of node.templateSpans) {
          const nm = varName(sp.expression, names)
          const exText = sub(sp.expression)
          vars.push(nm === exText ? nm : `${nm}: ${exText}`)
          parts.push(`{${nm}}`, sp.literal.text)
        }
        const full = parts.join('')
        if (!looksRegex(full) && !full.includes('\n')) {
          edits.push({ s: node.getStart(), e: node.getEnd(), r: call(full, vars) })
          count++
          return
        }
        skipped.push(`${rel}: шаблон «${full.slice(0, 50)}»`)
      }
      node.templateSpans.forEach((sp) => collect(sp.expression, edits))
      return
    }
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && CYR.test(node.text)) {
      if (ts.isJsxAttribute(node.parent)) return
      if (wrapped(node) || skipCtx(node)) return
      if (looksRegex(node.text)) { skipped.push(`${rel}: регулярка ${node.text.slice(0, 30)}`); return }
      edits.push({ s: node.getStart(), e: node.getEnd(), r: call(node.text, []) })
      count++
      return
    }
    // вызов t(…) уже готов — внутрь не лезем
    if (ts.isCallExpression(node) && isT(node.expression)) return
    ts.forEachChild(node, (c) => collect(c, edits))
  }

  const edits = []
  collect(sf, edits)
  if (!edits.length) return
  let out = text
  for (const e of [...edits].sort((a, b) => b.s - a.s)) out = out.slice(0, e.s) + e.r + out.slice(e.e)
  const impRe = alias === 't' ? /import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*'[^']*\/i18n'/ : new RegExp(`\\bt as ${alias}\\b`)
  if (!impRe.test(out)) {
    let rp = relative(dirname(file), join(SRC, 'i18n')).split(sep).join('/')
    if (!rp.startsWith('.')) rp = './' + rp
    const imp = `import { ${alias === 't' ? 't' : 't as ' + alias} } from '${rp}'\n`
    // после последнего импорта: правки текста идут ниже импортов, их позиции не сдвинулись
    const lastImp = sf.statements.filter((s) => ts.isImportDeclaration(s)).pop()
    const at = lastImp ? text.indexOf('\n', lastImp.getEnd()) + 1 : 0
    out = out.slice(0, at) + imp + out.slice(at)
  }
  total += count
  if (!show) console.log(`${String(count).padStart(4)}  ${rel}${alias !== 't' ? `  (как ${alias})` : ''}`)
  if (show && file === show) {
    const a = new Set(text.split('\n'))
    console.log(out.split('\n').filter((l) => !a.has(l)).join('\n'))
  }
  if (write) writeFileSync(file, out)
}

const files = only.length ? only : show ? [show] : walk(SRC)
for (const f of files) processFile(f)
console.log(`\nВсего мест: ${total}, разных текстов: ${keys.size}`)
if (skipped.length) {
  console.log(`\nПропущено — ${skipped.length}:`)
  for (const s of skipped) console.log('  ' + s)
}
