import { Icon } from '../../components/Icon'
import { Tl } from './TjText'
import type { TjModule } from '../../types/tajweed'
import { t } from '../../i18n'

/**
 * Модуль на карте курса: заголовок нажимается — уроки плавно раскрываются или сворачиваются.
 * В заголовке — сколько уроков пройдено; модуль без уроков — «скоро» и не раскрывается.
 */
export function ModuleCard({ m, open, done, onToggle, onLesson }: {
  m: TjModule
  open: boolean
  done: Record<string, number>
  onToggle: () => void
  onLesson: (id: string) => void
}) {
  const has = m.lessons.length > 0
  const k = m.lessons.filter((l) => done[l.id] !== undefined).length
  const all = has && k === m.lessons.length
  return (
    <div className={'tj-mod' + (has ? '' : ' soon') + (open && has ? ' open' : '')}>
      <button className="tj-mod-h" onClick={has ? onToggle : undefined} aria-expanded={has ? open : undefined} disabled={!has}>
        <span className={'no' + (all ? ' all' : '')}>{all ? <Icon id="check" /> : m.n}</span>
        <div className="t">
          <b>{m.title}</b>
          <span>{m.sub}</span>
          {has && <span className="pr">{t('Уроков: {k} из {n}', { k, n: m.lessons.length })}</span>}
        </div>
        {has ? <span className="chev"><Icon id="down" /></span> : <span className="badge">{t('скоро')}</span>}
      </button>
      {has && (
        <div className="tj-mod-body" aria-hidden={!open}>
          <div className="in">
            <div className="ar-line" dir="rtl">{m.ar}</div>
            {m.lessons.map((l, i) => {
              const score = done[l.id]
              return (
                <button key={l.id} tabIndex={open ? 0 : -1} className={'tj-les' + (score !== undefined ? ' done' : '')} onClick={() => onLesson(l.id)}>
                  <span className="dot">{score !== undefined ? <Icon id="check" /> : i + 1}</span>
                  <span className="t"><b><Tl text={l.title} /></b><span><Tl text={l.sub} /></span></span>
                  {score !== undefined && score < 100 && <span className="sc">{score}%</span>}
                  <Icon id="right" />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
