import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './app.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <h1 className="font-display text-4xl text-stripe">Cincy Gameday</h1>
  </StrictMode>,
)
