import { fontsMb, fontVariant, isBundled, useFontWait } from '../../lib/fonts'
import { downloadFonts, useDownloads } from '../../lib/offline'
import { haptic } from '../../lib/telegram'
import { useStore } from '../../store/settings'
import { useUi } from '../../store/ui'
import { t } from '../../i18n'

/** Шрифт мусхафа долго грузится: говорим, что это загрузка, а не ошибка, и предлагаем скачать все страницы сразу */
export function FontHint() {
  const slow = useFontWait((s) => s.slow)
  const job = useDownloads((s) => s.job)
  const tajweed = useStore((s) => s.tajweed)
  const theme = useUi((s) => s.theme)
  const variant = fontVariant(tajweed, theme)
  if (!slow) return null
  const mine = job?.id === 'fonts:' + variant
  return (
    <div className="font-hint glass" role="status">
      <i className="spin" />
      <div className="t">
        <b>{t('Загружается шрифт мусхафа')}</b>
        <span>{mine ? t('Скачано страниц: {n} из {all}', { n: job.done, all: job.total }) : t('Пока показан обычный текст. Можно читать')}</span>
      </div>
      {!job && !isBundled(variant) && (
        <button onClick={() => { haptic.tap(); downloadFonts(variant) }}>{t('Скачать все страницы · {mb} МБ', { mb: fontsMb(variant) })}</button>
      )}
    </div>
  )
}
