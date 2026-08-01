import { useCallback } from 'react'
import { api } from '@/lib/api'
import { getContentWorkerUrl } from '@/lib/image-utils'

export function usePrefetch() {
  const prefetchMedia = useCallback((type: 'movie' | 'tv', id: number) => {
    if (!id) return
    const endpoint = type === 'movie' ? `/movie/${id}` : `/tv/${id}`
    api.get(endpoint).then((res) => {
      const data = res.data?.data || res.data
      if (data) {
        const backdrop = data.backdropPath || data.backdrop_path || data.posterPath || data.poster_path
        if (backdrop && typeof backdrop === 'string') {
          const clean = backdrop.startsWith('/') ? backdrop : `/${backdrop}`
          const WORKER_URL = getContentWorkerUrl()
          const img = new Image()
          img.src = `${WORKER_URL}/image/t/p/w1280${clean}`
        }
      }
    }).catch(() => {})
  }, [])

  return { prefetchMedia }
}
