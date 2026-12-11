import { Icon } from '../../components/Icon'
import { usePlayer } from '../../store/player'
import { t } from '../../i18n'

/** Полоска заучивания над панелью чтения: отрывок, повтор, круг; нажатие — настройки заучивания */
export function MemoBar({ onOpen }: { onOpen: () => void }) {
  const player = usePlayer()
  const memo = player.memo
  if (!memo) return null
  const playing = player.status === 'playing' || player.status === 'loading'
  return (
    <div className="memobar glass">
      <div className="ic"><Icon id="repeat" /></div>
      <div className="t" role="button" onClick={onOpen}>
        <b>{t('Заучивание · {n}–{n2}', { n: player.queue[0], n2: player.queue[player.queue.length - 1]?.split(':')[1] })}</b>
        <span>{t('Аят')}{' '}{player.current?.split(':')[1]}{' '}{t('· повтор {each} из {repeatEach} · круг {round}', { each: memo.each, repeatEach: memo.repeatEach, round: memo.round })}{memo.repeatRange ? t(' из {repeatRange}', { repeatRange: memo.repeatRange }) : ''}</span>
        <div className="bar"><i style={{ width: `${((player.index + 1) / player.queue.length) * 100}%` }} /></div>
      </div>
      <button onClick={player.toggle} aria-label={t('Пауза')}><Icon id={playing ? 'pause' : 'play'} /></button>
      <button onClick={player.stop} aria-label={t('Стоп')}><Icon id="close" /></button>
    </div>
  )
}
