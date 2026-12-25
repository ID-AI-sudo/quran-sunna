// «Частые слова Корана»: данные public/data/morph/freq.json (собирает scripts/build-freq.py) и отметки «знаю» на этом устройстве.
import { DATA_BASE } from './data'
import type { FreqData, FreqWord } from '../types/morph'
import { currentLang } from '../i18n'

/** Значения слов на языке интерфейса (scripts/build-freq-lang.py): en (и узбекский), tr; в арабском — без перевода; иначе null — русские */
const loadFreqGloss = (): Promise<string[] | null> => {
  const l = currentLang()
  if (l === 'ar') return fetch(DATA_BASE + 'morph/freq.json').then((r) => r.json()).then((d: FreqData) => d.w.map(() => '')).catch(() => null)
  const pack = l === 'en' || l === 'uz' ? 'en' : l === 'tr' ? 'tr' : null
  return pack ? fetch(`${DATA_BASE}morph/freq-lang/${pack}.json`).then((r) => (r.ok ? (r.json() as Promise<string[]>) : null)).catch(() => null) : Promise.resolve(null)
}

let freq: Promise<FreqData | null> | null = null
/** Список частых слов по убыванию частоты (грузится один раз) */
export function loadFreq() {
  if (!freq) {
    freq = Promise.all([fetch(DATA_BASE + 'morph/freq.json').then((r) => (r.ok ? (r.json() as Promise<FreqData>) : null)).catch(() => null), loadFreqGloss()])
      .then(([d, g]) => (d && g ? { ...d, w: d.w.map((w, i) => [w[0], w[1], w[2], w[3], g[i] ?? '', w[5], w[6]] as FreqWord) } : d))
    freq.then((r) => { if (!r) freq = null })
  }
  return freq
}

const KEY = 'fw_known_v1'
/** Какие слова (леммы) отмечены как знакомые */
export function loadKnownWords(): Set<string> {
  try { return new Set<string>(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return new Set() }
}
export function saveKnownWords(s: Set<string>) {
  try { localStorage.setItem(KEY, JSON.stringify([...s])) } catch { /* нет хранилища — не страшно */ }
}
