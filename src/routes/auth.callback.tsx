import { useEffect } from 'react'
import { createRoute } from '@tanstack/react-router'
import { rootRoute } from './__root'
import { supabase } from '../lib/supabase'

export const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth/callback',
  component: AuthCallbackComponent,
})

function AuthCallbackComponent() {
  useEffect(() => {
    let isMounted = true

    const handleCallback = async () => {
      try {
        const searchParams = new URLSearchParams(window.location.search)
        const code = searchParams.get('code')

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) console.error('[AuthCallback] Code exchange error:', error)
        } else {
          const { data: { session } } = await supabase.auth.getSession()
          if (!session) {
            console.warn('[AuthCallback] No session or code found in URL')
          }
        }
      } catch (err) {
        console.error('[AuthCallback] Callback handling error:', err)
      } finally {
        if (isMounted) {
          window.location.href = '/'
        }
      }
    }

    handleCallback()

    // Safety timeout in case window navigation takes time
    const timer = setTimeout(() => {
      if (isMounted) {
        window.location.href = '/'
      }
    }, 2500)

    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [])

  return (
    <div className="flex min-h-screen items-center justify-center bg-black text-white">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#E50914] border-t-transparent"></div>
        <p className="text-sm text-white/60">Completing sign in...</p>
      </div>
    </div>
  )
}
