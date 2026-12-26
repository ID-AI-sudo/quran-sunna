import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Tour } from '../../components/Tour'
import { TabBar } from '../../components/ui'
import { plural } from '../../lib/plural'
import { hadithFontCss } from '../../lib/arabicFont'
import { HifzAddBtn } from '../hifz/parts'
import { encOfBook, favBook, loadBook, loadHadithIndex, shareBody, type HBookData, type HIndex } from '../../lib/hadith'
import { haptic, shareText } from '../../lib/telegram'
import { useStore } from '../../store/settings'
import { ArParas, RuParas, splitTitle } from './HadithText'
import { HadithSettings } from './HadithSettings'
import { ChainButton, ChainNote } from './Narrators'
import { currentLang, t as tx } from '../../i18n'
import { HD_EXPLAIN } from '../../lib/features'

// на какой карточке был человек в каждой книге (при возврате назад — та же карточка)
const cardMemory = new Map<string, number>()
// прокрутка списка глав
const listMemory = new Map<string, number>()

// Книга (глава) сборника: хадисы — карточки, листаются вбок (свайп влево — следующий),
// текст длинной карточки прокручивается внутри неё; кнопки листания закреплены внизу карточки,
// переход к соседним книгам — в самом конце карточки.
// У аль-Бухари и Муслима книга сначала открывается списком глав (бабов), карточки — после выбора главы.
export default function Book() {
  const nav = useNavigate()
  const { cid = '', n = '1' } = useParams()
  const [search] = useSearchParams()
  const bn = Number(n)
  const [idx, setIdx] = useState<HIndex | null>(null)
  const [book, setBook] = useState<HBookData | null>(null)
  // ?h=4281 — открыть хадис по его номеру в сборнике (поиск по номеру); ?i= — по месту в книге
  const hq = search.get('h')
  const hAt = hq && book ? book.items.findIndex((it) => it.h !== undefined && String(it.h) === hq) : -1
  const focus = search.has('i') ? Number(search.get('i')) : hq && book ? Math.max(0, hAt) : null
  const [cur, setCur] = useState(0)
  const [settings, setSettings] = useState(false)
  const st = useStore()
  const track = useRef<HTMLDivElement>(null)
  const memKey = `${cid}/${bn}/${focus ?? ''}`

  useEffect(() => {
    let alive = true
    setBook(null)
    loadHadithIndex().then((x) => alive && setIdx(x))
    loadBook(cid, bn).then((x) => alive && setBook(x))
    return () => { alive = false }
  }, [cid, bn])

  const col = idx?.collections.find((c) => c.id === cid)
  const pos = col ? col.books.findIndex((b) => b.n === bn) : -1
  const meta = col?.books[pos]
  const prev = col && pos > 0 ? col.books[pos - 1] : null
  const next = col && pos >= 0 && pos < col.books.length - 1 ? col.books[pos + 1] : null
  const single = col?.books.length === 1
  const items = book?.items ?? []
  const byBooks = cid === 'bukhari' || cid === 'sharkasi' || cid === 'muslim'
  const bookWord = byBooks && !meta?.grp ? tx('книга') : tx('глава')
  const sharkasi = cid === 'sharkasi' // перевод аш-Шаркаси: жирный шрифт размечен как в книге, без нашего «текст хадиса — жирным»

  // карточки: вступление главы (аяты, слова аль-Бухари — без номера хадиса) показываем вместе с первым хадисом этой главы
  const cards = useMemo(() => {
    const out: { i: number; pre?: number }[] = []
    items.forEach((it, i) => {
      const prev = items[i - 1]
      if (byBooks && it.h !== undefined && prev && prev.h === undefined && prev.t === it.t && out[out.length - 1]?.i === i - 1) out[out.length - 1] = { i, pre: i - 1 }
      else out.push({ i })
    })
    return out
  }, [items, byBooks])
  /** карточка, на которой лежит раздел книги с номером i */
  const cardOf = (i: number) => Math.max(0, cards.findIndex((c) => c.i === i || c.pre === i))

  // открыть на той же карточке, что в прошлый раз, или на нужном хадисе (из избранного / «Продолжить»)
  useLayoutEffect(() => {
    const el = track.current
    if (!book || !el) return
    const k = Math.min(cards.length - 1, Math.max(0, cardMemory.get(memKey) ?? cardOf(focus ?? 0)))
    el.scrollLeft = k * el.clientWidth
    setCur(k)
    st.setHadithLast({ c: cid, n: bn, i: cards[k]?.i ?? 0 })
  }, [book, focus])

  const onScroll = () => {
    const el = track.current!
    const k = Math.round(el.scrollLeft / el.clientWidth)
    if (k === cur || k < 0 || k >= cards.length) return
    setCur(k)
    haptic.tick('hadith')
    cardMemory.set(memKey, k)
    st.setHadithLast({ c: cid, n: bn, i: cards[k].i })
  }
  const goCard = (k: number) => track.current?.scrollTo({ left: k * track.current.clientWidth, behavior: 'smooth' })
  const goBook = (b: { n: number } | null) => b && nav(`/hadith/c/${cid}/${b.n}?i=0`, { replace: true })

  // сначала — список: у аль-Бухари и Муслима главы книги, у Рияд ас-Салихин и ан-Навави — хадисы главы
  if (focus === null && !hq) return <ChapterList cid={cid} bn={bn} book={book} title={single ? col?.name ?? '' : book?.title ?? meta?.title ?? ''} sub={single ? col?.author ?? '' : col?.name ?? ''} range={meta?.range} byChapters={byBooks} />

  const title = single ? col?.name : book?.title ?? meta?.title ?? col?.name ?? tx('Хадисы')
  const sub = single ? col?.author : [col?.name, meta?.range && tx('хадисы {range}', { range: meta.range })].filter(Boolean).join(' · ')

  return (
    <div className="hdk" style={{ ['--hd-ar' as string]: st.hdArSize + 'px', ['--hd-tr' as string]: st.hdTrSize + 'px', ['--az-font' as string]: hadithFontCss(st.azFont ?? 'sch') }}>
      <div className="azc-top">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={tx('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{title}</b><span>{sub}</span></div>
        <button className="icon-btn" onClick={() => setSettings(true)} aria-label={tx('Настройки текста')}><Icon id="gear" /></button>
      </div>
      {cards.length > 1 && <div className="hdk-progress"><i style={{ width: `${((cur + 1) / cards.length) * 100}%` }} /></div>}

      {!book && <div className="loading">{tx('Загрузка…')}</div>}
      <div className="azc-track" ref={track} onScroll={onScroll}>
        {cards.map((card, ci) => {
          // рисуем только соседние карточки — в книге бывает больше сотни разделов
          if (Math.abs(ci - cur) > 2) return <section key={ci} className="azc-card" />
          const i = card.i
          const it = items[i]
          const pre = card.pre !== undefined ? items[card.pre] : null
          const { no, title: t } = splitTitle(it.t)
          const isHadith = it.h !== undefined // отдельный хадис из главы (аль-Бухари, Муслим)
          const key = favBook(cid, bn, i)
          const fav = st.hfav.includes(key)
          const ref = `${col?.name ?? ''}${isHadith ? (it.h ? `, № ${it.h}` : '') : no ? `, ${/^\d/.test(no) ? '№ ' + no : no.toLowerCase()}` : ''}`
          // хадис без перевода — арабский текст показываем всегда
          const showAr = (st.hdAr || it.ru.length === 0) && it.ar.length > 0
          const preAr = !!pre && st.hdAr && pre.ar.length > 0
          // первый хадис главы (или вступление главы без хадиса) — название главы крупно; следующие хадисы главы — мелкой строкой
          const firstOfChapter = byBooks && items[(card.pre ?? i) - 1]?.t !== it.t
          const bigHead = byBooks && (!!pre || firstOfChapter || !isHadith)
          return (
            <section key={ci} className="azc-card">
              <article className="hdk-body">
                <div className="hdk-content">
                <div className="hd-card-h">
                  {isHadith ? <span className="hd-no">{it.h ? tx('Хадис № {h}', { h: it.h }) : tx('Другая версия')}</span>
                    : no ? <span className="hd-no">{no}</span> : <span className="hd-count">{tx('{n} из {cards}', { n: ci + 1, cards: cards.length })}</span>}
                  <div className="hd-acts">
                    {(isHadith || cid === 'riyad' || cid === 'nawawi') && <ChainButton cid={cid} bn={bn} i={i} label={ref} />}
                    <button className={fav ? 'on' : ''} onClick={() => { haptic.tap(); st.toggleHadithFav(key) }} aria-label={fav ? tx('Убрать из избранного') : tx('В избранное')}>
                      <Icon id="bookmark" />
                    </button>
                    {it.ru.length > 0 && (isHadith || /^\d/.test(no)) && <HifzAddBtn hadithRef={key} suggest={isHadith ? (t ? tx('из главы «{t}»', { t }) : '') : t} />}
                    <button onClick={() => shareText(shareBody(isHadith ? '' : t, it.ru.join('\n\n'), ref))} aria-label={tx('Поделиться')}><Icon id="share" /></button>
                  </div>
                </div>
                {bigHead ? (
                  // название главы; вступление главы (аяты, слова аль-Бухари) — затем сам хадис
                  <>
                    <BabHead no={isHadith ? no : ''} t={t} />
                    {pre && preAr && <ArParas paras={pre.ar} />}
                    {pre && preAr && pre.ru.length > 0 && <div className="azc-divider"><span>۞</span></div>}
                    {pre && pre.ru.length > 0 && <RuParas paras={pre.ru} hadith={false} />}
                    {pre && <div className="hd-sub-no">{tx('Хадис №')}{' '}{it.h}</div>}
                  </>
                ) : isHadith ? (t || no) && <div className="hd-bab">{no}{no && ' · '}{t || (currentLang() === 'ru' && <span className="hd-untitled">{tx('без названия')}</span>)}</div> : t && <h3 className="hd-title">{t}</h3>}
                {showAr && <ArParas paras={it.ar} />}
                {showAr && it.ru.length > 0 && <div className="azc-divider"><span>۞</span></div>}
                {it.ru.length > 0 ? <RuParas paras={it.ru} hadith={sharkasi ? false : isHadith || undefined} /> : currentLang() !== 'ar' && (currentLang() === 'ru' || isHadith || /^\d/.test(no)) && <p className="hd-src">{currentLang() === 'ru' ? tx('Перевода на русский пока нет') : tx('Перевода на ваш язык пока нет')}</p>}
                {HD_EXPLAIN && st.hdExplain && it.ru.length > 0 && <ExplainBtn cid={cid} bn={bn} i={i} />}
                {isHadith && <ChainNote cid={cid} bn={bn} i={i} />}
                </div>
                {/* листание карточек — закреплено внизу карточки */}
                {cards.length > 1 && (
                  <div className="hdk-pager">
                    <button disabled={ci === 0} onClick={() => goCard(ci - 1)} aria-label={tx('Предыдущий хадис')}><Icon id="back" /></button>
                    <span>{ci + 1} / {cards.length}</span>
                    <button disabled={ci >= cards.length - 1} onClick={() => goCard(ci + 1)} aria-label={tx('Следующий хадис')}><Icon id="right" /></button>
                  </div>
                )}
                {/* соседние книги — видны, когда карточка прокручена до конца */}
                {!single && (prev || next) && (
                  <div className="hdk-books">
                    {prev && (
                      <button onClick={() => goBook(prev)}>
                        <Icon id="back" />
                        <div><small>{tx('Предыдущая {bookWord}', { bookWord })}</small><b>{prev.title}</b></div>
                      </button>
                    )}
                    {next && (
                      <button className="next" onClick={() => goBook(next)}>
                        <div><small>{tx('Следующая {bookWord}', { bookWord })}</small><b>{next.title}</b></div>
                        <Icon id="right" />
                      </button>
                    )}
                  </div>
                )}
              </article>
            </section>
          )
        })}
      </div>

      {settings && <HadithSettings onClose={() => setSettings(false)} />}
      <Tour id="hadith-book" ready={items.length > 0} steps={[
        { el: '.hd-acts', title: tx('Действия с хадисом'), text: tx('Закладка — в избранное. Значок мозга — добавить хадис в свой набор для заучивания. Стрелка — поделиться.') },
        { el: '.hdk-pager', title: tx('Листание'), text: tx('Кнопки внизу или свайп вбок — к соседнему хадису.') },
        { el: `[aria-label="${tx('Настройки текста')}"]`, title: tx('Настройки текста'), text: tx('Показать арабский текст, выбрать шрифт и размер.') },
        { v: 1, title: tx('Цепочка передатчиков'), text: tx('У хадисов аль-Бухари, Муслима, ан-Навави и «Рияд ас-Салихин» есть кнопка «Цепочка» (или «Сподвижник»): имена передатчиков, оценка и слова учёных о каждом.') },
      ]} />
    </div>
  )
}

/** Название главы на карточке. Длинное (у аль-Бухари в название главы входят аяты) — сокращено, полностью — по нажатию */
function BabHead({ no, t }: { no: string; t: string }) {
  const [full, setFull] = useState(false)
  const LIMIT = 150
  const long = t.length > LIMIT + 30
  // режем по границе слова, предпочтительно перед цитатой аята
  const cut = long ? t.slice(0, LIMIT).replace(/\s+\S*$/, '').replace(/[\s,:;«(—–-]+$/, '') + '…' : t
  return (
    <div className="hd-bab-h">
      {no && <small>{no}</small>}
      {/* глава без названия (у аль-Бухари бывает просто «باب») — только номер */}
      {t && <b dir="auto">{full ? t : cut}</b>}
      {long && <button className="hd-bab-more" onClick={() => setFull(!full)}>{full ? tx('Свернуть') : tx('Название полностью')}</button>}
    </div>
  )
}

/** Список перед карточками: главы (бабы) книги с числом хадисов — или сами хадисы главы по названиям */
function ChapterList({ cid, bn, book, title, sub, range, byChapters }: { cid: string; bn: number; book: HBookData | null; title: string; sub: string; range?: string; byChapters: boolean }) {
  const nav = useNavigate()
  const screen = useRef<HTMLDivElement>(null)
  const memKey = `${cid}/${bn}`
  useLayoutEffect(() => { if (book && screen.current) screen.current.scrollTop = listMemory.get(memKey) ?? 0 }, [book])
  const chapters: { t: string; first: number; count: number }[] = []
  book?.items.forEach((it, i) => {
    const last = chapters[chapters.length - 1]
    if (byChapters && last && last.t === it.t) { if (it.h !== undefined) last.count++ }
    else chapters.push({ t: it.t, first: i, count: it.h !== undefined ? 1 : 0 })
  })
  // хадисы главы — строки с номером; вступление главы (аяты) — без номера
  const numOf = (c: { t: string; first: number }) => (cid === 'nawawi' ? String(c.first + 1) : splitTitle(c.t).no) // у ан-Навави номера нет в названии
  const hadiths = chapters.filter((c) => /^\d/.test(numOf(c))).length
  return (
    <div className="screen hdb" ref={screen} onScroll={(e) => listMemory.set(memKey, e.currentTarget.scrollTop)}>
      <div className="hdb-top">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={tx('Назад')}><Icon id="back" /></button>
        <div className="ttl"><b>{title}</b><span>{sub}{range ? tx(' · хадисы {range}', { range }) : ''}</span></div>
        <span style={{ width: 44 }} />
      </div>
      {!book && <div className="loading">{tx('Загрузка…')}</div>}
      {book && (
        <div className="hd-cover">
          {book.ar && <div className="hd-cover-ar small">{book.ar.replace(/^[٠-٩\d]+\s*[-–]\s*/, '')}</div>}
          <span>{byChapters ? `${chapters.length} ${plural(chapters.length, 'глава', 'главы', 'глав')}` : `${hadiths} ${plural(hadiths, 'хадис', 'хадиса', 'хадисов')}`}{range ? ` · № ${range}` : ''}</span>
        </div>
      )}
      {chapters.map((c) => {
        const { title: t } = splitTitle(c.t)
        const no = numOf(c)
        return (
          <button key={c.first} className="hd-book" onClick={() => nav(`/hadith/c/${cid}/${bn}?i=${c.first}`)}>
            <div className="num-badge"><span>{no.replace(/^\D+/, '') || '•'}</span></div>
            <div className="t">
              {/* на других языках у многих глав нет названия (русские не показываем) — пишем «Глава N» */}
              {t ? <b dir="auto">{t}</b> : currentLang() === 'ru' || !/\d/.test(no) ? <b className="hd-untitled">{tx('Без названия')}</b> : <b>{cid === 'riyad' ? tx('Хадис № {h}', { h: no.replace(/^\D+/, '') }) : tx('Глава {n}', { n: no.replace(/^\D+/, '') })}</b>}
              {c.count > 0 && <span>{c.count} {plural(c.count, 'хадис', 'хадиса', 'хадисов')}</span>}
            </div>
            <Icon id="right" className="icon chev-s" />
          </button>
        )
      })}
      <TabBar />
    </div>
  )
}

/** «Объяснение» — если этот хадис есть в энциклопедии HadeethEnc (там к каждому хадису разъяснение) */
function ExplainBtn({ cid, bn, i }: { cid: string; bn: number; i: number }) {
  const nav = useNavigate()
  const [id, setId] = useState<number | null>(null)
  useEffect(() => { let live = true; setId(null); void encOfBook(cid, bn, i).then((x) => live && setId(x)).catch(() => {}); return () => { live = false } }, [cid, bn, i])
  if (id === null) return null
  return <button className="hd-explain" onClick={() => { haptic.tap(); nav(`/hadith/e/${id}`) }}><Icon id="info" />{tx('Объяснение')}</button>
}
