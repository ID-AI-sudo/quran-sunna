import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Tour } from '../components/Tour'
import { plural } from '../lib/plural'
import { dayNum, hadithProgress, SETS } from '../lib/hifz'
import { haptic } from '../lib/telegram'
import { useProfile } from '../lib/profile'
import { ProfileEdit } from './ProfileEdit'
import { QuranStats } from './profile/QuranStats'
import { AccountCard } from './profile/Account'
import { useStore, type Activity } from '../store/settings'
import { useHifzToday } from './hifz/parts'
import { KHATM } from '../lib/features'
import { khatmToday, PAGES, useKhatm } from '../store/khatm'
import { t as tx } from '../i18n'

const WEEKS = 18
const DAY_MS = 864e5
const WD = [tx('Пн'), tx('Вт'), tx('Ср'), tx('Чт'), tx('Пт'), tx('Сб'), tx('Вс')]
const MONTHS = [tx('янв'), tx('фев'), tx('мар'), tx('апр'), tx('мая'), tx('июн'), tx('июл'), tx('авг'), tx('сен'), tx('окт'), tx('ноя'), tx('дек')]
/** Номер дня → дата (полдень по местному времени, чтобы не перескочить сутки) */
const dateOf = (d: number) => { const t = new Date(d * DAY_MS); return new Date(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 12) }
const fmt = (d: number) => { const t = dateOf(d); return `${t.getDate()} ${MONTHS[t.getMonth()]}` }

const TIPS = [
  tx('Новый хадис сначала послушайте несколько раз, потом расскажите его вслух, не глядя в текст.'),
  tx('Повторяйте выученное в пути, в очереди, перед сном — короткие повторы закрепляют лучше одного длинного.'),
  tx('Рассказывайте выученный хадис близким: объясняя другому, запоминаешь крепче.'),
  tx('Лучше один хадис каждый день, чем десять раз в неделю — постоянство важнее количества.'),
  tx('Перед заучиванием прочитайте объяснение хадиса: понятый смысл запоминается легче.'),
  tx('Выученные аяты читайте в намазе — так они закрепляются быстрее.'),
]

