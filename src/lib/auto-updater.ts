import { Capacitor } from '@capacitor/core'
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import { API_BASE_URL } from './api'
import { sileo } from './custom-toast'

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
  if (!Capacitor.isNativePlatform()) {
    return null
  }

  try {
    // 1. Notify CapacitorUpdater that app loaded successfully (Safety Checkpoint for Auto-Rollback)
    await CapacitorUpdater.notifyAppReady().catch(() => {})

    // 2. Fetch Version Manifest from secure backend
    const currentVersion = '1.0.0'
    const res = await fetch(`${API_BASE_URL}/v1/app/check-update?platform=android&version=${currentVersion}`)
    if (!res.ok) return null

    const manifest: UpdateManifest = await res.json()
    if (!manifest || !manifest.success) return null

    // 3. Level 1: Over-The-Air (OTA) Instant Web Bundle Update
    if (manifest.has_ota_update && manifest.download_url) {
      console.log('🚀 [OTA UPDATER]: New web bundle detected. Downloading...')
      sileo.info({
        title: 'Update Available',
        description: 'Downloading latest HPRIME performance improvements in background...'
      })

      const versionObj = await CapacitorUpdater.download({
        url: manifest.download_url,
        version: manifest.latest_version,
        checksum: manifest.sha256
      })

      if (versionObj) {
        console.log('✅ [OTA UPDATER]: Bundle verified & downloaded. Applying update...')
        await CapacitorUpdater.set({ id: versionObj.id })
        sileo.success({
          title: 'Update Ready',
          description: 'HPRIME updated successfully!'
        })
      }
    }

    // 4. Level 2: Native APK Auto-Installer Prompt
    if (manifest.has_native_update && manifest.apk_url) {
      sileo.info({
        title: 'New HPRIME App Version',
        description: `v${manifest.latest_version} available. Tap to update your app.`
      })
    }

    return manifest
  } catch (err) {
    console.warn('⚠️ [AUTO UPDATER ERROR]:', err)
    return null
  }
}
