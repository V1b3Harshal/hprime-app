import { create } from 'zustand'

interface AuthModalState {
  isOpen: boolean
  title?: string
  description?: string
  openModal: (options?: { title?: string; description?: string }) => void
  closeModal: () => void
}

export const useAuthModalStore = create<AuthModalState>((set) => ({
  isOpen: false,
  title: 'Sign in to continue',
  description: 'Sign in to sync your progress, save your watchlist, and continue watching seamlessly across your devices.',
  openModal: (options) =>
    set({
      isOpen: true,
      title: options?.title ?? 'Sign in to continue',
      description:
        options?.description ??
        'Sign in to sync your progress, save your watchlist, and continue watching seamlessly across your devices.',
    }),
  closeModal: () => set({ isOpen: false }),
}))
