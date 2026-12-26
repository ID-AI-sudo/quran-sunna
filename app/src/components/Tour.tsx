import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { haptic } from '../lib/telegram'
import { useStore } from '../store/settings'
import { useUi } from '../store/ui'
import { t as tx } from '../i18n'

/** Шаг экскурса: el — что подсветить (CSS-селектор; нет на экране — шаг пропускается),
 *  без el — пояснение по центру экрана (жест, общий смысл раздела) */
export interface TourStep { el?: string; title: string; text: string
  /** с какого обновления шаг: 0/нет — основной (его уже видели все прошедшие экскурс); 1, 2 … — новые шаги.
   *  Новичок видит все шаги, а тот, кто экскурс уже проходил, — только новые */
  v?: number }

// первый подходящий элемент на экране по горизонтали (соседние страницы листалки лежат за краем — их не берём);
// по вертикали он может быть ниже — тогда прокрутим к нему (если экскурсу можно прокручивать экран)
const visible = (sel: string, scroll: boolean) => {
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth && (scroll || (r.top >= 0 && r.bottom <= window.innerHeight))) return el
  }
  return null
}

/** Отметить экскурс показанным: основной (id) и все версии, что были в этом списке шагов */
function markSeen(id: string, steps: TourStep[], shown: TourStep[]) {
  const st = useStore.getState()
  const mark = [id, ...steps.filter((s) => s.v).map((s) => `${id}#${s.v}:${s.title}`)]
  // только ДОБАВЛЯЕМ показанное. Раньше список версий сначала вычищался целиком — и шаг, показанный в прошлый раз,
  // но сейчас пропущенный (его кнопки нет на экране), терял отметку: подсказки чередовались при каждом заходе
  const add = mark.filter((x) => x === id || shown.some((s) => x.endsWith(':' + s.title)))
  st.set({ tours: [...st.tours.filter((x) => !add.includes(x)), ...add] })
}

/**
 * Экскурс по разделу: при первом заходе по очереди подсвечивает кнопки и объясняет, что они делают.
 * Показывается один раз (id запоминается в настройках); «Показать подсказки снова» — в настройках приложения.
 * ready — экран загрузился (подсвечиваемые элементы уже на месте).
 * scroll — можно прокрутить экран к элементу; в читалке нельзя: собьётся место «Продолжить чтение».
 */
export function Tour({ id, steps, ready = true, scroll = true }: { id: string; steps: TourStep[]; ready?: boolean; scroll?: boolean }) {
  const tours = useStore((s) => s.tours)
  // что ещё не показано: у новичка — всё, у прошедшего экскурс — только шаги новых версий
  const pending = steps.filter((s) => (s.v ? !tours.includes(`${id}#${s.v}:${s.title}`) : !tours.includes(id)))
  const seen = pending.length === 0
  const [list, setList] = useState<TourStep[] | null>(null)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const news = useUi((s) => s.news)

  // начать чуть позже — пока экран дорисуется; шаги без своего элемента на экране отбрасываем
  useEffect(() => {
    if (seen || !ready || news) return
    // открыто другое окно (вопрос хатма, «Настроить время намаза?» …) — ждём, пока его закроют, чтобы не наложиться.
    // Если сам экскурс про кнопки внутри этого окна — не ждём
    const blocked = () => {
      const open = [...document.querySelectorAll('.sheet, .ra-back')]
      return open.length > 0 && !pending.some((s) => s.el && open.some((x) => x.querySelector(s.el!)))
    }
    const t = setInterval(() => {
      if (blocked()) return
      clearInterval(t)
      const l = pending.filter((s) => !s.el || visible(s.el, scroll))
      // отмечаем показанным СРАЗУ, а не по кнопке: закрыли приложение, ушли жестом «назад» или на другой экран посреди экскурса — второй раз он не покажется
      if (l.length) markSeen(id, steps, l)
      setList(l)
    }, 700)
    return () => clearInterval(t)
  }, [seen, ready, news]) // steps пересоздаются на каждой отрисовке — берём те, что были на момент старта

  const step = list?.[i]
  // подсвечиваемый элемент — прокрутить в видимую часть и измерить
  useLayoutEffect(() => {
    if (!step?.el) { setRect(null); return }
    const el = visible(step.el, scroll)
    if (!el) { setRect(null); return }
    if (scroll) { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight - 200) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior }) }
    const measure = () => setRect(el.getBoundingClientRect())
    measure()
    const t = setTimeout(measure, 120)
    window.addEventListener('resize', measure)
    return () => { clearTimeout(t); window.removeEventListener('resize', measure) }
  }, [step])

  if (news || !list || !step) return null // seen не смотрим: экскурс уже отмечен показанным, но должен доиграть до конца
  const finish = () => setList(null)
  const next = () => { haptic.tap(); if (i + 1 < list.length) setI(i + 1); else finish() }

  // карточка с пояснением — под элементом, а если внизу мало места — над ним
  const pad = 8
  const below = rect ? rect.bottom + 190 < window.innerHeight : true
  const cardStyle: React.CSSProperties = rect
    ? below ? { top: rect.bottom + pad + 10 } : { bottom: window.innerHeight - rect.top + pad + 10 }
    : { top: '50%', transform: 'translateY(-50%)' }

  return createPortal(
    <div className="tour" onClick={next}>
      {rect
        ? <div className="tour-hole" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className="tour-dim" />}
      <div className="tour-card" style={cardStyle} onClick={(e) => e.stopPropagation()}>
        <div className="tour-n">{tx('{n} из {list}', { n: i + 1, list: list.length })}</div>
        <b>{step.title}</b>
        <p>{step.text}</p>
        <div className="tour-btns">
          {i + 1 < list.length && <button className="skip" onClick={() => { haptic.tap(); finish() }}>{tx('Пропустить')}</button>}
          <button className="go" onClick={next}>{i + 1 < list.length ? tx('Далее') : tx('Понятно')}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
