import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { completeAuthCallbackFromUrl } from '../../apis/authCallback'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { reloadOnNewVersion } from './lib/freshVersion'
import { prepareInstall } from './lib/install'
import { OfflineNotice } from './ui/AppStatus'
import './styles.css'

reloadOnNewVersion()
prepareInstall()

async function mountApp() {
  const initialAuthCallback = await completeAuthCallbackFromUrl()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <OfflineNotice />
      <HashRouter>
        <ErrorBoundary>
          <App initialAuthCallback={initialAuthCallback} />
        </ErrorBoundary>
      </HashRouter>
    </StrictMode>,
  )
}

void mountApp()
