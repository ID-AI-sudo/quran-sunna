import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { haptic } from '../../lib/telegram'
import { DRILL_SIZES } from '../../lib/tajweedDrill'
import { useTajweed } from '../../store/tajweed'
import { t } from '../../i18n'

const FONT = [{ v: 0.9, l: 'Мельче' }, { v: 1, l: 'Обычный' }, { v: 1.15, l: 'Крупнее' }, { v: 1.3, l: 'Самый крупный' }]

/** Кнопка «настройки» курса таджвида и окно с ними: размер текста, прописи, длина упражнений */
export function TajweedSettingsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="icon-btn" onClick={() => { haptic.tap(); setOpen(true) }} aria-label={t('Настройки курса')}><Icon id="gear" /></button>
      {/* окно — в корне страницы: внутри липкой шапки оно оказывалось под нижним меню и не листалось */}
      {open && createPortal(<TajweedSettings onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

function TajweedSettings({ onClose }: { onClose: () => void }) {
  const fs = useTajweed((s) => s.fs)
  const setFs = useTajweed((s) => s.setFs)
  const write = useTajweed((s) => s.write)
  const setWrite = useTajweed((s) => s.setWrite)
  const qn = useTajweed((s) => s.qn)
  const setQn = useTajweed((s) => s.setQn)
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Настройки курса')} onClose={onClose} />
      <div className="body tj-set">
        <h4>{t('Упражнений за урок')}</h4>
        <div className="tj-seg">
          {DRILL_SIZES.map((x) => (
            <button key={x.n} className={x.n === qn ? 'on' : ''} onClick={() => { haptic.tick(); setQn(x.n) }}><b>{x.n}</b><span>{t('≈ {m} мин', { m: x.min })}</span></button>
          ))}
        </div>
        <p>{t('Это упражнение по буквам в конце урока. Если в уроке букв мало, вопросы повторятся по два раза.')}</p>
        <button className="tj-set-row" onClick={() => { haptic.tick(); setWrite(!write) }}>
          <span className="tx"><b>{t('Прописи')}</b><small>{t('Писать буквы пальцем в уроках')}</small></span>
          <span className={'switch' + (write ? ' on' : '')} />
        </button>
        <h4>{t('Размер текста в уроках')}</h4>
        <div className="tj-seg">
          {FONT.map((x) => (
            <button key={x.v} className={x.v === fs ? 'on' : ''} onClick={() => { haptic.tick(); setFs(x.v) }}><b style={{ fontSize: 14 * x.v }}>Аа</b><span>{t(x.l)}</span></button>
          ))}
        </div>
      </div>
    </Sheet>
  )
}
