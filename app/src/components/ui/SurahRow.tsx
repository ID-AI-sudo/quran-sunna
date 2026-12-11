import { Icon } from '../Icon'
import { surahGlyph } from '../../lib/data'
import { glyphScale } from '../../lib/surahGlyphScale'
import { plural } from '../../lib/plural'
import type { Surah } from '../../types/quran'
import { t } from '../../i18n'

export function SurahRow({ s, sort, current, learned, onClick, onPlay }: { s: Surah; sort?: 'mushaf' | 'rev'; current?: boolean; /** сура заучена наизусть */ learned?: boolean; onClick: () => void; onPlay?: () => void }) {
  return (
    <div className={'srow' + (current ? ' cur' : '')} role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick() }}>
      <div className="num-badge"><span>{s.id}</span></div>
      <div className="t">
        <b>{s.name}{learned && <span className="s-learned" title={t('Заучена')}><Icon id="check" /></span>}</b>
        <span>{sort === 'rev' ? t('{rev}-я по ниспосланию', { rev: s.rev }) : s.meaning}{sort === 'rev' || s.meaning ? ' · ' : ''}{s.ayahs} {plural(s.ayahs, 'аят', 'аята', 'аятов')}</span>
      </div>
      <div className="r">
        <span className="sname" style={{ fontSize: `${(34 * glyphScale(s.id)).toFixed(1)}px` }}>{surahGlyph(s.id)}</span>
        <span className={'tag ' + (s.mk ? 'mk' : 'md')}>{s.mk ? t('Мекканская') : t('Мединская')}</span>
      </div>
      {onPlay && <button className="srow-play" onClick={(e) => { e.stopPropagation(); onPlay() }} aria-label={t('Слушать суру {name}', { name: s.name })}><Icon id="play" /></button>}
    </div>
  )
}
