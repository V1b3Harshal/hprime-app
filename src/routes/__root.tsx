import { useEffect } from 'react'
import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AuthModal } from '../components/auth/AuthModal'
import { AuthProvider } from '@/components/auth-provider'
import { UserContentProvider } from '@/components/user-content-provider'
import { PanelProvider } from '@/components/panel-provider'
import { NotificationsProvider } from '@/components/notifications-provider'
import { SettingsProvider } from '@/components/settings-provider'
import { MediaModalProvider } from '@/components/media-modal-provider'
import { SearchModalProvider } from '@/components/search-modal-provider'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { SecurityShield } from '@/components/security-shield'
import { supabase } from '../lib/supabase'
import { useUserStore } from '../stores/useUserStore'

export const rootRoute = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  const { setSession, setLoading } = useUserStore()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [setSession, setLoading])

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-[#E50914] selection:text-white">
      <AuthProvider>
        <UserContentProvider>
          <PanelProvider>
            <NotificationsProvider>
              <SettingsProvider>
                <MediaModalProvider>
                  <SearchModalProvider>
                    <div className="relative flex min-h-screen flex-col">
                      <SiteHeader />
                      <main className="flex-1">
                        <Outlet />
                      </main>
                      <SiteFooter />
                    </div>
                    <AuthModal />
                    <SecurityShield />
                  </SearchModalProvider>
                </MediaModalProvider>
              </SettingsProvider>
            </NotificationsProvider>
          </PanelProvider>
        </UserContentProvider>
      </AuthProvider>
    </div>
  )
}
