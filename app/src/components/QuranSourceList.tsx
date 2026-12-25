import { Icon } from './Icon'
import { haptic } from '../lib/telegram'
import { LANG_NAMES, sortedForLang, TAFSIRS, TRANSLATIONS } from '../lib/translations'
import { currentLang, t } from '../i18n'
import { useStore } from '../store/settings'
import type { Lang } from '../types/i18n'

/** Выбор перевода смыслов или тафсира: сверху — на языке интерфейса, ниже — остальные.
 *  Смена перевода перезапускает приложение (загруженные суры уже с прежним переводом); тафсир меняется сразу. */
export function QuranSourceList({ kind, onDone, noReload, onlyLang }: { kind: 'tr' | 'tf'; onDone?: () => void; /** в анкете: только запомнить выбор */ noReload?: boolean; /** показать только этот язык (в настройках — по выбранной вкладке языка) */ onlyLang?: Lang }) {
  const st = useStore()
  const list = sortedForLang(kind === 'tr' ? TRANSLATIONS : TAFSIRS).filter((x) => !onlyLang || x.lang === onlyLang)
  const cur = kind === 'tr' ? st.translation : st.tafsir
  const lang = currentLang()
  const mine = onlyLang ? [] : list.filter((x) => x.lang === lang)
  if (onlyLang && !list.length) return <p className="hz-how">{t('На этом языке пока нет.')}</p>
  const pick = (id: string) => {
    haptic.tick()
    if (id === cur) return onDone?.()
    if (kind === 'tr') {
      st.set({ translation: id })
      if (!noReload) { setTimeout(() => location.reload(), 120); return }
    } else st.set({ tafsir: id })
    onDone?.()
  }
  return (
    <>
      {list.map((x, i) => (
        <div key={x.id}>
          {i === 0 && mine.length > 0 && <div className="as-label">{t('На вашем языке')}</div>}
          {!onlyLang && i === mine.length && <div className="as-label">{t('Другие языки')}</div>}
          <button className="opt-row" onClick={() => pick(x.id)}>
            <span>{x.name}<small style={{ display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 600, marginTop: 2 }}>{LANG_NAMES[x.lang]} · {x.src}</small></span>
            {cur === x.id && <Icon id="check" />}
          </button>
        </div>
      ))}
    </>
  )
}
