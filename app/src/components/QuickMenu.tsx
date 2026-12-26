import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { excludeRightEdge, haptic, isNative, openCommunity } from '../lib/telegram'
import { useStore } from '../store/settings'
import { WORD_PARSE } from '../store/wordSheet'
import { ACADEMY, PRAYER, TAJWEED } from '../lib/features'
import { Icon } from './Icon'
import { t as tx, isRtl } from '../i18n'

// Боковая панель разделов: у правого края — тонкий язычок. Нажать или потянуть влево — выезжает панель с разделами.
// Шестерёнка в панели — выбор, какие пункты показывать. Новые разделы добавлять в ITEMS.

interface Item { to: string; icon: string; label: string; color: string; show?: boolean; /** по умолчанию не показывается — человек включает сам */ extra?: boolean }

const ITEMS: Item[] = [
  { to: '/prayer', icon: 'kaaba', label: tx('Время намаза'), color: '#2B8A6E', show: PRAYER },
  { to: '/academy', icon: 'brain', label: tx('Академия'), color: '#D9A441', show: ACADEMY },
  { to: '/meaning', icon: 'book', label: tx('Смысл Корана'), color: '#C9A24B', show: WORD_PARSE },
  { to: '/words', icon: 'words', label: tx('Слова Корана'), color: '#2F7FD8', show: WORD_PARSE },
  { to: '/hifz', icon: 'brain', label: tx('Заучивание'), color: '#13704B' },
  { to: '/tajweed', icon: 'sound', label: tx('Таджвид'), color: '#2E8B7A', show: TAJWEED, extra: ACADEMY },
  { to: '/names', icon: 'star', label: tx('Имена Аллаха'), color: '#C9A24B' },
  { to: '/plan', icon: 'compass', label: tx('Личный план'), color: '#D9A441' },
  { to: '/profile', icon: 'users', label: tx('Профиль'), color: '#9B59D0' },
  { to: '/settings', icon: 'gear', label: tx('Настройки'), color: '#6B7280' },
]

/** Все остальные известные разделы (там язычка нет). Любой другой адрес роутер показывает как главную — значит, язычок нужен */
const INNER = /^\/(academy|read|stories|glossary|sajda|settings|reminders|words|meaning|downloads|profile|plan|notifications|hifz|prayer|names\/|tajweed\/|azkar\/|hadith\/)/
/** Внутри «Хадисов» и «Азкаров» — экраны выбора (сборник, книги, главы, темы, группа азкаров): язычок есть.
 *  На самих карточках хадисов (адрес с ?i=), в «Энциклопедии» и на карточках азкаров — нет */
const LISTS = /^\/(hadith\/c\/[^/]+(\/g\/[^/]+)?|hadith\/c\/[^/]+\/\d+|hadith\/t\/[^/]+|azkar\/cat\/[^/]+)\/?$/
const hasTab = (path: string, search: string) => !INNER.test(path) || (LISTS.test(path) && !new URLSearchParams(search).has('i'))

