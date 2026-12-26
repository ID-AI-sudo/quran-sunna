import { useRef } from 'react'
import { arDigits } from '../../../lib/data'
import { wordCaption } from '../../../lib/wbwPhrases'
import { pagePalette, usePageFont } from '../../../lib/fonts'
import { useWordOf } from '../../../lib/wordSync'
import type { Ayah } from '../../../types/quran'
import { GlyphWord } from './GlyphWord'
import { QpcText } from './QpcText'
import { t as tx } from '../../../i18n'

/**
 * Аят по словам для заучивания: глифы страницы мусхафа (с таджвидом), скрытые слова — пустые рамки той же ширины.
 * hide(i) — скрыто ли слово i; нажатие на скрытое слово — onPeek(i).
 */
export function AyahWords({ a, tajweed, hide, onPeek, tr, after, ayahKey, mark }: { a: Ayah; tajweed: boolean; hide?: (i: number) => boolean; onPeek?: (i: number) => void; tr?: string[] | null; after?: React.ReactNode; ayahKey?: string; mark?: (i: number) => string | undefined }) {
  const cur = useWordOf(ayahKey) // звучащее слово (0 — нет): подсвечивается, пока чтец его читает
  const box = useRef<HTMLDivElement>(null)
  const { family, ready, late } = usePageFont(a.p, tajweed, box)
  const gl = a.g.split(' ')
  const glyph = !late && gl.length === a.w.length + 1 // шрифт долго не приходит — слова обычным шрифтом
  const parts = a.tj.replace(/<[^>]+>/g, (m) => m.replace(/ /g, '')).split(' ').map((x) => x.replace(//g, ' '))
  const colored = !glyph && tajweed && parts.length === a.w.length
  const st = glyph ? { fontFamily: `'${family}'`, ['--pal' as string]: pagePalette(a.p) } : undefined
  // пословный перевод (tr задан): слово и русская подпись под ним; у скрытого слова подпись остаётся — подсказка по смыслу
  if (tr !== undefined) return (
    <div ref={box} className={'wbw a-wbw qw-wbw' + (glyph && !ready ? ' loading-font' : '')}>
      {a.w.map((w, i) => {
        const word = glyph ? <GlyphWord glyph={gl[i]} family={family} ready={ready} style={st!} /> : colored ? <span className="wa" dangerouslySetInnerHTML={{ __html: parts[i] }} /> : <span className="wa">{w}</span>
        const t = <span className="wt">{wordCaption(tr, i)}</span>
        return hide?.(i)
          ? <button key={i} className={'w gap' + (cur === i + 1 ? ' wl' : '')} onClick={() => onPeek?.(i)} aria-label={tx('Показать слово')}>{word}{t}</button>
          : <div key={i} className={'w' + (cur === i + 1 ? ' wl' : '')}>{word}{t}</div>
      })}
      {glyph ? <QpcText page={a.p} glyphs={gl[gl.length - 1]} text={arDigits(a.n)} tajweed={tajweed} className="wbw-end" /> : <span className="wbw-end qw txt end">{arDigits(a.n)}</span>}
      {after}
    </div>
  )
  return (
    <div ref={box} className={'qw-ayah' + (glyph ? ' qpc' : '') + (glyph && !ready ? ' loading-font' : '')} dir="rtl" style={st}>
      {a.w.map((w, i) => {
        const inner = glyph ? gl[i] : colored ? <span dangerouslySetInnerHTML={{ __html: parts[i] }} /> : w
        return hide?.(i)
          ? <button key={i} className={'qw gap' + (glyph ? '' : ' txt') + (cur === i + 1 ? ' wl' : '')} onClick={() => onPeek?.(i)} aria-label={tx('Показать слово')}><span>{inner}</span></button>
          : <span key={i} className={'qw' + (glyph ? '' : ' txt') + (cur === i + 1 ? ' wl' : '') + (mark?.(i) ? ' vw ' + mark(i) : '')}>{inner}</span>
      })}
      {glyph ? <span className="qw end">{gl[gl.length - 1]}</span> : <span className="qw txt end">{arDigits(a.n)}</span>}
      {after}
    </div>
  )
}
