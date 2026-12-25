import { type Grade } from '../../../types/hifz'
import { type QItem } from '../../../types/hifzQuran'
import { haptic } from '../../../lib/telegram'
import { useStore } from '../../../store/settings'
import { Tell } from './Tell'
import { t } from '../../../i18n'
// Повторение отрывка

export function ReviewItem({ item, onDone }: { item: QItem; onDone: () => void }) {
  const grade = useStore((s) => s.qhGrade)
  const rate = (g: Grade) => { grade(item.key, g); if (g === 'good') haptic.success(); else haptic.tap(); onDone() }
  const btn = (g: Grade, label: string) => (
    <button className={'hz-grade ' + g} onClick={() => rate(g)}>
      <b>{label}</b>
    </button>
  )
  return (
    <div className="nml-body">
      <Tell item={item} review>
        <div className="hz-grades">
          {btn('bad', t('Плохо'))}
          {btn('mid', t('Средне'))}
          {btn('good', t('Хорошо'))}
        </div>
        <p className="hz-tip">{t('«Плохо» — запинался или забыл: отрывок начнётся сначала. «Средне» — с ошибками: тот же срок ещё раз.')}</p>
      </Tell>
    </div>
  )
}
