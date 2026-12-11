// Таджвид: разбор разметки аята (поле `tj`) на слова и правила.
// Файл без зависимостей — его же запускает node в scripts/build-tajweed-index.mjs (одна логика для приложения и индекса).
import type { TjClass, TjMark, TjRule, TjRuleInfo, TjSeg, TjWord } from '../types/tajweed'

/** Сведения о правилах; порядок — как в курсе */
export const TJ_RULES: TjRuleInfo[] = [
  { id: 'hamza_wasl', name: 'Хамза васль', ar: 'هَمْزَةُ الْوَصْلِ', color: '--tj-grey', short: 'Читается только в начале чтения, в середине пропадает' },
  { id: 'lam_shams', name: 'Солнечный лям', ar: 'اللَّامُ الشَّمْسِيَّةُ', color: '--tj-grey', short: 'Лям артикля не читается, следующая буква удваивается' },
  { id: 'lam_qamar', name: 'Лунный лям', ar: 'اللَّامُ الْقَمَرِيَّةُ', color: '--tj-izhar', short: 'Лям артикля перед лунной буквой читается ясно, с сукуном' },
  { id: 'silent', name: 'Нечитаемая буква', ar: 'حَرْفٌ لَا يُنْطَقُ', color: '--tj-grey', short: 'Пишется, но не произносится' },
  { id: 'madd_tabii', name: 'Мадд табии', ar: 'الْمَدُّ الطَّبِيعِيُّ', color: '--tj-madda', short: 'Естественное удлинение — 2 хараката' },
  { id: 'madd_sila_sughra', name: 'Малая сыля', ar: 'مَدُّ الصِّلَةِ الصُّغْرَى', color: '--tj-madda', short: '«Ха» местоимения между огласованными буквами тянется на 2 хараката' },
  { id: 'madd_sila_kubra', name: 'Большая сыля', ar: 'مَدُّ الصِّلَةِ الْكُبْرَى', color: '--tj-madda-2', short: '«Ха» местоимения перед хамзой тянется на 4–5 харакатов' },
  { id: 'madd_muttasil', name: 'Мадд муттасиль', ar: 'الْمَدُّ الْوَاجِبُ الْمُتَّصِلُ', color: '--tj-madda-2', short: 'Буква мадда и хамза в одном слове — 4–5 харакатов' },
  { id: 'madd_munfasil', name: 'Мадд мунфасиль', ar: 'الْمَدُّ الْجَائِزُ الْمُنْفَصِلُ', color: '--tj-madda-2', short: 'Буква мадда в конце слова, хамза в начале следующего — 4–5 харакатов' },
  { id: 'madd_arid', name: 'Мадд ъаарид̲', ar: 'الْمَدُّ الْعَارِضُ لِلسُّكُونِ', color: '--tj-madda-arid', short: 'При остановке после буквы мадда — 2, 4 или 6 харакатов' },
  { id: 'madd_lazim_kalimi', name: 'Мадд лязим в слове', ar: 'الْمَدُّ اللَّازِمُ الْكَلِمِيُّ', color: '--tj-madda-lazim', short: 'После буквы мадда — постоянный сукун или ташдид: 6 харакатов' },
  { id: 'madd_lazim_harfi', name: 'Мадд лязим в букве', ar: 'الْمَدُّ اللَّازِمُ الْحَرْفِيُّ', color: '--tj-madda-lazim', short: 'Буквы в начале сур (الٓمٓ): 6 харакатов' },
  { id: 'qalqala', name: 'Калкаля', ar: 'الْقَلْقَلَةُ', color: '--tj-qalqala', short: 'Буквы قطب جد с сукуном звучат с лёгким отскоком' },
  { id: 'ghunna', name: 'Гунна', ar: 'الْغُنَّةُ', color: '--tj-ghunna', short: 'Нун и мим с ташдидом — носовой звук на 2 хараката' },
  { id: 'izhar', name: 'Изхар', ar: 'الْإِظْهَارُ', color: '--tj-izhar', short: 'Нун сакина и танвин перед горловыми буквами ء ه ع ح غ خ читаются ясно, без гунны' },
  { id: 'ikhfa', name: 'Ихфа', ar: 'الْإِخْفَاءُ', color: '--tj-ikhfa', short: 'Нун сакина и танвин скрываются с гунной перед 15 буквами' },
  { id: 'ikhfa_shafawi', name: 'Ихфа шафави', ar: 'الْإِخْفَاءُ الشَّفَوِيُّ', color: '--tj-ikhfa', short: 'Мим сакина перед ب скрывается с гунной' },
  { id: 'izhar_shafawi', name: 'Изхар шафави', ar: 'الْإِظْهَارُ الشَّفَوِيُّ', color: '--tj-izhar', short: 'Мим сакина перед всеми буквами, кроме ب и م, читается ясно, без гунны' },
  { id: 'iqlab', name: 'Икляб', ar: 'الْإِقْلَابُ', color: '--tj-iqlab', short: 'Нун сакина и танвин перед ب превращаются в мим с гунной' },
  { id: 'idgham_ghunna', name: 'Идгам с гунной', ar: 'الْإِدْغَامُ بِغُنَّةٍ', color: '--tj-idgham', short: 'Нун сакина и танвин вливаются в ي ن م و с гунной' },
  { id: 'idgham_no_ghunna', name: 'Идгам без гунны', ar: 'الْإِدْغَامُ بِلَا غُنَّةٍ', color: '--tj-idgham-2', short: 'Нун сакина и танвин полностью вливаются в ل и ر' },
  { id: 'idgham_shafawi', name: 'Идгам шафави', ar: 'الْإِدْغَامُ الشَّفَوِيُّ', color: '--tj-idgham', short: 'Мим сакина вливается в следующий мим с гунной' },
  { id: 'idgham_mithlayn', name: 'Идгам одинаковых букв', ar: 'إِدْغَامُ الْمِثْلَيْنِ', color: '--tj-idgham', short: 'Буква с сукуном вливается в такую же букву: две буквы звучат как одна с шаддой' },
  { id: 'idgham_mutajanisayn', name: 'Идгам родственных букв', ar: 'إِدْغَامُ الْمُتَجَانِسَيْنِ', color: '--tj-idgham', short: 'Буква вливается в родственную (одно место выхода): ت→ط, د→ت…' },
  { id: 'idgham_mutaqaribayn', name: 'Идгам близких букв', ar: 'إِدْغَامُ الْمُتَقَارِبَيْنِ', color: '--tj-idgham', short: 'Буква вливается в близкую по месту выхода: ل→ر, ق→ك' },
]

