import { wbwAvailable } from '../../../lib/data'
import { Icon } from '../../../components/Icon'
import { Sheet, SheetHead } from '../../../components/ui'
import type { ReadMode } from '../../../types/settings'
import { t } from '../../../i18n'

export function MenuPanel({ sub, mode, tajweed, wbw, playing, onWbw, onClose, onPlay, onBookmarks, onSearch, onMemo, onTajweed, onSettings, onGlossary, onSajda }: {
  sub: string; tajweed: boolean; mode: ReadMode; wbw: boolean; playing?: boolean; onWbw: () => void
  onClose: () => void; onPlay: () => void; onBookmarks: () => void; onSearch: () => void; onMemo: () => void; onTajweed: () => void; onSettings: () => void; onGlossary?: () => void; onSajda?: () => void
}) {
  // окно снизу — закрывается свайпом вниз, как и остальные
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Меню')} sub={sub} onClose={onClose} />
      <div className="menu-body">
        <div className="quick">
          <button onClick={onPlay}><Icon id={playing ? 'pause' : 'play'} />{playing ? t('Пауза') : t('Слушать')}</button>
          <button onClick={onBookmarks}><Icon id="bookmark" />{t('Закладки')}</button>
          <button onClick={onSearch}><Icon id="search" />{t('Поиск')}</button>
        </div>
        <button className="mrow" onClick={onMemo}>
          <span className="mi"><Icon id="repeat" /></span>
          <div className="t"><b>{t('Заучивание')}</b><span>{t('Отрывок, повторы, скрытие текста')}</span></div>
          <Icon id="right" className="icon chev" />
        </button>
        {mode !== 'mushaf' && wbwAvailable() && (
          <button className="mrow" onClick={onWbw}>
            <span className="mi"><Icon id="words" /></span>
            <div className="t"><b>{t('Пословный перевод')}</b><span>{t('Подпись с переводом под каждым словом')}</span></div>
            <span className={'switch' + (wbw ? ' on' : '')} />
          </button>
        )}
        <button className="mrow" onClick={onTajweed}>
          <span className="mi"><Icon id="eye" /></span>
          <div className="t"><b>{t('Таджвид')}</b><span>{t('Цветная подсветка правил чтения')}</span></div>
          <span className={'switch' + (tajweed ? ' on' : '')} />
        </button>
        {onGlossary && (
          <button className="mrow" onClick={onGlossary}>
            <span className="mi"><Icon id="scroll" /></span>
            <div className="t"><b>{t('Словарь терминов')}</b><span>{t('Арабские слова и выражения из Корана')}</span></div>
            <Icon id="right" className="icon chev" />
          </button>
        )}
        {onSajda && (
          <button className="mrow" onClick={onSajda}>
            <span className="mi"><Icon id="sajda" /></span>
            <div className="t"><b>{t('Земные поклоны')}</b><span>{t('15 мест в Коране и мольба')}</span></div>
            <Icon id="right" className="icon chev" />
          </button>
        )}
        <button className="mrow" onClick={onSettings}>
          <span className="mi">Aa</span>
          <div className="t"><b>{t('Настройки')}</b><span>{t('Перевод · чтец · шрифт')}</span></div>
          <Icon id="right" className="icon chev" />
        </button>
      </div>
    </Sheet>
  )
}
