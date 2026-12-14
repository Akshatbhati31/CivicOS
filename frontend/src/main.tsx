import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { AuthProvider } from '@/context/AuthContext'
import { CivicDataProvider } from '@/context/CivicDataContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CivicDataProvider>
          <App />
        </CivicDataProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
