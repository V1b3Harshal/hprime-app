import { useEffect } from 'react'
import { createRootRoute, Outlet } from '@tanstack/react-router'
import { SplashScreen } from '@capacitor/splash-screen'
import { StatusBar, Style } from '@capacitor/status-bar'
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import { AuthModal } from '../components/auth/AuthModal'
import { UpdateBanner } from '../components/UpdateBanner'
import { SingleDeviceModal } from '@/components/single-device-modal'
import { AuthProvider } from '@/components/auth-provider'
import { UserContentProvider } from '@/components/user-content-provider'
import { PanelProvider } from '@/components/panel-provider'
import { NotificationsProvider } from '@/components/notifications-provider'
import { SettingsProvider } from '@/components/settings-provider'
import { MediaModalProvider } from '@/components/media-modal-provider'
import { KillSwitchProvider } from '@/components/kill-switch-provider'
import { TopAppHeader } from '@/components/organisms/top-app-header'
import { BottomNavBar } from '@/components/organisms/bottom-nav-bar'

import { PlayerErrorBoundary as AppErrorBoundary } from '@/components/ui/error-boundary'

export const rootRoute = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  useEffect(() => {
    // Make status bar transparent overlay webview on Android / iOS
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {})
    StatusBar.setBackgroundColor({ color: '#00000000' }).catch(() => {})

    // Hide native Android splash as soon as fully-styled App Shell is mounted
    SplashScreen.hide().catch(() => {})
    CapacitorUpdater.notifyAppReady().catch(() => {})

    // Global Native App Protection: Disable right-click, text selection callouts, & image dragging
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      e.preventDefault()
    }

    const handleDragStart = (e: DragEvent) => {
      e.preventDefault()
    }

    document.addEventListener('contextmenu', handleContextMenu, { capture: true })
    document.addEventListener('dragstart', handleDragStart, { capture: true })

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu, { capture: true })
      document.removeEventListener('dragstart', handleDragStart, { capture: true })
    }
  }, [])

  return (
    <div className="min-h-screen bg-[#000000] text-foreground select-none animate-in fade-in duration-500 ease-out">
      <AuthProvider>
        <KillSwitchProvider>
          <UserContentProvider>
            <PanelProvider>
              <NotificationsProvider>
                <SettingsProvider>
                  <MediaModalProvider>
                    <div className="relative flex min-h-screen flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))]">
                      <TopAppHeader />
                      <main className="flex-1">
                        <AppErrorBoundary fallbackTitle="View Unavailable" fallbackMessage="An error occurred while loading this section. Tap retry to recover.">
                          <Outlet />
                        </AppErrorBoundary>
                      </main>
                      <BottomNavBar />
                    </div>
                    <AuthModal />
                    <SingleDeviceModal />
                    <UpdateBanner />
                  </MediaModalProvider>
                </SettingsProvider>
              </NotificationsProvider>
            </PanelProvider>
          </UserContentProvider>
        </KillSwitchProvider>
      </AuthProvider>
    </div>
  )
}
