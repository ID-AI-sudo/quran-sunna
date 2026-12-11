import { useEffect, useState } from 'react'
import { VOICE_CHECK } from '../../lib/features'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Tour } from '../../components/Tour'
import { Sheet, SheetHead } from '../../components/ui'
import { plural } from '../../lib/plural'
import { baseOf, bodyWords, dayNum, inDays, LEARNED_STAGE, loadHifzSet, MAX_NEW, partsOf, SETS, type HifzCard, type HifzItem } from '../../lib/hifz'
import { haptic } from '../../lib/telegram'
import { useStore } from '../../store/settings'
import { HadithBody, HifzTabs, StageDots, useHifzToday, WarnSheet } from './parts'
import { SplitControl } from './SplitEditor'
import { DrillPicker } from './DrillPicker'
import { t } from '../../i18n'

// Раздел «Заучивание»: что на сегодня (повтор по всем наборам и новые по плану), выбор набора, план, список хадисов
export default function Hifz() {
  const nav = useNavigate()
  const st = useStore()
  const { due, newLeft, learnedToday, started, learned, total, set, anyStarted, allStarted } = useHifzToday()
  const [items, setItems] = useState<HifzItem[] | null>(null)
  useEffect(() => { setItems(null); loadHifzSet(set.id, st.myHifz).then(setItems).catch(() => setItems([])) }, [set.id, st.myHifz])
  const [warn, setWarn] = useState<null | (() => void)>(null)
  const [open, setOpen] = useState<HifzItem | null>(null)

  /** учить ещё: сверх плана; больше 5 за день — сначала предупреждение */
  const learnMore = () => {
    const go = () => nav('/hifz/learn?n=1')
    if (learnedToday >= MAX_NEW) setWarn(() => go)
    else go()
  }
  const setPlan = (n: number) => {
    haptic.tick()
    if (n > MAX_NEW && st.hzPerDay <= MAX_NEW) setWarn(() => () => st.set({ hzPerDay: n }))
    else st.set({ hzPerDay: Math.max(1, Math.min(20, n)) })
  }
  const allDone = due.length === 0 && newLeft === 0
  const emptyMy = set.id === 'my' && total === 0

  return (
    <div className="screen hz">
      <div className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{t('Заучивание')}</b><span>{t('Хадисы')}</span></div>
        <span className="icon-btn ghost"><Icon id="brain" /></span>
      </div>
      <HifzTabs on="hadith" />

      {/* ===== сегодня ===== */}
      <section className="hz-hero">
        <div className="hz-hero-ar">{set.ar}</div>
        <span className="hz-hero-l">{t('Сегодня')}</span>
        {allDone ? (
          <>
            <b className="hz-hero-t">{anyStarted ? t('На сегодня всё — машаАллах!') : emptyMy ? t('Добавьте хадисы в свой набор') : t('Начните с первого хадиса')}</b>
            <p>{anyStarted ? (!allStarted ? t('Повторения сделаны, новые по плану выучены. Хадисы сами вернутся на повтор.') : t('Все хадисы набора уже в повторении. Выберите другой набор, чтобы учить новые.')) : ''}</p>
          </>
        ) : (
          <>
            <b className="hz-hero-t">
              {[due.length ? t('{due} на повтор', { due: due.length }) : '', newLeft ? `${newLeft} ${plural(newLeft, 'новый', 'новых', 'новых')}` : ''].filter(Boolean).join(' · ')}
            </b>
            <p>{due.length ? t('Сначала повторите выученное, потом — новое.') : t('Прочитайте хадис, затем расскажите его по памяти.')}</p>
          </>
        )}
        <div className="hz-hero-btns">
          {due.length > 0 && <button className="gold" onClick={() => nav('/hifz/review')}><Icon id="repeat" />{t('Повторить · {due}', { due: due.length })}</button>}
          {newLeft > 0 && <button className={due.length ? '' : 'gold'} onClick={() => nav('/hifz/learn')}><Icon id="plus" />{due.length ? t('Новый') : t('Выучить {n}', { n: newLeft > 1 ? newLeft + ' ' + plural(newLeft, 'хадис', 'хадиса', 'хадисов') : t('хадис') })}</button>}
          {allDone && anyStarted && !allStarted && <button onClick={learnMore}><Icon id="plus" />{t('Выучить ещё один')}</button>}
        </div>
        {!emptyMy && (
          <div className="hz-hero-stat">
            <span><b>{learned}</b>{' '}{t('выучено')}</span>
            <span><b>{started - learned}</b>{' '}{t('в повторении')}</span>
            <span><b>{total - started}</b>{' '}{t('впереди')}</span>
          </div>
        )}
      </section>

      {/* ===== набор ===== */}
      <div className="group-t">{t('Что учить')}</div>
      <div className="hz-sets">
        {SETS.map((s) => (
          <button key={s.id} className={s.id === set.id ? 'on' : ''} onClick={() => { haptic.tick(); st.set({ hzSet: s.id }) }}>
            <span className="hz-sets-ar">{s.ar}</span>
            <b>{s.short}</b>
            <small>{s.id === 'my' ? (st.myHifz.length ? `${st.myHifz.length} ${plural(st.myHifz.length, 'хадис', 'хадиса', 'хадисов')}` : t('Свои хадисы')) : `${s.size} ${plural(s.size!, 'хадис', 'хадиса', 'хадисов')}`}</small>
          </button>
        ))}
      </div>
      <p className="hz-how">{t('Новые хадисы берутся из выбранного набора, а на повтор приходят выученные из всех наборов.')}</p>

      {/* ===== план ===== */}
      <div className="group-t">{t('План')}</div>
      <div className="group">
        <div className="sitem">
          <span className="si" style={{ background: 'var(--emerald)' }}><Icon id="star" /></span>
          <span className="t">{t('Новых хадисов в день')}<small className="hz-sub">{t('Можно выучить и больше — кнопкой «ещё»')}</small></span>
          <span className="hz-step">
            <button onClick={() => setPlan(st.hzPerDay - 1)} disabled={st.hzPerDay <= 1} aria-label={t('Меньше')}><Icon id="minus" /></button>
            <b>{st.hzPerDay}</b>
            <button onClick={() => setPlan(st.hzPerDay + 1)} disabled={st.hzPerDay >= 20} aria-label={t('Больше')}><Icon id="plus" /></button>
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
        {VOICE_CHECK && (
        <div className="sitem">
          <span className="si" style={{ background: '#2E9A6B' }}><Icon id="check" /></span>
          <span className="t">{t('Сколько % считать выученным')}<small className="hz-sub">{t('Проверка голосом: от 80 до 100')}</small></span>
          <span className="hz-step">
            <button onClick={() => st.set({ hzVoicePass: Math.max(80, st.hzVoicePass - 5) })} disabled={st.hzVoicePass <= 80} aria-label={t('Меньше')}><Icon id="minus" /></button>
            <b>{st.hzVoicePass}</b>
            <button onClick={() => st.set({ hzVoicePass: Math.min(100, st.hzVoicePass + 5) })} disabled={st.hzVoicePass >= 100} aria-label={t('Больше')}><Icon id="plus" /></button>
          </span>
        </div>
        )}
      </div>
      <p className="hz-how">{t('Как это работает: прочитайте и послушайте хадис, потом по подсказке «Расскажи хадис о…» перескажите его по памяти и откройте текст, чтобы проверить себя. Выученный хадис будет периодически возвращаться на повтор: чем лучше вы его помните, тем реже он будет появляться.')}</p>

      {VOICE_CHECK && (
      <div className="hz-soon">
        <span className="hz-soon-ic"><Icon id="mic" /></span>
        <div className="t"><b>{t('Сдача голосом')}</b><span>{t('В «Расскажи хадис» нажмите «Сказать вслух» — приложение покажет, что сказано верно, а что пропущено. Пока тест, на русском.')}</span></div>
      </div>
      )}

      {/* ===== хадисы набора ===== */}
      <div className="section-h"><h2>{set.name}</h2>{!emptyMy && <span className="hz-count">{t('{started} из {total}', { started, total })}</span>}</div>
      {emptyMy ? (
        <div className="hz-empty">
          <Icon id="brain" />
          <b>{t('Соберите свой набор')}</b>
          <p>{t('Откройте любой хадис в сборниках или темах и нажмите на значок')}{' '}<Icon id="brain" className="icon inl" />{' '}{t('— хадис появится здесь.')}</p>
          <button className="bigbtn" onClick={() => nav('/hadith')}><Icon id="scroll" />{t('Открыть хадисы')}</button>
        </div>
      ) : !items ? <div className="loading">{t('Загрузка…')}</div> : items.map((it, k) => {
        const { c, status } = rowStatus(it.key, st.hifz, partsOf(st.hzSplit[it.key]))
        const left = c ? c.d - dayNum() : 0
        return (
          <button key={it.key} className={'hz-row' + (c && left <= 0 ? ' due' : '')} onClick={() => setOpen(it)}>
            <div className="num-badge"><span>{set.id === 'nawawi' ? it.id : k + 1}</span></div>
            <div className="t"><b>{set.id === 'nawawi' ? it.t : it.q.charAt(0).toUpperCase() + it.q.slice(1)}</b><span>{status}</span></div>
            <StageDots s={c?.s ?? 0} started={!!c} />
          </button>
        )
      })}
      <div style={{ height: 24 }} />

      {open && <ItemSheet item={open} onClose={() => setOpen(null)} />}
      {warn && <WarnSheet onOk={warn} onClose={() => setWarn(null)} />}
      <Tour id="hifz" ready={!!items} steps={[
        { el: '.hz-hero', title: t('Сегодня'), text: t('Сколько хадисов ждёт повторения и сколько новых по плану. Сначала повторите выученное, потом учите новое.') },
        { title: t('Как проходит заучивание'), text: t('Прочитайте хадис, потом расскажите его по памяти и честно оцените себя: «Плохо», «Средне» или «Хорошо». Чем увереннее помните, тем позже хадис вернётся на повтор — через 1, 3, 7, 14, 30, а потом 60 дней. «Плохо» — повтор уже завтра.') },
        { el: '.hz-sets', title: t('Что учить'), text: t('40 хадисов ан-Навави, главное из «Рияд ас-Салихин» или свой набор — хадисы, которые вы добавили значком мозга.') },
        { el: '.hz-step', title: t('План'), text: t('Сколько новых хадисов учить в день. Можно выучить и больше — кнопкой «ещё».') },
        { v: 1, el: '.qh-tabs', title: t('Хадисы и Коран'), text: t('Теперь заучивать можно и Коран: переключайтесь вкладками. Повторы хадисов и аятов собираются вместе в блоке «Повторить выученное» на главной.') },
        { v: 2, el: '.qh-tabs', title: t('Заучивание азкаров'), text: t('Появилась вкладка «Азкары»: главные мольбы дня и ночи с повторением по тем же интервалам.') },
      ]} />
    </div>
  )
}

