import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { initPwaUpdate } from './pwaUpdate'
import './index.css'
import './i18n'
import App from './App.jsx'
import { initTheme } from './utils/themeStore'

// Before the first render, so the page never paints in the wrong theme.
initTheme()
initPwaUpdate()

// Mobile browsers skip :active/tap-highlight rendering on pages with no
// touch listeners (treated as passively scrollable) -- this one-time no-op
// listener makes tap feedback on the footer icon links actually render.
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
