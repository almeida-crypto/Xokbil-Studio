import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { completeAuthCallbackFromUrl } from '../../apis/auth'
import { App } from './app/App'
import { prepareInstall } from './lib/install'
import { OfflineNotice } from './ui/AppStatus'
import './styles.css'

prepareInstall()

async function mountApp() {
  const initialAuthCallback = await completeAuthCallbackFromUrl()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <OfflineNotice />
      <HashRouter>
        <App initialAuthCallback={initialAuthCallback} />
      </HashRouter>
    </StrictMode>,
  )
}

void mountApp()
