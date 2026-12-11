// Слова из мусхафа для уроков чтения: текст слова и его озвучка (пословное чтение Quran.com)
import { DATA_BASE, loadSurah } from './data'
import { parseRef } from './tajweedCourse'
import { usePlayer } from '../store/player'

const pad = (n: number) => String(n).padStart(3, '0')

/** Озвучка отдельного слова: «сура:аят:слово» (слово с 1); или свой файл из data/ (путь с .mp3 — слоги и названия букв) */
export const wordAudioUrl = (ref: string) => {
  if (ref.endsWith('.mp3')) return DATA_BASE + ref
  const { s, a, w } = parseRef(ref)
  return `https://audio.qurancdn.com/wbw/${pad(s)}_${pad(a)}_${pad(w)}.mp3`
}

/** Текст слов по ссылкам (нет аята или слова — пустая строка) */
export async function wordsText(refs: string[]): Promise<string[]> {
  return Promise.all(refs.map(async (ref) => {
    const { s, a, w } = parseRef(ref)
    const list = await loadSurah(s).catch(() => null)
    return list?.[a - 1]?.w[w - 1] ?? ''
  }))
}

let audio: HTMLAudioElement | null = null
let ended: (() => void) | null = null
/** Сыграть слово; повторное нажатие на играющее — стоп. onEnd — когда закончилось, остановлено или его сменил другой звук */
export function playWord(ref: string, onEnd: () => void) {
  usePlayer.getState().stop()
  stopWord()
  const a = new Audio(wordAudioUrl(ref))
  audio = a
  ended = onEnd
  const done = () => { if (audio === a) { audio = null; ended = null } onEnd() }
  a.onended = done
  a.onerror = done
  a.play().catch(done)
}
export function stopWord() {
  const f = ended
  if (audio) { audio.onended = null; audio.onerror = null; audio.pause() }
  audio = null; ended = null
  f?.()
}