// Профиль: имя и фото из Telegram, статистика, активность по дням, план заучивания, хатм
export default function Profile() {
  const nav = useNavigate()
  const st = useStore()
  const pr = useProfile()
  const [editing, setEditing] = useState(false)
  const today = dayNum()
  const hz = useHifzToday()
  const days = Math.max(1, today - (st.since || today) + 1)

  const cards = Object.entries(st.hifz)
  const setStat = (prefix: string) => hadithProgress(st.hifz, prefix, st.hzSplit)
  const all = SETS.map((s) => setStat(s.prefix)).reduce((a, x) => ({ started: a.started + x.started, learned: a.learned + x.learned }), { started: 0, learned: 0 })
  const learnedAll = all.learned
  const cur = setStat(hz.set.prefix)
  const left = hz.total - cur.started
  const paceDays = left > 0 ? Math.ceil(left / st.hzPerDay) : 0
  const page = st.lastRead?.p ?? 0

  return (
    <div className="screen pf">
      <div className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={tx('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{tx('Профиль')}</b></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="icon-btn txt" onClick={() => { haptic.tap(); setEditing(true) }} aria-label={tx('Изменить профиль')}>{tx('Изм.')}</button>
          <button className="icon-btn" onClick={() => nav('/settings')} aria-label={tx('Настройки')}><Icon id="gear" /></button>
        </div>
      </div>
      {editing && <ProfileEdit onClose={() => setEditing(false)} />}

      <div className="pf-head">
        <div className="pf-ava">{pr.photo ? <img src={pr.photo} alt="" /> : pr.initial}</div>
        <b>{pr.full}</b>
        <span>{pr.username && !pr.own ? `@${pr.username} · ` : ''}{tx('с нами {days} {plural}', { days, plural: plural(days, 'день', 'дня', 'дней') })}</span>
      </div>

      <AccountCard />

      <div className="pf-stats">
        <div><Icon id="flame" /><b>{st.streak}</b><span>{tx('{plural} подряд', { plural: plural(st.streak, 'день', 'дня', 'дней') })}</span>{st.bestStreak > st.streak && <small>{tx('рекорд {bestStreak}', { bestStreak: st.bestStreak })}</small>}</div>
        <div><Icon id="scroll" /><b>{learnedAll}</b><span>{plural(learnedAll, 'хадис выучен', 'хадиса выучено', 'хадисов выучено')}</span>{all.started > learnedAll && <small>{tx('{n} в повторении', { n: all.started - learnedAll })}</small>}</div>
        <div><Icon id="book" /><b>{st.totalPages}</b><span>{tx('{plural} прочитано', { plural: plural(st.totalPages, 'страница', 'страницы', 'страниц') })}</span></div>
      </div>

      <QuranStats />

      <Heatmap act={st.act} today={today} />

      {/* ===== план заучивания ===== */}
      <section className="pf-card">
        <div className="pf-ch"><b>{tx('Мой план заучивания')}</b><button onClick={() => nav('/hifz')}>{tx('Изменить')}</button></div>
        <div className="pf-small">{tx('Хадисы · {name}', { name: hz.set.name })}</div>
        <Progress2 a={cur.learned} b={cur.started} total={hz.total} />
        <div className="pf-small">
          {hz.total ? tx('{learned} выучено · {n} в повторении · из {total}', { learned: cur.learned, n: cur.started - cur.learned, total: hz.total }) : tx('В наборе пока нет хадисов')}
          {paceDays > 0 && tx(' · в этом темпе ≈ {pace}', { pace: pace(paceDays) })}
        </div>
        <div className="pf-kv"><span>{tx('Новое в день')}</span><b>{st.hzPerDay} {plural(st.hzPerDay, 'хадис', 'хадиса', 'хадисов')}</b></div>
        <div className="pf-kv"><span>{tx('Сегодня')}</span><b>{hz.due.length + hz.newLeft === 0 ? tx('всё сделано') : [hz.due.length ? tx('{n} на повтор', { n: hz.due.length }) : '', hz.newLeft ? `${hz.newLeft} ${plural(hz.newLeft, 'новый', 'новых', 'новых')}` : ''].filter(Boolean).join(' · ')}</b></div>
        <button className="pf-go" onClick={() => nav('/hifz')}><Icon id="brain" />{tx('Открыть заучивание')}<Icon id="right" /></button>
      </section>

      {cards.length > 0 && <Forecast today={today} />}

      {/* ===== наборы ===== */}
      {cards.length > 0 && (
        <section className="pf-card">
          <div className="pf-ch"><b>{tx('Хадисы по наборам')}</b></div>
          {SETS.map((s) => {
            const x = setStat(s.prefix)
            const total = s.size ?? st.myHifz.length
            if (!total) return null
            return (
              <div key={s.id} className="pf-set">
                <div className="pf-set-h"><span>{s.name}</span><b>{x.learned}<small> / {total}</small></b></div>
                <Progress2 a={x.learned} b={x.started} total={total} />
              </div>
            )
          })}
          <div className="pf-legend"><span><i className="a" />{tx('выучено')}</span><span><i className="b" />{tx('в повторении')}</span></div>
        </section>
      )}

      {/* ===== хатм ===== */}
      {KHATM ? <KhatmBlock /> : <section className="pf-card">
        <div className="pf-ch"><b>{tx('Хатм — чтение Корана целиком')}</b><button onClick={() => nav(st.lastRead ? `/read/${st.lastRead.s}?a=${st.lastRead.a}&hl=1` : '/read/1')}>{tx('Читать')}</button></div>
        <div className="pf-bar gold"><i style={{ width: `${(page / 604) * 100}%` }} /></div>
        <div className="pf-small">{page ? tx('Страница {page} из 604 · {n}%', { page, n: Math.round((page / 604) * 100) }) : tx('Ещё не начато')}</div>
      </section>}

      <section className="pf-card">
        <div className="pf-ch"><b>{tx('Ещё')}</b></div>
        <button className="pf-kv link" onClick={() => nav('/names')}><span>{tx('99 имён Аллаха')}</span><b>{tx('{n} из 99', { n: st.learned.length })}<Icon id="right" /></b></button>
        <button className="pf-kv link" onClick={() => nav('/hadith')}><span>{tx('Избранные хадисы')}</span><b>{st.hfav.length}<Icon id="right" /></b></button>
        <button className="pf-kv link" onClick={() => nav('/quran')}><span>{tx('Закладки в Коране')}</span><b>{st.bookmarks.length}<Icon id="right" /></b></button>
      </section>

      <div className="pf-tip">
        <Icon id="star" />
        <div><b>{tx('Совет дня')}</b><p>{TIPS[today % TIPS.length]}</p></div>
      </div>
      <div style={{ height: 24 }} />
      <Tour id="profile" steps={[
        { el: '.pf-stats', title: tx('Статистика'), text: tx('Серия дней, прочитанные страницы и выученное.') },
        { el: '.pf-card', title: tx('План заучивания'), text: tx('Сколько учить в день и что на сегодня. «Изменить» — открыть заучивание.') },
        { el: `.topbar [aria-label="${tx('Настройки')}"]`, title: tx('Настройки'), text: tx('Тема, чтец и другое. Там же можно снова показать эти подсказки.') },
      ]} />
    </div>
  )
}

/** Хатм по плану (тест): своя закладка, норма на сегодня */
function KhatmBlock() {
  const nav = useNavigate()
  const k = useKhatm()
  const td = k.plan && k.pos < PAGES ? khatmToday(k) : null
  return (
    <section className="pf-card">
      <div className="pf-ch"><b>{tx('Хатм — чтение Корана целиком')}</b><button onClick={() => nav('/khatm')}>{k.plan ? tx('Открыть') : tx('Начать')}</button></div>
      <div className="pf-bar gold"><i style={{ width: `${(Math.max(0, k.pos) / PAGES) * 100}%` }} /></div>
      <div className="pf-small">{!k.plan ? tx('Плана нет — выберите срок, и приложение разделит страницы по дням') : td ? tx('Страница {p} из 604 · сегодня {r} из {q} стр.', { p: k.pos, r: td.read, q: td.quota }) : tx('Хатм завершён — машаАллах!')}{k.done ? tx(' · завершено: {n}', { n: k.done }) : ''}</div>
    </section>
  )
}

const pace = (d: number) => (d < 14 ? `${d} ${plural(d, 'день', 'дня', 'дней')}` : d < 60 ? `${Math.round(d / 7)} ${plural(Math.round(d / 7), 'неделя', 'недели', 'недель')}` : `${Math.round(d / 30)} ${plural(Math.round(d / 30), 'месяц', 'месяца', 'месяцев')}`)

/** Полоса из двух частей: выучено (сплошная) и в повторении (светлее) */
function Progress2({ a, b, total }: { a: number; b: number; total: number }) {
  const pa = total ? (a / total) * 100 : 0
  const pb = total ? ((b - a) / total) * 100 : 0
  return <div className="pf-bar two"><i className="a" style={{ width: `${pa}%` }} />{pb > 0 && <i className="b" style={{ width: `${pb}%` }} />}</div>
}

/** Сколько дел за день — для цвета клетки: 0 … 4 */
const level = (v?: [number, number, number]) => {
  if (!v) return 0
  const score = v[0] + v[1] * 2 + v[2]
  return score === 0 ? 0 : score <= 2 ? 1 : score <= 5 ? 2 : score <= 9 ? 3 : 4
}
function describe(v?: [number, number, number]) {
  if (!v || v[0] + v[1] + v[2] === 0) return tx('занятий не было')
  return [
    v[0] ? tx('{n} {plural} Корана', { n: v[0], plural: plural(v[0], 'страница', 'страницы', 'страниц') }) : '',
    v[1] ? `${v[1]} ${plural(v[1], 'новый хадис', 'новых хадиса', 'новых хадисов')}` : '',
    v[2] ? `${v[2]} ${plural(v[2], 'повтор', 'повтора', 'повторов')}` : '',
  ].filter(Boolean).join(' · ')
}

/** Активность: клетка — день, столбец — неделя (как в GitHub); нажатие показывает, что было в этот день */
function Heatmap({ act, today }: { act: Activity; today: number }) {
  const [sel, setSel] = useState(today)
  // понедельник текущей недели
  const wd = (dateOf(today).getDay() + 6) % 7
  const first = today - wd - (WEEKS - 1) * 7
  const weeks = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => first + w * 7 + d))
  // подпись месяца — над неделей, где он начинается (и не ближе 3 недель к предыдущей подписи)
  let lastLabel = -9
  const labels = weeks.map((w, wi) => {
    const start = w.find((d) => dateOf(d).getDate() === 1)
    if ((start === undefined && wi > 0) || wi - lastLabel < 3) return ''
    lastLabel = wi
    return MONTHS[dateOf(start ?? w[0]).getMonth()]
  })
  const last30 = Array.from({ length: 30 }, (_, i) => act[today - i]).filter((v) => v && v[0] + v[1] + v[2] > 0).length
  return (
    <section className="pf-card">
      <div className="pf-ch"><b>{tx('Активность')}</b><span className="pf-sub">{tx('{last30} из 30 дней', { last30 })}</span></div>
      <div className="pf-heat-wrap">
        <div className="pf-heat-wd">{WD.map((d, i) => <span key={d}>{i % 2 === 0 ? d : ''}</span>)}</div>
        <div className="pf-heat" role="grid" aria-label={tx('Активность по дням')}>
          {weeks.map((w, wi) => {
            return (
              <div key={wi} className="pf-heat-col">
                <span className="pf-heat-m">{labels[wi]}</span>
                {w.map((d) => d > today ? <i key={d} className="future" /> : (
                  <button key={d} className={`l${level(act[d])}${d === sel ? ' sel' : ''}${d === today ? ' today' : ''}`}
                    onClick={() => { haptic.tick(); setSel(d) }} aria-label={`${fmt(d)}: ${describe(act[d])}`} />
                ))}
              </div>
            )
          })}
        </div>
      </div>
      <div className="pf-heat-foot">
        <span className="pf-heat-tip"><b>{sel === today ? tx('Сегодня') : fmt(sel)}</b> · {describe(act[sel])}</span>
        <span className="pf-heat-scale">{tx('меньше')}{[0, 1, 2, 3, 4].map((l) => <i key={l} className={'l' + l} />)}{tx('больше')}</span>
      </div>
    </section>
  )
}

