// Материалы, на которые ещё ждём письменного разрешения, — только для тестовой версии:
// озвучка «Каиды Нурании» (data/tajweed/qaida) и схемы из книги «Уроки таджвида» (data/tajweed/book-img).
// Вызывается перед сборкой для магазинов (npm run sync, codemagic.yaml) и в выпуске для всех.
import { rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
const dist = resolve(import.meta.dirname, '..', 'dist')
for (const d of ['qaida', 'book-img']) rmSync(join(dist, 'data', 'tajweed', d), { recursive: true, force: true })
console.log('Убраны материалы только для теста: data/tajweed/qaida, data/tajweed/book-img')
