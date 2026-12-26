import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../../components/Icon'
import { Sheet } from '../../../components/ui'
import { ayahText, loadSurah, loadTafsirOf, loadTranslationOf, tafsirFor, type Ayah, type Surah } from '../../../lib/data'
import { haptic } from '../../../lib/telegram'
import { useStore } from '../../../store/settings'
import { QpcText } from '../views'
import { TafsirText } from '../TafsirText'
import { AsbabBlock } from '../Asbab'
import { KulievBlock, SajdaBlock } from '../Kuliev'
import { AyahConcepts } from './AyahConcepts'
import { AyahBlocksSheet } from './AyahBlocksSheet'
import { WORD_PARSE } from '../../../store/wordSheet'
import { LearnMenu } from './LearnMenu'
import { ShareAyahSheet } from './ShareAyahSheet'
import { TAFSIRS, TRANSLATIONS, tafsirById, translationById } from '../../../lib/translations'
import { SourcePager } from './SourcePager'

const QURTUBI_RU = new Set([16, 17, 18, 19, 36])
import { useScrollThumb } from '../../../hooks/useScrollThumb'
import { t as tx } from '../../../i18n'

// какой перевод и тафсир листали в окне аята последними — при следующем открытии окна показываем их же
let lastTr: string | null = null
let lastTf: string | null = null
/** Источники того же языка, что и выбранный; выбранный — первым */
const sameLang = <T extends { id: string; lang: string }>(list: T[], cur: T) => [cur, ...list.filter((x) => x.lang === cur.lang && x.id !== cur.id)]

