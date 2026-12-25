import { WORD_PARSE } from '../store/wordSheet'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { haptic } from '../lib/telegram'
import { Icon } from '../components/Icon'
import { PlayerSettings } from '../components/PlayerSettings'
import { Sheet, SheetHead, TabBar } from '../components/ui'
import { inTelegram, isNative, openBot, openCommunity, openSupport, openTeacher, TEACHER_URL } from '../lib/telegram'
import { TAJWEED } from '../lib/features'
import { useProfile } from '../lib/profile'
import { RECITERS } from '../store/player'
import { ReciterList } from '../components/ReciterList'
import { NewsHistory } from '../components/WhatsNew'
import { useStore, type ThemePref } from '../store/settings'
import { SourcesSheet } from './SourcesSheet'
import { changeLang, currentLang, LANGS, t as tx, locale } from '../i18n'
import { defaultTafsir, defaultTranslation } from '../lib/translations'

const THEMES: Record<ThemePref, string> = { auto: inTelegram ? tx('Как в Telegram') : tx('Системная'), light: tx('Светлая'), dark: tx('Тёмная') }

type Picker = null | 'src' | 'rec' | 'theme' | 'font' | 'sources' | 'news' | 'lang'

export default function Settings() {
  const st = useStore()
  const nav = useNavigate()
  const pr = useProfile()
  const [open, setOpen] = useState<Picker>(null)
  const [playerOpen, setPlayerOpen] = useState(false)
  const [vibOpen, setVibOpen] = useState(false)
  const [hzOpen, setHzOpen] = useState(false)
  const close = () => setOpen(null)

  const Choice = <T extends string>({ title, items, value, onPick }: { title: string; items: Record<T, string>; value: T; onPick: (v: T) => void }) => (
    <Sheet onClose={close}>
      <SheetHead title={title} onClose={close} />
      <div className="body">
        {(Object.keys(items) as T[]).map((k) => (
          <button key={k} className="opt-row" onClick={() => { onPick(k); close() }}>
            <span>{items[k]}</span>{k === value && <Icon id="check" />}
          </button>
        ))}
      </div>
    </Sheet>
  )

  return (
    <div className="screen">
      <h1 className="page-title">{tx('Настройки')}</h1>
      <button className="list-item" onClick={() => nav('/profile')}>
        <div className="avatar">{pr.photo ? <img src={pr.photo} alt="" /> : pr.initial}</div>
        <div className="t"><b style={{ fontSize: 17 }}>{pr.first || tx('Профиль')}</b><span>{tx('Профиль, план, статистика')}</span></div>
        <Icon id="right" className="icon" />
      </button>

      <div className="group-t">{tx('Чтение')}</div>
      <div className="group">
        <button className="sitem" onClick={() => setOpen('src')}><span className="si" style={{ background: '#13704B' }}><Icon id="book" /></span><span className="t">{tx('Переводы и источники')}</span><span className="v">{tx('Коран, хадисы')}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => setOpen('font')}><span className="si" style={{ background: '#9B59D0' }}><Icon id="font" /></span><span className="t">{tx('Размер шрифта')}</span><span className="v">{st.arSize} / {st.trSize}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => st.set({ termHl: !st.termHl })}><span className="si" style={{ background: '#C9A24B' }}><Icon id="scroll" /></span><span className="t">{tx('Подсветка терминов')}</span><span className={'switch' + (st.termHl ? ' on' : '')} /></button>
        <button className="sitem" onClick={() => st.set({ tajweed: !st.tajweed })}><span className="si" style={{ background: '#E0663A' }}><Icon id="eye" /></span><span className="t">{tx('Цветной таджвид')}</span><span className={'switch' + (st.tajweed ? ' on' : '')} /></button>
      </div>

      <div className="group">
        {WORD_PARSE && <button className="sitem" onClick={() => nav('/words')}><span className="si" style={{ background: '#2F7FD8' }}><Icon id="font" /></span><span className="t">{tx('Слова Корана')}</span><span className="v">{tx('Частые слова')}</span><Icon id="right" className="icon chev" /></button>}
        {WORD_PARSE && <button className="sitem" onClick={() => nav('/meaning')}><span className="si" style={{ background: '#13704B' }}><Icon id="book" /></span><span className="t">{tx('Смысл Корана')}</span><span className="v">{tx('Темы, понятия')}</span><Icon id="right" className="icon chev" /></button>}
        <button className="sitem" onClick={() => nav('/reminders')}><span className="si" style={{ background: '#C0563B' }}><Icon id="bell" /></span><span className="t">{tx('Напоминания')}</span><span className="v">{Object.values(st.rem).some((r) => r.on) ? tx('Включены') : tx('Повтор, азкары, пятница')}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => nav('/plan')}><span className="si" style={{ background: '#D9A441' }}><Icon id="star" /></span><span className="t">{tx('Личный план')}</span><span className="v">{st.plan ? tx('Ваши шаги по очереди') : tx('Пройти опрос')}</span><Icon id="right" className="icon chev" /></button>
      </div>

      <div className="group-t">{tx('Аудио')}</div>
      <div className="group">
        <button className="sitem" onClick={() => setOpen('rec')}><span className="si" style={{ background: '#C08A2E' }}><Icon id="sound" /></span><span className="t">{tx('Чтец')}</span><span className="v">{(RECITERS[st.reciter] ?? RECITERS.alafasy).name}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => setPlayerOpen(true)}><span className="si" style={{ background: '#2F7D6B' }}><Icon id="play" /></span><span className="t">{tx('Плеер')}</span><span className="v">{tx('Скорость, таймер сна, пауза')}</span><Icon id="right" className="icon chev" /></button>
      </div>

      <div className="group">
        <button className="sitem" onClick={() => setHzOpen(true)}><span className="si" style={{ background: '#13704B' }}><Icon id="repeat" /></span><span className="t">{tx('Заучивание')}</span><span className="v">{st.qhPause ? tx('Пауза между повторами: {qhPause} с', { qhPause: st.qhPause }) : tx('Пауза между повторами: нет')}</span><Icon id="right" className="icon chev" /></button>
      </div>

      {isNative && (
        <div className="group">
          <button className="sitem" onClick={() => setVibOpen(true)}><span className="si" style={{ background: '#7A5AC8' }}><Icon id="bell" /></span><span className="t">{tx('Вибрация')}</span><span className="v">{st.hapAll ? tx('Включена') : tx('Выключена')}</span><Icon id="right" className="icon chev" /></button>
        </div>
      )}

      <div className="group-t">{tx('Без интернета')}</div>
      <div className="group">
        <button className="sitem" onClick={() => nav('/downloads')}><span className="si" style={{ background: '#13704B' }}><Icon id="download" /></span><span className="t">{tx('Загрузки')}</span><span className="v">{tx('Коран, страницы, аудио')}</span><Icon id="right" className="icon chev" /></button>
      </div>

      <div className="group-t">{tx('Приложение')}</div>
      <div className="group">
        {/* «Language» по-английски рядом — чтобы найти пункт, даже если язык выбран по ошибке */}
        <button className="sitem" onClick={() => setOpen('lang')}><span className="si" style={{ background: '#2F7FD8' }}><Icon id="words" /></span><span className="t">{tx('Язык')}{currentLang() !== 'en' && <small className="lang-en"> · Language</small>}</span><span className="v">{LANGS.find((l) => l.id === currentLang())?.native}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => setOpen('theme')}><span className="si" style={{ background: '#34495E' }}><Icon id="moon" /></span><span className="t">{tx('Тема')}</span><span className="v">{THEMES[st.theme]}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => setOpen('sources')}><span className="si" style={{ background: '#5E6661' }}><Icon id="info" /></span><span className="t">{tx('Об источниках')}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => setOpen('news')}><span className="si" style={{ background: '#C98A2B' }}><Icon id="bell" /></span><span className="t">{tx('Что нового')}</span><span className="v">{tx('История обновлений')}</span><Icon id="right" className="icon chev" /></button>
        {/* экскурсы по разделам покажутся снова при следующем заходе в каждый раздел */}
        <button className="sitem" onClick={() => { haptic.success(); st.set({ tours: [] }) }}>
          <span className="si" style={{ background: '#C98A2B' }}><Icon id="star" /></span>
          <span className="t">{tx('Показать подсказки снова')}</span>
          <span className="v">{st.tours.length ? '' : tx('Покажутся в разделах')}</span>
        </button>
      </div>
      <div className="group-t">{tx('Связь с автором')}</div>
      <div className="group">
        <button className="sitem" onClick={() => { haptic.tap(); openCommunity() }}><span className="si" style={{ background: '#E0663A' }}><Icon id="alert" /></span><span className="t">{tx('Сообщить об ошибке')}</span><span className="v">{tx('Сообщество в Telegram')}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => { haptic.tap(); openBot('feedback') }}><span className="si" style={{ background: '#2F7FD8' }}><Icon id="share" /></span><span className="t">{tx('Написать автору')}</span><span className="v">{tx('Лично')}</span><Icon id="right" className="icon chev" /></button>
        <button className="sitem" onClick={() => { haptic.tap(); openSupport() }}><span className="si" style={{ background: '#C0504D' }}><Icon id="heart" /></span><span className="t">{tx('Поддержать проект')}</span><Icon id="right" className="icon chev" /></button>
      </div>
      <div className="ver">{tx('Коран и Сунна · версия 0.1')}<BuildInfo /></div>

      {open === 'src' && <SourcesSheet onClose={close} />}
      {playerOpen && <PlayerSettings onClose={() => setPlayerOpen(false)} />}
      {hzOpen && (
        <Sheet onClose={() => setHzOpen(false)}>
          <SheetHead title={tx('Заучивание')} sub={tx('Прослушивание отрывка с повторами')} onClose={() => setHzOpen(false)} />
          <div className="body">
            <div className="fld"><label>{tx('Пауза между повторами')}</label>
              <div className="pills">{[0, 1, 2, 3].map((n) => <button key={n} className={st.qhPause === n ? 'on' : ''} onClick={() => { haptic.tick(); st.set({ qhPause: n }) }}>{n ? tx('{n} с', { n }) : tx('Нет')}</button>)}</div>
              <small className="hint">{tx('Время перевести дыхание: пауза перед повтором аята и перед новым кругом, чтобы повторить за чтецом. Между разными аятами одного круга пауз нет.')}</small>
            </div>
          </div>
        </Sheet>
      )}
      {vibOpen && (
        <Sheet onClose={() => setVibOpen(false)}>
          <SheetHead title={tx('Вибрация')} sub={tx('Отклик при листании и нажатиях')} onClose={() => setVibOpen(false)} />
          <div className="body">
            <button className="srow2" onClick={() => st.set({ hapAll: !st.hapAll })}><div>{tx('Вибрация')}<span>{tx('Общий выключатель')}</span></div><span className={'switch' + (st.hapAll ? ' on' : '')} /></button>
            <div className="as-label">{tx('Где вибрировать')}</div>
            <button className="srow2" disabled={!st.hapAll} onClick={() => st.set({ hapAzkar: !st.hapAzkar })}><div>{tx('Азкары')}<span>{tx('Листание карточек и счётчик')}</span></div><span className={'switch' + (st.hapAll && st.hapAzkar ? ' on' : '')} /></button>
            <button className="srow2" disabled={!st.hapAll} onClick={() => st.set({ hapHadith: !st.hapHadith })}><div>{tx('Хадисы')}<span>{tx('Листание карточек')}</span></div><span className={'switch' + (st.hapAll && st.hapHadith ? ' on' : '')} /></button>
            <button className="srow2" disabled={!st.hapAll} onClick={() => st.set({ hapQuran: !st.hapQuran })}><div>{tx('Коран и тафсир')}<span>{tx('Страницы, линейка, аяты в тафсире')}</span></div><span className={'switch' + (st.hapAll && st.hapQuran ? ' on' : '')} /></button>
          </div>
        </Sheet>
      )}
      {open === 'rec' && (
        <Sheet onClose={close}>
          <SheetHead title={tx('Чтец')} sub={tx('Сура звучит одной записью, без пауз между аятами')} onClose={close} />
          <div className="body"><ReciterList onDone={close} /></div>
        </Sheet>
      )}
      {open === 'lang' && (
        <Sheet onClose={close}>
          <SheetHead title={tx('Язык')} sub={tx('Приложение перезапустится на выбранном языке')} onClose={close} />
          <div className="body">
            {LANGS.map((l) => (
              <button key={l.id} lang={l.id} className="opt-row" onClick={() => { if (l.id === currentLang()) return close(); haptic.tap(); st.set({ translation: defaultTranslation(l.id), tafsir: defaultTafsir(l.id) }); changeLang(l.id) }}>
                <span>{l.native}</span>{l.id === currentLang() && <Icon id="check" />}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {open === 'theme' && <Choice title={tx('Тема')} items={THEMES} value={st.theme} onPick={(v) => st.set({ theme: v })} />}
      {open === 'font' && (
        <Sheet onClose={close}>
          <SheetHead title={tx('Размер шрифта')} onClose={close} />
          <div className="body">
            <div className="fld"><label>{tx('Арабский текст')}</label>
              <div className="stepper"><small>{st.arSize} px</small><button onClick={() => st.set({ arSize: Math.max(20, st.arSize - 2) })}>−</button><b /><button onClick={() => st.set({ arSize: Math.min(44, st.arSize + 2) })}>+</button></div>
            </div>
            <div className="fld"><label>{tx('Перевод')}</label>
              <div className="stepper"><small>{st.trSize} px</small><button onClick={() => st.set({ trSize: Math.max(12, st.trSize - 1) })}>−</button><b /><button onClick={() => st.set({ trSize: Math.min(24, st.trSize + 1) })}>+</button></div>
            </div>
            <div className="ayah-day" style={{ marginTop: 8 }}>
              <div className="ar" style={{ fontSize: st.arSize }}>بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>
              <p style={{ fontSize: st.trSize, color: 'var(--text)' }}>{tx('Во имя Аллаха, Милостивого, Милосердного!')}</p>
            </div>
          </div>
        </Sheet>
      )}
      {open === 'news' && <NewsHistory onClose={close} />}
      {open === 'sources' && (
        <Sheet onClose={close}>
          <SheetHead title={tx('Об источниках')} onClose={close} />
          <div className="body ver" style={{ textAlign: 'start', fontSize: 14 }}>
            <p>{tx('• Текст Корана и шрифты мусхафа — Комплекс короля Фахда по изданию Корана (Медина), через Quran.com / QUL.')}</p>
            <p>{tx('• Переводы смыслов: Эльмир Кулиев; Абу Адель.')}</p>
            <p>{tx('• Тафсир ас-Саади (русский перевод) — Quran.com.')}</p>
            <p>{tx('• Аудио: цельные записи сур — Quran.com (quranicaudio.com) и mp3quran.net; отдельные аяты — everyayah.com.')}</p>
            {TAJWEED && (
              <p>{tx('• Таджвид: правила объяснены по книге «Уроки таджвида» (д-р Айман Рушди Сувейд), русская версия — с разрешения составительницы; матны — «Тухфат аль-атфаль» и «аль-Джазарийя», разметка правил в тексте — Quran.com.')}{TEACHER_URL && <>{' '}<button className="linklike" onClick={openTeacher}>{tx('Канал автора книги')}</button></>}</p>
            )}
            <p>{tx('• Азкары «Крепость мусульманина» (Саид аль-Кахтани): тексты и перевод — открытая библиотека my-prayers/muslim-data (Apache-2.0); число повторов и аудио — hisnmuslim.com.')}</p>
            <p>{tx('• Комментарии к аятам, словарь арабских терминов и сведения о земных поклонах — из книги «Перевод смыслов Священного Корана» Э. Кулиева (издание Комплекса короля Фахда); краткое пояснение «История аята» — из книг по асбаб ан-нузуль, переведено с арабского с помощью ИИ.')}</p>
            <p>{tx('• Грамматический разбор слов (корни, формы, части речи) — Quranic Arabic Corpus (Kais Dukes),')}{' '}<a href="https://corpus.quran.com" target="_blank" rel="noreferrer">corpus.quran.com</a>{tx('; открытая копия с исправленными леммами — github.com/mustafa0x/quran-morphology. На нём построены «Слова Корана», разбор слова и частые слова.')}</p>
            <p>{tx('• Роль слова в предложении (ирааб) — The Quranic Treebank,')}{' '}<a href="https://github.com/NoorBayan/Quranic" target="_blank" rel="noreferrer">github.com/NoorBayan/Quranic</a>{' '}{tx('(лицензия MIT); русские названия ролей — наши.')}</p>
            <p>{tx('• «Понятия» (пророки, народы, места, животные, растения) — онтология Quranic Arabic Corpus,')}{' '}<a href="https://corpus.quran.com/ontology.jsp" target="_blank" rel="noreferrer">corpus.quran.com</a>{tx('; «Темы» — тематический указатель аятов Quranic Universal Library,')}{' '}<a href="https://qul.tarteel.ai" target="_blank" rel="noreferrer">qul.tarteel.ai</a>{tx('. Русские названия тем и понятий переведены с английского с помощью ИИ.')}</p>
            <p>{tx('• Цепочки и передатчики хадисов — проект «الجامع» (Hadith Knowledge Graph, Emad Jumaah, CC BY 4.0) и «Такриб ат-Тахзиб» Ибн Хаджара; русский перевод сведений о передатчиках выполнен с помощью ИИ.')}</p>
            <p>{tx('• Вторая версия «Сахиха» аль-Бухари — «Достоверный сборник», перевод Абу Ислама аш-Шаркаси (издание 2026 года), используется с письменного разрешения переводчика.')}</p>
            <p>{tx('• Хадисы: сборники «40 хадисов ан-Навави», «Рияд ас-Салихин» и «Сахих аль-Бухари» (арабский текст и перевод) — isnad.link; темы с объяснениями — «Энциклопедия переведённых пророческих хадисов» HadeethEnc.com.')}</p>
            <p>{tx('• 99 имён Аллаха: список и толкования — Са‘ид аль-Кахтани, «Толкование прекрасных имён Аллаха в свете Корана и Сунны» (пер. Э. Р. Кулиева), текст — «Библиотека Мусульманина»,')}{' '}<a href="https://kitab.center/sharh-asma-qahtani" target="_blank" rel="noreferrer">kitab.center/sharh-asma-qahtani</a>.</p>
          </div>
        </Sheet>
      )}
      <TabBar />
    </div>
  )
}

declare const __BUILD_TIME__: string // время сборки (vite.config.ts)

/** Дописывается к надписи «версия» внизу настроек (только в тестовой версии): время сборки и пометка, если телефон просит уменьшить анимацию.
 *  Помогает понять, что открыта старая версия из кэша или что анимации выключены самим телефоном */
function BuildInfo() {
  if (!location.pathname.includes('/test')) return null // только в тестовой версии; в публичной и в приложении строки нет
  const d = new Date(__BUILD_TIME__)
  const t = d.toLocaleString(locale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  return <><br />{tx('сборка от {t}', { t })}{calm ? <><br />{tx('в телефоне включено «уменьшить анимацию»')}</> : ''}</>
}
