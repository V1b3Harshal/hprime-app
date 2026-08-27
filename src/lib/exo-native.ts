import { Capacitor, registerPlugin } from '@capacitor/core'

export interface ExoPlayOptions {
  url: string
  referer?: string
  origin?: string
  cookie?: string
  title?: string
  sourceName?: string
  resume?: number
  subtitles?: { url: string; lang: string; label: string }[]
  availableServers?: { id: string; name: string; url: string }[]
  nextEpisode?: { season: number; episode: number; title: string; overview?: string } | null
  recommendations?: { id: number; title: string; posterPath?: string | null; type: string; voteAverage?: number }[]
  isMovie?: boolean
}

export interface ExoPlayerNativePlugin {
  play(options: ExoPlayOptions): Promise<PlaybackResult>
  solvePow(options: { challenge: string; difficulty: number }): Promise<{ nonce: string }>
  resolveStream(options: { tmdbId: number; mediaType: string; season?: number; episode?: number }): Promise<{
    url: string
    raw_url?: string
    source_name?: string
    qualities?: { quality?: string; url?: string }[]
    source?: string
  }>
  resolveAllStreams(options: { tmdbId: number; mediaType: string; season?: number; episode?: number }): Promise<{
    primary?: {
      id: string
      name: string
      url: string
      raw_url?: string
      alive: boolean
      latency_ms: number
      quality: string
      subtitles?: { url: string; lang: string; label: string }[]
    }
    available_mirrors: {
      id: string
      name: string
      url: string
      raw_url?: string
      alive: boolean
      latency_ms: number
      quality: string
      subtitles?: { url: string; lang: string; label: string }[]
    }[]
    total_probed: number
    total_alive: number
  }>
}

/**
 * Outcome of a native playback session:
 *  'started' — playback reached STATE_READY (session is live)
 *  'closed'  — activity finished before playback began (user bailed, not an error)
 *  'error'   — native playback failed (web layer must auto-failover)
 */
export interface PlaybackResult {
  result: 'started' | 'closed' | 'next_episode' | 'open_media' | 'error'
  message?: string
  season?: number
  episode?: number
  mediaId?: number
  mediaType?: 'movie' | 'tv'
}

export const ExoPlayerNative = registerPlugin<ExoPlayerNativePlugin>('ExoPlayer')

export const canUseNativePlayer = (): boolean => Capacitor.isNativePlatform()
