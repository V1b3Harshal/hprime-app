import axios from 'axios'

export interface RemoteAppConfig {
  homepage_layout: {
    id: string
    title: string
    type: string
    visible: boolean
    itemCount: number
    sort: string
    visibilityRule: string
  }[] | null
  homepage_layout_global: {
    id: string
    title: string
    type: string
    visible: boolean
    itemCount: number
    sort: string
    visibilityRule: string
  }[] | null
  homepage_layout_indian: {
    id: string
    title: string
    type: string
    visible: boolean
    itemCount: number
    sort: string
    visibilityRule: string
  }[] | null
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
  maintenance_mode: {
    enabled: boolean
    message?: string
  }
}

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

let cachedRemoteConfig: RemoteAppConfig | null = null

export async function fetchRemoteAppConfig(): Promise<RemoteAppConfig | null> {
  try {
    const res = await axios.get(`${API_URL}/app/config`, { timeout: 3000 })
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
