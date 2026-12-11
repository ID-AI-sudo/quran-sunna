import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { haptic } from '../../../lib/telegram'
import { DOT_TOL, Tracer, WRITE_FONT, dist, samplePath, type Pt, type WForm } from '../../../lib/tajweedTrace'
import { t } from '../../../i18n'

export type WMode = 'watch' | 'trace' | 'free'

const STROKE_SEC = 1.1
const DOT_SEC = 0.4
const GAP = 0.2

/** Калам: срез пера идёт сверху-слева вниз-вправо (≈45°). Поэтому, как в насхе, линии вниз-влево (дуга ро) — самые
 *  толстые, черта алифа и соединительная — средние, а движение вдоль среза даёт тонкую «волосную» линию.
 *  Контур линии — точки пути, сдвинутые на половину среза в обе стороны. */
const NIB = { x: Math.cos(Math.PI / 4) * 4.2, y: Math.sin(Math.PI / 4) * 4.2 }
const nibPath = (raw: Pt[]) => {
  if (raw.length < 2) return ''
  // сглаживаем дрожание пальца
  const pts: Pt[] = [raw[0]]
  for (let i = 1; i < raw.length; i++) { const p = pts[i - 1]; pts.push({ x: p.x + (raw[i].x - p.x) * 0.55, y: p.y + (raw[i].y - p.y) * 0.55 }) }
  pts.push(raw[raw.length - 1])
  const f = (v: number) => v.toFixed(1)
  // поворот направления может «перекрутить» контур — рисуем отрезками, каждый — четырёхугольник среза
  let d = ''
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1]
    const q = [{ x: a.x - NIB.x, y: a.y - NIB.y }, { x: a.x + NIB.x, y: a.y + NIB.y }, { x: b.x + NIB.x, y: b.y + NIB.y }, { x: b.x - NIB.x, y: b.y - NIB.y }]
    // все кусочки — в одну сторону обхода: иначе там, где линия идёт назад по себе (головка ро), наложения «вычитаются» и линия будто стирается
    const area = q.reduce((s2, p, k) => { const n = q[(k + 1) % 4]; return s2 + p.x * n.y - n.x * p.y }, 0)
    if (area < 0) q.reverse()
    d += 'M' + q.map((p) => `${f(p.x)} ${f(p.y)}`).join('L') + 'Z'
  }
  return d
}
/** волосная линия по середине — чтобы движение вдоль среза не пропадало */
const hair = (raw: Pt[]) => (raw.length < 2 ? '' : raw.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '))

/** Поле для письма. Буква — настоящая, шрифтом; «чернила» проявляются маской вдоль средней линии штриха:
 *  в «Смотрите» — сами, по порядку; в «Обведите» — следом за пальцем; в «Сами» человек пишет каламом на пустой строке.
 *  onNext — коснулись поля, когда можно идти дальше (после «Смотрите» или после верной обводки); onDone — форма обведена верно. */
export function WriteBoard({ form, mode, again, onNext, onDone }: { form: WForm; mode: WMode; again: number; onNext: () => void; onDone: () => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const id = 'w' + useId().replace(/\W/g, '')
  const [ready, setReady] = useState(false)
  const [done, setDone] = useState(0) // сколько штрихов уже обведено
  const [prog, setProg] = useState(0) // доля текущего штриха, пройденная пальцем
  const [trail, setTrail] = useState<Pt[]>([])
  const [mine, setMine] = useState<Pt[][]>([])
  const [fails, setFails] = useState(0)
  const [hint, setHint] = useState(false)
  const [showRef, setShowRef] = useState(false)
  const tracer = useRef<Tracer | null>(null)
  const down = useRef(false)
  const samples = useRef<Pt[][]>([])
  const timer = useRef<number | undefined>(undefined)
  const strokes = form.s

  useEffect(() => { let on = true; void document.fonts.load(`100px ${WRITE_FONT}`, form.t).then(() => on && setReady(true)); return () => { on = false } }, [form])
  // новая форма, режим или «ещё раз» — всё с начала
  useEffect(() => { setDone(0); setProg(0); setTrail([]); setMine([]); setFails(0); setHint(false); setShowRef(false); tracer.current = null; down.current = false }, [form, mode, again])
  useLayoutEffect(() => { samples.current = strokes.map((s) => (s.d ? samplePath(s.d) : [])) }, [strokes])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const delays: number[] = []
  strokes.reduce((a, s) => { delays.push(a); return a + (s.dot ? DOT_SEC : STROKE_SEC) + GAP }, 0)
  const startOf = (i: number): Pt => {
    const s = strokes[i]
    if (s.dot) return { x: s.dot[0], y: s.dot[1] }
    const m = s.d!.match(/^M\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/)!
    return { x: Number(m[1]), y: Number(m[2]) }
  }

  const point = (e: React.PointerEvent): Pt => {
    const el = svg.current!
    const p = el.createSVGPoint()
    p.x = e.clientX; p.y = e.clientY
    const q = p.matrixTransform(el.getScreenCTM()!.inverse())
    return { x: q.x, y: q.y }
  }
  const fail = () => {
    haptic.tap()
    setTrail([]); setProg(0)
    setFails((n) => n + 1)
    setHint(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setHint(false), 1400)
  }
  const strokeDone = (i: number) => {
    haptic.success()
    setTrail([]); setProg(0); setFails(0)
    setDone(i + 1)
    if (i + 1 >= strokes.length) onDone()
  }

  const onDown = (e: React.PointerEvent) => {
    e.preventDefault()
    if (mode === 'watch') { onNext(); return }
    try { svg.current?.setPointerCapture(e.pointerId) } catch { /* без захвата тоже работает */ }
    const p = point(e)
    down.current = true
    if (mode === 'free') { setMine((m) => [...m, [p]]); return }
    if (done >= strokes.length) { down.current = false; onNext(); return }
    const s = strokes[done]
    if (s.dot) {
      down.current = false
      if (dist(p, { x: s.dot[0], y: s.dot[1] }) <= DOT_TOL + (s.r ?? 5)) strokeDone(done); else fail()
      return
    }
    const tr = new Tracer(samples.current[done])
    if (tr.start(p)) { tracer.current = tr; setTrail([p]) } else { tracer.current = null; down.current = false; fail() }
  }
  const onMove = (e: React.PointerEvent) => {
    if (!down.current) return
    const p = point(e)
    if (mode === 'free') { setMine((m) => [...m.slice(0, -1), [...m[m.length - 1], p]]); return }
    const tr = tracer.current
    if (!tr) return
    tr.move(p)
    setProg(tr.idx / (tr.pts.length - 1))
    setTrail((a) => [...a, p])
  }
  const onUp = () => {
    if (!down.current) return
    down.current = false
    if (mode !== 'trace' || !tracer.current) return
    const ok = tracer.current.ok
    tracer.current = null
    if (ok) strokeDone(done); else fail()
  }

  const line = (pts: Pt[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const cx = form.box[0] + form.box[2] / 2
  // рамка: строка на одном уровне для всех форм; широкие и низкие буквы (ص, ع, ج) — рамка больше
  const [, by, bw, bh] = form.box
  const top = Math.min(-78, by - 8), bottom = Math.max(34, by + bh + 8), width = Math.max(100, bw + 18)
  const view = `${(cx - width / 2).toFixed(1)} ${top.toFixed(1)} ${width.toFixed(1)} ${(bottom - top).toFixed(1)}`
  const cur = mode === 'trace' && done < strokes.length ? done : -1
  const glyph = (cls: string, mask?: string) => <text x="0" y="0" className={cls} style={{ fontFamily: WRITE_FONT }} mask={mask}>{form.t}</text>

  return (
    <div className="w-wrap">
      <svg key={`${again}-${mode}`} ref={svg} className={'w-board ' + mode} viewBox={view} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} role="img" aria-label={t('Пропись')}>
        <defs>
          <marker id={id + 'a'} viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" className="w-arrow" /></marker>
          {/* «чернила»: что уже написано */}
          <mask id={id + 'm'} maskUnits="userSpaceOnUse" x="-200" y="-200" width="400" height="400">
            {strokes.map((s, i) => {
              if (s.dot) {
                const show = mode === 'watch' || (mode === 'trace' && i < done)
                return show ? <circle key={i} cx={s.dot[0]} cy={s.dot[1]} r={(s.r ?? 5) * 1.3} fill="#fff" className={mode === 'watch' ? 'w-dot-in' : ''} style={mode === 'watch' ? { animationDelay: `${delays[i]}s` } : undefined} /> : null
              }
              const common = { d: s.d, fill: 'none', stroke: '#fff', strokeWidth: s.w ?? 12, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1 }
              if (mode === 'watch') return <path key={i} {...common} className="w-draw" style={{ animationDelay: `${delays[i]}s`, animationDuration: `${STROKE_SEC}s` }} />
              if (mode !== 'trace' || i > done) return null
              return <path key={i} {...common} strokeDasharray={i < done ? undefined : `${Math.max(prog, 0.0001)} 1`} />
            })}
          </mask>
        </defs>
        <line className="w-base" x1={cx - width} x2={cx + width} y1="0" y2="0" />
        {ready && (mode !== 'free' || showRef) && glyph('w-ghost' + (mode === 'free' ? ' ref' : ''))}
        {ready && mode !== 'free' && glyph('w-ink', `url(#${id}m)`)}
        {/* куда вести: тонкая линия со стрелкой у текущего штриха */}
        {mode === 'trace' && cur >= 0 && strokes[cur].d && <path d={strokes[cur].d} className="w-path" markerEnd={`url(#${id}a)`} />}
        {mode === 'trace' && trail.length > 1 && <polyline className="w-trail" points={line(trail)} />}
        {mine.map((m, i) => (m.length > 1 ? <g key={i} className="w-mine"><path d={nibPath(m)} /><polyline points={hair(m)} /></g> : null))}
        {mode !== 'free' && strokes.map((s, i) => {
          if (mode === 'trace' && i < done) return null
          const p = startOf(i)
          const nx = s.dot ? p.x + (s.r ?? 5) + 6 : p.x
          const ny = s.dot ? p.y - (s.r ?? 5) - 2 : p.y
          return (
            <g key={'n' + i} className={'w-num' + (mode === 'watch' ? ' in' : '') + (i === cur ? ' cur' : '') + (i === cur && hint ? ' pulse' : '') + (mode === 'trace' && i !== cur ? ' later' : '')} style={mode === 'watch' ? { animationDelay: `${delays[i]}s` } : undefined}>
              <circle cx={nx} cy={ny} r="5.6" /><text x={nx} y={ny + 2.3} textAnchor="middle">{i + 1}</text>
            </g>
          )
        })}
      </svg>
      {mode === 'free' && (
        <div className="w-tools">
          <button onClick={() => { haptic.tick(); setMine([]) }}>{t('Стереть')}</button>
          <button className={showRef ? 'on' : ''} onClick={() => { haptic.tick(); setShowRef((x) => !x) }}>{showRef ? t('Скрыть образец') : t('Показать образец')}</button>
        </div>
      )}
      {mode === 'trace' && done >= strokes.length && <div className="w-ok">{t('Верно! Коснитесь поля или нажмите «Далее».')}</div>}
      {mode === 'trace' && fails > 0 && done < strokes.length && <div className="w-msg">{fails > 1 ? t('Начните у точки с номером и ведите палец по линии, не отрывая.') : t('Почти. Начните у точки с номером и ведите по линии.')}</div>}
    </div>
  )
}
