import { useEffect, useRef, type RefObject } from 'react'

/** Свайп вбок по уроку: вправо — предыдущая карточка, влево — следующая.
 *  Не мешает таблицам и другим блокам, которые сами листаются вбок. */
export function useCardSwipe(box: RefObject<HTMLElement | null>, onSwipe: (dir: 1 | -1) => void, ready = true) {
  const cb = useRef(onSwipe)
  cb.current = onSwipe
  useEffect(() => {
    const el = box.current
    if (!el) return
    let x = 0, y = 0, lock: null | 'h' | 'v' | 'skip' = null, dx = 0
    // палец на блоке, который листается вбок сам (таблица), — свайп не перехватываем
    const scrollsX = (t: EventTarget | null) => {
      for (let n = t as HTMLElement | null; n && n !== el; n = n.parentElement) {
        if (n.scrollWidth > n.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true
      }
      return false
    }
    const start = (e: TouchEvent) => { x = e.touches[0].clientX; y = e.touches[0].clientY; dx = 0; lock = scrollsX(e.target) ? 'skip' : null }
    const move = (e: TouchEvent) => {
      if (lock === 'skip' || lock === 'v') return
      const mx = e.touches[0].clientX - x, my = e.touches[0].clientY - y
      if (!lock && (Math.abs(mx) > 12 || Math.abs(my) > 12)) lock = Math.abs(mx) > Math.abs(my) * 1.5 ? 'h' : 'v'
      if (lock === 'h') dx = mx
    }
    const end = () => {
      if (lock === 'h' && Math.abs(dx) > 70) cb.current(dx > 0 ? -1 : 1)
      lock = null
    }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: true })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    return () => {
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end)
    }
  }, [box, ready])
}
