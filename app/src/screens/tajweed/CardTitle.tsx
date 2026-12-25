import { Inline } from './TjText'
import { Glyph } from './Glyph'

/** отдельно стоящая арабская буква (без соседних букв и знаков) */
const LONE = /(?<![؀-ۿ])([ء-غف-ي])(?![؀-ۿ])/

/** Заголовок карточки: одиночную букву («Буква 1 из 3: ز — зай») ставим вровень с текстом */
export function CardTitle({ text }: { text: string }) {
  const parts = text.split(LONE)
  return (
    <h2>
      <span>
        {parts.length === 3
          ? <><Inline text={parts[0]} /><Glyph ch={parts[1]} line /><Inline text={parts[2]} /></>
          : <Inline text={text} />}
      </span>
    </h2>
  )
}
