// Стили «влево/вправо» → логические свойства (начало/конец строки), чтобы при арабском языке (dir="rtl") вёрстка
// отражалась сама. В обычной вёрстке (dir="ltr") логические свойства дают ровно то же самое.
//   node scripts/css-logical.mjs            — показать, сколько замен в каждом файле
//   node scripts/css-logical.mjs --write    — записать
// Не трогаем: правила с арабским текстом (у них своё направление, direction: rtl), центрирование «left: 50% +
// translate(-50%)» и «margin-left: -половина», скругления углов, тени, сокращения padding/margin из четырёх значений.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const write = process.argv.includes('--write')
const files = []
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.css')) files.push(p) } }
walk(join(root, 'src'))

// правило с арабским текстом: своё направление письма
const arabicRule = (sel, body) => /direction:\s*rtl/.test(body) || /(^|[\s.,>])(\.ar|\.a-ar|\.hd-ar|\.hz-ar|\.gl-ar|\.gl-big|\.nr-ar|\.ref-ar|\.hd-col-ar|\.hd-book-ar|\.hz-hero-ar|\.ayah-day \.ar)\b/.test(sel) || /font-quran|Amiri|Scheherazade/.test(body)

function convertBody(body) {
  // центрирование по горизонтали: left: 50% вместе с translate(-50%) или отрицательным margin-left
  const centered = /(^|[;{\s])left:\s*50%/.test(body) && (/translate(X)?\(\s*-50%/.test(body) || /margin-left:\s*(-|calc\([^)]*\/\s*-)/.test(body))
  let n = 0
  const rep = (re, to) => { body = body.replace(re, (...m) => { n++; return typeof to === 'function' ? to(...m) : to }) }
  rep(/(^|[;{\s])text-align:\s*left\b/g, (_, a) => `${a}text-align: start`)
  rep(/(^|[;{\s])text-align:\s*right\b/g, (_, a) => `${a}text-align: end`)
  rep(/(^|[;{\s])padding-left:/g, (_, a) => `${a}padding-inline-start:`)
  rep(/(^|[;{\s])padding-right:/g, (_, a) => `${a}padding-inline-end:`)
  rep(/(^|[;{\s])border-left(-color|-width|-style)?:/g, (_, a, b = '') => `${a}border-inline-start${b}:`)
  rep(/(^|[;{\s])border-right(-color|-width|-style)?:/g, (_, a, b = '') => `${a}border-inline-end${b}:`)
  if (!centered) {
    rep(/(^|[;{\s])margin-left:/g, (_, a) => `${a}margin-inline-start:`)
    rep(/(^|[;{\s])margin-right:/g, (_, a) => `${a}margin-inline-end:`)
    rep(/(^|[;{\s])left:/g, (_, a) => `${a}inset-inline-start:`)
    rep(/(^|[;{\s])right:/g, (_, a) => `${a}inset-inline-end:`)
  } else {
    // в центрированном правиле правый отступ и right: тоже оставляем как есть
  }
  return [body, n]
}

let total = 0
for (const f of files) {
  const css = readFileSync(f, 'utf8')
  let n = 0
  // правила вида «селектор { тело }» (вложенные @media — тела внутри тоже правила)
  const out = css.replace(/([^{}]+)\{([^{}]*)\}/g, (all, sel, body) => {
    if (/^\s*@/.test(sel.split('\n').pop()) || arabicRule(sel, body)) return all
    const [b, k] = convertBody(body)
    n += k
    return `${sel}{${b}}`
  })
  total += n
  if (n) console.log(String(n).padStart(4), f.slice(root.length + 1))
  if (write && n) writeFileSync(f, out)
}
console.log('всего замен:', total)
