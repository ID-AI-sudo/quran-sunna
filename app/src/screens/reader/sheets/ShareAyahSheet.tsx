import { useMemo, useState } from 'react'
import { Icon } from '../../../components/Icon'
import { ShareSheet } from '../../../components/ShareSheet'
import { Sheet, SheetHead } from '../../../components/ui'
import { pageFontFamily } from '../../../lib/fonts'
import { APP_LINK, haptic, shareText } from '../../../lib/telegram'
import { useStore } from '../../../store/settings'
import { useUi } from '../../../store/ui'
import type { Ayah, Surah } from '../../../types/quran'
import type { ShareCard } from '../../../lib/shareImage'
import { t } from '../../../i18n'

/** «Поделиться аятом»: перевод текстом или картинка с арабским текстом мусхафа */
export function ShareAyahSheet({ surah, a, onClose }: { surah: Surah; a: Ayah; onClose: () => void }) {
  const tajweed = useStore((s) => s.tajweed)
  const [picture, setPicture] = useState(false)
  const key = `${surah.id}:${a.n}`
  const ref = `${surah.name} · ${key}`
  // один и тот же объект между отрисовками: иначе окно картинки рисовало бы её заново
  const card = useMemo<ShareCard>(() => ({ kind: 'ayah', label: t('۞  КОРАН  ۞'), page: a.p, arabic: a.g, arabicFont: pageFontFamily(a.p, tajweed, useUi.getState().theme), text: a.tr, ref }), [a, tajweed, ref])
  if (picture) return <ShareSheet onClose={onClose} caption={`${ref}\n\n${APP_LINK}`} card={card} />
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={t('Поделиться аятом')} sub={ref} onClose={onClose} />
      <div className="body shr-pick">
        <button className="bigbtn" onClick={() => { haptic.tap(); setPicture(true) }}><Icon id="page" />{t('Картинкой')}</button>
        <button className="bigbtn" onClick={() => { haptic.tap(); shareText(`${a.tr}\n— ${surah.name}, ${key}`); onClose() }}><Icon id="share" />{t('Текстом')}</button>
      </div>
    </Sheet>
  )
}
