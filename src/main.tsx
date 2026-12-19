import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary'

// Tela que não carregou porque o app foi atualizado em segundo plano: recarrega na versão
// nova, que já está guardada no aparelho. No máximo uma vez por minuto, para não ficar em loop.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('airtech:reloadedAt') || 0)
  if (!navigator.serviceWorker?.controller || Date.now() - last < 60000) return
  event.preventDefault()
  sessionStorage.setItem('airtech:reloadedAt', String(Date.now()))
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
