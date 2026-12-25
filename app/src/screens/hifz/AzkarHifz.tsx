import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { dayNum, loadHifzSet, MAX_NEW, partsOf, type HifzItem } from '../../lib/hifz'
import { plural } from '../../lib/plural'
import { haptic } from '../../lib/telegram'
import { useStore } from '../../store/settings'
import { DrillPicker } from './DrillPicker'
import { ItemSheet, rowStatus } from './Hifz'
import { HifzTabs, StageDots, useAzkarToday, WarnSheet } from './parts'
import { t } from '../../i18n'

const noun = (n: number) => plural(n, 'азкар', 'азкара', 'азкаров')

/** Раздел «Заучивание → Азкары»: устроен так же, как заучивание хадисов (повтор по интервалам, новые по плану), но со своим планом и своими карточками */
export default function AzkarHifz() {
  const nav = useNavigate()
  const st = useStore()
  const { due, newLeft, learnedToday, started, learned, total, set, anyStarted, allStarted } = useAzkarToday()
  const [items, setItems] = useState<HifzItem[] | null>(null)
  useEffect(() => { loadHifzSet('azkar', []).then(setItems).catch(() => setItems([])) }, [])
  const [warn, setWarn] = useState<null | (() => void)>(null)
  const [open, setOpen] = useState<HifzItem | null>(null)

  const learnMore = () => {
    const go = () => nav('/hifz/learn?n=1&sec=az')
    if (learnedToday >= MAX_NEW) setWarn(() => go)
    else go()
  }
  const setPlan = (n: number) => {
    haptic.tick()
    if (n > MAX_NEW && st.azPerDay <= MAX_NEW) setWarn(() => () => st.set({ azPerDay: n }))
    else st.set({ azPerDay: Math.max(1, Math.min(20, n)) })
  }
  const allDone = due.length === 0 && newLeft === 0

  return (
    <div className="screen hz">
      <div className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{t('Заучивание')}</b><span>{t('Азкары')}</span></div>
        <span className="icon-btn ghost"><Icon id="brain" /></span>
      </div>
      <HifzTabs on="azkar" />

      <section className="hz-hero">
        <div className="hz-hero-ar">{set.ar}</div>
        <span className="hz-hero-l">{t('Сегодня')}</span>
        {allDone ? (
          <>
            <b className="hz-hero-t">{anyStarted ? t('На сегодня всё — машаАллах!') : t('Начните с первого азкара')}</b>
            <p>{anyStarted ? (!allStarted ? t('Повторения сделаны, новые по плану выучены. Азкары сами вернутся на повтор.') : t('Все азкары набора уже в повторении.')) : ''}</p>
          </>
        ) : (
          <>
            <b className="hz-hero-t">
              {[due.length ? t('{due} на повтор', { due: due.length }) : '', newLeft ? `${newLeft} ${plural(newLeft, 'новый', 'новых', 'новых')}` : ''].filter(Boolean).join(' · ')}
            </b>
            <p>{due.length ? t('Сначала повторите выученное, потом — новое.') : t('Прочитайте азкар, затем расскажите его по памяти.')}</p>
          </>
        )}
        <div className="hz-hero-btns">
          {due.length > 0 && <button className="gold" onClick={() => nav('/hifz/review?sec=az')}><Icon id="repeat" />{t('Повторить · {due}', { due: due.length })}</button>}
          {newLeft > 0 && <button className={due.length ? '' : 'gold'} onClick={() => nav('/hifz/learn?sec=az')}><Icon id="plus" />{due.length ? t('Новый') : t('Выучить {n}', { n: newLeft > 1 ? newLeft + ' ' + noun(newLeft) : t('азкар') })}</button>}
          {allDone && anyStarted && !allStarted && <button onClick={learnMore}><Icon id="plus" />{t('Выучить ещё один')}</button>}
        </div>
        <div className="hz-hero-stat">
          <span><b>{learned}</b>{' '}{t('выучено')}</span>
          <span><b>{started - learned}</b>{' '}{t('в повторении')}</span>
          <span><b>{total - started}</b>{' '}{t('впереди')}</span>
        </div>
      </section>

      <div className="group-t">{t('План')}</div>
      <div className="group">
        <div className="sitem">
          <span className="si" style={{ background: 'var(--emerald)' }}><Icon id="star" /></span>
          <span className="t">{t('Новых азкаров в день')}<small className="hz-sub">{t('Можно выучить и больше — кнопкой «ещё»')}</small></span>
          <span className="hz-step">
            <button onClick={() => setPlan(st.azPerDay - 1)} disabled={st.azPerDay <= 1} aria-label={t('Меньше')}><Icon id="minus" /></button>
            <b>{st.azPerDay}</b>
            <button onClick={() => setPlan(st.azPerDay + 1)} disabled={st.azPerDay >= 20} aria-label={t('Больше')}><Icon id="plus" /></button>
          </span>
        </div>
        <button className="sitem" onClick={() => st.set({ hzDrills: !st.hzDrills })}>
          <span className="si" style={{ background: '#C98A2B' }}><Icon id="words" /></span>
          <span className="t">{t('Упражнения при заучивании')}<small className="hz-sub">{t('Включите и выберите, какие проходить')}</small></span>
          <span className={'switch' + (st.hzDrills ? ' on' : '')} />
        </button>
        {st.hzDrills && <DrillPicker />}
        <button className="sitem" onClick={() => st.set({ hzAr: !st.hzAr })}>
          <span className="si" style={{ background: '#3E7CB1' }}><Icon id="font" /></span>
          <span className="t">{t('Арабский текст')}</span>
          <span className={'switch' + (st.hzAr ? ' on' : '')} />
        </button>
      </div>
      <p className="hz-how">{t('Как это работает: прочитайте и послушайте азкар, потом по подсказке перескажите его по памяти и откройте текст, чтобы проверить себя. Выученный азкар будет периодически возвращаться на повтор: чем лучше вы его помните, тем реже он будет появляться. В набор вошли утренние и вечерние азкары, азкары после намаза, перед сном, при пробуждении и повседневные мольбы.')}</p>

      <div className="section-h"><h2>{set.name}</h2><span className="hz-count">{t('{started} из {total}', { started, total })}</span></div>
      {!items ? <div className="loading">{t('Загрузка…')}</div> : items.map((it) => {
        const { c, status } = rowStatus(it.key, st.hifz, partsOf(st.hzSplit[it.key]))
        const left = c ? c.d - dayNum() : 0
        return (
          <button key={it.key} className={'hz-row' + (c && left <= 0 ? ' due' : '')} onClick={() => setOpen(it)}>
            <div className="t"><b>{it.q.charAt(0).toUpperCase() + it.q.slice(1)}</b><span>{status}</span></div>
            <StageDots s={c?.s ?? 0} started={!!c} />
          </button>
        )
      })}
      <div style={{ height: 24 }} />
      {open && <ItemSheet item={open} onClose={() => setOpen(null)} />}
      {warn && <WarnSheet onOk={warn} onClose={() => setWarn(null)} />}
    </div>
  )
}
