import { hizbOf, QUARTER_LABEL } from '../../../lib/data'
import type { Ayah } from '../../../types/quran'
import { t } from '../../../i18n'

/** Метка начала хизба или его четверти (как ۞ на полях печатного мусхафа) */
export function HizbMark({ a }: { a: Ayah }) {
  if (!a.rs) return null
  const { hizb, quarter } = hizbOf(a.r)
  const juzStart = quarter === 0 && hizb % 2 === 1
  return (
    <div className="hmark">
      <span>۞</span>
      {quarter === 0 ? <b>{t('Хизб {hizb}', { hizb })}{juzStart ? t(' · Джуз {n}', { n: (hizb + 1) / 2 }) : ''}</b> : <b>{t('{n} хизба {hizb}', { n: QUARTER_LABEL[quarter], hizb })}</b>}
    </div>
  )
}
