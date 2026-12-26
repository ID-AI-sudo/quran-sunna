import { useEffect, useState } from 'react'
import { guessPlace, prayerNow, usePrayer, type Now } from '../../lib/prayer'

let guessing = false
/** Текущий и следующий намаз; обновляется раз в секунду (или раз в 20 с для виджета). Город не выбран — угадываем по часовому поясу */
export function usePrayerNow(tick = 1000): { now: Now | null; t: number } {
  const s = usePrayer()
  const [t, setT] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setT(Date.now()), tick)
    return () => clearInterval(id)
  }, [tick])
  useEffect(() => {
    if (s.place || guessing) return
    guessing = true
    void guessPlace().then((p) => { if (p && !usePrayer.getState().place) usePrayer.getState().set({ place: p }) }).finally(() => { guessing = false })
  }, [s.place])
  return { now: prayerNow(s, new Date(t)), t }
}