/** Повторения на 7 дней вперёд: столбик — день; нажатие показывает число */
function Forecast({ today }: { today: number }) {
  const hifz = useStore((s) => s.hifz)
  const days = Array.from({ length: 7 }, (_, i) => today + i)
  // просроченные — тоже на сегодня
  const counts = days.map((d, i) => Object.values(hifz).filter((c) => (i === 0 ? c.d <= d : c.d === d)).length)
  const max = Math.max(1, ...counts)
  const [sel, setSel] = useState(0)
  const name = (i: number) => (i === 0 ? tx('Сегодня') : i === 1 ? tx('Завтра') : `${WD[(dateOf(days[i]).getDay() + 6) % 7]}, ${fmt(days[i])}`)
  return (
    <section className="pf-card">
      <div className="pf-ch"><b>{tx('Повторения на неделю')}</b><span className="pf-sub">{tx('{n} всего', { n: counts.reduce((a, b) => a + b, 0) })}</span></div>
      <div className="pf-fc" role="list">
        {counts.map((c, i) => (
          <button key={i} role="listitem" className={i === sel ? 'sel' : ''} onClick={() => { haptic.tick(); setSel(i) }} aria-label={`${name(i)}: ${c}`}>
            <span className="pf-fc-v">{i === sel ? c : ''}</span>
            <span className="pf-fc-bar"><i style={{ height: `${(c / max) * 100}%` }} className={c ? '' : 'zero'} /></span>
            <span className="pf-fc-d">{i === 0 ? tx('сег') : WD[(dateOf(days[i]).getDay() + 6) % 7].toLowerCase()}</span>
          </button>
        ))}
      </div>
      <div className="pf-small">{name(sel)}: {counts[sel] ? tx('{n} {plural} на повтор', { n: counts[sel], plural: plural(counts[sel], 'хадис', 'хадиса', 'хадисов') }) : tx('повторов нет')}</div>
    </section>
  )
}
