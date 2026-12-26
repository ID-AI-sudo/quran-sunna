// Материалы, на которые ещё ждём письменного разрешения, — только для тестовой версии:
// озвучка «Каиды Нурании» (data/tajweed/qaida), схемы из книги «Уроки таджвида» (data/tajweed/book-img),
// чтение матнов Ясира Салямы (data/tajweed/matn-audio, права Shour/IslamHouse).
// Вызывается перед сборкой для магазинов (npm run sync, codemagic.yaml) и в выпуске для всех.
import { rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
const dist = resolve(import.meta.dirname, '..', 'dist')
for (const d of ['qaida', 'book-img', 'matn-audio']) rmSync(join(dist, 'data', 'tajweed', d), { recursive: true, force: true })
rmSync(join(dist, 'data', 'prayer-walls'), { recursive: true, force: true }) // фото-обои намаза
console.log('Убраны материалы только для теста: data/tajweed/qaida, book-img, matn-audio')
