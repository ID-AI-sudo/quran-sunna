import { useState } from 'react'
import { useStore } from '../store/settings'
import { Icon } from './Icon'
import { ReciterList } from './ReciterList'
import { RECITERS } from '../store/player'
import { Sheet, SheetHead } from './ui'
import { t } from '../i18n'

function Pills<T extends string | number>({ items, value, set }: { items: [T, string][]; value: T; set: (v: T) => void }) {
  return <div className="pills">{items.map(([v, l]) => <button key={l} className={v === value ? 'on' : ''} onClick={() => set(v)}>{l}</button>)}</div>
}

/** Настройки плеера: то, что действует на любое прослушивание (не заучивание с повторами).
 *  lesson — открыты из урока заучивания: только то, что влияет на прослушивание отрывка */
export function PlayerSettings({ onClose, lesson }: { onClose: () => void; lesson?: boolean }) {
  const st = useStore()
  const [rec, setRec] = useState(false)
  if (rec) {
    return (
      <Sheet onClose={() => setRec(false)} tall>
        <SheetHead title={t('Чтец')} sub={t('Звучащий аят сразу начнётся с выбранным чтецом')} onClose={() => setRec(false)} />
        <div className="body"><ReciterList onDone={() => setRec(false)} /></div>
      </Sheet>
    )
  }
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Настройки плеера')} sub={lesson ? t('Для прослушивания в уроке') : t('Для обычного прослушивания')} onClose={onClose} />
      <div className="body">
        <button className="srow2" onClick={() => setRec(true)}><div>{t('Чтец')}<span>{(RECITERS[st.reciter] ?? RECITERS.alafasy).name}</span></div><Icon id="right" className="icon" /></button>

        {!lesson && <div className="fld"><label>{t('Когда сура закончилась')}</label>
          <Pills<'stop' | 'next' | 'repeat'> items={[['stop', t('Остановиться')], ['next', t('Следующая сура')], ['repeat', t('Повторить')]]} value={st.plNext} set={(v) => st.set({ plNext: v })} />
        </div>}

        <div className="fld"><label>{t('Пауза между аятами')}</label>
          <Pills items={[[0, t('нет')], [1000, t('1 с')], [2000, t('2 с')], [3000, t('3 с')], [-1, t('= длине аята')]]} value={st.plGap} set={(v) => st.set({ plGap: v })} />
          <small className="hint">{t('«Нет» — аяты звучат подряд без щелей. Пауза нужна, чтобы повторять вслух за чтецом.')}</small>
        </div>

        <div className="fld"><label>{t('Синхронизация: конец аята')}</label>
          <Pills items={[[0, '0'], [60, t('60 мс')], [120, t('120 мс')], [180, t('180 мс')], [250, t('250 мс')]]} value={st.plEndCut} set={(v) => st.set({ plEndCut: v })} />
          <small className="hint">{t('Звук гасится раньше границы аята. Если в конце аята слышно начало следующего — увеличьте; если съедается последний звук — уменьшите.')}</small>
        </div>

        <div className="fld"><label>{t('Синхронизация: начало аята')}</label>
          <Pills items={[[0, '0'], [30, t('30 мс')], [50, t('50 мс')], [100, t('100 мс')], [150, t('150 мс')]]} value={st.plStartLead} set={(v) => st.set({ plStartLead: v })} />
          <small className="hint">{t('Звук включается раньше начала аята (при повторе и заучивании). Если начало аята срезано — увеличьте.')}</small>
        </div>

        {!lesson && <>
        <div className="fld"><label>{t('Таймер сна: считать')}</label>
          <Pills<'time' | 'suras'> items={[['time', t('по времени')], ['suras', t('по сурам')]]} value={st.plSleepMode} set={(v) => st.set({ plSleepMode: v })} />
          {st.plSleepMode === 'time'
            ? <Pills items={[[15, t('15 мин')], [30, t('30 мин')], [45, t('45 мин')], [60, t('60 мин')], [90, t('90 мин')]]} value={st.plSleepMin} set={(v) => st.set({ plSleepMin: v })} />
            : <Pills items={[[1, t('1 сура')], [2, t('2 суры')], [3, t('3 суры')], [5, t('5 сур')]]} value={st.plSleepSuras} set={(v) => st.set({ plSleepSuras: v })} />}
          <small className="hint">{t('Включается и выключается значком луны в самом плеере.')}</small>
        </div>

        <button className="srow2" onClick={() => st.set({ plFollow: !st.plFollow })}><div>{t('Листать за звуком')}<span>{t('В мусхафе и «Странице» экран сам переходит на страницу с играющим аятом')}</span></div><span className={'switch' + (st.plFollow ? ' on' : '')} /></button>
        <button className="srow2" onClick={() => st.set({ plResume: !st.plResume })}><div>{t('Продолжать с места остановки')}<span>{t('Суру, которую остановили посередине, в следующий раз начнёт с того же аята')}</span></div><span className={'switch' + (st.plResume ? ' on' : '')} /></button>
        </>}
      </div>
    </Sheet>
  )
}
