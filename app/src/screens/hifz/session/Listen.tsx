import { Icon } from '../../../components/Icon'
import { type QItem } from '../../../types/hifzQuran'
import { type Ayah } from '../../../types/quran'
import { haptic } from '../../../lib/telegram'
import { usePlayer } from '../../../store/player'
import { useStore } from '../../../store/settings'
import { RatePick } from './RatePick'
import { RepeatPick } from './RepeatPick'
import { t } from '../../../i18n'
import { plural } from '../../../lib/plural'

/** Прослушивание отрывка: каждый аят — N раз, весь отрывок — M кругов; цепочкой — с аята-связкой из прошлого отрывка */
export function Listen({ item, lead }: { item: QItem; lead: Ayah | null }) {
  const rep = useStore((s) => s.qhRepeat)
  const all = useStore((s) => s.qhRepeatAll)
  const chain = useStore((s) => s.qhChain)
  const rate = useStore((s) => s.qhRate)
  const pause = useStore((s) => s.qhPause)
  const set = useStore((s) => s.set)
  const status = usePlayer((s) => s.status)
  const playing = status === 'playing' || status === 'loading'
  const error = usePlayer((s) => s.error)
  const play = () => {
    haptic.tap()
    const p = usePlayer.getState()
    if (playing) return p.stop()
    const keys = item.ayahs.map((a) => `${item.s}:${a.n}`)
    // цепочкой: перед новым отрывком звучит последний аят прошлого — он связывает выученное с новым
    const link = chain && lead ? [`${item.s}:${lead.n}`] : []
    p.play([...link, ...keys], 0, { repeatEach: rep, repeatRange: all, pause: 0, hideText: false, lead: link.length, rest: pause * 1000 })
  }
  return (
    <div className="hz-card">
      <button className="bigbtn" onClick={play}><Icon id={playing ? 'pause' : 'play'} />{playing ? t('Остановить') : t('Слушать отрывок')}</button>
      <div className="qh-rep qh-rep-col">
        <span>{t('Каждый аят')}</span>
        <RepeatPick value={rep} onChange={(n) => set({ qhRepeat: n })} />
      </div>
      <div className="qh-rep qh-rep-col">
        <span>{item.a !== item.b ? t('Весь отрывок ({n} {plural})', { n: item.b - item.a + 1, plural: plural(item.b - item.a + 1, 'аят', 'аята', 'аятов') }) : t('Весь отрывок')}</span>
        <RepeatPick value={all} onChange={(n) => set({ qhRepeatAll: n })} />
      </div>
      <div className="qh-rep qh-rep-col">
        <span>{t('Скорость чтеца')}</span>
        <RatePick value={rate} onChange={(r) => set({ qhRate: r })} />
      </div>
      {chain && (
        <p className="hz-tip">{lead ? t('Цепочка: перед отрывком звучит аят {n} из прошлого — он связывает выученное с новым.', { n: lead.n }) : t('Цепочка: это начало — прошлого отрывка перед ним нет, связка не нужна.')}</p>
      )}
      {error && <p className="hz-tip">{error}</p>}
    </div>
  )
}