/** Состояние хадиса в списке; у разбитого на части — по самой «срочной» части */
export function rowStatus(key: string, hifz: Record<string, HifzCard>, parts: number) {
  const own = Object.entries(hifz).filter(([k]) => baseOf(k) === key).map(([, c]) => c)
  if (!own.length) return { c: undefined, status: parts > 1 ? t('Не начат · {parts} части', { parts }) : t('Не начат') }
  const c = { s: Math.min(...own.map((x) => x.s)), d: Math.min(...own.map((x) => x.d)) }
  const left = c.d - dayNum()
  const pre = parts > 1 ? t('{own} из {parts} частей · ', { own: own.length, parts }) : ''
  const all = own.length >= parts && c.s >= LEARNED_STAGE
  return { c, status: pre + (left <= 0 ? t('повтор сегодня') : all ? t('выучен · повтор {inDays}', { inDays: inDays(left) }) : t('повтор {inDays}', { inDays: inDays(left) })).replace(/^./, (x) => (pre ? x : x.toUpperCase())) }
}

/** Хадис из списка: текст, состояние и действия */
export function ItemSheet({ item, onClose }: { item: HifzItem; onClose: () => void }) {
  const nav = useNavigate()
  const hifz = useStore((s) => s.hifz)
  const parts = partsOf(useStore((s) => s.hzSplit[item.key]))
  const { c: card, status } = rowStatus(item.key, hifz, parts)
  const fresh = parts > Object.keys(hifz).filter((k) => baseOf(k) === item.key).length
  const reset = useStore((s) => s.hifzReset)
  const showAr = useStore((s) => s.hzAr)
  const my = useStore((s) => s.myHifz.find((m) => 'u' + m.id === item.key))
  const editMy = useStore((s) => s.myHifzEdit)
  const removeMy = useStore((s) => s.myHifzRemove)
  const [confirm, setConfirm] = useState(false)
  const [q, setQ] = useState(item.q)
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={item.src} sub={status} onClose={onClose} />
      <div className="body">
        {my ? (
          <div className="hz-add-in">
            <span>{t('Расскажи хадис')}</span>
            <textarea rows={2} value={q} maxLength={90} onChange={(e) => setQ(e.target.value)} onBlur={() => q.trim() && editMy(my.id, q)} />
          </div>
        ) : <p className="hz-q-s">{item.key[0] === 'z' ? t('Расскажи азкар') : t('Расскажи хадис')}{' '}<b>{item.q}</b></p>}
        <HadithBody item={item} ar={showAr} />
      </div>
      <div className="hz-sheet-btns">
        {(parts > 1 || bodyWords(item) >= 15) && (
          <div className="hz-split in-sheet">
            <span>{t('Учить')}</span>
            <SplitControl item={item} />
          </div>
        )}
        {fresh && <button className="bigbtn" onClick={() => nav(`/hifz/learn?key=${item.key}`)}><Icon id="plus" />{card ? t('Учить следующую часть') : item.key[0] === 'z' ? t('Учить этот азкар') : t('Учить этот хадис')}</button>}
        {card && <button className={fresh ? 'hz-again' : 'bigbtn'} onClick={() => nav(`/hifz/review?key=${item.key}`)}><Icon id="repeat" />{t('Повторить сейчас')}</button>}
        {card && (confirm
          ? <button className="hz-warn-go danger" onClick={() => { reset(item.key); setConfirm(false) }}>{item.key[0] === 'z' ? t('Точно? Прогресс по азкару удалится') : t('Точно? Прогресс по хадису удалится')}</button>
          : <button className="hz-warn-go" onClick={() => setConfirm(true)}>{t('Начать заново')}</button>)}
        {my && <button className="hz-warn-go danger" onClick={() => { removeMy(my.r); onClose() }}>{t('Убрать из моего набора')}</button>}
      </div>
    </Sheet>
  )
}
