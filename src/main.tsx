import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import './index.css'
import { rootRoute } from './routes/__root'
import { indexRoute } from './routes/index'
import { authCallbackRoute } from './routes/auth.callback'
import { privacyRoute } from './routes/privacy'
import { termsRoute } from './routes/terms'
import Splash from './Splash'
import { initializeAppSecurity } from './lib/services/security-service'
// Global Error & Freeze Diagnostics
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    console.error('🚨 [HPRIME CLIENT ERROR]:', event.error || event.message)
  })
  window.addEventListener('unhandledrejection', (event) => {
    console.error('🚨 [UNHANDLED REJECTION]:', event.reason)
  })
}
// Initialize OWASP & freeRASP runtime application self-protection
initializeAppSecurity()

// 1. Create Route Tree
const routeTree = rootRoute.addChildren([indexRoute, authCallbackRoute, privacyRoute, termsRoute])

// 2. Create TanStack Router Instance
const router = createRouter({ 
  routeTree,
  scrollRestoration: false,
})

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

// 3. Create TanStack Query Client
const queryClient = new QueryClient()

// 4. Root App: Splash OR App — never both
function Root() {
  const [showSplash, setShowSplash] = useState(true)

  if (showSplash) {
    return <Splash finish={() => setShowSplash(false)} />
  }

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)
