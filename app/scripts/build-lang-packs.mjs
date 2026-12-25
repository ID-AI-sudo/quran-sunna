// Список файлов «языкового пакета» → public/data/lang-packs.json (его читает src/lib/offline.ts: downloadLangPack).
//   node scripts/build-lang-packs.mjs   — запускать после пересборки любых языковых данных
// В приложение из магазина языковые файлы не входят (scripts/apply-store-data.mjs) — этот список нужен, чтобы скачать
// их одним разом и показать размер. Сам список маленький и остаётся внутри приложения.
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const DATA = join(root, 'public', 'data')
const LANGS = ['en', 'ar', 'tr', 'kk', 'uz', 'tt', 'uk', 'ce']
// пословный: en, tr (в арабском интерфейсе его нет — как в src/lib/data.ts)
const WBW = { en: 'en', tr: 'tr' }

const walk = (dir, rel) => !existsSync(join(DATA, dir)) ? [] : readdirSync(join(DATA, dir)).flatMap((f) => {
  const p = `${dir}/${f}`
  return statSync(join(DATA, p)).isDirectory() ? walk(p) : [p]
})
const size = (files) => files.reduce((n, f) => n + statSync(join(DATA, f)).size, 0)

const sources = {}
for (const dir of ['translations', 'tafsirs']) for (const id of readdirSync(join(DATA, dir))) {
  const files = walk(`${dir}/${id}`)
  sources[id] = { dir, n: files.length, bytes: size(files) }
}
const langs = {}
for (const l of LANGS) {
  const files = [`surah-names/${l}.json`, `azkar-${l}.json`, `names-lang/${l}.json`].filter((f) => existsSync(join(DATA, f)))
  files.push(...walk(`hadith-lang/${l}`))
  if (WBW[l]) files.push(...walk(`wbw-lang/${WBW[l]}`))
  // тексты подборок для заучивания (озвучка — по мере прослушивания)
  files.push(...walk(`hifz-lang/${l}`).filter((f) => !f.includes('/audio/')))
  langs[l] = { files, bytes: size(files) }
}
writeFileSync(join(DATA, 'lang-packs.json'), JSON.stringify({ sources, langs }))
console.log(Object.entries(langs).map(([l, v]) => `${l}: ${v.files.length} файлов, ${(v.bytes / 1e6).toFixed(1)} МБ`).join('\n'))
