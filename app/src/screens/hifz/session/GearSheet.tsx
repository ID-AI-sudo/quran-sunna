import { wbwAvailable } from '../../../lib/data'
import { Sheet, SheetHead } from '../../../components/ui'
import { VOICE_CHECK } from '../../../lib/features'
import { haptic } from '../../../lib/telegram'
import { useStore } from '../../../store/settings'
import { type Settings } from '../../../types/settings'
import { VoiceSettings } from '../VoiceSettings'
import { RatePick } from './RatePick'
import { RepeatPick } from './RepeatPick'
import { t as tx } from '../../../i18n'

/** Шестерёнка урока: упражнения, перевод, чтец */
export function GearSheet({ onClose }: { onClose: () => void }) {
  const st = useStore()
  const chip = <T,>(v: T, cur: T, label: string, apply: (v: T) => void) => (
    <button key={label} className={cur === v ? 'on' : ''} onClick={() => { haptic.tick(); apply(v) }}>{label}</button>
  )
  const sw = (on: boolean, t: string, sub: string, toggle: () => void) => (
    <button className="qh-sw" onClick={() => { haptic.tick(); toggle() }}>
      <span className="t">{t}<small>{sub}</small></span>
      <span className={'switch' + (on ? ' on' : '')} />
    </button>
  )
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={tx('Настройки заучивания')} onClose={onClose} />
      <div className="body qh-set">
        <div>
          <div className="qh-set-l">{tx('Упражнение')}<small>{tx('Сколько слов видно перед чтением по памяти')}</small></div>
          <div className="qh-chips">
            {chip<Settings['qhDrill']>(3, st.qhDrill, tx('Через два'), (v) => st.set({ qhDrill: v }))}
            {chip<Settings['qhDrill']>(2, st.qhDrill, tx('Через одно'), (v) => st.set({ qhDrill: v }))}
            {chip<Settings['qhDrill']>(23, st.qhDrill, tx('Сначала через одно, потом через два'), (v) => st.set({ qhDrill: v }))}
            {chip<Settings['qhDrill']>(0, st.qhDrill, tx('Без упражнений'), (v) => st.set({ qhDrill: v }))}
          </div>
        </div>
        {sw(st.qhCheckAudio, tx('Звук при проверке'), tx('По кнопке «Проверить себя» сразу звучат аяты отрывка'), () => st.set({ qhCheckAudio: !st.qhCheckAudio }))}
        {sw(st.qhNext, tx('«Продолжи аят»'), tx('Ещё упражнение: видно только начало каждого аята'), () => st.set({ qhNext: !st.qhNext }))}
        {wbwAvailable() && <div>
          <div className="qh-set-l">{tx('Перевод')}</div>
          <div className="qh-chips">
            {chip(true, st.qhWbw, tx('Пословный и обычный'), (v) => st.set({ qhWbw: v }))}
            {chip(false, st.qhWbw, tx('Только обычный'), (v) => st.set({ qhWbw: v }))}
          </div>
        </div>}
        <div>
          <div className="qh-set-l">{tx('Скорость чтеца')}</div>
          <RatePick value={st.qhRate} onChange={(v) => st.set({ qhRate: v })} />
        </div>
        <div>
          <div className="qh-set-l">{tx('Каждый аят при прослушивании')}</div>
          <RepeatPick value={st.qhRepeat} onChange={(v) => st.set({ qhRepeat: v })} />
        </div>
        <div>
          <div className="qh-set-l">{tx('Весь отрывок при прослушивании')}<small>{tx('Сколько раз подряд прослушать все аяты отрывка целиком')}</small></div>
          <RepeatPick value={st.qhRepeatAll} onChange={(v) => st.set({ qhRepeatAll: v })} />
        </div>
        {VOICE_CHECK && (
          <>
        <div className="qh-set-l">{tx('Проверка голосом')}<small>{tx('Кнопка «Сказать вслух» в упражнении «По памяти»: читаете отрывок по-арабски, приложение показывает ошибки в словах')}</small></div>
        <VoiceSettings lang="ar" />
          </>
        )}
        {sw(st.qhChain, tx('Слушать цепочкой'), tx('Последний аят прошлого отрывка переносится в новый: вчера 1–5, сегодня 5, 6–10. Так новое связывается с выученным'), () => st.set({ qhChain: !st.qhChain }))}
      </div>
    </Sheet>
  )
}
