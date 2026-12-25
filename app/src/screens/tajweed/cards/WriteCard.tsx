import { useMemo, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { haptic, openFile } from '../../../lib/telegram'
import { propisiOf, propisiUrl } from '../../../lib/tajweedPropisi'
import { Tour } from '../../../components/Tour'
import WRITING from '../../../lib/tajweedWriting.json'
import type { WLetter, WPos } from '../../../lib/tajweedTrace'
import type { TjCard } from '../../../types/tajweed'
import { WriteBoard, type WMode } from '../write/WriteBoard'
import { CardTitle } from '../CardTitle'
import { t } from '../../../i18n'

const POS_NAME: Record<WPos, string> = { iso: 'Отдельно', ini: 'В начале', med: 'В середине', fin: 'В конце' }
/** у несоединяющихся букв (ا د ذ ر ز و) в начале пишут как отдельно, в середине — как в конце */
const POS_PAIR: Partial<Record<WPos, string>> = { iso: 'Отдельно и в начале', fin: 'В середине и в конце' }
const MODES: { id: WMode; name: string }[] = [{ id: 'watch', name: 'Смотрите' }, { id: 'trace', name: 'Обведите' }, { id: 'free', name: 'Сами' }]
const NEXT_MODE: Record<WMode, WMode | null> = { watch: 'trace', trace: 'free', free: null }
/** Пропись буквы. Для каждой формы: смотрим, как пишется → обводим → пишем сами. Дальше — касанием поля или кнопкой «Далее»;
 *  любой шаг можно повторить. */
export function WriteCard({ card }: { card: Extract<TjCard, { t: 'write' }> }) {
  const letter = (WRITING as unknown as Record<string, WLetter>)[card.ch]
  const forms = useMemo(() => (['iso', 'ini', 'med', 'fin'] as WPos[]).filter((p) => letter?.[p]), [letter])
  const [pos, setPos] = useState<WPos>(forms[0])
  const [mode, setMode] = useState<WMode>('watch')
  const [again, setAgain] = useState(0)
  const [ok, setOk] = useState<WPos[]>([])
  if (!letter || !forms.length) return null
  const pair = forms.length === 2
  const name = (p: WPos) => t((pair && POS_PAIR[p]) || POS_NAME[p])
  const form = letter[pos]!
  const nextForm = forms[forms.indexOf(pos) + 1]
  const go = (p: WPos, m: WMode = 'watch') => { haptic.tick(); setPos(p); setMode(m); setAgain((n) => n + 1) }
  const setM = (m: WMode) => { haptic.tick(); setMode(m); setAgain((n) => n + 1) }
  /** дальше: следующий шаг, а после «Сами» — следующая форма */
  const next = () => { const m = NEXT_MODE[mode]; if (m) setM(m); else if (nextForm) go(nextForm) }
  const nextLabel = NEXT_MODE[mode] === 'trace' ? t('Обводить') : NEXT_MODE[mode] === 'free' ? t('Писать самому') : nextForm ? name(nextForm) : null
  const sheet = propisiOf(card.ch)
  return (
    <div className="tj-card tj-write">
      <CardTitle text={t('Пропись: {ch}', { ch: card.ch })} />
      <div className="w-forms" role="tablist">
        {forms.map((p) => (
          <button key={p} role="tab" aria-selected={p === pos} className={'w-form' + (p === pos ? ' on' : '') + (ok.includes(p) ? ' ok' : '')} onClick={() => go(p)}>
            {ok.includes(p) && <Icon id="check" />}{name(p)}
          </button>
        ))}
      </div>
      <div className="w-modes" role="tablist">
        {MODES.map((m) => <button key={m.id} role="tab" aria-selected={m.id === mode} className={m.id === mode ? 'on' : ''} onClick={() => setM(m.id)}>{t(m.name)}</button>)}
      </div>
      <WriteBoard form={form} mode={mode} again={again} onNext={next} onDone={() => setOk((a) => (a.includes(pos) ? a : [...a, pos]))} />
      <div className="w-tip">
        {mode === 'watch' && t('Смотрите, как ведут ручку: цифры — порядок, стрелка — куда. Коснитесь поля, чтобы обводить.')}
        {mode === 'trace' && t('Поставьте палец на цифру 1 и ведите по линии, не отрывая. Арабский пишут справа налево.')}
        {mode === 'free' && t('Теперь сами — на красной строке. Закончили — сравните с образцом.')}
      </div>
      <div className="w-acts">
        <button className="w-again" onClick={() => setM(mode)}><Icon id="repeat" />{mode === 'watch' ? t('Показать ещё раз') : mode === 'trace' ? t('Обвести ещё раз') : t('Ещё раз')}</button>
        {nextLabel && <button className="w-next" onClick={next}>{nextLabel}<Icon id="right" /></button>}
      </div>
      {pair && <div className="w-note">{t('Эта буква не соединяется со следующей: в начале слова она пишется как отдельная, в середине — как в конце.')}</div>}
      {sheet && <button className="w-print" onClick={() => openFile(propisiUrl(sheet))}><Icon id="download" />{t('Лист для печати (PDF)')}</button>}
      <Tour id="tajweed-write" steps={[
        { title: t('Пропись буквы'), text: t('Сначала посмотрите, как пишется буква, потом обведите её пальцем, а потом напишите сами.') },
        { el: `.tjl .azc-top [aria-label="${t('Настройки курса')}"]`, title: t('Можно выключить'), text: t('Не нужны прописи — выключите их здесь, в настройках курса. Включить обратно можно в любой момент.') },
      ]} />
    </div>
  )
}
