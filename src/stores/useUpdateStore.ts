import { create } from 'zustand'
import { UpdateManifest } from '@/lib/auto-updater'

export type UpdateStatus = 'IDLE' | 'CHECKING' | 'AVAILABLE' | 'DOWNLOADING' | 'APPLYING' | 'SUCCESS' | 'ERROR'

interface UpdateState {
  status: UpdateStatus
  progress: number
  manifest: UpdateManifest | null
  errorMsg: string | null
  dismissed: boolean

  setStatus: (status: UpdateStatus) => void
  setProgress: (progress: number) => void
  setManifest: (manifest: UpdateManifest | null) => void
  setError: (msg: string | null) => void
  dismiss: () => void
  reset: () => void
}

export const useUpdateStore = create<UpdateState>((set) => ({
  status: 'IDLE',
  progress: 0,
  manifest: null,
  errorMsg: null,
  dismissed: false,

  setStatus: (status) => set({ status }),
  setProgress: (progress) => set({ progress }),
  setManifest: (manifest) => set({ manifest }),
  setError: (msg) => set({ errorMsg: msg, status: 'ERROR' }),
  dismiss: () => set({ dismissed: true }),
  reset: () => set({ status: 'IDLE', progress: 0, manifest: null, errorMsg: null, dismissed: false }),
}))
