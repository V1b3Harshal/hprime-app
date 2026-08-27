import { createRoute } from '@tanstack/react-router'
import { rootRoute } from './__root'
import BrowseClient from '@/components/browse-client'
import { SearchScreen } from '@/components/screens/search-screen'
import { NotificationsScreen } from '@/components/screens/notifications-screen'
import { SettingsScreen } from '@/components/screens/settings-screen'
import { useTabNavigationStore } from '@/stores/useTabNavigationStore'

export const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: IndexPage,
})

function IndexPage() {
  const activeTab = useTabNavigationStore((s) => s.activeTab)

  switch (activeTab) {
    case 'search':
      return <SearchScreen />
    case 'notifications':
      return <NotificationsScreen />
    case 'settings':
      return <SettingsScreen />
    case 'home':
    default:
      return <BrowseClient />
  }
}
