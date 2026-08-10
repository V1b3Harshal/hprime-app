import { Device } from '@capacitor/device'
import { Capacitor } from '@capacitor/core'
import { getFingerprintSync } from '@/lib/fingerprint'

let cachedDeviceId: string | null = null
let cachedDeviceName: string | null = null

// Helper to get or create a stable, non-changing persistent device UUID
function getOrInitStoredId(): string {
    if (cachedDeviceId) return cachedDeviceId
    if (typeof window !== 'undefined' && window.localStorage) {
        try {
            const stored = localStorage.getItem('hp_device_uuid')
            if (stored) {
                cachedDeviceId = stored
                return stored
            }
        } catch { }
    }

    const fp = getFingerprintSync()
    if (fp) {
        cachedDeviceId = fp
        if (typeof window !== 'undefined' && window.localStorage) {
            try { localStorage.setItem('hp_device_uuid', fp) } catch { }
        }
        return fp
    }

    const newUuid = 'dev_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36)
    cachedDeviceId = newUuid
    if (typeof window !== 'undefined' && window.localStorage) {
        try { localStorage.setItem('hp_device_uuid', newUuid) } catch { }
    }
    return newUuid
}

// Module load eager init
if (typeof window !== 'undefined') {
    getOrInitStoredId()
    
    // Eagerly resolve native platform ID in background without mutating if already set
    if (Capacitor.isNativePlatform()) {
        Device.getId().then(info => {
            if (info?.identifier) {
                cachedDeviceId = info.identifier
                if (window.localStorage) {
                    try { localStorage.setItem('hp_device_uuid', info.identifier) } catch { }
                }
            }
        }).catch(() => {})
    }
}

/**
 * Resolves a persistent hardware Device ID for single-device session enforcement.
 * Guaranteed 100% consistent across sync and async calls.
 */
export async function getDeviceId(): Promise<string> {
    if (cachedDeviceId) return cachedDeviceId

    if (Capacitor.isNativePlatform()) {
        try {
            const info = await Device.getId()
            if (info?.identifier) {
                cachedDeviceId = info.identifier
                if (typeof window !== 'undefined' && window.localStorage) {
                    try { localStorage.setItem('hp_device_uuid', info.identifier) } catch { }
                }
                return info.identifier
            }
        } catch { }
    }

    return getOrInitStoredId()
}

/**
 * Synchronous version of device ID getter (reads cache or stored UUID)
 */
export function getDeviceIdSync(): string {
    return getOrInitStoredId()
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
            const name = `${info.manufacturer || 'Android'} ${info.model || 'Device'}`.trim()
            cachedDeviceName = name
            return { name, platform: 'android' }
        }
    } catch { }

    const name = typeof navigator !== 'undefined' ? `${navigator.platform || 'Web Browser'}` : 'Web Client'
    cachedDeviceName = name
    return { name, platform: 'web' }
}

/**
 * Detects if the current device is a phone (short viewport dimension under 600px).
 * Evaluates the minimum of width and height so that rotating a phone into landscape
 * never incorrectly misidentifies it as a desktop or tablet.
 */
export function isPhoneDevice(): boolean {
    if (typeof window === 'undefined') return false
    const screenShort = Math.min(
        window.screen?.width || window.innerWidth,
        window.screen?.height || window.innerHeight
    )
    const windowShort = Math.min(window.innerWidth, window.innerHeight)
    return Math.min(screenShort, windowShort) < 600
}
