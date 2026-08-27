import axios from 'axios'
import { getApiBaseUrl } from '@/lib/api'

export interface RemoteSection {
  id: string
  title: string
  type: string
  visible: boolean
  itemCount?: number
  sort?: string
  visibilityRule?: string
  customItems?: {
    id: string
    title: string
    media_type: string
    poster_path?: string
    release_year?: string
  }[]
  droppedIds?: string[]
}

export interface RemoteAppConfig {
  homepage_layout: RemoteSection[] | null
  homepage_layout_global: RemoteSection[] | null
  homepage_layout_indian: RemoteSection[] | null
  hero_banners: {
    id: string
    title: string
    subtitle: string
    image_url: string
    button_text: string
  }[] | null
  global_content_blacklist: {
    tmdb_id: string
    title: string
    media_type: string
  }[] | null
  trending_overrides?: {
    list?: {
      rank: number
      title: string
      tmdb_id: string
      media_type: string
      poster_path?: string
      override_type: string
    }[]
    muted?: {
      tmdb_id: string
      title: string
      media_type: string
    }[]
  } | null
  maintenance_mode: {
    enabled: boolean
    message?: string
  }
}

const getRemoteApiUrl = () => getApiBaseUrl()

let cachedRemoteConfig: RemoteAppConfig | null = null

export async function fetchRemoteAppConfig(forceRefresh = false): Promise<RemoteAppConfig | null> {
  if (cachedRemoteConfig && !forceRefresh) return cachedRemoteConfig
  try {
    const res = await axios.get(`${getRemoteApiUrl()}/app/config`, { timeout: 3000 })
    if (res.data?.data) {
      cachedRemoteConfig = res.data.data
      return cachedRemoteConfig
    }
  } catch (e) {
    console.warn('Using default app config (remote config offline):', e)
  }
  return cachedRemoteConfig
}

export function getCachedRemoteConfig(): RemoteAppConfig | null {
  return cachedRemoteConfig
}
