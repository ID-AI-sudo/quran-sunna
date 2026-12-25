import { useState } from 'react'
import { Icon } from '../components/Icon'
import { Sheet, SheetHead } from '../components/ui'
import { LANGS, currentLang, t } from '../i18n'
import { LANG_NAMES } from '../lib/translations'
import { haptic } from '../lib/telegram'
import { useStore } from '../store/settings'
import { QuranSourceList } from '../components/QuranSourceList'
import type { Lang } from '../types/i18n'
import '../components/WhatsNew.css'

export const BUKHARI: Record<'main' | 'sharkasi', string> = { main: t('Основная версия'), sharkasi: t('Абу Ислам аш-Шаркаси') }

/** Сколько языков видно сразу; остальные — под кнопкой «Ещё» */
const SHOWN = 4

/** «Переводы и источники»: сверху выбор языка; ниже — переводы и тафсиры Корана этого языка, а для русского ещё и версия «Сахиха» аль-Бухари */
export function SourcesSheet({ onClose }: { onClose: () => void }) {
  const st = useStore()
  const mine = currentLang()
  const order: Lang[] = [mine, ...LANGS.map((l) => l.id).filter((l) => l !== mine)]
  const [lang, setLang] = useState<Lang>(mine)
  const [more, setMore] = useState(false)
  // выбранный язык всегда на виду, даже если он среди скрытых
  const visible = more ? order : [...order.slice(0, SHOWN - 1), ...(order.indexOf(lang) >= SHOWN - 1 ? [lang] : order.slice(SHOWN - 1, SHOWN))]
  const row = (key: string, on: boolean, title: string, sub: string | undefined, pick: () => void) => (
    <button key={key} className="opt-row" onClick={() => { haptic.tick(); pick() }}>
      <span>{title}{sub && <small style={{ display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 600, marginTop: 2 }}>{sub}</small>}</span>
      {on && <Icon id="check" />}
    </button>
  )
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Переводы и источники')} sub={t('Чьи тексты читать в каждом разделе')} onClose={onClose} />
      <div className="body">
        <div className="wn-pick" role="tablist" aria-label={t('Язык')} style={more ? { flexWrap: 'wrap', overflow: 'visible' } : undefined}>
          {visible.map((l) => <button key={l} role="tab" className={l === lang ? 'on' : ''} onClick={() => { haptic.tap(); setLang(l) }}>{LANG_NAMES[l]}</button>)}
          <button onClick={() => { haptic.tap(); setMore(!more) }} aria-label={more ? t('Скрыть языки') : t('Ещё языки')}>{more ? '‹' : '···'}</button>
        </div>
        <div className="group-t">{t('Коран · перевод смыслов')}</div>
        <QuranSourceList kind="tr" onlyLang={lang} />
        <div className="group-t">{t('Коран · тафсир')}</div>
        <QuranSourceList kind="tf" onlyLang={lang} />
        {lang === 'ru' && (
          <>
            <div className="group-t">{t('Хадисы · «Сахих» аль-Бухари')}</div>
            {row('bm', st.hdBukhari === 'main', BUKHARI.main, t('Полный перевод, 97 книг, с цепочками передатчиков'), () => st.set({ hdBukhari: 'main' }))}
            {row('bs', st.hdBukhari === 'sharkasi', BUKHARI.sharkasi, t('«Достоверный сборник»'), () => st.set({ hdBukhari: 'sharkasi' }))}
          </>
        )}
      </div>
    </Sheet>
  )
}
