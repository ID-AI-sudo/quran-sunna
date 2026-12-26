import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { ReciterList } from '../../components/ReciterList'
import { Sheet, SheetHead } from '../../components/ui'
import { useQuranMeta } from '../../hooks/useQuranMeta'
import { fontVariant } from '../../lib/fonts'
import { knownCards } from '../../lib/knownSurahs'
import { KnownSurahsSheet } from '../hifz/quran/KnownSurahsSheet'
import { downloadAudio, downloadFonts, downloadLangPack, langPackFiles, queueLangPack } from '../../lib/offline'
import { buildPlan, DEFAULT_ANSWERS, perDay, type Goal, type PlanAnswers } from '../../lib/plan'
import { resizeAvatar, useProfile } from '../../lib/profile'
import { haptic } from '../../lib/telegram'
import { Capacitor } from '@capacitor/core'
import { RECITERS } from '../../store/player'
import { useStore } from '../../store/settings'
import { useUi } from '../../store/ui'
import { WORD_PARSE } from '../../store/wordSheet'
import './onboarding.css'
import { Opt } from './Opt'
import { changeLang, currentLang, LANGS, t } from '../../i18n'
import { defaultTafsir, defaultTranslation, tafsirById, translationById } from '../../lib/translations'
import { QuranSourceList } from '../../components/QuranSourceList'
import { AccountStep, canSignIn } from '../profile/Account'
import { ACADEMY, PRAYER } from '../../lib/features'
import { PrayerSetupBody } from '../prayer/PrayerSetup'
import { PRAYER_NOTIFY } from '../../lib/prayerNotify'

type Step = 'welcome' | 'account' | 'profile' | 'sources' | 'quran' | 'hadith' | 'goals' | 'time' | 'plan' | 'prayer' | 'download' | 'bukhari'
// «Чей перевод Бухари» — только по-русски: вторая версия перевода есть только на русском
// «Время намаза» — пока только в тестовой версии
const STEPS: Step[] = (['welcome', 'account', 'profile', 'sources', 'quran', 'hadith', 'goals', 'time', 'plan', 'prayer', 'download', 'bukhari'] as Step[]).filter((s) => (s !== 'bukhari' || currentLang() === 'ru') && (s !== 'account' || canSignIn()) && (s !== 'prayer' || PRAYER)
  // с «Академией» вопросы про учёбу задаются там, отдельным опросом
  && (!ACADEMY || !['quran', 'hadith', 'goals', 'time', 'plan'].includes(s)))
const isIos = Capacitor.getPlatform() === 'ios'

