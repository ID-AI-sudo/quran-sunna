// Заучивание азкаров: «Азкары: главное» — утренние и вечерние, после намаза, перед сном, при пробуждении и повседневные мольбы.
// Тексты берутся из раздела «Азкары» (lib/azkar.ts) и превращаются в карточки заучивания, как хадисы.
import { chapterTitle, loadAzkar, timesLabel } from './azkar'
import type { HifzItem } from '../types/hifz'

/** Какие азкары входят в набор (номера из azkar.json; без вступления, пометок «читать суры» и самого длинного отрывка): сначала утро/вечер, потом после намаза, сон, пробуждение, мольбы дня */
export const AZKAR_SET_IDS = [75, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 100, 117, 66, 67, 68, 69, 71, 72, 73, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 131, 1, 2, 3, 74, 16, 17, 18, 198, 199, 200, 201, 20, 21, 10, 11, 5, 12, 13, 14, 15]
export const AZKAR_SET_SIZE = AZKAR_SET_IDS.length

/** Карточки заучивания из азкаров */
export async function loadAzkarItems(prefix: string): Promise<HifzItem[]> {
  const d = await loadAzkar()
  const ch = new Map(d.chapters.map((c) => [c.id, c]))
  return AZKAR_SET_IDS.flatMap((id) => {
    const it = d.items[String(id)]
    if (!it) return []
    const c = ch.get(it.ch)
    const name = c ? chapterTitle(c) : ''
    const pos = c ? c.items.indexOf(id) + 1 : 0
    const q = c && c.items.length > 1 ? `${name} (${pos})` : name
    const arOnly = !it.ru // в арабском интерфейсе перевода нет: заучивается сам арабский текст
    const words = (arOnly ? it.ar : it.ru).split(/\s+/).filter(Boolean)
    const hint = words.slice(0, 4).join(' ').replace(/[«»“”„]/g, '').replace(/[,.;:]$/, '') + '…'
    return [{
      key: prefix + id, id, t: name, q, by: '', src: it.rep > 1 ? `${name} · ${timesLabel(it.rep)}` : name,
      intro: '', ru: arOnly ? [it.ar] : [it.ru], ar: arOnly ? [] : [it.ar], start: [0, 0] as [number, number], hint, audio: it.audio,
    }]
  })
}