export function QuickMenu() {
  const loc = useLocation()
  const nav = useNavigate()
  const hidden = useStore((s) => s.quickHidden)
  const extra = useStore((s) => s.quickExtra)
  const set = useStore((s) => s.set)
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const sx = useRef<number | null>(null)
  const sy = useRef(0)
  const drag = useRef(false)
  const pid = useRef<number | null>(null)
  const p0 = useRef({ x: 0, y: 0 })
  const ly = useRef<number | null>(null) // положение язычка во время перетаскивания
  const tabY = useStore((s) => s.quickTabY)
  const [liveY, setLiveY] = useState<number | null>(null) // пока тянем
  useEffect(() => { setOpen(false); setEdit(false) }, [loc.pathname])
  // пока экран прокручивают — язычок прячется (не мешает шкале джузов и тексту), остановилась прокрутка — плавно возвращается.
  // scroll не всплывает, поэтому слушаем в фазе перехвата: ловим прокрутку любого контейнера на странице
  const [moving, setMoving] = useState(false)
  // прячемся только от прокрутки пальцем/колесом: экраны при открытии сами восстанавливают прокрутку,
  // и раньше язычок от этого мигал (появлялся, исчезал и появлялся снова)
  // нажатие на кнопку нижней панели тоже «касание»: после него экран восстанавливает прокрутку, и язычок уезжал и возвращался.
  // Поэтому при смене экрана касание сбрасываем
  const touchedAt = useRef(0)
  // момент смены экрана запоминаем прямо при отрисовке (эффект мог бы опоздать к прокрутке, которую экран выполняет сам)
  const pathRef = useRef(loc.pathname)
  const routeAt = useRef(0)
  if (pathRef.current !== loc.pathname) { pathRef.current = loc.pathname; routeAt.current = Date.now(); touchedAt.current = 0 }
  useEffect(() => { setMoving(false) }, [loc.pathname])
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const input = () => { touchedAt.current = Date.now() }
    const on = () => {
      if (touchedAt.current <= routeAt.current || Date.now() - touchedAt.current > 1500) return
      setMoving(true); clearTimeout(t); t = setTimeout(() => setMoving(false), 1200) // шкала джузов гаснет через 1,1 с после остановки — язычок возвращается чуть позже неё
    }
    const opt = { capture: true, passive: true }
    addEventListener('scroll', on, opt)
    for (const ev of ['touchstart', 'touchmove', 'wheel', 'pointerdown', 'keydown']) addEventListener(ev, input, opt)
    return () => {
      removeEventListener('scroll', on, { capture: true })
      for (const ev of ['touchstart', 'touchmove', 'wheel', 'pointerdown', 'keydown']) removeEventListener(ev, input, { capture: true })
      clearTimeout(t)
    }
  }, [])
  // язычок виден (на экране без него — INNER — исключение снимаем) и панель закрыта: освобождаем полосу у края от системного жеста «назад»
  const shown = hasTab(loc.pathname, loc.search)
  useEffect(() => {
    if (!shown) { excludeRightEdge(0, 0); return }
    const apply = () => excludeRightEdge(Math.max(0, innerHeight * ((liveY ?? tabY) / 100) - 90), 180)
    apply()
    addEventListener('resize', apply)
    return () => { removeEventListener('resize', apply); excludeRightEdge(0, 0) }
  }, [shown, tabY, liveY])

  // Панель стоит центром напротив язычка, но целиком помещается на экране: язычок опущен в самый низ (или в режиме
  // «Что показывать» панель выше) — сдвигаем её вверх, иначе низ (или шестерёнка сверху) уходил за край
  const panel = useRef<HTMLElement>(null)
  const [ptop, setPtop] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = panel.current
    if (!el) return
    const fit = () => {
      // отступы сверху/снизу (вырез, полоска жестов) — меряем пробником: в CSS они заданы через env() и var()
      const pr = document.createElement('div')
      pr.style.cssText = 'position:fixed;visibility:hidden;top:0;height:var(--content-top);width:0;padding-bottom:var(--safe-bottom)'
      document.body.appendChild(pr)
      const pcs = getComputedStyle(pr)
      const st = parseFloat(pcs.height) || 0, sb = parseFloat(pcs.paddingBottom) || 0
      pr.remove()
      const h = el.offsetHeight, vh = innerHeight, m = 12
      const want = vh * Math.min(70, Math.max(30, tabY)) / 100
      setPtop(Math.max(st + m + h / 2, Math.min(vh - sb - m - h / 2, want)))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    addEventListener('resize', fit)
    return () => { ro.disconnect(); removeEventListener('resize', fit) }
  }, [tabY, open, edit, shown])

  // Telegram при запуске дописывает в адрес свои параметры (#tgWebAppData=…): роутер видит это как «неизвестный путь» и показывает главную, а язычок раньше пропадал
  if (!shown) return null
  const avail = ITEMS.filter((i) => i.show !== false)
  const isOn = (i: Item) => i.to === '/settings' || (i.extra ? extra.includes(i.to) : !hidden.includes(i.to))
  const items = avail.filter(isOn)
  const close = () => { setOpen(false); setEdit(false) }
  const go = (to: string) => { haptic.tap(); close(); nav(to) }
  const flip = (list: string[], to: string) => (list.includes(to) ? list.filter((x) => x !== to) : [...list, to])
  const toggle = (i: Item) => set(i.extra ? { quickExtra: flip(extra, i.to) } : { quickHidden: flip(hidden, i.to) })

  // жест: на язычке — потянуть влево открывает; на панели — вправо закрывает
  const down = (e: React.TouchEvent) => { sx.current = e.touches[0].clientX; sy.current = e.touches[0].clientY; drag.current = false }
  // язычок: палец или мышь. Тап/потянуть влево — открыть, потянуть вверх-вниз — передвинуть
  const pdown = (e: React.PointerEvent<HTMLButtonElement>) => { pid.current = e.pointerId; p0.current = { x: e.clientX, y: e.clientY }; drag.current = false; e.currentTarget.setPointerCapture(e.pointerId) }
  const pmove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pid.current !== e.pointerId) return
    const dy = e.clientY - p0.current.y, dx = e.clientX - p0.current.x
    // порог 12px: на Android палец при обычном тапе «дрожит» на 6–10px, и тап принимался за перетаскивание — меню не открывалось
    if (!drag.current && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) drag.current = true
    if (drag.current) { ly.current = Math.min(86, Math.max(10, (e.clientY / innerHeight) * 100)); setLiveY(ly.current) }
  }
  const pup = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (pid.current !== e.pointerId) return
    pid.current = null
    if (drag.current) { drag.current = false; if (ly.current != null) set({ quickTabY: Math.round(ly.current) }); ly.current = null; setLiveY(null); return }
    haptic.tap(); setOpen(true)
  }
  const up = (e: React.TouchEvent, dir: 'open' | 'close') => {
    if (sx.current == null) return
    // справа налево меню у левого края — жесты зеркальные
    const dx = (e.changedTouches[0].clientX - sx.current) * (isRtl() ? -1 : 1)
    sx.current = null
    if (dir === 'open' && dx < -20) { haptic.tap(); setOpen(true) }
    if (dir === 'close' && dx > 50) close()
  }

  return (
    <>
      {!open && <button className={'qm-tab' + (isNative ? ' native' : '') + (moving ? ' away' : '')} style={{ top: `${liveY ?? tabY}%` }} onPointerDown={pdown} onPointerMove={pmove} onPointerUp={pup} onPointerCancel={() => { pid.current = null; setLiveY(null) }} onClick={(e) => { if (e.detail === 0) setOpen(true) }} aria-label={tx('Меню разделов')}><Icon id="back" /></button>}
      {open && <div className="qm-dim" onClick={close} />}
      <aside ref={panel} className={'qm-panel' + (open ? ' open' : '') + (edit ? ' edit' : '')} style={{ top: ptop != null ? ptop + 'px' : `${Math.min(70, Math.max(30, tabY))}%` }} onTouchStart={down} onTouchEnd={(e) => up(e, 'close')} aria-hidden={!open}>
        <div className="qm-head">
          {edit && <b>{tx('Что показывать')}</b>}
          <button onClick={() => { haptic.tap(); setEdit((v) => !v) }} aria-label={tx('Настроить пункты')}><Icon id={edit ? 'check' : 'gear'} /></button>
        </div>
        {edit ? avail.filter((i) => i.to !== '/settings').map((it) => (
          <button key={it.to} className="qm-row" onClick={() => toggle(it)}>
            <span className="qm-ic" style={{ background: it.color }}><Icon id={it.icon} /></span>
            <span className="qm-t">{it.label}</span>
            <span className={'switch' + (isOn(it) ? ' on' : '')} />
          </button>
        )) : [
          // всегда первой и заметной: через неё люди сообщают об ошибках (в списке «Что показывать» её нет)
          <button key="report" className="qm-row qm-report" onClick={() => { haptic.tap(); close(); openCommunity() }} tabIndex={open ? 0 : -1}>
            <span className="qm-ic"><Icon id="alert" /></span>
            <span className="qm-t">{tx('Сообщить об ошибке')}</span>
          </button>,
          ...items.map((it) => (
          <button key={it.to} className="qm-row" onClick={() => go(it.to)} tabIndex={open ? 0 : -1}>
            <span className="qm-ic" style={{ background: it.color }}><Icon id={it.icon} /></span>
            <span className="qm-t">{it.label}</span>
          </button>
          )),
        ]}
      </aside>
    </>
  )
}
