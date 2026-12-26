import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Tour } from '../components/Tour'
import { Sheet, SheetHead } from '../components/ui'
import { plural } from '../lib/plural'
import { useQuranMeta } from '../hooks/useQuranMeta'
import { EVENING, loadAzkar, MORNING, nowIsMorning, type AzkarData } from '../lib/azkar'
import { ayahText, loadSurah, surahGlyph, type Ayah } from '../lib/data'
import { hadithOfDay, type EncHadith } from '../lib/hadith'
import { pageFontFamily } from '../lib/fonts'
import { ShareSheet } from '../components/ShareSheet'
import { dailyAyah } from '../lib/daily'
import type { ShareCard } from '../lib/shareImage'
import { APP_LINK, haptic, shareText } from '../lib/telegram'
import { useProfile } from '../lib/profile'
import { useUi } from '../store/ui'
import { useStore, type TaskId } from '../store/settings'
import { listenSurah } from '../lib/listen'
import { usePlayer } from '../store/player'
import { useChapterProgress } from './azkar/Azkar'
import { useHifzToday } from './hifz/parts'
import { dayNum } from '../lib/hifz'
import { loadWordCards } from '../lib/wordCards'
import { WORD_PARSE } from '../store/wordSheet'
import { useQhToday } from '../hooks/useQuranHifz'
import { QpcText } from './reader/views'
import { KhatmCard } from './khatm/Khatm'
import { EncWhere } from './hadith/EncWhere'
import { PrayerWidget } from './prayer/PrayerWidget'
import { ACADEMY, PRAYER } from '../lib/features'
import './academy/academy.css'
import { t as tx, locale } from '../i18n'

function hijriToday() {
  try {
    const parts = new Intl.DateTimeFormat(locale(), { calendar: 'islamic-umalqura', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date())
    const get = (t: string) => parts.find((p) => p.type === t)?.value
    return tx('{get} {get2} {get3} г. х.', { get: get('day'), get2: get('month'), get3: get('year') })
  } catch {
    return ''
  }
}
const gregToday = () => new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })

function useAyahOfDay() {
  const [data, setData] = useState<{ key: string; a: Ayah } | null>(null)
  useEffect(() => {
    const key = dailyAyah()
    const [s, n] = key.split(':').map(Number)
    loadSurah(s).then((ayahs) => setData({ key, a: ayahs[n - 1] }))
  }, [])
  return data
}

/** Орнамент из восьмиконечных звёзд — фактура шапки и плиток */
function Pattern({ id, opacity = 0.14 }: { id: string; opacity?: number }) {
  return (
    <svg className="h-pattern" aria-hidden>
      <defs>
        <pattern id={id} width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1" opacity={opacity}>
            <rect x="16" y="16" width="24" height="24" />
            <rect x="16" y="16" width="24" height="24" transform="rotate(45 28 28)" />
            <circle cx="28" cy="28" r="5" />
            <path d="M0 28h11M45 28h11M28 0v11M28 45v11" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}

function Ring({ value, total, size = 52, stroke = 5 }: { value: number; total: number; size?: number; stroke?: number }) {
  const r = size / 2 - stroke, len = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="h-ring">
      <circle cx={size / 2} cy={size / 2} r={r} className="bg" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} className="fg" strokeWidth={stroke} strokeDasharray={len}
        strokeDashoffset={len * (1 - (total ? value / total : 0))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  )
}

const TASK_ICON: Record<TaskId, string> = { read: 'book', morning: 'sun', evening: 'moon', memo: 'repeat' }