/** Окно аята: арабский текст, перевод, тафсир. Свайп вбок по тексту аята — другой аят, по переводу или тафсиру — другой перевод/тафсир. */
export function AyahSheet({ surah, ayah, onClose, onPlay, onAyah }: {
  surah: Surah; ayah: number; onClose: () => void; onPlay: (s: number, a: number) => void
  /** аят сменился (листают тафсир) — чтобы страница под окном перелистнулась следом */
  onAyah?: (s: number, a: number, page: number) => void
}) {
  const st = useStore()
  const [ayahs, setAyahs] = useState<Ayah[] | null>(null)
  const [tfS, setTfS] = useState<{ k: string; d: Record<string, string> | null } | null>(null)
  const [cur, setCur] = useState(ayah)
  const [slide, setSlide] = useState<'' | 'l' | 'r'>('')
  const bodyRef = useRef<HTMLDivElement>(null)
  const [learnMenu, setLearnMenu] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [blocksOpen, setBlocksOpen] = useState(false) // шестерёнка: что показывать в окне
  const learnPress = useRef<ReturnType<typeof setTimeout>>(undefined)
  const learnLong = useRef(false)
  const trList = sameLang(TRANSLATIONS, translationById(st.translation))
  // аль-Куртуби на русском есть только для сур 16–19 и 36 — в других сурах его в листании нет
  const tfList = sameLang(TAFSIRS, tafsirById(st.tafsir)).filter((x) => x.id !== 'ru_qurtubi' || QURTUBI_RU.has(surah.id))
  const [trI, setTrI] = useState(() => Math.max(0, trList.findIndex((x) => x.id === lastTr)))
  const [tfI, setTfI] = useState(() => Math.max(0, tfList.findIndex((x) => x.id === lastTf)))
  const trId = trList[trI]?.id ?? st.translation
  const tfId = tfList[tfI]?.id ?? st.tafsir
  // текст тафсира только «свой»: пока грузится новый — undefined (без мелькания прежнего)
  const tf = tfS && tfS.k === tfId + ':' + surah.id ? tfS.d : undefined
  const [trS, setTrS] = useState<{ k: string; d: string[] } | null>(null)
  const trTexts = trS && trS.k === trId + ':' + surah.id ? trS.d : null // другой перевод (не выбранный в настройках)
  useEffect(() => { loadSurah(surah.id).then(setAyahs) }, [surah])
  useEffect(() => {
    lastTf = tfId
    let live = true
    const k = tfId + ':' + surah.id
    loadTafsirOf(tfId, surah.id).then((d) => live && setTfS({ k, d })).catch(() => live && setTfS({ k, d: null }))
    return () => { live = false }
  }, [surah, tfId])
  useEffect(() => {
    lastTr = trId
    if (trId === st.translation) return
    let live = true
    const k = trId + ':' + surah.id
    loadTranslationOf(trId, surah.id).then((d) => live && setTrS({ k, d })).catch(() => {})
    return () => { live = false }
  }, [surah, trId, st.translation])

  const a = ayahs?.[cur - 1]
  const t = tf ? tafsirFor(tf, cur, surah.ayahs) : null
  // перешли на другую страницу мусхафа — заметная вибрация и перелистывание страницы под окном
  const lastPage = useRef<number | null>(null)
  useEffect(() => {
    if (!a) return
    const first = lastPage.current === null
    if (!first && lastPage.current !== a.p) haptic.page('quran')
    lastPage.current = a.p
    if (!first) onAyah?.(surah.id, cur, a.p) // при открытии окна текст под ним не двигаем
  }, [a])
  const key = `${surah.id}:${cur}`
  const marked = st.bookmarks.includes(key)
  const nav = useNavigate()
  const go = (n: number, dir: 'l' | 'r') => {
    if (n < 1 || n > surah.ayahs) return
    setSlide(dir); setCur(n)
    bodyRef.current?.scrollTo({ top: 0 })
    setTimeout(() => setSlide(''), 250)
  }
  const goRef = useRef({ next: () => {}, prev: () => {} })
  goRef.current = { next: () => go(cur + 1, 'l'), prev: () => go(cur - 1, 'r') }

  // свайп влево — следующий аят, вправо — предыдущий
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    let x = 0, y = 0, skip = false
    // свайп по переводу/тафсиру, у которых есть другие источники, листает их, а не аяты
    const s = (e: TouchEvent) => { x = e.touches[0].clientX; y = e.touches[0].clientY; skip = !!(e.target as HTMLElement).closest('.src-pager[data-multi], .sheet .sheet') }
    const end = (e: TouchEvent) => {
      if (skip) return
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? goRef.current.next() : goRef.current.prev())
    }
    el.addEventListener('touchstart', s, { passive: true })
    el.addEventListener('touchend', end)
    return () => { el.removeEventListener('touchstart', s); el.removeEventListener('touchend', end) }
  }, [])

  const range = t ? (t.from === t.to ? tx('аят {from}', { from: t.from }) : tx('аяты {from}–{to}', { from: t.from, to: t.to })) : ''

  // полоска прокрутки справа (t пересоздаётся на каждой отрисовке — его в зависимости не берём)
  const { bar, barRef, thumbRef, onScroll: onBodyScroll } = useScrollThumb(bodyRef, [a, tf, cur])
  return (
    <Sheet onClose={onClose} tall>
      <div className="sh">
        <div><h3>{tx('{name}, аят {cur}', { name: surah.name, cur })}</h3><span>{tx('{meaning} · {cur} из {ayahs}', { meaning: surah.meaning, cur, ayahs: surah.ayahs })}{a ? tx(' · стр. {p}', { p: a.p }) : ''}</span></div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="xbtn" disabled={cur <= 1} style={{ opacity: cur > 1 ? 1 : .35 }} onClick={() => go(cur - 1, 'r')} aria-label={tx('Предыдущий аят')}><Icon id="back" /></button>
          <button className="xbtn" disabled={cur >= surah.ayahs} style={{ opacity: cur < surah.ayahs ? 1 : .35 }} onClick={() => go(cur + 1, 'l')} aria-label={tx('Следующий аят')}><Icon id="right" /></button>
          <button className="xbtn" onClick={() => setBlocksOpen(true)} aria-label={tx('Что показывать')}><Icon id="gear" /></button>
          <button className="xbtn" data-close onClick={onClose} aria-label={tx('Закрыть')}><Icon id="close" /></button>
        </div>
      </div>
      {bar && (
        <div className="scrollbar" ref={barRef} style={{ top: bar.areaTop, height: bar.areaH }} aria-hidden>
          <i ref={thumbRef} style={{ height: bar.h }} />
        </div>
      )}
      <div className="body" ref={bodyRef} onScroll={(e) => { const b = e.currentTarget; if (b.scrollLeft) b.scrollLeft = 0; onBodyScroll() }}>
        {!a && <div className="loading">{tx('Загрузка…')}</div>}
        {a && (
          <div key={cur} className={'ayah-sheet' + (slide ? ' slide-' + slide : '')}>
            <QpcText page={a.p} glyphs={a.g} text={ayahText(a)} tajweed={st.tajweed} className="as-ar" />
            <div className="as-actions">
              <button onClick={() => onPlay(surah.id, cur)}><Icon id="play" />{tx('Слушать')}</button>
              <button className={marked ? 'on' : ''} onClick={() => { haptic.tap(); st.toggleBookmark(key) }}><Icon id="bookmark" />{marked ? tx('В закладках') : tx('В закладки')}</button>
              {/* нажатие — учить с этого аята; долгое — выбрать: учить сейчас или добавить в «Мой набор» */}
              <button
                onPointerDown={() => { learnLong.current = false; clearTimeout(learnPress.current); learnPress.current = setTimeout(() => { learnLong.current = true; haptic.tap(); setLearnMenu(true) }, 450) }}
                onPointerUp={() => clearTimeout(learnPress.current)} onPointerLeave={() => clearTimeout(learnPress.current)} onPointerCancel={() => clearTimeout(learnPress.current)}
                onContextMenu={(e) => { e.preventDefault(); setLearnMenu(true) }}
                onClick={() => { if (learnLong.current) return; haptic.tap(); nav(`/hifz/quran/learn?s=${surah.id}&a=${cur}`) }}><Icon id="brain" />{tx('Учить')}</button>
              <button onClick={() => { haptic.tap(); setSharing(true) }}><Icon id="share" />{tx('Поделиться')}</button>
            </div>
            <SourcePager count={trList.length} index={trI} onIndex={setTrI} label={tx('Перевод · {n}', { n: trList[trI].name })}>
              <div className="as-tr" dir="auto">{trId === st.translation ? a.tr : trTexts ? (trTexts[cur - 1] || '—') : <span className="loading" style={{ height: 'auto', display: 'inline' }}>{tx('Загрузка…')}</span>}</div>
            </SourcePager>
            {WORD_PARSE && (st.ayahBlocks.topics || st.ayahBlocks.concepts) && <AyahConcepts key={'cn' + key} surah={surah.id} ayah={cur} topics={st.ayahBlocks.topics} concepts={st.ayahBlocks.concepts} />}
            {st.ayahBlocks.story && <AsbabBlock key={key} surah={surah.id} ayah={cur} />}
            <SajdaBlock key={'sj' + key} surah={surah.id} ayah={cur} />
            {st.ayahBlocks.kuliev && <KulievBlock key={'kv' + key} surah={surah.id} ayah={cur} />}
            <SourcePager count={tfList.length} index={tfI} onIndex={setTfI} label={<>{tfList[tfI].name}{range ? ` · ${range}` : ''}</>}>
            {tf === undefined && <div className="loading" style={{ height: 80 }}>{tx('Загрузка…')}</div>}
            {tf !== undefined && !t && <div className="empty">{tfId === 'ru_ibnkathir' ? tx('Эта часть тафсира Ибн Касира на русский пока не переведена. Листните вбок — другой тафсир.') : tx('Для этого аята тафсир не найден')}</div>}
            {t && <div dir="auto"><TafsirText text={t.text} /></div>}
            </SourcePager>
            <div className="as-nav">
              <button disabled={cur <= 1} onClick={() => { haptic.tap(); go(cur - 1, 'r') }}><Icon id="back" />{tx('Предыдущий аят')}</button>
              <button disabled={cur >= surah.ayahs} onClick={() => { haptic.tap(); go(cur + 1, 'l') }}>{tx('Следующий аят')}<Icon id="right" /></button>
            </div>
            <div className="tafsir-hint">{tfList.length > 1 || trList.length > 1 ? tx('Свайп вбок по арабскому тексту — другой аят, по переводу или тафсиру — другой перевод или тафсир') : tx('Свайп влево — следующий аят, вправо — предыдущий')}</div>
          </div>
        )}
      </div>
      {sharing && a && <ShareAyahSheet surah={surah} a={a} onClose={() => setSharing(false)} />}
      {learnMenu && <LearnMenu surah={surah} ayah={cur} onClose={() => setLearnMenu(false)} />}
      {blocksOpen && <AyahBlocksSheet onClose={() => setBlocksOpen(false)} />}
    </Sheet>
  )
}
