import posthog from 'posthog-js'

const POSTHOG_KEY = (import.meta.env.VITE_POSTHOG_KEY as string) || ''
const POSTHOG_HOST = (import.meta.env.VITE_POSTHOG_HOST as string) || 'https://us.i.posthog.com'

let isInitialized = false

export function initAnalytics() {
    if (typeof window !== 'undefined' && POSTHOG_KEY && !isInitialized) {
        try {
            posthog.init(POSTHOG_KEY, {
                api_host: POSTHOG_HOST,
                capture_pageview: false, // Prevent duplicate pageview tracking since we track manually in activity-tracker.tsx
                autocapture: false,      // Disable auto-tracking of every DOM click to save free tier event volume limits
                capture_performance: false, // Disable browser performance metrics tracking to save event quota
                persistence: 'localStorage', // Persist session context across navigation
                disable_session_recording: false, // Keep session recording enabled
                session_recording: {
                    maskAllInputs: true, // Privacy security: mask form inputs in session recordings
                },
                loaded: () => {
                    isInitialized = true
                    if (import.meta.env.DEV) {
                        // ph.debug()
                    }
                }
            })
            isInitialized = true
        } catch (e) {
            console.error('Failed to initialize PostHog:', e)
        }
    }
}

export function trackEvent(event: string, properties?: Record<string, unknown>) {
    if (typeof window === 'undefined') return
    
    // Auto-init if not done yet
    if (!isInitialized && POSTHOG_KEY) {
        initAnalytics()
    }

    if (isInitialized && POSTHOG_KEY) {
        try {
            posthog.capture(event, properties)
        } catch (e) {
            console.warn(`Failed to capture PostHog event "${event}":`, e)
        }
    }
}

export function identifyUser(userId: string, properties?: Record<string, unknown>) {
    if (typeof window === 'undefined') return

    if (!isInitialized && POSTHOG_KEY) {
        initAnalytics()
    }

    if (isInitialized && POSTHOG_KEY) {
        try {
            posthog.identify(userId, properties)
        } catch (e) {
            console.warn(`Failed to identify PostHog user:`, e)
        }
    }
}

export function resetAnalytics() {
    if (typeof window === 'undefined') return
    if (isInitialized && POSTHOG_KEY) {
        try {
            posthog.reset()
        } catch (e) {
            console.warn('Failed to reset PostHog:', e)
        }
    }
}

// Feature Flag Helpers
export function isFeatureEnabled(flagKey: string): boolean {
    if (typeof window === 'undefined') return false
    if (!isInitialized && POSTHOG_KEY) {
        initAnalytics()
    }
    try {
        return Boolean(posthog.isFeatureEnabled(flagKey))
    } catch {
        return false
    }
}

export function getFeatureFlagPayload(flagKey: string): unknown {
    if (typeof window === 'undefined') return null
    if (!isInitialized && POSTHOG_KEY) {
        initAnalytics()
    }
    try {
        return posthog.getFeatureFlagPayload(flagKey)
    } catch {
        return null
    }
}

export function onFeatureFlags(callback: () => void) {
    if (typeof window === 'undefined') return
    if (!isInitialized && POSTHOG_KEY) {
        initAnalytics()
    }
    try {
        posthog.onFeatureFlags(callback)
    } catch (e) {
        console.warn('Failed to register PostHog feature flag callback:', e)
    }
}
