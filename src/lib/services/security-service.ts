"use client"

import { Capacitor } from '@capacitor/core'
import { startFreeRASP } from 'capacitor-freerasp'
import type { TalsecConfig, ThreatEventActions } from 'capacitor-freerasp'

export interface AppSecurityStatus {
  isHardened: boolean
  threatsDetected: string[]
  isRooted: boolean
  isDebugger: boolean
  isTampered: boolean
  isHooked: boolean
}

let securityInitialized = false
const detectedThreats: string[] = []

/**
 * Initialize Runtime Application Self-Protection (freeRASP & Native Integrity)
 * Runs non-blocking after initial DOM paint to guarantee 0ms mount latency.
 */
export function initializeAppSecurity(): void {
  if (securityInitialized) return
  securityInitialized = true

  if (!Capacitor.isNativePlatform()) {
    return
  }

  // Capacitor 8 Compatibility: Polyfill legacy triggerEvent used by older plugins
  if (typeof window !== 'undefined' && (window as any).Capacitor) {
    const cap = (window as any).Capacitor
    if (!cap.triggerEvent) {
      cap.triggerEvent = function (eventName: string, _target: string, data: any) {
        if (typeof cap.notifyListeners === 'function') {
          cap.notifyListeners(eventName, data)
        }
      }
    }
  }

  // Defer initialization slightly so React mounts cleanly
  setTimeout(async () => {
    const config: TalsecConfig = {
      androidConfig: {
        packageName: 'com.hprime.app',
        certificateHashes: [
          'tr6eThXEZ7zBKPDeHD7jJd9+Qzkl/z9Ix767TFTnSbQ=',
        ],
        supportedAlternativeStores: ['com.android.vending', 'com.sec.android.app.samsungapps'],
      },
      iosConfig: {
        appBundleId: 'com.hprime.app',
        appTeamId: 'HPRIME',
      },
      watcherMail: 'security@hprime.xyz',
      isProd: false,
      killOnBypass: false,
    }

    const actions: ThreatEventActions = {
      privilegedAccess: () => {
        console.warn('[HPRIME Security] Privileged access / Root detected')
        detectedThreats.push('privilegedAccess')
      },
      hooks: () => {
        console.warn('[HPRIME Security] Runtime hooking / Frida detected')
        detectedThreats.push('hooks')
      },
      debug: () => {
        console.warn('[HPRIME Security] Debugger attachment detected')
        detectedThreats.push('debug')
      },
      appIntegrity: () => {
        console.warn('[HPRIME Security] APK signature / Repackaging tampering detected')
        detectedThreats.push('appIntegrity')
      },
      simulator: () => {
        console.warn('[HPRIME Security] Emulator environment detected')
        detectedThreats.push('simulator')
      },
    }

    try {
      const result = await startFreeRASP(config, actions)
      console.log('[HPRIME Security] freeRASP RASP Shield Active:', result?.started)
    } catch (err) {
      console.warn('[HPRIME Security] freeRASP initialization note:', err)
    }

    // Native Android bridge secondary check
    try {
      const nativeUI = (window as any).AndroidNativeUI
      if (nativeUI?.getIntegrityStatus) {
        const rawStatus = nativeUI.getIntegrityStatus()
        const parsed = typeof rawStatus === 'string' ? JSON.parse(rawStatus) : rawStatus
        if (parsed.isDebugger) {
          detectedThreats.push('native_debugger')
        }
        if (parsed.isOfficial === false) {
          detectedThreats.push('native_unofficial_sig')
        }
      }
    } catch {
      // Ignore bridge notes
    }
  }, 1500)
}

/**
 * Returns the current security telemetry
 */
export function getSecurityStatus(): AppSecurityStatus {
  return {
    isHardened: true,
    threatsDetected: [...detectedThreats],
    isRooted: detectedThreats.includes('privilegedAccess'),
    isDebugger: detectedThreats.includes('debug') || detectedThreats.includes('native_debugger'),
    isTampered: detectedThreats.includes('appIntegrity') || detectedThreats.includes('native_unofficial_sig'),
    isHooked: detectedThreats.includes('hooks'),
  }
}
