import { Fragment } from 'react'
import { arForFont } from '../../lib/arabicFont'
import { Plain, useTerms, type Terms } from '../../components/TermText'

// Тафсир приходит одним сплошным текстом без абзацев. Делаем его удобным для чтения:
//  • абзац начинается со слов-переходов («Во-первых», «Затем», «Таким образом»…) или
//    закрывается примерно через 3–4 предложения;
//  • слова-переходы — жирным, цитаты из Корана «…» — выделены цветом.

const MARKERS = /^(Во-первых|Во-вторых|В-третьих|В-четвёртых|В-четвертых|Затем|Потом|Далее|Кроме того|Помимо этого|Таким образом|Иными словами|Иначе говоря|Однако|Поэтому|Что же касается|Следовательно|Это значит|Это означает|Всевышний (?:сказал|сообщил|поведал|разъяснил)|Аллах (?:сказал|сообщил)|Воистину|Затем Аллах|Затем Всевышний)/

function sentences(text: string): string[] {
  // конец предложения: . ! ? … (в т.ч. перед закрывающей кавычкой), дальше — заглавная буква или кавычка.
  // Без «lookbehind» в регулярном выражении — его не понимают старые iPhone.
  const parts = text.replace(/\s+/g, ' ').trim().split(/([.!?…][»”)]?)\s+(?=[«"„(—–-]?\s?[А-ЯЁA-Z])/)
  const out: string[] = []
  for (let i = 0; i < parts.length; i += 2) out.push(parts[i] + (parts[i + 1] ?? ''))
  return out.filter(Boolean)
}

function paragraphs(text: string): string[] {
  const out: string[] = []
  let cur: string[] = []
  let len = 0
  for (const s of sentences(text)) {
    const startNew = cur.length > 0 && ((MARKERS.test(s) && len > 100) || len > 320)
    if (startNew) { out.push(cur.join(' ')); cur = []; len = 0 }
    cur.push(s)
    len += s.length
  }
  if (cur.length) out.push(cur.join(' '))
  return out
}

/** Арабская вставка: скобки всегда в правильную сторону (справа ﴿ … слева ﴾ — по смыслу справа налево);
 *  длинная (аят, фраза) — отдельной строкой, чтобы было ясно, откуда читать; одно-два слова — в строке */
function arin(x: string, key: number) {
  const body = x.slice(1, -1).trim()
  const block = body.split(/\s+/).length > 2
  // шрифт Хафс: сукун и малые знаки подменяем на те, что он рисует правильно (как в хадисах)
  return <span key={key} className={'tf-arin' + (block ? ' blk' : '')} dir="rtl" lang="ar">{'﴿' + arForFont(body, 'hafs') + '﴾'}</span>
}

function styled(p: string, terms: Terms) {
  const m = p.match(MARKERS)
  const head = m ? m[0] : ''
  const rest = p.slice(head.length)
  // арабские вставки ﴾…﴿ — арабским шрифтом справа налево; цитаты «…» — цветом
  const parts = rest.split(/(﴾[^﴾﴿]{1,400}﴿|﴿[^﴾﴿]{1,400}﴾|«[^«»]{2,}»)/)
  return (
    <>
      {head && <b className="tf-mark">{head}</b>}
      {parts.map((x, i) => (/^[﴾﴿]/.test(x) ? arin(x, i)
        : x.startsWith('«') ? <span key={i} className="tf-quote">{x}</span> : <Fragment key={i}><Plain t={x} terms={terms} /></Fragment>))}
    </>
  )
}

const AR = /[\u0600-\u06FF]/g
const isArabic = (x: string) => (x.match(AR)?.length ?? 0) > x.replace(/\s/g, '').length * 0.6

/** Тафсир, где абзацы уже размечены переносами строк: «## » — подзаголовок, строка по-арабски — аят */
function Structured({ text, terms }: { text: string; terms: Terms }) {
  const lines = text.split(/\n+/).map((x) => x.trim()).filter(Boolean)
  return (
    <>
      {lines.map((x, i) => x.startsWith('## ') ? <h4 key={i} className="tf-h">{x.slice(3)}</h4>
        : isArabic(x) ? <p key={i} className="tf-ar" dir="rtl" lang="ar">{x}</p>
        : <p key={i}>{styled(x, terms)}</p>)}
    </>
  )
}

export function TafsirText({ text }: { text: string }) {
  const terms = useTerms() // термины словаря подсвечены, каждый — один раз на текст
  return (
    <div className="tafsir-txt">
      {text.includes('\n') ? <Structured text={text} terms={terms} /> : paragraphs(text).map((p, i) => <p key={i}>{styled(p, terms)}</p>)}
    </div>
  )
}