export const tjRule = (id: TjRule) => TJ_RULES.find((r) => r.id === id)!

const LETTER = /[ء-يٱ]/
const HARAKA = /[ً-ْ]/ // фатха…сукун, танвины, шадда
const SILA = /[ۥۦ]/ // малые вав и йа («ха» местоимения)
const TAIL = /^[‌ۖ-ٰۭٓٔ]*$/ // знаки вакфа и надстрочные знаки в хвосте слова

/**
 * Текст аята с разметкой → куски подряд. Метки бывают вложенными (нечитаемый алиф внутри мадда, 33 аята) —
 * у куска берётся внутренняя метка. k — номер метки в аяте: кусок, разрезанный пробелом, остаётся одним местом правила.
 */
function chunks(tj: string): TjSeg[] {
  const out: TjSeg[] = []
  const stack: { c: TjClass; k: number }[] = []
  let k = 0
  const re = /<tajweed class=([a-z_]+)>|<\/tajweed>|([^<]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(tj))) {
    if (m[2] !== undefined) {
      const top = stack[stack.length - 1]
      out.push(top ? { t: m[2], c: top.c, k: top.k } : { t: m[2] })
    } else if (m[1]) stack.push({ c: m[1] as TjClass, k: k++ })
    else stack.pop()
  }
  return out
}