export default function Home() {
  const nav = useNavigate()
  const meta = useQuranMeta()
  const { lastRead, recent, streak, today, markTask, tajweed, rollDay, learned } = useStore()
  useEffect(() => { rollDay() }, [rollDay]) // открыли главную — убедиться, что «Сегодня» за сегодня
  const pr = useProfile()
  const last = lastRead && meta ? meta.surahs[lastRead.s - 1] : null
  const aod = useAyahOfDay()
  const [hod, setHod] = useState<EncHadith | null>(null)
  useEffect(() => { hadithOfDay().then(setHod).catch(() => {}) }, [])

  // азкары: прогресс утренних/вечерних
  const [azkar, setAzkar] = useState<AzkarData | null>(null)
  useEffect(() => { loadAzkar().then(setAzkar).catch(() => {}) }, [])
  const azProgress = useChapterProgress(azkar)
  const azSub = (ch: number, fallback: string) => { const p = azProgress(ch); return p.done ? tx('Прочитано {done} из {total}', { done: p.done, total: p.total }) : fallback }
  const azNow = nowIsMorning() ? MORNING : EVENING
  const azNowP = azProgress(azNow)

  // заучивание: повтор и новые хадисы по плану; всё сделано → задача отмечается сама
  const hz = useHifzToday()
  const qh = useQhToday()
  // повторения слов: карточки лежат на устройстве, число считаем при показе главной
  const wordsDue = useMemo(() => Object.values(loadWordCards()).filter((c) => c.d <= dayNum()).length, [])
  // число на значке: повторяется только один раздел (хадисы, Коран или слова) — сколько именно в нём; в нескольких — в скольких разделах есть повторения
  const dueParts = [hz.due.length, qh.due.length, wordsDue].filter((n) => n > 0)
  const memoBadge = dueParts.length > 1 ? dueParts.length : dueParts[0] ?? 0
  const hzLeft = hz.due.length + hz.newLeft + (qh.started ? qh.due.length + qh.newLeft : 0)
  useEffect(() => { if ((hz.started || qh.started) && hzLeft === 0) markTask('memo', true) }, [hz.started, qh.started, hzLeft, markTask])
  const qhSub = !qh.started ? tx('Заучивание наизусть: начните с 30-го джуза')
    : [qh.due.length ? tx('{n} на повтор', { n: qh.due.length }) : '', qh.newLeft ? `${qh.newLeft} ${plural(qh.newLeft, 'новый аят', 'новых аята', 'новых аятов')}` : ''].filter(Boolean).join(' · ') || tx('Повторы и новые аяты на сегодня сделаны')
  const memoSub = [hz.due.length ? `${hz.due.length} ${plural(hz.due.length, 'хадис', 'хадиса', 'хадисов')}` : '', qh.due.length ? tx('{n} {plural} Корана', { n: qh.due.length, plural: plural(qh.due.length, 'отрывок', 'отрывка', 'отрывков') }) : ''].filter(Boolean).join(' · ')
  const hzSub = !hz.started ? tx('Заучивание хадисов: начните с первого') : hzLeft === 0 ? tx('Повторы и новые хадисы на сегодня сделаны')
    : [hz.due.length ? tx('{n} на повтор', { n: hz.due.length }) : '', hz.newLeft ? `${hz.newLeft} ${plural(hz.newLeft, 'новый', 'новых', 'новых')}` : ''].filter(Boolean).join(' · ')

  const player = usePlayer()
  const s0 = lastRead?.s ?? 1
  const playingHere = !!player.current && player.current.startsWith(s0 + ':') && player.status !== 'idle'
  /** Золотая кнопка: слушать суру с того же аята, где остановились (повторное нажатие — пауза) */
  const listen = (e: React.MouseEvent) => {
    e.stopPropagation()
    haptic.tap()
    if (playingHere) return player.toggle()
    if (meta) listenSurah(meta.surahs, s0, lastRead?.a ?? 1)
  }
  const continueReading = () => (lastRead ? nav(`/read/${lastRead.s}?a=${lastRead.a}&hl=1`) : nav('/read/1'))
  const pagesToday = today.pages.length
  const tasks: { id: TaskId; title: string; sub: string; action?: () => void }[] = [
    { id: 'read', title: tx('Прочитать страницу Корана'), sub: pagesToday ? tx('Сегодня: {pagesToday} {plural}', { pagesToday, plural: plural(pagesToday, 'страница', 'страницы', 'страниц') }) : tx('Отметится само, когда побудете на странице минуту'), action: continueReading },
    { id: 'morning', title: tx('Утренние азкары'), sub: azSub(MORNING, tx('После утреннего намаза')), action: () => nav(`/azkar/ch/${MORNING}`) },
    { id: 'evening', title: tx('Вечерние азкары'), sub: azSub(EVENING, tx('После послеполуденного намаза')), action: () => nav(`/azkar/ch/${EVENING}`) },
    { id: 'memo', title: tx('Повторить выученное'), sub: memoSub ? tx('На повтор: {memoSub}', { memoSub }) : hzSub, action: () => nav(hz.due.length ? '/hifz/review' : qh.due.length ? '/hifz/quran/review' : '/hifz') },
  ]
  const doneCount = tasks.filter((t) => today.done.includes(t.id)).length
  const [memo, setMemo] = useState(false)
  const [share, setShare] = useState<{ card: ShareCard; caption: string } | null>(null)

  return (
    <div className="screen home">
      {/* ===== шапка-обложка ===== */}
      <header className="h-hero">
        <Pattern id="hp" />
        <div className="h-glow" />
        <div className="h-top">
          <button className="h-me" onClick={() => nav('/profile')} aria-label={tx('Профиль')}>
            <span className="h-avatar">{pr.photo ? <img src={pr.photo} alt="" /> : pr.initial}</span>
            {pr.first && <b>{pr.first}</b>}
          </button>
          <div className="h-top-r">
            <div className="h-pill" title={tx('Дней подряд с чтением Корана')}><Icon id="flame" />{streak} {plural(streak, 'день', 'дня', 'дней')}</div>
            {ACADEMY ? (
              // всё обучение — в «Академии»; значок — сколько ждёт повторения, как раньше у «мозга»
              <button className="h-pill h-acad" onClick={() => { haptic.tap(); nav('/academy') }}>
                <Icon id="brain" />{tx('Академия')}
                {memoBadge > 0 ? <i className="h-badge">{memoBadge}</i> : hz.newLeft > 0 && hz.started ? <i className="h-badge dot" /> : null}
              </button>
            ) : <>
            {/* заучивание: число — сколько ждёт повторения сегодня (если повторы в одном разделе) или в скольких разделах они есть; точка — есть новое по плану */}
            <button className="h-pill round h-memo" onClick={() => { haptic.tap(); setMemo(true) }} aria-label={tx('Заучивание')}>
              <Icon id="brain" />
              {memoBadge > 0 ? <i className="h-badge">{memoBadge}</i> : hz.newLeft > 0 && hz.started ? <i className="h-badge dot" /> : null}
            </button>
            <button className="h-pill round" onClick={() => nav('/notifications')} aria-label={tx('Уведомления')}><Icon id="bell" /></button>
            </>}
          </div>
        </div>
        <div className="h-greet">
          <div className="h-salam">السَّلَامُ عَلَيۡكُمۡ</div>
          <p><span className="h-cap">{gregToday()}</span> · {hijriToday()}</p>
        </div>
        {PRAYER && <PrayerWidget />}
        {!PRAYER && <div className="h-continue" role="button" tabIndex={0} onClick={continueReading} onKeyDown={(e) => { if (e.key === 'Enter') continueReading() }}>
          <div className="t">
            <span>{last ? tx('Продолжить чтение') : tx('Начать чтение Корана')}</span>
            <b>{last && lastRead ? tx('{name}, аят {a}', { name: last.name, a: lastRead.a }) : tx('Аль-Фатиха')}</b>
            <small>{tx('Страница {n}', { n: lastRead?.p ?? 1 })}</small>
          </div>
          <button className="h-play" onClick={listen} aria-label={playingHere && player.status === 'playing' ? tx('Пауза') : tx('Слушать')}><Icon id={playingHere && player.status === 'playing' ? 'pause' : 'play'} /></button>
        </div>}
      </header>

      {/* ===== разделы ===== */}
      <div className="h-bento">
        <button className="h-tile quran" onClick={() => nav('/quran')}>
          <Pattern id="tq" opacity={0.18} />
          <div className="ib"><Icon id="book" /></div>
          {PRAYER && (
            // продолжить чтение — маленькая кнопка в углу плитки Корана (большая карточка убрана ради времени намаза)
            <span className="h-cont-chip" role="button" tabIndex={0} aria-label={last ? tx('Продолжить чтение') : tx('Начать чтение Корана')}
              onClick={(e) => { e.stopPropagation(); haptic.tap(); continueReading() }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); continueReading() } }}>
              <Icon id="play" /><b>{lastRead ? `${lastRead.s}:${lastRead.a}` : '1:1'}</b>
            </span>
          )}
          <div className="h-tile-b">
            <span>{tx('Читать и слушать')}</span>
            <b>{tx('Коран')}</b>
            <small>{tx('114 сур · 3 режима чтения')}</small>
          </div>
        </button>
        <button className="h-tile hadith" onClick={() => nav('/hadith')}>
          <div className="ib"><Icon id="scroll" /></div>
          <div className="h-tile-b"><b>{tx('Хадисы')}</b><small>{tx('Сборники и темы')}</small></div>
        </button>
        <button className="h-tile azkar" onClick={() => nav('/azkar')}>
          <Pattern id="ta" opacity={0.16} />
          <div className="h-az-ring">
            <Ring value={azNowP.done} total={azNowP.total || 1} size={62} stroke={6} />
            <span>{azNowP.total ? `${azNowP.done}/${azNowP.total}` : <Icon id="hands" />}</span>
          </div>
          <div className="h-tile-b">
            <span>{azNow === MORNING ? tx('Утренние') : tx('Вечерние')}</span>
            <b>{tx('Азкары')}</b>
            <small>{tx('Крепость мусульманина')}</small>
          </div>
        </button>
        <button className="h-tile names" onClick={() => nav('/names')}>
          <div className="ib"><Icon id="star" /></div>
          <div className="h-tile-b"><b>{tx('99 имён')}</b><small>{learned.length ? tx('Выучено {learned} из 99', { learned: learned.length }) : tx('Значения и заучивание')}</small></div>
        </button>
      </div>

      {/* ===== сегодня ===== */}
      <section className="h-card h-today">
        <div className="h-today-head">
          <div className="h-az-ring small">
            <Ring value={doneCount} total={tasks.length} size={48} stroke={5} />
            <span>{doneCount}/{tasks.length}</span>
          </div>
          <div className="t"><b>{tx('Сегодня')}</b><span>{doneCount === tasks.length ? tx('Всё выполнено — машаАллах!') : tx('Маленькие дела каждый день')}</span></div>
        </div>
        {tasks.map((t) => {
          const done = today.done.includes(t.id)
          return (
            <div key={t.id} className={'h-task' + (done ? ' done' : '')}>
              <span className="h-task-ic"><Icon id={TASK_ICON[t.id]} /></span>
              <button className="t" onClick={t.action}><b>{t.title}</b><span>{t.sub}</span></button>
              <button className={'h-check' + (done ? ' on' : '')} onClick={() => { haptic.tap(); markTask(t.id) }} aria-label={done ? tx('Снять отметку') : tx('Отметить')}>
                <Icon id="check" />
              </button>
            </div>
          )
        })}
      </section>

      <KhatmCard />

      {/* ===== недавнее ===== */}
      {recent.length > 0 && meta && (
        <>
          <div className="h-sec"><h2>{tx('Недавнее')}</h2><button onClick={() => nav('/quran')}>{tx('Все суры')}</button></div>
          <div className="h-recent">
            {recent.map((r) => {
              const s = meta.surahs[r.s - 1]
              return (
                <button key={r.s} className="h-rc" onClick={() => nav(`/read/${r.s}?a=${r.a}`)}>
                  <span className="h-rc-name">{surahGlyph(s.id)}</span>
                  <b>{s.name}</b>
                  <small>{tx('Аят {a} · стр. {p}', { a: r.a, p: r.p })}</small>
                </button>
              )
            })}
          </div>
        </>
      )}

      {/* ===== аят дня ===== */}
      {aod && meta && (
        <section className="h-card h-aod">
          <i className="h-corner tl" /><i className="h-corner tr" /><i className="h-corner bl" /><i className="h-corner br" />
          <div className="h-aod-label">{tx('۞ Аят дня ۞')}</div>
          <QpcText page={aod.a.p} glyphs={aod.a.g} text={ayahText(aod.a)} tajweed={tajweed} className="h-aod-ar" />
          <p className="h-aod-tr">{aod.a.tr}</p>
          <div className="h-aod-ref">{meta.surahs[Number(aod.key.split(':')[0]) - 1].name} · {aod.key}</div>
          <div className="h-aod-act">
            <button onClick={() => nav(`/read/${aod.key.split(':')[0]}?a=${aod.a.n}&from=link`)}><Icon id="book" />{tx('Открыть')}</button>
            <button onClick={() => shareText(`${aod.a.tr}\n— ${meta.surahs[Number(aod.key.split(':')[0]) - 1].name}, ${aod.key}`)}><Icon id="share" />{tx('Текстом')}</button>
            <button onClick={() => {
              const ref = `${meta.surahs[Number(aod.key.split(':')[0]) - 1].name} · ${aod.key}`
              setShare({ card: { kind: 'ayah', page: aod.a.p, arabic: aod.a.g, arabicFont: pageFontFamily(aod.a.p, tajweed, useUi.getState().theme), text: aod.a.tr, ref }, caption: `${ref}\n\n${APP_LINK}` })
            }}><Icon id="share" />{tx('Картинкой')}</button>
          </div>
        </section>
      )}
      {/* ===== хадис дня ===== */}
      {hod && (
        <section className="h-card h-hod">
          <div className="h-aod-label">{tx('۞ Хадис дня ۞')}</div>
          {hod.in && <p className="h-hod-in">{hod.in}</p>}
          <p className="h-hod-q" dir="auto">{hod.in ? hod.ru.slice(hod.in.length).trim() : hod.ru}</p>
          <div className="h-aod-ref">{hod.src}{hod.grade ? ` · ${hod.grade}` : ''}</div>
          <EncWhere id={Number(hod.id)} className="home" />
          <div className="h-aod-act">
            <button onClick={() => nav(`/hadith/e/${hod.id}`)}><Icon id="info" />{tx('Объяснение')}</button>
            <button onClick={() => shareText(`${hod.ru}
— ${hod.src}`)}><Icon id="share" />{tx('Текстом')}</button>
            <button onClick={() => {
              const ref = `${hod.src}${hod.grade ? ` · ${hod.grade}` : ''}`
              setShare({ card: { kind: 'hadith', intro: hod.in || undefined, text: hod.in ? hod.ru.slice(hod.in.length).trim() : hod.ru, ref }, caption: `${hod.src}\n\n${APP_LINK}` })
            }}><Icon id="share" />{tx('Картинкой')}</button>
          </div>
        </section>
      )}
      <div className="h-foot">{tx('Коран и Сунна')}</div>
      {share && <ShareSheet card={share.card} caption={share.caption} onClose={() => setShare(null)} />}

      {memo && (
        <Sheet onClose={() => setMemo(false)}>
          <SheetHead title={tx('Заучивание')} sub={tx('Что сегодня повторить и выучить')} onClose={() => setMemo(false)} />
          <div className="memo-list">
            <button className="list-item" onClick={() => nav(qh.due.length ? '/hifz/quran/review' : '/hifz/quran')}>
              <div className="ib"><Icon id="book" /></div>
              <div className="t"><b>{tx('Коран')}</b><span>{qhSub}</span></div>
              {qh.due.length > 0 ? <span className="az-count">{qh.due.length}</span> : <Icon id="right" className="icon chev-s" />}
            </button>
            <button className="list-item" onClick={() => nav(hz.due.length ? '/hifz/review' : '/hifz')}>
              <div className="ib"><Icon id="scroll" /></div>
              <div className="t"><b>{tx('Хадисы')}</b><span>{hzSub}</span></div>
              {hz.due.length > 0 ? <span className="az-count">{hz.due.length}</span> : <Icon id="right" className="icon chev-s" />}
            </button>
            {WORD_PARSE && (
              <button className="list-item" onClick={() => nav('/hifz/words')}>
                <div className="ib"><Icon id="font" /></div>
                <div className="t"><b>{tx('Слова Корана')}</b><span>{wordsDue ? tx('{wordsDue} {plural} на повтор', { wordsDue, plural: plural(wordsDue, 'слово', 'слова', 'слов') }) : tx('Частые арабские слова: карточки и повторение')}</span></div>
                {wordsDue > 0 ? <span className="az-count">{wordsDue}</span> : <Icon id="right" className="icon chev-s" />}
              </button>
            )}
            <button className="list-item" onClick={() => nav('/names')}>
              <div className="ib"><Icon id="star" /></div>
              <div className="t"><b>{tx('99 имён Аллаха')}</b><span>{tx('Выучено {learned} из 99 · карточки и тест', { learned: learned.length })}</span></div>
              <Icon id="right" className="icon chev-s" />
            </button>
          </div>
        </Sheet>
      )}
      <Tour id="home" steps={[
        ACADEMY ? { el: '.h-acad', title: tx('Академия'), text: tx('Всё обучение здесь: ваш план, Коран, хадисы, таджвид, слова и имена. Число на значке — сколько ждёт повторения.') }
          : { el: '.h-memo', title: tx('Заучивание'), text: tx('Коран, хадисы, слова и имена Аллаха. Число на значке — сколько выученного ждёт повторения сегодня.') },
        { el: '.h-me', title: tx('Ваш профиль'), text: tx('Статистика чтения, серия дней и план заучивания.') },
        { v: 2, el: '.pw', title: tx('Время намаза'), text: tx('Время всех намазов на сегодня и сколько осталось до следующего. Нажмите — откроется экран намаза: город, кибла, календарь и настройки.') },
        { v: 1, el: '.qm-tab', title: tx('Язычок у края'), text: tx('Нажмите на него — выедут разделы и настройки. Там же кнопка «Сообщить об ошибке»: напишите нам, если что-то работает не так.') },
      ]} />
    </div>
  )
}
