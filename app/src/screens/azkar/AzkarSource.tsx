import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { loadBook, loadEnc } from '../../lib/hadith'
import { hadithFontCss } from '../../lib/arabicFont'
import { useStore } from '../../store/settings'
import { ArParas, RuParas } from '../hadith/HadithText'
import { loadAzkarHadith, refRu, type AzkarHadith } from '../../lib/azkarRef'
import { currentLang, t } from '../../i18n'
import { haptic } from '../../lib/telegram'

const NAMES = { bukhari: 'Сахих аль-Бухари', muslim: 'Сахих Муслима', riyad: 'Сады праведных', nawawi: '40 хадисов ан-Навави', enc: 'Энциклопедия хадисов' } as const

interface Shown { link: AzkarHadith; ru: string[]; ar: string[]; note?: string; path: string }

async function load(link: AzkarHadith): Promise<Shown | null> {
  if (link.c === 'enc') {
    const h = await loadEnc(link.id!).catch(() => null)
    return h ? { link, ru: (h.ru ?? '').split(/\n+/), ar: [h.ar ?? ''].filter(Boolean), note: [h.src, h.grade].filter(Boolean).join(' · '), path: `/hadith/e/${link.id}` } : null
  }
  const book = await loadBook(link.c, link.b!).catch(() => null)
  const h = book?.items?.[link.i!]
  return h ? { link, ru: [h.ru ?? []].flat(), ar: [h.ar ?? []].flat(), path: `/hadith/c/${link.c}/${link.b}?i=${link.i}` } : null
}

/** Источник азкара под карточкой. Если эти слова есть в хадисах приложения — по нажатию открывается окно с хадисом. */
export function AzkarSource({ id, refText }: { id: number; refText: string }) {
  const ru = currentLang() === 'ru'
  const [links, setLinks] = useState<AzkarHadith[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => { let on = true; if (ru) loadAzkarHadith().then((all) => on && setLinks(all[String(id)] ?? [])).catch(() => {}); return () => { on = false } }, [id, ru])
  const text = t('Источник: {ref}', { ref: ru ? refRu(refText) : refText })
  if (!links.length) return <div className="azc-ref">{text}</div>
  return (
    <>
      <button className="azc-ref link" onClick={() => { haptic.tap(); setOpen(true) }}><span>{text}</span></button>
      {open && <HadithSheet links={links} onClose={() => setOpen(false)} />}
    </>
  )
}

function HadithSheet({ links, onClose }: { links: AzkarHadith[]; onClose: () => void }) {
  const nav = useNavigate()
  const [list, setList] = useState<Shown[] | null>(null)
  const [cur, setCur] = useState(0)
  useEffect(() => { Promise.all(links.map(load)).then((x) => setList(x.filter((s): s is Shown => !!s))) }, [links])
  const h = list?.[cur]
  const st = useStore()
  const name = (s: Shown) => t(NAMES[s.link.c])
  // те же шрифты и оформление, что в разделе хадисов; арабский — шрифтом мусхафа (Хафс)
  const vars = { ['--hd-ar' as string]: st.hdArSize + 'px', ['--hd-tr' as string]: st.hdTrSize + 'px', ['--az-font' as string]: hadithFontCss('hafs') }
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={t('Хадис')} sub={h ? name(h) : undefined} onClose={onClose} />
      <div className="azs" style={vars}>
        {!list && <div className="loading">{t('Загрузка…')}</div>}
        {list && !h && <div className="empty">{t('Не удалось загрузить хадис. Проверьте интернет.')}</div>}
        {list && list.length > 1 && (
          <div className="azs-tabs">{list.map((s, i) => <button key={i} className={i === cur ? 'on' : ''} onClick={() => { haptic.tick(); setCur(i) }}>{t(NAMES[s.link.c])}</button>)}</div>
        )}
        {h && (
          <>
            {/* листается сама карточка — края всегда скруглены */}
            <article className="body azs-card" key={cur}>
              {h.link.h && <div className="hd-card-h"><span className="hd-no">{t('Хадис № {h}', { h: h.link.h })}</span></div>}
              {h.ar.length > 0 && <ArParas paras={h.ar} font="hafs" />}
              {h.ar.length > 0 && h.ru.length > 0 && <div className="azc-divider"><span>۞</span></div>}
              <RuParas paras={h.ru} hadith={h.link.c === 'riyad' || h.link.c === 'nawawi' ? undefined : true} />
              {h.note && <p className="hd-src">{h.note}</p>}
            </article>
            <button className="bigbtn" onClick={() => { haptic.tap(); nav(h.path) }}>{t('Открыть в разделе хадисов')}<Icon id="right" /></button>
          </>
        )}
      </div>
    </Sheet>
  )
}
