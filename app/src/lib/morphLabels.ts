// Грамматические метки Quranic Arabic Corpus по-русски.
import type { MorphSeg } from '../types/morph'
import { t as tx } from '../i18n'

const TAG: Record<string, string> = {
  // виды имён
  PN: tx('имя собственное'), ADJ: tx('прилагательное'), PRON: tx('местоимение'), DEM: tx('указательное местоимение'), REL: tx('относительное местоимение'),
  T: tx('обстоятельство времени'), LOC: tx('обстоятельство места'), ACT_PCPL: tx('действительное причастие'), PASS_PCPL: tx('страдательное причастие'),
  VN: tx('масдар (отглагольное имя)'), NV: tx('глагольное имя'), INDEF: tx('неопределённое (с танвином)'),
  // части слова
  DET: tx('определённый артикль «аль»'), PREF: tx('приставка'), SUFF: tx('суффикс'),
  // глагол
  PERF: tx('совершенное время (прошедшее)'), IMPF: tx('несовершенное время (настоящее или будущее)'), IMPV: tx('повелительное наклонение'), PASS: tx('страдательный залог'),
  'MOOD:IND': tx('изъявительное наклонение (марфу‘)'), 'MOOD:SUBJ': tx('сослагательное наклонение (мансуб)'), 'MOOD:JUS': tx('усечённое наклонение (маджзум)'),
  // падеж
  NOM: tx('именительный падеж'), GEN: tx('родительный падеж'), ACC: tx('винительный падеж'),
  // частицы
  CONJ: tx('союз'), P: tx('предлог'), NEG: tx('отрицание'), EMPH: tx('усилительная частица'), COND: tx('условная частица'), INTG: tx('вопросительная частица'),
  REM: tx('возобновление речи'), SUB: tx('подчинительный союз'), RES: tx('ограничительная частица'), ATT: tx('привлекающая внимание частица'),
  DIST: tx('указание на дальнее'), ADDR: tx('обращение к собеседнику'), CERT: tx('частица уверенности'), VOC: tx('звательная частица'),
  RSLT: tx('ответ на условие'), PRO: tx('запрет'), PRP: tx('частица цели'), CIRC: tx('обстоятельственная частица'), SUP: tx('дополнительная частица'),
  PREV: tx('препятствующая частица'), FUT: tx('будущее время'), RET: tx('отрицание сказанного'), EXP: tx('частица исключения'), EXL: tx('пояснение'),
  AMD: tx('уточнение'), ANS: tx('ответная частица'), INC: tx('начало речи'), INT: tx('пояснительная частица'), EXH: tx('побуждение'), SUR: tx('частица неожиданности'),
  AVR: tx('отвращение'), INL: tx('начальные буквы суры'), EQ: tx('уравнивающая частица'), COM: tx('частица совместности'), CAUS: tx('причинная частица'),
}

const FAM: Record<string, string> = { 'إِنّ': tx('из «сестёр» إِنَّ'), 'كَان': tx('из «сестёр» كَانَ'), 'كَاد': tx('из «сестёр» كَادَ') }

/** Породы (формы) глагола: номер → название и смысл */
export const VERB_FORMS: Record<string, string> = {
  1: tx('I порода — основная'),
  2: tx('II порода — усиление, «заставить»'),
  3: tx('III порода — направленность на другого'),
  4: tx('IV порода — «сделать кем-то, чем-то»'),
  5: tx('V порода — от II, «стать»'),
  6: tx('VI порода — взаимность'),
  7: tx('VII порода — «поддаться действию»'),
  8: tx('VIII порода — возвратная'),
  9: tx('IX порода — цвет, недостаток'),
  10: tx('X порода — «просить, считать»'),
  11: tx('XI порода'),
}

const PERSON: Record<string, string> = { 1: tx('1-е лицо'), 2: tx('2-е лицо'), 3: tx('3-е лицо') }
const GENDER: Record<string, string> = { M: tx('муж. род'), F: tx('жен. род') }
const NUMBER: Record<string, string> = { S: tx('ед. число'), D: tx('дв. число'), P: tx('мн. число') }

/** «3MS», «MP», «1P» → «3-е лицо, муж. род, ед. число» */
function agreement(t: string): string | null {
  const m = /^([123])?([MF])?([SDP])?$/.exec(t)
  if (!m || !t) return null
  return [m[1] && PERSON[m[1]], m[2] && GENDER[m[2]], m[3] && NUMBER[m[3]]].filter(Boolean).join(', ')
}

/** Название метки по-русски (или null, если метку не показываем) */
export function tagLabel(t: string): string | null {
  if (t.startsWith('ROOT:') || t.startsWith('LEM:') || t === '') return null
  if (t.startsWith('VF:')) return VERB_FORMS[t.slice(3)] ?? tx('{n} порода', { n: t.slice(3) })
  if (t.startsWith('FAM:')) return FAM[t.slice(4)] ?? null
  return TAG[t] ?? agreement(t)
}

/** Что это за часть слова: «приставка · предлог», «глагол», «имя собственное»… */
export function segRole(seg: MorphSeg): string {
  const tags = seg[2].split('|')
  const has = (t: string) => tags.includes(t)
  if (seg[1] === 'V') return tx('Глагол')
  if (seg[1] === 'P') {
    const kind = tags.filter((t) => t !== 'PREF' && t !== 'SUFF' && !t.startsWith('LEM:')).map((t) => TAG[t]).filter(Boolean)[0]
    return (has('PREF') ? tx('Приставка') : tx('Частица')) + (kind ? ` · ${kind}` : '')
  }
  if (has('SUFF')) return tx('Суффикс · ') + (has('PRON') ? tx('местоимение') : (tags.map((t) => TAG[t]).filter(Boolean)[0] ?? ''))
  for (const k of ['PN', 'PRON', 'DEM', 'REL', 'T', 'LOC', 'ACT_PCPL', 'PASS_PCPL', 'VN', 'NV', 'ADJ']) if (has(k)) return tx('Имя · ') + TAG[k]
  return tx('Имя существительное')
}

/** Остальные признаки части слова: форма глагола, время, лицо, род, число, падеж… */
export function segChips(seg: MorphSeg): string[] {
  const kinds = new Set(['PN', 'PRON', 'DEM', 'REL', 'T', 'LOC', 'ACT_PCPL', 'PASS_PCPL', 'VN', 'NV', 'ADJ', 'PREF', 'SUFF'])
  const out: string[] = []
  for (const t of seg[2].split('|')) {
    if (seg[1] === 'P' || kinds.has(t)) continue
    const l = tagLabel(t)
    if (l) out.push(l)
  }
  // причастия и масдар показываем и как признак имени, если это причастие
  return out
}

/** Короткое описание формы слова из списка «Формы»: «глагол · I порода · несов. · 3-е лицо, муж. род, мн. число» */
export function formLabel(posAndTags: string): string {
  const [pos, ...tags] = posAndTags.split('|')
  const seg: MorphSeg = ['', pos as 'N' | 'V' | 'P', tags.join('|')]
  return [segRole(seg), ...segChips(seg)].join(' · ')
}
