import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './styles/tokens.css'
import './styles/app.css'
import { App } from './App'

// opened on its own (not inside the presentation page, which has its own phone): show the app in a phone frame on big screens
const standalone = window.parent === window
if (standalone) document.documentElement.classList.add('standalone')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// on a laptop the design rationale can be opened next to the phone; a phone never loads it
if (standalone) {
  const wide = window.matchMedia('(min-width: 1000px) and (min-height: 700px)')
  const mount = async () => {
    if (!wide.matches || document.getElementById('rationale')) return
    const { Dock } = await import('./present/Dock')
    const el = document.createElement('div')
    el.id = 'rationale'
    el.style.display = 'contents'
    document.body.appendChild(el)
    createRoot(el).render(<StrictMode><Dock /></StrictMode>)
  }
  void mount()
  wide.addEventListener('change', () => void mount())
}
