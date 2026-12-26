import { Icon } from '../../components/Icon'
import { type Notify } from '../../lib/prayer'
import { haptic } from '../../lib/telegram'
import { t } from '../../i18n'

/** Кнопки «− значение +» */
export function Step({ v, on }: { v: number; on: (v: number) => void }) {
  return (
    <span className="pr-step">
      <button onClick={() => { haptic.tick(); on(v - 1) }} aria-label="−"><Icon id="minus" /></button>
      <b>{v > 0 ? '+' + v : v}</b>
      <button onClick={() => { haptic.tick(); on(v + 1) }} aria-label="+"><Icon id="plus" /></button>
    </span>
  )
}

/** Переключатель из нескольких вариантов */
export function Seg<T extends string | number>({ v, opts, on }: { v: T; opts: [T, string][]; on: (v: T) => void }) {
  return (
    <div className="pr-seg">
      {opts.map(([k, l]) => <button key={String(k)} className={k === v ? 'on' : ''} onClick={() => { haptic.tick(); on(k) }}>{l}</button>)}
    </div>
  )
}

export const NOTIFY: [Notify, string][] = [['off', t('Выкл.')], ['push', t('Без звука')], ['sound', t('Со звуком')]]
export const BEFORE: [number, string][] = [[0, t('Вовремя')], [5, '5'], [10, '10'], [15, '15'], [30, '30']]
export const clampAdj = (v: number) => Math.max(-60, Math.min(60, v))
