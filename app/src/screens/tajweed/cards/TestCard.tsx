import { useMemo, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic } from '../../../lib/telegram'
import type { TjCard } from '../../../types/tajweed'
import { InlineB, TjArabic, Inline } from '../TjText'
import { t } from '../../../i18n'

/** Вариант ответа — только арабские буквы (без русских слов): показываем крупно по центру */
const AR_ONLY = /^[؀-ۿݐ-ݿ\s·]+$/

/** Тест по теории: вопросы по одному (варианты перемешаны), после ответа — верный вариант и пояснение. Ответили на все — onDone(верных, всего) */
export function TestCard({ card, onDone }: { card: Extract<TjCard, { t: 'test' }>; onDone: (ok: number, total: number) => void }) {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [ok, setOk] = useState(0)
  const q = card.qs[i]
  // варианты в случайном порядке, чтобы верный не запоминался по месту
  const order = useMemo(() => q.opts.map((_, k) => k).sort(() => Math.random() - 0.5), [q])
  const answer = (k: number) => {
    if (picked !== null) return
    const right = k === q.a
    if (right) haptic.success(); else haptic.tap()
    setPicked(k)
    if (right) setOk((n) => n + 1)
  }
  const next = () => {
    haptic.tap()
    if (i + 1 >= card.qs.length) { onDone(ok, card.qs.length); return }
    setI(i + 1)
    setPicked(null)
  }
  return (
    <div className="tj-card tj-quiz">
      {card.title && i === 0 && picked === null && <h2><span><Inline text={card.title} /></span></h2>}
      <div className="tj-qhead"><span>{t('Вопрос {n} из {total}', { n: i + 1, total: card.qs.length })}</span><span>{t('Верно: {ok}', { ok })}</span></div>
      <div className="tj-q">
        <p className="tj-qt"><InlineB text={q.q} /></p>
        {q.ar && <div className="tj-big" dir="rtl"><TjArabic text={q.ar} /></div>}
      </div>
      <div className="tj-opts">
        {order.map((k) => {
          const o = q.opts[k]
          const cls = (AR_ONLY.test(o) ? ' ar' : '') + (picked === null ? '' : k === q.a ? ' ok' : k === picked ? ' bad' : ' faded')
          return <button key={k} className={'tj-opt' + cls} onClick={() => answer(k)}><b><InlineB text={o} /></b></button>
        })}
      </div>
      {picked !== null && q.why && <div className="tj-why"><InlineB text={q.why} /></div>}
      {picked !== null && <button className="bigbtn" onClick={next}>{i + 1 >= card.qs.length ? t('Готово') : t('Дальше')}<Icon id="right" /></button>}
    </div>
  )
}