/** Первый запуск: имя и фото → вопросы → личный план → что скачать сразу. Оформление — светлая «объёмная» карточка, как в макете B. */
export function Onboarding({ onClose }: { onClose: () => void }) {
  const st = useStore()
  const nav = useNavigate()
  const meta = useQuranMeta()
  const theme = useUi((s) => s.theme)
  const pr = useProfile()
  const [i, setI] = useState(0)
  const [a, setA] = useState<PlanAnswers>(st.plan ?? DEFAULT_ANSWERS)
  const [name, setName] = useState(st.profName)
  const [photo, setPhoto] = useState(st.profPhoto)
  const [tajweed, setTajweed] = useState(isIos)
  const [audio, setAudio] = useState<'j30' | 'plan' | 'all' | 'none'>('j30')
  const [rec, setRec] = useState(false)
  const [bukhari, setBukhari] = useState<'main' | 'sharkasi'>(st.hdBukhari)
  const [knownOpen, setKnownOpen] = useState(false)
  const [prNow, setPrNow] = useState<boolean | null>(null) // время намаза: настроить сейчас или позже
  const [src, setSrc] = useState<null | 'tr' | 'tf'>(null)
  // материалы на языке интерфейса (не русском): сразу одним пакетом — по умолчанию да
  const [langPack, setLangPack] = useState(currentLang() !== 'ru')
  const [packMb, setPackMb] = useState<number | null>(null)
  useEffect(() => { if (currentLang() !== 'ru') langPackFiles().then((p) => setPackMb(p.bytes / 1e6)).catch(() => {}) }, [st.translation, st.tafsir])
  // перевод в начале опроса: если его сменили, после опроса перезапускаем (уже загруженные суры — с прежним)
  const trAtStart = useRef(st.translation)
  const file = useRef<HTMLInputElement>(null)
  const step = STEPS[i]
  const plan = buildPlan(a)
  const shownPhoto = photo || pr.photo

  const skip = () => { st.set({ obSeen: true }); onClose() }
  // вошли в аккаунт на шаге «Аккаунт»: с сервера пришли имя/фото — подставить; если анкету уже проходили на другом устройстве — закрыть
  useEffect(() => { if (!name && st.profName) setName(st.profName); if (!photo && st.profPhoto) setPhoto(st.profPhoto) }, [st.profName, st.profPhoto]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === 'account' && st.obDone) { onClose(); nav('/') } }, [st.obDone]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => { haptic.tap(); setI((n) => Math.min(STEPS.length - 1, n + 1)) }
  const back = () => { haptic.tap(); setI((n) => Math.max(0, n - 1)) }
  const toggleGoal = (g: Goal) => setA((x) => ({ ...x, goals: x.goals.includes(g) ? x.goals.filter((y) => y !== g) : [...x.goals, g] }))

  const finish = () => {
    haptic.success()
    st.set({ obDone: true, obSeen: true, hdBukhari: bukhari, hdAsked: true, ...(PRAYER ? { prAsked: true } : {}), ...(ACADEMY ? {} : { plan: a, hzPerDay: perDay(a.minutes) }), profName: name.trim().slice(0, 40), profPhoto: photo })
    // скачивание идёт в фоне, прогресс — в Настройки → Загрузки
    const jobs: (() => Promise<unknown>)[] = []
    // суры, которые человек отметил как заученные, становятся карточками заучивания
    const known = !ACADEMY && a.quran === 'custom' ? a.known ?? [] : []
    if (known.length) jobs.push(() => knownCards(known).then((c) => st.qhMarkKnown(known, c)))
    if (tajweed) jobs.push(() => downloadFonts(fontVariant(true, theme)))
    if (audio !== 'none' && meta) {
      const ids = new Set(audio === 'all' ? meta.surahs.map((s) => s.id) : audio === 'j30' ? meta.surahs.filter((s) => s.id >= 78).map((s) => s.id) : plan.flatMap((p) => p.surahs ?? []))
      const list = meta.surahs.filter((s) => ids.has(s.id))
      if (list.length) jobs.push(() => downloadAudio(st.reciter, list, audio === 'all' ? t('Весь Коран') : t('Аудио из плана')))
    }
    const reload = useStore.getState().translation !== trAtStart.current
    // после перезапуска загрузки обрываются — тогда пакет скачается сразу после запуска (resumeLangPack)
    if (langPack && currentLang() !== 'ru') { if (reload) queueLangPack(); else jobs.unshift(() => downloadLangPack()) }
    jobs.reduce((p, j) => p.then(j).catch(() => {}), Promise.resolve<unknown>(undefined))
    onClose()
    nav('/')
    if (reload) setTimeout(() => location.reload(), 150)
  }

  const hero = step === 'welcome'
  const progress = Math.round((i / (STEPS.length - 1)) * 100)
  const pace = perDay(a.minutes)

  return (
    <div className="ob" data-step={step}>
      {hero ? (
        <>
          <div className="ob-blob b1" /><div className="ob-blob b2" />
          {/* язык интерфейса: выбор перезапускает приложение на новом языке, опросник начнётся заново */}
          <div className="ob-langs" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l.id} lang={l.id} className={'ob-lang' + (currentLang() === l.id ? ' on' : '')} onClick={() => { if (l.id === currentLang()) return; haptic.tap(); st.set({ translation: defaultTranslation(l.id), tafsir: defaultTafsir(l.id) }); changeLang(l.id) }}>{l.native}</button>
            ))}
          </div>
          <div className="ob-card3d"><span>قرآن</span></div>
          <div className="ob-hero-t">
            <h1>{t('Коран и Сунна')}<br />{t('рядом каждый день')}</h1>
            <p>{ACADEMY ? t('Читайте, слушайте и заучивайте. Сначала несколько вопросов, чтобы всё настроить.') : t('Читайте, слушайте и заучивайте. Расскажите о себе, и мы составим личный план.')}</p>
          </div>
          <div className="ob-foot">
            <button className="ob-btn" onClick={next}>{t('Начать')}</button>
            <button className="ob-skip" onClick={skip}>{t('Пропустить')}</button>
          </div>
        </>
      ) : (
        <>
          <div className="ob-top">
            <button className="ob-back" onClick={back} aria-label={t('Назад')}><Icon id="back" /></button>
            <div className="ob-bar"><i style={{ width: progress + '%' }} /></div>
            <button className="ob-skip sm" onClick={skip}>{t('Пропустить')}</button>
          </div>
          <div className="ob-body">
            {step === 'account' && (
              <>
                <h2>{t('Войдите в аккаунт')}</h2>
                <p className="ob-p">{t('Прогресс сохранится в аккаунте: не потеряется при смене телефона и будет на всех ваших устройствах. Уже пользовались приложением — войдите, и всё вернётся.')}</p>
                <AccountStep />
                <p className="ob-p" style={{ marginTop: 14 }}>{t('Можно и без аккаунта — нажмите «Далее». Войти можно позже в профиле.')}</p>
              </>
            )}
            {step === 'profile' && (
              <>
                <h2>{t('Как вас зовут?')}</h2>
                <p className="ob-p">{t('Имя и фото можно изменить позже в профиле')}</p>
                <div className="ob-ava">
                  <button className="ob-avabtn" onClick={() => file.current?.click()} aria-label={t('Выбрать фото')}>
                    {shownPhoto ? <img src={shownPhoto} alt="" /> : (name.trim()[0] ?? pr.initial).toUpperCase()}
                    <span className="ob-cam"><Icon id="plus" /></span>
                  </button>
                  <input ref={file} type="file" accept="image/*" hidden
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) resizeAvatar(f).then(setPhoto).catch(() => {}); e.target.value = '' }} />
                </div>
                <input className="ob-input" value={name} maxLength={40} placeholder={t('Ваше имя')} onChange={(e) => setName(e.target.value)} />
              </>
            )}
            {step === 'sources' && (
              <>
                <h2>{t('Перевод и тафсир')}</h2>
                <p className="ob-p">{t('Мы подобрали их под ваш язык. Нажмите, чтобы выбрать другой. Поменять можно в любой момент: Настройки → Переводы и источники.')}</p>
                <div className="ob-opts">
                  <Opt icon={<Icon id="book" />} title={translationById(st.translation).name} sub={t('Перевод смыслов Корана')} on onClick={() => setSrc('tr')} />
                  <Opt icon={<Icon id="scroll" />} title={tafsirById(st.tafsir).name} sub={t('Тафсир — в окне аята')} on onClick={() => setSrc('tf')} />
                </div>
                {src && (
                  <Sheet onClose={() => setSrc(null)} tall>
                    <SheetHead title={src === 'tr' ? t('Перевод смыслов') : t('Тафсир')} onClose={() => setSrc(null)} />
                    <div className="body"><QuranSourceList kind={src} noReload onDone={() => setSrc(null)} /></div>
                  </Sheet>
                )}
              </>
            )}
            {step === 'quran' && (
              <>
                <h2>{t('Что вы уже знаете из Корана?')}</h2>
                <p className="ob-p">{t('Это поможет выбрать, с чего начать')}</p>
                <div className="ob-opts">
                  <Opt icon="0" title={t('Пока ничего')} sub={t('Начнём с самого простого')} on={a.quran === 'none'} onClick={() => setA({ ...a, quran: 'none' })} />
                  <Opt icon={<Icon id="check" />} title={t('Короткие суры')} sub={t('Аль-Фатиха, Аль-Ихлас…')} on={a.quran === 'short'} onClick={() => setA({ ...a, quran: 'short' })} />
                  <Opt icon="30" title={t('Часть джуза 30')} sub={t('Несколько сур для намаза')} on={a.quran === 'j30'} onClick={() => setA({ ...a, quran: 'j30' })} />
                  <Opt icon="+" title={t('Больше')} sub={t('Продолжу с того места')} on={a.quran === 'more'} onClick={() => setA({ ...a, quran: 'more' })} />
                  <Opt icon={<Icon id="rows" />} title={t('Выберу сам')} sub={a.quran === 'custom' && a.known?.length ? t('Отмечено сур: {n}', { n: a.known.length }) : t('Отмечу суры, которые знаю наизусть')} on={a.quran === 'custom'} onClick={() => setKnownOpen(true)} />
                </div>
              </>
            )}
            {step === 'hadith' && (
              <>
                <h2>{t('А хадисы?')}</h2>
                <p className="ob-p">{t('Сколько хадисов вы уже знаете')}</p>
                <div className="ob-opts">
                  <Opt icon="0" title={t('Пока ничего')} on={a.hadith === 'none'} onClick={() => setA({ ...a, hadith: 'none' })} />
                  <Opt icon={<Icon id="scroll" />} title={t('Несколько хадисов')} sub={t('Знаю отдельные')} on={a.hadith === 'few'} onClick={() => setA({ ...a, hadith: 'few' })} />
                  <Opt icon="40" title={t('40 хадисов ан-Навави')} sub={t('Частично или полностью')} on={a.hadith === 'nawawi'} onClick={() => setA({ ...a, hadith: 'nawawi' })} />
                </div>
              </>
            )}
            {step === 'goals' && (
              <>
                <h2>{t('Что хотите учить?')}</h2>
                <p className="ob-p">{t('Можно выбрать несколько')}</p>
                <div className="ob-opts">
                  <Opt icon={<Icon id="book" />} title={t('Коран')} sub={t('Суры и аяты')} on={a.goals.includes('quran')} onClick={() => toggleGoal('quran')} />
                  <Opt icon={<Icon id="scroll" />} title={t('Хадисы')} sub={t('40 хадисов, Рияд ас-Салихин')} on={a.goals.includes('hadith')} onClick={() => toggleGoal('hadith')} />
                  {WORD_PARSE && <Opt icon={<Icon id="font" />} title={t('Арабские слова')} sub={t('100 самых частых слов — чтобы лучше понимать Коран')} on={a.goals.includes('words')} onClick={() => toggleGoal('words')} />}
                  <Opt icon={<Icon id="star" />} title={t('99 имён Аллаха')} sub={t('Значения и заучивание')} on={a.goals.includes('names')} onClick={() => toggleGoal('names')} />
                  <Opt icon={<Icon id="hands" />} title={t('Азкары')} sub={t('Утренние и вечерние')} on={a.goals.includes('azkar')} onClick={() => toggleGoal('azkar')} />
                </div>
              </>
            )}
            {step === 'time' && (
              <>
                <h2>{t('Сколько времени в день?')}</h2>
                <p className="ob-p">{t('Небольшое время каждый день лучше, чем много раз в неделю')}</p>
                <div className="ob-opts">
                  {([[5, t('Немного, но каждый день')], [10, t('Спокойный темп')], [20, t('Хороший темп')], [30, t('Серьёзно настроен')]] as const).map(([m, s]) => (
                    <Opt key={m} icon={m} title={m === 30 ? t('30 минут и больше') : t('{m} минут', { m })} sub={s} on={a.minutes === m} onClick={() => setA({ ...a, minutes: m })} />
                  ))}
                </div>
              </>
            )}
            {step === 'plan' && (
              <>
                <h2>{t('Ваш личный план')}</h2>
                <p className="ob-p">{pace === 1 ? t('Идём по очереди. Когда закрепите шаг, переходите к следующему. Примерно {pace} новый аят или хадис в день.', { pace }) : t('Идём по очереди. Когда закрепите шаг, переходите к следующему. Примерно {pace} новых аята или хадиса в день.', { pace })}</p>
                <div className="ob-plan">
                  {plan.length === 0 && <div className="ob-empty">{t('Выберите, что учить, на предыдущем шаге')}</div>}
                  {plan.map((p, n) => (
                    <div key={n} className="ob-step">
                      <span className="ob-orb">{n + 1}</span>
                      <span className="ob-t"><b>{p.title}</b><small>{p.sub}</small></span>
                    </div>
                  ))}
                </div>
                <p className="ob-note">{t('План можно изменить в Настройки → Личный план')}</p>
              </>
            )}
            {step === 'prayer' && (
              <>
                <h2>{t('Время намаза')}</h2>
                <p className="ob-p">{t('Покажем время намазов на главной')}{PRAYER_NOTIFY ? t(' и пришлём уведомление о каждом') : ''}{t('. Настроить сейчас или потом?')}</p>
                <div className="ob-opts">
                  <Opt icon={<Icon id="kaaba" />} title={t('Настроить сейчас')} sub={t('Город и метод расчёта')} on={prNow === true} onClick={() => setPrNow(true)} />
                  <Opt icon={<Icon id="clock" />} title={t('Потом')} sub={t('На главной: нажмите на плитки времени намаза')} on={prNow === false} onClick={() => setPrNow(false)} />
                </div>
                {prNow && <div className="ob-prayer"><PrayerSetupBody /></div>}
              </>
            )}
            {step === 'download' && (
              <>
                <h2>{t('Что скачать сразу?')}</h2>
                <p className="ob-p">{t('Всё необязательно. Остальное можно скачать позже в Настройки → Загрузки.')}</p>
                <div className="ob-opts">
                  {currentLang() !== 'ru' && (
                    <Opt icon={<Icon id="download" />} title={t('Материалы на вашем языке')} sub={packMb !== null ? t('Перевод, тафсир, хадисы, азкары · около {mb} МБ', { mb: Math.max(1, Math.round(packMb)) }) : t('Перевод, тафсир, хадисы, азкары')} on={langPack} onClick={() => setLangPack(!langPack)} />
                  )}
                  {isIos && (
                    <Opt icon={<Icon id="eye" />} title={t('Цветной таджвид')} sub={t('Около 185 МБ для текущей темы')} on={tajweed} onClick={() => setTajweed(!tajweed)} />
                  )}
                  <button className="ob-opt" onClick={() => { haptic.tap(); setRec(true) }}>
                    <span className="ob-orb"><Icon id="sound" /></span>
                    <span className="ob-t"><b>{t('Чтец')}</b><small>{(RECITERS[st.reciter] ?? RECITERS.alafasy).name}</small></span>
                    <span className="ob-chev"><Icon id="right" /></span>
                  </button>
                </div>
                <div className="ob-label">{t('Аудио для этого чтеца')}</div>
                <div className="ob-pills">
                  {([['j30', t('Джуз 30')], ...(ACADEMY ? [] : [['plan', t('Суры из плана')] as const]), ['all', t('Весь Коран')], ['none', t('Не нужно')]] as const).map(([k, l]) => (
                    <button key={k} className={audio === k ? 'on' : ''} onClick={() => { haptic.tap(); setAudio(k) }}>{l}</button>
                  ))}
                </div>
                <p className="ob-note">{audio === 'all' ? t('Весь Коран — это много места (сотни МБ), лучше по Wi‑Fi. Прогресс виден в Настройки → Загрузки.') : t('Лучше скачивать по Wi‑Fi. Прогресс виден в Настройки → Загрузки.')}</p>
              </>
            )}
            {step === 'bukhari' && (
              <>
                <h2>{t('Чей перевод хадисов читать?')}</h2>
                <p className="ob-p">{t('Это про «Сахих» аль-Бухари. Поменять можно в любой момент: Настройки → Переводы и источники.')}</p>
                <div className="ob-opts">
                  <Opt icon={<Icon id="scroll" />} title={t('Основная версия')} sub={t('Полный перевод, 97 книг, с цепочками передатчиков')} on={bukhari === 'main'} onClick={() => setBukhari('main')} />
                  <Opt icon={<Icon id="book" />} title={t('Абу Ислам аш-Шаркаси')} sub={t('«Достоверный сборник»')} on={bukhari === 'sharkasi'} onClick={() => setBukhari('sharkasi')} />
                </div>
              </>
            )}
          </div>
          <div className="ob-foot">
            {step === STEPS[STEPS.length - 1] ? <button className="ob-btn" onClick={finish}>{t('Готово')}</button> : <button className="ob-btn" onClick={next}>{t('Далее')}</button>}
          </div>
        </>
      )}
      {knownOpen && meta && (
        <KnownSurahsSheet surahs={meta.surahs} initial={a.known ?? []} onClose={() => setKnownOpen(false)}
          onSave={(ids) => { setA({ ...a, quran: ids.length ? 'custom' : 'none', known: ids }); setKnownOpen(false) }} />
      )}
      {rec && (
        <Sheet onClose={() => setRec(false)} tall>
          <SheetHead title={t('Чтец')} onClose={() => setRec(false)} />
          <div className="body"><ReciterList onDone={() => setRec(false)} /></div>
        </Sheet>
      )}
    </div>
  )
}
