import { useNavigate } from 'react-router-dom'
import { Icon } from '../../../components/Icon'
import { practiceSuras } from '../../../lib/tajweedCourse'
import { tjRule } from '../../../lib/tajweed'
import { haptic } from '../../../lib/telegram'
import type { Surah } from '../../../lib/data'
import type { TjCard, TjIndex } from '../../../types/tajweed'
import { t } from '../../../i18n'
import { plural } from '../../../lib/plural'

/** Практика: суры из Джуза Амма, где этих правил много; разбор по аятам или задание «найди сам» */
export function PracticeCard({ card, index, surahs }: { card: Extract<TjCard, { t: 'practice' }>; index: TjIndex; surahs: Surah[] }) {
  const nav = useNavigate()
  const list = practiceSuras(card.rules, index)
  const go = (s: number, mode: 'study' | 'find') => { haptic.tap(); nav(`/tajweed/practice/${s}?r=${card.rules.join(',')}&m=${mode}`) }
  return (
    <div className="tj-card">
      <h2>{t('Практика на суре')}</h2>
      <div className="tj-body"><p>{t('Правило закрепляется, когда его много раз слышишь и произносишь. Откройте суру: под каждым аятом показано, где здесь это правило. Послушайте чтеца и повторите за ним. Потом проверьте себя — найдите правило сами.')}</p></div>
      <div className="tj-rules">
        {card.rules.map((r) => <span key={r} style={{ ['--c' as string]: `var(${tjRule(r).color})` }}>{t(tjRule(r).name)}</span>)}
      </div>
      {list.map((x, i) => {
        const sura = surahs[x.s - 1]
        if (!sura) return null
        return (
          <div key={x.s} className={'tj-sura' + (i ? ' alt' : '')}>
            <span className="ar">{sura.ar}</span>
            <span className="t"><b>{sura.name}</b><span>{x.count} {plural(x.count, 'место', 'места', 'мест')} · {sura.ayahs} {plural(sura.ayahs, 'аят', 'аята', 'аятов')}</span></span>
            <div className="btns">
              <button onClick={() => go(x.s, 'study')}><Icon id="book" />{t('Разбор')}</button>
              <button onClick={() => go(x.s, 'find')}><Icon id="search" />{t('Найди')}</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
