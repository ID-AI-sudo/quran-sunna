import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { haptic } from '../../../lib/telegram'

/** Листание источников вбок (переводы, тафсиры): тянется за пальцем, подпись сверху с точками.
 *  Если источник один — просто показывает его. Свайп внутри пейджера не листает аяты (окно аята это проверяет по .src-pager[data-multi]). */
export function SourcePager({ count, index, onIndex, label, children, className }: {
  count: number; index: number; onIndex: (i: number) => void
  label: ReactNode; children: ReactNode; className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const [slide, setSlide] = useState<'' | 'l' | 'r'>('')
  const st = useRef({ index, count, onIndex })
  st.current = { index, count, onIndex }

  // Свайп распознаётся по итогу жеста: страница НЕ ездит за пальцем (раньше её можно было «крутить» наискосок,
  // и при сбое она оставалась сдвинутой — половина текста обрезана). Листание — только чистой анимацией.
  useEffect(() => {
    const el = ref.current
    if (!el || count < 2) return
    let x = 0, y = 0, t0 = 0, ok = false, last = 0
    const start = (e: TouchEvent) => {
      ok = e.touches.length === 1
      x = e.touches[0].clientX; y = e.touches[0].clientY; t0 = Date.now()
    }
    const move = (e: TouchEvent) => { if (e.touches.length > 1) ok = false }
    const end = (e: TouchEvent) => {
      if (!ok) return
      ok = false
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y
      // только уверенный горизонтальный свайп: вбок ≥ 50 px, вбок вдвое больше, чем вниз, не дольше 0,8 с
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - t0 > 800) return
      if (Date.now() - last < 300) return // не чаще одного листания за анимацию
      const { index: i, count: n, onIndex: go } = st.current
      const to = dx < 0 ? i + 1 : i - 1
      if (to < 0 || to >= n) return
      last = Date.now()
      haptic.tick()
      setSlide(to > i ? 'l' : 'r'); go(to)
      setTimeout(() => setSlide(''), 300)
    }
    const cancel = () => { ok = false }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: true })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', cancel)
    return () => {
      el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', cancel)
    }
  }, [count])

  // Плавная смена высоты: коробка тянется от старой высоты к новой, а не прыгает (короткий ↔ длинный текст)
  const boxRef = useRef<HTMLDivElement>(null)
  const lastH = useRef(0)
  useLayoutEffect(() => {
    const box = boxRef.current, p = pageRef.current
    if (!box || !p) return
    let timer = 0
    const lock = (h: number) => { box.style.transition = 'none'; box.style.height = h + 'px' }
    const fit = () => {
      // пока новый текст грузится — держим прежнюю высоту, чтобы не схлопывалось до «Загрузка…»
      if (p.querySelector('.loading')) { if (lastH.current) lock(lastH.current); return }
      const h = p.offsetHeight, old = lastH.current
      lastH.current = h
      if (!old || Math.abs(h - old) < 2) { if (!box.style.transition || box.style.transition === 'none') box.style.height = ''; return }
      lock(box.style.height ? box.getBoundingClientRect().height : old) // от текущей видимой высоты (если анимация ещё идёт)
      void box.offsetHeight
      box.style.transition = 'height .34s cubic-bezier(.25,.8,.3,1)'
      box.style.height = h + 'px'
      clearTimeout(timer)
      timer = window.setTimeout(() => { box.style.transition = ''; box.style.height = '' }, 380)
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(p)
    return () => { ro.disconnect(); clearTimeout(timer) }
  }, [index])

  const pick = (i: number) => { if (i === index) return; haptic.tick(); setSlide(i > index ? 'l' : 'r'); onIndex(i); setTimeout(() => setSlide(''), 300) }
  return (
    <div className={'src-pager' + (className ? ' ' + className : '')} ref={ref} data-multi={count > 1 ? '' : undefined}>
      <div className="as-label src-head">
        <span className="src-name">{label}</span>
        {count > 1 && (
          <span className="src-dots">
            {Array.from({ length: count }, (_, i) => <button key={i} className={i === index ? 'on' : ''} onClick={() => pick(i)} aria-label={String(i + 1)} />)}
          </span>
        )}
      </div>
      <div className="src-box" ref={boxRef}>
        <div key={index} ref={pageRef} className={'src-page' + (slide ? ' slide-' + slide : '')}>{children}</div>
      </div>
    </div>
  )
}
