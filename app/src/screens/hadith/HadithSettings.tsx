import { Sheet, SheetHead } from '../../components/ui'
import { ARABIC_FONTS } from '../../lib/azkar'
import { useStore } from '../../store/settings'
import { t } from '../../i18n'
import { HD_EXPLAIN } from '../../lib/features'

/** Настройки текста хадисов: шрифт (общий с азкарами), размеры, показ арабского */
export function HadithSettings({ onClose }: { onClose: () => void }) {
  const st = useStore()
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Настройки текста')} onClose={onClose} />
      <div className="body">
        <button className="srow2" onClick={() => st.set({ hdAr: !st.hdAr })}><div>{t('Арабский текст')}</div><span className={'switch' + (st.hdAr ? ' on' : '')} /></button>
        {st.hdAr && (
          <>
            <div className="fld"><label>{t('Шрифт арабского текста')}</label>
              <div className="az-fonts">
                {(Object.keys(ARABIC_FONTS) as (keyof typeof ARABIC_FONTS)[]).map((k) => (
                  <button key={k} className={(st.azFont ?? 'sch') === k ? 'on' : ''} onClick={() => st.set({ azFont: k })}>
                    <span style={{ fontFamily: ARABIC_FONTS[k].css }}>قَالَ النَّبِيُّ ﷺ</span>
                    <b>{ARABIC_FONTS[k].name}</b>
                  </button>
                ))}
              </div>
            </div>
            <div className="fld"><label>{t('Размер арабского текста')}</label>
              <div className="stepper"><small>{st.hdArSize}</small><button onClick={() => st.set({ hdArSize: Math.max(16, st.hdArSize - 2) })}>−</button><button onClick={() => st.set({ hdArSize: Math.min(40, st.hdArSize + 2) })}>+</button></div>
            </div>
          </>
        )}
        {HD_EXPLAIN && <button className="srow2" onClick={() => st.set({ hdExplain: !st.hdExplain })}><div>{t('Кнопка «Объяснение»')}<small style={{ display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 600 }}>{t('У хадисов, к которым есть объяснение в «Энциклопедии хадисов»')}</small></div><span className={'switch' + (st.hdExplain ? ' on' : '')} /></button>}
        <button className="srow2" onClick={() => st.set({ nrSrc: !st.nrSrc })}><div>{t('Источники в окне передатчиков')}<small style={{ display: 'block', fontSize: 12, color: 'var(--text-2)', fontWeight: 600 }}>{t('Строка внизу: откуда данные о цепочке и передатчиках')}</small></div><span className={'switch' + (st.nrSrc ? ' on' : '')} /></button>
        <div className="fld"><label>{t('Размер перевода')}</label>
          <div className="stepper"><small>{st.hdTrSize}</small><button onClick={() => st.set({ hdTrSize: Math.max(13, st.hdTrSize - 1) })}>−</button><button onClick={() => st.set({ hdTrSize: Math.min(26, st.hdTrSize + 1) })}>+</button></div>
        </div>
      </div>
    </Sheet>
  )
}
