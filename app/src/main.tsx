import './lib/scope' // тестовая версия хранит данные отдельно от основной — до любого чтения хранилища
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import './styles/tajweed.css'
import './styles/khatm.css'
import { initLang } from './i18n'
import { readShareLink } from './lib/shareLink'

const render = (node: ReactNode) => createRoot(document.getElementById('root')!).render(<StrictMode>{node}</StrictMode>)

// Открыта страница «Поделиться картинкой» (из Telegram на Android), а не само приложение
const share = readShareLink()
if (share) {
  document.documentElement.dataset.theme = share.theme
  // язык — как в мини-приложении, если в этом браузере его ещё не выбирали
  try { if (!localStorage.getItem('lang')) localStorage.setItem('lang', share.lang) } catch { /* нет хранилища */ }
}

// Словарь языка грузим раньше остального кода: тексты-константы в модулях переводятся при загрузке
initLang().finally(async () => {
  if (share) {
    const { SharePage } = await import('./screens/SharePage')
    render(<SharePage data={share} />)
    return
  }
  const [{ default: App }, { WhatsNew }] = await Promise.all([import('./App'), import('./components/WhatsNew')])
  render(<><App /><WhatsNew /></>)
})
