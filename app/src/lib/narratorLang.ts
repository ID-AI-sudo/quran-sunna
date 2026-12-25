// Передатчики хадисов на разных языках. Имена и оценки в карточках записаны по-русски, поэтому:
//  • русский и кириллические языки (kk, tt, uk, ce) — как есть;
//  • английский, турецкий, узбекский — имена латиницей (транслитерация русской записи), самые частые оценки переведены
//    (public/data/narrators/lang-en.json, lang-tr.json; scripts/narrators/lang_formula.py), остальные высказывания — только по-арабски;
//  • арабский — арабские имена и оценки, русского текста нет.
import { useEffect, useState } from 'react'
import { currentLang } from '../i18n'

const CYR = ['ru', 'kk', 'tt', 'uk', 'ce']
/** Русский текст в карточках показываем только тем, кто читает по-русски или по-кириллически */
export const narratorsRu = () => CYR.includes(currentLang())

const MAP: Record<string, string> = {
  а: 'a', б: 'b', в: 'w', г: 'gh', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
  ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
}
const MAP_TR: Record<string, string> = { ...MAP, ш: 'ş', ч: 'ç', ж: 'j', ы: 'ı', г: 'ğ' }
// имена, у которых привычное написание отличается от буквальной транслитерации
const FIX_EN: [RegExp, string][] = [[/Buhari/g, 'Bukhari'], [/Buhar/g, 'Bukhar'], [/Hurayra\b/g, 'Hurayrah']]

/** Русское имя → латиница (английское написание; для турецкого — турецкая орфография) */
export function latinName(ru: string, tr = false): string {
  const m = tr ? MAP_TR : MAP
  let out = ''
  for (let i = 0; i < ru.length; i++) {
    const ch = ru[i]
    const lower = ch.toLowerCase()
    const up = ch !== lower
    // «дж» — одна буква (ج)
    if (lower === 'д' && ru[i + 1]?.toLowerCase() === 'ж') {
      const j = tr ? 'c' : 'j'
      out += up ? j.toUpperCase() : j
      i++
      if (ru[i + 1] === 'ж') { out += j; i++ } // «джж» — удвоенное ج (Хаджжадж)
      continue
    }
    const rep = m[lower]
    if (rep === undefined) { out += ch; continue }
    out += up ? (tr && lower === 'и' ? 'İ' : rep.charAt(0).toUpperCase() + rep.slice(1)) : rep
  }
  if (tr) out = out.replace(/\b[Aa]l-/g, (x) => (x[0] === 'A' ? 'El-' : 'el-'))
  else for (const [a, b] of FIX_EN) out = out.replace(a, b)
  return out
}

/** Как показать русское имя на текущем языке: undefined — нет (арабский интерфейс: останется арабское написание) */
export function nrName(rn?: string | null): string | undefined {
  if (!rn) return undefined
  const l = currentLang()
  if (CYR.includes(l)) return rn
  if (l === 'en' || l === 'uz') return latinName(rn)
  if (l === 'tr') return latinName(rn, true)
  return undefined
}

const packs = new Map<string, Promise<Record<string, string>>>()
const loadPack = (lang: string) => {
  if (!packs.has(lang)) packs.set(lang, fetch(`data/narrators/lang-${lang}.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})))
  return packs.get(lang)!
}

/**
 * Перевод русского текста оценки на текущий язык: русский — как есть; en и tr — из словаря частых оценок;
 * иначе null (тогда показываем только арабский оригинал).
 */
export function useNarratorText(): (ru?: string | null) => string | null {
  const lang = currentLang()
  const [pack, setPack] = useState<Record<string, string> | null>(null)
  useEffect(() => { if (lang === 'en' || lang === 'tr') loadPack(lang).then(setPack) }, [lang])
  return (ru) => {
    if (!ru) return null
    if (CYR.includes(lang)) return ru
    return pack?.[ru] ?? null
  }
}
