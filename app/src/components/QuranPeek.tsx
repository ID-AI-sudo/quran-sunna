import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { create } from 'zustand'
import { ayahText, loadSurah, loadSurahs } from '../lib/data'
import { haptic } from '../lib/telegram'
import { QpcText } from '../screens/reader/views/QpcText'
import { useStore } from '../store/settings'
import type { Ayah, Surah } from '../types/quran'
import { Icon } from './Icon'
import { Sheet, SheetHead } from './ui'
import { t } from '../i18n'

/**
 * Предпросмотр аята, как в Телеграме: ссылка на аят в тексте (урок таджвида, разбор) открывает окно с сурой
 * поверх текущего экрана — аят выделен, суру можно листать. «Открыть в Коране» — полный переход в читалку,
 * «назад» оттуда вернёт к уроку.
 */
type Peek = { s: number; a: number; to: string } | null
export const useQuranPeek = create<{ peek: Peek; open: (s: number, a: number, to: string) => void; close: () => void }>((set) => ({
  peek: null,
  open: (s, a, to) => set({ peek: { s, a, to } }),
  close: () => set({ peek: null }),
}))

/** Ссылка вида /read/2?a=23… → номер суры и аята (иначе null) */
export function peekOf(to: string): { s: number; a: number } | null {
  const m = /^\/read\/(\d+)\?a=(\d+)/.exec(to)
  return m ? { s: +m[1], a: +m[2] } : null
}

export function QuranPeek() {
  const peek = useQuranPeek((x) => x.peek)
  const close = useQuranPeek((x) => x.close)
  const loc = useLocation()
  useEffect(() => { useQuranPeek.getState().close() }, [loc.pathname]) // ушли на другой экран — окно закрываем
  if (!peek) return null
  return <PeekSheet key={`${peek.s}:${peek.a}`} s={peek.s} a={peek.a} to={peek.to} onClose={close} />
}

function PeekSheet({ s, a, to, onClose }: { s: number; a: number; to: string; onClose: () => void }) {
  const nav = useNavigate()
  const tajweed = useStore((x) => x.tajweed)
  const [ayahs, setAyahs] = useState<Ayah[] | null>(null)
  const [surah, setSurah] = useState<Surah | null>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    loadSurah(s).then(setAyahs).catch(() => setAyahs([]))
    loadSurahs().then((l) => setSurah(l.find((x) => x.id === s) ?? null)).catch(() => {})
  }, [s])
  // аят по ссылке — в середину окна
  useEffect(() => {
    if (!ayahs?.length) return
    const el = list.current?.querySelector<HTMLElement>(`[data-n="${a}"]`)
    el?.scrollIntoView({ block: 'center' })
  }, [ayahs, a])
  return (
    <Sheet onClose={onClose} tall>
      <SheetHead title={surah ? `${s}. ${surah.name}` : t('Сура {n}', { n: s })} sub={t('Аят {n}', { n: a })} onClose={onClose} />
      <div className="qpeek" ref={list}>
        {!ayahs && <div className="loading">{t('Загрузка…')}</div>}
        {ayahs?.map((x) => (
          <div key={x.n} data-n={x.n} className={'qpeek-a' + (+x.n === a ? ' on' : '')}>
            <span className="k">{s}:{x.n}</span>
            <QpcText page={+x.p} glyphs={x.g} text={ayahText(x)} tajweed={tajweed} className="a-ar" />
            {x.tr && <div className="a-tr" dir="auto">{x.tr}</div>}
          </div>
        ))}
      </div>
      <button className="bigbtn qpeek-go" onClick={() => { haptic.tap(); onClose(); nav(to) }}>
        <Icon id="book" />{t('Открыть в Коране')}
      </button>
    </Sheet>
  )
}
