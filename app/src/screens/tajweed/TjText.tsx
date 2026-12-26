import { Link } from 'react-router-dom'
import { Fragment, useMemo } from 'react'
import { arDigits } from '../../lib/data'
import { arForFont } from '../../lib/arabicFont'
import { tjAyah, tjRule } from '../../lib/tajweed'
import { tjDetect } from '../../lib/tajweedText'
import { useWordOf } from '../../lib/wordSync'
import { peekOf, useQuranPeek } from '../../components/QuranPeek'
import type { Ayah } from '../../types/quran'
import type { TjRule, TjSeg } from '../../types/tajweed'

const color = (r?: TjRule) => (r ? { color: `var(${tjRule(r).color})` } : undefined)

/**
 * Аят урока с полной цветной разметкой таджвида.
 * focus — место, которое выделяется золотой подложкой (слово w, правило r); hide — без цветов (вопрос проверки до ответа).
 * onWord — нажатие на слово (задание «найди правило»), wordClass — класс слова (найдено / ошибка).
 * Пока чтец читает аят, звучащее слово подсвечивается.
 */
export function TjText({ ayah, s, focus, hide, words, onWord, wordClass }: {
  ayah: Ayah
  s: number
  focus?: { w: number; r: TjRule }
  hide?: boolean
  /** показать только слова с from по to (для проверки — слово с соседями) */
  words?: [number, number]
  onWord?: (w: number) => void
  wordClass?: (w: number) => string | undefined
}) {
  const list = useMemo(() => tjAyah(ayah.tj, ayah.w), [ayah])
  const cur = useWordOf(`${s}:${ayah.n}`)
  const focusK = focus ? list[focus.w]?.segs.find((g) => g.r === focus.r)?.k : undefined
  const [from, to] = words ?? [0, list.length - 1]
  return (
    <div className="tj-ar" dir="rtl">
      {list.slice(from, to + 1).map((wd, i) => {
        const wi = from + i
        const cls = 'tj-w' + (cur === wi + 1 ? ' on' : '') + (onWord ? ' tap' : '') + (wordClass?.(wi) ? ' ' + wordClass(wi) : '')
        const inner = wd.segs.map((g, j) => (
          <span key={j} className={focusK !== undefined && g.k === focusK ? 'tj-focus' : undefined} style={hide ? undefined : color(g.r)}>{g.t}</span>
        ))
        return (
          <Fragment key={wi}>
            {onWord ? <span role="button" className={cls} onClick={() => onWord(wi)}>{inner}</span> : <span className={cls}>{inner}</span>}{' '}
          </Fragment>
        )
      })}
      {!words && <span className="tj-end">{arDigits(ayah.n)}</span>}
    </div>
  )
}

/** Любой огласованный арабский текст с цветами правил (нун и танвин, мим, гунна, калкаля) — бейты, слова в объяснениях */
export function TjArabic({ text, plain }: { text: string; plain?: boolean }) {
  // ⟦…⟧ — неверное место в примере ошибки (огласовка, буква): красным, без цветов правил
  if (text.includes('⟦')) return <>{text.split(/(⟦[^⟧]*⟧)/).map((x, i) => (x.startsWith('⟦') ? <span key={i} className="tj-bad">{arForFont(x.slice(1, -1), 'hafs')}</span> : x ? <span key={i}>{arForFont(x, 'hafs')}</span> : null))}</>
  const segs: TjSeg[] = useMemo(() => (plain ? [{ t: text }] : tjDetect(text)), [text, plain])
  // шрифт Хафса: обычный сукун рисует круглым нулём, а U+06DF — пунктирным кружком (как в хадисах)
  return <>{segs.map((g, i) => <span key={i} style={color(g.r)}>{arForFont(g.t, 'hafs')}</span>)}</>
}

const AR_RUN = /([؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿⟦⟧]+(?:[\s·]+[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿⟦⟧]+)*)/

