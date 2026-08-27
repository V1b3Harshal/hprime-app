import { resolveMappleStream } from './mapple-resolver'

/**
 * Intelligent Speculative Background Pre-fetcher
 * Resolves next TV episodes & trending titles during idle CPU time
 * without affecting ongoing playback or draining battery on low-end devices.
 */

export function isDeviceEligibleForPrefetch(): boolean {
  // 1. Network checks
  if (typeof navigator === 'undefined' || !navigator.onLine) {
    return false
  }

  // 2. Connection Data Saver & Speed Check
  const conn = (navigator as any).connection
  if (conn) {
    if (conn.saveData) {
      console.log('[Prefetch] Data Saver enabled, skipping background prefetch')
      return false
    }
    if (conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g') {
      console.log('[Prefetch] Slow network connection, skipping background prefetch')
      return false
    }
  }

  // 3. Hardware RAM & CPU Core Check (Skip underpowered devices / older Android TVs)
  const ram = (navigator as any).deviceMemory || 4 // in GB
  const cores = navigator.hardwareConcurrency || 4
  if (ram < 3 || cores < 4) {
    console.log(`[Prefetch] Device hardware (${ram}GB RAM, ${cores} cores) below threshold for speculative tasks`)
    return false
  }

  return true
}

let activePrefetchTimer: NodeJS.Timeout | null = null

export function scheduleNextEpisodePrefetch(params: {
  tmdbId: string | number
  season: number
  episode: number
  totalEpisodes?: number
  delayMs?: number
}) {
  if (activePrefetchTimer) {
    clearTimeout(activePrefetchTimer)
    activePrefetchTimer = null
  }

  if (!isDeviceEligibleForPrefetch()) {
    return
  }

  const nextEpisode = params.episode + 1
  if (params.totalEpisodes && nextEpisode > params.totalEpisodes) {
    return
  }

  const waitTime = params.delayMs || 25000 // Run after 25s of stable video playback

  console.log(`[Prefetch] Queued speculative prefetch for S${params.season}:E${nextEpisode} in ${waitTime / 1000}s`)

  activePrefetchTimer = setTimeout(async () => {
    try {
      if (!isDeviceEligibleForPrefetch()) return

      console.log(`[Prefetch] ⚡ Starting background resolution for S${params.season}:E${nextEpisode}...`)
      const res = await resolveMappleStream({
        mediaType: 'tv',
        tmdbId: params.tmdbId,
        season: params.season,
        episode: nextEpisode
      })

      if (res && res.url) {
        console.log(`[Prefetch] ✓ S${params.season}:E${nextEpisode} pre-resolved & cached (${(res.subtitles || []).length} subs ready)`)
      }
    } catch (err) {
      console.warn(`[Prefetch] Speculative prefetch for S${params.season}:E${nextEpisode} skipped:`, err)
    } finally {
      activePrefetchTimer = null
    }
  }, waitTime)
}

export function cancelActivePrefetch() {
  if (activePrefetchTimer) {
    clearTimeout(activePrefetchTimer)
    activePrefetchTimer = null
  }
}
