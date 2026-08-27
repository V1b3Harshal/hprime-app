/* eslint-disable @typescript-eslint/no-explicit-any */
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { PROVIDER_REGISTRY, MediaMetadata } from '@/lib/engine/provider-registry'
import { recordProviderSuccess, recordProviderFailure, getProviderHealth } from '@/lib/engine/provider-health'
import { ExoPlayerNative } from '@/lib/exo-native'

export interface ProviderProbeResult {
  id: string
  name: string
  alive: boolean
  latencyMs: number
  quality: string
}

/**
 * Fast Parallel Provider Prober
 * Powered by Rust Native Multi-Core Thread Pool on Android, with agile JS fallback
 */
export async function probeAllProviders(
  media: MediaMetadata,
  onProgress?: (probedCount: number, totalCount: number, currentName: string) => void
): Promise<ProviderProbeResult[]> {
  const isNative = Capacitor.isNativePlatform()

  // 1. Rust Native Multi-Core Parallel Engine Fast-Path (<300ms)
  if (isNative) {
    try {
      const rustRes = await ExoPlayerNative.resolveAllStreams({
        tmdbId: media.tmdbId,
        mediaType: media.type,
        season: media.season || 1,
        episode: media.episode || 1,
      })

      if (rustRes && Array.isArray(rustRes.available_mirrors) && rustRes.available_mirrors.length > 0) {
        const mappedResults: ProviderProbeResult[] = rustRes.available_mirrors.map((m) => {
          recordProviderSuccess(m.id)
          return {
            id: m.id,
            name: m.name,
            alive: m.alive,
            latencyMs: m.latency_ms || 120,
            quality: m.quality || '1080p',
          }
        })

        // Also add non-probed providers as offline
        const allProviders = PROVIDER_REGISTRY.filter((p) => p.id !== 'mapple')
        for (const p of allProviders) {
          if (!mappedResults.some((r) => r.id === p.id)) {
            mappedResults.push({
              id: p.id,
              name: p.name,
              alive: false,
              latencyMs: 9999,
              quality: p.capabilities.maxQuality || '1080p',
            })
          }
        }

        return mappedResults.sort((a, b) => {
          if (a.alive && !b.alive) return -1
          if (!a.alive && b.alive) return 1
          return a.latencyMs - b.latencyMs
        })
      }
    } catch (rustErr) {
      console.warn('[ProviderProber] Rust parallel probe fallback to HTTP:', rustErr)
    }
  }

  // 2. Agile Web/HTTP Parallel Probe Fallback
  const fallbackProviders = PROVIDER_REGISTRY.filter((p) => p.id !== 'mapple')
  let completed = 0
  const total = fallbackProviders.length

  const probePromises = fallbackProviders.map(async (provider): Promise<ProviderProbeResult> => {
    const startTime = Date.now()
    const testUrl = provider.buildUrl(media, 0, Date.now())

    try {
      if (isNative) {
        const res = await CapacitorHttp.request({
          method: 'HEAD',
          url: testUrl,
          connectTimeout: 1500,
          readTimeout: 1500,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Linux; Android 15; moto g45 5G) AppleWebKit/537.36',
            'Referer': 'https://hprime.xyz/',
          },
        })
        const latencyMs = Date.now() - startTime
        const isAlive = res.status < 500 && res.status !== 404 && res.status !== 0

        if (isAlive) {
          recordProviderSuccess(provider.id)
        } else {
          recordProviderFailure(provider.id)
        }

        completed++
        onProgress?.(completed, total, provider.name)

        return {
          id: provider.id,
          name: provider.name,
          alive: isAlive,
          latencyMs,
          quality: provider.capabilities.maxQuality || '1080p',
        }
      } else {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 1500)

        await fetch(testUrl, {
          method: 'HEAD',
          mode: 'no-cors',
          signal: controller.signal,
        })
        clearTimeout(timeoutId)
        const latencyMs = Date.now() - startTime

        recordProviderSuccess(provider.id)
        completed++
        onProgress?.(completed, total, provider.name)

        return {
          id: provider.id,
          name: provider.name,
          alive: true,
          latencyMs,
          quality: provider.capabilities.maxQuality || '1080p',
        }
      }
    } catch {
      const latencyMs = Date.now() - startTime
      const existingHealth = getProviderHealth(provider.id)
      const isAlive = !existingHealth.degraded

      completed++
      onProgress?.(completed, total, provider.name)

      return {
        id: provider.id,
        name: provider.name,
        alive: isAlive,
        latencyMs,
        quality: provider.capabilities.maxQuality || '1080p',
      }
    }
  })

  const results = await Promise.all(probePromises)

  return results.sort((a, b) => {
    if (a.alive && !b.alive) return -1
    if (!a.alive && b.alive) return 1
    return a.latencyMs - b.latencyMs
  })
}
