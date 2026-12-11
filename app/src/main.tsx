import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import './styles/tajweed.css'
import { initLang } from './i18n'

// Словарь языка грузим раньше остального кода: тексты-константы в модулях переводятся при загрузке
initLang().finally(async () => {
  const [{ default: App }, { WhatsNew }] = await Promise.all([import('./App'), import('./components/WhatsNew')])
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <WhatsNew />
    </StrictMode>,
  )
})
