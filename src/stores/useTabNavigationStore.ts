import { create } from 'zustand'
import { useUserStore } from './useUserStore'
import { useAuthModalStore } from './useAuthModalStore'
import { haptics } from '@/lib/haptics'

export type TabId = 'home' | 'search' | 'notifications' | 'settings'

interface TabNavigationState {
    activeTab: TabId
    previousTab: TabId | null
    setActiveTab: (tab: TabId) => void
    navigateToTab: (tab: TabId) => void
}

export const useTabNavigationStore = create<TabNavigationState>((set, get) => ({
    activeTab: 'home',
    previousTab: null,
    setActiveTab: (tab) => set({ activeTab: tab }),
    navigateToTab: (tab) => {
        haptics.light()
        const user = useUserStore.getState().user

        // Dismiss any open full-screen modals/panels upon switching tabs
        if (typeof window !== 'undefined' && typeof (window as any).__hprimeCloseAllPanels === 'function') {
            (window as any).__hprimeCloseAllPanels()
        }

        // Guest user lockout: Search and Notifications require authentication
        if (!user && (tab === 'search' || tab === 'notifications')) {
            useAuthModalStore.getState().openModal({
                title: tab === 'search' ? 'Sign in to Search' : 'Sign in to view Alerts',
                description: tab === 'search'
                    ? 'Sign in to search the full 4K library, explore genres, and discover movies & TV shows.'
                    : 'Sign in to receive notifications about new episodes, releases, and updates.'
            })
            return
        }
        set({
            previousTab: get().activeTab,
            activeTab: tab
        })
    }
}))
