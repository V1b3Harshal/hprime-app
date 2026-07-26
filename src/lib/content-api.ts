const WORKER_URL = import.meta.env.VITE_CONTENT_WORKER_URL || 'https://content.hprime.xyz'

const inFlight = new Map<string, Promise<unknown>>()

const TTL = {
  DEFAULT: 3600,
  DETAILS: 86400,
  TRENDING: 3600,
  DISCOVER: 14400,
  SHORT: 60,
}

export async function fetchFromWorker(
  endpoint: string,
  params: Record<string, unknown> = {},
  ttl: number = TTL.DEFAULT,
) {
  const url = new URL(`${WORKER_URL}${endpoint}`)
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value))
    }
  })

  const key = url.toString() + `::ttl=${ttl}`

  const existing = inFlight.get(key)
  if (existing) {
    return existing
  }

  const promise = (async () => {
    try {
      const res = await fetch(url.toString(), {
        signal: AbortSignal.timeout(8000),
      })

      if (!res.ok) {
        console.error(`[ContentAPI] Failed to fetch ${endpoint}: ${res.status} ${res.statusText}`)
        return null
      }

      const json = await res.json()

      if (json && typeof json === 'object' && 'success' in json && 'data' in json) {
        return json.data
      }

      return json
    } catch (error) {
      console.error(`[ContentAPI] Error fetching ${endpoint}:`, error)
      return null
    } finally {
      setTimeout(() => inFlight.delete(key), 100)
    }
  })()

  inFlight.set(key, promise)
  return promise
}

export async function getTrendingMessages(
  type: 'movie' | 'tv' | 'all' = 'all',
  time: 'day' | 'week' = 'day',
) {
  return fetchFromWorker(`/trending/${type}/${time}`, {}, TTL.TRENDING)
}

export async function getMediaDetails(type: 'movie' | 'tv', id: string | number) {
  return fetchFromWorker(
    `/${type}/${id}`,
    {
      append_to_response: 'credits,recommendations,similar,videos,images',
    },
    TTL.DETAILS,
  )
}

export async function getSeasonDetails(tvId: string | number, seasonNumber: number) {
  return fetchFromWorker(`/tv/${tvId}/season/${seasonNumber}`, {}, TTL.DETAILS)
}

export async function discoverMedia(type: 'movie' | 'tv', params: Record<string, unknown>) {
  return fetchFromWorker(`/discover/${type}`, params, TTL.DISCOVER)
}

export async function multiSearch(query: string, page: number = 1) {
  return fetchFromWorker(`/search/multi`, { query, page }, TTL.DEFAULT)
}