/**
 * Слова аята по разметке `tj`; число слов совпадает с `ayah.w` (знаки ۞ и ۩ приклеены к соседнему слову).
 * w — слова аята из данных: где там два слова записаны одним («بَعْدَ مَا» 8:6, «إِلْ يَاسِينَ» 37:130), склеиваем так же.
 */
export function tjWords(tj: string, w?: string[]): TjWord[] {
  const words: TjSeg[][] = [[]]
  for (const ch of chunks(tj)) {
    // кусок может пересекать границу слов (идгам: «دًى م») — режем по пробелам, правило остаётся у обеих частей
    ch.t.split(' ').forEach((part, i) => {
      if (i > 0) words.push([])
      if (part) words[words.length - 1].push({ ...ch, t: part })
    })
  }
  const list = words.filter((w) => w.length)
  const merged: TjSeg[][] = []
  list.forEach((w, i) => {
    const hasLetter = w.some((s) => LETTER.test(s.t))
    if (hasLetter) merged.push(w)
    else if (i === 0 && list.length > 1) list[1].unshift(...w.map((s) => ({ ...s, t: s.t + ' ' })))
    else if (merged.length) merged[merged.length - 1].push({ t: ' ' }, ...w)
    else merged.push(w)
  })
  let out = merged
  if (w && w.length < merged.length) {
    out = []
    let i = 0
    for (const ref of w) {
      const n = Math.max(1, ref.split(' ').filter((x) => LETTER.test(x)).length)
      const group = merged.slice(i, i + n)
      out.push(group.flatMap((g, j) => (j ? [{ t: ' ' }, ...g] : g)))
      i += n
    }
  }
  return out.map((segs) => ({ text: segs.map((s) => s.t).join(''), segs }))
}

/** Подвид правила по классу разметки и месту в слове/аяте */
function ruleOf(c: TjClass, seg: TjSeg, word: TjWord, segIdx: number): TjRule {
  switch (c) {
    case 'ham_wasl': return 'hamza_wasl'
    case 'laam_shamsiyah': return 'lam_shams'
    case 'slnt': return 'silent'
    case 'madda_normal': return SILA.test(seg.t) ? 'madd_sila_sughra' : 'madd_tabii'
    case 'madda_obligatory': {
      if (SILA.test(seg.t)) return 'madd_sila_kubra'
      const rest = word.segs.slice(segIdx + 1).map((s) => s.t).join('')
      return TAIL.test(rest) ? 'madd_munfasil' : 'madd_muttasil'
    }
    case 'madda_permissible': return 'madd_arid'
    case 'madda_necessary': return HARAKA.test(word.text) ? 'madd_lazim_kalimi' : 'madd_lazim_harfi'
    case 'qalaqah': return 'qalqala'
    case 'ghunnah': return 'ghunna'
    case 'ikhafa': return 'ikhfa'
    case 'ikhafa_shafawi': return 'ikhfa_shafawi'
    case 'iqlab': return 'iqlab'
    case 'idgham_ghunnah': return 'idgham_ghunna'
    case 'idgham_wo_ghunnah': return 'idgham_no_ghunna'
    case 'idgham_shafawi': return 'idgham_shafawi'
    case 'idgham_mutajanisayn': return 'idgham_mutajanisayn'
    case 'idgham_mutaqaribayn': return 'idgham_mutaqaribayn'
  }
}

const THROAT = /[ءأإؤئهعحغخ]/
const SUKUN = 'ْ'
const SUKUN_ANY = /[ْۡ]/
/** любой знак над буквой: огласовки, сукун, шадда, малые буквы и знаки мусхафа */
const SIGN = /[ً-ٰٟۖ-ۭ]/
const TANWIN = /[ً-ٍ]/
/** Между нуном/танвином и следующей буквой: огласовки, алиф и алиф максура после танвина, знаки вакфа, пробел */
const SKIP = /[ً-ْٰۖ-ۭٓٔ‌ ۞ۛاى]/

