import { Icon } from '../../../components/Icon'
import { useAsync } from '../../../hooks/useTajweedData'
import { examplesFor } from '../../../lib/tajweedCourse'
import { tjRule } from '../../../lib/tajweed'
import { haptic } from '../../../lib/telegram'
import { usePlayer } from '../../../store/player'
import type { Surah } from '../../../lib/data'
import type { TjCard, TjIndex } from '../../../types/tajweed'
import { TjText } from '../TjText'
import { t } from '../../../i18n'

/** Примеры правила из мусхафа: аят, правило выделено своим цветом; кнопка — послушать аят у чтеца */
export function ExamplesCard({ card, index, surahs }: { card: Extract<TjCard, { t: 'examples' }>; index: TjIndex; surahs: Surah[] }) {
  const items = useAsync(() => examplesFor(card, index), [card, index])
  const current = usePlayer((s) => s.current)
  const status = usePlayer((s) => s.status)
  const info = tjRule(card.r)
  const play = (key: string) => {
    haptic.tap()
    const p = usePlayer.getState()
    if (current === key && status === 'playing') p.stop()
    else p.play([key], 0, null, { exact: true })
  }
  return (
    <div className="tj-card">
      <h2><span className="tj-dot" style={{ background: `var(${info.color})` }} />{t(info.name)}: {t('примеры')}</h2>
      {card.note && <div className="tj-body"><p>{card.note}</p></div>}
      {!items ? <div className="loading small">{t('Загрузка…')}</div> : (
        <div className="tj-examples">
          {items.map((x) => {
            const key = `${x.s}:${x.a}`
            const on = current === key && status === 'playing'
            return (
              <div key={`${key}:${x.w}`} className="tj-ex">
                <TjText ayah={x.ayah} s={x.s} focus={{ w: x.w, r: card.r }} />
                <div className="ft">
                  <span>{surahs[x.s - 1]?.name} {x.s}:{x.a}</span>
                  <button className={'tj-play' + (on ? ' on' : '')} onClick={() => play(key)} aria-label={on ? t('Стоп') : t('Слушать')}><Icon id={on ? 'pause' : 'play'} /></button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
