// Таджвид: правила, разметка слов, индекс по Корану

/** Класс разметки Quran.com в поле `tj` аята (как пришёл из источника) */
export type TjClass =
  | 'ham_wasl' | 'laam_shamsiyah' | 'slnt'
  | 'madda_normal' | 'madda_permissible' | 'madda_obligatory' | 'madda_necessary'
  | 'qalaqah' | 'ghunnah'
  | 'ikhafa' | 'ikhafa_shafawi' | 'iqlab'
  | 'idgham_ghunnah' | 'idgham_wo_ghunnah' | 'idgham_shafawi' | 'idgham_mutajanisayn' | 'idgham_mutaqaribayn'

/** Правило в нашем курсе (уточнённое: подвиды маддов определяются по положению в слове и аяте) */
export type TjRule =
  | 'hamza_wasl' | 'lam_shams' | 'lam_qamar' | 'silent'
  | 'madd_tabii' | 'madd_sila_sughra' | 'madd_sila_kubra' | 'madd_muttasil' | 'madd_munfasil'
  | 'madd_arid' | 'madd_lazim_kalimi' | 'madd_lazim_harfi'
  | 'qalqala' | 'ghunna'
  | 'izhar' | 'ikhfa' | 'ikhfa_shafawi' | 'izhar_shafawi' | 'iqlab'
  | 'idgham_ghunna' | 'idgham_no_ghunna' | 'idgham_shafawi' | 'idgham_mithlayn' | 'idgham_mutajanisayn' | 'idgham_mutaqaribayn'

/** Кусок слова: текст и правило, которым он размечен (нет — обычный текст); k — номер метки в аяте */
export interface TjSeg { t: string; c?: TjClass; r?: TjRule; k?: number }

/** Слово аята, разбитое на куски по разметке */
export interface TjWord { text: string; segs: TjSeg[] }

/** Место правила в аяте: слово (с 0), правило, размеченный текст; c — класс разметки Quran.com (у изхара нет: его находим сами) */
export interface TjMark { w: number; r: TjRule; c?: TjClass; t: string; k: number }

/** Сведения о правиле для уроков */
export interface TjRuleInfo {
  id: TjRule
  /** название по-русски */
  name: string
  /** арабский термин */
  ar: string
  /** CSS-переменная цвета (токен `--tj-*`) */
  color: string
  /** коротко: что происходит при чтении */
  short: string
}

/** Индекс правил по Корану (`public/data/tajweed/index.json`, собирается `scripts/build-tajweed-index.mjs`) */
export interface TjIndex {
  /** сколько раз правило встречается в каждой суре: rule → 114 чисел (индекс = номер суры − 1) */
  bySura: Record<TjRule, number[]>
  /** слов в каждой суре (114 чисел) — для плотности правил */
  words: number[]
  /** примеры из коротких знакомых сур: rule → ["сура:аят:слово", …] (слово с 0) */
  examples: Record<TjRule, string[]>
}

// ── Курс ──