/** Транскрипция: твёрдые буквы (с, д, т, з) помечены знаком U+0332 — показываем их с чертой снизу */
export function Tl({ text }: { text: string }) {
  if (!text.includes('\u0332')) return <>{text}</>
  return <>{text.split(/(.\u0332)/).map((x, i) => (i % 2 ? <u key={i} className="tj-u">{x[0]}</u> : x))}</>
}

/** Строка русского текста: арабские слова внутри — шрифтом мусхафа, крупнее, с цветами правил */
/** Арабские буквы без огласовок (списки букв, мнемоники) — не текст мусхафа: показываем обычным шрифтом,
 *  иначе шрифт мусхафа рисует отдельную ي без точек */
/** Знаки ﷺ, ﷻ и т. п. — не арабский текст урока: размер как у букв строки */
const SIGNS = /^[ﷰ-﷿ ]+$/

export const isBare = (x: string) => !/[ً-ْٰۡ]/.test(x)

/** Шрифт мусхафа рисует ي в конце слова и отдельно без точек (как в мусхафе Медины) —
 *  такие строки (списки букв, формы) показываем шрифтом Scheherazade, чтобы у ي были точки */
export const endYa = (x: string) => /ي(?![ء-يـ])/.test(x)
export const yaCls = (x: string) => (endYa(x) ? ' ya' : '')

/** одиночные значки мусхафа (нулик ۟ ۠, огласовки без буквы) — на соединительной черте, иначе «убегают» из кавычек и скобок */
const onBase = (x: string) => (/^[ً-ٟۖ-ۭ]+$/.test(x) ? 'ـ' + x : x)
export function Inline({ text }: { text: string }) {
  // ссылка в тексте урока: [5027](/hadith/…) — на хадис или аят в самом приложении
  const parts = text.split(/(\[[^\]]+\]\(\/[^)]*\))/)
  if (parts.length > 1) return <>{parts.map((x, i) => { const m = /^\[([^\]]+)\]\((\/[^)]*)\)$/.exec(x); return m ? <Link key={i} className="tj-ref" to={m[2]} onClick={(e) => {
      // ссылка на аят — сначала окно предпросмотра, полный переход — из него
      const q = peekOf(m[2])
      if (!q) return
      e.preventDefault()
      useQuranPeek.getState().open(q.s, q.a, m[2])
    }}>{m[1]}</Link> : x ? <Inline key={i} text={x} /> : null })}</>
  // арабской запятой нет в шрифте мусхафа — между словами ставим точку-разделитель
  return <>{text.split(AR_RUN).map((x, i) => (i % 2 && SIGNS.test(x) ? <span key={i} className="tj-saw">{x}</span> : i % 2 ? <span key={i} className={'tj-inar' + (isBare(x) ? ' bare' + yaCls(x) : '') + (/^[ءهةى]$/.test(x.trim()) ? ' low' : '') + (x.trim() === '٠' ? ' zero' : '')} dir="rtl"><TjArabic text={onBase(x.replace(/\s*،\s*/g, ' · '))} /></span> : <Tl key={i} text={x} />))}</>
}

/** Строка с **жирным** и арабскими вставками, без абзацев (вопросы теста, ячейки таблицы) */
export function InlineB({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/).map((x, j) => (x.startsWith('**') ? <b key={j}><Inline text={x.slice(2, -2)} /></b> : <Inline key={j} text={x} />))}</>
}

/** Короткий текст урока: абзацы через пустую строку, **жирный**; арабские вставки — крупно и шрифтом Хафс */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\n+/).map((p, i) => (
        // абзац только из арабского (стих) — отдельной строкой справа налево: видно, где начало и где перенос
        /^[؀-ۿ\s⟦⟧]+$/.test(p) ? <p key={i} className="tj-arline" dir="rtl">{p.includes('⟦') ? <TjArabic text={p} /> : p}</p> : <p key={i}><InlineB text={p} /></p>
      ))}
    </>
  )
}
