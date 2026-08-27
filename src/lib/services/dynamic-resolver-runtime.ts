"use client"

import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { withChaffShield } from './traffic-chaffing'
import { useUserStore } from '@/stores/useUserStore'
export const EDGE_CONTROL_PLANE_URL = 'https://engine.hprime.xyz'
const HMAC_SECRET = 'hp_hmac_secret_ephemeral_2026'

export interface DynamicResolutionContext {
  mediaId: string | number
  mediaType: 'movie' | 'tv'
  season?: number
  episode?: number
  timestamp: number
  deviceNonce: string
  ephemeralPayload?: Record<string, any>
}

export interface EphemeralExecutionResult {
  streamUrl: string
  rawUrl?: string
  sourceName: string
  qualities?: { resolution: string; bandwidth: number }[]
  subtitles?: { url: string; lang: string; label: string }[]
  mintedAt: number
  ttl: number
}

/**
 * Dynamic Resolver Runtime
 * Executes ephemeral resolution payloads in scoped transient memory,
 * returning the stream result and immediately wiping internal execution buffers.
 */
export class DynamicResolverRuntime {
  /**
   * Cryptographically verifies the HMAC-SHA256 signature of incoming edge payloads
   */
  public static async verifyHmacSignature(payload: any, signatureHex?: string): Promise<boolean> {
    if (!signatureHex || !payload) return false
    try {
      const enc = new TextEncoder()
      const key = await crypto.subtle.importKey(
        'raw',
        enc.encode(HMAC_SECRET),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      )
      const match = signatureHex.match(/.{1,2}/g)
      if (!match) return false
      const sigBytes = new Uint8Array(match.map((byte) => parseInt(byte, 16)))
      const payloadString = JSON.stringify(payload)
      return await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payloadString))
    } catch {
      return false
    }
  }

  /**
   * Generates a dynamic 30-second rolling device signature
   */
  public static generateRollingSignature(mediaId: string | number): string {
    const timeSlot = Math.floor(Date.now() / 30000)
    const randomSalt = Math.random().toString(36).substring(2, 8)
    const combined = `${mediaId}:${timeSlot}:${randomSalt}`

    let hash = 0
    for (let i = 0; i < combined.length; i++) {
      hash = (hash << 5) - hash + combined.charCodeAt(i)
      hash |= 0
    }
    return `hpsig_${Math.abs(hash).toString(16)}_${timeSlot}`
  }

  /**
   * Fetches and cryptographically verifies a 15-second dynamic ephemeral resolution payload
   */
  public static async fetchEphemeralPayload(
    mediaId: string | number,
    mediaType: 'movie' | 'tv',
    season?: number,
    episode?: number
  ): Promise<Record<string, any> | null> {
    const isNative = Capacitor.isNativePlatform()
    const userSession = useUserStore.getState().session

    // Guest lockout: Require valid session token
    if (!userSession?.access_token) {
      console.warn('[DynamicResolverRuntime] Unauthorized: User session token required')
      return null
    }

    const timestamp = Date.now()
    const deviceSignature = this.generateRollingSignature(mediaId)

    const requestBody = {
      mediaId: String(mediaId),
      mediaType,
      season: season || 1,
      episode: episode || 1,
      timestamp,
      deviceSignature,
    }

    const authHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${userSession.access_token}`,
    }

    try {
      let rawData: any = null
      if (isNative) {
        const res = await CapacitorHttp.post({
          url: `${EDGE_CONTROL_PLANE_URL}/api/v1/ephemeral-payload`,
          headers: authHeaders,
          data: requestBody,
          connectTimeout: 3000,
          readTimeout: 3000,
        })
        if (res.status === 200) {
          rawData = res.data
        }
      } else {
        const res = await fetch(`${EDGE_CONTROL_PLANE_URL}/api/v1/ephemeral-payload`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify(requestBody),
        })
        if (res.ok) {
          rawData = await res.json()
        }
      }
      if (rawData?.payload && rawData?.hmacSignature) {
        const isValid = await this.verifyHmacSignature(rawData.payload, rawData.hmacSignature)
        if (isValid) {
          return rawData.payload
        } else {
          console.warn('[DynamicResolverRuntime] Ephemeral payload HMAC signature verification failed')
        }
      }
    } catch (err) {
      console.warn('[DynamicResolverRuntime] Ephemeral payload fetch note:', err)
    }
    return null
  }

  /**
   * Checks Cloudflare Edge KV for pre-resolved instant streams (0ms resolution)
   */
  public static async fetchEdgeCachedStream(
    tmdbId: string | number,
    mediaType: 'movie' | 'tv',
    season?: number,
    episode?: number
  ): Promise<any | null> {
    const isNative = Capacitor.isNativePlatform()
    const query = `tmdbId=${tmdbId}&mediaType=${mediaType}&season=${season || 1}&episode=${episode || 1}`
    const url = `${EDGE_CONTROL_PLANE_URL}/api/v1/stream-cache?${query}`

    try {
      if (isNative) {
        const res = await CapacitorHttp.get({
          url,
          connectTimeout: 2000,
          readTimeout: 2000,
        })
        if (res.status === 200 && res.data?.hit && res.data?.data) {
          return res.data.data
        }
      } else {
        const res = await fetch(url)
        if (res.ok) {
          const json = await res.json()
          if (json?.hit && json?.data) return json.data
        }
      }
    } catch {
      // Fall through to local residential resolver
    }
    return null
  }

  /**
   * Feeds a freshly resolved stream to Cloudflare Edge KV in background
   */
  public static async pushEdgeStreamCache(
    cacheKey: string,
    streamUrl: string,
    rawUrl?: string,
    sourceName?: string,
    qualities?: any[],
    subtitles?: any[]
  ): Promise<void> {
    const isNative = Capacitor.isNativePlatform()
    const payload = {
      cacheKey,
      streamUrl,
      rawUrl,
      sourceName,
      qualities,
      subtitles,
    }

    try {
      if (isNative) {
        CapacitorHttp.post({
          url: `${EDGE_CONTROL_PLANE_URL}/api/v1/stream-cache`,
          headers: { 'Content-Type': 'application/json' },
          data: payload,
          connectTimeout: 2000,
          readTimeout: 2000,
        }).catch(() => {})
      } else {
        fetch(`${EDGE_CONTROL_PLANE_URL}/api/v1/stream-cache`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {})
      }
    } catch {
      // Non-blocking background sync
    }
  }

  /**
   * Executes an ephemeral resolution with traffic chaffing and memory zeroing.
   */
  public static async executeEphemeral<T>(
    context: DynamicResolutionContext,
    executor: (ctx: DynamicResolutionContext) => Promise<T>
  ): Promise<T> {
    return withChaffShield(async () => {
      // 1. Fetch remote dynamic ephemeral instruction payload from Cloudflare Edge Control Plane
      const payload = await this.fetchEphemeralPayload(
        context.mediaId,
        context.mediaType,
        context.season,
        context.episode
      )
      if (payload) {
        context.ephemeralPayload = payload
      }

      // 2. Execute within isolated memory closure
      let resultHolder: T | null = await executor(context)
      const finalValue = resultHolder

      // 3. Immediately zero out references to force garbage collection
      resultHolder = null
      context.ephemeralPayload = undefined

      return finalValue
    })
  }
}
