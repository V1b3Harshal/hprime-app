import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import { API_BASE_URL } from './api'
import { sileo } from './custom-toast'
import { useUpdateStore } from '@/stores/useUpdateStore'

export interface UpdateManifest {
  success: boolean
  platform: string
  installed_version: string
  latest_version: string
  min_supported_version: string
  has_ota_update: boolean
  has_native_update: boolean
  sha256?: string
  download_url?: string
  apk_url?: string
  changelog?: string[]
}

export async function checkAndApplyUpdates(): Promise<UpdateManifest | null> {
  const store = useUpdateStore.getState()
  store.setStatus('CHECKING')

  if (!Capacitor.isNativePlatform()) {
    store.setStatus('IDLE')
    return null
  }

  try {
    // 1. Safety Checkpoint for Auto-Rollback
    await CapacitorUpdater.notifyAppReady().catch(() => {})

    // Check currently active bundle from CapacitorUpdater
    const currentBundle = await CapacitorUpdater.current().catch(() => null)
    const activeBundleId = currentBundle?.bundle?.id || currentBundle?.bundle?.version || ''

    // Add progress listener
    CapacitorUpdater.addListener('download' as any, (info: any) => {
      if (info?.percent !== undefined) {
        store.setProgress(Math.round(info.percent))
      }
    })

    // 2. Resolve native/bundle version
    let currentVersion = activeBundleId && activeBundleId !== 'builtin' ? activeBundleId : '1.0.1'
    try {
      const info = await CapApp.getInfo()
      if (info?.version && info.version !== '0.1.0') {
        currentVersion = info.version
      }
    } catch {}

    const res = await fetch(`${API_BASE_URL}/v1/app/check-update?platform=android&version=${currentVersion}`)
    if (!res.ok) {
      store.setStatus('IDLE')
      return null
    }

    const manifest: UpdateManifest = await res.json()
    if (!manifest || !manifest.success) {
      store.setStatus('IDLE')
      return null
    }

    // Check if the current active bundle or version ALREADY equals the latest_version
    const isAlreadyOnLatest = (
      currentVersion === manifest.latest_version ||
      activeBundleId === manifest.latest_version
    )

    if (isAlreadyOnLatest) {
      manifest.has_ota_update = false
    }

    store.setManifest(manifest)

    // Check if any update is available
    if (manifest.has_ota_update || manifest.has_native_update) {
      store.setStatus('AVAILABLE')
    } else {
      store.setStatus('IDLE')
    }

    return manifest
  } catch (err: any) {
    console.warn('⚠️ [AUTO UPDATER ERROR]:', err)
    store.setStatus('IDLE')
    return null
  }
}

export async function performUpdateNow(): Promise<void> {
  const store = useUpdateStore.getState()
  const manifest = store.manifest
  if (!manifest) return

  try {
    // Level 1: Instant OTA Web Bundle Update
    if (manifest.has_ota_update && manifest.download_url) {
      store.setStatus('DOWNLOADING')
      store.setProgress(10)

      const versionObj = await CapacitorUpdater.download({
        url: manifest.download_url,
        version: manifest.latest_version,
        checksum: manifest.sha256
      })

      if (versionObj) {
        store.setStatus('APPLYING')
        store.setProgress(100)
        await CapacitorUpdater.set({ id: versionObj.id })
        store.setStatus('SUCCESS')
        sileo.success({
          title: 'Update Installed',
          description: 'HPRIME has been updated to the latest version!'
        })
      }
    } 
    // Level 2: Native APK Download & PackageInstaller
    else if (manifest.has_native_update && manifest.apk_url) {
      store.setStatus('DOWNLOADING')
      window.open(manifest.apk_url, '_system')
      store.setStatus('SUCCESS')
    }
  } catch (err: any) {
    console.error('Update install error:', err)
    store.setError(err?.message || 'Update failed to install.')
  }
}
