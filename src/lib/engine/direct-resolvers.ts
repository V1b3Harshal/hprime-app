/* eslint-disable @typescript-eslint/no-explicit-any */
import { resolveMappleStream } from '@/lib/services/mapple-resolver'
import { MediaMetadata, getAdapter } from '@/lib/engine/provider-registry'

export interface ResolvedStream {
  url: string
  cookie?: string
  edgeUrl?: string
  sourceName?: string
  subtitles?: { url: string; lang: string; label: string }[]
  availableServers?: { id: string; name: string; url: string }[]
  qualities?: { resolution: string; bandwidth: number }[]
}

export interface DirectStreamResolver {
  id: string
  name: string
  resolve(media: MediaMetadata & { onProgress?: (progress: number, message: string) => void }): Promise<ResolvedStream>
}

const mappleResolver: DirectStreamResolver = {
  id: 'mapple',
  name: 'Mapple',
  async resolve(media) {
    const resolvedType: 'movie' | 'tv' = (media.type === 'movie' || media.type === 'tv')
      ? media.type
      : ((media as any).mediaType || (media.season || media.episode ? 'tv' : 'movie'))

    const res = await resolveMappleStream({
      mediaType: resolvedType,
      tmdbId: media.tmdbId || (media as any).id,
      season: media.season,
      episode: media.episode,
      title: media.title,
      onProgress: (media as any).onProgress,
    })
    return {
      url: res.url,
      cookie: res.cookie,
      edgeUrl: res.edgeUrl,
      sourceName: res.sourceName,
      subtitles: res.subtitles,
      availableServers: res.availableServers,
      qualities: res.qualities
    }
  },
}

export const DIRECT_RESOLVERS: DirectStreamResolver[] = [mappleResolver]

export function isDirectSource(providerId: string): boolean {
  const norm = (providerId || '').toLowerCase()
  const adapter = getAdapter(norm)
  if (adapter?.capabilities?.isDirectHls) return true
  return DIRECT_RESOLVERS.some(r => norm.includes(r.id))
}

export function getDirectResolver(providerId: string): DirectStreamResolver | undefined {
  const norm = (providerId || '').toLowerCase()
  return DIRECT_RESOLVERS.find(r => norm.includes(r.id))
}

// HPrime edge HLS proxy: rewrites manifests + proxies all URLs (proxySegments=1)
// so the WebView player can use the native HTTP stack instead of the JS bridge
export const STREAM_EDGE_PROXY = 'https://stream.hprime.xyz/api/stream/hls-proxy'
export function toEdgeProxyUrl(rawUrl: string): string {
  return `${STREAM_EDGE_PROXY}?proxySegments=1&url=${encodeURIComponent(rawUrl)}`
}