/** Карточка урока (экран внутри урока) */
export type TjCard =
  /** объяснение: абзацы через пустую строку, **жирный**; ar — крупная арабская строка (буквы, формула);
   *  img — картинка или несколько (путь в public/data; tajweed/book-img/… — временная схема из книги), imgNote — подпись */
  | { t: 'text'; title?: string; body: string; ar?: string; img?: string | string[]; imgNote?: string; read?: TjReadBlock[]; snd?: string
      /** заметка внизу карточки мелким шрифтом со значком ⓘ; links — кнопки-ссылки (url; «teacher» — канал автора книги) */
      aside?: { text: string; links?: { label: string; url: string }[] } }
  /** свой тест по теории: вопрос, варианты, номер верного (с 0), пояснение после ответа; ar — арабская строка к вопросу */
  | { t: 'test'; title?: string; qs: TjTestQ[] }
  /** таблица: шапка и строки; ar — номера столбцов с арабским текстом (крупнее, справа налево);
   *  naskh — арабское обычным шрифтом (формы букв: шрифт мусхафа не умеет отдельные формы с татвилем) */
  | { t: 'table'; title?: string; head: string[]; rows: string[][]; ar?: number[]; naskh?: boolean; /** справа у каждой строки — кнопка: как называется буква из первого столбца */ play?: boolean; note?: string }
  /** пропись буквы: обводка пальцем (включается и выключается в настройках курса) */
  | { t: 'write'; ch: string }
  /** группы букв по правилам: буква → какое правило */
  | { t: 'letters'; title?: string; groups: { r: TjRule; letters: string; note?: string }[] }
  /** бейт матна с переводом: ar — строки через перевод строки, половины через « ... »; wbw — перевод каждого слова по порядку */
  | { t: 'matn'; book: string; ar: string; ru: string; src: string; words?: [string, string][]; wbw?: string[] }
  /** примеры из мусхафа: refs — «сура:аят:слово» (нет — берутся из индекса, лучшие n) */
  | { t: 'examples'; r: TjRule; n?: number; refs?: string[]; note?: string }
  /** проверка: «rule» — какое правило в выделенном месте; «letter» — какое правило будет перед буквой */
  | { t: 'quiz'; kind: 'rule' | 'letter'; rules: TjRule[]; n: number }
  /** слова из мусхафа крупно, с озвучкой каждого слова: ref — «сура:аят:слово» (слово с 1, как в Quran.com), tr — как читается, ru — перевод или пояснение */
  | { t: 'words'; /** карточки слов идут справа налево, как в аяте */ rtl?: boolean; title?: string; note?: string; items: { ref: string; tr?: string; ru?: string }[] }
  /** Игровое упражнение ступени 0 (как в Duolingo): задания по буквам урока вперемешку, ошибки повторяются в конце.
   *  letters — буквы урока через пробел; kinds — виды заданий; words — слова для «послушай и выбери»; n — сколько заданий */
  | { t: 'drill'; title?: string; letters: string; kinds?: TjDrillKind[]; words?: { ref: string; tr: string }[]; n?: number; note?: string; /** необязательное: урок можно пройти дальше и без него */ optional?: boolean }
  /** сура для практики: где этих правил много (выбирается по индексу среди сур Джуза Амма) */
  | { t: 'practice'; rules: TjRule[] }

/** Вопрос своего теста (карточка «test») */
/** Блок «для чтения» под текстом карточки: слоги и слова; ref — слово мусхафа «сура:аят:слово» (озвучка чтеца), snd — свой звук (путь в data/) */
export interface TjReadBlock { title: string; items: { ar: string; tr: string; ru?: string; ref?: string; snd?: string }[]; note?: string }

export interface TjTestQ { q: string; ar?: string; opts: string[]; a: number; why?: string }

export interface TjLesson { id: string; title: string; sub: string; rules: TjRule[]; cards: TjCard[] }

/** Ступень курса: 0 — чтение с нуля, 1 — основы, 2 — углубление, 3 — академическая */
export interface TjLevel { id: string; n: number; title: string; sub: string; about: string }

export interface TjModule {
  id: string
  /** ступень (id из levels) */
  lv: string
  n: number
  title: string
  ar: string
  sub: string
  /** уроков пока нет — модуль показан в карте курса как «скоро» */
  lessons: TjLesson[]
}

/** Классический матн (стихотворный учебник), из которого бейты в уроках */
export interface TjBook { title: string; ar: string; author: string; about: string }

export interface TjCourse { v: number; books: Record<string, TjBook>; levels: TjLevel[]; modules: TjModule[] }

/** Вопрос проверки, готовый к показу */
export interface TjQuestion {
  /** «letter»: чья это буква перед — нуна/танвина или мима сакина */
  src?: 'nun' | 'mim' | 'lam'
  /** «rule»: аят и слово с выделенным местом; «letter»: буква после нуна/танвина */
  ref?: { s: number; a: number; w: number }
  letter?: string
  /** выделенный текст (место правила) */
  mark?: string
  answer: TjRule
  options: TjRule[]
}

/** Виды заданий в упражнении: название буквы, найти букву, буква по форме, пары, слог с огласовкой, слово на слух */
export type TjDrillKind = 'name' | 'letter' | 'form' | 'match' | 'syll' | 'listen'
