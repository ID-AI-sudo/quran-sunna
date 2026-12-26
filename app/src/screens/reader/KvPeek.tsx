import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { create } from 'zustand'
import { loadKulievSurah, loadSurah, loadSurahs, type KulievSurah } from '../../lib/data'
import { haptic } from '../../lib/telegram'
import type { Ayah, Surah } from '../../types/quran'
import { Icon } from '../../components/Icon'
import { Sheet, SheetHead } from '../../components/ui'
import { KvNote } from './KvFormat'
import { t } from '../../i18n'

/**
 * «См. комментарий к 4:46» / «См. первый комментарий к суре «Ат-Тауба»» в комментариях Кулиева — ссылка:
 * окно поверх текущего экрана с тем комментарием (как предпросмотр в Телеграме). a = null — вступление к суре.
 */
type P = { s: number; a: number | null } | null
export const useKvPeek = create<{ p: P; open: (s: number, a: number | null) => void; close: () => void }>((set) => ({
  p: null,
  open: (s, a) => set({ p: { s, a } }),
  close: () => set({ p: null }),
}))

// «Ат-Тауба» → «таубa»: без артикля, дефисов и регистра — названия у Кулиева и в списке сур пишутся чуть по-разному
const norm = (n: string) => n.toLowerCase().replace(/ё/g, 'е').replace(/^(аль|ас|ат|ад|ан|ар|аз|аш|уль)-/, '').replace(/[-‘’ʼ'\s]/g, '')
let surahList: Surah[] | null = null
/** Номер суры по названию (или null) */
export const surahByName = (name: string) => surahList?.find((x) => norm(x.name) === norm(name))?.id ?? null
loadSurahs().then((l) => { surahList = l }).catch(() => {})

export function KvPeek() {
  const p = useKvPeek((x) => x.p)
  const close = useKvPeek((x) => x.close)
  const loc = useLocation()
  useEffect(() => { useKvPeek.getState().close() }, [loc.pathname]) // ушли на другой экран — окно не тащим за собой
  if (!p) return null
  return <KvPeekSheet key={`${p.s}:${p.a}`} s={p.s} a={p.a} onClose={close} />
}

function KvPeekSheet({ s, a, onClose }: { s: number; a: number | null; onClose: () => void }) {
  const nav = useNavigate()
  const [kv, setKv] = useState<KulievSurah | null | undefined>(undefined)
  const [ayah, setAyah] = useState<Ayah | null>(null)
  const surah = surahList?.find((x) => x.id === s)
  useEffect(() => {
    loadKulievSurah(s).then(setKv).catch(() => setKv(null))
    if (a) loadSurah(s).then((l) => setAyah(l.find((x) => +x.n === a) ?? null)).catch(() => {})
  }, [s, a])
  const notes = kv ? (a ? kv.notes[String(a)] ?? [] : [kv.intro]) : []
  const go = () => { haptic.tap(); onClose(); nav(a ? `/read/${s}?a=${a}&from=link` : `/read/${s}`) }
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={a ? t('Комментарий к {s}:{a}', { s, a }) : t('Комментарий к суре')} sub={surah ? `${s}. ${surah.name}` : ''} onClose={onClose} />
      <div className="qpeek">
        {kv === undefined && <div className="loading">{t('Загрузка…')}</div>}
        {ayah?.tr && <div className="qpeek-a on"><span className="k">{s}:{a}</span><div className="a-tr" dir="auto">{ayah.tr}</div></div>}
        {kv !== undefined && <div className="kv">
          {notes.filter((x) => x.length).map((paras, i) => <div key={i} className="kv-note"><KvNote paras={paras} /></div>)}
          {!notes.some((x) => x.length) && <p className="kv-p">{t('Комментарий не найден.')}</p>}
        </div>}
      </div>
      <button className="bigbtn qpeek-go" onClick={go}>
        <Icon id="book" />{a ? t('Открыть аят') : t('Открыть суру')}
      </button>
    </Sheet>
  )
}
