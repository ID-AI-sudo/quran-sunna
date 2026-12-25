import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../../components/Icon'
import { Sheet, SheetHead } from '../../../components/ui'
import { haptic } from '../../../lib/telegram'
import { myEntry } from '../../../lib/hifzQuran'
import { useStore } from '../../../store/settings'
import type { Surah } from '../../../types/quran'
import { t as tx } from '../../../i18n'

/** Долгое нажатие «Учить»: учить сейчас или добавить в «Мой набор» */
export function LearnMenu({ surah, ayah, onClose }: { surah: Surah; ayah: number; onClose: () => void }) {
  const nav = useNavigate()
  const my = useStore((s) => s.qhMy)
  const set = useStore((s) => s.set)
  const [done, setDone] = useState('')
  const add = (e: string, text: string) => {
    haptic.success()
    if (!my.includes(e)) set({ qhMy: [...my, e] })
    setDone(text)
  }
  const opt = (icon: string, t: string, sub: string, on: () => void) => (
    <button className="list-item" onClick={on}>
      <div className="ib"><Icon id={icon} /></div>
      <div className="t"><b>{t}</b><span>{sub}</span></div>
    </button>
  )
  return (
    <Sheet onClose={onClose}>
      <SheetHead title={tx('{name}, аят {ayah}', { name: surah.name, ayah })} sub={tx('Заучивание Корана')} onClose={onClose} />
      {done ? (
        <div className="hz-sheet-btns">
          <p className="hz-how" style={{ margin: 0 }}>{done}</p>
          <button className="bigbtn" onClick={() => { set({ qhSet: 'my', qhPos: null }); nav('/hifz/quran') }}><Icon id="brain" />{tx('Открыть заучивание')}</button>
          <button className="hz-again" onClick={onClose}>{tx('Готово')}</button>
        </div>
      ) : (
        <div className="body">
          {opt('brain', tx('Учить сейчас'), tx('С этого аята, по плану на день'), () => { onClose(); nav(`/hifz/quran/learn?s=${surah.id}&a=${ayah}`) })}
          {opt('plus', tx('Добавить аят в «Мой набор»'), tx('{name}, аят {ayah}', { name: surah.name, ayah }), () => add(myEntry(surah.id, ayah), tx('Аят добавлен в «Мой набор».')))}
          {ayah < surah.ayahs && opt('plus', tx('С этого аята до конца суры'), `${surah.name}, ${ayah}–${surah.ayahs}`, () => add(myEntry(surah.id, ayah, surah.ayahs), tx('Аяты добавлены в «Мой набор».')))}
          {opt('plus', tx('Всю суру в «Мой набор»'), tx('{name} · {ayahs} аятов', { name: surah.name, ayahs: surah.ayahs }), () => add(myEntry(surah.id), tx('Сура добавлена в «Мой набор».')))}
        </div>
      )}
    </Sheet>
  )
}
