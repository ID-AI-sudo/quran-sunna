import { useEffect, useState } from 'react'
import { arForFont } from '../../lib/arabicFont'
import { endYa } from './TjText'

/** Рисунок отдельной буквы: размеры самих штрихов при кегле 100 */
interface Ink { x: number; y: number; w: number; h: number; font: string }

const family = (ch: string) =>
  endYa(ch) ? '"Scheherazade New", "Amiri", serif' : getComputedStyle(document.documentElement).getPropertyValue('--font-quran').trim() || 'serif'

function useInk(ch: string) {
  const [ink, setInk] = useState<Ink | null>(null)
  useEffect(() => {
    let on = true
    const font = family(ch)
    void document.fonts.load(`100px ${font}`, ch).then(() => {
      const g = document.createElement('canvas').getContext('2d')
      if (!on || !g) return
      g.font = `100px ${font}`
      const m = g.measureText(ch)
      const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
      const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
      if (w > 0 && h > 0) setInk({ x: -m.actualBoundingBoxLeft, y: -m.actualBoundingBoxAscent, w, h, font })
    })
    return () => { on = false }
  }, [ch])
  return ink
}

/** Одиночная арабская буква ровно по центру: шрифт мусхафа ставит буквы на строку,
 *  поэтому ر, م, ز «проваливаются» — центруем по самим штрихам.
 *  `line` — буква внутри строки заголовка: середина рисунка на уровне середины русских заглавных */
export function Glyph({ ch: raw, line }: { ch: string; line?: boolean }) {
  const ch = arForFont(raw, 'hafs') // сукун — как в мусхафе, «листочком»
  const ink = useInk(ch)
  if (!ink) return <span className="tj-glyph-wait">{ch}</span>
  const w = ink.w + 4
  const h = ink.h + 4
  // 100 единиц рисунка = 1em самого svg; в строке кегль svg вдвое больше кегля заголовка (0.36em заголовка = 0.18em svg)
  const style = { width: `${w / 100}em`, height: `${h / 100}em`, ...(line ? { verticalAlign: `${0.18 - h / 200}em` } : {}) }
  return (
    <svg className={'tj-glyph' + (line ? ' line' : '')} style={style} viewBox={`${ink.x - 2} ${ink.y - 2} ${w} ${h}`} role="img" aria-label={ch}>
      <text x="0" y="0" style={{ fontFamily: ink.font }}>{ch}</text>
    </svg>
  )
}

/** Одна буква — голая или с огласовкой */
export const isLetter = (x: string) => /^[ء-غف-يٱ][ً-ْۡ]*$/.test(x.trim())
