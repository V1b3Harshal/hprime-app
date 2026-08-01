import { Device } from '@capacitor/device'
import { Capacitor } from '@capacitor/core'
import { getFingerprintSync } from '@/lib/fingerprint'

let cachedDeviceId: string | null = null
let cachedDeviceName: string | null = null

/**
 * Resolves a persistent hardware Device ID for single-device session enforcement.
 * Native Android: Device.getId().identifier
 * Web Fallback: Persistent FingerprintJS + localStorage UUID
 */
export async function getDeviceId(): Promise<string> {
    if (cachedDeviceId) return cachedDeviceId

    if (typeof window !== 'undefined' && window.localStorage) {
        const stored = localStorage.getItem('hp_device_uuid')
        if (stored) {
            cachedDeviceId = stored
            return stored
        }
    }

    try {
        if (Capacitor.isNativePlatform()) {
            const info = await Device.getId()
            if (info?.identifier) {
                cachedDeviceId = info.identifier
                if (typeof window !== 'undefined' && window.localStorage) {
                    localStorage.setItem('hp_device_uuid', info.identifier)
                }
                return info.identifier
            }
        }
    } catch { }

    // Web / Browser fallback using FingerprintJS hash
    const fp = getFingerprintSync()
    if (fp) {
        cachedDeviceId = fp
        if (typeof window !== 'undefined' && window.localStorage) {
            localStorage.setItem('hp_device_uuid', fp)
        }
        return fp
    }

    // Generate fresh random UUID as final fallback
    const fallbackId = 'device_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36)
    cachedDeviceId = fallbackId
    if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem('hp_device_uuid', fallbackId)
    }
    return fallbackId
}

/**
 * Synchronous version of device ID getter (reads cache or stored UUID)
 */
export function getDeviceIdSync(): string {
    if (cachedDeviceId) return cachedDeviceId
    if (typeof window !== 'undefined' && window.localStorage) {
        const stored = localStorage.getItem('hp_device_uuid')
        if (stored) {
            cachedDeviceId = stored
            return stored
        }
    }
    const fp = getFingerprintSync()
    if (fp) {
        cachedDeviceId = fp
        return fp
    }
    return 'device_unknown'
}

/**
 * Returns human-readable device info (e.g., "Android - Galaxy S24" or "Chrome on Linux")
 */
export async function getDeviceInfo(): Promise<{ name: string; platform: string }> {
    if (cachedDeviceName) {
        return { name: cachedDeviceName, platform: Capacitor.getPlatform() }
    }

    try {
        if (Capacitor.isNativePlatform()) {
            const info = await Device.getInfo()
            const name = `${info.manufacturer} ${info.model}`.trim()
            cachedDeviceName = name
            return { name, platform: 'android' }
        }
    } catch { }

    const name = typeof navigator !== 'undefined' ? `${navigator.platform || 'Web Browser'}` : 'Web Client'
    cachedDeviceName = name
    return { name, platform: 'web' }
}
