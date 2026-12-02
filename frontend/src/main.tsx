import { StrictMode } from 'react'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AuthProvider } from './auth/AuthContext'
import { theme } from './theme'
import {
  PublicLegalPage,
  resolvePublicLegalDocument,
} from './views/public/PublicLegalPage'
import './styles.css'

const publicLegalDocument = resolvePublicLegalDocument(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {publicLegalDocument ? (
        <PublicLegalPage document={publicLegalDocument} />
      ) : (
        <AuthProvider>
          <App />
        </AuthProvider>
      )}
    </ThemeProvider>
  </StrictMode>,
)
