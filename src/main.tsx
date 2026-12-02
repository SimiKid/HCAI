import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles/tokens.css'
import './styles/app.css'
import { App } from './App'

// opened on its own (not inside the presentation page, which has its own phone): show the app in a phone frame on big screens
if (window.parent === window) document.documentElement.classList.add('standalone')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
