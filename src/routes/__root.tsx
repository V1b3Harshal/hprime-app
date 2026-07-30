import { useEffect } from 'react'
import { createRootRoute, Outlet } from '@tanstack/react-router'
import { SplashScreen } from '@capacitor/splash-screen'
import { AuthModal } from '../components/auth/AuthModal'
import { UpdateBanner } from '../components/UpdateBanner'
import { AuthProvider } from '@/components/auth-provider'
import { UserContentProvider } from '@/components/user-content-provider'
import { PanelProvider } from '@/components/panel-provider'
import { NotificationsProvider } from '@/components/notifications-provider'
import { SettingsProvider } from '@/components/settings-provider'
import { MediaModalProvider } from '@/components/media-modal-provider'
import { SearchModalProvider } from '@/components/search-modal-provider'
import { SiteHeader } from '@/components/site-header'
import { PullToRefresh } from '@/components/ui/pull-to-refresh'

export const rootRoute = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  useEffect(() => {
    // Hide native Android splash as soon as fully-styled App Shell is mounted
    SplashScreen.hide().catch(() => {})
  }, [])
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-[#E50914] selection:text-white animate-in fade-in duration-500 ease-out">
      <AuthProvider>
        <UserContentProvider>
          <PanelProvider>
            <NotificationsProvider>
              <SettingsProvider>
                <MediaModalProvider>
                  <SearchModalProvider>
                    <div className="relative flex min-h-screen flex-col pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
                      <SiteHeader />
                      <main className="flex-1">
                        <PullToRefresh>
                          <Outlet />
                        </PullToRefresh>
                      </main>
                    </div>
                    <AuthModal />
                    <UpdateBanner />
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
