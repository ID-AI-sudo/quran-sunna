// Для приложений в магазинах: после сборки сайта подменяет в dist данные «Истории аята» и комментарии Кулиева
// на версию из store-data (там только книги, на которые есть право) и убирает языковые файлы (см. конец). Telegram-версия не затрагивается.
//   npm run store-data   — пересобрать store-data из исходников (нужна папка asbab-src, только на компьютере автора)
//   node scripts/apply-store-data.mjs — применить к dist (то же делает Codemagic)
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
// fs.cpSync на Windows падает на путях с кириллицей — копируем по файлам
function copyDir(from, to) {
  mkdirSync(to, { recursive: true })
  for (const e of readdirSync(from, { withFileTypes: true })) {
    if (e.isDirectory()) copyDir(join(from, e.name), join(to, e.name))
    else copyFileSync(join(from, e.name), join(to, e.name))
  }
}

for (const name of ['asbab', 'kuliev']) {
  const from = join(root, 'store-data', name)
  const to = join(root, 'dist', 'data', name)
  if (!existsSync(from)) { console.error(`Нет store-data/${name} — сначала npm run store-data`); process.exit(1) }
  rmSync(to, { recursive: true, force: true })
  copyDir(from, to)
  console.log(`dist/data/${name} ← store-data/${name}`)
}

// Материалы на других языках (переводы смыслов, тафсиры, хадисы, азкары, имена, пословный) внутрь приложения не кладём —
// так оно легче примерно на 90 МБ. Телефон скачивает их с сайта (src/lib/data.ts: dataUrl) — по мере открытия
// или сразу всем «языковым пакетом» после выбора языка в анкете.
const LANG_DIRS = ['translations', 'tafsirs', 'hadith-lang', 'surah-names', 'names-lang', 'wbw-lang', 'hifz-lang']
for (const name of LANG_DIRS) rmSync(join(root, 'dist', 'data', name), { recursive: true, force: true })
for (const f of readdirSync(join(root, 'dist', 'data'))) if (/^azkar-[a-z]{2}\.json$/.test(f)) rmSync(join(root, 'dist', 'data', f))
console.log(`dist/data: убраны языковые файлы (${LANG_DIRS.join(', ')}, azkar-xx.json) — загружаются с сайта`)
