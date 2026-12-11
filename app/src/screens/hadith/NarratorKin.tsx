import { useEffect, useState } from 'react'
import { plural } from '../../lib/plural'
import { haptic } from '../../lib/telegram'
import { loadKin, loadNarrators } from '../../lib/narrators'
import { nrName } from '../../lib/narratorLang'
import type { Kin, Narrator } from '../../types/narrators'
import { t as tx } from '../../i18n'

/** «Учителя» и «Ученики» передатчика — по цепочкам «Сахихов» аль-Бухари и Муслима и хадисов ан-Навави и «Рияда»; нажатие открывает карточку */
export function NarratorKin({ id, onOpen }: { id: number; onOpen: (id: number, nr: Narrator) => void }) {
  const [kin, setKin] = useState<Kin | null>(null)
  const [names, setNames] = useState<Record<string, Narrator>>({})
  useEffect(() => {
    let live = true
    loadKin(id).then(async (k) => {
      if (!live || !k) return
      const d = await loadNarrators([...k.t, ...k.s].map((x) => x[0])).catch(() => ({}))
      if (live) { setNames(d); setKin(k) }
    })
    return () => { live = false }
  }, [id])
  if (!kin) return null
  const group = (title: string, hint: string, list: [number, number][]) => {
    const rows = list.filter(([x]) => names[x])
    if (!rows.length) return null
    return (
      <>
        <div className="as-label">{title}</div>
        <p className="nr-tab">{hint}</p>
        {rows.map(([x, n]) => {
          const nr = names[x]
          return (
            <button key={x} className="nr-row" onClick={() => { haptic.tap(); onOpen(x, nr) }}>
              <span className="t">
                {nrName(nr.rn) && <span className="nr-ru">{nrName(nr.rn)}</span>}
                <b dir="rtl" className="nr-ar">{nr.k || nr.n}</b>
                <span className="nr-meta">{[nr.d ? tx('ум. {d} г. х.', { d: nr.d }) : '', tx('вместе в {n} {plural}', { n, plural: plural(n, 'цепочке', 'цепочках', 'цепочках') })].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          )
        })}
      </>
    )
  }
  return (
    <>
      {group(tx('Учителя'), tx('От кого он передавал хадисы (по цепочкам в «Сахихах» и у ан-Навави).'), kin.t)}
      {group(tx('Ученики'), tx('Кто передавал хадисы от него (по тем же цепочкам).'), kin.s)}
    </>
  )
}