/**
 * Изхар и изхар шафави: в разметке Quran.com они не отмечены — находим сами (в неразмеченном тексте).
 * Изхар: нун с сукуном или танвин, следом (в этом или следующем слове аята) — горловая буква; отмечаем нун / букву с танвином.
 * Изхар шафави: мим с сукуном, следом любая буква, кроме ب и م; отмечаем мим с сукуном.
 * Идгам букв (кроме нуна и мима — у них свои правила): буква без знака, следом (в этом или следующем слове) буква с шаддой —
 * та же (мислейн), родственная (ت ط د ذ ث ظ ب→م — мутаджанисейн) или близкая (ل→ر, ق→ك — мутакарибейн); ط перед ت — неполный идгам, без шадды.
 * Лунный лям: лям артикля с сукуном (после ٱ или в «لِلْ») перед лунной буквой; лям глагола (ٱلْتَقَى) — не артикль.
 */
function addIzhar(words: TjWord[], kFrom: number): TjWord[] {
  // все символы аята подряд: [слово, кусок, позиция]
  const flat: { w: number; s: number; i: number; ch: string }[] = []
  words.forEach((wd, wi) => {
    wd.segs.forEach((sg, si) => [...sg.t].forEach((ch, ci) => flat.push({ w: wi, s: si, i: ci, ch })))
    flat.push({ w: wi, s: -1, i: -1, ch: ' ' })
  })
  const hits: { w: number; s: number; from: number; to: number; r?: TjRule }[] = []
  flat.forEach((x, n) => {
    const seg = x.s >= 0 ? words[x.w].segs[x.s] : null
    if (!seg || seg.c) return
    if (x.ch === 'ل' && SUKUN_ANY.test(flat[n + 1]?.ch ?? '') && flat[n + 1].s === x.s) {
      const p1 = flat[n - 1]?.w === x.w ? flat[n - 1].ch : ''
      const p2 = flat[n - 2]?.w === x.w ? flat[n - 2].ch : ''
      const p3 = flat[n - 3]?.w === x.w ? flat[n - 3].ch : ' '
      const article = p1 === 'ٱ' || (p1 === 'ِ' && p2 === 'ل' && /[ وف]/.test(p3))
      // следом лунная буква (перед солнечной у артикля сукуна не бывает: ٱلْتَقَى, ٱلْتَمِسُوا — лям глагола)
      let j = n + 2
      while (j < flat.length && !LETTER.test(flat[j].ch) && flat[j].ch !== 'ـ') j++
      if (article && /[اأإآءبغحجكوخفعقيمهـ]/.test(flat[j]?.ch ?? '')) hits.push({ w: x.w, s: x.s, from: x.i, to: x.i + 2, r: 'lam_qamar' })
      return
    }
    if (LETTER.test(x.ch) && !/[اوىيٱءنمـ]/.test(x.ch) && !SIGN.test(flat[n + 1]?.ch ?? '')) {
      let j = n + 1
      while (j < flat.length && flat[j].ch === ' ') j++
      const y = flat[j]?.ch ?? ''
      let e = j + 1
      let cl = ''
      while (e < flat.length && !LETTER.test(flat[e].ch) && flat[e].ch !== ' ') cl += flat[e++].ch
      const shadda = cl.includes('ّ')
      const pair = x.ch + y
      const r: TjRule | null = !LETTER.test(y) ? null
        : y === x.ch && shadda ? 'idgham_mithlayn'
        : (shadda && /^(تط|طت|دت|تد|ذظ|ثذ|بم)$/.test(pair)) || pair === 'طت' ? 'idgham_mutajanisayn'
        : shadda && /^(لر|قك)$/.test(pair) ? 'idgham_mutaqaribayn' : null
      // лям артикля (после ٱ или в «لِلـ») перед ل и ر — это солнечный лям, а не идгам
      const p1 = flat[n - 1]?.w === x.w ? flat[n - 1].ch : ''
      let b = n - 1
      let marks = ''
      while (b >= 0 && flat[b].w === x.w && SIGN.test(flat[b].ch)) marks += flat[b--].ch
      const article = x.ch === 'ل' && (p1 === 'ٱ' || (flat[b]?.w === x.w && flat[b].ch === 'ل' && marks.includes('ِ')))
      if (r) hits.push({ w: x.w, s: x.s, from: x.i, to: x.i + 1, r: article ? 'lam_shams' : r })
      return
    }
    if (x.ch === 'م' && SUKUN_ANY.test(flat[n + 1]?.ch ?? '') && flat[n + 1].s === x.s) {
      let j = n + 2
      while (j < flat.length && !LETTER.test(flat[j].ch)) j++
      if (j < flat.length && !/[بم]/.test(flat[j].ch)) hits.push({ w: x.w, s: x.s, from: x.i, to: x.i + 2, r: 'izhar_shafawi' })
      return
    }
    const nun = x.ch === 'ن' && flat[n + 1]?.ch === SUKUN
    const tan = TANWIN.test(x.ch)
    if (!nun && !tan) return
    let j = n + 1
    while (j < flat.length && SKIP.test(flat[j].ch)) j++
    if (j >= flat.length || !THROAT.test(flat[j].ch)) return
    if (nun) hits.push({ w: x.w, s: x.s, from: x.i, to: x.i + 2 })
    else {
      // буква с танвином: назад до буквы (через шадду и прочие огласовки)
      let b = n
      while (b > 0 && flat[b - 1].w === x.w && flat[b - 1].s === x.s && !LETTER.test(flat[b].ch)) b--
      hits.push({ w: x.w, s: x.s, from: flat[b].i, to: x.i + 1 })
    }
  })
  if (!hits.length) return words
  let k = kFrom
  return words.map((wd, wi) => ({
    text: wd.text,
    segs: wd.segs.flatMap((sg, si) => {
      const hs = hits.filter((h) => h.w === wi && h.s === si).sort((a, b) => a.from - b.from)
      if (!hs.length) return [sg]
      const chars = [...sg.t]
      const out: TjSeg[] = []
      let pos = 0
      for (const h of hs) {
        if (h.from > pos) out.push({ t: chars.slice(pos, h.from).join('') })
        out.push({ t: chars.slice(h.from, h.to).join(''), r: h.r ?? 'izhar', k: k++ })
        pos = h.to
      }
      if (pos < chars.length) out.push({ t: chars.slice(pos).join('') })
      return out
    }),
  }))
}

/** Слова аята с уточнёнными правилами у каждого куска (плюс изхар, найденный нами) */
export function tjAyah(tj: string, w?: string[]): TjWord[] {
  const words = tjWords(tj, w)
  const ruled = words.map((wd) => ({
    text: wd.text,
    segs: wd.segs.map((s, si) => (s.c ? { ...s, r: ruleOf(s.c, s, wd, si) } : s)),
  }))
  return addIzhar(ruled, 10000)
}

/** Места правил в аяте: одно на метку (метка через два слова — идгам «دًى م» — числится за первым словом, t — весь её текст) */
export function tjMarks(tj: string, w?: string[]): TjMark[] {
  const byK = new Map<number, TjMark>()
  tjAyah(tj, w).forEach((word, wi) => word.segs.forEach((s) => {
    if (!s.r || s.k === undefined) return
    const m = byK.get(s.k)
    if (m) m.t += (m.w === wi ? '' : ' ') + s.t
    else byK.set(s.k, { w: wi, r: s.r, c: s.c, t: s.t, k: s.k })
  }))
  return [...byK.values()]
}
