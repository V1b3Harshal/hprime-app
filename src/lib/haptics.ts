import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

let lastHapticTime = 0
const THROTTLE_MS = 40

/**
 * 40ms Micro-Throttle Guard
 * Prevents native Capacitor IPC bridge queueing during rapid taps
 */
function shouldTriggerHaptic(): boolean {
  const now = Date.now()
  if (now - lastHapticTime < THROTTLE_MS) {
    return false
  }
  lastHapticTime = now
  return true
}

/**
 * HPRIME Native Haptic Feedback Engine
 * Powered by @capacitor/haptics for Android LRA & iOS Taptic Engine.
 */
export const haptics = {
  /** Light tap for cards, buttons, item selects */
  light: () => {
    if (!shouldTriggerHaptic()) return
    if (Capacitor.isNativePlatform()) {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10)
    }
  },

  /** Medium tap for toggling lists, bookmarks, play actions */
  medium: () => {
    if (!shouldTriggerHaptic()) return
    if (Capacitor.isNativePlatform()) {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(20)
    }
  },

  /** Heavy tap for destructive actions or important modal confirms */
  heavy: () => {
    if (!shouldTriggerHaptic()) return
    if (Capacitor.isNativePlatform()) {
      Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(35)
    }
  },

  /** Soft subtle feedback for drawer opens / closes */
  soft: () => {
    if (!shouldTriggerHaptic()) return
    if (Capacitor.isNativePlatform()) {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8)
    }
  },

  /** Rigid sharp feedback */
  rigid: () => {
    if (!shouldTriggerHaptic()) return
    if (Capacitor.isNativePlatform()) {
      Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(12)
    }
  },

  /** Selection changed tick for category tabs, drawer switches, and option pickers */
  selection: () => {
    if (!shouldTriggerHaptic()) return
    if (Capacitor.isNativePlatform()) {
      Haptics.selectionChanged().catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(6)
    }
  },

  /** Success notification pattern for downloads, bookmarks, shares */
  success: () => {
    if (Capacitor.isNativePlatform()) {
      Haptics.notification({ type: NotificationType.Success }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([15, 30, 15])
    }
  },

  /** Warning notification pattern */
  warning: () => {
    if (Capacitor.isNativePlatform()) {
      Haptics.notification({ type: NotificationType.Warning }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([25, 40, 25])
    }
  },

  /** Error notification pattern */
  error: () => {
    if (Capacitor.isNativePlatform()) {
      Haptics.notification({ type: NotificationType.Error }).catch(() => {})
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([35, 40, 35, 40, 45])
    }
  },
}
