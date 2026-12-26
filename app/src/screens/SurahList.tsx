import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { haptic } from '../lib/telegram'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Tour } from '../components/Tour'
import { JuzScrubber } from '../components/JuzScrubber'
import { listenSurah } from '../lib/listen'
import { SurahRow, TabBar } from '../components/ui'
import { plural } from '../lib/plural'
import { useQuranMeta } from '../hooks/useQuranMeta'
import { loadSurah, surahByPage, surahGlyph, TOTAL_PAGES } from '../lib/data'
import { useAsbabIndex } from './reader/Asbab'
import { setStoryMode, useStoryMode, type StoryMode } from '../lib/storyMode'
import { useKulievIndex } from './reader/Kuliev'
import { MODE_LABEL, modeSurahs } from './Stories'
import { useStore } from '../store/settings'
import { learnedSurahs } from '../lib/knownSurahs'
import { t } from '../i18n'
import { AYAH_SEARCH } from '../lib/features'

type Place = 'all' | 'mk' | 'md'

// Запоминаем место в списке, сортировку и фильтр — при возврате из суры список открывается там же
const memory = { top: 0, offset: 0, sort: 'mushaf' as 'mushaf' | 'rev' | 'stories', place: 'all' as Place }

export default function SurahList() {
  const nav = useNavigate()
  const meta = useQuranMeta()
  const ix = useAsbabIndex()
  const kx = useKulievIndex()
  const mode = useStoryMode(!!kx)
  const lastRead = useStore((s) => s.lastRead)
  const storyLast = useStore((s) => s.storyLast)
  const qhifz = useStore((s) => s.qhifz)
  const [sort, setSortState] = useState(memory.sort)
  const [place, setPlaceState] = useState<Place>(memory.place)
  const [query, setQuery] = useState<string | null>(null)
  const screen = useRef<HTMLDivElement>(null)
  const sub = useRef<HTMLDivElement>(null)
  const lastTop = useRef(0)
  const wrap = useRef<HTMLDivElement>(null)
  const offset = useRef(0) // на сколько пикселей уехал верхний блок
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const scrubbing = useRef(false) // бегунок джузов зажат — верхний блок остаётся спрятанным при любой прокрутке
  const [modeMenu, setModeMenu] = useState(false)
  const press = useRef<ReturnType<typeof setTimeout>>(undefined)
  const longPressed = useRef(false)
  const setSort = (v: typeof sort) => { memory.sort = v; setSortState(v) }
  const setPlace = (v: Place) => { memory.place = v; setPlaceState(v) }

  const learnedSet = useMemo(() => new Set(meta ? learnedSurahs(qhifz, meta.surahs) : []), [qhifz, meta]) // заученные суры — с отметкой
  const list = useMemo(() => {
    if (!meta) return []
    let l = meta.surahs.filter((s) => place === 'all' || (place === 'mk') === s.mk)
    if (sort === 'stories') { const has = new Set(modeSurahs(ix, kx, mode)); l = l.filter((s) => has.has(s.id)) }
    if (query) {
      const q = query.trim().toLowerCase().replace(/[-\s]/g, '')
      l = l.filter((s) => String(s.id) === q || s.name.toLowerCase().replace(/[-\s]/g, '').includes(q) || s.meaning.toLowerCase().includes(q))
    }
    return sort === 'rev' ? [...l].sort((a, b) => a.rev - b.rev) : l
  }, [meta, sort, place, query, ix, kx, mode])

  // «73:14», «73 14», «73-14», «73/14», «73,14», «73.14», «73;14», «Бакара 255» — сразу к аяту
  const ayahRef = useMemo(() => {
    if (!AYAH_SEARCH || !meta || !query) return null
    const m = query.trim().match(/^(.+?)\s*[:;,./\|\s\-–—]\s*(\d{1,3})$/)
    if (!m) return null
    const a = Number(m[2]), head = m[1].trim()
    let sura = /^\d{1,3}$/.test(head) ? meta.surahs.find((x) => x.id === Number(head)) : undefined
    if (!sura && !/^\d+$/.test(head)) {
      const q = head.toLowerCase().replace(/[-\s']/g, '')
      const hits = meta.surahs.filter((x) => x.name.toLowerCase().replace(/[-\s']/g, '').includes(q))
      sura = hits.find((x) => x.name.toLowerCase().replace(/[-\s']/g, '').replace(/^(аль|ан|ат|ар|аз|ас|аш|ад)/, '') === q.replace(/^(аль|ан|ат|ар|аз|ас|аш|ад)/, '')) ?? (hits.length === 1 ? hits[0] : undefined)
    }
    if (!sura) return null
    return { s: sura, a, ok: a >= 1 && a <= sura.ayahs }
  }, [meta, query])

  // поиск числом: страница мусхафа 1–604
  const num = query && /^\d{1,3}$/.test(query.trim()) ? Number(query.trim()) : 0
  const page = num >= 1 && num <= TOTAL_PAGES ? num : 0
  // открываем на первом аяте этой страницы — так и режим «Сура» прокрутит куда нужно
  async function openPage(p: number) {
    const s = surahByPage(meta!.surahs, p)
    const ayahs = await loadSurah(s.id)
    const a = ayahs.find((x) => x.p >= p) ?? ayahs[0]
    nav(`/read/${s.id}?a=${a.n}&p=${p}`)
  }

  // сдвинуть верхний блок (anim — плавно доехать, иначе строго за пальцем)
  function apply(v: number, anim = false) {
    const w = wrap.current, inner = sub.current
    if (!w) return
    offset.current = v
    memory.offset = v
    const h = inner?.offsetHeight ?? 0
    w.style.transition = anim ? 'transform .28s cubic-bezier(.22, 1, .36, 1)' : 'none'
    w.style.transform = v ? `translateY(${-v}px)` : ''
    if (inner) {
      inner.style.transition = anim ? 'opacity .28s ease' : 'none'
      inner.style.opacity = h ? String(1 - Math.min(1, v / h) * 0.9) : '1'
      inner.style.pointerEvents = v > h / 2 ? 'none' : ''
    }
  }

  // вернуться на то же место, когда список отрисован
  useLayoutEffect(() => {
    if (meta && screen.current && memory.top) {
      screen.current.scrollTop = memory.top
      lastTop.current = memory.top
      apply(memory.offset)
    }
  }, [meta])

  // верхний блок двигается вместе с пальцем: вниз — уезжает, вверх — выезжает обратно
  function onScroll() {
    const el = screen.current!
    // «пружина» iOS у верхнего/нижнего края — не учитываем
    const max = el.scrollHeight - el.clientHeight
    const top = Math.min(max, Math.max(0, el.scrollTop))
    memory.top = top
    const d = top - lastTop.current
    lastTop.current = top
    if (query !== null) return
    const h = sub.current?.offsetHeight ?? 0
    if (scrubbing.current) { apply(top <= 0 ? 0 : h); return }
    const v = Math.min(h, Math.max(0, offset.current + d))
    apply(top <= 0 ? 0 : v)
    // палец остановился на полпути — мягко доводим до открытого или закрытого положения
    clearTimeout(settle.current)
    settle.current = setTimeout(() => {
      const cur = offset.current
      if (cur > 0 && cur < h) {
        const target = cur > h / 2 && lastTop.current > h ? h : 0
        apply(target, true)
      }
    }, 140)
  }

  // во вкладке «Истории» считаем только суры, у которых есть истории
  const storyIds = new Set(modeSurahs(ix, kx, mode))
  const pool = meta ? meta.surahs.filter((s) => sort !== 'stories' || storyIds.has(s.id)) : []
  const counts = meta ? { all: pool.length, mk: pool.filter((s) => s.mk).length, md: pool.filter((s) => !s.mk).length } : { all: 114, mk: 0, md: 0 }
  const last = lastRead && meta ? meta.surahs[lastRead.s - 1] : null
  const lastStory = storyLast && meta ? meta.surahs[storyLast.s - 1] : null

  return (
    <div className="screen sl" ref={screen} onScroll={onScroll}>
      <div className="sticky-title">
        {query === null ? <h1>{t('Коран')}</h1> : (
          <div className="search" style={{ flex: 1, margin: '0 12px 0 0' }}>
            <Icon id="search" />
            <input autoFocus placeholder={t(AYAH_SEARCH ? 'Сура, страница или аят (73:14)' : 'Сура или номер страницы')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        )}
        <div className="sl-right">
          {query === null && <button className="sl-learn" onClick={() => { haptic.tap(); nav('/hifz/quran') }} aria-label={t('Заучивание')}><Icon id="brain" />{t('Учить')}</button>}
          <button className="icon-btn" onClick={() => setQuery(query === null ? '' : null)} aria-label={t('Поиск')}>
            <Icon id={query === null ? 'search' : 'close'} />
          </button>
        </div>
      </div>

      {/* блок под заголовком «прилипает» и при прокрутке вниз уезжает под заголовок (без скачков списка) */}
      <div className="sl-sub" ref={wrap}>
        {query === null && (
          <div ref={sub} className="sl-sub-inner">
            {sort === 'stories' ? (
              // во вкладке «Истории» — своё место чтения, по историям аятов
              <button className="continue" onClick={() => nav(storyLast ? `/stories/${storyLast.s}?a=${storyLast.a}` : `/stories/${modeSurahs(ix, kx, mode)[0] ?? 1}`)}>
                <div className="t">
                  <b>{lastStory ? t('Продолжить чтение') : t('Начать чтение')}</b>
                  <span>{lastStory && storyLast ? t('{name} · аят {a}', { name: lastStory.name, a: storyLast.a }) : mode === 'kv' ? t('Комментарии с первой суры') : mode === 'st' ? t('Истории аятов с первой суры') : t('Истории и комментарии с первой суры')}</span>
                </div>
                <div className="go"><Icon id="play" /></div>
              </button>
            ) : (
              <button className="continue" onClick={() => (lastRead ? nav(`/read/${lastRead.s}?a=${lastRead.a}&hl=1`) : nav('/read/1'))}>
                <div className="t">
                  <b>{last ? t('Продолжить чтение') : t('Начать чтение')}</b>
                  <span>{last && lastRead ? t('{name} · аят {a} · стр. {p}', { name: last.name, a: lastRead.a, p: lastRead.p }) : t('Аль-Фатиха · стр. 1')}</span>
                </div>
                <div className="go"><Icon id="play" /></div>
              </button>
            )}
            <div className="sortseg">
              <button className={sort === 'mushaf' ? 'on' : ''} onClick={() => setSort('mushaf')}>{t('По порядку')}</button>
              <button className={sort === 'rev' ? 'on' : ''} onClick={() => setSort('rev')}>{t('По ниспосланию')}</button>
              <button className={sort === 'stories' ? 'on' : ''}
                onPointerDown={() => { longPressed.current = false; if (kx) press.current = setTimeout(() => { longPressed.current = true; haptic.tap(); setModeMenu(true) }, 450) }}
                onPointerUp={() => clearTimeout(press.current)} onPointerLeave={() => clearTimeout(press.current)} onPointerCancel={() => clearTimeout(press.current)}
                onContextMenu={(e) => { e.preventDefault(); if (kx) setModeMenu(true) }}
                onClick={() => { if (longPressed.current) return; if (sort === 'stories' && kx) setModeMenu(true); else setSort('stories') }}>{t('Истории')}{sort === 'stories' && kx && <Icon id="up" className="icon modechev" />}
              </button>
              {modeMenu && kx && (
                <>
                  <div className="modemenu-bg" onClick={() => setModeMenu(false)} />
                  <div className="modemenu">
                    {(['all', 'st', 'kv'] as StoryMode[]).map((m) => (
                      <button key={m} className={mode === m ? 'on' : ''} onClick={() => { haptic.tap(); setStoryMode(m); setSort('stories'); setModeMenu(false) }}>
                        {MODE_LABEL[m]}{mode === m && <Icon id="check" className="icon" />}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        <div className="sl-chips">
          <button className={'chip' + (place === 'all' ? ' on' : '')} onClick={() => setPlace('all')}>{t('Все')}{' '}<i>{counts.all}</i></button>
          <button className={'chip' + (place === 'mk' ? ' on' : '')} onClick={() => setPlace('mk')}>{t('Мекканские')}{' '}<i>{counts.mk}</i></button>
          <button className={'chip' + (place === 'md' ? ' on' : '')} onClick={() => setPlace('md')}>{t('Мединские')}{' '}<i>{counts.md}</i></button>
        </div>
      </div>

      {!meta && <div className="loading">{t('Загрузка…')}</div>}
      {/* число 1–604 — это и страница мусхафа: она первой строкой, а сура с этим номером (до 114) — ниже */}
      {meta && page > 0 && (
        <button className="jrow" onClick={() => openPage(page)}>
          <div className="num-badge"><span>{page}</span></div>
          <b>{t('Страница {page}', { page })}</b><span>{surahByPage(meta.surahs, page).name}</span>
        </button>
      )}
      {ayahRef && (ayahRef.ok ? (
        <button className="jrow" onClick={() => { haptic.tap(); nav(`/read/${ayahRef.s.id}?a=${ayahRef.a}&from=link`) }}>
          <div className="num-badge"><span>{ayahRef.s.id}</span></div>
          <b>{t('Аят {s}:{a}', { s: ayahRef.s.id, a: ayahRef.a })}</b><span>{ayahRef.s.name}</span>
        </button>
      ) : <div className="empty">{t('В суре «{name}» {n} аятов', { name: ayahRef.s.name, n: ayahRef.s.ayahs })}</div>)}
      {meta && list.length === 0 && !page && !ayahRef && <div className="empty">{t('Ничего не найдено')}</div>}
      {sort !== 'stories' && list.map((s) => (
        <SurahRow key={s.id} s={s} sort={sort} current={lastRead?.s === s.id} learned={learnedSet.has(s.id)} onClick={() => nav(`/read/${s.id}`)} onPlay={() => { haptic.tap(); listenSurah(meta!.surahs, s.id) }} />
      ))}
      {/* «Истории»: только суры, у которых есть истории ниспослания, — читать их подряд */}
      {sort === 'stories' && list.map((s) => {
        const n = mode === 'kv' ? 0 : ix?.n?.[s.id] ?? 0
        const w = mode === 'kv' ? 0 : ix?.w?.[s.id] ?? 0
        const k = mode === 'st' ? 0 : kx?.s[s.id]?.n.length ?? 0
        const parts = [
          n ? `${n} ${plural(n, 'история', 'истории', 'историй')}` : '',
          w ? t('история суры') : '',
          k ? `${k} ${plural(k, 'комментарий', 'комментария', 'комментариев')}` : (mode !== 'st' && kx?.s[s.id]?.intro ? t('вступление') : ''),
        ].filter(Boolean)
        return (
          <button key={s.id} className="srow" onClick={() => nav(`/stories/${s.id}`)}>
            <div className="num-badge"><span>{s.id}</span></div>
            <div className="t">
              <b>{s.name}</b>
              <span>{parts.join(' · ')}</span>
            </div>
            <div className="r">
              <span className="sname">{surahGlyph(s.id)}</span>
              <span className={'tag ' + (s.mk ? 'mk' : 'md')}>{s.mk ? t('Мекканская') : t('Мединская')}</span>
            </div>
          </button>
        )
      })}
      <TabBar />
      {meta && <JuzScrubber scroll={screen} surahs={list} juzPages={meta.juzPages} enabled={sort === 'mushaf' && query === null} onHold={(on) => { scrubbing.current = on; if (on && (screen.current?.scrollTop ?? 0) > 0) apply(sub.current?.offsetHeight ?? 0, true) }} />}
      {query === null && <Tour id="quran" ready={!!meta} steps={[
        { el: '.sl .continue', title: t('Продолжить чтение'), text: t('Открывает Коран там, где вы остановились.') },
        { el: '.sl .sortseg', title: t('Порядок сур'), text: t('По порядку мусхафа или по ниспосланию. «Истории» — читать подряд истории ниспослания и комментарии. Зажмите эту кнопку (или нажмите на неё ещё раз) — можно выбрать: всё вместе, только истории или только комментарии.') },
        { el: '.sl .sticky-title .icon-btn', title: t('Поиск'), text: t('Найдите суру по названию или номеру. Введите число — откроется и страница мусхафа с этим номером.') },
        { el: '.sl-chips', title: t('Мекканские и мединские'), text: t('Показать только суры, ниспосланные в Мекке или в Медине.') },
        ...(AYAH_SEARCH ? [{ v: 2, el: '.sl .sticky-title .icon-btn', title: t('Поиск аята'), text: t('Введите номер аята — «2:255», «2-255» или «Бакара 255» — и он сразу откроется.') }] : []),
        { v: 1, el: '.sl-learn', title: t('Заучивание Корана'), text: t('Приложение само даёт несколько новых аятов в день, а выученное возвращает на повтор. Можно учить 30-й джуз, суры для намаза, аят аль-Курси или любую суру. Заучивание есть и в окне аята: кнопка «Учить».') },
      ]} />}
    </div>
  )
}

