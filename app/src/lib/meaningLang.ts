// «Смысл Корана» на других языках: названия тем и понятий, категории и описания понятий (public/data/meaning-lang/<en|ar>.json, scripts/build-meaning-lang.py).
// Английский — и для турецкого с узбекским (русского они не читают); арабский — арабские названия понятий и тем (где в источнике нет арабского — английское);
// остальные языки (русский и кириллические) — русский текст как есть.
import { DATA_BASE } from './data'
import { currentLang } from '../i18n'

export interface MeaningPack { t: Record<string, string>; c: Record<string, { n: string; d?: string }>; cat: Record<string, string> }

const packName = () => { const l = currentLang(); return l === 'en' || l === 'tr' || l === 'uz' ? 'en' : l === 'ar' ? 'ar' : null }

let pack: Promise<MeaningPack | null> | null = null
/** Словарь для языка интерфейса; null — оставляем русский */
export function loadMeaningPack(): Promise<MeaningPack | null> {
  const name = packName()
  if (!name) return Promise.resolve(null)
  if (!pack) pack = fetch(`${DATA_BASE}meaning-lang/${name}.json`).then((r) => (r.ok ? (r.json() as Promise<MeaningPack>) : null)).catch(() => null)
  return pack
}
