// Прописи: как палец идёт по образцу буквы. Образец — линии (SVG-путь) в порядке, как ведут ручку.
// Здесь только расчёты, без экрана: точки вдоль пути и проверка, что обводят по порядку, от начала до конца.

export interface Pt { x: number; y: number }
/** штрих: средняя линия `d` (w — толщина буквы вдоль неё) или точка `dot` радиусом r — её ставят одним касанием */
export interface WStroke { d?: string; w?: number; dot?: [number, number]; r?: number }
/** форма буквы: текст для шрифта (с татвилем), рамка рисунка [x, y, ширина, высота] и штрихи по порядку */
export interface WForm { t: string; box: [number, number, number, number]; s: WStroke[] }
export type WPos = 'iso' | 'ini' | 'med' | 'fin'
export type WLetter = Partial<Record<WPos, WForm>>
/** шрифт, по которому посчитаны линии (scripts/writing-tool.html) */
export const WRITE_FONT = '"Scheherazade New"'

/** допуск в единицах шрифта (кегль 100, алиф ≈ 70): насколько можно отойти от линии */
export const TOL = 15
/** насколько близко к началу линии надо начать */
export const START_TOL = 22
export const DOT_TOL = 14

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

const NS = 'http://www.w3.org/2000/svg'

/** точки вдоль линии через равные промежутки */
export function samplePath(d: string, step = 2): Pt[] {
  const p = document.createElementNS(NS, 'path')
  p.setAttribute('d', d)
  const len = p.getTotalLength()
  const n = Math.max(2, Math.ceil(len / step))
  return Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength((len * i) / n); return { x: q.x, y: q.y } })
}

/** Следит за движением пальца вдоль линии: идти надо по порядку, начав у её начала */
export class Tracer {
  idx = 0
  /** сколько раз палец сильно уходил в сторону */
  off = 0
  last: Pt | null = null
  readonly pts: Pt[]
  constructor(pts: Pt[]) { this.pts = pts }

  start(p: Pt): boolean {
    this.idx = 0; this.off = 0; this.last = p
    return dist(p, this.pts[0]) <= START_TOL
  }

  /** новая точка касания; между прошлой и новой точками проходим мелкими шагами — быстрый палец ничего не перескакивает */
  move(p: Pt) {
    const a = this.last ?? p
    const steps = Math.max(1, Math.ceil(dist(a, p) / 4))
    for (let i = 1; i <= steps; i++) this.step({ x: a.x + ((p.x - a.x) * i) / steps, y: a.y + ((p.y - a.y) * i) / steps })
    this.last = p
  }

  private step(p: Pt) {
    const to = Math.min(this.pts.length - 1, this.idx + 14)
    let best = this.idx
    let bd = Infinity
    for (let j = this.idx; j <= to; j++) { const d = dist(p, this.pts[j]); if (d < bd) { bd = d; best = j } }
    if (bd <= TOL) this.idx = best
    else if (bd > TOL * 1.8) this.off++
  }

  /** дошли до конца линии (с запасом в 3 шага) и почти не сбивались */
  get ok() { return this.idx >= this.pts.length - 4 && this.off < 14 }
}
